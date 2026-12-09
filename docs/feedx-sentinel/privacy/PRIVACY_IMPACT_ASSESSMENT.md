# FEEDX Privacy Impact Assessment (PIA)

**Target Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8, Android `versionCode` 14)  
**Scope:** Static codebase inspection only (no source, backend, or SQL files modified).  
**Owner / Legal Entity:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]`

---

## 1. Executive Summary
FEEDX is a **mixed-age** institutional polytechnic student identity, academic utility, community, and campus grievance mobile application built with Expo / React Native and backed by Supabase (`https://ktontqbfcinzqvalxyqd.supabase.co`). Per Management's confirmed audience architecture, FEEDX serves a **predominantly minor (under-18) polytechnic student audience alongside adult (18+) students, authorised faculty, administrators, and Super Admins** (neither children-only nor adults-only). The app processes personal identity data (name, email, phone, date of birth, roll/PIN number), academic metadata, user-uploaded photos/attachments, community interactions, and **high-sensitivity campus safety grievances** (Anti-Ragging, Harassment, Girls-Related Safety).

Static inspection identified **five critical privacy and compliance gaps** that require engineering remediation and management decisions prior to public Google Play release.

---

## 2. High-Risk Processing Activities & Findings

### Finding 1: Grievance "Anonymous Toggle" Does Not Strip `user_id` Client-Side (HIGH)
- **Evidence:** `screens/SupportScreen.js:54` FAQ states: *"When the 'Anonymous Toggle' is on, your personal identifiers are completely stripped before saving to the database."*
- **Actual Code Behavior:**
  - `screens/SupportScreen.js:367-368` sets `is_anonymous: issueAnonymous` **and** `user_id: user.id` in the `issues` insert payload.
  - `screens/SupportScreen.js:445-446` (`support_suggestions`) and `screens/SupportScreen.js:477-478` (`support_feedbacks`) likewise send `user_id: user.id` even when `is_anonymous` is `true`.
- **Impact:** Misleading privacy representation to students reporting sensitive safety issues (Anti-Ragging, Harassment, Girls-Related Safety). Unless a Supabase database trigger/RLS policy strips or hides `user_id` server-side (unverified in client repo), the user's identity remains linked to the ticket in the database (and is also needed for `My Reports & Tickets` query at `screens/SupportScreen.js:147-149`).

### Finding 2: No In-App Account Deletion Flow & Unverified Web Deletion Portal (CRITICAL — Google Play Blocker)
- **Evidence:** Static search across `app/`, `screens/`, `services/`, and `context/` found **zero** self-service account deletion or deactivation flows for students/users. `app/institutional-settings.tsx` only offers "Sign Out". Only Superadmin tools (`services/supabaseService.js:2045, 2094`, `app/super-admin/admins.tsx:292`) can delete accounts.
- **Impact:** Violates Google Play's Account Deletion Policy (mandatory for apps that support account creation/authenticated accounts — requires both an in-app deletion path and an external web deletion link).

### Finding 3: Missing Privacy Policy Document & Broken Consent Gate (CRITICAL — Google Play Blocker)
- **Evidence:**
  - `app/institutional-settings.tsx:133` "Privacy Policy" row triggers a one-line `Alert.alert('Privacy Policy', 'Your student details are encrypted and stored securely within Supabase.')` rather than opening a full Privacy Policy screen or external URL.
  - `app/welcome.tsx:64-68` `handleGetStarted()` silently sets `storage.set('terms_accepted_v1', 'true')` when the user taps "Get Started", bypassing `app/terms-conditions.tsx` explicit checkbox consent.
  - `app/terms-conditions.tsx:204` references a "Privacy Policy" link in plain text without a clickable document or URL.
- **Impact:** Violates Google Play User Data Policy (requires a valid, publicly accessible Privacy Policy URL in Play Console and in-app, plus prominent disclosure/consent where applicable).

