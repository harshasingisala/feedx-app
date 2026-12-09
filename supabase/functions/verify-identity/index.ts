import {
  assertAllowedFields,
  enforceRateLimit,
  getClientIp,
  getSupabaseAdmin,
  handleCorsAndMethod,
  isLocalDevEnvironment,
  jsonResponse,
  readJsonBody,
  safeErrorResponse,
  sha256Hex,
} from '../_shared/security.ts';

const GENERIC_ERROR = 'Invalid PIN Number or Date of Birth.';
const BASE_LOCK_MINUTES = 5;
const MAX_LOCK_MINUTES = 1440; // 24 hours
const MAX_ATTEMPTS = 5;
const SESSION_MINUTES = 15;
const PIN_REGEX = /^[A-Z0-9_-]{3,32}$/;

function normalizeDob(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (trimmed.length > 20) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const slash = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (slash) return `${slash[3]}-${slash[2]}-${slash[1]}`;
  const dash = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dash) return `${dash[3]}-${dash[2]}-${dash[1]}`;
  return null;
}

function sanitizePin(pin: unknown): string {
  if (typeof pin !== 'string') return '';
  return pin.trim().replace(/\s+/g, '').toUpperCase();
}

function globalPinAttemptKey(pin: string): string {
  return `pin:${pin}`;
}

