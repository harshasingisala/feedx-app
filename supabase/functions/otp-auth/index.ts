import {
  assertAllowedFields,
  enforceRateLimit,
  getClientIp,
  getSupabaseAdmin,
  handleCorsAndMethod,
  hmacSha256Hex,
  isLocalDevEnvironment,
  jsonResponse,
  readJsonBody,
  safeErrorResponse,
  sha256Hex,
  timingSafeEqualHex,
} from '../_shared/security.ts';

const OTP_TTL_MINUTES = 5;
const MAX_VERIFY_ATTEMPTS = 5;
const ACTIVATION_SESSION_MINUTES = 15;
const STUDENT_ID_REGEX = /^[A-Z0-9_-]{3,32}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_PURPOSES = new Set(['activation', 'recovery']);

function generateNumericOtp(): string {
  const limit = 900000;
  const maxValid = Math.floor(0xffffffff / limit) * limit;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < maxValid) {
      return String(100000 + (buf[0] % limit));
    }
  }
}

function generateHexToken(byteLength = 32): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getOtpHmacSecret(): string {
  const dedicated = (Deno.env.get('OTP_HMAC_SECRET') || '').trim();
  if (dedicated) return dedicated;
  if (!isLocalDevEnvironment()) {
    throw new Error('Missing dedicated OTP_HMAC_SECRET in production environment');
  }
  const localFallback =
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
    Deno.env.get('SERVICE_ROLE_KEY') ||
    '';
  if (!localFallback) {
    throw new Error('Missing OTP HMAC secret');
  }
  return localFallback;
}

