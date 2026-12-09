# FEEDX Privacy Policy

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8 — migration verification pending)  
**Publisher:** FEEDX Polytechnic Community  
**Organization / Operator:** FEEDX POLYTECHNIC (`[PENDING DESIGNATION — REGISTERED LEGAL ADDRESS]`)  
**Target Public Privacy Policy URL:** `https://www.feedxpolytechnic.com/privacy-policy` *(deployment verification pending)*  
**Support & Privacy Contact:** `feedxhub@gmail.com` | `+91 7075844073`  
**Data Protection / Grievance Officer:** `[PENDING DESIGNATION]`  
**Effective Date:** 9 December 2026 *(Draft v2.0 — Pending Legal Counsel & Management Sign-Off)*

---

## 1. Introduction & Scope
This Privacy Policy explains how **FEEDX Polytechnic Community** / **FEEDX POLYTECHNIC** ("FEEDX", "we", "our") collects, uses, stores, shares, and protects personal data when students (both under-18 minors and 18+ adults), authorised faculty, institutional administrators, and Super Admins use the FEEDX mobile application and official web pages (`https://www.feedxpolytechnic.com/`).

FEEDX is a **mixed-age educational platform** serving minor and adult polytechnic students (verified against official institutional records), faculty, and authorised admins in **India** (Category: Education). FEEDX is **free to use**, contains **no third-party advertising**, and has **no in-app purchases or subscriptions**. It is drafted to align with India's **Digital Personal Data Protection Act, 2023 (DPDP Act)**, **DPDP Rules, 2025**, **IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011**, and **Google Play User Data Policy**.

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
| **Learning & Gamification** | Career roadmap progress & bookmarks (stored locally on device), Quick Learn lesson completion & quiz progress, Task Tokens, XP, streaks, Gold Coins, digital reward redemptions | Career Roadmaps (`roadmapService.ts`), Quick Learn (`exploreService.ts`), Gamification (`gamificationService.ts`) | Tracking learning progress and issuing earn-only digital rewards |
| **App Preferences** | Notification toggles, exam alert toggles, theme preference | Institutional Settings (`app/institutional-settings.tsx`) | Local UI and notification preference persistence |

**Data We Do NOT Collect:**
- **Precise or Approximate GPS Location:** Not collected (no `ACCESS_FINE_LOCATION` or `ACCESS_COARSE_LOCATION` permissions; campus location in grievances is manual text input only).
- **Audio / Microphone:** Not collected (`app.json` sets `recordAudioAndroid: false`; legacy `RECORD_AUDIO` manifest entry is scheduled for removal).
- **Advertising IDs / Third-Party Ad Tracking:** None. FEEDX contains no ad networks or behavioral ad tracking.
- **Crash Logs / Diagnostics:** No Sentry, Crashlytics, or Firebase SDKs are integrated; `[NOT VERIFIED]` regarding EAS/Google Play App Signing native diagnostics.

---

## 3. Important Disclosures on Anonymity, Polls & Encryption
1. **Grievance "Anonymous Toggle" Disclosure:**
   - When you enable the Anonymous Toggle on a grievance, suggestion, or feedback (`screens/SupportScreen.js:368, 446, 478`), your client still transmits `user_id` to Supabase so the ticket appears in your "My Reports & Tickets" history.
   - *(Compliance Notice: `SupportScreen.js:54` FAQ and `admin-issues.tsx:277` require alignment/remediation so confidential identity protection is enforced on a strict need-to-know basis without misleading users.)*
2. **Community Poll Analytics:**
   - Poll votes are **not anonymous to Superadmins**; `CommunityPostCard.tsx:568-579` displays voter names and roll/PIN numbers to Superadmin analytics.
3. **Encryption & Security:**
   - **In Transit:** Network traffic to Supabase, Google Apps Script, and Cloudinary uses HTTPS/TLS (full end-to-end verification across all endpoints pending).
   - **No End-to-End Encryption (E2EE):** FEEDX does **not** implement E2EE for community posts, grievances, or profile data. Data is processed on backend servers with access controls.
   - **At Rest & Residency:** Management confirms primary Supabase hosting in India (`[VERIFICATION PENDING — CONFIRM SUPABASE REGION & DPA]`). Local device sessions use `AsyncStorage` / `MMKV` with `allowBackup="false"`.

---

## 4. Third-Party Service Providers & External Processing
Consistent with `THIRD_PARTY_PROCESSOR_REGISTER.csv`, FEEDX processes data through:
1. **Supabase (Backend-as-a-Service):** Primary database (PostgreSQL), authentication (GoTrue), realtime, Edge Functions, and file storage (`https://ktontqbfcinzqvalxyqd.supabase.co`). Processes user PII, academic records, UGC, and grievances as a service provider.
2. **Expo / EAS:** Application build configuration and runtime framework (`updates.ENABLED=false`).
3. **Google Apps Script (Google Workspace / Sheets):** Receives student name, email, roll number / student ID, event title, date, venue, and OTP codes for email OTP dispatch and event registration sync (`lib/supabase.ts:44`, `services/supabaseService.js:1238-1275, 3338-3400`). *(Scheduled for replacement/hardening; `[DPA STATUS NOT VERIFIED]`.)*
4. **Cloudinary (Fallback Image Host):** Used as an unsigned upload fallback (`kctzl9wq`, preset `community_uploads`) for profile photos, community images, and grievance attachments if Supabase Storage buckets fail (`services/uploadService.ts:7-36, 163`). *(Recommended for removal; `[DPA STATUS NOT VERIFIED]`.)*
5. **DiceBear API & Unsplash:** Static preset avatar URLs (`api.dicebear.com`) and fallback college banner images (`images.unsplash.com`); no user PII is transmitted in URLs.
6. **User-Initiated External Links:** Outbound links to `feedxpolytechnic.com`, WhatsApp, Instagram, LinkedIn, YouTube, and Overleaf, plus user-initiated Digital ID verification sharing (`IDGeneratorScreen.js:263`).

