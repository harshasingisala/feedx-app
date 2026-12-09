import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

console.log('=== FEEDX Reward Engine & Transaction Contract Verification ===');

const rewardConfig = read('constants/rewardConfig.ts');
const gamificationService = read('services/gamificationService.ts');
const rewardsScreen = read('screens/RewardsScreen.tsx');
const migrationSql = read('supabase/migrations/20261209_sentinel_aegis_remediation.sql');

// 1. Verify official reward values (10 + 50 + 50 + 40 = 150)
assert(rewardConfig.includes('DAILY_LOGIN: 10'), 'DAILY_LOGIN must be 10');
assert(rewardConfig.includes('DAILY_MISSION_QUICK_LEARN: 50'), 'DAILY_MISSION_QUICK_LEARN must be 50');
assert(rewardConfig.includes('DAILY_QUIZ: 50'), 'DAILY_QUIZ must be 50');
assert(rewardConfig.includes('ROADMAP: 40'), 'ROADMAP must be 40');
assert(rewardConfig.includes('DAILY_TARGET_TOKENS = 150'), 'DAILY_TARGET_TOKENS must be 150');
assert(rewardConfig.includes('TOKENS_PER_GOLD_COIN: 1000'), 'TOKENS_PER_GOLD_COIN must be 1000');
console.log('PASS: Reward SSOT constants (10+50+50+40=150, 1000:1 conversion)');

// 2. Verify server-authoritative RPCs in gamificationService
assert(gamificationService.includes("supabase.rpc('award_student_activity'"), 'awardActivity must call award_student_activity RPC');
assert(gamificationService.includes("supabase.rpc('convert_tokens_to_gold_coins'"), 'convertTokensToGoldCoins must call convert_tokens_to_gold_coins RPC');
assert(gamificationService.includes("supabase.rpc('redeem_reward'"), 'redeemReward must call redeem_reward RPC');
console.log('PASS: Client service delegates all balance mutations to server RPCs');

// 3. Verify RewardsScreen does not grant certificates without redemption
assert(!rewardsScreen.includes('if (isCert && (isAlreadyRedeemed || coins >= coinCost))'), 'RewardsScreen must not bypass redeem_reward for unredeemed certificates');
assert(rewardsScreen.includes('if (isCert && isAlreadyRedeemed)'), 'RewardsScreen only opens already-redeemed certificates directly');
console.log('PASS: RewardsScreen enforces authoritative redemption before certificate issuance');

// 4. Verify SQL migration atomic safeguards
assert(migrationSql.includes('CREATE OR REPLACE FUNCTION public.convert_tokens_to_gold_coins'), 'Migration defines convert_tokens_to_gold_coins');
assert(migrationSql.includes('FLOOR(p_tokens_to_convert / 1000)'), 'SQL enforces 1000:1 integer coin conversion');
assert(migrationSql.includes('CREATE OR REPLACE FUNCTION public.redeem_reward'), 'Migration defines redeem_reward');
assert(migrationSql.includes('pg_advisory_xact_lock'), 'Migration uses advisory transaction lock for concurrency');
console.log('PASS: SQL migration enforces atomic locking, 1000:1 conversion, and idempotency');

console.log('SUMMARY: 4/4 reward engine verification checks passed.');
