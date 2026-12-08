# FEEDX Child Safety Policy

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Regulatory Alignment:** India DPDP Act 2023 (Section 9) & Rules 2025; POCSO Act 2012; Google Play Child Safety Standards & Families Policy  
**Child Safety Point of Contact:** `[MANAGEMENT CONFIRMATION REQUIRED — DESIGNATED CHILD SAFETY OFFICER EMAIL]`  
**Status:** Draft — Pending `[LEGAL REVIEW REQUIRED]` and Technical Age-Gate Implementation

---

## 1. Context & Minor Cohort Exposure
FEEDX serves polytechnic/diploma students in Telangana State. Because students typically enter diploma programs after Class 10 (SSC), **first-year students may be 15–17 years old (children/minors under Indian law, which defines a child as anyone under 18)**.
*(Technical Gap Note: `app/profile-edit.tsx:838` collects Date of Birth without an age gate or minor-flag workflow.)*

---

## 2. Zero-Tolerance CSAE & CSAM Commitment
FEEDX maintains an absolute zero-tolerance policy against **Child Sexual Abuse and Exploitation (CSAE)** and **Child Sexual Abuse Material (CSAM)**:
- Any upload, sharing, solicitation, or promotion of CSAM/CSAE via profile photos, community posts, or support attachments results in **immediate account suspension** (`is_active: false`), **evidence preservation**, and **mandatory reporting** to Indian law enforcement (National Cybercrime Reporting Portal `cybercrime.gov.in`, local police under POCSO Act 2012, and NCMEC where applicable).
- No user-to-user private direct messaging exists in the current app (`app/`, `screens/`), reducing grooming vectors, though public community comments and poll interactions remain moderated.

---

## 3. DPDP Act 2023 Protections for Users Under 18
In compliance with Section 9 of the **Digital Personal Data Protection Act, 2023**:
1. **Verifiable Guardian Consent:** FEEDX shall not process personal data of a user under 18 without verifiable consent of a parent or lawful guardian (see [Guardian Consent Framework](./GUARDIAN_CONSENT_FRAMEWORK.md)).
2. **No Detrimental Processing:** FEEDX shall not undertake processing likely to cause any detrimental effect on the well-being of a child.
3. **No Tracking or Behavioral Advertising:** FEEDX does not integrate ad SDKs (`AdMob` etc.) and prohibits behavioral profiling or targeted advertising directed at minors.

---

## 4. Google Play Target Audience & Child Safety Standards
- `[MANAGEMENT CONFIRMATION REQUIRED — PLAY CONSOLE TARGET AUDIENCE]` Confirm exact age bracket selected in Google Play Console (e.g., `16–17 and 18+` vs `18+` only).
- **Mandatory Technical Controls Pending:**
  1. Implement neutral age-gate / DOB verification on onboarding/activation (`welcome.tsx`, `verify-identity`).
  2. Enforce user-to-user blocking/muting and rapid takedown SLAs in Community Feed (`PostOptionsSheet.tsx`).
  3. Publish a dedicated public Child Safety Standards URL if required by Google Play for social/UGC apps.

---

## 5. Reporting & Escalation
Users, parents, and institutions can report child safety concerns immediately via:
- **In-App Support Desk:** `screens/SupportScreen.js` (Harassment / Girls-Related Safety / Anti-Ragging) or `PostOptionsSheet.tsx` (Report Post).
- **Direct Email:** `[MANAGEMENT CONFIRMATION REQUIRED — CHILD SAFETY OFFICER EMAIL]`
- **Operational Execution:** Governed by [Child Safeguarding SOP](../governance/CHILD_SAFEGUARDING_SOP.md).
