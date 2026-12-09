# FEEDX Privacy Policy

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Data Fiduciary / Operator:** `[MANAGEMENT CONFIRMATION REQUIRED — LEGAL ENTITY NAME & REGISTERED ADDRESS]`  
**Public Privacy Policy URL:** `[MANAGEMENT CONFIRMATION REQUIRED — PUBLIC HTTPS PRIVACY POLICY URL]`  
**Data Protection / Grievance Officer:** `[MANAGEMENT CONFIRMATION REQUIRED — NAME & CONTACT EMAIL]`  
**Effective Date:** `[MANAGEMENT CONFIRMATION REQUIRED — EFFECTIVE DATE]`  
**Status:** Draft — Strictly aligned to `PERSONAL_DATA_INVENTORY.csv` and `THIRD_PARTY_PROCESSOR_REGISTER.csv`; pending `[LEGAL REVIEW REQUIRED]`

---

## 1. Introduction & Scope
This Privacy Policy explains how FEEDX collects, uses, stores, shares, and protects personal data when students (both under-18 minors and 18+ adults), authorised faculty, administrators, and Super Admins use the FEEDX mobile application and related services. FEEDX is a **mixed-age platform with a predominantly minor (under-18) polytechnic student audience** (neither an exclusively children's app nor an adults-only platform). It is drafted to align with India's **Digital Personal Data Protection Act, 2023 (DPDP Act)**, **DPDP Rules, 2025**, **IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011**, and **Google Play User Data Policy**.

---

## 2. Personal Data We Collect
Based on our verified codebase data inventory (`PERSONAL_DATA_INVENTORY.csv`), FEEDX collects the following categories of data:

| Category | Specific Data Elements | Collection Point | Purpose |
| :--- | :--- | :--- | :--- |
| **Identity & Credentials** | Full name, first/last name, email address, phone number, Date of Birth (DOB), Roll Number / PIN Number / FEEDX ID, password/auth session tokens (JWT & refresh tokens) | Pre-provisioning by institution, Login/OTP, Profile Setup & Edit (`app/profile-edit.tsx`, `app/profile-setup.tsx`, `context/UserContext.tsx`) | Authentication, identity verification, Digital Student ID generation, event registration |
| **Demographic & Academic** | Gender, college, branch, academic year, department, current status, domain, bio | Profile Setup & Profile Edit | Academic personalization and institutional mapping |
| **User-Generated Media** | Profile photo / avatar, community post images, grievance attachments | Profile Setup/Edit, Support Desk, Community Feed (`services/uploadService.ts`) | Avatar display, community posts, safety grievance evidence |
| **Grievances & Safety Reports** | Grievance title, description, category (Anti-Ragging, Harassment, Girls-Related Safety, Other), manual campus location text (building/floor/room), attachments, anonymous flag | Campus Support Desk (`screens/SupportScreen.js`) | Campus grievance triage, safety escalation, and resolution |
| **Feedback & Community UGC** | Suggestions, campus feedback & ratings, community posts, comments, reactions, bookmarks, poll votes, post reports | Community Feed & Support Desk (`CommunityPostCard.tsx`, `PostOptionsSheet.tsx`) | Community engagement, moderation, campus feedback |
| **Learning & Gamification** | Career roadmap progress & bookmarks (stored locally on device), Quick Learn lesson completion & quiz progress, Task Tokens, XP, streaks, Gold Coins | Career Roadmaps (`roadmapService.ts`), Quick Learn (`exploreService.ts`), Gamification (`gamificationService.ts`) | Tracking learning progress and issuing in-app rewards |
| **App Preferences** | Notification toggles, exam alert toggles, theme preference | Institutional Settings (`app/institutional-settings.tsx`) | Local UI and notification preference persistence |

**Data We Do NOT Collect:**
- **Precise or Approximate GPS Location:** Not collected (no `ACCESS_FINE_LOCATION` or `ACCESS_COARSE_LOCATION` permissions; campus location in grievances is manual text input only).
- **Audio / Microphone:** Not collected (`app.json` sets `recordAudioAndroid: false`; legacy `RECORD_AUDIO` manifest entry is scheduled for removal).
- **Crash Logs / Ad IDs:** No Sentry, Crashlytics, or AdMob SDKs are integrated. `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` regarding EAS/Google Play App Signing native diagnostics.

---

## 3. Important Disclosures on Anonymity, Polls & Encryption
1. **Grievance "Anonymous Toggle" Disclosure:**
   - When you enable the Anonymous Toggle on a grievance, suggestion, or feedback (`screens/SupportScreen.js:368, 446, 478`), your client still transmits `user_id` to Supabase so the ticket appears in your "My Reports & Tickets" history.
   - *(Compliance Notice: `SupportScreen.js:54` FAQ currently states identifiers are completely stripped before saving, and `admin-issues.tsx:277` fetches submitter details. Until server-side anonymization is enforced or FAQ wording is updated, users are hereby informed that `user_id` is retained internally for ticket tracking/legal escalation.)*
2. **Community Poll Analytics:**
   - Poll votes are **not anonymous to Superadmins**; `CommunityPostCard.tsx:568-579` displays voter names and roll/PIN numbers to Superadmin analytics.
3. **Encryption & Security:**
   - **In Transit:** All network traffic to Supabase, Google Apps Script, and Cloudinary uses HTTPS/TLS.
   - **No End-to-End Encryption (E2EE):** FEEDX does **not** implement E2EE for community posts, grievances, or profile data. Data is processed on backend servers with access controls.
   - **At Rest:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` Confirm Supabase PostgreSQL/Storage encryption-at-rest and data residency region (`ktontqbfcinzqvalxyqd.supabase.co`). Local device sessions use `AsyncStorage` / `MMKV` with `allowBackup="false"`.

---

## 4. Third-Party Processors & Data Sharing
Consistent with `THIRD_PARTY_PROCESSOR_REGISTER.csv`, FEEDX shares or processes data through:
1. **Supabase (Backend-as-a-Service):** Primary database (PostgreSQL), authentication (GoTrue), realtime, Edge Functions, and file storage (`https://ktontqbfcinzqvalxyqd.supabase.co`). Processes all user PII, academic records, UGC, and grievances. `[NOT VERIFIED — DPA STATUS & HOSTING REGION]`
2. **Google Apps Script (Google Workspace / Sheets):** Receives student name, email, roll number / student ID, event title, date, venue, and OTP codes for email OTP dispatch and event registration sync (`lib/supabase.ts:44`, `services/supabaseService.js:1238-1275, 3338-3400`). `[NOT VERIFIED — DPA STATUS]`
3. **Cloudinary (Fallback Image Host):** Used as an unsigned upload fallback (`kctzl9wq`, preset `community_uploads`) for profile photos, community images, and grievance attachments if Supabase Storage buckets fail (`services/uploadService.ts:7-36, 163`). `[NOT VERIFIED — DPA STATUS; RECOMMENDED FOR REMOVAL]`
4. **DiceBear API & Unsplash:** Static preset avatar URLs (`api.dicebear.com`) and fallback college banner images (`images.unsplash.com`); no user PII is transmitted in URLs.
5. **User-Initiated External Links:** Outbound links to `feedxpolytechnic.com`, WhatsApp, Instagram, LinkedIn, YouTube, and Overleaf, plus user-initiated Digital ID verification sharing (`IDGeneratorScreen.js:263`).

We do **not** sell personal data or share it with third-party advertising networks.

---

## 5. Children's & Minors' Data (Under 18) & 18+ Continuity
FEEDX serves a predominantly minor (under-18) polytechnic student audience alongside adult (18+) students, faculty, and administrators. Under the DPDP Act, 2023, processing personal data of individuals under 18 requires **verifiable parental/guardian consent**, and FEEDX prohibits behavioral tracking or targeted advertising for minors.
- **Minor-First Safeguarding (`utils/ageSafeguarding.ts`):** Accounts with unverified Date of Birth default to minor-safe protections, and age-appropriate peer/community PII visibility protections are applied without blocking legitimate educational participation.
- **18+ Account Continuity & Consent Review:** When a student turns 18, FEEDX preserves full account continuity (academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`). Turning 18 never grants administrative privileges (`utils/roles.ts` strictly separates age from institutional roles).
- See our [Child Safety Policy](./CHILD_SAFETY_POLICY.md) and [Guardian Consent Framework](./GUARDIAN_CONSENT_FRAMEWORK.md).

---

## 6. Data Retention & Account Deletion
- **Retention Schedule:** `[NOT VERIFIED — RETENTION PERIOD]` Management must confirm exact retention durations for: (a) active student profiles, (b) graduated/offboarded alumni records, (c) community UGC, and (d) statutory Anti-Ragging / Harassment grievance audit logs.
- **Account Deletion:** You may request account and data deletion as described in our [Account Deletion Policy](./ACCOUNT_DELETION_POLICY.md). *(Technical Gap Note: Self-service in-app deletion and a public web deletion URL are currently pending engineering implementation.)*

---

## 7. Your Rights Under Indian Law (DPDP Act, 2023)
Subject to applicable legal and institutional exceptions, Data Principals have the right to:
1. **Access & Summary:** Request a summary of personal data processed and processing activities.
2. **Correction & Erasure:** Request correction of inaccurate/incomplete data (`app/profile-edit.tsx`) and erasure of personal data no longer necessary for the stated purpose.
3. **Withdraw Consent:** Withdraw consent at any time (which may limit access to authenticated features).
4. **Nominate:** Nominate an individual to exercise rights in the event of death or incapacity.
5. **Grievance Redressal:** Contact our Grievance Officer at `[MANAGEMENT CONFIRMATION REQUIRED — GRIEVANCE EMAIL]` before escalating to the Data Protection Board of India.
