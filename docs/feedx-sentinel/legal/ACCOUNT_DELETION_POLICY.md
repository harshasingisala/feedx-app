# FEEDX Account Deletion & Data Erasure Policy

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Target Web Deletion Request URL:** `https://www.feedxpolytechnic.com/account-deletion` *(portal built in `website/account-deletion/`; live deployment & Edge Function verification pending)*  
**Privacy Contact:** `feedxhub@gmail.com` | `+91 7075844073`  
**Designated Privacy Officer:** `[PENDING DESIGNATION]`  
**Status:** Draft v2.0 — **GOOGLE PLAY BLOCKER** until In-App Deletion & Live Web Edge Function are deployed and tested

---

## 1. Current Technical Status
As documented in `ACCOUNT_DELETION_VERIFICATION.md`:
- **In-App Deletion:** Earlier audit found no self-service student deletion flow in `app/institutional-settings.tsx` (`Sign Out` only clears local tokens); engineering implementation & end-to-end testing are required before release.
- **Web Deletion Portal:** Static portal created at `website/account-deletion/index.html` with client-side validation, tracking ID generation, `fetch` integration for Supabase Edge Function `account-deletion-request`, and `mailto:feedxhub@gmail.com` fallback. Live hosting and Edge Function deployment remain pending.

**Google Play Requirement:** Before release, FEEDX must provide **both** a working in-app account deletion path (`Institutional Settings -> Account & Privacy -> Delete Account`) **and** a live publicly accessible web deletion request URL (`https://www.feedxpolytechnic.com/account-deletion`) that does not require reinstalling the app.

---

## 2. How Users Can Request Deletion (Target Workflow)
1. **In-App Deletion (Target):** Navigate to `Institutional Settings -> Account & Privacy -> Delete Account`, re-authenticate (password/OTP), review deletion consequences, and confirm.
2. **Web Deletion Portal (Target):** Visit `https://www.feedxpolytechnic.com/account-deletion` without needing to reinstall the app, enter registered email (avoiding unnecessary DOB/PIN collection on the public form), and verify ownership through the registered email channel.
3. **Institutional / Minor Requests:** Parents/guardians of minors or graduated students may submit a guardian consent withdrawal request via the web portal or email `feedxhub@gmail.com` under the [Privacy Request SOP](../governance/PRIVACY_REQUEST_SOP.md).

---

## 3. What Data Is Deleted vs. Retained
> **Notice:** Retention periods below are **`PROPOSED — SUBJECT TO MANAGEMENT & LEGAL APPROVAL`** (see `03_WEBSITE_AND_RETENTION_SPEC.md`).

| Data Category | Action Upon Verified Deletion | Proposed Retention & Legal Basis (`PROPOSED — SUBJECT TO MANAGEMENT & LEGAL APPROVAL`) |
| :--- | :--- | :--- |
| **Account Credentials & Auth (`auth.users`, `users`)** | Permanently deleted or irreversibly anonymized | Target completion within 30 days of verified request |
| **Student Profile (`students`, phone, DOB, gender, bio, avatar)** | Permanently deleted from Supabase & Storage (and Cloudinary if applicable) | Target completion within 30 days of verified request |
| **Local Device Cache (`MMKV`, `AsyncStorage`)** | Purged on sign-out / account deletion | Immediate |
| **Community Posts & Comments** | Deleted or anonymized (`[Deleted User]`) | Target 30 days after verified deletion, subject to justified moderation/legal holds |
| **Gamification Wallets, Tokens, Streaks & Redemptions** | Forfeited and cleared; minimal anonymized audit records kept only if needed for fraud/dispute reconciliation | Proposed 12 months after closure, subject to actual need and legal requirements |
| **Anti-Ragging / Harassment / Safety Grievances (`issues`)** | Submitter PII minimized/anonymized where permitted; core incident audit log retained in restricted form if required for statutory/campus safety compliance | Case-specific approved period; no arbitrary deletion or indefinite blanket storage |
| **Privacy/Consent & Deletion Evidence** | Minimal accountability record retained with restricted access | Proposed 3 years after closure, subject to counsel review |
| **Security Logs** | Restricted retention for incident investigation | Meet applicable CERT-In rolling 180-day requirements; verify future DPDP one-year requirements |
| **Google Sheets / Third-Party Copies** | Securely delete or request processor deletion where applicable | Confirm processor-specific deadlines and evidence |

---

## 4. Institutional Provisioning Note
Deleting a FEEDX user account removes the user's app account and personal profile within FEEDX, but **does not erase official institution-owned academic records** maintained by a Participating Institution under its own statutory education retention obligations.