We do **not** sell personal data or share it with third-party advertising networks.

---

## 5. Children's & Minors' Data (Under 18) & 18+ Continuity
FEEDX serves a **mixed-age cohort** including minor students (aged 13–15 and 16–17 as applicable to eligible enrolled polytechnic cohorts) and adult students (18+), faculty, and administrators. Under the DPDP Act, 2023, processing personal data of individuals under 18 requires **verifiable parental/guardian consent**, and FEEDX prohibits behavioral tracking or targeted advertising for minors.
- **Minor-First Safeguarding (`utils/ageSafeguarding.ts`):** Accounts with unverified Date of Birth default to minor-safe protections, and age-appropriate peer/community PII visibility protections are applied without blocking legitimate educational participation.
- **18+ Account Continuity & Consent Review:** When a student turns 18, FEEDX preserves full account continuity (academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`). Turning 18 never grants administrative privileges (`utils/roles.ts` strictly separates age from institutional roles).
- See our [Child Safety Policy](./CHILD_SAFETY_POLICY.md) and [Guardian Consent Framework](./GUARDIAN_CONSENT_FRAMEWORK.md).

---

## 6. Proposed Data Retention Schedule & Account Deletion
> **Notice:** The retention schedule below is **`PROPOSED — SUBJECT TO MANAGEMENT & LEGAL APPROVAL`**. Do not treat proposed targets as approved operational commitments until ratified by management and legal counsel.

| Data Category | Proposed Handling | Proposed Target / Condition (`PROPOSED — SUBJECT TO MANAGEMENT & LEGAL APPROVAL`) |
| :--- | :--- | :--- |
| **Active FEEDX account & verified student profile** | Keep necessary fields while account/education service remains active | Review annually and on offboarding |
| **Account deletion requests** | Acknowledge promptly; verify, revoke, and delete/anonymize data not required for legitimate retention | Target completion within 30 days of verified request, subject to applicable law and exceptions |
| **Inactive / alumni profile** | Keep only where continuing legitimate service and lawful basis exist; otherwise notify and remove | Review after 12 months inactivity (no automatic irreversible deletion until approved) |
| **Institution-owned academic records** | Separate institution custody from FEEDX operational copies; return/erase unnecessary copies | Retention set by documented institutional and legal obligations |
| **Community posts & uploaded media** | Remove/anonymize according to deletion request and moderation/legal requirements | Target 30 days after verified deletion, subject to justified holds |
| **Confidential grievances** | Restricted retention only for investigation, safety, institutional, or legal obligations; minimize identities | Case-specific approved period; no arbitrary deletion or indefinite blanket storage |
| **Reward transaction history** | Keep minimal records to reconcile disputes and prevent fraud; anonymize where feasible | Proposed 12 months after closure, subject to actual need and legal requirements |
| **Authentication / OTP** | Short-lived one-time challenge; delete or invalidate on expiry/consumption | Set expiry by security design; never retain plaintext OTP in logs |
| **Privacy/consent & deletion evidence** | Minimal evidence needed for accountability; restrict access | Proposed 3 years after closure, subject to counsel and necessity review |
| **Security logs** | Restricted retention for incident investigation and legal obligations; avoid credentials/unnecessary student PII | Meet applicable CERT-In rolling 180-day requirements and verify future DPDP one-year requirements when effective |
| **Backups & third-party copies** | Encrypted, limited access, rotation, restore-deletion reconciliation; request processor deletion where applicable | Provider backup schedule `[NOT VERIFIED]` — document exact period and testing |

- **Account Deletion:** You may request account and data deletion as described in our [Account Deletion Policy](./ACCOUNT_DELETION_POLICY.md) and via `https://www.feedxpolytechnic.com/account-deletion` *(in-app deletion flow and live Edge Function deployment pending engineering verification)*.

---

## 7. Your Rights Under Indian Law (DPDP Act, 2023)
Subject to applicable legal and institutional exceptions, Data Principals have the right to:
1. **Access & Summary:** Request a summary of personal data processed and processing activities.
2. **Correction & Erasure:** Request correction of inaccurate/incomplete data and erasure of personal data no longer necessary for the stated purpose.
3. **Withdraw Consent:** Withdraw consent at any time (which may limit access to authenticated features).
4. **Nominate:** Nominate an individual to exercise rights in the event of death or incapacity.
5. **Grievance Redressal:** Contact our Privacy / Grievance Officer (`[PENDING DESIGNATION]`) at `feedxhub@gmail.com` or `+91 7075844073` before escalating to the Data Protection Board of India.
