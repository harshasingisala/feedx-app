# FEEDX — Google Play 55-Question Publishing Questionnaire (Reconciled)

**As of:** 9 December 2026 (Project Fortress Reconciliation)  
**Status Legend:**
- **`M` (Confirmed by Management):** Confirmed by management decision
- **`V` (Verification Required):** Requires founder confirmation, Console entry, or final production AAB verification before submission
- **`B` (Blocked / Remediation Required):** Pending founder action / operational gate before production submission
- **`N/A` (Not Applicable):** Not applicable based on confirmed product scope

> **Important:** Do NOT mark Play Console submission, signed production AAB, package ID confirmation, DPA verification, or `[PENDING DESIGNATION]` officer items as complete until founder sign-off and Play Console entry are finished.

---

## 1. Publishing Identity, Distribution & Monetization (Q1–Q8)

| Q | Subject | Reconciled Answer | Status | Evidence / Verification Action |
|---|---|---|---|---|
| **1** | Publisher | **FEEDX Polytechnic Community** (Organization: **FEEDX POLYTECHNIC**; Play Console Account Type: **Organization**; Production Access: **Available** per management) | `M` / `V` | Verify exact Play Console account identity & DUNS/organization verification directly in Console |
| **2** | Package | Current `app.json` & `android/app/build.gradle`: `com.bhanu121245.feedx`; target: `com.feedxpolytechnic.app` | `M` / `V` | Founder confirmation required on registered Play Console `applicationId` before final production AAB |
| **3** | Government affiliation | **No.** Independent non-government educational platform | `M` | Independent platform disclaimer verified on `website/` and Sentinel legal docs; declare **No** in Play Console |
| **4** | Availability | **India** | `M` | Confirm country targeting in Play Console |
| **5** | Contacts & Public URLs | **FEEDX POLYTECHNIC** \| `feedxhub@gmail.com` \| `+91 7075844073` \| `https://www.feedxpolytechnic.com/` (all 9 legal routes: `/privacy-policy`, `/terms-and-conditions`, `/account-deletion`, `/community-guidelines`, `/child-safety`, `/rewards-policy`, `/security`, `/copyright`, `/grievance`, plus `/contact` & `/`) | `M` / `V` | Verify live HTTPS deployment of updated `website/` (with `vercel.json` & `_headers`) and replace `[PENDING DESIGNATION]` officers |
| **6** | Price | **Free** | `M` | Confirm Free pricing in Play Console |
| **7** | Ads | **No** (no ad SDKs or third-party advertising) | `M` | Verified no AdMob/ad SDKs in `package.json` and `AD_ID` absent from `AndroidManifest.xml` |
| **8** | Payments / subscriptions | **No.** No in-app purchases or subscriptions. Rewards are **earn-only, non-transferable, zero cash conversion, digital rewards only** | `M` | Server-authoritative reward ledger verified (`reward_transaction_tests.sql` 17/17, parallel HTTP concurrency 3/3); no Play Billing SDKs |

---

## 2. Users, Authentication & Data Collection (Q9–Q23)

