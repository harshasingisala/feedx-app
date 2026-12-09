# FEEDX Child Safety Policy

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Public Child Safety Standards URL:** `https://www.feedxpolytechnic.com/child-safety` *(deployment verification pending)*  
**Regulatory Alignment:** India DPDP Act 2023 (Section 9) & Rules 2025; POCSO Act 2012; Google Play Child Safety Standards & Families Policy  
**Child Safety Point of Contact:** `[PENDING DESIGNATION]` (`feedxhub@gmail.com` | `+91 7075844073`)  
**Status:** Draft v2.0 — Pending `[LEGAL REVIEW REQUIRED]` and Technical Age-Gate / Guardian Verification Rollout

---

## 1. Context & Confirmed Mixed-Age Cohort
FEEDX is a **mixed-age educational platform** serving minor students (aged 13–15 and 16–17 as applicable to eligible enrolled polytechnic cohorts) and adult students (18+) verified via official institutional records, alongside authorised faculty, administrators, and Super Admins (it is neither an exclusively children's app nor an adults-only platform).

FEEDX applies **minor-first safeguarding** (`utils/ageSafeguarding.ts`, enforcing a fail-safe minor default whenever Date of Birth is unverified) and **age-appropriate peer/community PII visibility protections** without blocking legitimate educational participation. *(Technical Gap Note: `app/profile-edit.tsx:838` collects Date of Birth; verifiable guardian consent workflow rollout is tracked subject to law and platform policy.)*

---

## 2. Zero-Tolerance CSAE & CSAM Commitment
FEEDX maintains an absolute zero-tolerance policy against **Child Sexual Abuse and Exploitation (CSAE)** and **Child Sexual Abuse Material (CSAM)**:
- Any upload, sharing, solicitation, or promotion of CSAM/CSAE via profile photos, community posts, or support attachments results in **immediate account suspension** (`is_active: false`), **immediate quarantine from all views**, **safe minimal metadata preservation** (without creating unnecessary copies of abuse material), and **mandatory reporting** to Indian law enforcement (National Cybercrime Reporting Portal `cybercrime.gov.in` / `1930`, local police under POCSO Act 2012 Section 19, and NCPCR/NCMEC where applicable).
- No user-to-user private direct messaging exists in the app, reducing grooming vectors, while community comments and poll interactions remain moderated.

---

## 3. DPDP Act 2023 Protections for Users Under 18
In compliance with Section 9 of the **Digital Personal Data Protection Act, 2023**:
1. **Verifiable Guardian Consent:** FEEDX shall not process personal data of a user under 18 without verifiable consent of a parent or lawful guardian (see [Guardian Consent Framework](./GUARDIAN_CONSENT_FRAMEWORK.md)).
2. **No Detrimental Processing:** FEEDX shall not undertake processing likely to cause any detrimental effect on the well-being of a child.
3. **No Tracking or Behavioral Advertising:** FEEDX is free, integrates **no ad SDKs**, and prohibits behavioral profiling or targeted advertising directed at minors.

---

## 4. Google Play Mixed-Audience & Child Safety Standards
- **Confirmed Play Console Target Audience:** **Mixed-Age** (minor students 13–15, 16–17, and adult students 18+, plus adult faculty/admins — never 18+-only and not children-only).
- **18+ Continuity & Role Separation:** Turning 18 preserves account continuity (academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a guardian-to-adult consent review (`consentReviewRequiredOnMajority`), and **never** grants administrative privileges (`utils/roles.ts` strictly separates age classification from institutional roles).
- **Mandatory Technical Controls Pending:**
  1. Complete verifiable guardian consent workflow on onboarding/activation as required by applicable law and Play policy.
  2. Enforce user-to-user blocking/muting and rapid takedown SLAs in Community Feed (`PostOptionsSheet.tsx`) if students can create UGC.
  3. Deploy the public Child Safety Standards URL (`https://www.feedxpolytechnic.com/child-safety`).

---

## 5. Reporting & Escalation
Users, parents, and institutions can report child safety concerns immediately via:
- **In-App Support Desk:** `screens/SupportScreen.js` (Harassment / Girls-Related Safety / Anti-Ragging) or `PostOptionsSheet.tsx` (Report Post).
- **Direct Email:** `feedxhub@gmail.com` (Subject: `URGENT: Child Safety Report`) | **Phone:** `+91 7075844073`
- **Designated Child Safety Officer:** `[PENDING DESIGNATION]`
- **Operational Execution:** Governed by [Child Safeguarding SOP](../governance/CHILD_SAFEGUARDING_SOP.md).
