# FEEDX Information Security Policy

**Organization:** `[MANAGEMENT CONFIRMATION REQUIRED — LEGAL ENTITY]`  
**Scope:** FEEDX Mobile App (`com.bhanu121245.feedx`), Supabase Backend (`ktontqbfcinzqvalxyqd.supabase.co`), Edge Functions, Google Apps Script Integrations, and Operational Admin Access  
**Owner:** `[MANAGEMENT CONFIRMATION REQUIRED — CISO / SECURITY LEAD]`  
**Status:** Draft — Pending Engineering Security Remediation

---

## 1. Purpose & Security Principles
This policy establishes baseline technical and organizational security controls to protect student PII, academic records, Digital IDs, and high-sensitivity safety grievances (Anti-Ragging, Harassment, Girls-Related Safety) in alignment with India's **IT Rules, 2011 (Reasonable Security Practices)** and **DPDP Act, 2023 (Section 8(5))**.

---

## 2. Core Technical Controls & Required Remediations

| Domain | Mandatory Policy Standard | Current Verified State & Required Action |
| :--- | :--- | :--- |
| **Access Control & Tenant Isolation** | Least-privilege RBAC enforced server-side in PostgreSQL RLS and Edge Functions; strict `college_id` isolation for Institutional Admins. | **GAP:** `fix_streak_and_wallet_permissions.sql` uses `USING (true)`, `rls.sql` allows role/issue self-update, and `fix_grievance_system.sql` / `validate-internship` lack `college_id` checks. **Action:** Remove permissive SQL policies; enforce `college_id` RLS and `SECURITY DEFINER` RPCs. |
| **Authentication & Token Storage** | Strong passwords/OTP, server-side rate limiting (not spoofable headers), and encrypted local token storage (`expo-secure-store`). | **GAP:** Tokens are stored in `AsyncStorage`/`MMKV` (`lib/supabase.ts:30`); `verify-identity` rate limit uses spoofable `X-Forwarded-For`. `allowBackup="false"` is set. **Action:** Migrate tokens to `expo-secure-store` and fix rate-limit keying. |
| **Encryption & E2EE Disclosure** | All API/storage traffic must use HTTPS/TLS 1.2+. Do not claim E2EE unless implemented. | HTTPS/TLS is used for Supabase, Google Apps Script, and Cloudinary. **No E2EE is implemented.** Confirm Supabase encryption-at-rest (`MDR-10`). |
| **Grievance Confidentiality** | Anonymous grievances (`is_anonymous = true`) must not leak submitter PII to College Admins. | **GAP:** `admin-issues.tsx:277` receives plaintext submitter PII in PostgREST responses. **Action:** Restrict admin reads to a `VIEW`/`RPC` that masks `user_id` & PII. |
| **Digital ID & QR Integrity** | QR verification must use short-lived, server-signed cryptographic tokens (HMAC-SHA256 / Ed25519). | **GAP:** `idService.ts` and `ticket.tsx` use static/predictable IDs (`QR-01`, `QR-02`). **Action:** Deploy signed QR tokens & server-side verification RPC. |
| **Gamification Integrity** | All wallet, streak, and reward mutations must occur via server-verified RPCs with daily caps. | **GAP:** `gamificationService.ts` has direct-table fallbacks and `award_student_activity` trusts client `p_reference_id`. **Action:** Remove client fallbacks & harden RPCs. |
| **Secrets & External APIs** | No hardcoded secrets or unauthenticated webhooks. | **GAP:** `GOOGLE_APPS_SCRIPT_URL` in `lib/supabase.ts:44` is unauthenticated; `uploadService.ts` has unsigned Cloudinary fallback (`kctzl9wq`). **Action:** Authenticate Apps Script via Edge Function proxy + secret; remove Cloudinary fallback. |
| **Android Build Hardening** | Minimal permissions; remove dev/debug permissions before release. | **GAP:** `AndroidManifest.xml:6-7` declares unused `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW`. **Action:** Strip both before Play release. |

---

## 3. Vulnerability Management & Audit Logging
- Run `npm audit` and dependency checks prior to every release (`DEPENDENCY_SECURITY_REPORT.md`).
- Retain immutable audit logs for Superadmin actions (`adminDeleteStudentProfile`, role changes), grievance triage, and reward redemptions for `[NOT VERIFIED — LOG RETENTION PERIOD, e.g., 180 days minimum per CERT-In Directions]`.
