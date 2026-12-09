import { supabase } from '@/lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface StudentWallet {
  student_id: string;
  tokens: number; // Spendable Gold Coins/Points
  gold_coins: number; // Spendable Gold Coins/Points (synced)
  total_earned: number;
  total_redeemed: number;
  updated_at: string;
}

export interface DailyStreak {
  student_id: string;
  current_streak: number;
  longest_streak: number;
  last_active_date: string;
  streak_freeze_count: number;
  xp_points: number;
  activity_history: Record<string, boolean>;
  total_active_days?: number;
  updated_at?: string;
}

export interface CoinTransaction {
  id: string;
  student_id: string;
  amount: number;
  activity_type: string;
  reference_id?: string;
  description: string;
  created_at: string;
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  coin_cost: number; // Priced in Gold Coins
  category: string;
  image_url?: string;
  stock: number;
  is_active: boolean;
}

export interface RewardRedemption {
  id: string;
  student_id: string;
  reward_id: string;
  coin_cost: number;
  status: 'pending' | 'fulfilled' | 'rejected';
  redeemed_at: string;
}

export interface LeaderboardUser {
  student_id: string;
  full_name: string;
  avatar_url?: string;
  branch?: string;
  gold_coins: number;
  current_streak: number;
  xp_points: number;
  rank: number;
}

// Timezone-safe calendar date helpers (SSOT)
export function getCalendarDateString(d: Date = new Date()): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function normalizeCalendarDate(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (trimmed.includes('T')) {
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return getCalendarDateString(parsed);
    }
  }
  const prefix = trimmed.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : '';
}

export function getCalendarDaysDiff(fromDateStr: string, toDateStr: string): number {
  if (!fromDateStr || !toDateStr) return 9999;
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 9999;
  const utcD1 = Date.UTC(y1, m1 - 1, d1);
  const utcD2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utcD2 - utcD1) / (1000 * 60 * 60 * 24));
}

export function computeStreakUpdate(
  lastActiveDate: string | null | undefined,
  currentStreak: number = 0,
  longestStreak: number = 0,
  todayStr: string = getCalendarDateString()
): {
  newCurrentStreak: number;
  newLongestStreak: number;
  isSameDay: boolean;
  wasReset: boolean;
} {
  const curr = Math.max(0, currentStreak || 0);
  const longest = Math.max(0, longestStreak || 0);

  if (!lastActiveDate) {
    // Rule 1: First-day activity
    const newStreak = 1;
    return {
      newCurrentStreak: newStreak,
      newLongestStreak: Math.max(longest, newStreak),
      isSameDay: false,
      wasReset: false,
    };
  }

  const diffDays = getCalendarDaysDiff(lastActiveDate, todayStr);

  if (diffDays <= 0) {
    // Rule 3: Multiple activities on the same day -> streak does not increment (idempotent)
    const newStreak = Math.max(1, curr);
    return {
      newCurrentStreak: newStreak,
      newLongestStreak: Math.max(longest, newStreak),
      isSameDay: true,
      wasReset: false,
    };
  }

  if (diffDays === 1) {
    // Rule 2: Consecutive-day activity -> increment current streak by 1
    const newStreak = curr + 1;
    return {
      newCurrentStreak: newStreak,
      newLongestStreak: Math.max(longest, newStreak),
      isSameDay: false,
      wasReset: false,
    };
  }

  if (diffDays === 2) {
    // Rule 4: One missed day -> grace period preserves and increments streak
    const newStreak = curr + 1;
    return {
      newCurrentStreak: newStreak,
      newLongestStreak: Math.max(longest, newStreak),
      isSameDay: false,
      wasReset: false,
    };
  }

  // diffDays >= 3: Two or more consecutive calendar days missed -> resets to 1
  // Rule 4b & Rule 5: restarts at 1, longest streak preserved
  const newStreak = 1;
  return {
    newCurrentStreak: newStreak,
    newLongestStreak: Math.max(longest, newStreak),
    isSameDay: false,
    wasReset: true,
  };
}

