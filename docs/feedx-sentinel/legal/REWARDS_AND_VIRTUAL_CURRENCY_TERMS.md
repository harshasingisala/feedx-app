# FEEDX Rewards, Streaks & Virtual Currency Terms

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Public Rewards Policy URL:** `https://www.feedxpolytechnic.com/rewards-policy` *(deployment verification pending)*  
**Scope:** Task Tokens, XP, Daily Streaks, Gold Coins, and Digital Reward Catalog Redemptions (`gamificationService.ts`, `rewardService.ts`)  
**Status:** Draft v2.0 — Core Model Confirmed by Management; Catalog/Expiry Details & Security Hardening Pending

---

## 1. Confirmed Nature of Virtual Items
FEEDX offers educational engagement features including **Task Tokens**, **Experience Points (XP)**, **Daily Streaks**, **Gold Coins**, and a **Reward Catalog** (`reward_catalog`, `reward_redemptions`). Per confirmed management decisions:

- **Earn-Only (No Purchases):** Virtual items can **only** be earned through eligible educational activities. FEEDX has **no** in-app purchases, subscriptions, or real-money top-ups.
- **No Monetary Value / No Cash Conversion:** Task Tokens, XP, and Gold Coins have **zero cash value**, are not legal tender, e-money, or stored-value instruments, and **cash conversion or withdrawal is strictly prohibited**.
- **Non-Transferable:** Virtual items are strictly tied to a single student account and **cannot be transferred, sold, traded, or gifted** between users or externally.
- **Digital Rewards Only:** Supported redemptions are limited exclusively to **digital rewards** within FEEDX. Internal token-to-coin conversion (`convert_tokens_to_gold_coins`) is distinct from cash conversion and must follow verified platform rules.
- **Catalog, Expiry & Reversal Rules:** `[MANAGEMENT CONFIRMATION PENDING — SPECIFIC DIGITAL REWARD CATALOG, EXPIRY PERIOD & REVERSAL RULES]` Unused balances are forfeited upon account deletion. FEEDX reserves the right to modify catalog items or conversion rules at any time.

---

## 2. Fair Play & Anti-Abuse Enforcement
As identified in `REWARD_INTEGRITY_REPORT.md`, FEEDX prohibits any attempt to manipulate or farm virtual items:
- Automated scripts, client-side storage tampering (`@feedx_streak_*` in `AsyncStorage`), or repeated/fabricated `p_reference_id` submissions to `award_student_activity` are strictly prohibited.
- Server-side eligibility verification and transaction integrity enforcement are mandatory prior to release.
- **Right to Audit & Revoke:** FEEDX may audit redemption requests (`reward_redemptions`), freeze suspicious wallets, claw back fraudulently earned Tokens/Gold Coins, cancel unfulfilled redemptions, and suspend offending accounts (`is_active: false`).

---

## 3. Contact
For questions regarding digital rewards, contact `feedxhub@gmail.com` or `+91 7075844073`.
