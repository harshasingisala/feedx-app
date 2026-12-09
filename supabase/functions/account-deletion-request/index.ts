import {
  assertAllowedFields,
  enforceRateLimit,
  getClientIp,
  getCorrelationId,
  getSupabaseAdmin,
  handleCorsAndMethod,
  jsonResponse,
  readJsonBody,
  requireAuthenticatedUser,
  safeErrorResponse,
  sha256Hex,
  writeAuditLog,
} from '../_shared/security.ts';

const ALLOWED_REQUESTED_VIA = new Set(['in_app', 'web_portal', 'support']);

function generateTrackingId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `DEL-${hex}`;
}

/**
 * Authenticated self-service account deletion request endpoint.
 * Requires valid JWT; never allows unauthenticated deactivation of arbitrary accounts.
 */
Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 16384);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  const fieldErr = assertAllowedFields(
    body,
    ['reason', 'requested_via'],
    corsHeaders,
  );
  if (fieldErr) return fieldErr;

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const correlationId = getCorrelationId(req);

    // Require authenticated active JWT (401 if missing/invalid, 403 if suspended)
    const auth = await requireAuthenticatedUser(req, supabaseAdmin, corsHeaders);
    if (!auth.ok) return auth.response;

    const ipHash = await sha256Hex(getClientIp(req));
    const userLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `account_deletion:user:${auth.profile.id}`,
      5,
      3600,
      corsHeaders,
    );
    if (userLimitErr) return userLimitErr;

    const ipLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `account_deletion:ip:${ipHash}`,
      10,
      900,
      corsHeaders,
    );
    if (ipLimitErr) return ipLimitErr;

    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 1000)
        : null;
    const rawVia =
      typeof body.requested_via === 'string'
        ? body.requested_via.trim().toLowerCase()
        : 'in_app';
    const requestedVia = ALLOWED_REQUESTED_VIA.has(rawVia) ? rawVia : 'in_app';

    const { data: existing } = await supabaseAdmin
      .from('account_deletion_requests')
      .select('tracking_id, status, session_revoked, created_at')
      .eq('user_id', auth.profile.id)
      .in('status', ['pending', 'in_review'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return jsonResponse(
        {
          success: true,
          already_requested: true,
          tracking_id: existing.tracking_id,
          status: existing.status,
          session_revoked: existing.session_revoked,
          created_at: existing.created_at,
        },
        200,
        corsHeaders,
      );
    }

    const { data: studentRow } = await supabaseAdmin
      .from('students')
      .select('roll_number')
      .eq('id', auth.profile.id)
      .maybeSingle();

    const trackingId = generateTrackingId();
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from('account_deletion_requests')
      .insert({
        tracking_id: trackingId,
        user_id: auth.profile.id,
        email: auth.profile.email ?? auth.user.email ?? null,
        roll_number: studentRow?.roll_number ?? null,
        reason,
        status: 'pending',
        session_revoked: true,
        requested_via: requestedVia,
      })
      .select('tracking_id, status, session_revoked, created_at')
      .single();

    if (insertErr || !inserted) {
      return safeErrorResponse(
        'Unable to record account deletion request.',
        400,
        corsHeaders,
      );
    }

    // Only deactivate the authenticated caller's own account and revoke their sessions
    await supabaseAdmin
      .from('users')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', auth.profile.id);

    await supabaseAdmin.auth.admin.signOut(auth.token, 'global').catch(() => {});

    await writeAuditLog(supabaseAdmin, {
      actionCategory: 'account_governance',
      action: 'account_deletion_requested',
      targetType: 'users',
      targetId: auth.profile.id,
      collegeId: auth.profile.college_id,
      operationResult: 'success',
      correlationId,
      summary: {
        tracking_id: inserted.tracking_id,
        requested_via: requestedVia,
      },
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
    });

    return jsonResponse(
      {
        success: true,
        already_requested: false,
        tracking_id: inserted.tracking_id,
        status: inserted.status,
        session_revoked: inserted.session_revoked,
        created_at: inserted.created_at,
      },
      200,
      corsHeaders,
    );
  } catch {
    return safeErrorResponse(
      'Unable to process account deletion request.',
      500,
      corsHeaders,
    );
  }
});