// 1. Fetch Student Wallet (Authoritative tokens & gold coins from student_wallets)
export async function fetchStudentWallet(studentId: string): Promise<StudentWallet> {
  const cacheKey = `@feedx_wallet_${studentId}`;
  let localWallet: StudentWallet = {
    student_id: studentId,
    tokens: 0,
    gold_coins: 0,
    total_earned: 0,
    total_redeemed: 0,
    updated_at: new Date().toISOString(),
  };

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      localWallet = JSON.parse(cached);
    }

    const { data, error } = await supabase
      .from('student_wallets')
      .select('*')
      .eq('student_id', studentId)
      .maybeSingle();

    if (!error && data) {
      const merged: StudentWallet = {
        student_id: studentId,
        tokens: data.tokens !== undefined && data.tokens !== null ? Number(data.tokens) : (localWallet.tokens || 0),
        gold_coins: data.gold_coins !== undefined && data.gold_coins !== null ? Number(data.gold_coins) : (localWallet.gold_coins || 0),
        total_earned: data.total_earned !== undefined && data.total_earned !== null ? Number(data.total_earned) : (localWallet.total_earned || 0),
        total_redeemed: data.total_redeemed !== undefined && data.total_redeemed !== null ? Number(data.total_redeemed) : (localWallet.total_redeemed || 0),
        updated_at: data.updated_at || new Date().toISOString(),
      };
      await AsyncStorage.setItem(cacheKey, JSON.stringify(merged));
      return merged;
    }

    if (!error && !data) {
      // Row doesn't exist yet in student_wallets. Check users table to bootstrap
      const { data: uData } = await supabase
        .from('users')
        .select('tokens, gold_coins, coins, xp_points')
        .eq('id', studentId)
        .maybeSingle();

      const bootstrapTokens = uData?.tokens ?? localWallet.tokens ?? 0;
      const bootstrapCoins = uData?.gold_coins ?? uData?.coins ?? localWallet.gold_coins ?? 0;

      const initWallet: StudentWallet = {
        student_id: studentId,
        tokens: bootstrapTokens,
        gold_coins: bootstrapCoins,
        total_earned: bootstrapTokens,
        total_redeemed: 0,
        updated_at: new Date().toISOString(),
      };

      await AsyncStorage.setItem(cacheKey, JSON.stringify(initWallet));
      return initWallet;
    }
  } catch (err) {
    console.warn('[GamificationService] Wallet fetch fallback:', err);
  }

  return localWallet;
}

// Direct client-side streak/wallet table writes removed (VULN-012):
// all gamification mutations execute exclusively via hardened server-side RPCs.

// 2. Fetch Daily Streak State (Evaluates active status against calendar dates)
export async function fetchDailyStreak(studentId: string): Promise<DailyStreak> {
  const cacheKey = `@feedx_streak_${studentId}`;
  const todayStr = getCalendarDateString();
  let localStreak: DailyStreak = {
    student_id: studentId,
    current_streak: 0,
    longest_streak: 0,
    total_active_days: 0,
    last_active_date: '',
    streak_freeze_count: 1,
    xp_points: 0,
    activity_history: {},
  };

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      localStreak = JSON.parse(cached);
      if (localStreak.last_active_date) {
        const normalizedLocalLast = normalizeCalendarDate(localStreak.last_active_date);
        localStreak.last_active_date = normalizedLocalLast;
        const localDiff = getCalendarDaysDiff(normalizedLocalLast, todayStr);
        if (localDiff >= 3) {
          localStreak.current_streak = 0;
        }
      }
    }

    const { data, error } = await supabase
      .from('daily_streaks')
      .select('*')
      .eq('student_id', studentId)
      .maybeSingle();

    if (!error && data) {
      let activeCurrentStreak = Number(data.current_streak || 0);
      const longestStreak = Math.max(Number(data.longest_streak || 0), activeCurrentStreak);
      const lastActive = normalizeCalendarDate(data.last_active_date);

      if (lastActive) {
        const diffDays = getCalendarDaysDiff(lastActive, todayStr);
        // Rule 4: Two consecutive missed days (diffDays >= 3) break the streak until next activity restarts it at 1
        if (diffDays >= 3) {
          activeCurrentStreak = 0;
        }
      }

      const historyObj = (data.activity_history && typeof data.activity_history === 'object') ? data.activity_history : {};
      const historyDaysCount = Object.keys(historyObj).length;
      const computedTotalDays = Math.max(Number(data.total_active_days || 0), historyDaysCount, activeCurrentStreak);

      const merged: DailyStreak = {
        ...data,
        last_active_date: lastActive,
        current_streak: activeCurrentStreak,
        longest_streak: longestStreak,
        total_active_days: computedTotalDays,
        xp_points: Number(data.xp_points || 0),
        activity_history: historyObj,
      };
      await AsyncStorage.setItem(cacheKey, JSON.stringify(merged));
      return merged;
    }
  } catch (err) {
    console.warn('[GamificationService] Streak fetch fallback:', err);
  }

  return localStreak;
}

