# FEEDX Project Fortress — Google Play Reviewer Access Instructions

**CRITICAL SECURITY RULE:** Do **NOT** store real student data or actual passwords in this repository or in any release/review archive. Provision dedicated synthetic reviewer accounts in Supabase and enter their passwords **exclusively** inside Google Play Console -> App Content -> App Access.

1. **Student Demo Account:** Provision `reviewer.student@feedxpolytechnic.com` mapped to a dedicated test institution (`CLG-TEST01`) with synthetic sample data.
2. **Institutional Admin Demo Account:** Provision `reviewer.admin@feedxpolytechnic.com` scoped strictly to `CLG-TEST01` if reviewer testing covers administrative tabs (never supply `super_admin` credentials).
3. **Authentication Flow:** Launch app -> Tap **Get Started** -> Accept Terms & Privacy Policy -> Enter `reviewer.student@feedxpolytechnic.com` (or `reviewer.admin@feedxpolytechnic.com`) and password provided in Play Console App Access -> Tap **Sign In** -> Verify Home, College, Community, Explore, and Profile tabs.
4. **Account Deletion Verification:**
   - **In-App:** Open **Profile -> Institutional Settings -> Account & Privacy -> Account & Data Deletion** (`submit_account_deletion_request` RPC).
   - **Email-Only Web Portal:** `https://www.feedxpolytechnic.com/account-deletion` (`mailto:feedxhub@gmail.com`).
