# FEEDX — Google Play Data Safety Declarations

**Application:** FEEDX (`com.bhanu121245.feedx` in `app.json` & `android/app/build.gradle`; target `com.feedxpolytechnic.app` — founder package ID confirmation pending)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Evidence Basis:** `PERSONAL_DATA_INVENTORY.csv`, `THIRD_PARTY_PROCESSOR_REGISTER.csv`, `DATA_SAFETY_EVIDENCE_MATRIX.csv`  
**Status:** Reconciled with Project Fortress Codebase — Final Play Console paste gated on founder confirmation (package ID, Resend/Supabase DPA status, `[PENDING DESIGNATION]` officers, signed production AAB)

---

## 1. Overview & Security Practices
- **Does your app collect or share any of the required user data types?** **Yes**
- **Is all of the user data collected by your app encrypted in transit?** **Yes (HTTPS/TLS)** — All backend requests route over HTTPS/TLS to Supabase (`https://ktontqbfcinzqvalxyqd.supabase.co`) and server-side Resend (`https://api.resend.com/emails`). Legacy Google Apps Script and unsigned Cloudinary fallback have been removed.
- **Do you provide a way for users to request that their data is deleted?** **Yes** — **BOTH** paths are verified:
  1. **In-App:** `Profile -> Institutional Settings -> Account & Privacy -> Account & Data Deletion` (`app/account-deletion.tsx` calling `submit_account_deletion_request` RPC).
  2. **Web Portal (Email-Only):** `https://www.feedxpolytechnic.com/account-deletion` (`website/account-deletion/index.html` with `mailto:feedxhub@gmail.com` verification instructions; no unauthenticated public web form).
- **Is your app free of third-party advertising?** **Yes** (no AdMob, no `AD_ID`, and no ad SDKs in `package.json` or `AndroidManifest.xml`).

---

## 2. Service Providers vs. Reportable Data Sharing
Under Google Play's Data Safety policy, transferring user data to a **service provider** strictly to process data on the developer's behalf is treated differently from **sharing** with independent third parties, provided the service provider is contractually bound (DPA) and does not use the data for its own purposes:
- **Supabase (Primary Backend Service Provider):** Hosts Auth, Postgres database, Realtime, Edge Functions, and scoped Storage buckets (`DPA verification pending founder confirmation`).
- **Resend (`api.resend.com` — Transactional OTP Email Service Provider):** Invoked server-side by `supabase/functions/otp-auth/index.ts` solely to deliver one-time verification codes (OTP) to the user's email address (`DPA verification pending founder confirmation`).
- **Expo (Build & App Runtime):** Application framework/runtime (`expo.modules.updates.ENABLED=false` in `AndroidManifest.xml`).
- **Removed Legacy / Fallback Integrations (Verified `0` active paths):**
  - **Google Apps Script:** **REMOVED** (`0` references in codebase).
  - **Cloudinary (Unsigned Fallback):** **REMOVED** (`0` references in `services/uploadService.ts`).
  - **DiceBear PII URLs:** **REMOVED** (local initials avatar fallback; static preset assets only, zero user PII transmitted).

---

## 3. Data Types Mapping (Collected, Required/Optional, Purposes)

| Play Console Category | Data Type | Collected? | Shared? (External) | Ephemeral? | Required or Optional | Declared Purpose(s) | Verification Notes |
|---|---|---|---|---|---|---|---|
| **Personal info** | **Name** | Yes | No (Supabase service provider; Digital ID Share is user-initiated) | No | Required | App functionality; Account management | `app/profile-edit.tsx`, `users`/`students`; Apps Script removed |
| **Personal info** | **Email address** | Yes | No (Supabase & Resend OTP email service providers; DPA verification pending) | No | Required | App functionality; Account management; Security/OTP | `context/UserContext.tsx`, `supabase/functions/otp-auth/index.ts` |
| **Personal info** | **User IDs** (Roll/PIN/FEEDX ID/UUID) | Yes | No (Supabase service provider; Digital ID Share is user-initiated) | No | Required | App functionality; Account management | `IDGeneratorScreen.js` share is user-initiated |
| **Personal info** | **Phone number** | Yes | No | No | Optional | App functionality; Account management | Optional in profile setup/edit |
| **Personal info** | **Other info** (DOB, Gender, College, Branch, Year, Bio) | Yes | No | No | Optional / Required on student profile edit (DOB) | App functionality; Minor-first safeguarding (`utils/ageSafeguarding.ts`) | Mixed-age (13–15, 16–17, 18+); fail-safe minor default & 18+ consent review |
| **Photos and videos** | **Photos** | Yes | No (Supabase Storage only; Cloudinary fallback removed) | No | Optional | App functionality; User-generated content | Profile avatar, community posts, grievance attachments (`services/uploadService.ts`) |
| **Files and docs** | **Files and docs** | Yes | No | No | Optional | App functionality | Admin resource PDFs & document picker |
| **App activity** | **App interactions** | Yes | No | No | Optional (on use) | App functionality | Community likes, comments, polls, Quick Learn, roadmaps |
| **App activity** | **Other user-generated content** | Yes | No | No | Optional | App functionality; Safety/Moderation | Community posts, campus grievances, feedback |
| **Location** | **Approximate / Precise location** | **No** | No | N/A | N/A | Not collected | Grievance location is manual text only; no location permissions |
| **Audio** | **Voice or sound recordings / Music** | **No** | No | N/A | N/A | Not collected | `RECORD_AUDIO` ABSENT from `AndroidManifest.xml` (`recordAudioAndroid: false`) |
| **App info and performance** | **Crash logs / Diagnostics** | **No** (Not collected by third-party SDKs) | No | N/A | N/A | Not collected by third-party analytics/crash SDKs | Verified absent: no Sentry, Crashlytics, or Firebase Analytics in `package.json`; Play Console Vitals is standard Play telemetry |
| **Device or other IDs** | **Device or other IDs** | **No** (Not collected by third-party SDKs) | No | N/A | N/A | Not collected | No AdMob/`AD_ID` in `package.json` or `AndroidManifest.xml`; remote push tokens not registered |
