# Authentication Security Report

**Audit Scope:** `lib/supabase.ts`, `context/UserContext.tsx`, `services/supabaseService.js`, `supabase/functions/{check-login-eligibility,verify-identity,complete-activation}/index.ts`, `supabase/production_security_audit_patch.sql`

---

## 1. Executive Summary

FEEDX uses Supabase GoTrue (`@supabase/supabase-js`) for primary email/password authentication alongside a custom 3-step student activation flow (`check-login-eligibility` → `verify-identity` → `complete-activation`) and a Google Apps Script OTP flow (`sendOtpToEmail` / `verifyOtpCode`). While session restoration in `UserContext.tsx` includes a fresh-install signature purge and live `getSession()` verification, several **High** and **Critical** authentication weaknesses exist across rate limiting, account enumeration, unauthenticated OTP endpoints, client-side trust, and token storage.

---

## 2. Detailed Findings

### AUTH-01: Spoofable IP-Based Rate Limiting in `verify-identity` (High)
- **Location:** `supabase/functions/verify-identity/index.ts:34-36, 56, 62-73, 110-136`
- **Observation:** The Edge Function constructs the lockout key as `attemptKey(pin, ip)` = `${ip}:${pin}`, where `ip` is extracted from `cf-connecting-ip`, `x-real-ip`, or `x-forwarded-for`. After `MAX_ATTEMPTS = 5`, it locks that key for 15 minutes.
- **Risk:** An unauthenticated attacker knowing a student's `pin_number` (roll numbers/PINs follow predictable institutional sequences) can rotate `X-Forwarded-For` or `X-Real-IP` headers on each request to bypass the 5-attempt lockout and brute-force `date_of_birth`, obtaining a valid `activation_token` for any unactivated student.
- **Remediation:** Key lockouts solely on `pin` (with progressive exponential backoff) rather than client-supplied IP headers, and require CAPTCHA or admin-issued OTP before issuing an `activation_token`.

### AUTH-02: Unauthenticated User & Email Enumeration in `check-login-eligibility` (High)
- **Location:** `supabase/functions/check-login-eligibility/index.ts:20-84`, `supabase/production_security_hardening_v1.sql:610-622`
- **Observation:** `check-login-eligibility` accepts any `identifier` without authentication and returns `{ found: true, needs_activation, forgot_password_allowed, email }`. Similarly, `get_student_email_for_login(p_roll_number)` is granted to `anon` and returns the student's `email`.
- **Risk:** Unauthenticated attackers can enumerate all valid roll numbers/PINs, harvest student email addresses, and identify unactivated accounts (`needs_activation: true`) ripe for DOB brute-forcing.
- **Remediation:** Return uniform, non-enumerable responses; remove `email` from unauthenticated `check-login-eligibility` responses; and require authenticated or rate-limited server-side login resolution instead of exposing raw email addresses to `anon`.

### AUTH-03: Unauthenticated External OTP Service & Client Simulation Fallback (High)
- **Location:** `lib/supabase.ts:44`, `services/supabaseService.js:3309-3402`
- **Observation:** `sendOtpToEmail` and `verifyOtpCode` post `studentId`, `email`, and `otp` to a hardcoded `GOOGLE_APPS_SCRIPT_URL` with no Supabase JWT, HMAC signature, or API secret. If `GOOGLE_APPS_SCRIPT_URL` is falsy, `sendOtpToEmail` generates a 6-digit OTP in client memory (`localSimulatedOtp`) and displays it via `Alert.alert`. Additionally, `sendOtpToEmail` (lines 3319-3324) queries `public.students` directly as `anon` to check `is_password_set`.
- **Risk:** Anyone can call the Google Apps Script endpoint directly or bypass OTP verification if the endpoint lacks server-side session binding. Client-side `anon` queries against `students` also require permissive `SELECT` RLS.
- **Remediation:** Move OTP generation, storage (hashed with TTL + attempt limit), and verification into a Supabase Edge Function backed by `service_role`, and remove `GOOGLE_APPS_SCRIPT_URL` OTP logic and client-side simulation.

### AUTH-04: Client-Side Self-Healing & Admin Fallback Provisioning (Critical)
- **Location:** `services/supabaseService.js:133-193` (`enrichUser`), `5209-5261` (`saCreateAdminUser`), `context/UserContext.tsx:544-564` (`changePassword`)
- **Observation:**
  1. When `public.users` is missing a row, `enrichUser` inserts into `public.users`, `public.students`, or `public.admins` using `authUser.user_metadata?.role`.
  2. `saCreateAdminUser` falls back to `supabase.auth.signUp({ options: { data: { role, college_id } } })` followed by direct client `.upsert()` into `public.users` and `public.admins`.
  3. `changePassword` updates `is_password_set` and `first_login_completed` directly in `public.users` and `public.students` from the client.
- **Risk:** Reliance on client-side writes to `users`, `students`, and `admins` forces permissive `INSERT`/`UPDATE` RLS policies and creates privilege escalation paths if `user_metadata` or `users` RLS is writable.
- **Remediation:** Handle profile creation/sync exclusively via PostgreSQL `AFTER INSERT ON auth.users` triggers or `service_role` Edge Functions; remove client-side `admins` / `users` role inserts.

### AUTH-05: In-Memory Client Lockout & Offline Cached Session Trust (Medium)
- **Location:** `services/supabaseService.js:536-560` (`failedLoginAttempts`), `context/UserContext.tsx:270-280`
- **Observation:** `loginWithRollNo` tracks failed attempts in an in-memory `Map` (`failedLoginAttempts`), which resets on app restart and does not protect `/auth/v1/token`. In `UserContext.tsx`, if `getSession()` times out and `NetInfo` reports offline, the app trusts `useAuthStore.getState().user` (`cachedUser?.id`) and sets `AUTHENTICATED`.
- **Risk:** Client-side lockout provides no real brute-force protection; offline fallback trusts unverified local storage (`AsyncStorage`).
- **Remediation:** Rely on Supabase GoTrue rate limits / server-side lockout; store session tokens in `expo-secure-store` (encrypted Keychain/Keystore) rather than unencrypted `AsyncStorage` (`lib/supabase.ts:15`).

### AUTH-06: Weak Default Password on Admin Reset & Inconsistent Policy (Medium)
- **Location:** `services/supabaseService.js:671-682`, `supabase/production_security_hardening_v1.sql:85, 153`
- **Observation:** `adminResetUserPassword` defaults the reset password to the student's `date_of_birth` or hardcoded `'FEEDX@2025'`. Meanwhile, `create_college_admin` and `update_admin_password` enforce only `length >= 6`, whereas `complete-activation` enforces 8+ chars with mixed case, digit, and special character.
- **Risk:** Predictable default passwords enable unauthorized login before the student resets them; 6-char admin passwords weaken privileged accounts.
- **Remediation:** Generate cryptographically random one-time reset tokens/passwords and enforce >= 12-character complexity for all admin accounts.
