# FEEDX Privacy Request (DSAR) & Grievance Redressal SOP

**Scope:** Data Principal Rights Requests under India DPDP Act, 2023 (Access, Correction, Erasure, Guardian Consent Withdrawal, Nomination) and Privacy Grievances  
**Grievance / Data Protection Officer:** `[MANAGEMENT CONFIRMATION REQUIRED — NAME & EMAIL]`  
**Policy Reference:** [Privacy Policy](../legal/PRIVACY_POLICY.md) & [Account Deletion Policy](../legal/ACCOUNT_DELETION_POLICY.md)

---

## 1. Request Channels & Intake
Requests may be received via:
1. **In-App Self-Service (Target):** `Institutional Settings -> Delete Account` (pending engineering) and `Edit Personal Info` (`app/profile-edit.tsx`, active).
2. **Public Web Deletion URL (Target):** `[MANAGEMENT CONFIRMATION REQUIRED — PUBLIC WEB DELETION URL]`.
3. **Email / Grievance Desk:** `[MANAGEMENT CONFIRMATION REQUIRED — GRIEVANCE EMAIL]`.

Log every request in a Privacy Request Tracker with: `Request ID`, `Received Date`, `Requester Role` (Student / Guardian / Institution), `Request Type`, `Verification Status`, and `Completion Date`.

---

## 2. Identity Verification (Before Fulfilling Any Request)
- **Self-Service:** Verified via active Supabase Auth session + re-authentication (password/OTP).
- **Email / Web Requests:** Verify requester matches registered `email`, `roll_number` / `feedx_id`, and `date_of_birth` via OTP.
- **Guardian Requests (for Minors < 18):** Verify both the student's identity and the guardian's recorded relationship/contact before disclosing or erasing minor data.

---

## 3. Execution & SLAs
`[MANAGEMENT CONFIRMATION REQUIRED — CONFIRM STATUTORY SLAs PER DPDP RULES 2025]`

| Request Type | Execution Steps | Target SLA |
| :--- | :--- | :--- |
| **Access / Summary** | Export user record from Supabase (`users`, `students`, `community_posts`, non-restricted `issues`, `student_wallets`) in machine-readable JSON/CSV. | `[e.g., 15–30 days]` |
| **Correction** | Guide user to `app/profile-edit.tsx` or update institution-locked fields (`roll_number`, `college_id`) upon institutional confirmation. | `[e.g., 7–15 days]` |
| **Erasure / Account Deletion** | Delete/anonymize `auth.users`, `users`, `students`, Storage objects (and Cloudinary if present), and Google Sheets event sync rows; retain only legally mandated safety/anti-ragging logs in anonymized/restricted form. | `[e.g., ≤ 30 days]` |
| **Guardian Consent Withdrawal** | Immediately deactivate minor account (`is_active: false`) and execute Erasure workflow above. | `[e.g., ≤ 72 hours deactivation; ≤ 30 days erasure]` |
| **Privacy Grievance** | Acknowledge receipt, investigate with Engineering/Security, and provide written resolution before Data Protection Board escalation. | Acknowledge `≤ 48 hrs`; Resolve per DPDP Rules 2025 `[e.g., ≤ 30–90 days]` |
