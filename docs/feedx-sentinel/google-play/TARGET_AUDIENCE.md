# FEEDX — Google Play Target Audience & Child Safety Declaration

**Application:** FEEDX (`com.feedxpolytechnic.app` target)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Policy References:** Google Play Target Audience and Content Policy; Google Play Child Safety Standards; India DPDP Act 2023 (Section 9)

---

## 1. Accurate Target Audience Declaration (Mixed-Age)
- **Play Console Target Age Groups:**
  - **13–15** (eligible enrolled polytechnic students)
  - **16–17** (eligible enrolled polytechnic students)
  - **18 and over** (adult students, faculty, and authorized college/platform administrators)
- **Important Rule:** **NEVER** declare FEEDX as **18+ only** (that contradicts confirmed management decisions and actual polytechnic student demographics). At the same time, FEEDX is **not** a "primarily directed to children" app — it is a **mixed-age educational platform** serving minor and adult students (via official institution-verified records) alongside adult staff.
- *Note on Under-13:* Do not assume under-13 users are excluded without verifying actual college enrollment records (`02_PLAY_PUBLISHING_QUESTIONNAIRE.md` Q10).

---

## 2. Minor-First Safeguarding & Continuity Architecture
1. **Fail-Safe Minor Default (`utils/ageSafeguarding.ts`):** Any student account without a verified adult Date of Birth automatically defaults to minor-safe protections.
2. **Peer PII Visibility Protections:** Age-appropriate peer and community PII masking protects minor students' contact details without blocking legitimate educational participation.
3. **18+ Account Continuity & Consent Review:** When a minor student turns 18, FEEDX preserves full account continuity (academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`).
4. **Strict Role & Age Separation (`utils/roles.ts`):** Age classification is strictly separated from institutional roles; turning 18 never grants faculty, admin, or Super Admin privileges.
5. **No Ads / No Behavioral Tracking:** FEEDX is free, contains zero ad SDKs, and prohibits behavioral profiling or targeted advertising.

---

## 3. Child Safety Standards & Pending Gates
- **Public Child Safety Standards URL:** `https://www.feedxpolytechnic.com/child-safety` (built in `website/child-safety/index.html`; live HTTPS deployment pending).
- **Mandatory Technical/Governance Gates Before Submission:**
  1. Complete verifiable guardian consent workflow rollout as required by law and platform policy.
  2. Verify UGC safety controls (post reporting, user blocking/muting if students can post, moderation SLAs).
  3. Designate named Child Safety Officer (`[PENDING DESIGNATION]`).