// Track RPC status to avoid redundant slow network roundtrips if SQL function has schema mismatch
// Canonical gamification mutations use hardened Supabase RPCs exclusively.

// 3. Award Activity (Awards FEEDX Task Tokens via Authoritative Atomic RPC)
export async function awardActivity(
  studentId: string,
  activityType: string,
  tokenReward: number = 0,
  xpReward: number = 0,
  referenceId: string | null = null
): Promise<{
  success: boolean;
  current_streak?: number;
  longest_streak?: number;
  total_active_days?: number;
  tokens_awarded?: number;
  coins_awarded?: number;
  xp_awarded?: number;
  new_tokens?: number;
  new_coins?: number;
  already_earned?: boolean;
}> {
  const todayStr = getCalendarDateString();
  const refId = referenceId || `${activityType}_${todayStr}`;

  // 1. Display-only preview aligned with server SSOT (server ignores client amounts)
  let tokensGained = 0;
  if (['home_daily_quick_learn', 'daily_mission_quick_learn', 'daily_quick_learn'].includes(activityType)) {
    tokensGained = 50;
  } else if (['home_daily_quiz', 'daily_mission_quiz', 'daily_quiz', 'daily_task_quiz'].includes(activityType)) {
    tokensGained = 50;
  } else if (['explore_quick_learn', 'quick_learn', 'resource_read', 'lesson_completed'].includes(activityType)) {
    tokensGained = 10;
  } else if (['explore_quiz', 'quick_quiz', 'quiz_completed'].includes(activityType)) {
    tokensGained = 15;
  } else if (['daily_login', 'streak_checkin', 'daily_checkin', 'home_daily_streak'].includes(activityType)) {
    tokensGained = 10;
  } else if (['roadmap_task', 'roadmap_completed', 'phase_completed', 'home_daily_roadmap'].includes(activityType)) {
    tokensGained = 40;
  } else if (['daily_task', 'daily_mission'].includes(activityType)) {
    tokensGained = 50;
  } else if (activityType === 'poll_voted') {
    tokensGained = 5;
  } else {
    console.warn('[GamificationService] Unsupported activityType:', activityType);
    return { success: false, tokens_awarded: 0, coins_awarded: 0, xp_awarded: 0 };
  }

  // Compute baseline streak state before invoking authoritative RPC
  const baselineStreakState = await fetchDailyStreak(studentId);
  const expectedStreakCalc = computeStreakUpdate(
    normalizeCalendarDate(baselineStreakState.last_active_date),
    baselineStreakState.current_streak,
    baselineStreakState.longest_streak,
    todayStr
  );

  // 2. Execute atomic Supabase RPC award_student_activity (SSOT, VULN-012)
  try {
    const { data, error } = await supabase.rpc('award_student_activity', {
      p_student_id: studentId,
      p_activity_type: activityType,
      p_coin_reward: 0,
      p_xp_reward: tokensGained,
      p_reference_id: refId,
    });

    if (error || !data) {
      return {
        success: false,
        already_earned: false,
        tokens_awarded: 0,
        coins_awarded: 0,
        current_streak: baselineStreakState.current_streak || 0,
        longest_streak: baselineStreakState.longest_streak || 0,
        total_active_days: baselineStreakState.total_active_days || 0,
      };
    }

    const res = data as any;
    const rpcMarkedDone = Boolean(res.already_completed || res.already_earned);
    if (rpcMarkedDone) {
      return {
        success: true,
        already_earned: true,
        tokens_awarded: 0,
        coins_awarded: 0,
        current_streak: Number(res.current_streak ?? baselineStreakState.current_streak ?? 0),
        longest_streak: Number(res.longest_streak ?? baselineStreakState.longest_streak ?? 0),
        total_active_days: Number(res.total_active_days ?? baselineStreakState.total_active_days ?? 0),
      };
    }

    const resolvedStreak = Number(res.current_streak || expectedStreakCalc.newCurrentStreak || 1);
    const resolvedLongest = Math.max(Number(res.longest_streak || 0), resolvedStreak);
    const resolvedTotalActive = Math.max(
      Number(res.total_active_days || 0),
      Number(baselineStreakState.total_active_days || 0) + (expectedStreakCalc.isSameDay ? 0 : 1),
      resolvedStreak
    );

    const updatedRpcStreak: DailyStreak = {
      ...baselineStreakState,
      xp_points: (baselineStreakState.xp_points || 0) + (res.xp_awarded ?? res.tokens_awarded ?? tokensGained),
      current_streak: resolvedStreak,
      longest_streak: resolvedLongest,
      last_active_date: todayStr,
      total_active_days: resolvedTotalActive,
      activity_history: { ...(baselineStreakState.activity_history || {}), [todayStr]: true },
      updated_at: new Date().toISOString(),
    };

    const [, currentWallet] = await Promise.all([
      AsyncStorage.setItem(`@feedx_streak_${studentId}`, JSON.stringify(updatedRpcStreak)),
      fetchStudentWallet(studentId),
    ]);

    const finalTokens = res.new_tokens !== undefined
      ? Number(res.new_tokens)
      : (res.new_xp !== undefined ? Number(res.new_xp) : ((currentWallet.tokens || 0) + tokensGained));
    const updatedWallet: StudentWallet = {
      ...currentWallet,
      tokens: finalTokens,
      total_earned: (currentWallet.total_earned || 0) + (res.tokens_awarded ?? tokensGained),
      updated_at: new Date().toISOString(),
    };
    await AsyncStorage.setItem(`@feedx_wallet_${studentId}`, JSON.stringify(updatedWallet));

    return {
      success: true,
      already_earned: false,
      tokens_awarded: res.tokens_awarded ?? tokensGained,
      coins_awarded: res.coins_awarded ?? 0,
      xp_awarded: res.xp_awarded ?? tokensGained,
      current_streak: resolvedStreak,
      longest_streak: resolvedLongest,
      total_active_days: resolvedTotalActive,
      new_tokens: finalTokens,
      new_coins: updatedWallet.gold_coins || 0,
    };
  } catch {
    return {
      success: false,
      already_earned: false,
      tokens_awarded: 0,
      coins_awarded: 0,
      current_streak: baselineStreakState.current_streak || 0,
      longest_streak: baselineStreakState.longest_streak || 0,
      total_active_days: baselineStreakState.total_active_days || 0,
    };
  }
}

