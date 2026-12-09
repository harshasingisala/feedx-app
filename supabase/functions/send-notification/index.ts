import {
  ADMIN_ROLES,
  assertAllowedFields,
  enforceRateLimit,
  getCorrelationId,
  getSupabaseAdmin,
  handleCorsAndMethod,
  isValidUuid,
  jsonResponse,
  readJsonBody,
  requireAuthenticatedUser,
  safeErrorResponse,
  stripHtmlTags,
  writeAuditLog,
} from '../_shared/security.ts';

const ALLOWED_NOTIFICATION_TYPES = new Set([
  'system',
  'announcement',
  'academic',
  'exam',
  'event',
  'alert',
  'urgent',
  'info',
  'general',
  'internship',
  'opportunity',
  'placement',
  'reminder',
  'collaboration',
  'reward',
  'admin',
  'notice',
]);

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 32768);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const correlationId = getCorrelationId(req);

    const auth = await requireAuthenticatedUser(req, supabaseAdmin, corsHeaders, {
      allowedRoles: ADMIN_ROLES,
      requireCollegeId: true,
    });
    if (!auth.ok) return auth.response;

    const rateLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `send_notification:admin:${auth.profile.id}`,
      30,
      600,
      corsHeaders,
    );
    if (rateLimitErr) return rateLimitErr;

    const fieldErr = assertAllowedFields(
      body,
      [
        'user_id',
        'college_id',
        'title',
        'message',
        'type',
        'branch',
        'year',
        'target_branch',
        'target_year',
        'apply_url',
      ],
      corsHeaders,
    );
    if (fieldErr) return fieldErr;

    if (typeof body.title !== 'string' || typeof body.message !== 'string') {
      return safeErrorResponse(
        'Notification title and message are required.',
        400,
        corsHeaders,
      );
    }

    const cleanTitle = stripHtmlTags(body.title);
    const cleanMessage = stripHtmlTags(body.message);

    if (
      !cleanTitle ||
      !cleanMessage ||
      cleanTitle.length > 200 ||
      cleanMessage.length > 2000
    ) {
      return safeErrorResponse(
        'Notification title (1-200 chars) and message (1-2000 chars) are required.',
        400,
        corsHeaders,
      );
    }

    const notifType =
      body.type === undefined || body.type === null || body.type === ''
        ? 'system'
        : String(body.type).trim().toLowerCase();
    if (!ALLOWED_NOTIFICATION_TYPES.has(notifType)) {
      return safeErrorResponse('Invalid notification type.', 400, corsHeaders);
    }

    const userId =
      body.user_id !== undefined && body.user_id !== null && body.user_id !== ''
        ? String(body.user_id).trim()
        : null;
    if (userId && !isValidUuid(userId)) {
      return safeErrorResponse('Invalid recipient user_id.', 400, corsHeaders);
    }

    const requestedCollegeId =
      body.college_id !== undefined &&
      body.college_id !== null &&
      body.college_id !== ''
        ? String(body.college_id).trim()
        : null;
    if (requestedCollegeId && !isValidUuid(requestedCollegeId)) {
      return safeErrorResponse('Invalid college_id.', 400, corsHeaders);
    }

    let applyUrl: string | null = null;
    if (body.apply_url !== undefined && body.apply_url !== null && body.apply_url !== '') {
      if (typeof body.apply_url !== 'string' || body.apply_url.trim().length > 500) {
        return safeErrorResponse('Invalid apply_url.', 400, corsHeaders);
      }
      try {
        const parsedUrl = new URL(body.apply_url.trim());
        if (parsedUrl.protocol !== 'https:') {
          return safeErrorResponse(
            'apply_url must use https://.',
            400,
            corsHeaders,
          );
        }
        applyUrl = parsedUrl.toString();
      } catch {
        return safeErrorResponse('Invalid apply_url.', 400, corsHeaders);
      }
    }

    const targetCollegeId =
      auth.profile.role === 'super_admin'
        ? requestedCollegeId
        : auth.profile.college_id;

    if (auth.profile.role !== 'super_admin' && userId) {
      const { data: targetUser } = await supabaseAdmin
        .from('users')
        .select('college_id')
        .eq('id', userId)
        .maybeSingle();

      if (
        !targetUser ||
        !targetUser.college_id ||
        targetUser.college_id !== auth.profile.college_id
      ) {
        return safeErrorResponse(
          'Forbidden: recipient not found or belongs to another college.',
          403,
          corsHeaders,
        );
      }
    }

    const insertPayload: Record<string, unknown> = {
      user_id: userId,
      college_id: targetCollegeId,
      title: cleanTitle,
      message: cleanMessage,
      type: notifType,
    };

    if (typeof body.branch === 'string' && body.branch.trim()) {
      insertPayload.branch = stripHtmlTags(body.branch).slice(0, 60);
    }
    if (typeof body.year === 'string' && body.year.trim()) {
      insertPayload.year = stripHtmlTags(body.year).slice(0, 32);
    }
    if (typeof body.target_branch === 'string' && body.target_branch.trim()) {
      insertPayload.target_branch = stripHtmlTags(body.target_branch).slice(0, 60);
    }
    if (typeof body.target_year === 'string' && body.target_year.trim()) {
      insertPayload.target_year = stripHtmlTags(body.target_year).slice(0, 32);
    }
    if (applyUrl) {
      insertPayload.apply_url = applyUrl;
    }

    const { data: inserted, error } = await supabaseAdmin
      .from('notifications')
      .insert(insertPayload)
      .select('id')
      .single();

    if (error) {
      console.error('[send-notification] insert failed:', error.message);
      return safeErrorResponse('Unable to send notification.', 400, corsHeaders);
    }

    await writeAuditLog(supabaseAdmin, {
      actionCategory: 'notification_management',
      action: 'notification_sent',
      targetType: 'notifications',
      targetId: inserted?.id ? String(inserted.id) : null,
      collegeId: targetCollegeId,
      operationResult: 'success',
      correlationId,
      summary: {
        type: notifType,
        recipient_user_id: userId,
        title: cleanTitle.slice(0, 80),
      },
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
    });

    return jsonResponse({ ok: true, id: inserted?.id ?? null }, 200, corsHeaders);
  } catch {
    return safeErrorResponse('Internal server error.', 500, corsHeaders);
  }
});
