# FEEDX Project Sentinel — Production Readiness & Final Verdict

**Date:** 2026-12-09  
**Branch:** `harsha`  
**Final Verdict:** **NO-GO (Production / Google Play Release Blocked)**

---

## 1. Verdict Rationale
While Project Renaissance successfully unified the frontend UI/UX (`npx tsc --noEmit` PASS, 21 real mobile-viewport screenshots verified, 0 unauthorized backend edits), **Project Sentinel** uncovered **critical backend authorization, privacy, and Google Play policy blockers** that prevent public release until remediated and approved by FEEDX management:

### Critical & High Release Blockers
1. **Self-Privilege Escalation (`VULN-001`, Critical):** `supabase/rls.sql:16-17` (`users-own-update`) permits authenticated users to update their own `public.users` row without restricting `role`, `college_id`, or `is_active`.
2. **Wallet / Streak Table Exposure (`VULN-002`–`VULN-004`, Critical/High):** `supabase/fix_streak_and_wallet_permissions.sql` grants `ALL` (`USING (true)`) to `anon`/`authenticated` on 10 gamification/wallet tables, and `award_student_activity` permits client-controlled `p_reference_id` token farming.
3. **Cross-College Grievance Exposure & Broken Anonymous Toggle (`VULN-009`, `VULN-010`, High):** `fix_grievance_system.sql` allows cross-college admin reads on `issues` (scoped only in UI), and `SupportScreen.js` / `admin-issues.tsx` still transmit and fetch `user_id` PII when `is_anonymous = true`.
4. **Missing Self-Service Account Deletion (Google Play Blocker):** No in-app deletion UI or public web deletion URL exists (`institutional-settings.tsx` only offers `Sign Out`).
5. **Missing Privacy Policy & Silent Consent (`welcome.tsx`, `institutional-settings.tsx`, `terms-conditions.tsx`):** `welcome.tsx` sets `terms_accepted_v1 = 'true'` without showing terms; `institutional-settings.tsx` shows a stub `Alert.alert` for Privacy Policy.
6. **Undisclosed Third-Party Processors & Unverified Official Affiliation:** `uploadService.ts` falls back to unsigned Cloudinary; `supabaseService.js` sends student PII to `GOOGLE_APPS_SCRIPT_URL`; `about-feedx.tsx` & `terms-conditions.tsx` display Government of Telangana / IAS officer branding without documented authorization.
7. **Android Release Artefact & Permissions:** `AndroidManifest.xml` includes `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, and `RECEIVE_BOOT_COMPLETED`; no production-signed ARM64 AAB has been built or 16 KB verified yet.

## 2. Immediate Pre-Release Remediation Path (Requires Management Approval)
1. Approve and apply the backend RLS & RPC hardening patches (`users` column update trigger/policy, revoke `anon` wallet grants, server-side `award_student_activity` idempotency, college-scoped `issues` RLS, true anonymous grievance stripping).
2. Implement in-app + web Account Deletion, link the live Privacy Policy URL, and enforce explicit Terms/Guardian consent at registration.
3. Strip unused `RECORD_AUDIO` / `SYSTEM_ALERT_WINDOW` / `RECEIVE_BOOT_COMPLETED` permissions from the merged release manifest, clean `supabase/` test SQL scripts, and build/test the production-signed ARM64 AAB.