| Q | Subject | Reconciled Answer | Status | Evidence / Verification Action |
|---|---|---|---|---|
| **9** | Users | Minor and adult polytechnic **students** (institution-verified records), **faculty**, and **authorized college/platform admins** | `M` | Verified role model (`utils/roles.ts`, `ROLE_AUTHORIZATION_MATRIX.csv`) |
| **10** | Age / Target Audience | **Mixed-age:** Minor students (**13–15** and **16–17**) + adult students (**18+**) + adult faculty/admins. Never 18+-only | `M` / `V` | Minor-first safeguarding verified (`utils/ageSafeguarding.ts` fail-safe minor default, peer PII masking, no DMs); declare Mixed-Age in Play Console |
| **11** | Login | Email/password; institution-provisioned activation (`verify-identity`, `complete-activation`) and OTP recovery (`otp-auth` via Resend) | `M` | Verified in `supabase/functions/otp-auth/index.ts` and emulator-5554 runtime QA |
| **12** | Guest access | **No** (public legal pages and onboarding screens excepted) | `M` | Verified in `UserContext.tsx` / `LoginScreen.js` |
| **13** | Personal data | Name, email, mobile, DOB, gender, photo/avatar, college, branch/semester, Roll/PIN/FEEDX ID, auth session tokens | `M` | See `PERSONAL_DATA_INVENTORY.csv` & `DATA_SAFETY_DECLARATIONS.md` |
| **14** | Academic data | Quiz performance, Quick Learn progress, career roadmap progress, attendance/timetable/events where enabled | `M` | Verified in `DATA_SAFETY_EVIDENCE_MATRIX.csv` |
| **15** | Other data | Community posts, comments, polls, uploads, and grievance attachments/text. Audio (`RECORD_AUDIO` absent), GPS location, device IDs (`AD_ID` absent), crash logs/diagnostics (no Sentry/Crashlytics/Firebase), and search history **NOT COLLECTED** | `M` | Verified in `AndroidManifest.xml`, `package.json`, and `DATA_SAFETY_EVIDENCE_MATRIX.csv` |
| **16** | Purposes | App functionality and account management; security/OTP & fraud prevention; advertising/marketing **No** | `M` | Mapped in `DATA_SAFETY_DECLARATIONS.md` |
| **17** | External transfers | **Service Providers Only (No External Sharing):** Supabase (BaaS), Resend (`api.resend.com` OTP email), Expo runtime. Legacy Google Apps Script, unsigned Cloudinary fallback, and DiceBear PII URLs **REMOVED** | `M` / `V` | Verify Supabase & Resend DPAs (`THIRD_PARTY_PROCESSOR_REGISTER.csv`) |
| **18** | Third parties | Supabase & Resend (`api.resend.com`) + Expo runtime; Google Apps Script (`0` refs), Cloudinary fallback (`0` refs in `uploadService.ts`), DiceBear PII URLs (`0` PII refs), Firebase, AdMob, Sentry/Crashlytics **ABSENT** | `M` / `V` | Re-verify final merged dependencies in production AAB |
| **19** | Encryption in transit | **Yes (HTTPS/TLS)** across Supabase and server-side Resend (`api.resend.com`) | `M` | Verify `usesCleartextTraffic=false` in final production AAB |
| **20** | Storage | Supabase primary; local `AsyncStorage` / `MMKV` (`allowBackup="false"` in `AndroidManifest.xml:15`) | `M` | Verified in `AndroidManifest.xml` & `app.json` |
| **21** | Deletion | **Both** in-app (`Institutional Settings -> Account & Privacy -> Account & Data Deletion` via `submit_account_deletion_request` RPC) AND email-only web portal (`https://www.feedxpolytechnic.com/account-deletion` -> `mailto:feedxhub@gmail.com`) | `M` / `V` | Verified `app/account-deletion.tsx`, `app/institutional-settings.tsx`, and `website/account-deletion/index.html` (no public form, no `DEL-` refs); confirm live HTTPS deploy |
| **22** | Retained data | **Yes** (subject to approved schedule): institutional academic records, restricted safety/anti-ragging logs, security logs (CERT-In 180-day), minimal consent/deletion accountability | `M` / `V` | Disclosed in `website/account-deletion/index.html` & `website/privacy-policy/index.html` |
| **23** | Privacy policy | Reconciled in `docs/feedx-sentinel/legal/PRIVACY_POLICY.md` and `website/privacy-policy/index.html` (updated for Resend & removal of Apps Script/Cloudinary/DiceBear PII) | `M` / `V` | Confirm live HTTPS deploy of updated `website/privacy-policy/index.html` and officer designation |

---

## 3. UGC, Safety, Moderation & Official Info (Q24–Q30)

| Q | Subject | Reconciled Answer | Status | Evidence / Verification Action |
|---|---|---|---|---|
| **24** | UGC | **Yes** (community posts, comments, polls, attachments) | `M` | Verified in runtime QA on emulator-5554 |
| **25** | Private messaging | **No** (no 1-to-1 peer private DMs) | `M` | Verified in codebase and `website/child-safety/index.html` |
| **26** | Safety tools | In-app post reporting, moderation controls, and `website/community-guidelines/index.html` / `website/grievance/index.html` | `M` / `V` | Confirm moderation lead (`[PENDING DESIGNATION]`) and operational SLA |
| **27** | Terms before posting | **Yes** (affirmative acceptance & in-app legal links) | `M` | Verified in `app/institutional-settings.tsx` & `terms-conditions.tsx` |
| **28** | Moderation | **FEEDX administrators** (`[PENDING DESIGNATION]` for operational lead) | `M` / `B` | Founder must designate named adult moderation/safety lead |
| **29** | Grievances | Authorized FEEDX and institution-scoped college admins on a need-to-know basis; Privacy & Grievance pages disclose internal ticket linkage accurately | `M` | Verified in `security_regression_tests.sql` (8/8) & `website/grievance/index.html` |
| **30** | Government / SBTET info | **Yes**, supplementary info with official source links; **no government affiliation** | `M` | Independent platform disclaimer verified on `website/` |

