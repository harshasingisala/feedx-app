# Account Deletion & Deactivation Verification Report

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Verification Method:** Static inspection of `context/UserContext.tsx`, `app/institutional-settings.tsx`, `screens/ProfileScreen.js`, `app/profile-edit.tsx`, `services/supabaseService.js`, and `app/super-admin/*`.

---

## 1. Verification Result: **FAIL — NON-COMPLIANT WITH GOOGLE PLAY ACCOUNT DELETION POLICY**

There is **no self-service account deletion or account deactivation flow** available to students or regular users anywhere in the mobile application.

### Observed Codebase Evidence
1. **Institutional Settings (`app/institutional-settings.tsx:106-166`):**
   - Under `ACCOUNT & PRIVACY`, the only options are:
     - `Edit Personal Info` (`/profile-edit`)
     - `Security & Password` (`/change-password`)
     - `Report a Bug` (`/report-bug`)
     - `Terms & Conditions` (`/terms-conditions`)
     - `Privacy Policy` (triggers a static `Alert.alert` at line 133)
     - `About FEEDX` (`/about-feedx`)
     - `Sign Out` (calls `signOut()` at line 154)
   - There is **no** "Delete Account" or "Deactivate Account" button or screen.
2. **Sign Out Only Clears Local Session (`context/UserContext.tsx:584-626`):**
   - `signOut()` calls `logout()`, clears `useAuthStore`, removes `auth-store*` keys from MMKV, clears `roadmapService` local progress, clears React Query cache, and removes `sb-*` / `supabase` / `auth` / `session` keys from `AsyncStorage`.
   - It does **not** delete or anonymize any user record in Supabase (`auth.users`, `users`, `students`, `issues`, `community_posts`, etc.).
3. **Admin-Only Deletion (`services/supabaseService.js:2045-2046, 2094-2095`, `app/super-admin/admins.tsx:292-347`, `app/super-admin/index.tsx:420`):**
   - `adminDeleteStudentProfile(userId)` and `adminDeleteAdmin(userId)` exist only for Superadmin/Admin use (`supabase.from('users').delete().eq('id', userId)`).
   - Account suspension (`is_active: false`) is likewise admin-controlled (`app/super-admin/admins.tsx:340`, checked on login/restore in `context/UserContext.tsx:193, 209, 226, 332, 509`).
4. **Web Deletion URL:**
   - `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` — No public web account-deletion portal URL is referenced in the app or `app.json`.

---

## 2. Google Play Policy Requirement & Gap Analysis
Google Play requires any app that supports account creation/authenticated accounts to provide:
1. **In-App Account Deletion Path:** Easily discoverable inside the app (e.g., `Institutional Settings -> Account & Privacy -> Delete Account`).
2. **Web Deletion Link:** A publicly accessible web URL entered in Play Console Data Safety where users can request account & data deletion without reinstalling the app.
3. **Full Data Deletion vs. Legal/Academic Retention:** Deleting the user account must delete associated personal data, or clearly disclose any data retained for legitimate institutional/legal reasons (e.g., anti-ragging/harassment audit logs or academic records) and the retention period.

---

## 3. Required Remediation & Management Decisions
- **Engineering:** Implement an in-app "Delete Account" / "Request Account Deletion" flow (with re-authentication / confirmation and a Supabase Edge Function or RPC that deletes/anonymizes `auth.users` and dependent PII tables) AND deploy a corresponding web deletion request page.
- **Management Decision Required:** Confirm whether institutional student accounts (pre-provisioned by colleges) should support immediate self-service deletion or verified deletion request workflow, and define retention rules for grievance/academic records (`[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]`).
