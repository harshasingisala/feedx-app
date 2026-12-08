# FEEDX Government & Institutional Affiliation Disclaimer

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Scope:** Platform Branding (`app/terms-conditions.tsx:111`), Leadership Profiles (`app/about-feedx.tsx:205-263`), and Google Play Impersonation Policy Compliance  
**Status:** Draft — **HIGH RISK GOOGLE PLAY BLOCKER** until `[MANAGEMENT CONFIRMATION REQUIRED — MDR-08]` is resolved

---

## 1. Current Codebase Observation (Compliance Risk)
Static inspection identified the following official/government references in the app:
- `app/terms-conditions.tsx:111` displays the label **`"OFFICIAL INSTITUTIONAL PORTAL"`**.
- `app/about-feedx.tsx:205-263` displays photographs, names, titles, and quotes of Government of Telangana officials (*Dr. Yogitha Rana, IAS* and *Smt. A. Sri Devasena, IAS*) alongside *"Government of Telangana"* references.

Under **Google Play's Impersonation and Misleading Claims Policies**, an app must not state or imply official government or institutional endorsement without documented authorization.

---

## 2. Required Determination & Affiliation Statement
`[MANAGEMENT CONFIRMATION REQUIRED — SELECT OPTION A OR OPTION B BEFORE RELEASE]`

### Option A: Authorized Official / Institutional Platform
If FEEDX has formal written authorization from the **Government of Telangana / Commissionerate of Technical Education / SBTET** or participating polytechnic institutions:
- Upload the signed authorization letter(s) to Google Play Console prior to app review.
- State clearly: *"FEEDX is operated by `[LEGAL ENTITY]` in authorized collaboration with `[INSTITUTION / DEPARTMENT NAME]`."*

### Option B: Independent / Community-Built Student Platform (No Formal Government Endorsement)
If written government authorization is **not** on file:
1. **Mandatory Disclaimer:** *"FEEDX is an independent student utility platform built by `[MANAGEMENT CONFIRMATION REQUIRED — LEGAL ENTITY]`. It is NOT an official app of, and is NOT affiliated with, endorsed by, or operated by the Government of Telangana, SBTET, or the Commissionerate of Technical Education."*
2. **Required Code/UI Remediation:** Remove `"OFFICIAL INSTITUTIONAL PORTAL"` (`terms-conditions.tsx:111`) and remove IAS officer photos/government seals (`about-feedx.tsx:205-263`) prior to Google Play submission.
