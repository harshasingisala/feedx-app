-- ==============================================================================
-- FEEDX PROJECT FORTRESS — SEC-17 ADVERSARIAL REVIEW REMEDIATIONS
-- Migration: 20261210b_fortress_sec17_remediations.sql
-- Closes CRIT-01, CRIT-02, HIGH-01..07, MOD-01..08, LOW-01..04
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. ADD MISSING OPPORTUNITY COLUMNS FOR SERVER-VALIDATED INTERNSHIPS (HIGH-05)
-- ------------------------------------------------------------------------------
ALTER TABLE public.internships ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;
ALTER TABLE public.internships ADD COLUMN IF NOT EXISTS apply_link TEXT;

-- ------------------------------------------------------------------------------
-- 2. LOCK DOWN DIRECT STORAGE OBJECT WRITES TO SECURE-UPLOAD GATEWAY (CRIT-02, MOD-02)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "feedx_storage_owner_insert" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_owner_update" ON storage.objects;
DROP POLICY IF EXISTS "feedx_storage_private_read" ON storage.objects;

CREATE POLICY "feedx_storage_private_read"
ON storage.objects FOR SELECT TO authenticated
USING (
    bucket_id IN ('resumes', 'support-attachments', 'identity-media')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_active_admin_for_user(owner)
        OR (
            (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            AND public.is_active_admin_for_user(((storage.foldername(name))[1])::uuid)
        )
    )
);

-- ------------------------------------------------------------------------------
-- 3. LOCK DOWN DAILY CHALLENGES ANSWER COLUMN & STUDENT ROADMAP WRITES (CRIT-01)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    v_cols TEXT;
BEGIN
    IF to_regclass('public.daily_challenges') IS NOT NULL THEN
        REVOKE SELECT ON TABLE public.daily_challenges FROM PUBLIC, anon, authenticated;
        SELECT string_agg(quote_ident(column_name), ', ')
        INTO v_cols
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'daily_challenges'
          AND column_name NOT IN ('correct_answer', 'explanation');

        IF v_cols IS NOT NULL THEN
            EXECUTE format('GRANT SELECT (%s) ON TABLE public.daily_challenges TO authenticated', v_cols);
        END IF;
        GRANT INSERT, UPDATE, DELETE ON TABLE public.daily_challenges TO authenticated;
        GRANT ALL ON TABLE public.daily_challenges TO service_role;
    END IF;

    IF to_regclass('public.student_roadmap_progress') IS NOT NULL THEN
        DROP POLICY IF EXISTS "student_roadmap_progress_own_write" ON public.student_roadmap_progress;
        REVOKE INSERT, UPDATE, DELETE ON TABLE public.student_roadmap_progress FROM PUBLIC, anon, authenticated;
        GRANT SELECT ON TABLE public.student_roadmap_progress TO authenticated;
        GRANT ALL ON TABLE public.student_roadmap_progress TO service_role;
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_admin_daily_challenges()
RETURNS SETOF public.daily_challenges
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NOT public.check_is_active_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Super Administrator privileges required.';
    END IF;

    RETURN QUERY
    SELECT * FROM public.daily_challenges
    ORDER BY created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_daily_challenges() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_daily_challenges() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.record_roadmap_step_completion(
    p_career_id TEXT,
    p_step_index INT,
    p_reference_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_career TEXT := LEFT(TRIM(COALESCE(p_career_id, '')), 80);
    v_ref TEXT;
    v_existing RECORD;
    v_tasks JSONB;
BEGIN
    IF NOT public.is_active_authenticated_user() OR v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Active authenticated student session required.';
    END IF;

    IF v_career = '' OR p_step_index IS NULL OR p_step_index < 0 OR p_step_index > 50 THEN
        RAISE EXCEPTION 'Invalid roadmap step parameters.';
    END IF;

    v_ref := COALESCE(NULLIF(TRIM(p_reference_id), ''), 'roadmap_' || v_career || '_' || v_uid::text || '_' || CURRENT_DATE::text);

    IF to_regclass('public.career_roles') IS NOT NULL THEN
        INSERT INTO public.career_roles (id, title)
        VALUES (v_career, INITCAP(REPLACE(v_career, '-', ' ')))
        ON CONFLICT (id) DO NOTHING;
    END IF;

    SELECT * INTO v_existing
    FROM public.student_roadmap_progress
    WHERE user_id = v_uid AND career_role_id = v_career
    FOR UPDATE;

    IF NOT FOUND THEN
        v_tasks := jsonb_build_array(v_ref);
        INSERT INTO public.student_roadmap_progress (
            user_id, career_role_id, completed_phase_ids, completed_task_ids, overall_progress, current_score, readiness_score, updated_at
        ) VALUES (
            v_uid, v_career, '[]'::jsonb, v_tasks, 10, 10, 10, NOW()
        );
    ELSE
        v_tasks := COALESCE(v_existing.completed_task_ids, '[]'::jsonb);
        IF NOT (v_tasks ? v_ref) THEN
            v_tasks := v_tasks || jsonb_build_array(v_ref);
            UPDATE public.student_roadmap_progress
            SET completed_task_ids = v_tasks,
                overall_progress = LEAST(100, COALESCE(overall_progress, 0) + 5),
                current_score = LEAST(100, COALESCE(current_score, 0) + 5),
                readiness_score = LEAST(100, COALESCE(readiness_score, 0) + 5),
                updated_at = NOW()
            WHERE id = v_existing.id;
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true, 'reference_id', v_ref);
END;
$$;