// 3b. Complete Daily Login Task (Awards +10 Tokens via awardActivity)
export async function completeDailyLoginTask(
  studentId: string
): Promise<{
  success: boolean;
  task_completed?: boolean;
  already_completed?: boolean;
  tokens_awarded?: number;
  coins_awarded?: number;
  new_balance?: number;
  current_streak?: number;
}> {
  const todayStr = getCalendarDateString();

  const [currentWallet, currentTxs] = await Promise.all([
    fetchStudentWallet(studentId),
    fetchCoinTransactions(studentId),
  ]);

  const alreadyDone = currentTxs.some(
    (t) => t.activity_type === 'daily_login' && (t.reference_id === todayStr || t.created_at?.startsWith(todayStr))
  );

  if (alreadyDone) {
    const streakState = await fetchDailyStreak(studentId);
    return {
      success: true,
      task_completed: true,
      already_completed: true,
      tokens_awarded: 0,
      coins_awarded: 0,
      new_balance: currentWallet.tokens || 0,
      current_streak: streakState.current_streak || 0,
    };
  }

  // Award 10 Tokens and 0 Gold Coins
  const res = await awardActivity(studentId, 'daily_login', 0, 10, `daily_login_${todayStr}`);

  if (!res.success) {
    return {
      success: false,
      task_completed: false,
      already_completed: false,
      tokens_awarded: 0,
      coins_awarded: 0,
      new_balance: currentWallet.tokens || 0,
      current_streak: res.current_streak ?? 0,
    };
  }

  return {
    success: true,
    task_completed: true,
    already_completed: Boolean(res.already_earned),
    tokens_awarded: res.tokens_awarded ?? (res.already_earned ? 0 : 10),
    coins_awarded: 0,
    new_balance: res.new_tokens ?? ((currentWallet.tokens || 0) + (res.tokens_awarded ?? 10)),
    current_streak: res.current_streak ?? 1,
  };
}

