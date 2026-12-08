# FEEDX Child Safeguarding & Minor Protection SOP

**Scope:** Protection of Users Under 18 (Polytechnic Minors), CSAE/CSAM Response, and Guardian Consent Operations  
**Policy Reference:** [Child Safety Policy](../legal/CHILD_SAFETY_POLICY.md) & [Guardian Consent Framework](../legal/GUARDIAN_CONSENT_FRAMEWORK.md)  
**Designated Child Safety Officer:** `[MANAGEMENT CONFIRMATION REQUIRED — NAME & CONTACT EMAIL]`

---

## 1. Preventive Controls (Onboarding & Operations)
1. **Age Verification:** Verify student `date_of_birth` during pre-provisioning (`create-student`) and onboarding (`verify-identity`). Flag any user with `age < 18` as `is_minor = true`.
2. **Guardian Consent Gate:** Do not activate `is_minor = true` accounts until verifiable guardian consent is logged per [Guardian Consent Framework](../legal/GUARDIAN_CONSENT_FRAMEWORK.md).
3. **Minor-Safe Defaults:** Ensure no behavioral tracking, no ad SDKs, and strict moderation on community feeds accessible to minors.

---

## 2. Mandatory Escalation for CSAE / CSAM / POCSO Incidents
If any user, moderator, or admin encounters suspected **CSAM, CSAE, child grooming, or sexual abuse/harassment involving a minor**:
1. **Immediate Containment (< 30 mins):**
   - Hide/quarantine the offending content from all public and campus views immediately.
   - Suspend the offending account (`is_active: false`) and revoke active Supabase Auth sessions.
   - **Do NOT** alert or tip off the suspected offender.
2. **Evidence Preservation:**
   - Capture and securely preserve offending content hashes/files, `user_id`, timestamps, IP/Edge Function logs, and related `issues` or `community_posts` records in a restricted legal-hold location.
3. **Mandatory Statutory Reporting (< 24 hrs / Immediate):**
   - Escalate to the Designated Child Safety Officer and Legal Counsel.
   - Report to **National Cybercrime Reporting Portal** (`cybercrime.gov.in` / Helpline `1930`), local police under the **POCSO Act, 2012** (mandatory reporting obligation under Section 19), and **NCPCR / NCMEC** as applicable.
4. **Victim Support:**
   - Coordinate confidentially with the Participating Institution's Women's Protection / Anti-Ragging / Counseling Cell without exposing minor victim PII beyond authorized statutory recipients.
