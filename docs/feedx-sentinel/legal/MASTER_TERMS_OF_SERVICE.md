# FEEDX Master Terms of Service

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8 — migration verification pending)  
**Publisher:** FEEDX Polytechnic Community  
**Operator / Organization:** FEEDX POLYTECHNIC (`[PENDING DESIGNATION — REGISTERED LEGAL ADDRESS]`)  
**Official Domain:** `https://www.feedxpolytechnic.com/` *(deployment verification pending)*  
**Support & Legal Contact:** `feedxhub@gmail.com` | `+91 7075844073`  
**Designated Legal / Grievance Officer:** `[PENDING DESIGNATION]`  
**Effective Date:** 9 December 2026 *(Draft v2.0 — Pending Legal Review & Management Sign-Off)*

---

## Chapter A: Scope, Acceptance & Definitions
1. **Scope:** These Master Terms of Service ("Terms") govern access to and use of the FEEDX mobile application, official web portal (`https://www.feedxpolytechnic.com/`), and related institutional services ("Platform") in **India** (Category: Education). FEEDX is **free to use**, contains **no ads**, and has **no in-app purchases or subscriptions**.
2. **Explicit Acceptance:** Users must affirmatively accept these Terms and the [Privacy Policy](./PRIVACY_POLICY.md) before accessing authenticated features. *(Technical Gap Note: `app/welcome.tsx:66` currently auto-sets `terms_accepted_v1` locally on "Get Started" without requiring explicit checkbox acceptance on `app/terms-conditions.tsx`; engineering remediation is tracked in [LEGAL_TECHNICAL_TRACEABILITY.csv](./LEGAL_TECHNICAL_TRACEABILITY.csv).)*
3. **Key Definitions:**
   - **Student / User:** An enrolled or alumni polytechnic student (minor or adult, verified via official institutional records) or authorized individual holding an account.
   - **Participating Institution:** A polytechnic college, campus, or educational authority onboarding students, faculty, or administrators onto FEEDX.
   - **Institutional Admin:** Authorized college/campus personnel (`admin`, `inst_admin`, `college_admin`, `campus_admin`) or platform `super_admin`.
   - **UGC:** User-Generated Content, including community posts, comments, poll votes, attachments, suggestions, feedback, and grievance submissions.

---

