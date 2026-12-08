# FEEDX Content Moderation Standard Operating Procedure (SOP)

**Scope:** Community Feed Posts, Comments, Polls (`CommunityPostCard.tsx`, `PostOptionsSheet.tsx`), Profile Avatars, and Campus Feedback  
**Policy Reference:** [Community Standards](../legal/COMMUNITY_STANDARDS.md)  
**Owner:** `[MANAGEMENT CONFIRMATION REQUIRED — TRUST & SAFETY / MODERATION LEAD]`

---

## 1. Intake & Queue Prioritization
Reports enter via `PostOptionsSheet.tsx:80-118` (`reportCommunityItem`) or `SupportScreen.js`:

| Priority | Trigger Category | Target Triage SLA | Escalation Path |
| :--- | :--- | :--- | :--- |
| **P1 — Immediate** | CSAM / CSAE, imminent self-harm/violence threat, active ragging/assault | **≤ 2 hours** `[MANAGEMENT CONFIRMATION REQUIRED]` | Immediate content hide + Child Safeguarding SOP / Anti-Ragging Committee + Law Enforcement |
| **P2 — Urgent** | Harassment, doxxing, impersonation of officials/students, leaked exam papers | **≤ 12 hours** `[MANAGEMENT CONFIRMATION REQUIRED]` | Superadmin / Institutional Admin review + takedown |
| **P3 — Standard** | Spam, off-topic content, abusive language, copyright/academic misinformation | **≤ 24 hours** `[MANAGEMENT CONFIRMATION REQUIRED]` | Standard moderation queue |

---

## 2. Review & Enforcement Workflow
1. **Verify Context:** Review reported post/comment, attached media, and reporter reason without exposing the reporter's identity to the reported user.
2. **Determine Action:**
   - **No Violation:** Dismiss report and log rationale.
   - **Minor Violation:** Remove/hide content and issue formal warning.
   - **Severe or Repeat Violation:** Remove content, suspend account (`is_active: false` in `users`), and notify Participating Institution if campus-disciplinary (e.g., ragging).
3. **Preserve Evidence:** For P1/P2 legal/safety violations, retain immutable snapshot of content, timestamps, and `user_id` in restricted audit storage before deletion.

---

## 3. User Appeals
- Actioned users may appeal within `[MANAGEMENT CONFIRMATION REQUIRED — e.g., 14 days]` to `[MANAGEMENT CONFIRMATION REQUIRED — APPEALS EMAIL]`.
- An independent reviewer (not the original moderator) reviews the appeal and responds within `[MANAGEMENT CONFIRMATION REQUIRED — e.g., 7 business days]`.

---

## 4. Known Technical Gap
- `PostOptionsSheet.tsx` currently lacks a user-to-user **Block/Mute** control required by Google Play UGC Policy. Moderators must prioritize repeat-harassment reports until Block/Mute is deployed.
