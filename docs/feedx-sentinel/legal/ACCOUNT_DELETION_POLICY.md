# FEEDX Account Deletion & Data Erasure Policy

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Web Deletion Request URL:** `[MANAGEMENT CONFIRMATION REQUIRED — PUBLIC WEB DELETION URL]`  
**Privacy Contact:** `[MANAGEMENT CONFIRMATION REQUIRED — PRIVACY / GRIEVANCE EMAIL]`  
**Status:** Draft — **CRITICAL GOOGLE PLAY BLOCKER** until In-App Deletion & Web URL are deployed

---

## 1. Current Technical Status (Verified Gap)
As documented in `ACCOUNT_DELETION_VERIFICATION.md`:
- **No Self-Service In-App Deletion:** `app/institutional-settings.tsx` only provides `Sign Out` (which clears local `AsyncStorage` / `MMKV` tokens in `context/UserContext.tsx:584-626` without deleting Supabase records).
- **Admin-Only Deletion:** Only Superadmins (`services/supabaseService.js:2045, 2094`, `app/super-admin/admins.tsx:292`) can delete `users` records.
- **No Web Deletion Portal:** No public HTTPS deletion request URL is currently published.

**Google Play Requirement:** Before release, FEEDX must provide **both** an in-app account deletion path (`Institutional Settings -> Account & Privacy -> Delete Account`) **and** a publicly accessible web deletion request URL.

---

## 2. How Users Can Request Deletion (Target Workflow)
1. **In-App Deletion (Target):** Navigate to `Institutional Settings -> Account & Privacy -> Delete Account`, re-authenticate (password/OTP), review deletion consequences, and confirm.
2. **Web Deletion Portal (Target):** Visit `[MANAGEMENT CONFIRMATION REQUIRED — PUBLIC WEB DELETION URL]` without needing to reinstall the app, verify identity via registered email/OTP or FEEDX ID, and submit a deletion request.
3. **Institutional / Minor Requests:** Parents/guardians of minors or graduated students may email `[MANAGEMENT CONFIRMATION REQUIRED — PRIVACY / GRIEVANCE EMAIL]` under the [Privacy Request SOP](../governance/PRIVACY_REQUEST_SOP.md).

---

## 3. What Data Is Deleted vs. Retained
`[MANAGEMENT CONFIRMATION REQUIRED — VERIFY EXACT RETENTION PERIODS & INSTITUTIONAL RULES]`

| Data Category | Action Upon Account Deletion | Retention Period & Legal Basis |
| :--- | :--- | :--- |
| **Account Credentials & Auth (`auth.users`, `users`)** | Permanently deleted or irreversibly anonymized | Immediate / within `[NOT VERIFIED — SLA, e.g., 30 days]` |
| **Student Profile (`students`, phone, DOB, gender, bio, avatar)** | Permanently deleted from Supabase & Storage (and Cloudinary if applicable) | Within `[NOT VERIFIED — SLA, e.g., 30 days]` |
| **Local Device Cache (`MMKV`, `AsyncStorage`)** | Purged on sign-out / account deletion | Immediate |
| **Community Posts & Comments** | Deleted or anonymized (`[Deleted User]`) | `[NOT VERIFIED — MANAGEMENT CONFIRMATION REQUIRED]` |
| **Gamification Wallets, Tokens, Streaks & Redemptions** | Forfeited and deleted/anonymized (financial/redemption audit logs retained if required) | `[NOT VERIFIED — RETENTION PERIOD]` |
| **Anti-Ragging / Harassment / Safety Grievances (`issues`)** | Submitter PII anonymized where permitted; core incident audit log retained if required for statutory/campus safety compliance | `[NOT VERIFIED — RETENTION PERIOD]` `[LEGAL REVIEW REQUIRED]` |
| **Google Sheets Event Sync Copies** | `[NOT VERIFIED — MANUAL/API PURGE PROCESS REQUIRED]` | `[NOT VERIFIED — RETENTION PERIOD]` |

---

## 4. Institutional Provisioning Note
`[MANAGEMENT CONFIRMATION REQUIRED]` Confirm whether deleting a FEEDX account deletes only the user's app account and PII within FEEDX, or whether pre-provisioned institutional academic records remain governed by the student's Participating Institution under its own statutory education retention rules.
