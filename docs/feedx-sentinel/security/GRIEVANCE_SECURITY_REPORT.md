# Grievance & Support System Security Report

**Audit Scope:** `app/admin-issues.tsx`, `supabase/fix_grievance_system.sql`, `supabase/rls.sql`, `supabase/production_security_audit_patch.sql`, `services/supabaseService.js` (`voteForIssue`, `superAdminApproveIssue`, `superAdminRejectIssue`, `superAdminMergeIssues`, `submitSupportSuggestion`, `submitSupportFeedback`)

---

## 1. Executive Summary

The Grievance & Support System (`issues`, `issue_timeline`, `support_suggestions`, `support_feedbacks`, and `support-attachments`) exhibits **High** severity vulnerabilities in cross-college tenant isolation, anonymous whistleblower PII protection, and student ticket immutability.

---

## 2. Detailed Findings

### GRV-01: Anonymous Grievance Submitter PII Leaked to College Admins (`app/admin-issues.tsx:277-293`) — **High**
- **Observation:** When a student submits an anonymous grievance (`is_anonymous = true`), `app/admin-issues.tsx:169-172` and `247-250` mask `full_name`, `pin_number`, `email`, and `phone` as `'Anonymous Student'` / `'Protected'` **only during CSV export** and UI rendering. However, `fetchIssues()` (`lines 277-293`) queries:
  ```ts
  .from('issues')
  .select('*, users:user_id(id, full_name, email, phone, pin_number, branch, year, college_id), colleges(id, college_name)')
  ```
  and lines 349-352 query `students` and `users` for all `submitterIds`.
- **Impact:** The full PII of anonymous whistleblowers is transmitted in plaintext in the Supabase PostgREST response to any admin client, trivially visible in network traffic or browser DevTools.
- **Remediation:** Expose grievances to College Admins via a PostgreSQL `VIEW` or `SECURITY DEFINER` RPC that nulls out `user_id` and submitter PII whenever `is_anonymous = true` (unless caller is `super_admin` if legal escalation requires it).

### GRV-02: Missing `college_id` Isolation in Grievance RLS (`supabase/fix_grievance_system.sql:74-117`) — **High**
- **Observation:** `"Admin master issues"` and `"Admin master issue_timeline"` grant `FOR ALL TO authenticated` to all roles in `('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')` without checking `u.college_id = issues.college_id`.
- **Impact:** College Admins rely solely on client-side `.eq('college_id', effectiveCollegeId)` (`app/admin-issues.tsx:311`); direct PostgREST queries expose and allow modification of grievances across all colleges.

### GRV-03: Student Self-Update on `issues` in `supabase/rls.sql:111` — **High**
- **Observation:** Policy `"issues-admin-update"` in `rls.sql` uses `USING (user_id = auth.uid() or is_admin())`.
- **Impact:** If `rls.sql` is active (or not superseded by `fix_grievance_system.sql`), a student can `UPDATE` their own `issues` row to set `triage_status = 'approved'`, `status = 'resolved'`, `affected_count = 1000`, or reassign `college_id`.

### GRV-04: Non-Atomic Upvote & Broken Student Permission in `voteForIssue` (`services/supabaseService.js:3020-3030`) — **Medium**
- **Observation:** `voteForIssue` inserts into `issue_votes`, reads `issues.affected_count`, and issues a client-side `UPDATE` on `issues` (`affected_count: currentCount + 1`).
- **Impact:** Subject to lost-update race conditions; under `fix_grievance_system.sql` (which removes student `UPDATE` on `issues`), `voteForIssue` either fails for students or requires overly broad `UPDATE` permissions.
- **Remediation:** Move `affected_count` increment into a PostgreSQL trigger on `issue_votes` or a `SECURITY DEFINER` RPC.

### GRV-05: Support Attachments Bucket Overwrite & `user_id IS NULL` Policies — **Medium**
- **Observation:**
  - `production_security_audit_patch.sql:82-94`: `support-attachments` is a `public = true` bucket, and `feedx_storage_auth_update` allows any `authenticated` user to overwrite any attachment.
  - `production_security_audit_patch.sql:106, 120`: `support_suggestions` and `support_feedbacks` `INSERT` policies allow `WITH CHECK (user_id = auth.uid() OR user_id IS NULL)`, permitting unattributed spam inserts.
  - `services/supabaseService.js:5713-5796`: `submitSupportSuggestion` and `submitSupportFeedback` fall back to inserting into `public.issues` with `SUGG-` / `FB-` prefixes if primary inserts fail.