REVOKE ALL ON FUNCTION public.record_roadmap_step_completion(TEXT, INT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_roadmap_step_completion(TEXT, INT, TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. CANONICALIZED, ANTI-ALIAS-REPLAY REWARD ENGINE & WALLET SSOT (CRIT-01, MOD-04, MOD-05)
-- ------------------------------------------------------------------------------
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
    v_canonical_type VARCHAR(50);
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
    v_eligible BOOLEAN := FALSE;
    v_rl JSONB;
BEGIN
    IF v_caller_uid IS NULL OR (v_caller_uid != p_student_id AND NOT public.is_active_admin_for_user(p_student_id)) THEN
        RAISE EXCEPTION 'Unauthorized: You can only claim activity rewards for your own account.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users WHERE id = v_caller_uid AND COALESCE(is_active, TRUE) = TRUE
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Account is suspended or inactive.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users WHERE id = p_student_id AND COALESCE(is_active, TRUE) = TRUE
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Target student account is suspended or inactive.';
    END IF;

    v_rl := public.check_rate_limit('rpc:award:' || p_student_id::text, 60, 600);
    IF COALESCE((v_rl ->> 'allowed')::boolean, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Rate limit exceeded for reward claims. Retry after % seconds.', COALESCE(v_rl ->> 'retry_after_seconds', '60');
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('award_' || p_student_id::text));

    -- Canonicalize activity_type FIRST so synonyms share one idempotency & daily-cap bucket!
    IF p_activity_type IN ('home_daily_quick_learn', 'daily_mission_quick_learn', 'daily_quick_learn') THEN
        v_canonical_type := 'daily_quick_learn';
        v_tokens_reward := 50;
        v_daily_cap := 1;
    ELSIF p_activity_type IN ('home_daily_quiz', 'daily_mission_quiz', 'daily_quiz', 'daily_task_quiz') THEN
        v_canonical_type := 'daily_quiz';
        v_tokens_reward := 50;
        v_daily_cap := 1;
    ELSIF p_activity_type IN ('explore_quick_learn', 'quick_learn', 'lesson_completed') THEN
        v_canonical_type := 'quick_learn';
        v_tokens_reward := 10;
        v_daily_cap := 10;
    ELSIF p_activity_type = 'resource_read' THEN
        v_canonical_type := 'resource_read';
        v_tokens_reward := 10;
        v_daily_cap := 10;
    ELSIF p_activity_type IN ('explore_quiz', 'quick_quiz', 'quiz_completed') THEN
        v_canonical_type := 'explore_quiz';
        v_tokens_reward := 15;
        v_daily_cap := 10;
    ELSIF p_activity_type IN ('daily_login', 'streak_checkin', 'daily_checkin', 'home_daily_streak') THEN
        v_canonical_type := 'daily_login';
        v_tokens_reward := 10;
        v_daily_cap := 1;
    ELSIF p_activity_type IN ('roadmap_task', 'roadmap_completed', 'roadmap', 'phase_completed', 'home_daily_roadmap') THEN
        v_canonical_type := 'roadmap_completed';
        v_tokens_reward := 40;
        v_daily_cap := 5;
    ELSIF p_activity_type IN ('daily_task', 'daily_mission') THEN
        v_canonical_type := 'daily_task';
        v_tokens_reward := 50;
        v_daily_cap := 2;
    ELSIF p_activity_type = 'poll_voted' THEN
        v_canonical_type := 'poll_voted';
        v_tokens_reward := 5;
        v_daily_cap := 5;
    ELSIF p_activity_type = 'daily_challenge' THEN
        v_canonical_type := 'daily_challenge';
        v_tokens_reward := 20;
        v_daily_cap := 3;
    ELSE
        RAISE EXCEPTION 'Invalid or unsupported activity_type: %', p_activity_type;
    END IF;

    v_ref_id := NULLIF(TRIM(COALESCE(p_reference_id, '')), '');
    IF v_ref_id IS NULL THEN
        v_ref_id := v_canonical_type || '_' || CURRENT_DATE::text;
    END IF;

    -- Idempotency check across canonical type AND raw reference_id for quiz/lesson/challenge objects
    IF EXISTS (
        SELECT 1 FROM public.reward_transactions
        WHERE (user_id = p_student_id OR student_id = p_student_id)
          AND (
              (source_type IN (v_canonical_type, p_activity_type) AND source_id = v_ref_id)
              OR (v_canonical_type IN ('daily_quiz', 'explore_quiz', 'daily_quick_learn', 'quick_learn', 'daily_challenge', 'poll_voted') AND source_id = v_ref_id)
          )
    ) THEN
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

    -- AUTHORITATIVE BACKEND ACTIVITY ELIGIBILITY VERIFICATION (SEC-03)
    IF v_canonical_type = 'daily_quiz' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.daily_quiz_attempts dqa
            JOIN public.daily_quizzes dq ON dq.id = dqa.quiz_id
            WHERE (dqa.user_id = p_student_id OR dqa.student_id = p_student_id)
              AND dqa.status = 'COMPLETED'
              AND (dqa.id::text = v_ref_id OR dqa.quiz_id::text = v_ref_id)
              AND NOT EXISTS (
                  SELECT 1 FROM public.reward_transactions rt
                  WHERE (rt.user_id = p_student_id OR rt.student_id = p_student_id)
                    AND rt.source_id IN (dqa.id::text, dqa.quiz_id::text)
              )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed daily quiz attempt not found or already rewarded for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type = 'explore_quiz' THEN
        SELECT (
            EXISTS (
                SELECT 1 FROM public.daily_quiz_attempts dqa
                WHERE (dqa.user_id = p_student_id OR dqa.student_id = p_student_id)
                  AND dqa.status = 'COMPLETED'
                  AND (dqa.id::text = v_ref_id OR dqa.quiz_id::text = v_ref_id)
                  AND NOT EXISTS (
                      SELECT 1 FROM public.reward_transactions rt
                      WHERE (rt.user_id = p_student_id OR rt.student_id = p_student_id)
                        AND rt.source_id IN (dqa.id::text, dqa.quiz_id::text)
                  )
            )
            OR EXISTS (
                SELECT 1 FROM public.explore_quiz_attempts eqa
                WHERE eqa.user_id = p_student_id
                  AND (eqa.id::text = v_ref_id OR eqa.quiz_id::text = v_ref_id)
                  AND NOT EXISTS (
                      SELECT 1 FROM public.reward_transactions rt
                      WHERE (rt.user_id = p_student_id OR rt.student_id = p_student_id)
                        AND rt.source_id IN (eqa.id::text, eqa.quiz_id::text)
                  )
            )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed quiz attempt not found or already rewarded for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type IN ('daily_quick_learn', 'quick_learn') THEN
        SELECT EXISTS (
            SELECT 1 FROM public.student_lesson_progress slp
            LEFT JOIN public.quick_learn_lessons qll ON qll.id = slp.lesson_id
            WHERE slp.user_id = p_student_id
              AND slp.completed = TRUE
              AND (slp.lesson_id::text = v_ref_id OR slp.id::text = v_ref_id OR qll.slug = v_ref_id)
              AND NOT EXISTS (
                  SELECT 1 FROM public.reward_transactions rt
                  WHERE (rt.user_id = p_student_id OR rt.student_id = p_student_id)
                    AND rt.source_id IN (slp.lesson_id::text, slp.id::text, COALESCE(qll.slug, ''))
              )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed Quick Learn lesson not found or already rewarded for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type = 'resource_read' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.resources r WHERE r.id::text = v_ref_id
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Valid academic resource not found for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type = 'poll_voted' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.poll_votes pv
            WHERE pv.student_id = p_student_id
              AND (pv.poll_id::text = v_ref_id OR pv.id::text = v_ref_id)
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Poll vote record not found for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type = 'roadmap_completed' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.student_roadmap_progress srp
            WHERE srp.user_id = p_student_id
              AND (
                  COALESCE(srp.completed_phase_ids, '[]'::jsonb) ? v_ref_id
                  OR COALESCE(srp.completed_task_ids, '[]'::jsonb) ? v_ref_id
              )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Authoritative roadmap step completion not found for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type = 'daily_challenge' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.daily_challenge_attempts dca
            WHERE (dca.user_id = p_student_id OR dca.student_id = p_student_id)
              AND dca.is_correct = TRUE
              AND (dca.challenge_id::text = v_ref_id OR dca.id::text = v_ref_id)
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Correct daily challenge attempt not found for reference %.', v_ref_id;
        END IF;

    ELSIF v_canonical_type = 'daily_task' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.daily_task_completions dtc
            WHERE (dtc.user_id = p_student_id OR dtc.student_id = p_student_id)
              AND (dtc.task_id = v_ref_id OR dtc.id::text = v_ref_id)
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Authoritative daily task completion not found for reference %.', v_ref_id;
        END IF;
    END IF;

    -- Enforce per-canonical-activity daily cap & global 250-token daily cap
    SELECT COUNT(*) INTO v_today_count
    FROM public.reward_transactions
    WHERE (user_id = p_student_id OR student_id = p_student_id)
      AND source_type = v_canonical_type
      AND created_at >= CURRENT_DATE::timestamptz;

    IF v_today_count >= v_daily_cap THEN
        RAISE EXCEPTION 'Daily limit reached for activity %.', v_canonical_type;
    END IF;

    SELECT COALESCE(SUM(points), 0) INTO v_today_tokens
    FROM public.reward_transactions
    WHERE (user_id = p_student_id OR student_id = p_student_id)
      AND created_at >= CURRENT_DATE::timestamptz;

    IF v_today_tokens + v_tokens_reward > 250 THEN
        RAISE EXCEPTION 'Daily maximum Task Token earning cap reached.';
    END IF;

    INSERT INTO public.reward_transactions (user_id, student_id, source_type, source_id, coins, points)
    VALUES (p_student_id, p_student_id, v_canonical_type, v_ref_id, 0, v_tokens_reward);

    INSERT INTO public.coin_transactions (student_id, user_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, p_student_id, v_tokens_reward, v_canonical_type, v_ref_id, 'Earned +' || v_tokens_reward || ' Task Tokens');

    INSERT INTO public.fx_transactions (user_id, amount, source_type, source_id, description)
    VALUES (p_student_id, v_tokens_reward, v_canonical_type, v_ref_id, 'Earned +' || v_tokens_reward || ' Task Tokens');

    INSERT INTO public.student_wallets (student_id, gold_coins, tokens, total_earned, updated_at)
    VALUES (p_student_id, 0, v_tokens_reward, v_tokens_reward, NOW())
    ON CONFLICT (student_id) DO UPDATE
    SET tokens = COALESCE(public.student_wallets.tokens, 0) + v_tokens_reward,
        total_earned = COALESCE(public.student_wallets.total_earned, 0) + v_tokens_reward,
        updated_at = NOW();

    SELECT gold_coins, tokens INTO v_new_coins, v_new_xp
    FROM public.student_wallets
    WHERE student_id = p_student_id;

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
    VALUES (p_student_id, v_new_xp, v_curr_streak, v_longest_streak, v_total_active, CURRENT_DATE, NOW())
    ON CONFLICT (student_id) DO UPDATE
    SET xp_points = v_new_xp,
        current_streak = v_curr_streak,
        longest_streak = v_longest_streak,
        total_active_days = v_total_active,
        last_active_date = CURRENT_DATE,
        updated_at = NOW();

    RETURN jsonb_build_object(
        'success', true,
        'already_completed', false,
        'already_earned', false,
        'activity_type', v_canonical_type,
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

-- Never trust client p_is_daily flag in submit_daily_quiz_attempt
CREATE OR REPLACE FUNCTION public.submit_daily_quiz_attempt(
    p_attempt_id UUID,
    p_is_daily BOOLEAN DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_quiz_id UUID;
    v_owner_id UUID;
    v_correct_count INT := 0;
    v_total_q INT := 0;
    v_ans_count INT := 0;
    v_status VARCHAR(20);
    v_act_type VARCHAR(50);
    v_is_daily_quiz BOOLEAN := FALSE;
    v_award_res JSONB;
BEGIN
    IF NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: Active authenticated account required.';
    END IF;

    SELECT quiz_id, COALESCE(user_id, student_id), status
    INTO v_quiz_id, v_owner_id, v_status
    FROM public.daily_quiz_attempts
    WHERE id = p_attempt_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Quiz attempt not found.';
    END IF;

    IF v_owner_id != v_uid THEN
        RAISE EXCEPTION 'Forbidden: You can only submit your own quiz attempt.';
    END IF;

    -- Derive strictly from authoritative daily_quizzes table; ignore client p_is_daily!
    SELECT EXISTS (SELECT 1 FROM public.daily_quizzes WHERE id = v_quiz_id) INTO v_is_daily_quiz;
    v_act_type := CASE WHEN v_is_daily_quiz THEN 'daily_quiz' ELSE 'explore_quiz' END;

    SELECT COUNT(*) INTO v_total_q FROM public.daily_quiz_questions WHERE quiz_id = v_quiz_id;
    IF v_total_q = 0 THEN
        SELECT COUNT(*) INTO v_total_q FROM public.explore_quiz_questions WHERE quiz_id = v_quiz_id;
    END IF;
    v_total_q := GREATEST(v_total_q, 1);

    IF v_status = 'COMPLETED' THEN
        SELECT COALESCE(score, 0) INTO v_correct_count FROM public.daily_quiz_attempts WHERE id = p_attempt_id;
        RETURN jsonb_build_object(
            'success', true,
            'already_completed', true,
            'already_earned', true,
            'score', v_correct_count,
            'total', v_total_q,
            'tokens_awarded', 0,
            'coins_awarded', 0
        );
    END IF;

    SELECT COUNT(*) INTO v_ans_count FROM public.daily_quiz_answers WHERE attempt_id = p_attempt_id;
    IF v_ans_count = 0 THEN
        RAISE EXCEPTION 'Cannot submit an empty quiz attempt without answers.';
    END IF;

    SELECT COUNT(*) INTO v_correct_count
    FROM public.daily_quiz_answers a
    JOIN public.daily_quiz_questions q ON q.id = a.question_id
    WHERE a.attempt_id = p_attempt_id
      AND UPPER(TRIM(a.selected_option)) = UPPER(TRIM(q.correct_option));

    IF v_correct_count = 0 THEN
        SELECT COUNT(*) INTO v_correct_count
        FROM public.daily_quiz_answers a
        JOIN public.explore_quiz_questions eq ON eq.id = a.question_id
        WHERE a.attempt_id = p_attempt_id
          AND UPPER(TRIM(a.selected_option)) = UPPER(TRIM(eq.correct_option));
    END IF;

    UPDATE public.daily_quiz_attempts
    SET status = 'COMPLETED',
        score = v_correct_count,
        current_question = v_total_q,
        completed_at = NOW(),
        coins_awarded = CASE WHEN v_act_type = 'daily_quiz' THEN 50 ELSE 15 END,
        updated_at = NOW()
    WHERE id = p_attempt_id;

    v_award_res := public.award_student_activity(v_owner_id, v_act_type, 0, 0, p_attempt_id::text);

    RETURN jsonb_build_object(
        'success', true,
        'already_completed', false,
        'already_earned', COALESCE((v_award_res ->> 'already_earned')::boolean, false),
        'score', v_correct_count,
        'total', v_total_q,
        'tokens_awarded', COALESCE((v_award_res ->> 'tokens_awarded')::int, 0),
        'coins_awarded', 0,
        'award_details', v_award_res
    );
END;
$$;

-- Prevent answer-leak oracle on wrong guess & enforce attempt limit in submit_daily_challenge
CREATE OR REPLACE FUNCTION public.submit_daily_challenge(
    p_challenge_id uuid,
    p_user_id uuid,
    p_selected_answer text
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_correct_ans TEXT;
    v_explanation TEXT;
    v_xp_reward INT := 20;
    v_is_correct BOOLEAN := FALSE;
    v_already_completed BOOLEAN := FALSE;
    v_attempt_count INT := 0;
    v_award_res JSONB;
BEGIN
    IF v_uid IS NULL OR v_uid != p_user_id OR NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: You can only submit challenges for your own active account.';
    END IF;

    SELECT correct_answer, explanation, xp_reward
    INTO v_correct_ans, v_explanation, v_xp_reward
    FROM public.daily_challenges
    WHERE id = p_challenge_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Daily challenge not found.';
    END IF;

    SELECT COUNT(*), BOOL_OR(COALESCE(is_correct, FALSE))
    INTO v_attempt_count, v_already_completed
    FROM public.daily_challenge_attempts
    WHERE (user_id = p_user_id OR student_id = p_user_id)
      AND challenge_id = p_challenge_id;

    v_already_completed := COALESCE(v_already_completed, FALSE);

    IF NOT v_already_completed AND v_attempt_count >= 2 THEN
        RAISE EXCEPTION 'Maximum attempts reached for this daily challenge.';
    END IF;

    v_is_correct := LOWER(TRIM(COALESCE(v_correct_ans, ''))) = LOWER(TRIM(COALESCE(p_selected_answer, '')));

    INSERT INTO public.daily_challenge_attempts (user_id, student_id, challenge_id, selected_answer, score, is_correct, xp_earned)
    VALUES (p_user_id, p_user_id, p_challenge_id, LEFT(TRIM(COALESCE(p_selected_answer, '')), 500), CASE WHEN v_is_correct THEN 100 ELSE 0 END, v_is_correct, CASE WHEN v_is_correct AND NOT v_already_completed THEN 20 ELSE 0 END);

    IF v_is_correct AND NOT v_already_completed THEN
        v_award_res := public.award_student_activity(p_user_id, 'daily_challenge', 0, 20, p_challenge_id::text);
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'is_correct', v_is_correct,
        'already_completed', v_already_completed,
        'already_earned', v_already_completed,
        'score', CASE WHEN v_is_correct THEN 100 ELSE 0 END,
        'xp_earned', CASE WHEN v_is_correct AND NOT v_already_completed THEN 20 ELSE 0 END,
        'correct_answer', CASE WHEN v_is_correct THEN v_correct_ans ELSE NULL END,
        'explanation', CASE WHEN v_is_correct THEN COALESCE(v_explanation, 'Correct challenge solution.') ELSE 'Incorrect answer. Review the topic and try again.' END
    );
END;
$$;

-- Use student_wallets.tokens as SSOT in convert_tokens_to_gold_coins & reset app.trusted_rpc
CREATE OR REPLACE FUNCTION public.convert_tokens_to_gold_coins(p_student_id uuid, p_tokens_to_convert integer)
RETURNS jsonb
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
    v_rl JSONB;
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

    v_rl := public.check_rate_limit('rpc:convert:' || p_student_id::text, 20, 600);
    IF COALESCE((v_rl ->> 'allowed')::boolean, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Rate limit exceeded for token conversions.';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('award_' || p_student_id::text));

    INSERT INTO public.student_wallets (student_id, gold_coins, tokens, total_earned)
    VALUES (p_student_id, 0, 0, 0)
    ON CONFLICT (student_id) DO NOTHING;

    INSERT INTO public.daily_streaks (student_id, current_streak, longest_streak, xp_points)
    VALUES (p_student_id, 0, 0, 0)
    ON CONFLICT (student_id) DO NOTHING;

    SELECT COALESCE(gold_coins, 0), COALESCE(tokens, 0)
    INTO v_current_coins, v_available_tokens
    FROM public.student_wallets
    WHERE student_id = p_student_id
    FOR UPDATE;

    IF v_available_tokens < 1000 THEN
        RAISE EXCEPTION 'Insufficient Task Tokens. Need at least 1,000 tokens.';
    END IF;

    IF p_tokens_to_convert > v_available_tokens THEN
        RAISE EXCEPTION 'Cannot convert % tokens: you only have % tokens available.', p_tokens_to_convert, v_available_tokens;
    END IF;

    v_coins_to_award := FLOOR(p_tokens_to_convert / 1000);
    v_used_tokens := v_coins_to_award * 1000;
    v_remaining_tokens := v_available_tokens - v_used_tokens;

    UPDATE public.student_wallets
    SET gold_coins = COALESCE(gold_coins, 0) + v_coins_to_award,
        tokens = v_remaining_tokens,
        updated_at = NOW()
    WHERE student_id = p_student_id;

    UPDATE public.daily_streaks
    SET xp_points = v_remaining_tokens,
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

    PERFORM set_config('app.trusted_rpc', 'false', true);

    INSERT INTO public.coin_transactions (student_id, user_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, p_student_id, v_coins_to_award, 'token_conversion', 'conv_' || gen_random_uuid()::text, 'Converted ' || v_used_tokens::text || ' Task Tokens for ' || v_coins_to_award::text || ' Gold Coin(s)');

    RETURN jsonb_build_object(
        'success', true,
        'tokens_converted', v_used_tokens,
        'coins_awarded', v_coins_to_award,
        'new_tokens', v_remaining_tokens,
        'new_coins', v_current_coins + v_coins_to_award
    );
END;
$$;

-- Validate v_coin_cost > 0 & reset app.trusted_rpc in redeem_reward
CREATE OR REPLACE FUNCTION public.redeem_reward(p_student_id uuid, p_reward_id uuid)
RETURNS jsonb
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
    v_rl JSONB;
BEGIN
    IF v_caller_uid IS NULL OR v_caller_uid != p_student_id THEN
        RAISE EXCEPTION 'Unauthorized: You can only redeem rewards for your own account.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.users WHERE id = v_caller_uid AND COALESCE(is_active, TRUE) = TRUE
    ) THEN
        RAISE EXCEPTION 'Unauthorized: Account is suspended or inactive.';
    END IF;

    v_rl := public.check_rate_limit('rpc:redeem:' || p_student_id::text, 15, 600);
    IF COALESCE((v_rl ->> 'allowed')::boolean, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Rate limit exceeded for reward redemptions.';
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('award_' || p_student_id::text));

    SELECT coin_cost, stock, title, category INTO v_coin_cost, v_stock, v_title, v_category
    FROM public.reward_catalog
    WHERE id = p_reward_id AND is_active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reward item not found or currently unavailable.';
    END IF;

    IF v_coin_cost IS NULL OR v_coin_cost <= 0 THEN
        RAISE EXCEPTION 'Invalid reward catalog cost configuration.';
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
        total_redeemed = COALESCE(total_redeemed, 0) + v_coin_cost,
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

    PERFORM set_config('app.trusted_rpc', 'false', true);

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

    INSERT INTO public.coin_transactions (student_id, user_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, p_student_id, -v_coin_cost, 'redemption', v_redemption_id::text, 'Redeemed digital reward: ' || v_title);

    RETURN jsonb_build_object(
        'success', true,
        'redemption_id', v_redemption_id,
        'coins_spent', v_coin_cost,
        'reward_title', v_title,
        'certificate_id', v_cert_id
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. HARDEN QR VERIFICATION, EVENT REGISTRATION, PRIVILEGED TRIGGERS & ANON SUGGESTIONS (HIGH-04, HIGH-06, MOD-03)
-- ------------------------------------------------------------------------------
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
    v_secret TEXT;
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

    SELECT secret_hex INTO v_secret FROM public.internal_signing_keys WHERE key_name = 'qr_hmac_v1';
    v_expected_payload := v_row.nonce || '|' || v_row.user_id::text || '|' || v_row.token_type || '|' || COALESCE(v_row.event_id::text, '') || '|' || extract(epoch from v_row.expires_at)::bigint::text;
    v_expected_sig := encode(hmac(convert_to(v_expected_payload, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex');

    IF v_sig != v_expected_sig OR v_row.signature != v_expected_sig THEN
        RAISE EXCEPTION 'QR token signature verification failed.';
    END IF;

    -- Prevent student_id QR from being used as an event ticket!
    IF p_event_id IS NOT NULL THEN
        IF v_row.token_type != 'event_ticket' OR v_row.event_id IS NULL OR v_row.event_id != p_event_id THEN
            RAISE EXCEPTION 'QR token is not an event ticket for this event.';
        END IF;
    END IF;

    -- Fail closed on cross-college verification for non-Super-Admins
    IF NOT v_is_super THEN
        IF v_caller_college IS NULL OR v_row.college_id IS NULL OR v_row.college_id != v_caller_college THEN
            RAISE EXCEPTION 'Permission Denied: Cannot verify QR tokens outside your assigned institution.';
        END IF;
    END IF;

    IF v_row.token_type = 'event_ticket' AND v_row.used_at IS NOT NULL THEN
        RETURN jsonb_build_object('valid', false, 'already_used', true, 'used_at', v_row.used_at, 'user_id', v_row.user_id);
    END IF;

    SELECT u.id, u.full_name, u.email, u.college_id, u.is_active, s.roll_number, s.feedx_id, s.quizue_id, s.year, s.identity_status
    INTO v_user
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_row.user_id;

    IF COALESCE(v_user.is_active, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Student account is suspended or inactive.';
    END IF;

    IF v_row.token_type = 'event_ticket' THEN
        UPDATE public.qr_tokens SET used_at = NOW() WHERE id = v_row.id;
        UPDATE public.event_registrations
        SET checked_in = TRUE,
            attendance = 'Present',
            attendance_status = 'present',
            verified_at = NOW(),
            verified_by = auth.uid()
        WHERE event_id = v_row.event_id
          AND (user_id = v_row.user_id OR student_id = v_row.user_id);
    END IF;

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

-- Harden register_for_event_secure if present
CREATE OR REPLACE FUNCTION public.register_for_event_secure(
    p_event_id UUID,
    p_user_id UUID,
    p_student_info JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_event RECORD;
    v_user RECORD;
    v_reg public.event_registrations;
BEGIN
    IF v_uid IS NULL OR v_uid != p_user_id OR NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: You can only register your own active student account.';
    END IF;

    SELECT id, title, status, college_id INTO v_event
    FROM public.events
    WHERE id = p_event_id;

    IF NOT FOUND OR COALESCE(v_event.status, 'Published') != 'Published' THEN
        RAISE EXCEPTION 'Event not found or registration closed.';
    END IF;

    SELECT u.id, u.full_name, u.email, u.college_id, s.roll_number, s.feedx_id
    INTO v_user
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_uid;

    IF v_event.college_id IS NOT NULL AND v_user.college_id IS NOT NULL AND v_event.college_id != v_user.college_id THEN
        RAISE EXCEPTION 'Forbidden: This event is restricted to students of the host college.';
    END IF;

    SELECT * INTO v_reg
    FROM public.event_registrations
    WHERE event_id = p_event_id
      AND (user_id = v_uid OR student_id = v_uid)
    LIMIT 1;

    IF FOUND THEN
        UPDATE public.event_registrations
        SET status = 'registered'
        WHERE id = v_reg.id
        RETURNING * INTO v_reg;
        RETURN to_jsonb(v_reg);
    END IF;

    INSERT INTO public.event_registrations (
        event_id, user_id, student_id, status
    ) VALUES (
        p_event_id, v_uid, v_uid, 'registered'
    )
    RETURNING * INTO v_reg;

    RETURN to_jsonb(v_reg);
END;
$$;

REVOKE ALL ON FUNCTION public.register_for_event_secure(UUID, UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_for_event_secure(UUID, UUID, JSONB) TO authenticated, service_role;

-- Anonymized admin RPCs for support_suggestions & support_feedbacks + block direct anonymous reads
DO $$
BEGIN
    IF to_regclass('public.support_suggestions') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master support_suggestions" ON public.support_suggestions;
        DROP POLICY IF EXISTS "Admin college support_suggestions" ON public.support_suggestions;
        CREATE POLICY "Admin college support_suggestions" ON public.support_suggestions
            FOR SELECT TO authenticated
            USING (
                user_id = auth.uid()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND COALESCE(is_anonymous, FALSE) = FALSE
                    AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
                )
            );
    END IF;

    IF to_regclass('public.support_feedbacks') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master support_feedbacks" ON public.support_feedbacks;
        DROP POLICY IF EXISTS "Admin college support_feedbacks" ON public.support_feedbacks;
        CREATE POLICY "Admin college support_feedbacks" ON public.support_feedbacks
            FOR SELECT TO authenticated
            USING (
                user_id = auth.uid()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND COALESCE(is_anonymous, FALSE) = FALSE
                    AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
                )
            );
    END IF;

    -- Scope community_comments admin update/delete to admin's own college via parent community_posts
    IF to_regclass('public.community_comments') IS NOT NULL THEN
        DROP POLICY IF EXISTS "community_comments_owner_or_admin_update" ON public.community_comments;
        DROP POLICY IF EXISTS "community_comments_owner_or_admin_delete" ON public.community_comments;

        CREATE POLICY "community_comments_owner_or_admin_update" ON public.community_comments
            FOR UPDATE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (
                    user_id = auth.uid()
                    OR public.check_is_active_super_admin()
                    OR (
                        public.is_active_admin_or_super_admin()
                        AND EXISTS (
                            SELECT 1 FROM public.community_posts cp
                            WHERE cp.id = community_comments.post_id
                              AND cp.college_id = public.get_caller_college_id()::text
                        )
                    )
                )
            )
            WITH CHECK (
                public.is_active_authenticated_user()
                AND (
                    user_id = auth.uid()
                    OR public.check_is_active_super_admin()
                    OR (
                        public.is_active_admin_or_super_admin()
                        AND EXISTS (
                            SELECT 1 FROM public.community_posts cp
                            WHERE cp.id = community_comments.post_id
                              AND cp.college_id = public.get_caller_college_id()::text
                        )
                    )
                )
            );

        CREATE POLICY "community_comments_owner_or_admin_delete" ON public.community_comments
            FOR DELETE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (
                    user_id = auth.uid()
                    OR public.check_is_active_super_admin()
                    OR (
                        public.is_active_admin_or_super_admin()
                        AND EXISTS (
                            SELECT 1 FROM public.community_posts cp
                            WHERE cp.id = community_comments.post_id
                              AND cp.college_id = public.get_caller_college_id()::text
                        )
                    )
                )
            );
    END IF;

    -- Tighten notifications admin WITH CHECK so college_id AND target_college cannot spoof another college
    IF to_regclass('public.notifications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin college notifications" ON public.notifications;
        CREATE POLICY "Admin college notifications" ON public.notifications
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (
                    public.check_is_active_super_admin()
                    OR college_id = public.get_caller_college_id()
                    OR target_college = public.get_caller_college_id()
                )
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (
                    public.check_is_active_super_admin()
                    OR (
                        (college_id IS NULL OR college_id = public.get_caller_college_id())
                        AND (target_college IS NULL OR target_college = public.get_caller_college_id())
                        AND COALESCE(college_id, target_college) = public.get_caller_college_id()
                    )
                )
            );
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_admin_support_suggestions(p_college_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_is_super BOOLEAN := public.check_is_active_super_admin();
    v_caller_college UUID := public.get_caller_college_id();
    v_res JSONB;
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Active admin privileges required.';
    END IF;

    SELECT COALESCE(
        jsonb_agg(
            CASE
                WHEN COALESCE((to_jsonb(s) ->> 'is_anonymous')::boolean, FALSE)
                THEN (to_jsonb(s) - 'user_id') || jsonb_build_object('user_id', NULL)
                ELSE to_jsonb(s)
            END
            ORDER BY s.created_at DESC
        ),
        '[]'::jsonb
    )
    INTO v_res
    FROM (
        SELECT * FROM public.support_suggestions
        WHERE (v_is_super AND (p_college_id IS NULL OR college_id = p_college_id))
           OR (NOT v_is_super AND college_id = v_caller_college)
        ORDER BY created_at DESC
        LIMIT 200
    ) s;

    RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_support_feedbacks(p_college_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_is_super BOOLEAN := public.check_is_active_super_admin();
    v_caller_college UUID := public.get_caller_college_id();
    v_res JSONB;
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Active admin privileges required.';
    END IF;

    SELECT COALESCE(
        jsonb_agg(
            CASE
                WHEN COALESCE((to_jsonb(f) ->> 'is_anonymous')::boolean, FALSE)
                THEN (to_jsonb(f) - 'user_id') || jsonb_build_object('user_id', NULL)
                ELSE to_jsonb(f)
            END
            ORDER BY f.created_at DESC
        ),
        '[]'::jsonb
    )
    INTO v_res
    FROM (
        SELECT * FROM public.support_feedbacks
        WHERE (v_is_super AND (p_college_id IS NULL OR college_id = p_college_id))
           OR (NOT v_is_super AND college_id = v_caller_college)
        ORDER BY created_at DESC
        LIMIT 200
    ) f;

    RETURN v_res;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_support_suggestions(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_admin_support_feedbacks(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_support_suggestions(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_admin_support_feedbacks(UUID) TO authenticated, service_role;

-- Expand privileged column guards & revoke auth sessions on account deletion
CREATE OR REPLACE FUNCTION public.guard_users_privileged_columns()
RETURNS trigger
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
       OR (v_new ->> 'task_tokens') IS DISTINCT FROM (v_old ->> 'task_tokens')
       OR (v_new ->> 'email') IS DISTINCT FROM (v_old ->> 'email')
       OR (v_new ->> 'pin_number') IS DISTINCT FROM (v_old ->> 'pin_number')
       OR (v_new ->> 'roll_number') IS DISTINCT FROM (v_old ->> 'roll_number')
       OR (v_new ->> 'feedx_id') IS DISTINCT FROM (v_old ->> 'feedx_id')
       OR (v_new ->> 'is_password_set') IS DISTINCT FROM (v_old ->> 'is_password_set') THEN
        RAISE EXCEPTION 'Forbidden: Privileged user attributes cannot be modified directly.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_students_privileged_columns()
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
       OR public.is_active_admin_or_super_admin() THEN
        RETURN NEW;
    END IF;

    v_new := to_jsonb(NEW);
    v_old := to_jsonb(OLD);

    IF (v_new ->> 'roll_number') IS DISTINCT FROM (v_old ->> 'roll_number')
       OR (v_new ->> 'pin_number') IS DISTINCT FROM (v_old ->> 'pin_number')
       OR (v_new ->> 'college_id') IS DISTINCT FROM (v_old ->> 'college_id')
       OR (v_new ->> 'feedx_id') IS DISTINCT FROM (v_old ->> 'feedx_id')
       OR (v_new ->> 'quizue_id') IS DISTINCT FROM (v_old ->> 'quizue_id')
       OR (v_new ->> 'identity_status') IS DISTINCT FROM (v_old ->> 'identity_status')
       OR (v_new ->> 'email') IS DISTINCT FROM (v_old ->> 'email')
       OR (v_new ->> 'gold_coins') IS DISTINCT FROM (v_old ->> 'gold_coins')
       OR (v_new ->> 'xp_points') IS DISTINCT FROM (v_old ->> 'xp_points')
       OR (v_new ->> 'is_password_set') IS DISTINCT FROM (v_old ->> 'is_password_set') THEN
        RAISE EXCEPTION 'Forbidden: Privileged student attributes cannot be modified directly.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_account_deletion_request(p_reason text DEFAULT NULL::text, p_requested_via text DEFAULT 'in_app'::text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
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

    PERFORM set_config('app.trusted_rpc', 'true', true);
    UPDATE public.users SET is_active = FALSE, updated_at = NOW() WHERE id = v_uid;
    PERFORM set_config('app.trusted_rpc', 'false', true);

    DELETE FROM auth.refresh_tokens WHERE user_id = v_uid::text;
    DELETE FROM auth.sessions WHERE user_id = v_uid;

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

-- Add opportunistic TTL cleanup to check_rate_limit (LOW-03)
CREATE OR REPLACE FUNCTION public.check_rate_limit(p_bucket_key text, p_max_requests integer, p_window_seconds integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_win_secs INT := GREATEST(COALESCE(p_window_seconds, 60), 1);
    v_max_req INT := GREATEST(COALESCE(p_max_requests, 10), 1);
    v_epoch BIGINT;
    v_win_start TIMESTAMPTZ;
    v_count INT;
    v_retry_after INT;
BEGIN
    v_epoch := floor(extract(epoch from NOW()) / v_win_secs)::bigint * v_win_secs;
    v_win_start := to_timestamp(v_epoch);

    IF random() < 0.02 THEN
        DELETE FROM public.api_rate_limits WHERE window_start < NOW() - INTERVAL '2 hours';
    END IF;

    INSERT INTO public.api_rate_limits (bucket_key, window_start, request_count, updated_at)
    VALUES (LEFT(TRIM(COALESCE(p_bucket_key, 'unknown')), 200), v_win_start, 1, NOW())
    ON CONFLICT (bucket_key, window_start) DO UPDATE
    SET request_count = public.api_rate_limits.request_count + 1,
        updated_at = NOW()
    RETURNING request_count INTO v_count;

    v_retry_after := GREATEST(1, (v_epoch + v_win_secs - floor(extract(epoch from NOW()))::bigint)::int);

    RETURN jsonb_build_object(
        'allowed', (v_count <= v_max_req),
        'current_count', v_count,
        'max_requests', v_max_req,
        'retry_after_seconds', CASE WHEN v_count <= v_max_req THEN 0 ELSE v_retry_after END
    );
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