---

## 4. Android Build, Permissions & Security (Q31–Q48)

| Q | Subject | Reconciled Answer | Status | Evidence / Verification Action |
|---|---|---|---|---|
| **31** | AAB | **Pending** (deferred until founder approval) | `B` | Build and validate signed production `.aab` after founder approval |
| **32** | Upload key | Production upload keystore not yet configured/signed | `B` | Authorized owner configures production keystore (never in repo) |
| **33** | Play App Signing | Pending Play Console setup | `V` | Account owner verifies in Play Console |
| **34** | Package configured | `com.bhanu121245.feedx` in `app.json` & `android/app/build.gradle`; target `com.feedxpolytechnic.app` | `V` | Founder confirmation required before final signed AAB |
| **35** | Build details | `versionName 1.2.8` / `versionCode 14` (increment `>= 15` for Play upload); `compileSdk=36`, `targetSdk=36`, `minSdk=24`, `arm64-v8a` enabled | `M` / `V` | Verified in `app.json` & `android/app/build.gradle`; re-verify final signed AAB |
| **36** | Permissions | `CAMERA`, `INTERNET`, `VIBRATE`, `WAKE_LOCK`, `READ/WRITE_EXTERNAL_STORAGE (maxSdkVersion=32)`. `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `RECEIVE_BOOT_COMPLETED`, and `AD_ID` are **ABSENT** | `M` | Verified in `android/app/src/main/AndroidManifest.xml` (`PERMISSION_AUDIT.csv`) |
| **37** | Unnecessary permissions removed | **Yes** — `RECORD_AUDIO`, `SYSTEM_ALERT_WINDOW`, `RECEIVE_BOOT_COMPLETED`, and `AD_ID` verified absent from `AndroidManifest.xml` | `M` | Re-verify merged manifest inside final signed production AAB |
| **38** | 16 KB page size | 0 unaligned 64-bit `.so` files in debug/merged native libs; final production AAB check pending | `V` | Re-verify ELF 16 KB alignment on final signed production AAB |
| **39** | RLS | Verified in isolated local Supabase (`security_regression_tests.sql` 8/8 pass) | `M` | Verified via SQL regression suite & multi-role emulator-5554 QA |
| **40** | Backend role enforcement | Verified role and tenant isolation across Student, Faculty, CollegeAdmin, and SuperAdmin | `M` | Verified via `security_regression_tests.sql` (8/8) & emulator-5554 QA |
| **41** | Rewards / attendance / quizzes / certificates | Earn-only digital reward model verified server-side (`reward_transaction_tests.sql` 17/17 pass + parallel HTTP concurrency 3/3 pass) | `M` | Verified via isolated SQL & HTTP concurrency tests + Wallet runtime QA |
| **42** | Secrets | Static/Gitleaks audit completed; no privileged keys in client code or reviewer ZIP | `M` | Re-verify final release AAB/JS bundle |
| **43** | Feature readiness | See Q43 Matrix below (24 Ready, 1 Partial for push notifications pending FCM/production AAB) | `M` / `V` | Core app runtime QA complete on emulator-5554 |
| **44** | Physical Android devices | Emulator-5554 runtime QA complete; physical-device check on final signed AAB pending | `V` | Test final signed production AAB on physical Android device |
| **45** | Slow network | Pending final signed AAB field check | `V` | Verify offline/slow-3G handling on release candidate |
| **46** | Critical bugs / crashes | Isolated DB/security/concurrency suites and multi-role runtime QA passed; crash check on final signed AAB pending | `M` / `V` | Re-verify on final signed production AAB |
| **47** | Crash reporting | **No** third-party crash/analytics SDKs (`package.json` verified); Play Console Vitals applies at Play level | `M` | Aligned with `DATA_SAFETY_DECLARATIONS.md` |
| **48** | Pre-launch report | Pending signed AAB upload to Play Console Internal Testing | `B` | Upload signed AAB to Internal Testing and inspect Pre-Launch Report |

---

## 5. Store Listing, Governance & Release Readiness (Q49–Q55)

| Q | Subject | Reconciled Answer | Status | Evidence / Verification Action |
|---|---|---|---|---|
| **49** | Category | **Education** | `M` | Set Category = Education in Play Console |
| **50** | Assets | 512x512 PNG icon (14,886 B), 1024x500 PNG feature graphic (48,629 B), and 8 genuine 1080x1920 phone screenshots PASS | `M` | Verified via asset validation & emulator-5554 capture |
| **51** | Legal | Reconciled in `docs/feedx-sentinel/legal/` & `website/` (all 9 legal routes + `/contact` + `/` with `vercel.json` & `_headers`); Indian counsel sign-off & officer naming pending | `M` / `B` | Obtain Indian counsel review (`LEGAL_REVIEW_REGISTER.csv`) & confirm live HTTPS deploy |
| **52** | Reviewer accounts | Standardized on `reviewer.student@feedxpolytechnic.com` & `reviewer.admin@feedxpolytechnic.com` (no passwords in repo/ZIP) | `V` | Provision in Supabase & enter credentials exclusively in Play Console App Access (`REVIEWER_ACCESS.md`) |
| **53** | Owners | `[PENDING DESIGNATION]` (Privacy/Grievance Officer, Child Safety Officer, Play Console, Security, Legal, Moderation) | `B` | Founder must designate named adult officers (never invent names) |
| **54** | Release strategy | Internal testing first -> closed testing if applicable -> production only after all mandatory gates pass | `V` | Founder approval required for staged rollout |
| **55** | Approval | **Pre-submission engineering & compliance aligned; gated on founder action** (officer designations, package ID confirmation, DPA verification, signed production AAB, Play Console submission) | `B` | Do not submit to Play Production until founder gates close |

---

## Q43 Feature Readiness Matrix (Reconciled Status)
`R` = Ready & tested | `P` = Partially working / pending prod gate | `B` = Bugs/security defects identified | `D` = Disabled | `N` = Not tested

| Feature | Status | Notes |
|---|---|---|
| Registration and login | `R` | Verified: Runtime QA on emulator-5554, SQL 17/17, Security 8/8, HTTP concurrency 3/3; `otp-auth` via Resend |
| Password recovery | `R` | Verified: Runtime QA on emulator-5554, `otp-auth` via Resend |
| Student profile | `R` | Verified: DOB & minor-first safeguarding (`utils/ageSafeguarding.ts`), local initials fallback |
| Quick Learn | `R` | Verified: Runtime QA on emulator-5554, SQL 17/17 |
| Syllabus | `R` | Verified: Runtime QA on emulator-5554 |
| Study resources | `R` | Verified: Runtime QA on emulator-5554 |
| Previous question papers | `R` | Verified: Runtime QA on emulator-5554 |
| Quizzes | `R` | Verified: Runtime QA on emulator-5554, SQL 17/17 |
| Daily challenges | `R` | Verified: Runtime QA on emulator-5554, SQL 17/17, HTTP concurrency 3/3 |
| Career roadmaps | `R` | Verified: Runtime QA on emulator-5554 |
| Jobs and internships | `R` | Verified: Runtime QA on emulator-5554 |
| Attendance | `R` | Verified: Runtime QA on emulator-5554, Security 8/8 |
| Timetable | `R` | Verified: Runtime QA on emulator-5554, Security 8/8 |
| Student community | `R` | Verified: Runtime QA on emulator-5554, Security 8/8, Supabase Storage uploads only |
| Events | `R` | Verified: Runtime QA on emulator-5554, Apps Script removed |
| QR scanning | `R` | Verified: `CAMERA` permission declared (`AndroidManifest.xml:2`), QR scan QA |
| Digital certificates | `R` | Verified: Runtime QA on emulator-5554 |
| Rewards and coins | `R` | Verified: Server-authoritative ledger, SQL 17/17, HTTP concurrency 3/3 |
| Leaderboards | `R` | Verified: Runtime QA on emulator-5554, minor PII visibility rules |
| Student ID | `R` | Verified: Runtime QA on emulator-5554 |
| Grievance system | `R` | Verified: Runtime QA on emulator-5554, Security 8/8, Privacy/Grievance disclosure aligned |
| Push notifications | `P` | Pending production FCM key / final signed AAB & Play Console submission |
| College administration | `R` | Verified: Runtime QA on emulator-5554, Security 8/8 role/tenant isolation |
| Super-admin dashboard | `R` | Verified: Runtime QA on emulator-5554, Security 8/8 authorization |
| Account deletion | `R` | Verified: BOTH in-app (`app/account-deletion.tsx` -> `submit_account_deletion_request` RPC) AND email-only web portal (`https://www.feedxpolytechnic.com/account-deletion`) |
