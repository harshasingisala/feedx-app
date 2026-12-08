# FEEDX Community Standards & Acceptable Use Policy

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Scope:** Community Feed (`CommunityPostCard.tsx`), Polls, Comments, Support Desk (`SupportScreen.js`), and Campus Events  
**Status:** Draft — Pending Management & Legal Review

---

## 1. Purpose
FEEDX provides a digital campus space for polytechnic students, faculty, and administrators to share academic updates, career resources, polls, and campus discussions. These Community Standards protect student safety, academic integrity, and lawful expression.

---

## 2. Prohibited Content & Conduct
1. **Harassment, Ragging & Bullying:** Any form of ragging (prohibited under UGC Regulations & state anti-ragging laws), cyberbullying, intimidation, stalking, or targeted harassment is strictly forbidden.
2. **Child Sexual Abuse & Exploitation (CSAE) / Non-Consensual Intimate Content:** Zero tolerance for CSAM, CSAE, grooming, sexual harassment, or non-consensual sharing of private images. Immediate account termination and mandatory reporting to law enforcement / NCPCR / Cybercrime Portal (`1930` / `cybercrime.gov.in`) apply.
3. **Hate Speech & Incitement to Violence:** Content promoting hatred, discrimination, or violence based on caste, religion, gender, region, disability, or sexual orientation.
4. **Impersonation & Identity Fraud:**
   - Impersonating another student, faculty member, Institutional Admin, or Government of Telangana / SBTET official.
   - Sharing, forging, or replaying another student's Digital Student ID or Event Entry QR code (`verify-qr.tsx`, `ticket.tsx`).
5. **Academic Dishonesty & Malware:** Sharing leaked exam papers, facilitating cheating, or posting phishing links, malware, or unauthorized scripts.
6. **Spam, Manipulation & System Abuse:** Automated posting, fake poll manipulation, or exploiting APIs/gamification endpoints (`award_student_activity`).

---

## 3. Reporting Mechanisms
- **Community Posts:** Users can report posts via `PostOptionsSheet.tsx:80-118` (`reportCommunityItem`).
- **Safety Grievances:** For Anti-Ragging, Harassment, or Girls-Related Safety incidents, users should submit a report through the **Campus Support Desk** (`screens/SupportScreen.js`).
- **Missing Block/Mute Feature Note:** *(Technical Gap Note: No user-to-user block or mute button is currently implemented in `PostOptionsSheet.tsx`; engineering remediation is tracked for Google Play UGC Policy compliance.)*

---

## 4. Moderation, Enforcement & Appeals
1. **Moderation Actions:** Content removal, warning, temporary suspension (`is_active: false`), permanent account termination, or institutional disciplinary referral.
2. **Response SLAs:** `[MANAGEMENT CONFIRMATION REQUIRED — MODERATION SLA]` (Target: ≤ 24 hours for standard UGC reports; ≤ 2 hours for urgent safety/CSAE/anti-ragging reports per [Moderation SOP](../governance/MODERATION_SOP.md)).
3. **Appeals:** Users who believe their content or account was mistakenly actioned may submit an appeal to `[MANAGEMENT CONFIRMATION REQUIRED — MODERATION APPEALS EMAIL]` within `[MANAGEMENT CONFIRMATION REQUIRED — APPEAL WINDOW, e.g., 14 days]`, referencing their FEEDX ID and post/ticket details.
