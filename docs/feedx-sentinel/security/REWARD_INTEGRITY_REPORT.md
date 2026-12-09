# Reward & Gamification Integrity Report

**Audit Scope:** `services/gamificationService.ts`, `services/rewardService.ts`, `context/GamificationContext.tsx`, `screens/RewardsScreen.tsx`, `screens/DailyQuizScreen.tsx`, `screens/QuickLearnDetailScreen.tsx`, `components/gamification/*`, `supabase/migrations/20261209_sentinel_aegis_remediation.sql`, `supabase/tests/reward_transaction_tests.sql`, `supabase/tests/security_regression_tests.sql`

---

## 1. Executive Summary

Historical critical/high reward-integrity vulnerabilities (`REW-01` through `REW-04`) have been remediated across the Supabase migration (`20261209_sentinel_aegis_remediation.sql`) and client services (`gamificationService.ts`, `rewardService.ts`, `GamificationContext.tsx`, `QuickLearnDetailScreen.tsx`). All gamification mutations now route exclusively through `SECURITY DEFINER` RPCs (`award_student_activity`, `convert_tokens_to_gold_coins`, `redeem_reward`) with `auth.uid()` enforcement, `is_active` suspension checks, advisory/row locks, and server-authoritative reward tables.

- **Client-side JS/TS checks:** Verified via static inspection and TypeScript typechecking (`npx tsc --noEmit`).
- **Database SQL execution:** **BLOCKED** in this workspace because `psql` and `supabase` CLI are not installed and the Docker daemon (`docker info`) is not running (0 running containers / daemon unreachable). Reproducible execution commands are provided in Section 4.

---

## 2. Historical Findings vs. Current State

### REW-01: Unrestricted Table Grants & `USING (true)` RLS in `fix_streak_and_wallet_permissions.sql` — **Historical: Critical**
- **Historical Issue:** `supabase/fix_streak_and_wallet_permissions.sql` granted `ALL` privileges to `authenticated` and `anon` on `daily_streaks`, `student_wallets`, `coin_transactions`, `reward_transactions`, `reward_catalog`, and `reward_redemptions`, used `USING (true) WITH CHECK (true)` RLS policies, and exposed `award_student_activity` to `anon` without `auth.uid()` verification.
- **Actual Current Implementation:** `supabase/migrations/20261209_sentinel_aegis_remediation.sql` (lines 249–349) revokes `ALL` on `daily_streaks`, `student_wallets`, `coin_transactions`, `reward_transactions`, `daily_task_completions`, `daily_quiz_attempts`, `daily_quiz_answers`, `student_lesson_progress`, `reward_catalog`, `reward_redemptions`, and `fx_transactions` from `PUBLIC, anon, authenticated`; grants `SELECT`-only to `authenticated` (with own-row or college-scoped admin RLS via `is_active_admin_for_user(...)`); drops the permissive `Allow streak/wallet/tx *` policies; and revokes `EXECUTE` on `award_student_activity`, `convert_tokens_to_gold_coins`, and `redeem_reward` from `PUBLIC, anon`.
- **Corrective Change Applied:** Updated `supabase/tests/reward_transaction_tests.sql` and `supabase/tests/security_regression_tests.sql` to execute under `SET LOCAL ROLE authenticated` and `SET LOCAL ROLE anon` so table grants, RLS isolation, and function `REVOKE`/`GRANT` rules are directly exercised rather than bypassed as `postgres`.
- **Executed Test (JS/Contract vs SQL):**
  - JS/Contract: Verified no direct client-table writes remain in `services/gamificationService.ts` or `screens/RewardsScreen.tsx`.
  - SQL: `supabase/tests/reward_transaction_tests.sql` (Section 17d–17e) & `supabase/tests/security_regression_tests.sql` (Tests 1–3) — **Not executed** (no live Postgres/Supabase instance).
- **Current Verdict:** **BLOCKED** (remediation implemented in SQL; live DB execution pending).

---

### REW-02: Infinite Token Farming via Client-Supplied `p_reference_id` & `auth.uid() IS NULL` Bypass — **Historical: High**
- **Historical Issue:** `award_student_activity` in `production_security_hardening_v1.sql` skipped `auth.uid()` checks when `v_caller_uid IS NULL`, lacked daily caps, and allowed arbitrary `p_reference_id` farming.
- **Actual Current Implementation:** `public.award_student_activity` in `supabase/migrations/20261209_sentinel_aegis_remediation.sql` (lines 358–552):
  - Rejects `v_caller_uid IS NULL` and cross-user calls unless `public.is_active_admin_for_user(p_student_id)` is true (line 385).
  - Enforces `is_active = TRUE` on `public.users` (lines 389–393).
  - Acquires `pg_advisory_xact_lock(hashtext('award_' || p_student_id::text))` (line 396).
  - Ignores client `p_coin_reward`/`p_xp_reward` and looks up authoritative `v_tokens_reward` and `v_daily_cap` per `p_activity_type` (lines 404–430).
  - Enforces idempotency on `(user_id/student_id, source_type, source_id)` (lines 433–455), per-activity daily caps, and a global 250-token/day cap (lines 458–477).
