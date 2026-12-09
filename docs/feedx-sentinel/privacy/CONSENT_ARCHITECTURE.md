# FEEDX Consent & Notice Architecture

**Target Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Inspected Files:** `app/welcome.tsx`, `app/terms-conditions.tsx`, `app/institutional-settings.tsx`, `context/UserContext.tsx`, `screens/SupportScreen.js`, `app/profile-edit.tsx`, `app/super-admin/events/scanner.tsx`.

---

## 1. Current Consent Mechanisms (As-Built)

### A. Terms & Privacy Acceptance (`terms_accepted_v1`)
- **Implicit Auto-Acceptance Bug (`app/welcome.tsx:64-69, 284-295`):**
  - On `WelcomeScreen`, tapping **"Get Started"** executes `handleGetStarted()`, which writes `storage.set('terms_accepted_v1', 'true')` to local MMKV/AsyncStorage **without** requiring the user to open `terms-conditions.tsx` or check any consent box.
  - Below the button, a passive label states: *"By continuing, you agree to our Terms & Privacy Policy"* which opens `/terms-conditions?viewOnly=true` (where the checkbox is hidden per `app/terms-conditions.tsx:176-185`).
- **Standalone Terms Screen (`app/terms-conditions.tsx:34-61, 186-229`):**
  - When `viewOnly !== 'true'`, `TermsConditionsScreen` renders an explicit checkbox: *"I have read, understood, and agree to the Terms & Conditions and Privacy Policy"* and an **"Accept & Continue"** button that sets `terms_accepted_v1 = 'true'`.
  - **Gap 1:** The "Privacy Policy" text in line 204 is not a clickable link and no Privacy Policy document exists in the app.
  - **Gap 2:** Acceptance is stored **only locally** in MMKV/AsyncStorage (`terms_accepted_v1`) — there is **no server-side consent timestamp, version, or user ID audit log** in Supabase.
  - **Gap 3:** On fresh APK build signature mismatch (`context/UserContext.tsx:117`), `storage.remove('terms_accepted_v1')` is called, clearing local consent state.

### B. In-App Privacy Policy Notice (`app/institutional-settings.tsx:133-137`)
- Tapping **"Privacy Policy"** in `Institutional Settings` does not open a policy document or URL; it displays:
  > `Alert.alert('Privacy Policy', 'Your student details are encrypted and stored securely within Supabase.')`
- This is insufficient under Google Play User Data Policy and applicable data protection laws (e.g., India DPDP Act 2023).

### C. Runtime OS Permission Prompts (Just-in-Time)
- **Media Library (`app/profile-edit.tsx:407-411`):** Requests `ImagePicker.requestMediaLibraryPermissionsAsync()` when user taps "Change photo".
- **Camera (`app/super-admin/events/scanner.tsx:55, 179-182`):** Uses `useCameraPermissions()` for event QR scanning with a manual fallback option.
- **Document Picker (`app/profile-setup.tsx:103`, `screens/SupportScreen.js:247`):** Uses `expo-document-picker` (Android SAF intent, no broad storage permission required on modern Android).

### D. Grievance Anonymity Notice (`screens/SupportScreen.js:54, 367-368, 1084`)
- `SupportScreen.js` provides an `Anonymous Toggle` (`issueAnonymous` defaults to `true`, `suggAnonymous` defaults to `true`, `fbAnonymous` defaults to `false`).
- **Critical Discrepancy:** The FAQ (`line 54`) claims personal identifiers are *"completely stripped before saving to the database"*, but the client payload (`lines 368, 446, 478`) still sends `user_id: user.id`.

### E. Notification & Exam Alert Preferences (`app/institutional-settings.tsx:20-44`)
- Local `AsyncStorage` toggles (`@feedx_pref_notifs`, `@feedx_pref_exam_alerts`) control user preferences locally; no remote push notification consent/token registration was observed in the inspected files.

---

## 2. Target Consent Architecture Recommendations
1. **Gate Onboarding on Explicit Consent:** Remove silent `storage.set('terms_accepted_v1', 'true')` from `welcome.tsx:66` or route new users through `terms-conditions.tsx` (non-viewOnly) before login/activation.
2. **Host & Link Real Privacy Policy:** Publish a full Privacy Policy URL (`[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]`) and link it from `welcome.tsx`, `terms-conditions.tsx`, and `institutional-settings.tsx`.
3. **Server-Side Consent Audit Trail:** Record `terms_version`, `privacy_version`, and `accepted_at` timestamp in Supabase `users` table upon acceptance.
4. **Separate Optional Consents:** Obtain explicit opt-in/disclosure for any third-party data sync (e.g., Google Sheets event sync) and clarify grievance `user_id` handling.
5. **Mixed-Age Minor-First Consent & 18+ Majority Transition (`utils/ageSafeguarding.ts`, `utils/roles.ts`):**
   - Support both under-18 (predominantly minor) and 18+ student accounts alongside authorised faculty, administrators, and Super Admins, applying a **fail-safe minor default** whenever DOB is unverified and enforcing age-appropriate peer/community PII visibility protections without blocking educational participation.
   - Preserve **account continuity** when a student turns 18 (academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`) to transition from guardian-backed consent to direct adult consent.
   - Keep age classification strictly separate from institutional roles and permissions (`utils/roles.ts` — turning 18 never grants admin privileges).
