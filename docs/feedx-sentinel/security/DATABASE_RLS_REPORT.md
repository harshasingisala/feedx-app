# Database & Row Level Security (RLS) Audit Report

**Audit Scope:** `supabase/rls.sql`, `supabase/production_security_hardening_v1.sql`, `supabase/production_security_audit_patch.sql`, `supabase/fix_grievance_system.sql`, `supabase/fix_streak_and_wallet_permissions.sql`

---

## 1. Executive Summary

The SQL migration history in `supabase/` contains **conflicting security states**. While `production_security_hardening_v1.sql` and `production_security_audit_patch.sql` introduce important `SECURITY DEFINER` controls, `fix_streak_and_wallet_permissions.sql` contains dangerously permissive `GRANT ALL` and `USING (true)` policies for `anon` and `authenticated`, `rls.sql` permits self-escalation on `public.users`, and Section B of `production_security_audit_patch.sql` (closing public reads on `students` and `users`) remains **commented out**.

---

## 2. Critical & High RLS Findings

### RLS-01: Privilege Escalation via `users-own-update` Policy (`supabase/rls.sql:16-17`) — **Critical**
- **Definition:**
  ```sql
  create policy "users-own-update" on public.users for update using (auth.uid() = id or is_admin())
  ```
- **Root Cause:** No `WITH CHECK` clause, column-level `GRANT`, or `BEFORE UPDATE` trigger prevents an authenticated user from updating sensitive columns on their own `public.users` row (`role`, `college_id`, `is_active`, `gold_coins`, `xp`).
- **Impact:** Any student can elevate their own `role` to `'super_admin'` or `'admin'` via PostgREST, immediately satisfying `check_is_active_super_admin()` (`production_security_hardening_v1.sql:18-36`) and gaining full platform control.
- **Remediation:** Restrict `users` updates to safe profile columns via column-level grants or a `BEFORE UPDATE` trigger rejecting changes to `role`, `college_id`, and `is_active` unless `check_is_active_super_admin()` is true.

### RLS-02: Wide-Open `anon`/`authenticated` Policies in `fix_streak_and_wallet_permissions.sql` — **Critical**
- **Location:** `supabase/fix_streak_and_wallet_permissions.sql:20-74, 237`
- **Observation:**
  - `GRANT ALL ON TABLE` to `authenticated, anon, service_role` on 10 gamification/reward tables (`daily_streaks`, `student_wallets`, `coin_transactions`, `reward_transactions`, `daily_task_completions`, `daily_quiz_attempts`, `daily_quiz_answers`, `student_lesson_progress`, `reward_catalog`, `reward_redemptions`).
  - `FOR SELECT`, `FOR INSERT`, `FOR UPDATE` policies on `daily_streaks`, `student_wallets`, and `coin_transactions` all use `USING (true)` / `WITH CHECK (true)`.
  - `GRANT EXECUTE ON FUNCTION public.award_student_activity(...) TO authenticated, anon, service_role;` (line 237).
- **Impact:** If this script was applied after (or alongside) `production_security_hardening_v1.sql`, **any unauthenticated (`anon`) or authenticated user** can read and overwrite every student's wallet balance, gold coins, XP, and streaks directly via PostgREST.
- **Remediation:** Immediately drop all `USING (true)` / `WITH CHECK (true)` write policies, revoke `INSERT`/`UPDATE`/`DELETE` from `anon` and `authenticated` on wallet/streak/ledger tables, and restrict `SELECT` to `student_id = auth.uid()` (or college-scoped admin).

### RLS-03: `NULL` `auth.uid()` Bypass Pattern in `SECURITY DEFINER` RPCs — **High**
- **Location:** `supabase/production_security_hardening_v1.sql:241, 378, 488, 643`
- **Observation:** Four `SECURITY DEFINER` RPCs (`award_student_activity`, `convert_tokens_to_gold_coins`, `redeem_reward`, `cancel_event_registration_secure`) check:
  ```sql
  IF v_caller_uid IS NOT NULL AND v_caller_uid != p_student_id THEN
      RAISE EXCEPTION 'Unauthorized...';
  END IF;
  ```
- **Root Cause:** If `auth.uid()` is `NULL` (e.g., if `anon` retains `EXECUTE` via `fix_streak_and_wallet_permissions.sql:237` or default `PUBLIC` execute privileges), `v_caller_uid IS NOT NULL` evaluates to `FALSE`, **skipping the authorization check entirely**!
- **Remediation:** Change the guard to `IF v_caller_uid IS NULL OR (v_caller_uid != p_student_id AND ...) THEN RAISE EXCEPTION ...` and explicitly `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon`.

### RLS-04: Commented-Out PII Lockdown on `students` and `users` — **High**
- **Location:** `supabase/production_security_audit_patch.sql:166-218` (Section B)
- **Observation:** Section B—which drops `students_read_all`, `Allow public read for OTP check`, `students_anon_select`, `users_read_all`, `users_anon_select`, and revokes `create_activation_session` from `anon`—is wrapped in `/* ... */` comments because `loginWithRollNo` / `sendOtpToEmail` still fall back to direct client queries.
- **Impact:** Until Section B is executed, `anon` and `authenticated` users can query `public.students` and `public.users` across all colleges.
- **Remediation:** Remove direct `anon` table queries in `services/supabaseService.js` (`loginWithRollNo`, `sendOtpToEmail`) and execute Section B.

### RLS-05: Student Self-Update on `issues` & `applications` (`supabase/rls.sql:45, 111`) — **High**
- **Observation:** `applications-admin-update` (`using (user_id = auth.uid() or is_admin())`) and `issues-admin-update` (`using (user_id = auth.uid() or is_admin())`) allow students to `UPDATE` their own application and grievance records.
- **Impact:** Students can self-approve grievances (`triage_status = 'approved'`), mark tickets `'resolved'`, or alter `affected_count` / `college_id`. (Note: `fix_grievance_system.sql` replaces `issues` policies with `Admin master issues` + student `SELECT`/`INSERT`, so whichever ran last governs.)

### RLS-06: Incomplete `is_admin()` Role List (`supabase/rls.sql:1-8`) — **Medium**
- **Observation:** `is_admin()` in `rls.sql` checks only `role = 'admin'`, missing `'super_admin'`, `'inst_admin'`, `'college_admin'`, `'campus_admin'`.
- **Remediation:** Standardize all RLS policies to use `check_is_active_admin_or_super_admin()` (and add college-scoping where applicable).

### RLS-07: Permissive Storage `UPDATE` Policy (`supabase/production_security_audit_patch.sql:70-95`) — **Medium**
- **Observation:** All 5 buckets (`profile-photos`, `support-attachments`, `uploads`, `community-images1`, `resumes`) are `public = true`, and `feedx_storage_auth_update` allows any `authenticated` user to `UPDATE` any object in those buckets without an `owner = auth.uid()` or path-prefix check.
- **Remediation:** Enforce `(storage.foldername(name))[1] = auth.uid()::text` or `owner = auth.uid()` on `INSERT`/`UPDATE`/`DELETE`, and make `resumes` and `support-attachments` private buckets with signed URLs.
