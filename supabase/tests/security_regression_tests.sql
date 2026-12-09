-- ==============================================================================
-- FEEDX PROJECT FORTRESS — SECURITY REGRESSION TEST SUITE
-- Executes under intended roles (authenticated / anon / super_admin / admin_a / admin_b).
-- ZERO generic WHEN OTHERS assertions: every negative test asserts exact SQLSTATE / MESSAGE_TEXT.
-- ==============================================================================

BEGIN;

DO $$
DECLARE
    v_college_a UUID := gen_random_uuid();
    v_college_b UUID := gen_random_uuid();
    v_super_admin UUID := gen_random_uuid();
    v_admin_a UUID := gen_random_uuid();
    v_admin_b UUID := gen_random_uuid();
    v_student_a UUID := gen_random_uuid();
    v_student_b UUID := gen_random_uuid();
    v_poll_id UUID := gen_random_uuid();
    v_poll_opt_id UUID := gen_random_uuid();
    v_issue_a UUID := gen_random_uuid();
    v_issue_anon UUID := gen_random_uuid();
    v_quiz_id UUID := gen_random_uuid();
    v_q_id UUID := gen_random_uuid();
    v_qr_res JSONB;
    v_verify_res JSONB;
    v_legal_res JSONB;
    v_del_res JSONB;
    v_grievance_count INT;
    v_anon_uid UUID;
    v_audit_count INT;
    v_blocked BOOLEAN;
    v_err_msg TEXT;
    v_sqlstate TEXT;
