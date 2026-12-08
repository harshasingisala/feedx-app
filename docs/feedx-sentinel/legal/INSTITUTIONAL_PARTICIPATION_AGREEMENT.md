# FEEDX Institutional Participation Agreement (Template)

**Parties:**  
1. **Platform Operator:** `[MANAGEMENT CONFIRMATION REQUIRED — LEGAL ENTITY NAME & ADDRESS]` ("FEEDX")  
2. **Participating Institution:** `[INSTITUTION NAME & ADDRESS]` ("Institution")  
**Effective Date:** `[DATE]`  
**Status:** Template — Pending `[LEGAL REVIEW REQUIRED]`

---

## 1. Purpose & Scope
This Agreement governs the Institution's onboarding onto the FEEDX platform to provision student/admin accounts, publish campus notices and events, issue Digital Student IDs, and manage campus support grievances.

---

## 2. Roles & Data Protection Responsibilities (DPDP Act, 2023)
1. **Controller / Fiduciary Allocation:** `[LEGAL REVIEW REQUIRED]` Define whether the Institution acts as Data Fiduciary and FEEDX acts as Data Processor (per the [Data Processing Agreement](./DATA_PROCESSING_AGREEMENT.md)) for institution-provisioned student records, or whether they act as independent/joint Data Fiduciaries for community/gamification features.
2. **Lawful Onboarding & Student Roster Accuracy:** The Institution warrants that it has a lawful basis to upload student records (`create-student`: name, roll/PIN number, email, DOB, branch, year) and will promptly deactivate/offboard graduated or withdrawn students.
3. **Minors (<18 Years):** Where the Institution onboards diploma students under 18 years of age, the Institution shall ensure verifiable parent/guardian consent is obtained and recorded in accordance with the [Guardian Consent Framework](./GUARDIAN_CONSENT_FRAMEWORK.md) prior to student activation, unless FEEDX collects direct guardian consent in-app.

---

## 3. Institutional Admin Conduct & Tenant Isolation
1. **Authorized Personnel:** Only vetted faculty/staff may be assigned `inst_admin`, `college_admin`, `campus_admin`, or `admin` roles (`app/super-admin/admins.tsx`).
2. **Strict College Isolation:** Institutional Admins may access and moderate **only** students, events, and grievances belonging to their own `college_id`. *(Technical Note: Engineering must enforce server-side `college_id` RLS on `issues`, `validate-internship`, and `verify-qr` before multi-college production rollout.)*
3. **Grievance Handling:** Institutional Admins shall handle Anti-Ragging, Harassment, and Girls-Related Safety grievances confidentially and in compliance with UGC Anti-Ragging Regulations and the POSH Act, 2013, without retaliating against reporters.

---

## 4. Branding, Liability & Termination
- **Branding:** The Institution grants FEEDX a limited, revocable licence to display the Institution's name and logo within the Institution's campus portal.
- **Term & Offboarding:** Either party may terminate participation upon `[NOT VERIFIED — NOTICE PERIOD, e.g., 30 days]` written notice. Upon termination, FEEDX shall export or delete Institution-provisioned data per the [Data Processing Agreement](./DATA_PROCESSING_AGREEMENT.md) and [Account Deletion Policy](./ACCOUNT_DELETION_POLICY.md).
- **Governing Law:** Laws of India; courts of `[MANAGEMENT CONFIRMATION REQUIRED — CITY/STATE]`. `[LEGAL REVIEW REQUIRED]`
