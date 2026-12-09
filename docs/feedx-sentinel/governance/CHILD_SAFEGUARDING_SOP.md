# FEEDX Child Safeguarding & Minor Protection SOP

**Organization:** FEEDX POLYTECHNIC (Publisher: FEEDX Polytechnic Community)  
**Scope:** Protection of Users Under 18 (Polytechnic Minors), CSAE/CSAM Response, and Guardian Consent Operations  
**Policy Reference:** [Child Safety Policy](../legal/CHILD_SAFETY_POLICY.md) & [Guardian Consent Framework](../legal/GUARDIAN_CONSENT_FRAMEWORK.md)  
**Designated Child Safety Officer:** `[PENDING DESIGNATION]` (`feedxhub@gmail.com` | `+91 7075844073`)

---

## 1. Preventive Controls (Onboarding & Operations)
1. **Confirmed Mixed-Age Audience & Minor-First Safeguarding:** FEEDX operates as a mixed-age platform (minor students 13–15, 16–17 and adult students 18+ verified via official institutional records, alongside authorised faculty, administrators, and Super Admins). Age safeguarding (`utils/ageSafeguarding.ts`) applies a **fail-safe minor default** whenever `date_of_birth` is unverified or missing.
2. **Guardian Consent Gate:** Do not activate `is_minor = true` accounts for unrestricted processing beyond verified institutional/legal scope until verifiable guardian consent is logged per [Guardian Consent Framework](../legal/GUARDIAN_CONSENT_FRAMEWORK.md).
3. **Peer / Community PII Visibility & Minor-Safe Defaults:** Apply age-appropriate peer/community PII visibility protections without blocking legitimate educational participation; ensure no behavioral tracking, no ad SDKs, and strict moderation on community feeds.
4. **Role & Age Separation (`utils/roles.ts`):** Strictly separate age classification from institutional roles and administrative permissions—turning 18 **never** grants admin, faculty, or moderation privileges.

---

## 2. 18+ Majority Transition & Synthetic Verification
1. **Account Continuity on Turning 18:** When an existing minor student turns 18, preserve full account continuity (academic records, community contributions, wallet balances, rewards, and learning progress) without forced account reset.
2. **Guardian-to-Adult Consent Review (`consentReviewRequiredOnMajority`):** Trigger a mandatory consent review prompt upon majority so the 18+ student can directly reaffirm the Terms of Service and Privacy Policy, transitioning from guardian-backed consent to adult direct consent.
3. **Synthetic Verification Checks:** Validate safeguarding logic against synthetic test cases covering: (a) unverified/missing DOB defaulting to minor-safe protections, (b) under-18 peer PII masking without blocking educational access, (c) minor-to-18 transition triggering `consentReviewRequiredOnMajority` while preserving records/balances, and (d) turning 18 conferring zero administrative role escalation.

---

## 3. Mandatory Escalation & Safe Evidence Handling for CSAE / CSAM / POCSO Incidents
If any user, moderator, or admin encounters suspected **CSAM, CSAE, child grooming, or sexual abuse/harassment involving a minor**:
1. **Immediate Containment (Immediate / < 30 mins):**
   - Hide/quarantine the offending content from all public and campus views immediately.
   - Suspend the offending account (`is_active: false`) and revoke active Supabase Auth sessions.
   - **Do NOT** alert or tip off the suspected offender.
2. **Safe Evidence Handling — NO Unnecessary Copies of Abuse Material:**
   - **Strictly prohibit** downloading, forwarding, screenshotting, emailing, or creating unnecessary duplicate copies of suspected CSAM/CSAE media across Slack, WhatsApp, email, or local devices.
   - Capture and preserve **only minimal, strictly necessary technical metadata and reference identifiers** (e.g., `user_id`, timestamps, content ID/URL reference, IP/Edge Function logs, and cryptographic hash if generated server-side) in a restricted, access-controlled legal-hold location for authorized law enforcement.
   - Once law enforcement confirmation/preservation is complete, purge offending media from active storage per statutory direction.
3. **Immediate Mandatory Statutory Reporting:**
   - Immediately escalate to the Designated Child Safety Officer (`[PENDING DESIGNATION]`) and Legal Counsel.
   - Immediately report to **National Cybercrime Reporting Portal** (`cybercrime.gov.in` / Helpline `1930`), local police under the **POCSO Act, 2012** (mandatory reporting obligation under Section 19), and **NCPCR / NCMEC** as applicable.
4. **Victim Support:**
   - Coordinate confidentially with the Participating Institution's Women's Protection / Anti-Ragging / Counseling Cell without exposing minor victim PII beyond authorized statutory recipients.