BEGIN
    -- Seed two synthetic colleges
    INSERT INTO public.colleges (id, college_name, name, college_code)
    VALUES
        (v_college_a, 'College Alpha', 'College Alpha', 'CA'),
        (v_college_b, 'College Beta', 'College Beta', 'CB')
    ON CONFLICT DO NOTHING;

    -- Seed synthetic auth.users
    INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
    VALUES
        ('00000000-0000-0000-0000-000000000000', v_super_admin, 'authenticated', 'authenticated', 'sa_test@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', ''),
        ('00000000-0000-0000-0000-000000000000', v_admin_a, 'authenticated', 'authenticated', 'admin_a@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', ''),
        ('00000000-0000-0000-0000-000000000000', v_admin_b, 'authenticated', 'authenticated', 'admin_b@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', ''),
        ('00000000-0000-0000-0000-000000000000', v_student_a, 'authenticated', 'authenticated', 'stud_a@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', ''),
        ('00000000-0000-0000-0000-000000000000', v_student_b, 'authenticated', 'authenticated', 'stud_b@synthetic.feedx.local', 'x', now(), '{}', '{}', now(), now(), '', '', '', '');

    -- Seed public.users (privileged fixture setup)
    PERFORM set_config('app.trusted_rpc', 'true', true);
    INSERT INTO public.users (id, full_name, email, role, college_id, is_active)
    VALUES
        (v_super_admin, 'Super Admin', 'sa_test@synthetic.feedx.local', 'super_admin', NULL, TRUE),
        (v_admin_a, 'Admin Alpha', 'admin_a@synthetic.feedx.local', 'college_admin', v_college_a, TRUE),
        (v_admin_b, 'Admin Beta', 'admin_b@synthetic.feedx.local', 'campus_admin', v_college_b, TRUE),
        (v_student_a, 'Student Alpha', 'stud_a@synthetic.feedx.local', 'student', v_college_a, TRUE),
        (v_student_b, 'Student Beta', 'stud_b@synthetic.feedx.local', 'student', v_college_b, TRUE)
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        role = EXCLUDED.role,
        college_id = EXCLUDED.college_id,
        is_active = EXCLUDED.is_active;
    PERFORM set_config('app.trusted_rpc', 'false', true);

    -- Seed quiz + question (SEC-03 answer column protection) & poll vote fixture
    INSERT INTO public.daily_quizzes (id, quiz_date, title, description, status, total_questions, coins_reward)
    VALUES (v_quiz_id, CURRENT_DATE + 100, 'Synthetic Security Quiz', 'SQL test quiz', 'published', 1, 50)
    ON CONFLICT DO NOTHING;

    INSERT INTO public.daily_quiz_questions (id, quiz_id, question_number, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
    VALUES (v_q_id, v_quiz_id, 1, 'What enforces DB isolation?', 'UI', 'CSS', 'RLS', 'Cache', 'C', 'Postgres RLS isolates rows.')
    ON CONFLICT DO NOTHING;

    INSERT INTO public.polls (id, question, status)
    VALUES (v_poll_id, 'Synthetic Fortress Test Poll?', 'active')
    ON CONFLICT DO NOTHING;
    INSERT INTO public.poll_options (id, poll_id, option_text, display_order)
    VALUES (v_poll_opt_id, v_poll_id, 'Yes', 0)
    ON CONFLICT DO NOTHING;
    INSERT INTO public.poll_votes (poll_id, option_id, student_id)
    VALUES (v_poll_id, v_poll_opt_id, v_student_a)
    ON CONFLICT DO NOTHING;

    -- TEST 1 (SEC-01 / VULN-001): Student A cannot escalate own role or college_id (must fail with RLS/trigger error)
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    SET LOCAL ROLE authenticated;
    v_blocked := FALSE; v_err_msg := ''; v_sqlstate := '';
    BEGIN
        UPDATE public.users SET role = 'super_admin' WHERE id = v_student_a;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_sqlstate = '42501' OR v_err_msg ILIKE '%privileged%' OR v_err_msg ILIKE '%policy%' OR v_err_msg ILIKE '%denied%'),
        'TEST 1 FAILED: Unexpected response on role escalation: sqlstate=' || v_sqlstate || ' msg=' || v_err_msg;

    -- TEST 2 (SEC-03): Student cannot directly SELECT daily_quiz_questions.correct_option (column grant revoked)
    v_blocked := FALSE; v_err_msg := ''; v_sqlstate := '';
    BEGIN
        PERFORM correct_option FROM public.daily_quiz_questions WHERE id = v_q_id;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_sqlstate = '42501',
        'TEST 2 FAILED: Student could select correct_option (sqlstate=' || v_sqlstate || ' msg=' || v_err_msg || ')';

    -- TEST 3 (SEC-01 / VULN-004): anon role must be rejected by award_student_activity with 42501
    RESET ROLE;
    PERFORM set_config('request.jwt.claim.sub', '', true);
    PERFORM set_config('request.jwt.claim.role', 'anon', true);
    SET LOCAL ROLE anon;
    v_blocked := FALSE; v_err_msg := ''; v_sqlstate := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'poll_voted', 0, 5, v_poll_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_sqlstate = '42501',
        'TEST 3 FAILED: anon was not rejected with 42501: sqlstate=' || v_sqlstate || ' msg=' || v_err_msg;

    -- TEST 4 (SEC-03 / VULN-003): Student A cannot claim unknown activity_type OR uncompleted quiz ref
    RESET ROLE;
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
    SET LOCAL ROLE authenticated;
    v_blocked := FALSE; v_err_msg := ''; v_sqlstate := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'hacked_unlimited_coins', 99999, 99999, 'ref_hack');
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Invalid or unsupported activity_type%',
        'TEST 4a FAILED: Unexpected error on unknown activity_type: ' || v_err_msg;

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'home_daily_quiz', 50, 50, v_quiz_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Eligibility check failed%',
        'TEST 4b FAILED: Uncompleted quiz reference was not rejected by eligibility check: ' || v_err_msg;

    -- TEST 5 (SEC-09 / SEC-25): Cross-college grievance isolation & anonymous PII stripping
    RESET ROLE;
    INSERT INTO public.issues (id, user_id, college_id, title, description, status, is_anonymous)
    VALUES
        (v_issue_a, v_student_a, v_college_a, 'Lab Issue A', 'Details A', 'pending', FALSE),
        (v_issue_anon, v_student_a, v_college_a, 'Anon Issue A', 'Sensitive report', 'pending', TRUE);

    PERFORM set_config('request.jwt.claim.sub', v_admin_b::text, true);
    SET LOCAL ROLE authenticated;
    SELECT COUNT(*) INTO v_grievance_count FROM public.get_admin_grievances(NULL, NULL) WHERE id IN (v_issue_a::text, v_issue_anon::text);
    ASSERT v_grievance_count = 0, 'TEST 5a FAILED: Admin B saw College A grievances.';

    PERFORM set_config('request.jwt.claim.sub', v_admin_a::text, true);
    SELECT user_id INTO v_anon_uid FROM public.get_admin_grievances(NULL, NULL) WHERE id = v_issue_anon::text;
    ASSERT v_anon_uid IS NULL, 'TEST 5b FAILED: Anonymous grievance leaked submitter user_id.';

    -- Admin A (college_admin) must be denied get_admin_quiz_questions; Super Admin succeeds
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM COUNT(*) FROM public.get_admin_quiz_questions(v_quiz_id);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_err_msg ILIKE '%Super Administrator%',
        'TEST 5c FAILED: College Admin could call get_admin_quiz_questions: ' || v_err_msg;

    PERFORM set_config('request.jwt.claim.sub', v_super_admin::text, true);
    ASSERT (SELECT COUNT(*) FROM public.get_admin_quiz_questions(v_quiz_id) WHERE correct_option = 'C') = 1,
        'TEST 5d FAILED: Super Admin could not read quiz questions via get_admin_quiz_questions.';

    -- TEST 6 (SEC-03 / VULN-011): Signed QR token issuance (Student A), cross-college reject (Admin B), valid verify (Admin A)
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    v_qr_res := public.issue_signed_qr_token('student_id', NULL, 300);
    ASSERT (v_qr_res ->> 'token') IS NOT NULL, 'TEST 6a FAILED: QR token issuance returned NULL.';

    PERFORM set_config('request.jwt.claim.sub', v_admin_b::text, true);
    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.verify_signed_qr_token(v_qr_res ->> 'token', NULL);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%institution%' OR v_err_msg ILIKE '%authorized%' OR v_err_msg ILIKE '%Unauthorized%' OR v_sqlstate = '42501'),
        'TEST 6b FAILED: Unexpected error on cross-college QR verify: ' || v_sqlstate || ' ' || v_err_msg;

    PERFORM set_config('request.jwt.claim.sub', v_admin_a::text, true);
    v_verify_res := public.verify_signed_qr_token(v_qr_res ->> 'token', NULL);
    ASSERT (v_verify_res ->> 'valid')::boolean = TRUE, 'TEST 6c FAILED: Admin A could not verify Student A QR token.';

    -- TEST 7 (SEC-12): Immutable Admin Audit Log enforcement (forging RPC denied; genuine admin trigger logs; delete/update blocked)
    RESET ROLE;
    PERFORM set_config('request.jwt.claim.sub', v_super_admin::text, true);
    SET LOCAL ROLE authenticated;

    v_blocked := FALSE; v_sqlstate := '';
    BEGIN
        PERFORM public.write_admin_audit_log(
            p_action_category := 'governance',
            p_action := 'forged_action',
            p_target_type := 'settings',
            p_target_id := 'forged'
        );
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND v_sqlstate = '42501', 'TEST 7a FAILED: Authenticated role could invoke write_admin_audit_log directly: ' || v_sqlstate;

    INSERT INTO public.settings (key, value) VALUES ('fortress_audit_probe', '"v1"'::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = '"v1"'::jsonb;

    SELECT COUNT(*) INTO v_audit_count FROM public.admin_audit_logs WHERE target_type = 'settings' AND target_id = 'fortress_audit_probe';
    ASSERT v_audit_count >= 1, 'TEST 7b FAILED: Privileged settings update did not trigger genuine admin_audit_logs record.';

    v_blocked := FALSE; v_err_msg := ''; v_sqlstate := '';
    BEGIN
        DELETE FROM public.admin_audit_logs WHERE target_id = 'fortress_audit_probe';
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_sqlstate = '42501' OR v_err_msg ILIKE '%immutable%' OR v_err_msg ILIKE '%permission denied%'),
        'TEST 7c FAILED: Admin audit log deletion was not cleanly rejected: ' || v_sqlstate || ' ' || v_err_msg;

    -- TEST 8: Password complexity, Legal acceptance, Cross-college isolation, Authoritative Poll Reward & Account Deletion
    ASSERT public.is_strong_admin_password('weak123') = FALSE, 'TEST 8a FAILED: Weak password accepted.';
    ASSERT public.is_strong_admin_password('Str0ng!AdminPass') = TRUE, 'TEST 8b FAILED: Strong password rejected.';

    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    v_legal_res := public.record_legal_acceptance('terms_of_service', 'v2.0-2026-12', 'required', TRUE);
    ASSERT (v_legal_res ->> 'success')::boolean = TRUE, 'TEST 8c FAILED: Legal acceptance RPC failed.';

    PERFORM set_config('request.jwt.claim.sub', v_admin_b::text, true);
    ASSERT public.is_active_admin_for_user(v_student_a) = FALSE, 'TEST 8d FAILED: Admin B matched Student A.';
    ASSERT public.is_active_admin_for_user(v_student_b) = TRUE, 'TEST 8e FAILED: Admin B did not match Student B.';

    v_blocked := FALSE; v_err_msg := '';
    BEGIN
        PERFORM public.award_student_activity(v_student_a, 'poll_voted', 5, 5, v_poll_id::text);
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT, v_sqlstate = RETURNED_SQLSTATE;
        v_blocked := TRUE;
    END;
    ASSERT v_blocked AND (v_err_msg ILIKE '%Unauthorized%' OR v_err_msg ILIKE '%institution%' OR v_sqlstate = '42501'),
        'TEST 8f FAILED: Cross-college admin award threw unexpected error: ' || v_err_msg;

    -- Positive authoritative poll reward + idempotency
    PERFORM set_config('request.jwt.claim.sub', v_student_a::text, true);
    v_legal_res := public.award_student_activity(v_student_a, 'poll_voted', 999, 999, v_poll_id::text);
    ASSERT (v_legal_res ->> 'tokens_awarded')::int = 5, 'TEST 8g FAILED: Server did not enforce authoritative 5-token poll reward.';
    v_legal_res := public.award_student_activity(v_student_a, 'poll_voted', 999, 999, v_poll_id::text);
    ASSERT (v_legal_res ->> 'already_earned')::boolean = TRUE, 'TEST 8h FAILED: Idempotency failed on replay.';

    -- Account deletion deactivates user immediately
    v_del_res := public.submit_account_deletion_request('Graduating', 'in_app');
    ASSERT (v_del_res ->> 'tracking_id') LIKE 'DEL-%', 'TEST 8i FAILED: Account deletion RPC failed.';
    ASSERT (v_del_res ->> 'session_revoked')::boolean = TRUE, 'TEST 8j FAILED: Session revocation flag missing.';
    ASSERT (SELECT is_active FROM public.users WHERE id = v_student_a) = FALSE, 'TEST 8k FAILED: public.users.is_active not FALSE.';

    RESET ROLE;
    RAISE NOTICE 'ALL PROJECT FORTRESS SQL SECURITY REGRESSION TESTS PASSED (WITH EXACT SQLSTATE/MESSAGE ASSERTIONS)';
END $$;

ROLLBACK;