### Finding 4: Undisclosed Third-Party Processors (Cloudinary & Google Apps Script) (HIGH)
- **Evidence:**
  - `services/uploadService.ts:7-36, 163`: `uploadImageToSupabaseStorage` falls back to an unsigned Cloudinary upload (`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, default `kctzl9wq` / preset `community_uploads`) if Supabase Storage buckets fail, despite `services/cloudinaryService.ts:5` comment claiming *"Completely eliminates Cloudinary dependency across the entire app."*
  - `lib/supabase.ts:44` & `services/supabaseService.js:1238-1275, 3338-3400`: `GOOGLE_APPS_SCRIPT_URL` receives student PII (`full_name`, `email`, `roll_number`, `eventTitle`, `studentId`) for event registration Google Sheets sync and email OTP dispatch.
- **Impact:** Neither Cloudinary nor Google Apps Script is disclosed in `terms-conditions.tsx` or `institutional-settings.tsx`. Data Safety declarations must include all third-party processors.

### Finding 5: Excessive Android Permissions & Legacy Storage Fallback (MEDIUM-HIGH)
- **Evidence:** `android/app/src/main/AndroidManifest.xml:5-7` declares `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, and `RECEIVE_BOOT_COMPLETED`.
  - `app.json:51` sets `"recordAudioAndroid": false` in `expo-camera`, yet `RECORD_AUDIO` remains in `AndroidManifest.xml:6`.
  - `SYSTEM_ALERT_WINDOW` is typically a dev/debug artifact (React Native Metro error overlay) and is flagged in Play Console if left in release builds without justification.
  - `context/UserContext.tsx:114-145` & `store/storage.ts:13-22`: Auth state (`auth-store-v3`) and Supabase tokens (`sb-*`) are persisted in MMKV / AsyncStorage rather than encrypted Android Keystore (`expo-secure-store`). Note: `allowBackup="false"` is properly set in `app.json:21` and `AndroidManifest.xml:18`.

---

## 3. Data Flow Summary
1. **Authentication & Session:** Student/admin logs in via Supabase Auth -> JWT/Refresh Token stored in `AsyncStorage` (`lib/supabase.ts:30`) + user profile cached in `MMKV` / `AsyncStorage` (`store/useAuthStore.ts:42-43`). Fresh APK builds (`CURRENT_BUILD_SIGNATURE` mismatch in `UserContext.tsx:108-145`) purge legacy local sessions.
2. **Profile & Identity:** `app/profile-edit.tsx` and `app/profile-setup.tsx` write PII (name, phone, DOB, gender, branch, year, bio, avatar) to Supabase (`users`, `students`) and local cache (`@feedx_user_profile_*`).
3. **Media Uploads:** `services/uploadService.ts` attempts upload to Supabase Storage buckets (`profile-photos`, `community-images1`, `support-attachments`, `uploads`, `public`) and falls back to Cloudinary (`kctzl9wq`).
4. **OTP & Event Sync:** `services/supabaseService.js` sends `studentId`, `email`, `full_name`, `roll_number` to `GOOGLE_APPS_SCRIPT_URL`.
5. **Superadmin Poll Analytics:** `components/community/CommunityPostCard.tsx:568-579` displays individual voter names and roll/PIN numbers (`Voted by: ...`) to Superadmins.

---

## 4. Recommended Mitigations (Engineering & Governance)
1. **Publish & Link Privacy Policy:** Host a comprehensive Privacy Policy at a public HTTPS URL (`[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]`) and link it in Play Console, `welcome.tsx`, `terms-conditions.tsx`, and `institutional-settings.tsx`.
2. **Implement Account Deletion:** Add an in-app "Delete Account" workflow + public web deletion request URL, defining retention rules for academic/grievance records.
3. **Fix Consent Flow:** Require explicit acceptance on `terms-conditions.tsx` (do not auto-set `terms_accepted_v1` in `welcome.tsx:66`).
4. **Clarify / Enforce Grievance Anonymity:** Either strip `user_id` via server-side RPC/trigger when `is_anonymous = true` or update FAQ wording in `SupportScreen.js:54` to accurately state that `user_id` is retained internally for ticket tracking while hidden from campus-level reviewers.
5. **Remove Unused Permissions:** Strip `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW` from `AndroidManifest.xml` before release build; verify `RECEIVE_BOOT_COMPLETED` necessity.
6. **Audit / Remove Cloudinary Fallback:** Remove unsigned Cloudinary fallback in `services/uploadService.ts` if Supabase Storage is the sole intended processor, or disclose Cloudinary + execute a DPA.
7. **Mixed-Age Safeguarding, 18+ Continuity & Role Separation:**
   - Enforce **minor-first safeguarding** (`utils/ageSafeguarding.ts`), defaulting unverified DOB accounts to minor-safe protections and applying age-appropriate peer/community PII visibility controls without blocking legitimate educational participation.
   - Preserve **account continuity** when a student turns 18 (retaining academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`).
   - Maintain strict separation between age classification and institutional roles/permissions (`utils/roles.ts` — turning 18 never grants admin privileges).
