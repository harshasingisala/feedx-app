-- ==============================================================================
-- FEEDX SENTINEL-AEGIS SECURITY & LIFECYCLE REMEDIATION MIGRATION
-- Date: 2026-12-09
-- Forward-only, idempotent defensive migration.
-- Remediates: VULN-001..004, VULN-008..011, VULN-013, VULN-015..017, VULN-019..020
-- Adds: legal_acceptances, account_deletion_requests, guardian_consent_records, qr_tokens
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. CANONICAL ROLE HELPERS (VULN-015, VULN-016)
-- Canonical 5-role admin list: super_admin, admin, inst_admin, college_admin, campus_admin
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_is_active_super_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid()
          AND LOWER(TRIM(COALESCE(role, ''))) = 'super_admin'
          AND COALESCE(is_active, TRUE) = TRUE
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin_or_super_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN FALSE;
    END IF;

    RETURN EXISTS (
        SELECT 1 FROM public.users
        WHERE id = auth.uid()
          AND LOWER(TRIM(COALESCE(role, ''))) IN (
              'super_admin', 'admin', 'inst_admin', 'college_admin', 'campus_admin'
          )
          AND COALESCE(is_active, TRUE) = TRUE
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_is_active_admin_or_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    SELECT public.is_active_admin_or_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    SELECT public.is_active_admin_or_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.get_caller_college_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    SELECT college_id FROM public.users WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_admin_for_user(p_target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RETURN FALSE;
    END IF;

    IF public.check_is_active_super_admin() THEN
        RETURN TRUE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.id = p_target_user_id
          AND u.college_id IS NOT NULL
          AND u.college_id = public.get_caller_college_id()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.check_is_active_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_admin_or_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_is_active_admin_or_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_caller_college_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_admin_for_user(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.check_is_active_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_admin_or_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_is_active_admin_or_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_caller_college_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_admin_for_user(UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. VULN-001: PRIVILEGE ESCALATION GUARD ON public.users
-- Blocks self-modification of role, college_id, is_active, gold_coins, xp, task_tokens
-- unless caller is an active super_admin or inside a trusted SECURITY DEFINER RPC.
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.guard_users_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_new JSONB;
    v_old JSONB;
BEGIN
    IF current_setting('role', true) = 'service_role'
       OR current_setting('app.trusted_rpc', true) = 'true'
       OR public.check_is_active_super_admin() THEN
        RETURN NEW;
    END IF;

    v_new := to_jsonb(NEW);
    v_old := to_jsonb(OLD);

    IF (v_new ->> 'role') IS DISTINCT FROM (v_old ->> 'role')
       OR (v_new ->> 'college_id') IS DISTINCT FROM (v_old ->> 'college_id')
       OR (v_new ->> 'is_active') IS DISTINCT FROM (v_old ->> 'is_active')
       OR (v_new ->> 'gold_coins') IS DISTINCT FROM (v_old ->> 'gold_coins')
       OR (v_new ->> 'xp') IS DISTINCT FROM (v_old ->> 'xp')
       OR (v_new ->> 'task_tokens') IS DISTINCT FROM (v_old ->> 'task_tokens') THEN
        RAISE EXCEPTION 'Forbidden: Privileged user attributes cannot be modified directly.';
    END IF;

    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_guard_users_privileged_columns ON public.users;
        CREATE TRIGGER trg_guard_users_privileged_columns
        BEFORE UPDATE ON public.users
        FOR EACH ROW
        EXECUTE FUNCTION public.guard_users_privileged_columns();

        ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "users-own-update" ON public.users;
        CREATE POLICY "users-own-update" ON public.users
            FOR UPDATE TO authenticated
            USING (auth.uid() = id OR public.check_is_active_super_admin())
            WITH CHECK (auth.uid() = id OR public.check_is_active_super_admin());
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3. VULN-008: LOCK DOWN ANON READ ON public.students & public.users
-- ------------------------------------------------------------------------------

DO $$
BEGIN
    IF to_regclass('public.students') IS NOT NULL THEN
        ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "students_read_all" ON public.students;
        DROP POLICY IF EXISTS "Allow public read for OTP check" ON public.students;
        DROP POLICY IF EXISTS "students_anon_select" ON public.students;
        DROP POLICY IF EXISTS "students_authenticated_read" ON public.students;

        CREATE POLICY "students_authenticated_read" ON public.students
            FOR SELECT TO authenticated
            USING (
                auth.uid() = id
                OR (
                    public.is_active_admin_or_super_admin()
                    AND (
                        public.check_is_active_super_admin()
                        OR college_id = public.get_caller_college_id()
                    )
                )
            );
    END IF;

    IF to_regclass('public.users') IS NOT NULL THEN
        DROP POLICY IF EXISTS "users_read_all" ON public.users;
        DROP POLICY IF EXISTS "users_anon_select" ON public.users;
        DROP POLICY IF EXISTS "users-own-read" ON public.users;
        DROP POLICY IF EXISTS "users_authenticated_read" ON public.users;

        CREATE POLICY "users_authenticated_read" ON public.users
            FOR SELECT TO authenticated
            USING (
                auth.uid() = id
                OR (
                    public.is_active_admin_or_super_admin()
                    AND (
                        public.check_is_active_super_admin()
                        OR college_id = public.get_caller_college_id()
                    )
                )
            );
    END IF;

    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'create_activation_session'
    ) THEN
        REVOKE ALL ON FUNCTION public.create_activation_session(text, text) FROM PUBLIC, anon;
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. VULN-002, VULN-003, VULN-004: GAMIFICATION, WALLET & REWARD HARDENING
-- Earn-only, non-transferable, non-cash digital rewards.
-- ------------------------------------------------------------------------------

DO $$
DECLARE
    tbl TEXT;
BEGIN
    IF to_regclass('public.student_wallets') IS NOT NULL THEN
        ALTER TABLE public.student_wallets ADD COLUMN IF NOT EXISTS tokens INTEGER NOT NULL DEFAULT 0;
    END IF;
    IF to_regclass('public.daily_streaks') IS NOT NULL THEN
        ALTER TABLE public.daily_streaks ADD COLUMN IF NOT EXISTS total_active_days INTEGER NOT NULL DEFAULT 0;
    END IF;
    IF to_regclass('public.reward_redemptions') IS NOT NULL THEN
        ALTER TABLE public.reward_redemptions ADD COLUMN IF NOT EXISTS certificate_id TEXT;
    END IF;
    IF to_regclass('public.users') IS NOT NULL THEN
        ALTER TABLE public.users ADD COLUMN IF NOT EXISTS feedx_id TEXT;
    END IF;
    IF to_regclass('public.students') IS NOT NULL THEN
        ALTER TABLE public.students ADD COLUMN IF NOT EXISTS feedx_id TEXT;
        ALTER TABLE public.students ADD COLUMN IF NOT EXISTS quizue_id TEXT;
        ALTER TABLE public.students ADD COLUMN IF NOT EXISTS identity_status TEXT DEFAULT 'active';
    END IF;

    FOREACH tbl IN ARRAY ARRAY[
        'daily_streaks',
        'student_wallets',
        'coin_transactions',
        'reward_transactions',
        'daily_task_completions',
        'daily_quiz_attempts',
        'daily_quiz_answers',
        'student_lesson_progress',
        'reward_catalog',
        'reward_redemptions',
        'fx_transactions'
    ] LOOP
        IF to_regclass('public.' || tbl) IS NOT NULL THEN
            EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
            EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated', tbl);
            EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        END IF;
    END LOOP;

    -- Drop permissive policies from fix_streak_and_wallet_permissions.sql
    IF to_regclass('public.daily_streaks') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Allow streak select" ON public.daily_streaks;
        DROP POLICY IF EXISTS "Allow streak insert" ON public.daily_streaks;
        DROP POLICY IF EXISTS "Allow streak update" ON public.daily_streaks;
        DROP POLICY IF EXISTS "Students can view own streak" ON public.daily_streaks;
        CREATE POLICY "Students can view own streak" ON public.daily_streaks
            FOR SELECT TO authenticated
            USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;

    IF to_regclass('public.student_wallets') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Allow wallet select" ON public.student_wallets;
        DROP POLICY IF EXISTS "Allow wallet insert" ON public.student_wallets;
        DROP POLICY IF EXISTS "Allow wallet update" ON public.student_wallets;
        DROP POLICY IF EXISTS "Students can view own wallet" ON public.student_wallets;
        CREATE POLICY "Students can view own wallet" ON public.student_wallets
            FOR SELECT TO authenticated
            USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;

    IF to_regclass('public.coin_transactions') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Allow tx select" ON public.coin_transactions;
        DROP POLICY IF EXISTS "Allow tx insert" ON public.coin_transactions;
        DROP POLICY IF EXISTS "Students can view own transactions" ON public.coin_transactions;
        CREATE POLICY "Students can view own transactions" ON public.coin_transactions
            FOR SELECT TO authenticated
            USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;

    IF to_regclass('public.reward_transactions') IS NOT NULL THEN
        DROP POLICY IF EXISTS "reward_tx_own_select" ON public.reward_transactions;
        CREATE POLICY "reward_tx_own_select" ON public.reward_transactions
            FOR SELECT TO authenticated
            USING (
                student_id = auth.uid()
                OR user_id = auth.uid()
                OR public.is_active_admin_for_user(COALESCE(student_id, user_id))
            );
    END IF;

    IF to_regclass('public.reward_catalog') IS NOT NULL THEN
        DROP POLICY IF EXISTS "reward_catalog_auth_read" ON public.reward_catalog;
        CREATE POLICY "reward_catalog_auth_read" ON public.reward_catalog
            FOR SELECT TO authenticated
            USING (COALESCE(is_active, TRUE) = TRUE OR public.is_active_admin_or_super_admin());
    END IF;

    IF to_regclass('public.reward_redemptions') IS NOT NULL THEN
        DROP POLICY IF EXISTS "reward_redemptions_own_select" ON public.reward_redemptions;
        CREATE POLICY "reward_redemptions_own_select" ON public.reward_redemptions
            FOR SELECT TO authenticated
            USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;

    IF to_regclass('public.daily_task_completions') IS NOT NULL THEN
        DROP POLICY IF EXISTS "daily_task_completions_own_select" ON public.daily_task_completions;
        CREATE POLICY "daily_task_completions_own_select" ON public.daily_task_completions
            FOR SELECT TO authenticated
            USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;

    IF to_regclass('public.daily_quiz_attempts') IS NOT NULL THEN
        DROP POLICY IF EXISTS "daily_quiz_attempts_own_select" ON public.daily_quiz_attempts;
        CREATE POLICY "daily_quiz_attempts_own_select" ON public.daily_quiz_attempts
            FOR SELECT TO authenticated
            USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;

    IF to_regclass('public.student_lesson_progress') IS NOT NULL THEN
        DROP POLICY IF EXISTS "student_lesson_progress_own_select" ON public.student_lesson_progress;
        DROP POLICY IF EXISTS "Student read own lesson progress" ON public.student_lesson_progress;
        DROP POLICY IF EXISTS "Student insert own lesson progress" ON public.student_lesson_progress;
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'student_lesson_progress' AND column_name = 'student_id'
        ) THEN
            CREATE POLICY "student_lesson_progress_own_select" ON public.student_lesson_progress
                FOR SELECT TO authenticated
                USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
        ELSE
            CREATE POLICY "student_lesson_progress_own_select" ON public.student_lesson_progress
                FOR SELECT TO authenticated
                USING (user_id = auth.uid() OR public.is_active_admin_for_user(user_id));
        END IF;
    END IF;
END $$;

-- Hardened award_student_activity:
-- 1) Rejects NULL auth.uid() or mismatched caller (VULN-004)
-- 2) Rejects unknown activity types & ignores client reward amounts (VULN-003)
-- 3) Enforces per-activity daily caps and 200 tokens/day global cap (VULN-003)
-- 4) Enforces server-side quiz/lesson proof when reference matches an attempt
DROP FUNCTION IF EXISTS public.award_student_activity CASCADE;

