# FEEDX — Google Play Content Rating (IARC) Declarations

**Application:** FEEDX (`com.feedxpolytechnic.app` target)  
**Publisher:** FEEDX Polytechnic Community | **Category:** Education  
**Status:** Pre-Submission Alignment — Answer truthfully based on actual enabled features at submission time

---

## 1. Core IARC Questionnaire Guidance (Truthful Declarations)
1. **Violence / Fear / Sexuality / Gambling / Substances:**
   - **No** simulated gambling, real-money gambling, or cash prizes. (Rewards are earn-only, non-transferable, zero cash conversion, digital rewards only.)
   - **No** explicit sexual content, graphic violence, or promotion of controlled substances.
2. **User-Generated Content (UGC) & Social Interaction:**
   - **Does the app allow users to interact or exchange content?** **Yes** — if community posts, comments, or polls remain enabled in the release build (`CommunityPostCard.tsx`).
   - **Private 1-to-1 Messaging:** **No** (no peer-to-peer private direct messaging exists).
   - **Safety Controls Declared:** Users can report offending posts (`PostOptionsSheet.tsx`) and submit campus safety grievances (`SupportScreen.js`). *Verify whether user-to-user blocking/muting is implemented before declaring it.*
3. **Sharing of Personal Information:**
   - **Does the app share users' physical location with other users?** **No** (no GPS collection).
   - **Does the app allow sharing of personal info?** **User-initiated only** (e.g., Digital Student ID share action). Minor peer PII is masked in community views.
4. **Advertising & In-App Purchases:**
   - **Ads:** **No** (management confirmed; verify no ad SDKs in final build).
   - **In-App Purchases / Subscriptions:** **No** (management confirmed).
5. **Independent Non-Government App:**
   - Confirm FEEDX is **not** a government application.