export async function convertTokensToGoldCoins(
  studentId: string,
  tokensToConvert?: number
): Promise<{ success: boolean; message: string; new_tokens?: number; new_gold_coins?: number }> {
  try {
    // Check available balance in wallet (SSOT)
    const localWallet = await fetchStudentWallet(studentId);
    const availableTokens = localWallet.tokens || 0;
    const targetTokens = tokensToConvert && tokensToConvert > 0 ? tokensToConvert : availableTokens;

    if (targetTokens < 1000) {
      return {
        success: false,
        message: `You need at least 1,000 tokens to redeem for a Gold Coin.\n\nYour Current Balance: ${availableTokens.toLocaleString()} tokens.`
      };
    }

    if (targetTokens > availableTokens) {
      return {
        success: false,
        message: `Cannot convert ${targetTokens.toLocaleString()} tokens: you only have ${availableTokens.toLocaleString()} tokens available.`
      };
    }

    // Try atomic RPC function first
    let rpcSucceeded = false;
    let convertedTokens = 0;
    let awardedCoins = 0;
    let resultingTokens = 0;
    let resultingCoins = 0;

    try {
      const { data, error } = await supabase.rpc('convert_tokens_to_gold_coins', {
        p_student_id: studentId,
        p_tokens_to_convert: targetTokens
      });

      if (!error && data) {
        const res = data as {
          success: boolean;
          tokens_converted: number;
          coins_awarded: number;
          new_tokens: number;
          new_coins: number;
        };
        convertedTokens = res.tokens_converted;
        awardedCoins = res.coins_awarded;
        resultingTokens = res.new_tokens;
        resultingCoins = res.new_coins;
        rpcSucceeded = true;
      }
    } catch (rpcErr) {
      console.warn('[convertTokensToGoldCoins] RPC failed:', rpcErr);
    }

    if (!rpcSucceeded) {
      return { success: false, message: 'Token conversion service unavailable. Please try again.' };
    }

    // Update local cache
    const updatedWallet: StudentWallet = {
      ...localWallet,
      tokens: resultingTokens,
      gold_coins: resultingCoins,
      total_earned: (localWallet.total_earned || 0) + awardedCoins,
      updated_at: new Date().toISOString()
    };
    await AsyncStorage.setItem(`@feedx_wallet_${studentId}`, JSON.stringify(updatedWallet));

    const localStreak = await fetchDailyStreak(studentId);
    await AsyncStorage.setItem(`@feedx_streak_${studentId}`, JSON.stringify(localStreak));

    return {
      success: true,
      message: `Successfully converted ${convertedTokens.toLocaleString()} tokens into ${awardedCoins} Gold Coin(s)! 🪙`,
      new_tokens: resultingTokens,
      new_gold_coins: resultingCoins
    };
  } catch (err: any) {
    console.error('[convertTokensToGoldCoins] error:', err);
    return {
      success: false,
      message: err.message || 'Failed to process token conversion. Please try again.'
    };
  }
}

