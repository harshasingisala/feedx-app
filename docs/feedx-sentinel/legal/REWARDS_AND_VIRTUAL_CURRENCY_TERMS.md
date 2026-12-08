# FEEDX Rewards, Streaks & Virtual Currency Terms

**Application:** FEEDX (`com.bhanu121245.feedx`, v1.2.8)  
**Scope:** Task Tokens, XP, Daily Streaks, Gold Coins, and Reward Catalog Redemptions (`gamificationService.ts`, `rewardService.ts`)  
**Status:** Draft — Pending `[MANAGEMENT CONFIRMATION REQUIRED]` and Security Hardening

---

## 1. Nature of Virtual Items
FEEDX offers educational engagement features including **Task Tokens**, **Experience Points (XP)**, **Daily Streaks**, **Gold Coins**, and a **Reward Catalog** (`reward_catalog`, `reward_redemptions`).

- **No Monetary Value:** `[MANAGEMENT CONFIRMATION REQUIRED — CONFIRM ZERO CASH VALUE]` Task Tokens, XP, and Gold Coins are promotional virtual engagement units only. They have **no cash value**, are not legal tender, e-money, or stored-value instruments, and cannot be redeemed for cash.
- **Non-Transferable:** `[MANAGEMENT CONFIRMATION REQUIRED — CONFIRM NON-TRANSFERABILITY]` Virtual items are strictly tied to a single student account and cannot be transferred, sold, gifted, or exchanged with other users.
- **Expiry & Modification:** `[MANAGEMENT CONFIRMATION REQUIRED — EXPIRY PERIOD & CATALOG RULES]` FEEDX reserves the right to expire unused balances after `[NOT VERIFIED — INACTIVITY PERIOD]`, upon account deletion, or upon graduation, and to modify conversion rates (`convert_tokens_to_gold_coins`) or reward catalog items at any time.

---

## 2. Fair Play & Anti-Abuse Enforcement
As identified in `REWARD_INTEGRITY_REPORT.md`, FEEDX prohibits any attempt to manipulate or farm virtual items:
- Automated scripts, client-side storage tampering (`@feedx_streak_*` in `AsyncStorage`), or repeated/fabricated `p_reference_id` submissions to `award_student_activity` are strictly prohibited.
- **Right to Audit & Revoke:** FEEDX may audit redemption requests (`reward_redemptions`), freeze suspicious wallets, claw back fraudulently earned Tokens/Gold Coins, cancel unfulfilled redemptions, and suspend offending accounts (`is_active: false`).

---

## 3. Reward Catalog Redemptions
- Physical or digital rewards in `reward_catalog` are subject to availability, institutional eligibility, and verification of legitimate activity completion.
- `[MANAGEMENT CONFIRMATION REQUIRED — FULFILLMENT & TAX/ELIGIBILITY TERMS]` Clarify who fulfills physical/digital rewards (FEEDX operator vs. Participating Institution) and any geographic or enrollment restrictions. `[LEGAL REVIEW REQUIRED]`