- **Corrective Change Applied:**
  - Added `is_active = TRUE` enforcement to `public.convert_tokens_to_gold_coins` and `public.redeem_reward` in `supabase/migrations/20261209_sentinel_aegis_remediation.sql` so suspended accounts are blocked across all three reward RPCs.
  - Extended `supabase/tests/reward_transaction_tests.sql` to cover all 17 scenarios (including per-activity cap, 250-token global cap, streak continuity/reset, quiz completion, lost-response reconciliation, atomic rollback, and `reward_catalog` table fix).
- **Executed Test (JS/Contract vs SQL):**
  - JS/Contract: Verified `awardActivity` (`services/gamificationService.ts`) and `DailyQuizScreen.tsx` / `QuickLearnDetailScreen.tsx` rely on `award_student_activity` RPC.
  - SQL: `supabase/tests/reward_transaction_tests.sql` (Scenarios 1–7, 14, 16, 17) — **Not executed** (no live Postgres/Supabase instance).
- **Current Verdict:** **BLOCKED** (remediation implemented in SQL; live DB execution pending).

---

### REW-03: Client-Side Direct-Table Fallbacks, Optimistic Phantom Credits & Local Storage "Healing" — **Historical: High**
- **Historical Issue:** `services/gamificationService.ts` fell back to direct `.upsert()` on `student_wallets`, `daily_streaks`, `coin_transactions`, `reward_transactions`, and `users`; `fetchDailyStreak` overwrote DB streaks from `AsyncStorage`; and `redeemReward` handled `cat_*` IDs purely in `AsyncStorage`.
- **Actual Current Implementation:**
  - `services/gamificationService.ts`:
    - `fetchDailyStreak` (lines 240–308) and `fetchStudentWallet` (lines 170–234) are read-only against Supabase and only cache to `AsyncStorage`.
    - `awardActivity` (lines 314–461) calls `supabase.rpc('award_student_activity', ...)` exclusively and returns `success: false` on error.
    - `convertTokensToGoldCoins` (lines 525–610) calls `supabase.rpc('convert_tokens_to_gold_coins', ...)` exclusively and returns `success: false` if the RPC fails.
    - `redeemReward` (lines 798–866) rejects `cat_*` fallback IDs (`This reward is unavailable. Please refresh the catalog.`) and calls `supabase.rpc('redeem_reward', ...)`.
  - `screens/RewardsScreen.tsx`: Delegates to `convertTokensToGoldCoins` and `redeemCatalogItem` (`redeemReward`) with no direct-table writes.
  - `screens/DailyQuizScreen.tsx`: Submits attempt via `submitQuizAttempt` and triggers reward popup via `triggerReward`.
  - `components/gamification/*`: Verified no direct Supabase wallet/streak/transaction mutations exist.
- **Corrective Change Applied:**
  - **Fixed `context/GamificationContext.tsx` (`triggerReward`, lines 495–525):** Previously, if `awardActivity` returned `success: false` (or `already_earned: true` with `forcePopup: true`), `triggerReward` fell through to `const pointsAwarded = actRes.tokens_awarded || pts;` and credited `wallet`, `streak`, `transactions`, `user`, and `rewardNotificationManager` with client-side `pts`. Fixed to return `success: false` immediately when `!actRes.success` without mutating state, and to treat `already_earned: true` as `0` points awarded without re-crediting local state.
  - **Fixed `screens/QuickLearnDetailScreen.tsx` (lines 166–173):** Removed unconditional `setUser({ ...user, tokens: user.tokens + rewardAmount, xp_points: updatedXp })` and client-supplied reward amounts in `triggerActivity(activityType, 0, 0, refId)` so user balance updates come exclusively from the server-authoritative `GamificationContext` path.
  - **Cleaned up `services/gamificationService.ts`:** Removed unused `hasLocalTodayMatch` / redundant `fetchCoinTransactions` call in `awardActivity` and stale "Client Fallback" comments/logs.
- **Executed Test (JS/Contract vs SQL):**
  - JS/Contract: Static code audit across `services/gamificationService.ts`, `context/GamificationContext.tsx`, `screens/RewardsScreen.tsx`, `screens/DailyQuizScreen.tsx`, `screens/QuickLearnDetailScreen.tsx`, `components/gamification/*`, plus `npx tsc --noEmit` verification.
  - Note: `services/exploreService.ts` (`completeLesson`, lines 304–341) still attempts a direct `student_lesson_progress` upsert before falling back to `complete_student_lesson` RPC (blocked by `SELECT`-only grant in hardened DB, but should be cleaned up to call the RPC directly in a future pass).