// 4. Fetch Reward Catalog (Exact 4 Reference Rewards from Specification)
export async function fetchRewardCatalog(): Promise<RewardItem[]> {
  const EXACT_CATALOG: RewardItem[] = [
    {
      id: 'cat_5_coins',
      title: 'FEEDX VERIFIED LEARNER CERTIFICATE',
      description: 'Official verified digital learner certificate signed by FEEDX.',
      coin_cost: 5,
      category: 'certificate',
      stock: -1,
      is_active: true,
      image_url: 'certificate_verified',
    },
    {
      id: 'cat_10_coins',
      title: 'FEEDX CERTIFICATE OF EXCELLENCE',
      description: 'Official FEEDX Certificate of Excellence with Gold Seal & Special Recognition.',
      coin_cost: 10,
      category: 'certificate',
      stock: -1,
      is_active: true,
      image_url: 'certificate_giftcard_100',
    },
    {
      id: 'cat_30_coins',
      title: 'PREMIUM LEARNING BUNDLE & PASS',
      description: 'Exclusive access to premium skill modules, workshops & event passes.',
      coin_cost: 30,
      category: 'bundle',
      stock: 50,
      is_active: true,
      image_url: 'giftcard_500_merch',
    },
    {
      id: 'cat_50_coins',
      title: 'ANNUAL EXCELLENCE AWARD + GRAND PRIZE',
      description: 'Annual FEEDX Excellence Trophy, certificate & premium tech prize.',
      coin_cost: 50,
      category: 'ticket',
      stock: 10,
      is_active: true,
      image_url: 'excellence_award_trophy',
    },
  ];

  try {
    const { data, error } = await supabase
      .from('reward_catalog')
      .select('*')
      .eq('is_active', true)
      .order('coin_cost', { ascending: true });

    if (!error && data && data.length > 0) {
      // Find matching items from DB for each of the 4 defined tiers
      const finalItems: RewardItem[] = [];

      // Tier 1: 5 Coins - Verified Learner Certificate
      const db5 = data.find((d) => d.coin_cost === 5 || d.title.toLowerCase().includes('verified'));
      finalItems.push({
        id: db5?.id || 'cat_5_coins',
        title: 'FEEDX VERIFIED LEARNER CERTIFICATE',
        description: 'Official verified digital learner certificate signed by FEEDX.',
        coin_cost: 5,
        category: 'certificate',
        stock: db5?.stock ?? -1,
        is_active: true,
        image_url: 'certificate_verified',
      });

      // Tier 2: 10 Coins - Certificate of Excellence
      const db10 = data.find((d) => (d.coin_cost === 10 && d.category === 'certificate') || d.title.toLowerCase().includes('excellence certificate'));
      finalItems.push({
        id: db10?.id || 'cat_10_coins',
        title: 'FEEDX CERTIFICATE OF EXCELLENCE',
        description: 'Official FEEDX Certificate of Excellence with Gold Seal & Special Recognition.',
        coin_cost: 10,
        category: 'certificate',
        stock: db10?.stock ?? -1,
        is_active: true,
        image_url: 'certificate_giftcard_100',
      });

      // Tier 3: 30 Coins - Premium Learning Bundle & Pass
      const db30 = data.find((d) => d.coin_cost === 30 || d.title.toLowerCase().includes('bundle'));
      finalItems.push({
        id: db30?.id || 'cat_30_coins',
        title: 'PREMIUM LEARNING BUNDLE & PASS',
        description: 'Exclusive access to premium skill modules, workshops & event passes.',
        coin_cost: 30,
        category: 'bundle',
        stock: db30?.stock ?? 50,
        is_active: true,
        image_url: 'giftcard_500_merch',
      });

      // Tier 4: 50 Coins - Annual Excellence Award + Grand Prize
      const db50 = data.find((d) => d.coin_cost === 50 && (d.title.toLowerCase().includes('grand prize') || d.category === 'ticket')) ||
        data.find((d) => d.coin_cost === 50);
      finalItems.push({
        id: db50?.id || 'cat_50_coins',
        title: 'ANNUAL EXCELLENCE AWARD + GRAND PRIZE',
        description: 'Annual FEEDX Excellence Trophy, certificate & premium tech prize.',
        coin_cost: 50,
        category: 'ticket',
        stock: db50?.stock ?? 10,
        is_active: true,
        image_url: 'excellence_award_trophy',
      });

      return finalItems;
    }
  } catch (err) {
    console.warn('Failed to fetch reward catalog from database:', err);
  }

  return EXACT_CATALOG;
}

// 5. Fetch Coin Transactions Ledger
export async function fetchCoinTransactions(studentId: string): Promise<CoinTransaction[]> {
  const cacheKey = `@feedx_transactions_${studentId}`;
  let localTxs: CoinTransaction[] = [];

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      localTxs = JSON.parse(cached);
    }
  } catch (err) {}

  try {
    const { data, error } = await supabase
      .from('coin_transactions')
      .select('*')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data && data.length > 0) {
      await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
      return data as CoinTransaction[];
    }
  } catch (err) {
    console.warn('[GamificationService] fetchCoinTransactions DB fallback:', err);
  }

  return localTxs;
}

export interface UserRedemption {
  id: string;
  student_id: string;
  reward_id: string;
  coin_cost: number;
  status: string;
  certificate_id?: string;
  created_at: string;
}