function computeExponentialLockMinutes(failedCount: number): number {
  const exponent = Math.max(0, Math.floor((failedCount - MAX_ATTEMPTS) / MAX_ATTEMPTS));
  return Math.min(BASE_LOCK_MINUTES * Math.pow(2, exponent), MAX_LOCK_MINUTES);
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function verifyOptionalCaptcha(captchaToken?: unknown): Promise<boolean> {
  const turnstileSecret = (Deno.env.get('TURNSTILE_SECRET_KEY') ?? '').trim();
  if (!turnstileSecret) {
    // Fail closed outside local dev unless explicit test override is set
    return isLocalDevEnvironment();
  }
  if (typeof captchaToken !== 'string' || !captchaToken.trim()) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: turnstileSecret,
          response: captchaToken.trim(),
        }),
        signal: controller.signal,
      },
    );
    const data = await res.json();
    return Boolean(data?.success);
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

  const fieldErr = assertAllowedFields(
    body,
    ['pin_number', 'date_of_birth', 'captcha_token'],
    corsHeaders,
  );
  if (fieldErr) return fieldErr;

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const ipHash = await sha256Hex(getClientIp(req));

    // Per-IP rate limit: 10 requests / 15 min
    const ipLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `verify_identity:ip:${ipHash}`,
      10,
      900,
      corsHeaders,
    );
    if (ipLimitErr) return ipLimitErr;

    const captchaOk = await verifyOptionalCaptcha(body.captcha_token);
    if (!captchaOk) {
      return safeErrorResponse(
        'Verification challenge failed. Please try again.',
        400,
        corsHeaders,
      );
    }

    const pin = sanitizePin(body.pin_number);
    const dob = normalizeDob(body.date_of_birth);
    if (!PIN_REGEX.test(pin) || !dob) {
      return safeErrorResponse(GENERIC_ERROR, 401, corsHeaders);
    }

    // Composite (pin, ip_hash) rate limit: 5 attempts / 15 min
    const compositeLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `verify_identity:pin_ip:${pin}:${ipHash}`,
      5,
      900,
      corsHeaders,
    );
    if (compositeLimitErr) return compositeLimitErr;

    const key = globalPinAttemptKey(pin);
    const now = new Date();

    const { data: attemptRow } = await supabaseAdmin
      .from('activation_attempts')
      .select('failed_count, locked_until')
      .eq('attempt_key', key)
      .maybeSingle();

    if (attemptRow?.locked_until && new Date(attemptRow.locked_until) > now) {
      const remainingSeconds = Math.max(
        1,
        Math.ceil((new Date(attemptRow.locked_until).getTime() - now.getTime()) / 1000),
      );
      const remainingMins = Math.max(1, Math.ceil(remainingSeconds / 60));
      return jsonResponse(
        {
          error: `Too many failed attempts. Please try again in ${remainingMins} minute(s).`,
          locked: true,
          retry_after_minutes: remainingMins,
          retry_after_seconds: remainingSeconds,
        },
        429,
        corsHeaders,
        { 'Retry-After': String(remainingSeconds) },
      );
    }

    const { data: userMatch } = await supabaseAdmin
      .from('users')
      .select(
        'id, email, full_name, role, is_active, is_password_set, first_login_completed, pin_number, date_of_birth',
      )
      .eq('pin_number', pin)
      .eq('date_of_birth', dob)
      .eq('role', 'student')
      .maybeSingle();

    let user = userMatch;

    if (!user) {
      const { data: studentMatch } = await supabaseAdmin
        .from('students')
        .select('id, email, full_name, pin_number, date_of_birth, is_password_set')
        .eq('pin_number', pin)
        .eq('date_of_birth', dob)
        .maybeSingle();

      if (studentMatch) {
        const { data: linkedUser } = await supabaseAdmin
          .from('users')
          .select(
            'id, email, full_name, role, is_active, is_password_set, first_login_completed, pin_number, date_of_birth',
          )
          .eq('id', studentMatch.id)
          .maybeSingle();

        if (linkedUser) {
          user = linkedUser;
        } else {
          user = {
            id: studentMatch.id,
            email: studentMatch.email,
            full_name: studentMatch.full_name,
            role: 'student',
            is_active: true,
            is_password_set: studentMatch.is_password_set ?? false,
            first_login_completed: false,
            pin_number: studentMatch.pin_number,
            date_of_birth: studentMatch.date_of_birth,
          };
        }
      }
    }

    // Uniform 401 across invalid PIN, DOB mismatch, non-student, suspended, or already activated
    const isBlockedOrActivated =
      !user ||
      String(user.role || '').trim().toLowerCase() !== 'student' ||
      user.is_active === false ||
      Boolean(user.is_password_set || user.first_login_completed);

    if (isBlockedOrActivated) {
      const failed = Number(attemptRow?.failed_count ?? 0) + 1;
      const shouldLock = failed >= MAX_ATTEMPTS;
      const lockMinutes = shouldLock ? computeExponentialLockMinutes(failed) : 0;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + lockMinutes * 60 * 1000).toISOString()
        : null;

      await supabaseAdmin.from('activation_attempts').upsert(
        {
          attempt_key: key,
          failed_count: failed,
          locked_until: lockedUntil,
          last_attempt_at: now.toISOString(),
        },
        { onConflict: 'attempt_key' },
      );

      await supabaseAdmin.from('activation_logs').insert({
        attempt_key: key,
        event_type: 'verify_failed',
        ip_address: ipHash,
      });

      if (lockedUntil) {
        const lockSeconds = lockMinutes * 60;
        return jsonResponse(
          {
            error: `Too many failed attempts. Please try again in ${lockMinutes} minute(s).`,
            locked: true,
            retry_after_minutes: lockMinutes,
            retry_after_seconds: lockSeconds,
          },
          429,
          corsHeaders,
          { 'Retry-After': String(lockSeconds) },
        );
      }

      return safeErrorResponse(GENERIC_ERROR, 401, corsHeaders);
    }

    await supabaseAdmin.from('activation_attempts').upsert(
      {
        attempt_key: key,
        failed_count: 0,
        locked_until: null,
        last_attempt_at: now.toISOString(),
      },
      { onConflict: 'attempt_key' },
    );

    const token = randomToken();
    const expiresAt = new Date(
      now.getTime() + SESSION_MINUTES * 60 * 1000,
    ).toISOString();

    const { error: sessionErr } = await supabaseAdmin
      .from('activation_sessions')
      .insert({
        user_id: user.id,
        token,
        expires_at: expiresAt,
        used: false,
      });

    if (sessionErr) {
      return safeErrorResponse(
        'Unable to verify identity. Please try again.',
        500,
        corsHeaders,
      );
    }

    await supabaseAdmin.from('activation_logs').insert({
      attempt_key: key,
      user_id: user.id,
      event_type: 'verify_success',
      ip_address: ipHash,
    });

    return jsonResponse(
      {
        activation_token: token,
        expires_at: expiresAt,
        user: {
          id: user.id,
          full_name: user.full_name,
        },
      },
      200,
      corsHeaders,
    );
  } catch {
    return safeErrorResponse(
      'Unable to verify identity. Please try again.',
      500,
      corsHeaders,
    );
  }
});