- **Current Verdict:** **PASS** (for `gamificationService.ts`, `GamificationContext.tsx`, `RewardsScreen.tsx`, `DailyQuizScreen.tsx`, `QuickLearnDetailScreen.tsx`, `components/gamification/*`; minor `exploreService.completeLesson` cleanup noted).

---

### REW-04: `rewardService.ts` Mock Implementation — **Historical: Low**
- **Historical Issue:** `rewardService.awardPoints()` returned hardcoded `{ success: true, pointsAwarded: pts, currentStreak: 1 }` without persisting to Supabase.
- **Actual Current Implementation:** `services/rewardService.ts` (`awardPoints`, lines 66–132) delegates to `awardActivity(...)` -> `supabase.rpc('award_student_activity', ...)` and returns `success: false` if `userId` is missing or `rpcRes.success` is false.
- **Corrective Change Applied:** Updated `services/rewardService.ts` (lines 115–126) so `awarded` uses `rpcRes.tokens_awarded ?? 0` (never falling back to client `pts`), `newPts` uses `rpcRes.new_tokens ?? 0`, and `streakMaintained` is `!rpcRes.already_earned`.
- **Executed Test (JS/Contract vs SQL):**
  - JS/Contract: Static inspection + `npx tsc --noEmit`.
- **Current Verdict:** **PASS**

---

## 3. SQL Regression Suite Coverage (17 Required Scenarios)

`supabase/tests/reward_transaction_tests.sql` was updated to fix the `public.reward_items` -> `public.reward_catalog` table mismatch, sync `daily_streaks.xp_points` with `student_wallets.tokens` for conversion tests, run assertions under `SET LOCAL ROLE authenticated` and `SET LOCAL ROLE anon`, and cover all 17 scenarios:

1. Successful earning (`daily_login` ignores client `9999`, awards `10`)
2. Duplicate prevention (replayed `daily_login_test_1` returns `already_earned = TRUE`, `0` tokens)
3. Concurrent claims (`pg_advisory_xact_lock` verified in `award_student_activity` + serialized guard)
4. Invalid activity ref / unsupported `activity_type` rejection & whitespace/NULL ref normalization
5. Daily cap (per-activity cap `daily_login = 1/day` and global `250` tokens/day cap)
6. Streak continuity (consecutive day `3 -> 4`, same-day idempotent `4`, `>= 2` missed days reset to `1` preserving `longest_streak = 4`)
7. Quiz completion (`home_daily_quiz = 50`, `explore_quiz = 15`)
8. Token-to-coin conversion (`1000:1` ratio, `1200 -> 200` tokens and `0 -> 1` coin)
9. Insufficient balance (sub-1000 conversion and insufficient-coin redemption rejected)
10. Concurrent conversion (`FOR UPDATE` row locks + post-drain conversion rejected)
11. Digital redemption (`reward_catalog` lookup, `FX-VL-%` certificate generation, stock `10 -> 9`)
12. Duplicate redemption (re-redeeming same reward rejected)
13. Atomic rollback (failed redemption leaves `student_wallets.gold_coins` and `reward_redemptions` unchanged)
14. Lost-response reconciliation (retry with same `p_reference_id` returns `already_earned = TRUE`, `0` tokens)
15. Transaction history (`coin_transactions` and `reward_transactions` populated + RLS blocks cross-student read)
16. Cross-college isolation (Student A blocked from awarding Student B; Admin B blocked from awarding Student A)
17. Suspended-account restrictions & `anon` role lockdown (`is_active = FALSE` blocked on earn/convert/redeem; `anon` blocked from RPCs and `student_wallets`)

---

## 4. Reproducible SQL Execution Commands

Local Postgres (`psql`), Supabase CLI (`supabase`), and a running Docker daemon are not available in this environment. Run the following commands against a local or staging Supabase Postgres instance:

```bash
# 1. Apply the Sentinel-Aegis remediation migration
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261209_sentinel_aegis_remediation.sql

# 2. Run the 17-scenario Reward & Transaction Integrity test suite (rolled back automatically)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/reward_transaction_tests.sql

# 3. Run the Sentinel-Aegis Security Regression test suite (rolled back automatically)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/security_regression_tests.sql
```

Or via Supabase CLI with Docker running:

```bash
supabase start
supabase db reset
psql "$(supabase status --output json | jq -r '.DB_URL')" -v ON_ERROR_STOP=1 -f supabase/migrations/20261209_sentinel_aegis_remediation.sql
psql "$(supabase status --output json | jq -r '.DB_URL')" -v ON_ERROR_STOP=1 -f supabase/tests/reward_transaction_tests.sql
psql "$(supabase status --output json | jq -r '.DB_URL')" -v ON_ERROR_STOP=1 -f supabase/tests/security_regression_tests.sql
```
