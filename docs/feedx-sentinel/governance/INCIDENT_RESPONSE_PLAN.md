# FEEDX Incident Response Plan (CERT-In & DPDP Act Aligned)

**Organization:** FEEDX POLYTECHNIC (Publisher: FEEDX Polytechnic Community)  
**Incident Commander / CISO:** `[PENDING DESIGNATION]` (`feedxhub@gmail.com` | `+91 7075844073`)  
**CERT-In Point of Contact (PoC):** `[PENDING DESIGNATION]`  
**Data Protection Officer / Grievance Officer:** `[PENDING DESIGNATION]`  
**Designated Child Safety Officer:** `[PENDING DESIGNATION]`  
**Status:** Draft v2.0 — Pending Officer Designation & `[LEGAL REVIEW REQUIRED]`

---

## 1. Regulatory Reporting Distinctions (India)
FEEDX operates under two distinct statutory reporting regimes in India. Both timelines run concurrently when a security incident involves a personal data breach:

| Regime | Trigger | Mandatory Timeline | Recipient(s) |
| :--- | :--- | :--- | :--- |
| **CERT-In Cyber Security Directions (28 Apr 2022)** | Any reportable cyber security incident (e.g., unauthorized access to Supabase/PostgreSQL, data breach, defacement, DDoS, malicious code, identity theft, or compromise of critical systems). | **Within 6 hours** of noticing or being brought to notice of the incident. | **CERT-In** (`incident@cert-in.org.in` / designated portal). *(Note: Maintain system/API logs in India or accessible within 180 days rolling window.)* |
| **DPDP Act, 2023 (Section 8(6)) & DPDP Rules, 2025** | Any **Personal Data Breach** (unauthorized processing, accidental disclosure, alteration, loss, or compromised confidentiality/integrity/availability of personal data). | **Without delay** (initial intimation + detailed follow-up within statutory window per DPDP Rules 2025, e.g., **72 hours** for detailed report `[LEGAL REVIEW REQUIRED]`). | **Data Protection Board of India** AND **each affected Data Principal** (and Participating Institution under DPA). |

*(Note: Any suspected CSAM/CSAE incident also triggers **immediate mandatory reporting** under POCSO Act 2012 Section 19 and [Child Safeguarding SOP](./CHILD_SAFEGUARDING_SOP.md).)*

---

## 2. Severity Classification
- **P1 — Critical:** Active unauthorized access to Supabase `service_role`, mass PII/grievance leak (`issues`, `users`, `students`), CSAM/CSAE incident, or wallet/database tampering.
- **P2 — High:** Cross-college data exposure (`college_id` bypass), anonymous whistleblower PII leak (`admin-issues.tsx`), compromised Institutional Admin account, or Google Apps Script webhook abuse.
- **P3 — Medium:** Single-account credential compromise, Digital ID/Event QR spoofing, or localized service outage.
- **P4 — Low:** Minor UI bug, non-exploited dependency vulnerability, or isolated spam.

---

## 3. Incident Response Lifecycle (6 Phases)
1. **Detection & Triage (0–1 hr):** Log alert, assign Incident Commander (`[PENDING DESIGNATION]`), classify P1–P4, and preserve volatile evidence/logs (Supabase logs, Edge Function logs, `auth.users` audit trail).
   - **Safe Evidence Handling Rule (CSAM/CSAE/Sensitive Media):** Never download, forward, screenshot, or create unnecessary copies of abuse material or sensitive victim media. Preserve only minimal, strictly necessary metadata and access-controlled legal-hold references.
2. **Containment (1–3 hrs):**
   - *Supabase/RLS/DB:* Revoke compromised keys/tokens, disable affected Edge Functions, apply emergency RLS `DENY` or `is_active = false` on compromised admin accounts.
   - *Apps Script / Cloudinary:* Rotate or disable `GOOGLE_APPS_SCRIPT_URL` / Cloudinary upload preset if abused.
3. **Statutory Notification (<= 6 hrs CERT-In; Immediate POCSO/CSAE; Parallel DPDP Assessment):**
   - Submit 6-hour CERT-In report for reportable cyber incidents.
   - Trigger DPDP breach assessment with Legal Counsel and notify Participating Institutions per [Data Processing Agreement](../legal/DATA_PROCESSING_AGREEMENT.md).
4. **Eradication & Recovery:** Patch root cause (e.g., SQL migration, Edge Function fix, forced session invalidation via `CURRENT_BUILD_SIGNATURE` or `auth.admin.signOut`), restore clean data from verified backups, and verify integrity.
5. **User & Stakeholder Notification:** Issue plain-language breach notice to affected students/guardians/institutions detailing what happened, data affected, mitigation steps, and Grievance Officer contact (`feedxhub@gmail.com`).
6. **Post-Incident Review (<= 7 days):** Conduct blameless RCA, update `VULNERABILITY_REGISTER.csv`, and verify control effectiveness.

---

## 4. Incident Playbooks (Quick Reference)
- **Playbook A — Anonymous Grievance PII Leak:** Immediately restrict `admin-issues` / `issues` SELECT access via RLS/VIEW, audit PostgREST/access logs to identify exposed records, notify affected students & Institution, and assess DPDP/CERT-In reporting.
- **Playbook B — Gamification / Wallet Farming:** Freeze `reward_redemptions`, revoke `fix_streak_and_wallet_permissions.sql` grants, audit `coin_transactions` / `reward_transactions`, claw back illegitimate balances, and suspend offending accounts.
- **Playbook C — Compromised Admin Account:** Set `is_active = false` on the admin `users` row, invalidate active Supabase Auth sessions, audit all `create-student`, `adminDeleteStudentProfile`, and `issues` actions by that `uid`, and rotate credentials.
- **Playbook D — Suspected CSAM / CSAE:** Immediately quarantine content and suspend account, do NOT create unnecessary copies of abuse material, preserve minimal metadata only, and execute immediate mandatory reporting under [Child Safeguarding SOP](./CHILD_SAFEGUARDING_SOP.md).
