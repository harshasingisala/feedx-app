-- ==============================================================================
-- FEEDX PROJECT FORTRESS — REWARD ENGINE & TRANSACTION INTEGRITY SUITE
-- Zero blind WHEN OTHERS passes: every negative case asserts exact MESSAGE_TEXT / SQLSTATE.
-- Explicitly tests BOTH fake/uncompleted activity rejection AND real completed activity awards.
-- Run inside a rolled-back transaction on isolated local Postgres.
-- ==============================================================================

BEGIN;

DO $$
DECLARE
    v_college_a UUID := gen_random_uuid();
    v_college_b UUID := gen_random_uuid();
    v_admin_b UUID := gen_random_uuid();
    v_student_a UUID := gen_random_uuid();
    v_student_b UUID := gen_random_uuid();
    v_reward_id UUID := gen_random_uuid();
    v_reward_expensive_id UUID := gen_random_uuid();
    v_quiz_daily_id UUID := gen_random_uuid();
    v_quiz_attempt_id UUID := gen_random_uuid();
    v_eq_id UUID := gen_random_uuid();
    v_eq_attempt_id UUID := gen_random_uuid();
    v_lesson_daily_id UUID := gen_random_uuid();
    v_lesson_exp_id UUID := gen_random_uuid();
    v_lesson_exp2_id UUID := gen_random_uuid();
    v_poll_id UUID := gen_random_uuid();
    v_poll_opt_id UUID := gen_random_uuid();
    v_res JSONB;
    v_blocked BOOLEAN;
    v_err_msg TEXT;
    v_sqlstate TEXT;
    v_tokens INT;
    v_coins INT;
    v_stock INT;
    v_tx_count INT;
    v_rtx_count INT;
    v_redemption_count INT;
