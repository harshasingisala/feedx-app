# FEEDX — Google Play Reviewer Access Guide

**Application:** FEEDX (`com.bhanu121245.feedx` in `app.json` & `android/app/build.gradle`; target `com.feedxpolytechnic.app` — founder confirmation pending)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC

> **CRITICAL SECURITY RULE:** Do **NOT** store real student data, production admin credentials, or actual passwords in this repository or in any release/review archive. Provision reviewer credentials directly in Supabase and enter them **exclusively** in the encrypted **App Access** section of Google Play Console.

---

## 1. Required Synthetic Reviewer Accounts
Because FEEDX requires institution-provisioned authentication (no open guest mode for core features), provision dedicated, non-privileged **synthetic test accounts** mapped to a dedicated test institution (e.g., `CLG-TEST01`):

1. **Synthetic Student Account (18+ Test Identity):**
   - Identifier: `reviewer.student@feedxpolytechnic.com` *(provision directly in Supabase Auth + `users`/`students`; password entered in Play Console App Access only)*
   - Purpose: Allows Google Play reviewers to test onboarding, Home, College, Community, Explore/Quick Learn, Digital Student ID, Rewards (earn-only), Support Desk, and In-App Account Deletion (keep a backup synthetic student account or reset script ready in case a reviewer submits deletion during testing).
2. **Synthetic Institutional Admin Account (Scoped Test College Only):**
   - Identifier: `reviewer.admin@feedxpolytechnic.com` *(scoped strictly to `CLG-TEST01`; password entered in Play Console App Access only)*
   - Purpose: Only if Play Review needs to inspect college administration tabs. Never supply `super_admin` credentials.

---

## 2. Step-by-Step Reviewer Instructions (For Play Console App Access)
Provide clear instructions in Play Console App Access (without committing actual passwords to git or ZIPs):
1. Launch **FEEDX** and tap **Get Started** on the welcome screen.
2. Review and accept the Terms & Conditions and Privacy Policy prompt.
3. On the **Sign In** screen, enter the synthetic reviewer email (`reviewer.student@feedxpolytechnic.com` or `reviewer.admin@feedxpolytechnic.com`) and the password supplied in Play Console App Access.
4. Verify core tabs: **Home**, **College**, **Community**, **Explore**, and **Profile**.
5. To verify **Account Deletion**:
   - **In-App:** Open **Profile -> Institutional Settings -> Account & Privacy -> Account & Data Deletion** (`submit_account_deletion_request` RPC).
   - **Web Portal (Email-Only):** Visit `https://www.feedxpolytechnic.com/account-deletion` (email instructions to `feedxhub@gmail.com`).

---

## 3. Pre-Submission Reviewer Readiness Checklist
- [ ] `reviewer.student@feedxpolytechnic.com` and `reviewer.admin@feedxpolytechnic.com` verified active and non-expiring for the full duration of Google Play review.
- [ ] Test institution (`CLG-TEST01`) populated with safe synthetic sample data (no real student PII).
- [ ] OTP / activation flow (`otp-auth` via Resend) verified cleanly without requiring reviewer access to a private personal phone/email.
- [ ] Passwords entered **only** in Google Play Console -> App Content -> App Access (never stored in repository or ZIP).
