# FEEDX Data Processing Agreement (DPA — Template)

**Between:** Participating Institution ("Data Fiduciary / Controller") and `[MANAGEMENT CONFIRMATION REQUIRED — LEGAL ENTITY]` ("FEEDX / Data Processor")  
**Incorporation:** Forms part of the [Institutional Participation Agreement](./INSTITUTIONAL_PARTICIPATION_AGREEMENT.md)  
**Status:** Template — Pending `[LEGAL REVIEW REQUIRED]`

---

## 1. Subject Matter, Duration & Nature of Processing
FEEDX processes Institutional Personal Data (student identity, academic metadata, attendance/event registrations, and campus grievances) solely on documented instructions from the Institution to provide the FEEDX platform services, for the duration of the Institutional Participation Agreement.

---

## 2. Processor Obligations (DPDP Act 2023 & IT Rules 2011 Aligned)
FEEDX shall:
1. **Purpose Limitation:** Process Institutional Personal Data only for the agreed campus utility, Digital ID, event, and grievance purposes.
2. **Confidentiality:** Ensure personnel and Superadmins with access to `users`, `students`, and `issues` are bound by written confidentiality obligations.
3. **Reasonable Security Safeguards:** Maintain technical and organizational controls per the [Information Security Policy](../governance/INFORMATION_SECURITY_POLICY.md), including HTTPS/TLS in transit, PostgreSQL Row Level Security (RLS) with `college_id` isolation, role-based access control, and `allowBackup="false"`. *(Note: No E2EE is implemented.)*
4. **Breach Notification:** Notify the Institution without undue delay—and in any event within `[MANAGEMENT CONFIRMATION REQUIRED — e.g., 24–48 hours]`—upon becoming aware of a Personal Data Breach affecting the Institution's data, supporting CERT-In (6-hour) and DPDP Board reporting duties per the [Incident Response Plan](../governance/INCIDENT_RESPONSE_PLAN.md).
5. **Data Principal Rights Assistance:** Assist the Institution in fulfilling access, correction, erasure, and guardian-consent withdrawal requests per the [Privacy Request SOP](../governance/PRIVACY_REQUEST_SOP.md).
6. **Deletion or Return at Termination:** Within `[NOT VERIFIED — RETENTION/PURGE WINDOW, e.g., 30 days]` of termination, return or securely delete Institutional Personal Data unless retention is required by Indian law.

---

## 3. Authorized Sub-Processors
Consistent with `THIRD_PARTY_PROCESSOR_REGISTER.csv`, the Institution authorizes the following sub-processors (subject to execution of upstream DPAs):

| Sub-Processor | Purpose | Data Processed | Status |
| :--- | :--- | :--- | :--- |
| **Supabase** (`ktontqbfcinzqvalxyqd.supabase.co`) | Primary PostgreSQL DB, Auth, Edge Functions, Storage | All user PII, academic records, UGC, grievances, uploads | `[NOT VERIFIED — DPA & HOSTING REGION]` |
| **Google Workspace / Apps Script** | Email OTP dispatch & Google Sheets event registration sync | Name, email, roll/student ID, event metadata, OTPs | `[NOT VERIFIED — DPA & AUTH HARDENING]` |
| **Cloudinary** (`kctzl9wq`) | Fallback image upload host | Profile photos, community images, grievance attachments | `[NOT VERIFIED — DPA; RECOMMENDED FOR REMOVAL]` |

*(Note: FEEDX shall provide `[30 days]` prior notice before adding or replacing sub-processors.)*