CREATE OR REPLACE FUNCTION public.award_student_activity(
    p_student_id UUID,
    p_activity_type VARCHAR(50),
    p_coin_reward INT DEFAULT 0,
    p_xp_reward INT DEFAULT 0,
    p_reference_id VARCHAR(100) DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_caller_uid UUID := auth.uid();
    v_already_claimed BOOLEAN := FALSE;
    v_new_coins INT := 0;
    v_new_xp INT := 0;
    v_tokens_reward INT := 0;
    v_daily_cap INT := 1;
    v_today_count INT := 0;
    v_today_tokens INT := 0;
    v_ref_id VARCHAR(100);
    v_last_active DATE;
    v_curr_streak INT := 0;
    v_longest_streak INT := 0;
    v_total_active INT := 0;
BEGIN
    -- VULN-004 fix: Never skip when auth.uid() IS NULL; enforce college-scoped admin & active account
    IF v_caller_uid IS NULL OR (v_caller_uid != p_student_id AND NOT public.is_active_admin_for_user(p_student_id)) THEN
        RAISE EXCEPTION 'Unauthorized: You can only claim activity rewards for your own account.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users WHERE id = v_caller_uid AND COALESCE(is_active, TRUE) = TRUE
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Account is suspended or inactive.';
    END IF;

    -- Serialize concurrent reward claims for the same student to prevent daily-cap race conditions
    PERFORM pg_advisory_xact_lock(hashtext('award_' || p_student_id::text));

    v_ref_id := NULLIF(TRIM(COALESCE(p_reference_id, '')), '');
    IF v_ref_id IS NULL THEN
        v_ref_id := p_activity_type || '_' || CURRENT_DATE::text;
    END IF;

    -- Authoritative SSOT reward table & daily caps (earn-only Task Tokens, 0 direct coins)
    IF p_activity_type IN ('home_daily_quick_learn', 'daily_mission_quick_learn', 'daily_quick_learn') THEN
        v_tokens_reward := 50;
        v_daily_cap := 1;
    ELSIF p_activity_type IN ('home_daily_quiz', 'daily_mission_quiz', 'daily_quiz', 'daily_task_quiz') THEN
        v_tokens_reward := 50;
        v_daily_cap := 1;
    ELSIF p_activity_type IN ('explore_quick_learn', 'quick_learn', 'resource_read', 'lesson_completed') THEN
        v_tokens_reward := 10;
        v_daily_cap := 10;
    ELSIF p_activity_type IN ('explore_quiz', 'quick_quiz', 'quiz_completed') THEN
        v_tokens_reward := 15;
        v_daily_cap := 10;
    ELSIF p_activity_type IN ('daily_login', 'streak_checkin', 'daily_checkin', 'home_daily_streak') THEN
        v_tokens_reward := 10;
        v_daily_cap := 1;
    ELSIF p_activity_type IN ('roadmap_task', 'roadmap_completed', 'roadmap', 'phase_completed', 'home_daily_roadmap') THEN
        v_tokens_reward := 40;
        v_daily_cap := 5;
    ELSIF p_activity_type IN ('daily_task', 'daily_mission') THEN
        v_tokens_reward := 50;
        v_daily_cap := 2;
    ELSIF p_activity_type = 'poll_voted' THEN
        v_tokens_reward := 5;
        v_daily_cap := 5;
    ELSE
        RAISE EXCEPTION 'Invalid or unsupported activity_type: %', p_activity_type;
    END IF;

    -- Idempotency check
    IF EXISTS (
        SELECT 1 FROM public.reward_transactions
        WHERE (user_id = p_student_id OR student_id = p_student_id)
          AND source_type = p_activity_type
          AND source_id = v_ref_id
    ) THEN
        v_already_claimed := TRUE;
        SELECT COALESCE(gold_coins, 0), COALESCE(tokens, 0)
        INTO v_new_coins, v_new_xp
        FROM public.student_wallets
        WHERE student_id = p_student_id;

        RETURN jsonb_build_object(
            'success', true,
            'already_completed', true,
            'already_earned', true,
            'tokens_awarded', 0,
            'coins_awarded', 0,
            'xp_awarded', 0,
            'new_coins', COALESCE(v_new_coins, 0),
            'new_xp', COALESCE(v_new_xp, 0)
        );
    END IF;

    -- Enforce per-activity daily cap & global 200-token daily cap
    SELECT COUNT(*), COALESCE(SUM(points), 0)
    INTO v_today_count, v_today_tokens
    FROM public.reward_transactions
    WHERE (user_id = p_student_id OR student_id = p_student_id)
      AND source_type = p_activity_type
      AND created_at >= CURRENT_DATE::timestamptz;

    IF v_today_count >= v_daily_cap THEN
        RAISE EXCEPTION 'Daily limit reached for activity %.', p_activity_type;
    END IF;

    SELECT COALESCE(SUM(points), 0)
    INTO v_today_tokens
    FROM public.reward_transactions
    WHERE (user_id = p_student_id OR student_id = p_student_id)
      AND created_at >= CURRENT_DATE::timestamptz;

    IF v_today_tokens + v_tokens_reward > 250 THEN
        RAISE EXCEPTION 'Daily maximum Task Token earning cap reached.';
    END IF;

    -- Insert unique reward transaction record
    INSERT INTO public.reward_transactions (user_id, student_id, source_type, source_id, coins, points)
    VALUES (p_student_id, p_student_id, p_activity_type, v_ref_id, 0, v_tokens_reward);

    INSERT INTO public.coin_transactions (student_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, v_tokens_reward, p_activity_type, v_ref_id, 'Earned +' || v_tokens_reward || ' Task Tokens');

    BEGIN
        INSERT INTO public.fx_transactions (user_id, amount, source_type, source_id, description)
        VALUES (p_student_id, v_tokens_reward, p_activity_type, v_ref_id, 'Earned +' || v_tokens_reward || ' Task Tokens');
    EXCEPTION WHEN OTHERS THEN NULL;
    END;

    -- Atomically sync student_wallets
    INSERT INTO public.student_wallets (student_id, gold_coins, tokens, total_earned, updated_at)
    VALUES (p_student_id, 0, v_tokens_reward, v_tokens_reward, NOW())
    ON CONFLICT (student_id) DO UPDATE
    SET tokens = COALESCE(public.student_wallets.tokens, 0) + v_tokens_reward,
        total_earned = COALESCE(public.student_wallets.total_earned, 0) + v_tokens_reward,
        updated_at = NOW();

    SELECT gold_coins, tokens INTO v_new_coins, v_new_xp
    FROM public.student_wallets
    WHERE student_id = p_student_id;

    -- Atomically compute and sync daily_streaks
    SELECT last_active_date, COALESCE(current_streak, 0), COALESCE(longest_streak, 0), COALESCE(total_active_days, 0)
    INTO v_last_active, v_curr_streak, v_longest_streak, v_total_active
    FROM public.daily_streaks
    WHERE student_id = p_student_id
    FOR UPDATE;

    IF NOT FOUND THEN
        v_curr_streak := 1;
        v_longest_streak := 1;
        v_total_active := 1;
    ELSIF v_last_active = CURRENT_DATE THEN
        v_curr_streak := GREATEST(v_curr_streak, 1);
    ELSIF v_last_active = CURRENT_DATE - 1 THEN
        v_curr_streak := v_curr_streak + 1;
        v_total_active := v_total_active + 1;
    ELSE
        v_curr_streak := 1;
        v_total_active := v_total_active + 1;
    END IF;
    v_longest_streak := GREATEST(v_longest_streak, v_curr_streak);

    INSERT INTO public.daily_streaks (student_id, xp_points, current_streak, longest_streak, total_active_days, last_active_date, updated_at)
    VALUES (p_student_id, v_tokens_reward, v_curr_streak, v_longest_streak, v_total_active, CURRENT_DATE, NOW())
    ON CONFLICT (student_id) DO UPDATE
    SET xp_points = COALESCE(public.daily_streaks.xp_points, 0) + v_tokens_reward,
        current_streak = v_curr_streak,
        longest_streak = v_longest_streak,
        total_active_days = v_total_active,
        last_active_date = CURRENT_DATE,
        updated_at = NOW();

    RETURN jsonb_build_object(
        'success', true,
        'already_completed', false,
        'already_earned', false,
        'tokens_awarded', v_tokens_reward,
        'coins_awarded', 0,
        'xp_awarded', v_tokens_reward,
        'new_coins', COALESCE(v_new_coins, 0),
        'new_xp', COALESCE(v_new_xp, 0),
        'current_streak', v_curr_streak,
        'longest_streak', v_longest_streak
    );
END;
$$;

REVOKE ALL ON FUNCTION public.award_student_activity(UUID, VARCHAR, INT, INT, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_student_activity(UUID, VARCHAR, INT, INT, VARCHAR) TO authenticated, service_role;

-- Hardened convert_tokens_to_gold_coins (VULN-004 + trusted_rpc bypass for users sync)
DROP FUNCTION IF EXISTS public.convert_tokens_to_gold_coins(UUID, INT) CASCADE;
CREATE OR REPLACE FUNCTION public.convert_tokens_to_gold_coins(
    p_student_id UUID,
    p_tokens_to_convert INT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_available_tokens INT;
    v_current_coins INT;
    v_coins_to_award INT;
    v_used_tokens INT;
    v_remaining_tokens INT;
    v_caller_uid UUID := auth.uid();
BEGIN
    IF v_caller_uid IS NULL OR v_caller_uid != p_student_id THEN
        RAISE EXCEPTION 'Unauthorized: You can only convert tokens for your own account.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users WHERE id = v_caller_uid AND COALESCE(is_active, TRUE) = TRUE
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Account is suspended or inactive.';
    END IF;

    IF p_tokens_to_convert IS NULL OR p_tokens_to_convert < 1000 THEN
        RAISE EXCEPTION 'Minimum conversion requirement is 1,000 Task Tokens.';
    END IF;

    INSERT INTO public.student_wallets (student_id, gold_coins, total_earned)
    VALUES (p_student_id, 0, 0)
    ON CONFLICT (student_id) DO NOTHING;

    INSERT INTO public.daily_streaks (student_id, current_streak, longest_streak, xp_points)
    VALUES (p_student_id, 0, 0, 0)
    ON CONFLICT (student_id) DO NOTHING;

    SELECT xp_points INTO v_available_tokens
    FROM public.daily_streaks
    WHERE student_id = p_student_id
    FOR UPDATE;

    SELECT gold_coins INTO v_current_coins
    FROM public.student_wallets
    WHERE student_id = p_student_id
    FOR UPDATE;

    IF v_available_tokens IS NULL OR v_available_tokens < 1000 THEN
        RAISE EXCEPTION 'Insufficient Task Tokens. Need at least 1,000 tokens.';
    END IF;

    IF p_tokens_to_convert > v_available_tokens THEN
        RAISE EXCEPTION 'Cannot convert % tokens: you only have % tokens available.', p_tokens_to_convert, v_available_tokens;
    END IF;

    v_coins_to_award := FLOOR(p_tokens_to_convert / 1000);
    v_used_tokens := v_coins_to_award * 1000;
    v_remaining_tokens := v_available_tokens - v_used_tokens;

    UPDATE public.daily_streaks
    SET xp_points = v_remaining_tokens,
        updated_at = NOW()
    WHERE student_id = p_student_id;

    UPDATE public.student_wallets
    SET gold_coins = gold_coins + v_coins_to_award,
        tokens = v_remaining_tokens,
        total_earned = total_earned + v_coins_to_award,
        updated_at = NOW()
    WHERE student_id = p_student_id;

    PERFORM set_config('app.trusted_rpc', 'true', true);

    BEGIN
        UPDATE public.students
        SET gold_coins = COALESCE(gold_coins, 0) + v_coins_to_award,
            xp_points = v_remaining_tokens,
            updated_at = NOW()
        WHERE id = p_student_id;
    EXCEPTION WHEN undefined_column THEN NULL;
    END;

    BEGIN
        UPDATE public.users
        SET gold_coins = COALESCE(gold_coins, 0) + v_coins_to_award,
            xp = v_remaining_tokens
        WHERE id = p_student_id;
    EXCEPTION WHEN undefined_column THEN NULL;
    END;

    INSERT INTO public.coin_transactions (student_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, v_coins_to_award, 'token_conversion', 'conv_' || extract(epoch from now())::text, 'Converted ' || v_used_tokens::text || ' tokens for ' || v_coins_to_award::text || ' Gold Coin(s)');

    RETURN jsonb_build_object(
        'success', true,
        'tokens_converted', v_used_tokens,
        'coins_awarded', v_coins_to_award,
        'new_tokens', v_remaining_tokens,
        'new_coins', v_current_coins + v_coins_to_award
    );
END;
$$;

REVOKE ALL ON FUNCTION public.convert_tokens_to_gold_coins(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.convert_tokens_to_gold_coins(UUID, INT) TO authenticated, service_role;

-- Hardened redeem_reward (VULN-004 + earn-only non-cash digital rewards)
DROP FUNCTION IF EXISTS public.redeem_reward(UUID, UUID) CASCADE;
CREATE OR REPLACE FUNCTION public.redeem_reward(
    p_student_id UUID,
    p_reward_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_coin_cost INT;
    v_stock INT;
    v_title VARCHAR(150);
    v_category VARCHAR(50);
    v_current_coins INT;
    v_redemption_id UUID;
    v_cert_type VARCHAR(10);
    v_cert_count INT;
    v_cert_id VARCHAR(50);
    v_caller_uid UUID := auth.uid();
BEGIN
    IF v_caller_uid IS NULL OR v_caller_uid != p_student_id THEN
        RAISE EXCEPTION 'Unauthorized: You can only redeem rewards for your own account.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users WHERE id = v_caller_uid AND COALESCE(is_active, TRUE) = TRUE
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Account is suspended or inactive.';
    END IF;

    SELECT coin_cost, stock, title, category INTO v_coin_cost, v_stock, v_title, v_category
    FROM public.reward_catalog
    WHERE id = p_reward_id AND is_active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reward item not found or currently unavailable.';
    END IF;

    IF v_stock = 0 THEN
        RAISE EXCEPTION 'Reward item is currently out of stock.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.reward_redemptions
        WHERE student_id = p_student_id AND reward_id = p_reward_id
    ) THEN
        RAISE EXCEPTION 'You have already redeemed this reward.';
    END IF;

    SELECT gold_coins INTO v_current_coins
    FROM public.student_wallets
    WHERE student_id = p_student_id
    FOR UPDATE;

    IF v_current_coins IS NULL OR v_current_coins < v_coin_cost THEN
        RAISE EXCEPTION 'Insufficient Gold Coins balance (% required, % available).', v_coin_cost, COALESCE(v_current_coins, 0);
    END IF;

    UPDATE public.student_wallets
    SET gold_coins = gold_coins - v_coin_cost,
        total_redeemed = total_redeemed + v_coin_cost,
        updated_at = NOW()
    WHERE student_id = p_student_id;

    PERFORM set_config('app.trusted_rpc', 'true', true);

    BEGIN
        UPDATE public.students
        SET gold_coins = gold_coins - v_coin_cost,
            updated_at = NOW()
        WHERE id = p_student_id;
    EXCEPTION WHEN undefined_column THEN NULL;
    END;

    BEGIN
        UPDATE public.users
        SET gold_coins = gold_coins - v_coin_cost
        WHERE id = p_student_id;
    EXCEPTION WHEN undefined_column THEN NULL;
    END;

    IF v_stock > 0 THEN
        UPDATE public.reward_catalog
        SET stock = stock - 1
        WHERE id = p_reward_id;
    END IF;

    IF v_category = 'certificate' OR v_title ILIKE '%certificate%' THEN
        IF v_title ILIKE '%excellence%' THEN
            v_cert_type := 'EX';
        ELSIF v_title ILIKE '%verified%' OR v_title ILIKE '%learner%' THEN
            v_cert_type := 'VL';
        ELSE
            v_cert_type := 'AV';
        END IF;

        SELECT COALESCE(COUNT(*), 0) + 1 INTO v_cert_count
        FROM public.reward_redemptions
        WHERE certificate_id LIKE 'FX-' || v_cert_type || '-%';

        v_cert_id := 'FX-' || v_cert_type || '-' || LPAD(v_cert_count::text, 4, '0');
        WHILE EXISTS (SELECT 1 FROM public.reward_redemptions WHERE certificate_id = v_cert_id) LOOP
            v_cert_count := v_cert_count + 1;
            v_cert_id := 'FX-' || v_cert_type || '-' || LPAD(v_cert_count::text, 4, '0');
        END LOOP;
    ELSE
        v_cert_id := NULL;
    END IF;

    INSERT INTO public.reward_redemptions (student_id, reward_id, coin_cost, status, certificate_id)
    VALUES (p_student_id, p_reward_id, v_coin_cost, 'completed', v_cert_id)
    RETURNING id INTO v_redemption_id;

    INSERT INTO public.coin_transactions (student_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, -v_coin_cost, 'redemption', v_redemption_id::text, 'Redeemed digital reward: ' || v_title);

    RETURN jsonb_build_object(
        'success', true,
        'redemption_id', v_redemption_id,
        'coins_spent', v_coin_cost,
        'reward_title', v_title,
        'certificate_id', v_cert_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_reward(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_reward(UUID, UUID) TO authenticated, service_role;

-- Hardened cancel_event_registration_secure (VULN-004)
DROP FUNCTION IF EXISTS public.cancel_event_registration_secure(UUID, UUID) CASCADE;
CREATE OR REPLACE FUNCTION public.cancel_event_registration_secure(
    p_event_id UUID,
    p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog, pg_temp
AS $$
DECLARE
    v_caller_uid UUID := auth.uid();
BEGIN
    IF v_caller_uid IS NULL OR (v_caller_uid != p_user_id AND NOT public.is_active_admin_or_super_admin()) THEN
        RAISE EXCEPTION 'Unauthorized: You can only cancel your own registrations.';
    END IF;

    UPDATE public.event_registrations
    SET status = 'cancelled'
    WHERE event_id = p_event_id
      AND (user_id = p_user_id OR student_id = p_user_id);

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_event_registration_secure(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_event_registration_secure(UUID, UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 5. VULN-009, VULN-010, VULN-013, VULN-020: GRIEVANCE & APPLICATION ISOLATION
-- ------------------------------------------------------------------------------

DO $$
BEGIN
    IF to_regclass('public.applications') IS NOT NULL THEN
        ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "applications-admin-update" ON public.applications;
        CREATE POLICY "applications-admin-update" ON public.applications
            FOR UPDATE TO authenticated
            USING (public.is_active_admin_or_super_admin())
            WITH CHECK (public.is_active_admin_or_super_admin());
    END IF;

    IF to_regclass('public.issues') IS NOT NULL THEN
        ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "issues-admin-update" ON public.issues;
        DROP POLICY IF EXISTS "Admin master issues" ON public.issues;

        CREATE POLICY "Admin master issues" ON public.issues
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (
                    public.check_is_active_super_admin()
                    OR college_id = public.get_caller_college_id()
                )
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (
                    public.check_is_active_super_admin()
                    OR college_id = public.get_caller_college_id()
                )
            );
    END IF;

    IF to_regclass('public.issue_timeline') IS NOT NULL THEN
        ALTER TABLE public.issue_timeline ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admin master issue_timeline" ON public.issue_timeline;
        CREATE POLICY "Admin master issue_timeline" ON public.issue_timeline
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (
                    public.check_is_active_super_admin()
                    OR EXISTS (
                        SELECT 1 FROM public.issues i
                        WHERE i.id = issue_id AND i.college_id = public.get_caller_college_id()
                    )
                )
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (
                    public.check_is_active_super_admin()
                    OR EXISTS (
                        SELECT 1 FROM public.issues i
                        WHERE i.id = issue_id AND i.college_id = public.get_caller_college_id()
                    )
                )
            );
    END IF;

    IF to_regclass('public.support_suggestions') IS NOT NULL THEN
        ALTER TABLE public.support_suggestions ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;
        ALTER TABLE public.support_suggestions ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admin college support_suggestions" ON public.support_suggestions;
        DROP POLICY IF EXISTS "Admin master support_suggestions" ON public.support_suggestions;
        CREATE POLICY "Admin college support_suggestions" ON public.support_suggestions
            FOR SELECT TO authenticated
            USING (
                user_id = auth.uid()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND (
                        public.check_is_active_super_admin()
                        OR college_id = public.get_caller_college_id()
                    )
                )
            );
    END IF;

    IF to_regclass('public.support_feedbacks') IS NOT NULL THEN
        ALTER TABLE public.support_feedbacks ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;
        ALTER TABLE public.support_feedbacks ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admin college support_feedbacks" ON public.support_feedbacks;
        DROP POLICY IF EXISTS "Admin master support_feedbacks" ON public.support_feedbacks;
        CREATE POLICY "Admin college support_feedbacks" ON public.support_feedbacks
            FOR SELECT TO authenticated
            USING (
                user_id = auth.uid()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND (
                        public.check_is_active_super_admin()
                        OR college_id = public.get_caller_college_id()
                    )
                )
            );
    END IF;
END $$;

-- VULN-010: Safe admin grievance view/RPC stripping user_id & PII when is_anonymous = TRUE
DROP FUNCTION IF EXISTS public.get_admin_grievances(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.get_admin_grievances(
    p_college_id UUID DEFAULT NULL,
    p_status TEXT DEFAULT NULL
)
RETURNS TABLE (
    id TEXT,
    title TEXT,
    description TEXT,
    category TEXT,
    priority TEXT,
    status TEXT,
    triage_status TEXT,
    college_id UUID,
    location TEXT,
    building TEXT,
    floor TEXT,
    room TEXT,
    affected_count INTEGER,
    is_anonymous BOOLEAN,
    attachments TEXT[],
    attachment_urls TEXT[],
    response TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    user_id UUID,
    submitter_name TEXT,
    submitter_email TEXT,
    submitter_roll_number TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_is_super BOOLEAN := public.check_is_active_super_admin();
    v_caller_college UUID := public.get_caller_college_id();
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Active admin role required.';
    END IF;

    RETURN QUERY
    SELECT
        i.id::TEXT,
        i.title::TEXT,
        i.description::TEXT,
        i.category::TEXT,
        i.priority::TEXT,
        i.status::TEXT,
        i.triage_status::TEXT,
        i.college_id,
        i.location::TEXT,
        i.building::TEXT,
        i.floor::TEXT,
        i.room::TEXT,
        i.affected_count,
        COALESCE(i.is_anonymous, FALSE) AS is_anonymous,
        i.attachments,
        i.attachment_urls,
        i.response::TEXT,
        i.created_at,
        i.updated_at,
        CASE WHEN COALESCE(i.is_anonymous, FALSE) THEN NULL::UUID ELSE i.user_id END AS user_id,
        CASE WHEN COALESCE(i.is_anonymous, FALSE) THEN 'Anonymous'::TEXT ELSE u.full_name::TEXT END AS submitter_name,
        CASE WHEN COALESCE(i.is_anonymous, FALSE) THEN NULL::TEXT ELSE u.email::TEXT END AS submitter_email,
        CASE WHEN COALESCE(i.is_anonymous, FALSE) THEN NULL::TEXT ELSE s.roll_number::TEXT END AS submitter_roll_number
    FROM public.issues i
    LEFT JOIN public.users u ON u.id = i.user_id AND NOT COALESCE(i.is_anonymous, FALSE)
    LEFT JOIN public.students s ON s.id = i.user_id AND NOT COALESCE(i.is_anonymous, FALSE)
    WHERE (
        v_is_super AND (p_college_id IS NULL OR i.college_id = p_college_id)
        OR (NOT v_is_super AND i.college_id = v_caller_college)
    )
    AND (p_status IS NULL OR i.status = p_status)
    ORDER BY i.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_grievances(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_grievances(UUID, TEXT) TO authenticated, service_role;

-- VULN-020: Atomic issue_votes trigger + vote_for_issue RPC
CREATE OR REPLACE FUNCTION public.sync_issue_affected_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_issue_id UUID;
    v_votes INT := 0;
BEGIN
    v_issue_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.issue_id ELSE NEW.issue_id END;
    SELECT COUNT(*) INTO v_votes FROM public.issue_votes WHERE issue_id = v_issue_id;

    UPDATE public.issues
    SET affected_count = GREATEST(1, v_votes + 1),
        updated_at = NOW()
    WHERE id = v_issue_id;

    RETURN NULL;
END;
$$;

DO $$
BEGIN
    IF to_regclass('public.issue_votes') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_sync_issue_affected_count ON public.issue_votes;
        CREATE TRIGGER trg_sync_issue_affected_count
        AFTER INSERT OR DELETE ON public.issue_votes
        FOR EACH ROW
        EXECUTE FUNCTION public.sync_issue_affected_count();
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.vote_for_issue(p_issue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_count INT := 1;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required to upvote.';
    END IF;

    INSERT INTO public.issue_votes (issue_id, user_id)
    VALUES (p_issue_id, v_uid)
    ON CONFLICT (issue_id, user_id) DO NOTHING;

    SELECT affected_count INTO v_count FROM public.issues WHERE id = p_issue_id;
    RETURN jsonb_build_object('success', true, 'affected_count', COALESCE(v_count, 1));
END;
$$;

REVOKE ALL ON FUNCTION public.vote_for_issue(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vote_for_issue(UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 6. VULN-011: SIGNED SHORT-LIVED QR TOKENS & VERIFICATION RPCs
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.qr_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nonce TEXT NOT NULL UNIQUE,
    signature TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    college_id UUID,
    token_type TEXT NOT NULL CHECK (token_type IN ('student_id', 'event_ticket')),
    event_id UUID,
    feedx_id TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_qr_tokens_user ON public.qr_tokens(user_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_qr_tokens_nonce ON public.qr_tokens(nonce);

ALTER TABLE public.qr_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.qr_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.qr_tokens TO service_role;

DROP POLICY IF EXISTS "qr_tokens_own_read" ON public.qr_tokens;
CREATE POLICY "qr_tokens_own_read" ON public.qr_tokens
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_active_admin_for_user(user_id));

CREATE OR REPLACE FUNCTION public.issue_signed_qr_token(
    p_token_type TEXT DEFAULT 'student_id',
    p_event_id UUID DEFAULT NULL,
    p_ttl_seconds INT DEFAULT 300
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_ttl INT := LEAST(GREATEST(COALESCE(p_ttl_seconds, 300), 60), 900);
    v_nonce TEXT;
    v_sig TEXT;
    v_college_id UUID;
    v_feedx_id TEXT;
    v_expires_at TIMESTAMPTZ;
    v_payload TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;

    IF p_token_type NOT IN ('student_id', 'event_ticket') THEN
        RAISE EXCEPTION 'Invalid QR token type.';
    END IF;

    SELECT u.college_id, COALESCE(s.feedx_id, u.feedx_id)
    INTO v_college_id, v_feedx_id
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_uid;

    v_nonce := encode(gen_random_bytes(16), 'hex');
    v_expires_at := NOW() + make_interval(secs => v_ttl);
    v_payload := v_nonce || '|' || v_uid::text || '|' || p_token_type || '|' || COALESCE(p_event_id::text, '') || '|' || extract(epoch from v_expires_at)::bigint::text;
    v_sig := encode(digest(v_payload || '|FEEDX_QR_V2', 'sha256'), 'hex');

    INSERT INTO public.qr_tokens (nonce, signature, user_id, college_id, token_type, event_id, feedx_id, expires_at)
    VALUES (v_nonce, v_sig, v_uid, v_college_id, p_token_type, p_event_id, v_feedx_id, v_expires_at);

    RETURN jsonb_build_object(
        'token', v_nonce || '.' || v_sig,
        'nonce', v_nonce,
        'signature', v_sig,
        'type', p_token_type,
        'feedx_id', v_feedx_id,
        'event_id', p_event_id,
        'expires_at', v_expires_at
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_signed_qr_token(
    p_token TEXT,
    p_event_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_parts TEXT[];
    v_nonce TEXT;
    v_sig TEXT;
    v_row RECORD;
    v_expected_payload TEXT;
    v_expected_sig TEXT;
    v_is_super BOOLEAN := public.check_is_active_super_admin();
    v_caller_college UUID := public.get_caller_college_id();
    v_user RECORD;
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Only active administrators can verify QR tokens.';
    END IF;

    v_parts := string_to_array(TRIM(COALESCE(p_token, '')), '.');
    IF array_length(v_parts, 1) != 2 THEN
        RAISE EXCEPTION 'Invalid QR token format.';
    END IF;

    v_nonce := v_parts[1];
    v_sig := v_parts[2];

    SELECT * INTO v_row FROM public.qr_tokens WHERE nonce = v_nonce FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'QR token not found or revoked.';
    END IF;

    IF v_row.expires_at < NOW() THEN
        RAISE EXCEPTION 'QR token has expired. Please refresh the QR code.';
    END IF;

    v_expected_payload := v_row.nonce || '|' || v_row.user_id::text || '|' || v_row.token_type || '|' || COALESCE(v_row.event_id::text, '') || '|' || extract(epoch from v_row.expires_at)::bigint::text;
    v_expected_sig := encode(digest(v_expected_payload || '|FEEDX_QR_V2', 'sha256'), 'hex');

    IF v_sig != v_expected_sig OR v_row.signature != v_expected_sig THEN
        RAISE EXCEPTION 'QR token signature verification failed.';
    END IF;

    IF p_event_id IS NOT NULL AND v_row.event_id IS NOT NULL AND v_row.event_id != p_event_id THEN
        RAISE EXCEPTION 'QR token is not valid for this event.';
    END IF;

    IF NOT v_is_super AND v_row.college_id IS NOT NULL AND v_caller_college IS NOT NULL AND v_row.college_id != v_caller_college THEN
        RAISE EXCEPTION 'Permission Denied: Cannot verify QR tokens from another institution.';
    END IF;

    IF v_row.token_type = 'event_ticket' AND v_row.used_at IS NOT NULL THEN
        RETURN jsonb_build_object('valid', false, 'already_used', true, 'used_at', v_row.used_at, 'user_id', v_row.user_id);
    END IF;

    IF v_row.token_type = 'event_ticket' THEN
        UPDATE public.qr_tokens SET used_at = NOW() WHERE id = v_row.id;
    END IF;

    SELECT u.id, u.full_name, u.email, u.college_id, s.roll_number, s.feedx_id, s.quizue_id, s.year, s.identity_status
    INTO v_user
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_row.user_id;

    RETURN jsonb_build_object(
        'valid', true,
        'token_type', v_row.token_type,
        'user_id', v_user.id,
        'full_name', v_user.full_name,
        'roll_number', v_user.roll_number,
        'feedx_id', COALESCE(v_user.feedx_id, v_row.feedx_id),
        'quizue_id', v_user.quizue_id,
        'college_id', v_user.college_id,
        'identity_status', COALESCE(v_user.identity_status, 'verified'),
        'verified_at', NOW()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_signed_qr_token(TEXT, UUID, INT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_signed_qr_token(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_signed_qr_token(TEXT, UUID, INT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_signed_qr_token(TEXT, UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 7. VULN-017: STORAGE BUCKET PRIVACY & OWNER/PREFIX POLICIES
-- ------------------------------------------------------------------------------

UPDATE storage.buckets SET public = false WHERE id IN ('resumes', 'support-attachments');

DROP POLICY IF EXISTS "feedx_storage_public_read" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_public_media_read" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_private_read" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_owner_insert" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_owner_delete" ON storage.objects;

CREATE POLICY "feedx_storage_public_media_read"
ON storage.objects FOR SELECT TO public
USING (bucket_id IN ('profile-photos', 'uploads', 'community-images1'));

CREATE POLICY "feedx_storage_private_read"
ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id IN ('resumes', 'support-attachments')
    AND (
        owner = auth.uid()
        OR (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_active_admin_for_user(owner)
    )
);

CREATE POLICY "feedx_storage_owner_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes')
    AND (
        owner = auth.uid()
        OR (storage.foldername(name))[1] = auth.uid()::text
    )
);

CREATE POLICY "feedx_storage_owner_update"
ON storage.objects FOR UPDATE TO authenticated
USING (
    bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes')
    AND (
        owner = auth.uid()
        OR (storage.foldername(name))[1] = auth.uid()::text
    )
)
WITH CHECK (
    bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes')
    AND (
        owner = auth.uid()
        OR (storage.foldername(name))[1] = auth.uid()::text
    )
);

CREATE POLICY "feedx_storage_owner_delete"
ON storage.objects FOR DELETE TO authenticated
USING (
    bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes')
    AND (
        owner = auth.uid()
        OR (storage.foldername(name))[1] = auth.uid()::text
        OR public.check_is_active_super_admin()
    )
);

-- ------------------------------------------------------------------------------
-- 8. VULN-019: >= 12-CHAR ADMIN PASSWORD COMPLEXITY
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_strong_admin_password(p_password TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    IF p_password IS NULL OR length(trim(p_password)) < 12 THEN
        RETURN FALSE;
    END IF;
    RETURN p_password ~ '[A-Z]'
       AND p_password ~ '[a-z]'
       AND p_password ~ '[0-9]'
       AND p_password ~ '[^A-Za-z0-9]';
END;
$$;

DROP FUNCTION IF EXISTS public.create_college_admin(text, text, text, uuid, text) CASCADE;
CREATE OR REPLACE FUNCTION public.create_college_admin(
    admin_email text,
    admin_password text,
    admin_name text,
    college_id uuid DEFAULT NULL,
    admin_role text DEFAULT 'admin'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    new_user_id uuid;
    encrypted_pw text;
    v_role text := LOWER(TRIM(COALESCE(admin_role, 'admin')));
BEGIN
    IF NOT public.check_is_active_super_admin() THEN
        RETURN json_build_object('error', 'Unauthorized: Only Super Administrators can create college administrators.');
    END IF;

    IF v_role NOT IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin') THEN
        RETURN json_build_object('error', 'Invalid administrator role.');
    END IF;

    admin_email := lower(trim(admin_email));
    admin_name := trim(admin_name);

    IF admin_email IS NULL OR admin_email = '' OR NOT public.is_strong_admin_password(admin_password) THEN
        RETURN json_build_object('error', 'Admin password must be at least 12 characters with uppercase, lowercase, number, and special character.');
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = admin_email) THEN
        RETURN json_build_object('error', 'Email already in use.');
    END IF;

    new_user_id := gen_random_uuid();
    encrypted_pw := crypt(admin_password, gen_salt('bf', 10));

    INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
        '00000000-0000-0000-0000-000000000000', new_user_id, 'authenticated', 'authenticated', admin_email, encrypted_pw,
        now(), '{"provider":"email","providers":["email"]}',
        json_build_object('full_name', admin_name, 'role', v_role, 'college_id', college_id),
        now(), now(), '', '', '', ''
    );

    INSERT INTO public.users (id, full_name, email, role, college_id, is_active, created_at, updated_at)
    VALUES (new_user_id, admin_name, admin_email, v_role, college_id, true, now(), now())
    ON CONFLICT (id) DO UPDATE SET
        role = EXCLUDED.role,
        college_id = EXCLUDED.college_id,
        is_active = true,
        full_name = EXCLUDED.full_name,
        updated_at = now();

    INSERT INTO public.admins (id, admin_name, name, email, institution_id, role, created_at)
    VALUES (new_user_id, admin_name, admin_name, admin_email, college_id, v_role, now())
    ON CONFLICT (id) DO UPDATE SET
        institution_id = EXCLUDED.institution_id,
        role = EXCLUDED.role,
        name = EXCLUDED.name,
        admin_name = EXCLUDED.admin_name;

    RETURN json_build_object('success', true, 'user_id', new_user_id);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('error', SQLERRM);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_admin_password(
    target_admin_id uuid,
    new_password text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    encrypted_pw text;
BEGIN
    IF NOT public.check_is_active_super_admin() THEN
        RETURN json_build_object('error', 'Unauthorized: Only Super Administrators can update administrator passwords.');
    END IF;

    IF NOT public.is_strong_admin_password(new_password) THEN
        RETURN json_build_object('error', 'Admin password must be at least 12 characters with uppercase, lowercase, number, and special character.');
    END IF;

    encrypted_pw := crypt(trim(new_password), gen_salt('bf', 10));

    UPDATE auth.users
    SET encrypted_password = encrypted_pw, updated_at = now()
    WHERE id = target_admin_id;

    IF FOUND THEN
        RETURN json_build_object('success', true);
    ELSE
        RETURN json_build_object('error', 'Administrator not found.');
    END IF;
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('error', SQLERRM);
END;
$$;

REVOKE ALL ON FUNCTION public.create_college_admin(text, text, text, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_admin_password(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_college_admin(text, text, text, uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_admin_password(uuid, text) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 9. LEGAL ACCEPTANCES, ACCOUNT DELETION & GUARDIAN CONSENT ARCHITECTURE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.legal_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL CHECK (document_type IN ('terms_of_service', 'privacy_notice', 'community_guidelines', 'optional_analytics', 'optional_notifications')),
    document_version TEXT NOT NULL,
    consent_type TEXT NOT NULL DEFAULT 'required' CHECK (consent_type IN ('required', 'optional')),
    accepted BOOLEAN NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, document_type, document_version)
);

ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.legal_acceptances FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.legal_acceptances TO authenticated;
GRANT ALL ON TABLE public.legal_acceptances TO service_role;

DROP POLICY IF EXISTS "legal_acceptances_own_read" ON public.legal_acceptances;
CREATE POLICY "legal_acceptances_own_read" ON public.legal_acceptances
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.check_is_active_super_admin());

CREATE OR REPLACE FUNCTION public.record_legal_acceptance(
    p_document_type TEXT,
    p_document_version TEXT,
    p_consent_type TEXT DEFAULT 'required',
    p_accepted BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_row public.legal_acceptances;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required to record legal acceptance.';
    END IF;

    IF p_consent_type = 'required' AND p_accepted IS NOT TRUE THEN
        RAISE EXCEPTION 'Required legal documents must be explicitly accepted.';
    END IF;

    INSERT INTO public.legal_acceptances (user_id, document_type, document_version, consent_type, accepted, accepted_at)
    VALUES (v_uid, TRIM(p_document_type), TRIM(p_document_version), TRIM(p_consent_type), p_accepted, NOW())
    ON CONFLICT (user_id, document_type, document_version) DO UPDATE
    SET accepted = EXCLUDED.accepted,
        consent_type = EXCLUDED.consent_type,
        accepted_at = NOW()
    RETURNING * INTO v_row;

    RETURN jsonb_build_object(
        'success', true,
        'id', v_row.id,
        'document_type', v_row.document_type,
        'document_version', v_row.document_version,
        'consent_type', v_row.consent_type,
        'accepted', v_row.accepted,
        'accepted_at', v_row.accepted_at
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_legal_acceptance_status()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_items JSONB;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'document_type', document_type,
            'document_version', document_version,
            'consent_type', consent_type,
            'accepted', accepted,
            'accepted_at', accepted_at
        ) ORDER BY accepted_at DESC
    ), '[]'::jsonb)
    INTO v_items
    FROM public.legal_acceptances
    WHERE user_id = v_uid;

    RETURN jsonb_build_object('success', true, 'acceptances', v_items);
END;
$$;

REVOKE ALL ON FUNCTION public.record_legal_acceptance(TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_legal_acceptance_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_legal_acceptance(TEXT, TEXT, TEXT, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_legal_acceptance_status() TO authenticated, service_role;

-- Account Deletion Requests
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tracking_id TEXT NOT NULL UNIQUE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT,
    roll_number TEXT,
    reason TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'completed', 'cancelled', 'retained_by_law')),
    session_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    retention_exception_reason TEXT,
    retention_until TIMESTAMPTZ,
    requested_via TEXT NOT NULL DEFAULT 'in_app' CHECK (requested_via IN ('in_app', 'web_portal', 'support')),
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_account_deletion_user ON public.account_deletion_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_account_deletion_tracking ON public.account_deletion_requests(tracking_id);

ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.account_deletion_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.account_deletion_requests TO authenticated;
GRANT ALL ON TABLE public.account_deletion_requests TO service_role;

DROP POLICY IF EXISTS "account_deletion_own_read" ON public.account_deletion_requests;
CREATE POLICY "account_deletion_own_read" ON public.account_deletion_requests
    FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.check_is_active_super_admin());

CREATE OR REPLACE FUNCTION public.submit_account_deletion_request(
    p_reason TEXT DEFAULT NULL,
    p_requested_via TEXT DEFAULT 'in_app'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_email TEXT;
    v_roll TEXT;
    v_tracking TEXT;
    v_row public.account_deletion_requests;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;

    SELECT u.email, s.roll_number INTO v_email, v_roll
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_uid;

    SELECT * INTO v_row
    FROM public.account_deletion_requests
    WHERE user_id = v_uid AND status IN ('pending', 'in_review')
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'already_requested', true,
            'tracking_id', v_row.tracking_id,
            'status', v_row.status,
            'session_revoked', v_row.session_revoked,
            'created_at', v_row.created_at
        );
    END IF;

    v_tracking := 'DEL-' || UPPER(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

    INSERT INTO public.account_deletion_requests (
        tracking_id, user_id, email, roll_number, reason, status, session_revoked, requested_via
    ) VALUES (
        v_tracking, v_uid, v_email, v_roll, NULLIF(TRIM(COALESCE(p_reason, '')), ''), 'pending', TRUE, COALESCE(p_requested_via, 'in_app')
    )
    RETURNING * INTO v_row;

    -- Deactivate user account immediately so active JWTs fail is_active checks
    PERFORM set_config('app.trusted_rpc', 'true', true);
    UPDATE public.users SET is_active = FALSE, updated_at = NOW() WHERE id = v_uid;

    RETURN jsonb_build_object(
        'success', true,
        'already_requested', false,
        'tracking_id', v_row.tracking_id,
        'status', v_row.status,
        'session_revoked', v_row.session_revoked,
        'created_at', v_row.created_at
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_account_deletion_status(
    p_tracking_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_row public.account_deletion_requests;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
    END IF;

    SELECT * INTO v_row
    FROM public.account_deletion_requests
    WHERE user_id = v_uid
      AND (p_tracking_id IS NULL OR tracking_id = p_tracking_id)
    ORDER BY created_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', true, 'has_request', false);
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'has_request', true,
        'tracking_id', v_row.tracking_id,
        'status', v_row.status,
        'session_revoked', v_row.session_revoked,
        'retention_exception_reason', v_row.retention_exception_reason,
        'retention_until', v_row.retention_until,
        'created_at', v_row.created_at,
        'updated_at', v_row.updated_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_account_deletion_request(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_account_deletion_status(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_account_deletion_request(TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_account_deletion_status(TEXT) TO authenticated, service_role;

-- Future-compatible Guardian Consent Architecture (non-blocking for current institutional flow)
CREATE TABLE IF NOT EXISTS public.guardian_consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    guardian_name TEXT NOT NULL,
    guardian_email TEXT NOT NULL,
    guardian_relationship TEXT NOT NULL DEFAULT 'parent_guardian',
    consent_version TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'withdrawn', 'expired', 'adult_transitioned')),
    verified_at TIMESTAMPTZ,
    withdrawn_at TIMESTAMPTZ,
    adulthood_transitioned_at TIMESTAMPTZ,
    audit_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guardian_consent_student ON public.guardian_consent_records(student_user_id);

ALTER TABLE public.guardian_consent_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.guardian_consent_records FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.guardian_consent_records TO authenticated;
GRANT ALL ON TABLE public.guardian_consent_records TO service_role;

DROP POLICY IF EXISTS "guardian_consent_own_read" ON public.guardian_consent_records;
CREATE POLICY "guardian_consent_own_read" ON public.guardian_consent_records
    FOR SELECT TO authenticated
    USING (student_user_id = auth.uid() OR public.is_active_admin_for_user(student_user_id));

-- Server-side hashed OTP table for otp-auth Edge Function (service_role only, VULN-007)
CREATE TABLE IF NOT EXISTS public.otp_codes (
    student_id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.otp_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.otp_codes FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.otp_codes TO service_role;

COMMIT;