## Chapter B: Eligibility, Mixed-Age Audience & Minors
1. **Confirmed Mixed-Age Cohort:** FEEDX is a **mixed-age platform** serving minor students (13–15 and 16–17 as applicable to eligible enrolled cohorts) and adult students (18+) verified via official institution records, alongside authorized faculty, administrators, and Super Admins (it is neither an exclusively children's app nor an adults-only platform).
2. **Minors, Minor-First Safeguarding & 18+ Continuity:**
   - Individuals under 18 years of age may use FEEDX **only** with verifiable parent/legal guardian consent (or verified institutional admission-linked guardian authorization where legally permitted) in accordance with the [Child Safety Policy](./CHILD_SAFETY_POLICY.md) and [Guardian Consent Framework](./GUARDIAN_CONSENT_FRAMEWORK.md).
   - FEEDX enforces **minor-first safeguarding** (`utils/ageSafeguarding.ts`, applying a fail-safe minor default whenever Date of Birth is unverified) and **age-appropriate peer/community PII visibility protections** without blocking legitimate educational participation.
   - **Account Continuity at 18+:** When a student turns 18, FEEDX preserves full account continuity (academic records, community contributions, wallet balances, rewards, and learning progress) while triggering a **guardian-to-adult consent review** (`consentReviewRequiredOnMajority`) to capture direct adult consent.
   - **Strict Role & Age Separation:** Age classification is strictly separated from institutional roles and administrative permissions (`utils/roles.ts`); turning 18 **never** grants faculty, admin, or Super Admin privileges.
3. **Prohibition on Misrepresentation:** Users must provide accurate Date of Birth (`app/profile-edit.tsx:838`), Roll/PIN Number, and institutional affiliation.

---

## Chapter C: Account Types, Provisioning & Security
1. **Institution-Provisioned Accounts:** Participating Institutions may pre-provision student records (`students`, `users`) activated via identity verification (`pin_number` + `date_of_birth`, `verify-identity`, `complete-activation`). There is no open anonymous guest mode for core platform features (public legal pages and onboarding excepted).
2. **Self-Managed Profile Updates & Credentials:** Users are responsible for maintaining the confidentiality of their password, OTPs, and session tokens, and must not share Digital Student IDs or Event QR tickets (see [Digital ID Usage Policy](./DIGITAL_ID_USAGE_POLICY.md)).
3. **Account Suspension & Deletion:**
   - Institutional Admins / Superadmins may suspend accounts (`is_active: false`) for policy violations, graduation offboarding, or security incidents.
   - Users have the right to request account deletion under the [Account Deletion Policy](./ACCOUNT_DELETION_POLICY.md) and via `https://www.feedxpolytechnic.com/account-deletion`. *(Technical Gap Note: Self-service in-app deletion and live Edge Function endpoint verification remain pending before Play Store submission.)*

---

## Chapter D: Academic, Official & Supplementary Notices
1. **Informational & Supplementary Nature:** Exam alerts, academic calendars, career roadmaps, Quick Learn modules, and campus notices on FEEDX are **supplementary student utilities** and do **not** replace official notifications from SBTET, the Commissionerate of Technical Education, or the user's college (see [Academic Disclaimer](./ACADEMIC_DISCLAIMER.md)).
2. **Independent Non-Government Status:** FEEDX is an **independent, non-government application** operated by **FEEDX Polytechnic Community / FEEDX POLYTECHNIC**, with participating-college authorization where applicable. FEEDX shall not represent itself as an official government agency (see [Affiliation Disclaimer](./AFFILIATION_DISCLAIMER.md)).

---

## Chapter E: Acceptable Use & Community Conduct
Users must comply with the [Community Standards](./COMMUNITY_STANDARDS.md). Prohibited conduct includes:
- Harassment, ragging, hate speech, sexual exploitation/abuse, or doxxing.
- Impersonating students, faculty, Institutional Admins, or government officials.
- Forging, sharing, or replaying Digital Student IDs or Event QR codes (`verify-qr.tsx`, `ticket.tsx`).
- Exploiting client-side or API vulnerabilities, farming virtual tokens/coins (`award_student_activity`), or bypassing Row Level Security (RLS) / college isolation boundaries.
- Uploading malware, spam, or unauthorized commercial solicitations.

---

## Chapter F: User-Generated Content (UGC) & Limited Licence
1. **Ownership:** Users retain ownership of original UGC they submit (community posts, comments, profile photos, feedback).
2. **Limited Licence to FEEDX:** By posting UGC to public or campus community feeds, the user grants **FEEDX POLYTECHNIC / FEEDX Polytechnic Community** a non-exclusive, royalty-free, worldwide, revocable (upon deletion, subject to legal/safety retention) licence to host, display, moderate, and distribute such UGC solely to operate and improve the Platform.
3. **Safety & Grievance Submissions:** Anti-Ragging, Harassment, and Girls-Related Safety grievances (`screens/SupportScreen.js`) are confidential safety reports—not public UGC—and are processed strictly for campus safety triage and legal compliance on a need-to-know basis.
4. **Moderation & Takedown:** FEEDX reserves the right to remove UGC or suspend accounts that violate Community Standards or applicable Indian law (including IT Rules, 2021).

---

## Chapter G: Intellectual Property
1. **Platform IP:** The FEEDX name, logo, UI/UX, codebase, Career Roadmaps, Quick Learn content, and compiled databases are the intellectual property of **FEEDX POLYTECHNIC / FEEDX Polytechnic Community** or its licensors.
2. **Third-Party Assets:** Preset avatars (DiceBear API) and fallback college banners (Unsplash) remain subject to their respective third-party licences.

---

## Chapter H: Earn-Only Digital Rewards & Virtual Items
1. **Non-Monetary Virtual Items:** Task Tokens, XP, Daily Streaks, and Gold Coins are earn-only engagement metrics within FEEDX (see [Rewards and Virtual Currency Terms](./REWARDS_AND_VIRTUAL_CURRENCY_TERMS.md)).
2. **Confirmed Management Rules:**
   - **Earn-Only, No Purchases:** Virtual items cannot be purchased with real money; FEEDX has no in-app purchases or subscriptions.
   - **Zero Cash Value:** Virtual items have **no monetary value**, are not legal tender, e-money, or securities, and **cash conversion is strictly prohibited**.
   - **Non-Transferable:** Tokens, XP, and Gold Coins **cannot be sold, traded, or transferred** between accounts.
   - **Digital Rewards Only:** Redemptions are limited to supported **digital rewards** within the platform. Internal token-to-coin conversion is distinct from cash conversion and operates strictly under verified platform rules.
   - **Expiry & Revocation:** Specific catalog items, expiry, and reversal rules remain subject to management finalization. FEEDX may revoke fraudulently earned balances (e.g., automated/API farming) or adjust reward catalog availability.

---

## Chapter I: Privacy, Proportionate Liability & Governing Law
1. **Privacy:** Personal data collection, service providers, and user rights are governed by the [Privacy Policy](./PRIVACY_POLICY.md). Note that **no end-to-end encryption (E2EE)** is implemented; data is encrypted in transit via HTTPS/TLS.
2. **Proportionate Liability & Disclaimers:**
   - To the maximum extent permitted by Indian law, **FEEDX POLYTECHNIC** provides the Platform on an "as-is" and "as-available" basis and is not liable for indirect, incidental, or consequential damages, academic missed deadlines, or third-party service outages.
   - Nothing in these Terms limits liability for gross negligence, wilful misconduct, fraud, or statutory obligations that cannot be excluded under Indian law. `[LEGAL REVIEW REQUIRED]`
3. **Governing Law & Jurisdiction:**
   - These Terms are governed by the laws of **India** (including the Information Technology Act, 2000, and the Digital Personal Data Protection Act, 2023).
   - Subject to mandatory statutory forums, the courts of `[MANAGEMENT CONFIRMATION REQUIRED — CITY/STATE, e.g., Hyderabad, Telangana]` shall have exclusive jurisdiction. `[LEGAL REVIEW REQUIRED]`
