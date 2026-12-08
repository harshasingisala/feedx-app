# Reward & Gamification Integrity Report

**Audit Scope:** `services/gamificationService.ts`, `services/rewardService.ts`, `supabase/production_security_hardening_v1.sql`, `supabase/fix_streak_and_wallet_permissions.sql`

---

## 1. Executive Summary

The FEEDX gamification economy (Task Tokens, XP, Daily Streaks, Gold Coins, and Reward Catalog redemptions) suffers from **Critical** integrity vulnerabilities due to conflicting SQL migrations (`fix_streak_and_wallet_permissions.sql` vs `production_security_hardening_v1.sql`), client-side direct-table fallbacks in `gamificationService.ts`, and unvalidated `p_reference_id` parameters in `award_student_activity`.

---

## 2. Detailed Findings

### REW-01: Unrestricted Table Grants & `USING (true)` RLS in `fix_streak_and_wallet_permissions.sql` — **Critical**
- **Location:** `supabase/fix_streak_and_wallet_permissions.sql:20-74, 77-237`
- **Observation:**
  - Grants `ALL` privileges to `authenticated` and `anon` on `daily_streaks`, `student_wallets`, `coin_transactions`, `reward_transactions`, `reward_catalog`, and `reward_redemptions`.
  - Sets `FOR SELECT`, `FOR INSERT`, and `FOR UPDATE` policies to `USING (true) WITH CHECK (true)`.
  - Replaces `award_student_activity` with a version that has **no `auth.uid()` check**, trusts client-supplied `p_coin_reward` and `p_xp_reward`, and grants `EXECUTE` to `anon`.
- **Impact:** Any user (including `anon`) can directly credit arbitrary `gold_coins` and `tokens` to any student wallet or invoke `award_student_activity` with unlimited amounts.

### REW-02: Infinite Token Farming via Client-Supplied `p_reference_id` — **High**
- **Location:** `supabase/production_security_hardening_v1.sql:221-355` (`award_student_activity`)
- **Observation:** Even in the hardened `production_security_hardening_v1.sql`, idempotency checks only:
  ```sql
  WHERE (user_id = p_student_id OR student_id = p_student_id)
    AND source_type = p_activity_type
    AND source_id = p_reference_id
  ```
  `p_reference_id` is supplied by the client, and there is no server-side verification that the student actually completed a quiz/lesson/roadmap task, nor any daily cap per `activity_type`.
- **Impact:** An authenticated student can repeatedly call `award_student_activity(auth.uid(), 'home_daily_quick_learn', 0, 50, 'farm_1')`, `'farm_2'`, ..., earning 50 tokens per request, converting them to Gold Coins via `convert_tokens_to_gold_coins`, and redeeming real-world prizes (`reward_catalog`).
- **Additional Flaw (`hardening_v1.sql:241, 378, 488`):** `IF v_caller_uid IS NOT NULL AND v_caller_uid != p_student_id` skips authorization if `auth.uid()` is `NULL`.

### REW-03: Client-Side Direct-Table Fallbacks & Local Storage "Healing" — **High**
- **Location:** `services/gamificationService.ts:341-362` (`fetchDailyStreak`), `565-682` (`awardActivity`), `803-833` (`convertTokensToGoldCoins`), `1059-1076` (`redeemReward`)
- **Observation:**
  - If `award_student_activity` or `convert_tokens_to_gold_coins` RPCs fail, `gamificationService.ts` falls back to direct client-side `.upsert()` on `student_wallets`, `daily_streaks`, `coin_transactions`, `reward_transactions`, and `users`.
  - `fetchDailyStreak` (lines 341-362) overwrites DB `daily_streaks` and `users.streak_count` using `AsyncStorage` (`@feedx_streak_${studentId}`) via `persistDailyStreakToDb`.
  - `redeemReward` (lines 1059-1076) handles `cat_*` fallback IDs purely in `AsyncStorage` without calling the backend.
- **Impact:** Client-side fallbacks require permissive table RLS and allow local storage tampering to corrupt server-side streak and wallet state.

### REW-04: `rewardService.ts` Mock Implementation — **Low**
- **Location:** `services/rewardService.ts:65-102`
- **Observation:** `rewardService.awardPoints()` returns a hardcoded `{ success: true, pointsAwarded: pts, currentStreak: 1 }` without persisting to Supabase.

---

## 3. Recommended Remediation
1. **Audit & Lock Production DB:** Ensure `fix_streak_and_wallet_permissions.sql` policies are completely removed; revoke all `INSERT`/`UPDATE`/`DELETE` on `student_wallets`, `daily_streaks`, `coin_transactions`, `reward_transactions`, `reward_redemptions`, and `reward_catalog` from `anon` and `authenticated`.
2. **Enforce Server-Side Activity Proof & Daily Caps:** In `award_student_activity`, validate `v_caller_uid IS NOT NULL`, enforce daily/per-entity caps (e.g., `CURRENT_DATE` uniqueness for daily missions, verified `daily_quiz_attempts` / `student_lesson_progress` rows for quizzes/lessons), and remove `p_coin_reward` / `p_xp_reward` parameters.
3. **Remove Client Fallbacks:** Eliminate direct-table upserts and `AsyncStorage`-to-DB streak "healing" in `gamificationService.ts`.
