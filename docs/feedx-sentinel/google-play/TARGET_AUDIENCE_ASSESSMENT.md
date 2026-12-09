# FEEDX Target Audience & Families Policy Assessment

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Target Domain:** Polytechnic Students in Telangana State (`app/terms-conditions.tsx:232`, `app/about-feedx.tsx:159`)

---

## 1. Observed Demographic & Age Indicators in Codebase
1. **Polytechnic Student Cohort:**
   - `app/terms-conditions.tsx:131, 232`: Describes FEEDX as *"an official polytechnic student identity and career readiness platform"* for *"FEEDX Polytechnic Academic Engine • Telangana State"*.
   - In India (Telangana State Polytechnic / Diploma), students typically enter after 10th grade (SSC), meaning **1st Year diploma students are commonly 15–17 years old (minors under 18)**.
2. **Date of Birth Collection (`app/profile-edit.tsx:838-874`):**
   - Student profile edit includes a `DateTimePicker` for `Date of birth *` with `minimumDate={new Date(1970, 0, 1)}` and `maximumDate={new Date()}`, and default initial date `2005-01-01` (`line 211`).
   - There is **no minimum age gate** (e.g., 13+ or 18+ check) in `app/welcome.tsx`, `screens/LoginScreen.js`, or `app/profile-edit.tsx` (`utils/profile.ts` DOB validation was not flagged as an age-gate).
3. **High-Sensitivity Features:**
   - Community feed with UGC, polls, comments, and reporting (`components/community/CommunityPostCard.tsx`, `PostOptionsSheet.tsx`).
   - Campus Safety Grievance Desk (`screens/SupportScreen.js:38-43`: Anti-Ragging, Harassment, Girls-Related Safety).
   - No third-party ad SDKs (`AdMob`, etc.) or in-app purchases were observed in `package.json`.

---

## 2. Confirmed Audience Architecture & Google Play Policy Implications
- **Confirmed Mixed-Age Classification (Management Decision):**
  - FEEDX is a **mixed-age platform with a predominantly minor (under-18) polytechnic student audience alongside adult (18+) students, authorised faculty, administrators, and Super Admins** (it is **NOT** an exclusively children's app and **NOT** an adults-only platform).
  - Supports both under-18 and adult student accounts with **minor-first safeguarding** (`utils/ageSafeguarding.ts`, applying a fail-safe minor default whenever DOB is unverified).
  - Preserves **account continuity** when a student turns 18 (retaining academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`).
  - Strictly separates **age classification** from **institutional roles and administrative permissions** (`utils/roles.ts` — turning 18 never grants admin privileges).
  - Applies **age-appropriate peer/community PII visibility protections** without blocking legitimate educational participation.
- **Google Play Mixed-Audience, Families & Child Safety Standards Applicability:**
  - Because the confirmed audience includes under-18 students alongside 18+ users, Play Console must declare a **Mixed-Age** target audience (not "primarily directed to children" and not 18+-only), triggering Google Play **Child Safety Standards**, UGC moderation/reporting, and neutral age/safeguarding controls.
  - Under India's **Digital Personal Data Protection Act (DPDP Act, 2023)**, processing personal data of anyone **under 18** requires **verifiable parental/guardian consent** and prohibits tracking/behavioral monitoring.
- **Official / Government Visuals (`app/about-feedx.tsx:205-263`):**
  - Displays photos, names, and quotes of Telangana Government officials (*Dr. Yogitha Rana, IAS* and *Smt. A. Sri Devasena, IAS*). This requires documented institutional/government authorization to avoid Google Play **Impersonation / Misleading Claims** rejection.

---

## 3. Management Confirmations Status
1. **Confirmed Target Audience Architecture:** `CONFIRMED BY MANAGEMENT` — Mixed-Age platform with a predominantly minor (<18) polytechnic student audience alongside 18+ students, authorised faculty, administrators, and Super Admins (`utils/ageSafeguarding.ts`, `utils/roles.ts`).
2. **Parental / Institutional Consent Mechanism:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` — Confirm operational method for verifiable parental/guardian consent (via college admission records or in-app OTP/token) and guardian-to-adult transition UX (`consentReviewRequiredOnMajority`).
3. **Government / Institutional Authorization Letter:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` — Confirm written authorization exists for using Government of Telangana / IAS officer names, photos, and "OFFICIAL INSTITUTIONAL PORTAL" branding.