export async function fetchUserRedemptions(studentId: string): Promise<UserRedemption[]> {
  const cacheKey = `@feedx_redemptions_${studentId}`;
  try {
    const { data, error } = await supabase
      .from('reward_redemptions')
      .select('id, student_id, reward_id, coin_cost, status, certificate_id, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (!error && data) {
      await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
      return data as UserRedemption[];
    }
  } catch (err) {
    console.warn('[GamificationService] fetchUserRedemptions error:', err);
  }

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch (_) {}

  return [];
}

// 6. Redeem Reward Item (Deducts Gold Coins)
export async function redeemReward(
  studentId: string,
  rewardId: string
): Promise<{ success: boolean; message?: string; certificate_id?: string }> {
  try {
    const catalog = await fetchRewardCatalog();
    const item = catalog.find((i) => i.id === rewardId);

    if (!item) {
      return { success: false, message: 'Reward item not found' };
    }

    if (rewardId.startsWith('cat_')) {
      return { success: false, message: 'This reward is unavailable. Please refresh the catalog.' };
    }

    // Call atomic RPC function in Database
    const { data, error } = await supabase.rpc('redeem_reward', {
      p_student_id: studentId,
      p_reward_id: rewardId
    });

    if (error) {
      console.warn('[redeemReward] RPC failed:', error);
      return { success: false, message: error.message || 'Redemption failed.' };
    }

    const res = data as {
      success: boolean;
      redemption_id: string;
      coins_spent: number;
      reward_title: string;
      certificate_id?: string;
    };

    // Update local cache
    const localWallet = await fetchStudentWallet(studentId);
    const newCoins = (localWallet.gold_coins || 0) - res.coins_spent;
    const updatedWallet: StudentWallet = {
      ...localWallet,
      gold_coins: newCoins,
      total_redeemed: (localWallet.total_redeemed || 0) + res.coins_spent,
      updated_at: new Date().toISOString(),
    };

    const newTx: CoinTransaction = {
      id: res.redemption_id,
      student_id: studentId,
      amount: -res.coins_spent,
      activity_type: 'redemption',
      reference_id: rewardId,
      description: `Redeemed reward: ${res.reward_title}`,
      created_at: new Date().toISOString(),
    };

    const currentTxs = await fetchCoinTransactions(studentId);
    await AsyncStorage.setItem(`@feedx_wallet_${studentId}`, JSON.stringify(updatedWallet));
    await AsyncStorage.setItem(`@feedx_transactions_${studentId}`, JSON.stringify([newTx, ...currentTxs]));

    return { 
      success: true, 
      message: `Successfully redeemed ${res.reward_title}!`,
      certificate_id: res.certificate_id
    };
  } catch (err: any) {
    console.error('[GamificationService] redeemReward exception:', err);
    return { success: false, message: err.message || 'Redemption failed.' };
  }
}

// 7. Fetch Leaderboard Users
export async function fetchLeaderboard(_timeframe?: string): Promise<LeaderboardUser[]> {
  try {
    const { data: wallets, error } = await supabase
      .from('student_wallets')
      .select('student_id, tokens, gold_coins')
      .order('gold_coins', { ascending: false })
      .order('tokens', { ascending: false })
      .limit(50);

    if (error || !wallets || wallets.length === 0) {
      return [];
    }

    const ids = wallets.map((w: any) => w.student_id).filter(Boolean);
    const [usersRes, streaksRes] = await Promise.all([
      supabase.from('users').select('id, full_name, avatar_url, college_id, branch').in('id', ids),
      supabase.from('daily_streaks').select('student_id, current_streak, xp_points').in('student_id', ids),
    ]);

    const userMap = new Map<string, any>();
    (usersRes.data || []).forEach((u: any) => userMap.set(u.id, u));
    const streakMap = new Map<string, any>();
    (streaksRes.data || []).forEach((s: any) => streakMap.set(s.student_id, s));

    return wallets.map((w: any, index: number) => {
      const u = userMap.get(w.student_id);
      const s = streakMap.get(w.student_id);
      return {
        student_id: w.student_id,
        full_name: u?.full_name || 'Student',
        avatar_url: u?.avatar_url,
        college_id: u?.college_id,
        branch: u?.branch,
        gold_coins: Number(w.gold_coins || 0),
        current_streak: Number(s?.current_streak || 0),
        xp_points: Number(s?.xp_points ?? w.tokens ?? 0),
        rank: index + 1,
      };
    });
  } catch (err) {
    if (__DEV__) console.warn('[GamificationService] fetchLeaderboard error:', err);
    return [];
  }
}
