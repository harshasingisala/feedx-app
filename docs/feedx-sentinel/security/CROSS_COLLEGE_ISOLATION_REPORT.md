# Cross-College Multi-Tenant Isolation Report

**Audit Scope:** `utils/roles.ts`, `context/UserContext.tsx`, `app/admin-issues.tsx`, `supabase/functions/{create-student,send-notification,validate-internship}/index.ts`, `supabase/fix_grievance_system.sql`, `supabase/rls.sql`, `services/supabaseService.js`, `services/gamificationService.ts`

---

## 1. Executive Summary

Multi-tenant isolation between colleges (`college_id` / `institution_id`) is **predominantly enforced in client-side React/JavaScript code rather than PostgreSQL RLS**, creating systemic cross-college data leakage and tampering risks for any authenticated user or compromised College Admin querying Supabase PostgREST directly.

---

## 2. Cross-College Isolation Gaps

### ISO-01: Grievance Tables Lack `college_id` Scoping in RLS (`supabase/fix_grievance_system.sql:74-117`) — **High**
- **Observation:** `"Admin master issues"` and `"Admin master issue_timeline"` grant `FOR ALL TO authenticated` whenever `auth.uid()` has any role in `('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')`, with **zero `college_id` predicate**.
- **Client Reliance:** `app/admin-issues.tsx:308-322, 379-399` attempts to isolate College Admins by adding `.eq('college_id', effectiveCollegeId)` and filtering in JS.
- **Impact:** Any College Admin can query, update, resolve, or delete grievances (`issues`) and chat timelines (`issue_timeline`) belonging to **other colleges** via PostgREST.

### ISO-02: Role Normalization Mismatch Across Client & Backend (`context/UserContext.tsx:715`, `services/supabaseService.js:1455`) — **Medium**
- **Observation:** `utils/roles.ts:1-7` defines 5 admin roles: `'admin'`, `'super_admin'`, `'inst_admin'`, `'college_admin'`, `'campus_admin'`. However:
  - `UserContext.tsx:715` defines `isCollegeAdmin` as `['admin', 'super_admin', 'inst_admin']` (missing `college_admin`, `campus_admin`).
  - `supabaseService.js:1455` (`verifyEventRegistrationQR`) defines `isCollegeAdmin` as `scannerRole === 'admin' || scannerRole === 'inst_admin'` (missing `college_admin`, `campus_admin`).
  - `production_security_hardening_v1.sql:245, 647` checks `('admin', 'inst_admin', 'super_admin', 'college_admin')` (missing `campus_admin`).
- **Impact:** Inconsistent role checks cause authorization bypasses (e.g., `college_admin` or `campus_admin` skipping the college-match check in `verifyEventRegistrationQR`) or broken admin access.

### ISO-03: Edge Function College-Scoping Gaps — **Medium**
- **`validate-internship/index.ts:49-71`:** Allows any College Admin (`admin`, `inst_admin`, `college_admin`, `campus_admin`) to insert into `internships` without setting or validating `college_id`.
- **`create-student/index.ts:70`:** `assignedCollegeId = actorRole === 'super_admin' ? (body.college_id || null) : (actor?.college_id || body.college_id || null)`. If a College Admin's `users.college_id` is `NULL`, they can supply an arbitrary `body.college_id` to create students in another college.
- **`send-notification/index.ts:58-63`:** Cross-college recipient check `if (actorRole !== 'super_admin' && user_id && actor?.college_id)` is skipped if `actor.college_id` is `NULL`.

### ISO-04: Global Cross-College Queries in QR Verification & Gamification — **Medium**
- **`verifyStudentFeedxId` (`services/supabaseService.js:402-442`):** Queries `students` globally by `feedx_id` or `roll_number` with no `college_id` filter for non-super-admins.
- **`verifyQrAttendance` (`services/supabaseService.js:5302-5355`):** Performs no college check on the event or student.
- **`fetchLeaderboard` (`services/gamificationService.ts:1140-1183`):** Queries `student_wallets`, `users`, and `daily_streaks` globally across all colleges.

---

## 3. Recommended Remediation
1. Add `AND (u.role = 'super_admin' OR u.college_id = table.college_id)` to all admin RLS policies (`issues`, `issue_timeline`, `students`, `users`, `events`, `event_registrations`, `support_suggestions`, `support_feedbacks`).
2. Enforce `NOT NULL` on `college_id` for all non-`super_admin` admin accounts in `users` and `admins`.
3. Reject `create-student` and `send-notification` calls from non-`super_admin` actors if `actor.college_id` is `NULL`, and remove `body.college_id` fallback.
4. Centralize PostgreSQL role checks in `check_is_active_admin_or_super_admin()` and align `UserContext.tsx` and `supabaseService.js` with `utils/roles.ts`.
