import {
  assertAllowedFields,
  enforceRateLimit,
  getClientIp,
  getSupabaseAdmin,
  handleCorsAndMethod,
  jsonResponse,
  readJsonBody,
  safeErrorResponse,
  sha256Hex,
} from '../_shared/security.ts';

function toEmail(identifier: string): string {
  const trimmed = identifier.trim().toLowerCase();
  return trimmed.includes('@') ? trimmed : `${trimmed}@feedx.app`;
}

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 16384);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  const fieldErr = assertAllowedFields(body, ['identifier'], corsHeaders);
  if (fieldErr) return fieldErr;

  try {
    const rawIdentifier =
      typeof body.identifier === 'string' ? body.identifier.trim() : '';
    if (rawIdentifier.length < 2 || rawIdentifier.length > 120) {
      return safeErrorResponse(
        'Identifier must be between 2 and 120 characters.',
        400,
        corsHeaders,
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const ipHash = await sha256Hex(getClientIp(req));
    const idHash = await sha256Hex(rawIdentifier.toLowerCase());

    // Rate-limit 15 requests / 5 min per IP+identifier
    const pairLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `eligibility:ip_id:${ipHash}:${idHash}`,
      15,
      300,
      corsHeaders,
    );
    if (pairLimitErr) return pairLimitErr;

    // Secondary per-IP cap to prevent broad identifier scanning
    const ipLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `eligibility:ip:${ipHash}`,
      30,
      300,
      corsHeaders,
    );
    if (ipLimitErr) return ipLimitErr;

    const email = toEmail(rawIdentifier);

    const { data: userByEmail } = await supabaseAdmin
      .from('users')
      .select('id, is_active, is_password_set, first_login_completed, role')
      .eq('email', email)
      .maybeSingle();

    let user = userByEmail;

    if (!user && !rawIdentifier.includes('@')) {
      const rollOrPin = rawIdentifier.toUpperCase();
      if (/^[A-Z0-9_-]{2,40}$/.test(rollOrPin)) {
        const { data: student } = await supabaseAdmin
          .from('students')
          .select('id, is_password_set')
          .or(`roll_number.eq.${rollOrPin},pin_number.eq.${rollOrPin}`)
          .maybeSingle();

        if (student) {
          const { data: linked } = await supabaseAdmin
            .from('users')
            .select('id, is_active, is_password_set, first_login_completed, role')
            .eq('id', student.id)
            .maybeSingle();

          user = linked || {
            id: student.id,
            is_active: true,
            is_password_set: student.is_password_set ?? false,
            first_login_completed: false,
            role: 'student',
          };
        }
      }
    }

    // Uniform non-enumerating response: never return 403 suspended or raw email
    const isActiveStudentNeedingActivation = Boolean(
      user &&
        user.is_active !== false &&
        String(user.role ?? '').trim().toLowerCase() === 'student' &&
        !(user.is_password_set || user.first_login_completed),
    );

    return jsonResponse(
      {
        eligible: true,
        needs_activation: isActiveStudentNeedingActivation,
        forgot_password_allowed: !isActiveStudentNeedingActivation,
      },
      200,
      corsHeaders,
    );
  } catch {
    return safeErrorResponse('Unable to check account status.', 500, corsHeaders);
  }
});
