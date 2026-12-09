# FEEDX Government & Institutional Affiliation Disclaimer

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Scope:** Platform Branding (`app/terms-conditions.tsx:111`), Leadership Profiles (`app/about-feedx.tsx:205-263`), and Google Play Impersonation Policy Compliance  
**Status:** Draft v2.0 — **HIGH RISK GOOGLE PLAY BLOCKER** until UI/branding remediation is verified in the final build

---

## 1. Confirmed Management Determination (Independent Non-Government Status)
Management has confirmed that FEEDX is an **independent, non-government application** (with participating-college authorization where applicable). FEEDX is **not** an official government application and shall **not** state or imply official government endorsement without documented written authorization on file.

---

## 2. Codebase Observation & Mandatory Remediation
Static inspection previously identified official/government references in the app:
- `app/terms-conditions.tsx:111` displays the label **`"OFFICIAL INSTITUTIONAL PORTAL"`**.
- `app/about-feedx.tsx:205-263` displays photographs, names, titles, and quotes of Government of Telangana officials (*Dr. Yogitha Rana, IAS* and *Smt. A. Sri Devasena, IAS*) alongside *"Government of Telangana"* references.

Under **Google Play's Impersonation and Misleading Claims Policies**, an app must not state or imply official government or institutional endorsement without documented authorization.

---

## 3. Mandatory Disclaimer & Required Build Remediation
1. **Mandatory Public & In-App Disclaimer:**
   *"FEEDX is an independent educational platform operated by FEEDX Polytechnic Community (FEEDX POLYTECHNIC). It is NOT an official government application and is NOT affiliated with, endorsed by, or operated by the Government of Telangana, SBTET, or the Commissionerate of Technical Education. Government and examination-board information, where provided, is supplementary and should be verified through the relevant official source."*
2. **Required Code/UI Remediation Before Submission:**
   - Remove unsupported `"OFFICIAL INSTITUTIONAL PORTAL"` wording (`terms-conditions.tsx:111`).
   - Remove IAS officer photos, names, and government seals/branding (`about-feedx.tsx:205-263`) unless written government authorization is verified and uploaded to Google Play Console.
   - Verify all outbound SBTET/government links include clear supplementary-source attribution.