async function sendEmailViaResend(
  resendKey: string,
  to: string,
  otp: string,
): Promise<boolean> {
  const fromEmail =
    Deno.env.get('OTP_FROM_EMAIL') ||
    'FEEDX Security <noreply@feedxpolytechnic.com>';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject: 'Your FEEDX Verification Code',
        text: `Your FEEDX verification code is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes. Do not share this code with anyone.`,
      }),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 16384);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  try {
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    if (action !== 'send_otp' && action !== 'verify_otp') {
      return safeErrorResponse('Unsupported action.', 400, corsHeaders);
    }

    const allowedKeys =
      action === 'send_otp'
        ? (['action', 'studentId', 'email', 'purpose'] as const)
        : (['action', 'studentId', 'otp', 'purpose'] as const);
    const fieldErr = assertAllowedFields(body, allowedKeys, corsHeaders);
    if (fieldErr) return fieldErr;

    const studentId =
      typeof body.studentId === 'string'
        ? body.studentId.trim().toUpperCase()
        : '';
    if (!STUDENT_ID_REGEX.test(studentId)) {
      return safeErrorResponse('Invalid student identifier.', 400, corsHeaders);
    }

    const rawPurpose =
      body.purpose === undefined || body.purpose === null
        ? 'activation'
        : String(body.purpose).trim().toLowerCase();
    if (!VALID_PURPOSES.has(rawPurpose)) {
      return safeErrorResponse('Invalid OTP purpose.', 400, corsHeaders);
    }
    const purpose = rawPurpose as 'activation' | 'recovery';

    const supabaseAdmin = getSupabaseAdmin();
    const ipHash = await sha256Hex(getClientIp(req));

    // Rate-limit 10 requests / 15 min per IP across all OTP actions
    const ipLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `otp:ip:${ipHash}`,
      10,
      900,
      corsHeaders,
    );
    if (ipLimitErr) return ipLimitErr;

    const hmacSecret = getOtpHmacSecret();

    if (action === 'send_otp') {
      const email =
        typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!email || email.length > 160 || !EMAIL_REGEX.test(email)) {
        return safeErrorResponse('Valid email address is required.', 400, corsHeaders);
      }

      // Rate-limit 3 send_otp requests / 15 min per student
      const studentLimitErr = await enforceRateLimit(
        supabaseAdmin,
        `otp:send:student:${studentId}`,
        3,
        900,
        corsHeaders,
      );
      if (studentLimitErr) return studentLimitErr;

      const { data: targetStudent, error: studentErr } = await supabaseAdmin
        .from('students')
        .select('id, email, roll_number, pin_number, is_password_set')
        .or(`roll_number.eq.${studentId},pin_number.eq.${studentId}`)
        .maybeSingle();

      if (studentErr) {
        return safeErrorResponse('Unable to verify student record.', 500, corsHeaders);
      }
      if (!targetStudent) {
        return safeErrorResponse('Unable to process verification request for the provided details.', 400, corsHeaders);
      }

      const { data: userRow } = await supabaseAdmin
        .from('users')
        .select('is_active, is_password_set, email')
        .eq('id', targetStudent.id)
        .maybeSingle();

      if (userRow?.is_active === false) {
        return safeErrorResponse(
          'Unable to process verification request for the provided details.',
          403,
          corsHeaders,
        );
      }

      // Require a registered institutional email on file; never bind arbitrary unverified email via send_otp
      const boundEmail =
        (targetStudent.email && String(targetStudent.email).trim().toLowerCase()) ||
        (userRow?.email && String(userRow.email).trim().toLowerCase()) ||
        '';
      if (!boundEmail || boundEmail !== email) {
        return safeErrorResponse(
          'Unable to process verification request for the provided details.',
          400,
          corsHeaders,
        );
      }

      const isActivated = Boolean(
        targetStudent.is_password_set || userRow?.is_password_set,
      );
      if (purpose === 'activation' && isActivated) {
        return safeErrorResponse(
          'Unable to process verification request for the provided details.',
          400,
          corsHeaders,
        );
      }
      if (purpose === 'recovery' && !isActivated) {
        return safeErrorResponse(
          'Unable to process verification request for the provided details.',
          400,
          corsHeaders,
        );
      }

      const { data: existingByEmail } = await supabaseAdmin
        .from('students')
        .select('id, roll_number')
        .eq('email', email)
        .maybeSingle();

      if (existingByEmail && existingByEmail.id !== targetStudent.id) {
        return safeErrorResponse(
          'This email is already associated with another student account.',
          409,
          corsHeaders,
        );
      }

      const resendKey = (Deno.env.get('RESEND_API_KEY') ?? '').trim();
      if (!resendKey) {
        if (isLocalDevEnvironment()) {
          console.warn(
            `[otp-auth] RESEND_API_KEY not configured in local dev; cannot deliver OTP for ${studentId}`,
          );
        }
        return safeErrorResponse(
          'Email delivery service is unavailable.',
          503,
          corsHeaders,
        );
      }

      // Preserve attempts count on resend within an active TTL window
      const { data: existingOtp } = await supabaseAdmin
        .from('otp_codes')
        .select('attempts, expires_at')
        .eq('student_id', studentId)
        .maybeSingle();

      const now = new Date();
      const withinTtl =
        existingOtp?.expires_at && new Date(existingOtp.expires_at) > now;
      const preservedAttempts = withinTtl
        ? Number(existingOtp.attempts ?? 0)
        : 0;

      if (withinTtl && preservedAttempts >= MAX_VERIFY_ATTEMPTS) {
        return safeErrorResponse(
          'Too many incorrect attempts. Please wait for the current code to expire.',
          429,
          corsHeaders,
        );
      }

      const otp = generateNumericOtp();
      const otpHash = await hmacSha256Hex(
        hmacSecret,
        `${purpose}:${studentId}:${otp}`,
      );
      const expiresAt = new Date(
        now.getTime() + OTP_TTL_MINUTES * 60 * 1000,
      ).toISOString();

      const { error: upsertErr } = await supabaseAdmin.from('otp_codes').upsert(
        {
          student_id: studentId,
          email,
          otp_hash: otpHash,
          attempts: preservedAttempts,
          verified: false,
          expires_at: expiresAt,
          created_at: now.toISOString(),
        },
        { onConflict: 'student_id' },
      );

      if (upsertErr) {
        return safeErrorResponse('Unable to generate verification code.', 500, corsHeaders);
      }

      const delivered = await sendEmailViaResend(resendKey, email, otp);
      if (!delivered) {
        return safeErrorResponse(
          'Failed to deliver verification code. Please try again.',
          502,
          corsHeaders,
        );
      }

      return jsonResponse(
        { success: true, message: 'Verification code sent.' },
        200,
        corsHeaders,
      );
    }

    // action === 'verify_otp'
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
    if (!/^\d{6}$/.test(otp)) {
      return jsonResponse(
        { verified: false, error: 'Invalid verification code format.' },
        400,
        corsHeaders,
      );
    }

    const { data: record, error: recordErr } = await supabaseAdmin
      .from('otp_codes')
      .select('student_id, email, otp_hash, attempts, verified, expires_at')
      .eq('student_id', studentId)
      .maybeSingle();

    if (recordErr) {
      return safeErrorResponse('OTP verification failed.', 500, corsHeaders);
    }
    if (!record) {
      return jsonResponse(
        { verified: false, error: 'No OTP request found.' },
        400,
        corsHeaders,
      );
    }
    if (record.verified) {
      return jsonResponse(
        { verified: false, error: 'Verification code has already been used.' },
        400,
        corsHeaders,
      );
    }
    if (new Date(record.expires_at) < new Date()) {
      return jsonResponse(
        { verified: false, error: 'OTP has expired. Please request a new code.' },
        400,
        corsHeaders,
      );
    }
    if (Number(record.attempts ?? 0) >= MAX_VERIFY_ATTEMPTS) {
      return jsonResponse(
        {
          verified: false,
          error: 'Too many incorrect attempts. Please request a new OTP.',
        },
        429,
        corsHeaders,
      );
    }

    const candidateHash = await hmacSha256Hex(
      hmacSecret,
      `${purpose}:${studentId}:${otp}`,
    );

    if (!timingSafeEqualHex(candidateHash, String(record.otp_hash))) {
      await supabaseAdmin
        .from('otp_codes')
        .update({ attempts: Number(record.attempts ?? 0) + 1 })
        .eq('student_id', studentId)
        .eq('verified', false);
      return jsonResponse(
        { verified: false, error: 'Incorrect verification code.' },
        401,
        corsHeaders,
      );
    }

    const nowIso = new Date().toISOString();
    const { data: claimed, error: claimErr } = await supabaseAdmin
      .from('otp_codes')
      .update({ verified: true })
      .eq('student_id', studentId)
      .eq('verified', false)
      .eq('otp_hash', record.otp_hash)
      .lt('attempts', MAX_VERIFY_ATTEMPTS)
      .gt('expires_at', nowIso)
      .select('student_id, email')
      .maybeSingle();

    if (claimErr || !claimed) {
      return jsonResponse(
        {
          verified: false,
          error: 'Verification code is invalid, expired, or already used.',
        },
        400,
        corsHeaders,
      );
    }

    // Resolve student & verify account is active before minting activation_session
    const { data: targetStudent } = await supabaseAdmin
      .from('students')
      .select('id')
      .or(`roll_number.eq.${studentId},pin_number.eq.${studentId}`)
      .maybeSingle();

    if (!targetStudent) {
      return safeErrorResponse('Student record not found.', 404, corsHeaders);
    }

    const { data: userRow } = await supabaseAdmin
      .from('users')
      .select('is_active')
      .eq('id', targetStudent.id)
      .maybeSingle();

    if (userRow?.is_active === false) {
      return safeErrorResponse(
        'Account is suspended or deactivated.',
        403,
        corsHeaders,
      );
    }

    const activationToken = generateHexToken(32);
    const sessionExpiresAt = new Date(
      Date.now() + ACTIVATION_SESSION_MINUTES * 60 * 1000,
    ).toISOString();

    const { error: sessionErr } = await supabaseAdmin
      .from('activation_sessions')
      .insert({
        user_id: targetStudent.id,
        token: activationToken,
        expires_at: sessionExpiresAt,
        used: false,
      });

    if (sessionErr) {
      return safeErrorResponse('Unable to issue activation session.', 500, corsHeaders);
    }

    return jsonResponse(
      {
        verified: true,
        activation_token: activationToken,
        expires_at: sessionExpiresAt,
      },
      200,
      corsHeaders,
    );
  } catch {
    return safeErrorResponse('OTP service error.', 500, corsHeaders);
  }
});