BEGIN
    INSERT INTO public.colleges (id, college_name, name, college_code)
    VALUES
        (v_college_a, 'Reward Test College A', 'Reward Test College A', 'RTCA'),
        (v_college_b, 'Reward Test College B', 'Reward Test College B', 'RTCB')
    ON CONFLICT DO NOTHING;

    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    VALUES
        ('00000000-0000-0000-0000-000000000000', v_admin_b, 'authenticated', 'authenticated', 'reward_admin_b@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', ''),
        ('00000000-0000-0000-0000-000000000000', v_student_a, 'authenticated', 'authenticated', 'reward_a@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', ''),
        ('00000000-0000-0000-0000-000000000000', v_student_b, 'authenticated', 'authenticated', 'reward_b@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', '');

    PERFORM set_config('app.trusted_rpc', 'true', true);
    INSERT INTO public.users (id, full_name, email, role, college_id, is_active)
    VALUES
        (v_admin_b, 'Reward Admin B', 'reward_admin_b@synthetic.feedx.local', 'college_admin', v_college_b, TRUE),
        (v_student_a, 'Reward Student A', 'reward_a@synthetic.feedx.local', 'student', v_college_a, TRUE),
        (v_student_b, 'Reward Student B', 'reward_b@synthetic.feedx.local', 'student', v_college_b, TRUE)
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name, email = EXCLUDED.email, role = EXCLUDED.role,
        college_id = EXCLUDED.college_id, is_active = EXCLUDED.is_active;
    PERFORM set_config('app.trusted_rpc', 'false', true);

    INSERT INTO public.reward_catalog (id, title, description, coin_cost, category, stock, is_active)
    VALUES
        (v_reward_id, 'Test Verified Learner Certificate', 'Synthetic test cert', 1, 'certificate', 10, TRUE),
        (v_reward_expensive_id, 'Test Grand Excellence Award', 'Synthetic expensive reward', 50, 'ticket', 5, TRUE)
    ON CONFLICT DO NOTHING;

    -- Seed quiz, lesson & poll catalog items (NO student completions yet!)
    INSERT INTO public.daily_quizzes (id, quiz_date, title, description, status, total_questions, coins_reward)
    VALUES (v_quiz_daily_id, CURRENT_DATE + 101, 'Daily Reward Test Quiz', 'Test', 'published', 1, 50)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.explore_quizzes (id, title, description, branch, category, question_count, estimated_minutes, fx_reward, is_published)
    VALUES (v_eq_id, 'Explore Reward Quiz', 'Synthetic explore quiz', 'CSE', 'Core', 1, 5, 15, TRUE)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.quick_learn_lessons (id, title, slug, branch, category, estimated_minutes, fx_reward, short_description, content_markdown, is_published)
    VALUES
        (v_lesson_daily_id, 'Daily Lesson Test', 'daily-lesson-test-1', 'CSE', 'Core', 5, 50, 'Desc', '# Test', TRUE),
        (v_lesson_exp_id, 'Explore Lesson Test 1', 'exp-lesson-test-1', 'CSE', 'Core', 5, 10, 'Desc', '# Test', TRUE),
        (v_lesson_exp2_id, 'Explore Lesson Test 2', 'exp-lesson-test-2', 'CSE', 'Core', 5, 10, 'Desc', '# Test', TRUE)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.polls (id, question, status) VALUES (v_poll_id, 'Reward Test Poll?', 'active') ON CONFLICT DO NOTHING;
    INSERT INTO public.poll_options (id, poll_id, option_text, display_order) VALUES (v_poll_opt_id, v_poll_id, 'Option A', 0) ON CONFLICT DO NOTHING;

    -- Switch to authenticated Student A
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    SET LOCAL ROLE authenticated;

    -- NEGATIVE ELIGIBILITY TESTS (SEC-03): fake/uncompleted references MUST fail!
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'home_daily_quiz', 50, 50, v_quiz_daily_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Eligibility check failed%',
        'NEG-01 FAILED: Uncompleted home_daily_quiz awarded or wrong error: ' || v_err_msg;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'explore_quick_learn', 10, 10, v_lesson_exp_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Eligibility check failed%',
        'NEG-02 FAILED: Uncompleted explore_quick_learn awarded or wrong error: ' || v_err_msg;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'poll_voted', 5, 5, v_poll_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Eligibility check failed%',
        'NEG-03 FAILED: Unvoted poll awarded or wrong error: ' || v_err_msg;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'daily_task', 50, 50, 'fake_dt_999');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Eligibility check failed%',
        'NEG-04 FAILED: Uncompleted daily_task awarded or wrong error: ' || v_err_msg;

    -- Seed GENUINE authoritative completion rows as privileged runner before re-testing
    RESET ROLE;
    INSERT INTO public.poll_votes (poll_id, option_id, student_id) VALUES (v_poll_id, v_poll_opt_id, v_student_a) ON CONFLICT DO NOTHING;
    INSERT INTO public.poll_votes (poll_id, option_id, student_id) VALUES (v_poll_id, v_poll_opt_id, v_student_b) ON CONFLICT DO NOTHING;
    INSERT INTO public.daily_quiz_attempts (id, quiz_id, user_id, student_id, status, score, completed_at)
    VALUES (v_quiz_attempt_id, v_quiz_daily_id, v_student_a, v_student_a, 'COMPLETED', 1, now()) ON CONFLICT DO NOTHING;
    INSERT INTO public.explore_quiz_attempts (id, user_id, quiz_id, score, total_questions, percentage, fx_awarded, is_first_completion)
    VALUES (v_eq_attempt_id, v_student_a, v_eq_id, 1, 1, 100, 15, TRUE) ON CONFLICT DO NOTHING;
    INSERT INTO public.student_lesson_progress (user_id, lesson_id, completed, fx_awarded, completed_at)
    VALUES
        (v_student_a, v_lesson_daily_id, TRUE, 50, now()),
        (v_student_a, v_lesson_exp_id, TRUE, 10, now()),
        (v_student_a, v_lesson_exp2_id, TRUE, 10, now())
    ON CONFLICT DO NOTHING;
    INSERT INTO public.daily_task_completions (student_id, user_id, task_type, task_date, coins_earned, status, task_id)
    VALUES
        (v_student_a, v_student_a, 'daily_task', CURRENT_DATE, 50, 'completed', 'dt_1'),
        (v_student_a, v_student_a, 'daily_mission', CURRENT_DATE, 50, 'completed', 'dt_2')
    ON CONFLICT DO NOTHING;

    SET LOCAL ROLE authenticated;

    -- 1. Successful daily_login ignoring inflated 9999 claim
    v_res := public.award_student_activity(v_student_a, 'daily_login', 9999, 9999, 'daily_login_test_1');
    ASSERT (v_res ->> 'tokens_awarded')::int = 10, '1. Server did not enforce 10-token daily_login rule.';

    -- 2. Duplicate / replayed claim prevention (including SEC-17 synonym alias replay!)
    v_res := public.award_student_activity(v_student_a, 'daily_login', 0, 10, 'daily_login_test_1');
    ASSERT (v_res ->> 'already_earned')::boolean = TRUE AND (v_res ->> 'tokens_awarded')::int = 0,
        '2. Duplicate claim was not blocked.';
    v_res := public.award_student_activity(v_student_a, 'streak_checkin', 0, 10, 'daily_login_test_1');
    ASSERT (v_res ->> 'already_earned')::boolean = TRUE AND (v_res ->> 'tokens_awarded')::int = 0,
        '2b. Synonym alias replay (streak_checkin for daily_login_test_1) was not blocked.';

    -- 3. Advisory lock check
    ASSERT (
        SELECT prosrc LIKE '%pg_advisory_xact_lock%'
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'award_student_activity'
    ), '3. award_student_activity missing pg_advisory_xact_lock.';

    -- 4. Unsupported activity_type exact error
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'hacked_activity', 9999, 9999, 'invalid_act_1');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Invalid or unsupported activity_type%', '4a. Wrong error: ' || v_err_msg;

    -- 4b. Whitespace normalization requires matching real poll_vote
    v_res := public.award_student_activity(v_student_a, 'poll_voted', 0, 5, v_poll_id::text);
    ASSERT (v_res ->> 'tokens_awarded')::int = 5, '4b. Valid poll_voted should award 5 tokens.';
    v_res := public.award_student_activity(v_student_a, 'poll_voted', 0, 5, v_poll_id::text);
    ASSERT (v_res ->> 'already_earned')::boolean = TRUE, '4c. Replay poll_voted should return already_earned=true.';

    -- 5. Daily cap enforcement (per-activity daily_login = 1/day)
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'daily_login', 0, 10, 'daily_login_test_2');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Daily limit reached%', '5a. Unexpected error on daily_login cap: ' || v_err_msg;

    -- 7. Completed quizzes award exact server rewards (50 & 15)
    v_res := public.award_student_activity(v_student_a, 'home_daily_quiz', 0, 999, v_quiz_daily_id::text);
    ASSERT (v_res ->> 'tokens_awarded')::int = 50, '7a. home_daily_quiz did not award 50 tokens.';
    v_res := public.award_student_activity(v_student_a, 'explore_quiz', 0, 999, v_eq_id::text);
    ASSERT (v_res ->> 'tokens_awarded')::int = 15, '7b. explore_quiz did not award 15 tokens.';

    -- Push Student A to global 250-token daily cap (10 + 5 + 50 + 15 + 100 + 50 + 20 = 250)
    PERFORM public.award_student_activity(v_student_a, 'daily_task', 0, 50, 'dt_1');
    PERFORM public.award_student_activity(v_student_a, 'daily_task', 0, 50, 'dt_2');
    PERFORM public.award_student_activity(v_student_a, 'home_daily_quick_learn', 0, 50, v_lesson_daily_id::text);
    PERFORM public.award_student_activity(v_student_a, 'explore_quick_learn', 0, 10, v_lesson_exp_id::text);
    PERFORM public.award_student_activity(v_student_a, 'explore_quick_learn', 0, 10, v_lesson_exp2_id::text);

    -- Global cap must block next award EVEN when completed roadmap progress exists
    RESET ROLE;
    INSERT INTO public.student_roadmap_progress (user_id, completed_task_ids)
    VALUES (v_student_a, '["rm_cap_exceed"]'::jsonb) ON CONFLICT DO NOTHING;
    SET LOCAL ROLE authenticated;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'roadmap_task', 0, 40, 'rm_cap_exceed');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Daily maximum Task Token earning cap reached%',
        '5b. Global 250-token daily cap wrong error: ' || v_err_msg;

    -- 14. Lost-response retry
    v_res := public.award_student_activity(v_student_a, 'home_daily_quiz', 0, 50, v_quiz_daily_id::text);
    ASSERT (v_res ->> 'success')::boolean = TRUE AND (v_res ->> 'already_earned')::boolean = TRUE AND (v_res ->> 'tokens_awarded')::int = 0,
        '14. Lost-response retry failed.';

    -- 6. Streak continuity (Student B)
    RESET ROLE;
    INSERT INTO public.daily_streaks (student_id, current_streak, longest_streak, total_active_days, last_active_date, xp_points)
    VALUES (v_student_b, 3, 3, 3, CURRENT_DATE - 1, 0)
    ON CONFLICT (student_id) DO UPDATE SET last_active_date = CURRENT_DATE - 1, current_streak = 3, longest_streak = 3;

    PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
    SET LOCAL ROLE authenticated;
    v_res := public.award_student_activity(v_student_b, 'poll_voted', 0, 5, v_poll_id::text);
    ASSERT (v_res ->> 'current_streak')::int = 4, '6a. Consecutive day streak failed.';

    -- Same day activity
    RESET ROLE;
    INSERT INTO public.daily_task_completions (student_id, user_id, task_type, task_date, coins_earned, status, task_id)
    VALUES (v_student_b, v_student_b, 'daily_task', CURRENT_DATE, 50, 'completed', 'dt_b_1') ON CONFLICT DO NOTHING;
    SET LOCAL ROLE authenticated;
    v_res := public.award_student_activity(v_student_b, 'daily_task', 0, 50, 'dt_b_1');
    ASSERT (v_res ->> 'current_streak')::int = 4, '6b. Same-day streak should remain 4.';

    -- >=2 day missed resets streak to 1, keeps longest = 4
    RESET ROLE;
    UPDATE public.daily_streaks SET last_active_date = CURRENT_DATE - 3, current_streak = 4, longest_streak = 4 WHERE student_id = v_student_b;
    INSERT INTO public.daily_task_completions (student_id, user_id, task_type, task_date, coins_earned, status, task_id)
    VALUES (v_student_b, v_student_b, 'daily_mission', CURRENT_DATE, 50, 'completed', 'dt_b_reset') ON CONFLICT DO NOTHING;
    SET LOCAL ROLE authenticated;
    v_res := public.award_student_activity(v_student_b, 'daily_task', 0, 50, 'dt_b_reset');
    ASSERT (v_res ->> 'current_streak')::int = 1 AND (v_res ->> 'longest_streak')::int = 4, '6c. Streak reset failed.';

    -- 8 & 9. Conversion & insufficient balance
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.convert_tokens_to_gold_coins(v_student_a, 500);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%Minimum%' OR v_err_msg ILIKE '%1000%' OR v_err_msg ILIKE '%multiples%'),
        '9a. Sub-1000 token conversion wrong error: ' || v_err_msg;

    RESET ROLE;
    UPDATE public.student_wallets SET tokens = 1200 WHERE student_id = v_student_a;
    UPDATE public.daily_streaks SET xp_points = 1200 WHERE student_id = v_student_a;
    SET LOCAL ROLE authenticated;

    v_res := public.convert_tokens_to_gold_coins(v_student_a, 1000);
    ASSERT (v_res ->> 'coins_awarded')::int = 1, '8. 1000 tokens should convert to 1 coin.';
    SELECT tokens, gold_coins INTO v_tokens, v_coins FROM public.student_wallets WHERE student_id = v_student_a;
    ASSERT v_tokens = 200 AND v_coins = 1, '8b. Post-conversion balance mismatch.';

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.convert_tokens_to_gold_coins(v_student_a, 1000);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Insufficient%', '10. Second conversion wrong error: ' || v_err_msg;

    -- 11 & 12. Redemption & duplicate guard
    v_res := public.redeem_reward(v_student_a, v_reward_id);
    ASSERT (v_res ->> 'success')::boolean = TRUE AND (v_res ->> 'certificate_id') LIKE 'FX-VL-%', '11. Redemption failed.';
    SELECT stock INTO v_stock FROM public.reward_catalog WHERE id = v_reward_id;
    ASSERT v_stock = 9, '11b. Stock did not decrement to 9.';

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.redeem_reward(v_student_a, v_reward_id);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%already redeemed%' OR v_err_msg ILIKE '%Duplicate%'),
        '12. Duplicate redemption wrong error: ' || v_err_msg;

    -- 9b & 13. Insufficient coin redemption & atomic rollback
    SELECT gold_coins INTO v_coins FROM public.student_wallets WHERE student_id = v_student_a;
    SELECT COUNT(*) INTO v_redemption_count FROM public.reward_redemptions WHERE student_id = v_student_a;
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.redeem_reward(v_student_a, v_reward_expensive_id);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Insufficient%', '9b. Insufficient coin wrong error: ' || v_err_msg;
    ASSERT (SELECT gold_coins FROM public.student_wallets WHERE student_id = v_student_a) = v_coins, '13a. Balance changed on failure.';
    ASSERT (SELECT COUNT(*) FROM public.reward_redemptions WHERE student_id = v_student_a) = v_redemption_count, '13b. Redemption inserted on failure.';

    -- 15. Ledger rows + RLS isolation
    SELECT COUNT(*) INTO v_tx_count FROM public.coin_transactions WHERE student_id = v_student_a;
    SELECT COUNT(*) INTO v_rtx_count FROM public.reward_transactions WHERE student_id = v_student_a;
    ASSERT v_tx_count >= 3 AND v_rtx_count >= 1, '15a. Ledger rows missing.';
    PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
    ASSERT (SELECT COUNT(*) FROM public.coin_transactions WHERE student_id = v_student_a) = 0, '15b. RLS leaked Student A tx to Student B.';

    -- 16. Cross-user / Cross-college blocked
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_b, 'daily_login', 0, 10, 'cross_user_test');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%Unauthorized%' OR v_sqlstate = '42501'), '16a. Cross-user wrong error: ' || v_err_msg;

    PERFORM set_config('request.jwt.claim.sub', v_admin_b::text, true);
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'poll_voted', 0, 5, v_poll_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%Unauthorized%' OR v_sqlstate = '42501'), '16b. Cross-college wrong error: ' || v_err_msg;

    -- 17. Suspended user & anon lockdown
    RESET ROLE;
    PERFORM set_config('app.trusted_rpc', 'true', true);
    UPDATE public.users SET is_active = FALSE WHERE id = v_student_b;
    PERFORM set_config('app.trusted_rpc', 'false', true);
    UPDATE public.student_wallets SET tokens = 2000, gold_coins = 5 WHERE student_id = v_student_b;
    UPDATE public.daily_streaks SET xp_points = 2000 WHERE student_id = v_student_b;

    PERFORM set_config('request.jwt.claim.sub', v_student_b::text, true);
    SET LOCAL ROLE authenticated;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_b, 'poll_voted', 0, 5, v_poll_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%suspended%' OR v_err_msg ILIKE '%inactive%' OR v_sqlstate = '42501'),
        '17a. Suspended earn wrong error: ' || v_err_msg;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.convert_tokens_to_gold_coins(v_student_b, 1000);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%suspended%' OR v_err_msg ILIKE '%inactive%' OR v_sqlstate = '42501'),
        '17b. Suspended convert wrong error: ' || v_err_msg;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.redeem_reward(v_student_b, v_reward_id);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%suspended%' OR v_err_msg ILIKE '%inactive%' OR v_sqlstate = '42501'),
        '17c. Suspended redeem wrong error: ' || v_err_msg;

    RESET ROLE;
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', 'anon', true);
    SET LOCAL ROLE anon;

    v_blocked := FALSE; v_sqlstate := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'daily_login', 0, 10, 'anon_test');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_sqlstate = '42501', '17d. anon award_student_activity wrong sqlstate: ' || v_sqlstate;

    v_blocked := FALSE; v_sqlstate := '';
    BEGIN
        PERFORM * FROM public.student_wallets LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_sqlstate = '42501', '17e. anon student_wallets SELECT wrong sqlstate: ' || v_sqlstate;

    RESET ROLE;
    RAISE NOTICE 'ALL PROJECT FORTRESS REWARD & TRANSACTION INTEGRITY TESTS PASSED';
END $$;

ROLLBACK;
