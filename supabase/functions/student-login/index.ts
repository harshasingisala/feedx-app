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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ROLL_PIN_REGEX = /^[A-Z0-9_-]{2,40}$/;

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 16384);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  const fieldErr = assertAllowedFields(
    body,
    ['identifier', 'password'],
    corsHeaders,
  );
  if (fieldErr) return fieldErr;

  try {
    const rawIdentifier =
      typeof body.identifier === 'string' ? body.identifier.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (
      rawIdentifier.length < 2 ||
      rawIdentifier.length > 120 ||
      password.length < 1 ||
      password.length > 128
    ) {
      return safeErrorResponse(
        'Identifier and password are required.',
        400,
        corsHeaders,
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const ipHash = await sha256Hex(getClientIp(req));
    const idHash = await sha256Hex(rawIdentifier.toLowerCase());

    // Rate limit: 8 requests / 5 min per IP + identifier
    const pairLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `student_login:ip_id:${ipHash}:${idHash}`,
      8,
      300,
      corsHeaders,
    );
    if (pairLimitErr) return pairLimitErr;

    // Secondary IP cap to prevent broad credential spraying
    const ipLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `student_login:ip:${ipHash}`,
      20,
      300,
      corsHeaders,
    );
    if (ipLimitErr) return ipLimitErr;

    let resolvedEmail: string | null = null;
    if (rawIdentifier.includes('@')) {
      const candidate = rawIdentifier.toLowerCase();
      if (candidate.length <= 160 && EMAIL_REGEX.test(candidate)) {
        resolvedEmail = candidate;
      }
    } else {
      const normalizedId = rawIdentifier.toUpperCase();
      if (ROLL_PIN_REGEX.test(normalizedId)) {
        const { data: studentMatch } = await supabaseAdmin
          .from('students')
          .select('id, email')
          .or(`roll_number.eq.${normalizedId},pin_number.eq.${normalizedId}`)
          .maybeSingle();

        if (studentMatch?.email) {
          resolvedEmail = String(studentMatch.email).trim().toLowerCase();
        } else if (studentMatch?.id) {
          const { data: linkedUser } = await supabaseAdmin
            .from('users')
            .select('email')
            .eq('id', studentMatch.id)
            .maybeSingle();
          if (linkedUser?.email) {
            resolvedEmail = String(linkedUser.email).trim().toLowerCase();
          }
        } else {
          const { data: userByPin } = await supabaseAdmin
            .from('users')
            .select('email')
            .eq('pin_number', normalizedId)
            .maybeSingle();
          if (userByPin?.email) {
            resolvedEmail = String(userByPin.email).trim().toLowerCase();
          }
        }
      }
    }

    if (!resolvedEmail) {
      return safeErrorResponse('Invalid credentials', 401, corsHeaders);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    if (!supabaseUrl || !anonKey) {
      return safeErrorResponse('Authentication service unavailable.', 500, corsHeaders);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let authRes: Response;
    let authData: Record<string, unknown> | null = null;

    try {
      authRes = await fetch(
        `${supabaseUrl}/auth/v1/token?grant_type=password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
          },
          body: JSON.stringify({
            email: resolvedEmail,
            password,
          }),
          signal: controller.signal,
        },
      );
      authData = await authRes.json().catch(() => null);
    } finally {
      clearTimeout(timer);
    }

    if (
      !authRes.ok ||
      !authData ||
      typeof authData.access_token !== 'string' ||
      !authData.user ||
      typeof authData.user !== 'object'
    ) {
      return safeErrorResponse('Invalid credentials', 401, corsHeaders);
    }

    const authUser = authData.user as Record<string, unknown>;
    const authUserId = String(authUser.id ?? '');

    const { data: userRow } = await supabaseAdmin
      .from('users')
      .select('id, is_active')
      .eq('id', authUserId)
      .maybeSingle();

    if (!userRow || userRow.is_active === false) {
      await supabaseAdmin.auth.admin
        .signOut(authData.access_token, 'global')
        .catch(() => {});
      return safeErrorResponse(
        'Account is suspended or deactivated. Please contact your administrator.',
        403,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        session: {
          access_token: authData.access_token,
          refresh_token: authData.refresh_token,
          expires_in: authData.expires_in,
          expires_at: authData.expires_at,
          token_type: authData.token_type,
        },
        user: authUser,
      },
      200,
      corsHeaders,
    );
  } catch {
    return safeErrorResponse('Invalid credentials', 401, corsHeaders);
  }
});
