# FEEDX Guardian Consent Framework (DPDP Act 2023 & Rules 2025)

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Scope:** Onboarding & Data Processing for Polytechnic Students Under 18 Years of Age  
**Status:** Draft — Pending Engineering Implementation & `[LEGAL REVIEW REQUIRED]`

---

## 1. Legal Requirement
Under **Section 9(1) of India's Digital Personal Data Protection Act, 2023 (DPDP Act)** and the **DPDP Rules, 2025**, a Data Fiduciary must obtain **verifiable consent of the parent or lawful guardian** before processing any personal data of a child (defined as any individual under **18 years of age**).

---

## 2. Current State vs. Target Architecture
- **Current State (Gap):**
  - `app/profile-edit.tsx:838-874` collects `date_of_birth` with `minimumDate={1970-01-01}` and `maximumDate={today}`, without checking if `age < 18`.
  - No guardian email, phone, or consent token is collected during pre-provisioning (`create-student`) or student activation (`verify-identity` / `complete-activation`).
- **Target Architecture (Mixed-Age, Minor-First Safeguarding):**
  1. **Mixed-Age Audience & Fail-Safe Minor Default:** FEEDX supports both under-18 (predominantly minor) and 18+ student accounts alongside authorised faculty, administrators, and Super Admins. Age safeguarding (`utils/ageSafeguarding.ts`) calculates age from verified institutional `date_of_birth` and applies a **fail-safe minor default** whenever DOB is unverified.
  2. **Minor Flag (`is_minor = true`) & Peer PII Protections:** If `age < 18` (or DOB is unverified), restrict full account activation (`complete-activation`) until verifiable guardian consent is recorded, and enforce age-appropriate peer/community PII visibility protections without blocking legitimate educational participation.

---

## 3. Verifiable Consent Methods (DPDP Rules 2025 Aligned)
`[MANAGEMENT CONFIRMATION REQUIRED — SELECT PRIMARY VERIFICATION MECHANISM]`

| Option | Mechanism | Implementation Notes | Legal / Operational Fit |
| :--- | :--- | :--- | :--- |
| **Option A: Institutional Admission Verification** | Participating polytechnic college collects signed physical/digital guardian consent at admission and attests `guardian_consent_verified = true` + `guardian_contact` during student provisioning (`create-student`). | Requires binding representation in [Institutional Participation Agreement](./INSTITUTIONAL_PARTICIPATION_AGREEMENT.md) + audit log of consent date. | High operational fit for pre-provisioned college cohorts; `[LEGAL REVIEW REQUIRED]` on whether institutional attestation alone satisfies DPDP Rules 2025 "verifiable consent" without direct parent token/DigiLocker check. |
| **Option B: Direct Guardian OTP / Virtual Token Verification** | During `complete-activation`, if `age < 18`, prompt for Parent/Guardian Email/Phone, send a time-limited OTP/consent link, and require adult identity/age declaration (or DigiLocker/EntityLocker verification when available). | Requires backend `guardian_consents` table storing `student_id`, `guardian_name`, `guardian_contact`, `consent_version`, `verified_at`, `ip_or_method`. | Strongest standalone DPDP compliance; adds onboarding friction if parent contact is missing. |

---

## 4. Guardian Rights & Withdrawal
- A parent/guardian may at any time review, correct, or withdraw consent for their minor ward's personal data by contacting `[MANAGEMENT CONFIRMATION REQUIRED — GRIEVANCE EMAIL]` or via the [Privacy Request SOP](../governance/PRIVACY_REQUEST_SOP.md).
- Upon withdrawal of guardian consent, the minor's account must be deactivated and non-exempt personal data erased per the [Account Deletion Policy](./ACCOUNT_DELETION_POLICY.md).
- Upon the student turning **18 years old**, FEEDX **preserves full account continuity** (retaining academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`) so the adult student directly reaffirms the Terms and Privacy Policy. Turning 18 **never** grants administrative privileges (`utils/roles.ts` strictly separates age classification from institutional roles).
