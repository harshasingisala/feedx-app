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

const ALLOWED_MODES = new Set(['remote', 'onsite', 'hybrid']);

function parseIsoDateDeadline(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 40) return null;

  const dateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]);
    const d = Number(dateOnly[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    ) {
      return trimmed;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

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
      `validate_internship:admin:${auth.profile.id}`,
      30,
      600,
      corsHeaders,
    );
    if (rateLimitErr) return rateLimitErr;

    const fieldErr = assertAllowedFields(
      body,
      [
        'title',
        'company',
        'type',
        'location',
        'stipend',
        'compensation',
        'mode',
        'skills_required',
        'deadline',
        'description',
        'college_id',
        'apply_link',
      ],
      corsHeaders,
    );
    if (fieldErr) return fieldErr;

    const title = typeof body.title === 'string' ? stripHtmlTags(body.title) : '';
    const company =
      typeof body.company === 'string' ? stripHtmlTags(body.company) : '';
    const deadline = parseIsoDateDeadline(body.deadline);

    if (!title || title.length > 200) {
      return safeErrorResponse(
        'Valid internship title (1-200 chars) is required.',
        400,
        corsHeaders,
      );
    }
    if (!company || company.length > 160) {
      return safeErrorResponse(
        'Valid company name (1-160 chars) is required.',
        400,
        corsHeaders,
      );
    }
    if (!deadline) {
      return safeErrorResponse(
        'Valid ISO deadline date (YYYY-MM-DD) is required.',
        400,
        corsHeaders,
      );
    }

    const type =
      body.type !== undefined && body.type !== null && body.type !== ''
        ? stripHtmlTags(String(body.type)).slice(0, 60)
        : 'Internship';
    if (!type) {
      return safeErrorResponse('Invalid internship type.', 400, corsHeaders);
    }

    let mode: string | null = null;
    if (body.mode !== undefined && body.mode !== null && body.mode !== '') {
      const normalizedMode = String(body.mode).trim().toLowerCase();
      if (!ALLOWED_MODES.has(normalizedMode)) {
        return safeErrorResponse(
          'Mode must be one of: remote, onsite, hybrid.',
          400,
          corsHeaders,
        );
      }
      mode = normalizedMode;
    }

    let skillsRequired: string[] = [];
    if (body.skills_required !== undefined && body.skills_required !== null) {
      if (!Array.isArray(body.skills_required) || body.skills_required.length > 30) {
        return safeErrorResponse(
          'skills_required must be an array of up to 30 skills.',
          400,
          corsHeaders,
        );
      }
      skillsRequired = [];
      for (const s of body.skills_required) {
        if (typeof s !== 'string') {
          return safeErrorResponse(
            'Each skill must be a string.',
            400,
            corsHeaders,
          );
        }
        const cleanSkill = stripHtmlTags(s).slice(0, 64);
        if (cleanSkill) skillsRequired.push(cleanSkill);
      }
    }

    const location =
      body.location !== undefined && body.location !== null && body.location !== ''
        ? stripHtmlTags(String(body.location)).slice(0, 160)
        : null;
    const rawStipend = body.stipend ?? body.compensation;
    const stipend =
      rawStipend !== undefined && rawStipend !== null && rawStipend !== ''
        ? stripHtmlTags(String(rawStipend)).slice(0, 100)
        : null;
    const description =
      body.description !== undefined &&
      body.description !== null &&
      body.description !== ''
        ? stripHtmlTags(String(body.description)).slice(0, 4000)
        : null;

    let assignedCollegeId: string | null;
    if (auth.profile.role === 'super_admin') {
      if (body.college_id !== undefined && body.college_id !== null && body.college_id !== '') {
        if (!isValidUuid(body.college_id)) {
          return safeErrorResponse('Invalid college_id UUID.', 400, corsHeaders);
        }
        assignedCollegeId = body.college_id.trim();
      } else {
        assignedCollegeId = null;
      }
    } else {
      if (
        body.college_id !== undefined &&
        body.college_id !== null &&
        body.college_id !== '' &&
        String(body.college_id).trim() !== String(auth.profile.college_id || '')
      ) {
        return safeErrorResponse(
          'Forbidden: Cannot publish opportunities for another institution.',
          403,
          corsHeaders,
        );
      }
      assignedCollegeId = auth.profile.college_id;
    }

    let applyLink: string | null = null;
    if (body.apply_link !== undefined && body.apply_link !== null && body.apply_link !== '') {
      if (typeof body.apply_link !== 'string' || body.apply_link.trim().length > 500) {
        return safeErrorResponse('Invalid apply_link.', 400, corsHeaders);
      }
      try {
        const parsedUrl = new URL(body.apply_link.trim());
        if (parsedUrl.protocol !== 'https:') {
          return safeErrorResponse(
            'apply_link must use https://.',
            400,
            corsHeaders,
          );
        }
        applyLink = parsedUrl.toString();
      } catch {
        return safeErrorResponse('Invalid apply_link URL.', 400, corsHeaders);
      }
    }

    const payload: Record<string, unknown> = {
      title,
      company,
      type,
      location,
      stipend,
      mode,
      skills_required: skillsRequired,
      deadline,
      description,
      posted_by: auth.profile.id,
      college_id: assignedCollegeId,
      ...(applyLink ? { apply_link: applyLink } : {}),
    };

    const { data, error } = await supabaseAdmin
      .from('internships')
      .insert(payload)
      .select()
      .single();

    if (error || !data) {
      console.error('[validate-internship] insert failed:', error?.message);
      return safeErrorResponse('Unable to publish internship.', 400, corsHeaders);
    }

    await writeAuditLog(supabaseAdmin, {
      actionCategory: 'opportunity_management',
      action: 'internship_created',
      targetType: 'internships',
      targetId: String((data as Record<string, unknown>).id ?? ''),
      collegeId: assignedCollegeId,
      operationResult: 'success',
      correlationId,
      summary: {
        title,
        company,
        deadline,
        ...(applyLink ? { apply_link: applyLink } : {}),
      },
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
    });

    return jsonResponse(data as Record<string, unknown>, 200, corsHeaders);
  } catch {
    return safeErrorResponse('Unable to publish internship.', 500, corsHeaders);
  }
});
