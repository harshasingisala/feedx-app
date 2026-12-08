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

## 2. Google Play Target Audience & Families Policy Implications
- **If Play Console Target Audience includes ages under 18 (e.g., 13–15 or 16–17):**
  - Selecting **13–15** triggers stricter Google Play Families/minor scrutiny (Play Console checks whether the app is "primarily directed to children" or has mixed audience, UGC moderation, and neutral age screen requirements).
  - Under India's **Digital Personal Data Protection Act (DPDP Act, 2023)**, processing personal data of anyone **under 18** requires **verifiable parental/guardian consent** and prohibits tracking/behavioral monitoring.
- **Official / Government Visuals (`app/about-feedx.tsx:205-263`):**
  - Displays photos, names, and quotes of Telangana Government officials (*Dr. Yogitha Rana, IAS* and *Smt. A. Sri Devasena, IAS*). This requires documented institutional/government authorization to avoid Google Play **Impersonation / Misleading Claims** rejection.

---

## 3. Management Confirmations Required
1. **Confirmed Target Age Bracket:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` — Confirm exact Play Console Target Audience selection (e.g., `16-17 and 18+` vs `18+` only) and whether minor diploma students (<18) are onboarded.
2. **Parental / Institutional Consent Mechanism:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` — If students under 18 use the app, confirm how verifiable parental/guardian consent is obtained (via college admission records or in-app).
3. **Government / Institutional Authorization Letter:** `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` — Confirm written authorization exists for using Government of Telangana / IAS officer names, photos, and "OFFICIAL INSTITUTIONAL PORTAL" branding.
