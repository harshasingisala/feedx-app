-- ==============================================================================
-- FEEDX PROJECT FORTRESS — COMPREHENSIVE DATABASE SECURITY & INTEGRITY MIGRATION
-- Date: 2026-12-10
-- Forward-only, idempotent hardening migration.
-- Enforces: SEC-01, SEC-02, SEC-03, SEC-04, SEC-06, SEC-09, SEC-12, SEC-13,
--           SEC-14, Reward Engine Authoritative Eligibility & Accounting,
--           PostgREST FK/Schema Integrity, and Student Privacy.
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. SCHEMA & FOREIGN-KEY INTEGRITY FIXES (PGRST200, community_posts, ledger)
-- ------------------------------------------------------------------------------

-- 1a. community_posts missing columns used by client queries
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS pinned BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS comments_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS images TEXT[];
ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS title TEXT;
UPDATE public.community_posts SET is_deleted = FALSE WHERE is_deleted IS NULL;

-- 1b. daily_task_completions task_id support
ALTER TABLE public.daily_task_completions ADD COLUMN IF NOT EXISTS task_id TEXT;

-- 1c. fx_transactions source_id must accept text reference IDs without silent failures
DO $$
BEGIN
    IF to_regclass('public.fx_transactions') IS NOT NULL THEN
        ALTER TABLE public.fx_transactions ALTER COLUMN source_id TYPE TEXT USING source_id::text;
    END IF;
END $$;

-- 1d. Add students -> users FK so PostgREST embedded select students(..., users(...)) resolves cleanly
DO $$
BEGIN
    IF to_regclass('public.students') IS NOT NULL AND to_regclass('public.users') IS NOT NULL THEN
        DELETE FROM public.students s
        WHERE NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = s.id);

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = 'students_id_users_fkey' AND conrelid = 'public.students'::regclass
        ) THEN
            ALTER TABLE public.students
                ADD CONSTRAINT students_id_users_fkey
                FOREIGN KEY (id) REFERENCES public.users(id) ON DELETE CASCADE;
        END IF;
    END IF;

    IF to_regclass('public.tasks') IS NOT NULL AND to_regclass('public.users') IS NOT NULL THEN
        DELETE FROM public.tasks t
        WHERE t.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = t.user_id);

        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = 'tasks_user_id_users_fkey' AND conrelid = 'public.tasks'::regclass
        ) THEN
            ALTER TABLE public.tasks
                ADD CONSTRAINT tasks_user_id_users_fkey
                FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. INTERNAL SIGNING KEYS, RATE LIMITING (SEC-04) & IMMUTABLE AUDIT LOGS (SEC-12)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.internal_signing_keys (
    key_name TEXT PRIMARY KEY,
    secret_hex TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.internal_signing_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.internal_signing_keys FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.internal_signing_keys TO service_role;

INSERT INTO public.internal_signing_keys (key_name, secret_hex)
VALUES ('qr_hmac_v1', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (key_name) DO NOTHING;

-- Durable distributed rate-limit counters
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
    bucket_key TEXT NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    request_count INT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (bucket_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_updated ON public.api_rate_limits(updated_at);

ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.api_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.api_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
    p_bucket_key TEXT,
    p_max_requests INT,
    p_window_seconds INT
)
RETURNS JSONB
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

REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INT, INT) TO service_role;

-- Durable Immutable Admin Audit Logs (SEC-12)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID,
    actor_role TEXT NOT NULL,
    college_id UUID,
    action_category TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    operation_result TEXT NOT NULL DEFAULT 'success' CHECK (operation_result IN ('success', 'denied', 'error')),
    correlation_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor ON public.admin_audit_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_college ON public.admin_audit_logs(college_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RAISE EXCEPTION 'Forbidden: Administrative audit logs are append-only and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_audit_logs_immutable ON public.admin_audit_logs;
CREATE TRIGGER trg_admin_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.admin_audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.prevent_audit_log_mutation();

REVOKE ALL ON FUNCTION public.prevent_audit_log_mutation() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_audit_logs TO authenticated;
GRANT ALL ON TABLE public.admin_audit_logs TO service_role;

-- ------------------------------------------------------------------------------
-- 3. ACTIVE ACCOUNT & ROLE AUTHORIZATION HELPERS (SEC-01, SEC-14)
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_active_authenticated_user()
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
          AND COALESCE(is_active, TRUE) = TRUE
    );
END;
$$;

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

CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    SELECT public.is_active_admin_or_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.check_is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    SELECT public.check_is_active_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.get_caller_college_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
    SELECT college_id FROM public.users WHERE id = auth.uid() AND COALESCE(is_active, TRUE) = TRUE LIMIT 1;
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

REVOKE ALL ON FUNCTION public.is_active_authenticated_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_is_active_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_admin_or_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_is_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_caller_college_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_admin_for_user(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_active_authenticated_user() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_is_active_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_admin_or_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.check_is_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_caller_college_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_admin_for_user(UUID) TO authenticated, service_role;

-- Audit log policy & sanitized writer helper
DROP POLICY IF EXISTS "admin_audit_logs_read" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_read" ON public.admin_audit_logs
    FOR SELECT TO authenticated
    USING (
        public.check_is_active_super_admin()
        OR (
            public.is_active_admin_or_super_admin()
            AND college_id IS NOT NULL
            AND college_id = public.get_caller_college_id()
        )
    );

CREATE OR REPLACE FUNCTION public.write_admin_audit_log(
    p_action_category TEXT,
    p_action TEXT,
    p_target_type TEXT,
    p_target_id TEXT DEFAULT NULL,
    p_college_id UUID DEFAULT NULL,
    p_operation_result TEXT DEFAULT 'success',
    p_correlation_id TEXT DEFAULT NULL,
    p_summary JSONB DEFAULT '{}'::jsonb,
    p_actor_id UUID DEFAULT NULL,
    p_actor_role TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actor UUID := COALESCE(p_actor_id, auth.uid());
    v_role TEXT := COALESCE(NULLIF(TRIM(p_actor_role), ''), NULL);
    v_college UUID := p_college_id;
    v_clean_summary JSONB;
    v_id UUID;
BEGIN
    IF v_role IS NULL AND v_actor IS NOT NULL THEN
        SELECT LOWER(TRIM(COALESCE(role, 'unknown'))), COALESCE(v_college, college_id)
        INTO v_role, v_college
        FROM public.users
        WHERE id = v_actor;
    END IF;
    v_role := COALESCE(v_role, 'system');

    v_clean_summary := COALESCE(p_summary, '{}'::jsonb)
        - 'password'
        - 'new_password'
        - 'new_plain_password'
        - 'admin_password'
        - 'otp'
        - 'otp_code'
        - 'token'
        - 'access_token'
        - 'refresh_token'
        - 'service_role_key'
        - 'secret';

    INSERT INTO public.admin_audit_logs (
        actor_id, actor_role, college_id, action_category, action,
        target_type, target_id, operation_result,
        correlation_id, summary
    ) VALUES (
        v_actor, v_role, v_college,
        LEFT(COALESCE(NULLIF(TRIM(p_action_category), ''), 'admin_action'), 80),
        LEFT(COALESCE(NULLIF(TRIM(p_action), ''), 'unknown'), 120),
        LEFT(COALESCE(NULLIF(TRIM(p_target_type), ''), 'unknown'), 80),
        LEFT(p_target_id, 120),
        CASE WHEN p_operation_result IN ('success', 'denied', 'error') THEN p_operation_result ELSE 'success' END,
        COALESCE(NULLIF(TRIM(p_correlation_id), ''), gen_random_uuid()::text),
        v_clean_summary
    )
    RETURNING id INTO v_id;

    RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.write_admin_audit_log(TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, JSONB, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.write_admin_audit_log(TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, JSONB, UUID, TEXT) TO service_role;

-- Automatic audit triggers for privileged table changes
CREATE OR REPLACE FUNCTION public.audit_privileged_table_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_actor UUID := auth.uid();
    v_is_admin BOOLEAN := public.is_active_admin_or_super_admin();
BEGIN
    IF TG_TABLE_NAME = 'users' AND TG_OP = 'UPDATE' THEN
        IF (OLD.role IS DISTINCT FROM NEW.role) OR (OLD.is_active IS DISTINCT FROM NEW.is_active) OR (OLD.college_id IS DISTINCT FROM NEW.college_id) THEN
            PERFORM public.write_admin_audit_log(
                'account_governance',
                CASE
                    WHEN OLD.role IS DISTINCT FROM NEW.role THEN 'user_role_changed'
                    WHEN OLD.is_active IS DISTINCT FROM NEW.is_active AND NEW.is_active = FALSE THEN 'user_suspended'
                    WHEN OLD.is_active IS DISTINCT FROM NEW.is_active AND NEW.is_active = TRUE THEN 'user_activated'
                    ELSE 'user_scope_changed'
                END,
                'users',
                NEW.id::text,
                COALESCE(NEW.college_id, OLD.college_id),
                'success',
                NULL,
                jsonb_build_object(
                    'old_role', OLD.role,
                    'new_role', NEW.role,
                    'old_active', OLD.is_active,
                    'new_active', NEW.is_active
                ),
                v_actor,
                NULL
            );
        END IF;
    ELSIF TG_TABLE_NAME = 'settings' THEN
        PERFORM public.write_admin_audit_log(
            'global_governance',
            'setting_' || LOWER(TG_OP),
            'settings',
            COALESCE(NEW.key, OLD.key),
            NULL,
            'success',
            NULL,
            jsonb_build_object('key', COALESCE(NEW.key, OLD.key), 'new_value', CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE NEW.value END),
            v_actor,
            NULL
        );
    ELSIF TG_TABLE_NAME = 'admins' THEN
        PERFORM public.write_admin_audit_log(
            'admin_registry',
            'admin_' || LOWER(TG_OP),
            'admins',
            COALESCE(NEW.id, OLD.id)::text,
            COALESCE(NEW.institution_id, OLD.institution_id),
            'success',
            NULL,
            jsonb_build_object('role', COALESCE(NEW.role, OLD.role)),
            v_actor,
            NULL
        );
    ELSIF TG_TABLE_NAME = 'events' AND (v_is_admin OR current_setting('role', true) = 'service_role') THEN
        PERFORM public.write_admin_audit_log(
            'event_management',
            'event_' || LOWER(TG_OP),
            'events',
            COALESCE(NEW.id, OLD.id)::text,
            COALESCE(NEW.college_id, OLD.college_id),
            'success',
            NULL,
            jsonb_build_object('title', COALESCE(NEW.title, OLD.title), 'status', COALESCE(NEW.status, OLD.status)),
            v_actor,
            NULL
        );
    ELSIF TG_TABLE_NAME = 'community_posts' AND v_is_admin THEN
        IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND NEW.is_deleted IS DISTINCT FROM OLD.is_deleted) THEN
            PERFORM public.write_admin_audit_log(
                'community_moderation',
                CASE WHEN TG_OP = 'DELETE' THEN 'post_deleted' ELSE 'post_soft_deleted' END,
                'community_posts',
                COALESCE(NEW.id, OLD.id)::text,
                CASE WHEN COALESCE(NEW.college_id, OLD.college_id) ~ '^[0-9a-fA-F-]{36}$' THEN COALESCE(NEW.college_id, OLD.college_id)::uuid ELSE NULL END,
                'success',
                NULL,
                jsonb_build_object('is_deleted', CASE WHEN TG_OP = 'DELETE' THEN TRUE ELSE NEW.is_deleted END),
                v_actor,
                NULL
            );
        END IF;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION public.audit_privileged_table_changes() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
    IF to_regclass('public.users') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_users_governance ON public.users;
        CREATE TRIGGER trg_audit_users_governance AFTER UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.audit_privileged_table_changes();
    END IF;
    IF to_regclass('public.settings') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_settings_governance ON public.settings;
        CREATE TRIGGER trg_audit_settings_governance AFTER INSERT OR UPDATE OR DELETE ON public.settings FOR EACH ROW EXECUTE FUNCTION public.audit_privileged_table_changes();
    END IF;
    IF to_regclass('public.admins') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_admins_registry ON public.admins;
        CREATE TRIGGER trg_audit_admins_registry AFTER INSERT OR UPDATE OR DELETE ON public.admins FOR EACH ROW EXECUTE FUNCTION public.audit_privileged_table_changes();
    END IF;
    IF to_regclass('public.events') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_events_admin ON public.events;
        CREATE TRIGGER trg_audit_events_admin AFTER INSERT OR UPDATE OR DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.audit_privileged_table_changes();
    END IF;
    IF to_regclass('public.community_posts') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_posts_moderation ON public.community_posts;
        CREATE TRIGGER trg_audit_posts_moderation AFTER UPDATE OR DELETE ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.audit_privileged_table_changes();
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. GLOBAL GRANT HYGIENE & UNPROTECTED TABLE LOCKDOWN (SEC-01)
-- ------------------------------------------------------------------------------

REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon;

DO $$
DECLARE
    tbl RECORD;
BEGIN
    -- Revoke anon SELECT from all tables except intentionally public catalog/config tables
    FOR tbl IN
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename NOT IN (
              'colleges', 'college_courses', 'college_facilities', 'college_placements', 'settings'
          )
    LOOP
        EXECUTE format('REVOKE SELECT ON TABLE public.%I FROM anon, PUBLIC', tbl.tablename);
    END LOOP;
END $$;

-- Lock down activation_* tables (Edge Functions / service_role only)
DO $$
DECLARE
    t TEXT;
    pol RECORD;
BEGIN
    FOREACH t IN ARRAY ARRAY['activation_attempts', 'activation_logs', 'activation_sessions'] LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
                EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
            END LOOP;
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
            EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
            EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
        END IF;
    END LOOP;

    -- Enable RLS on college_courses, college_facilities, college_placements
    FOREACH t IN ARRAY ARRAY['college_courses', 'college_facilities', 'college_placements'] LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
            EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
            EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon, authenticated', t);
            EXECUTE format('GRANT INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', t);
            EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
            EXECUTE format('DROP POLICY IF EXISTS "%s_public_read" ON public.%I', t, t);
            EXECUTE format('CREATE POLICY "%s_public_read" ON public.%I FOR SELECT TO anon, authenticated USING (true)', t, t);
            EXECUTE format('DROP POLICY IF EXISTS "%s_admin_write" ON public.%I', t, t);
            EXECUTE format(
                'CREATE POLICY "%s_admin_write" ON public.%I FOR ALL TO authenticated ' ||
                'USING (public.is_active_admin_or_super_admin() AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())) ' ||
                'WITH CHECK (public.is_active_admin_or_super_admin() AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id()))',
                t, t
            );
        END IF;
    END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 5. HARDEN USERS, STUDENTS, ADMINS & COLLEGE-SCOPED RLS (SEC-01, SEC-09, SEC-14)
-- ------------------------------------------------------------------------------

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
       OR (v_new ->> 'identity_status') IS DISTINCT FROM (v_old ->> 'identity_status') THEN
        RAISE EXCEPTION 'Forbidden: Privileged student attributes cannot be modified directly.';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_students_privileged_columns() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
    -- public.users: remove unscoped Admin master users, users_insert_own, users_update_own
    IF to_regclass('public.users') IS NOT NULL THEN
        ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
        REVOKE INSERT, DELETE ON TABLE public.users FROM authenticated;
        GRANT SELECT, UPDATE ON TABLE public.users TO authenticated;

        DROP POLICY IF EXISTS "Admin master users" ON public.users;
        DROP POLICY IF EXISTS "Student read own user" ON public.users;
        DROP POLICY IF EXISTS "users_insert_own" ON public.users;
        DROP POLICY IF EXISTS "users_update_own" ON public.users;
        DROP POLICY IF EXISTS "users-own-update" ON public.users;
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

        CREATE POLICY "users-own-update" ON public.users
            FOR UPDATE TO authenticated
            USING (
                (auth.uid() = id AND public.is_active_authenticated_user())
                OR public.check_is_active_super_admin()
            )
            WITH CHECK (
                (auth.uid() = id AND public.is_active_authenticated_user())
                OR public.check_is_active_super_admin()
            );
    END IF;

    -- public.students: college-scoped active admin + active student self update with column guard
    IF to_regclass('public.students') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_guard_students_privileged_columns ON public.students;
        CREATE TRIGGER trg_guard_students_privileged_columns
        BEFORE UPDATE ON public.students
        FOR EACH ROW
        EXECUTE FUNCTION public.guard_students_privileged_columns();

        ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admin master students" ON public.students;
        DROP POLICY IF EXISTS "Student read own student record" ON public.students;
        DROP POLICY IF EXISTS "students_authenticated_read" ON public.students;
        DROP POLICY IF EXISTS "students_own_update" ON public.students;
        DROP POLICY IF EXISTS "students_admin_manage" ON public.students;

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

        CREATE POLICY "students_own_update" ON public.students
            FOR UPDATE TO authenticated
            USING (auth.uid() = id AND public.is_active_authenticated_user())
            WITH CHECK (auth.uid() = id AND public.is_active_authenticated_user());

        CREATE POLICY "students_admin_manage" ON public.students
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );
    END IF;

    -- public.student_profiles: college-scoped via users
    IF to_regclass('public.student_profiles') IS NOT NULL THEN
        ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admin master student_profiles" ON public.student_profiles;
        DROP POLICY IF EXISTS "Student read own profile" ON public.student_profiles;
        DROP POLICY IF EXISTS "student_profiles_own_manage" ON public.student_profiles;
        DROP POLICY IF EXISTS "student_profiles_admin_manage" ON public.student_profiles;

        CREATE POLICY "student_profiles_own_manage" ON public.student_profiles
            FOR ALL TO authenticated
            USING (user_id = auth.uid() AND public.is_active_authenticated_user())
            WITH CHECK (user_id = auth.uid() AND public.is_active_authenticated_user());

        CREATE POLICY "student_profiles_admin_manage" ON public.student_profiles
            FOR ALL TO authenticated
            USING (public.is_active_admin_for_user(user_id))
            WITH CHECK (public.is_active_admin_for_user(user_id));
    END IF;

    -- public.admins: Super Admin only for writes; self or Super Admin for reads
    IF to_regclass('public.admins') IS NOT NULL THEN
        ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admin master admins" ON public.admins;
        DROP POLICY IF EXISTS "admins_read_own_or_super" ON public.admins;
        DROP POLICY IF EXISTS "admins_super_manage" ON public.admins;

        CREATE POLICY "admins_read_own_or_super" ON public.admins
            FOR SELECT TO authenticated
            USING (
                (id = auth.uid() AND public.is_active_admin_or_super_admin())
                OR public.check_is_active_super_admin()
            );

        CREATE POLICY "admins_super_manage" ON public.admins
            FOR ALL TO authenticated
            USING (public.check_is_active_super_admin())
            WITH CHECK (public.check_is_active_super_admin());
    END IF;

    -- public.colleges: public read, active Super Admin / own-college admin update
    IF to_regclass('public.colleges') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master colleges" ON public.colleges;
        DROP POLICY IF EXISTS "colleges_admin_manage" ON public.colleges;
        CREATE POLICY "colleges_admin_manage" ON public.colleges
            FOR ALL TO authenticated
            USING (
                public.check_is_active_super_admin()
                OR (public.is_active_admin_or_super_admin() AND id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.check_is_active_super_admin()
                OR (public.is_active_admin_or_super_admin() AND id = public.get_caller_college_id())
            );
    END IF;
END $$;

-- College-scoped operational tables (attendance, events, event_registrations, notices, notifications, resources, tasks, clubs, qr_verifications, etc.)
DO $$
BEGIN
    IF to_regclass('public.attendance') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master attendance" ON public.attendance;
        CREATE POLICY "Admin master attendance" ON public.attendance
            FOR ALL TO authenticated
            USING (public.is_active_admin_for_user(COALESCE(student_id, user_id)))
            WITH CHECK (public.is_active_admin_for_user(COALESCE(student_id, user_id)));
    END IF;

    IF to_regclass('public.tasks') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master tasks" ON public.tasks;
        DROP POLICY IF EXISTS "Student read own tasks" ON public.tasks;
        CREATE POLICY "Admin master tasks" ON public.tasks
            FOR ALL TO authenticated
            USING (public.is_active_admin_for_user(user_id))
            WITH CHECK (public.is_active_admin_for_user(user_id));
        CREATE POLICY "Student read own tasks" ON public.tasks
            FOR ALL TO authenticated
            USING (user_id = auth.uid() AND public.is_active_authenticated_user())
            WITH CHECK (user_id = auth.uid() AND public.is_active_authenticated_user());
    END IF;

    IF to_regclass('public.events') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master events" ON public.events;
        DROP POLICY IF EXISTS "Manage events admin" ON public.events;
        DROP POLICY IF EXISTS "Read events all" ON public.events;
        CREATE POLICY "Read events authenticated" ON public.events
            FOR SELECT TO authenticated
            USING (
                status = 'Published'
                OR public.check_is_active_super_admin()
                OR (public.is_active_admin_or_super_admin() AND college_id = public.get_caller_college_id())
            );
        CREATE POLICY "Admin college events" ON public.events
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );
    END IF;

    IF to_regclass('public.event_registrations') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master event_registrations" ON public.event_registrations;
        DROP POLICY IF EXISTS "Manage registrations admin" ON public.event_registrations;
        DROP POLICY IF EXISTS "Cancel own registrations" ON public.event_registrations;
        DROP POLICY IF EXISTS "Register for events" ON public.event_registrations;
        DROP POLICY IF EXISTS "Student cancel event registration" ON public.event_registrations;
        DROP POLICY IF EXISTS "Student register for events" ON public.event_registrations;
        CREATE POLICY "Admin college event_registrations" ON public.event_registrations
            FOR ALL TO authenticated
            USING (
                public.check_is_active_super_admin()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND EXISTS (
                        SELECT 1 FROM public.events e
                        WHERE e.id = event_registrations.event_id
                          AND e.college_id = public.get_caller_college_id()
                    )
                )
            )
            WITH CHECK (
                public.check_is_active_super_admin()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND EXISTS (
                        SELECT 1 FROM public.events e
                        WHERE e.id = event_registrations.event_id
                          AND e.college_id = public.get_caller_college_id()
                    )
                )
            );
        CREATE POLICY "Student register own active" ON public.event_registrations
            FOR INSERT TO authenticated
            WITH CHECK (
                public.is_active_authenticated_user()
                AND (auth.uid() = user_id OR auth.uid() = student_id)
            );
        CREATE POLICY "Student update own active" ON public.event_registrations
            FOR UPDATE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (auth.uid() = user_id OR auth.uid() = student_id)
            )
            WITH CHECK (
                public.is_active_authenticated_user()
                AND (auth.uid() = user_id OR auth.uid() = student_id)
            );
    END IF;

    IF to_regclass('public.college_notices') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master college_notices" ON public.college_notices;
        CREATE POLICY "Admin college college_notices" ON public.college_notices
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );
    END IF;

    IF to_regclass('public.notifications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master notifications" ON public.notifications;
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
                    OR college_id = public.get_caller_college_id()
                    OR target_college = public.get_caller_college_id()
                )
            );
    END IF;

    IF to_regclass('public.resources') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master resources" ON public.resources;
        CREATE POLICY "Admin college resources" ON public.resources
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );
    END IF;

    IF to_regclass('public.clubs') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin manage clubs" ON public.clubs;
        CREATE POLICY "Admin college clubs" ON public.clubs
            FOR ALL TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );
    END IF;

    IF to_regclass('public.qr_verifications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Create qr verifications admin" ON public.qr_verifications;
        DROP POLICY IF EXISTS "View qr verifications admin" ON public.qr_verifications;
        CREATE POLICY "Create qr verifications admin" ON public.qr_verifications
            FOR INSERT TO authenticated
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND verified_by = auth.uid()
            );
        CREATE POLICY "View qr verifications admin" ON public.qr_verifications
            FOR SELECT TO authenticated
            USING (
                public.check_is_active_super_admin()
                OR (
                    public.is_active_admin_or_super_admin()
                    AND EXISTS (
                        SELECT 1 FROM public.event_registrations er
                        JOIN public.events e ON e.id = er.event_id
                        WHERE er.id = qr_verifications.registration_id
                          AND e.college_id = public.get_caller_college_id()
                    )
                )
            );
    END IF;

    IF to_regclass('public.opportunity_applications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master opportunity_applications" ON public.opportunity_applications;
        DROP POLICY IF EXISTS "Student read own applications" ON public.opportunity_applications;
        CREATE POLICY "Admin college opportunity_applications" ON public.opportunity_applications
            FOR ALL TO authenticated
            USING (public.is_active_admin_for_user(user_id))
            WITH CHECK (public.is_active_admin_for_user(user_id));
        CREATE POLICY "Student own opportunity_applications" ON public.opportunity_applications
            FOR ALL TO authenticated
            USING (user_id = auth.uid() AND public.is_active_authenticated_user())
            WITH CHECK (user_id = auth.uid() AND public.is_active_authenticated_user());
    END IF;

    IF to_regclass('public.applications') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Admin master applications" ON public.applications;
        DROP POLICY IF EXISTS "Student read own legacy applications" ON public.applications;
        DROP POLICY IF EXISTS "applications-admin-update" ON public.applications;
        CREATE POLICY "Admin college applications" ON public.applications
            FOR ALL TO authenticated
            USING (public.is_active_admin_for_user(user_id))
            WITH CHECK (public.is_active_admin_for_user(user_id));
        CREATE POLICY "Student own legacy applications" ON public.applications
            FOR ALL TO authenticated
            USING (user_id = auth.uid() AND public.is_active_authenticated_user())
            WITH CHECK (user_id = auth.uid() AND public.is_active_authenticated_user());
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 6. FIX PERMISSIVE USING(true) POLICIES ON COMMUNITY, FORUMS, INNOVATIONS & GAMIFICATION
-- ------------------------------------------------------------------------------

DO $$
DECLARE
    pol RECORD;
    t TEXT;
BEGIN
    -- Community Posts
    IF to_regclass('public.community_posts') IS NOT NULL THEN
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'community_posts' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.community_posts', pol.policyname);
        END LOOP;
        CREATE POLICY "community_posts_auth_select" ON public.community_posts
            FOR SELECT TO authenticated
            USING (
                COALESCE(is_deleted, FALSE) = FALSE
                AND (
                    public.check_is_active_super_admin()
                    OR audience_type IS NULL
                    OR audience_type = 'global'
                    OR college_id IS NULL
                    OR college_id = public.get_caller_college_id()::text
                )
            );
        CREATE POLICY "community_posts_owner_insert" ON public.community_posts
            FOR INSERT TO authenticated
            WITH CHECK (
                public.is_active_authenticated_user()
                AND user_id = auth.uid()
                AND (
                    public.check_is_active_super_admin()
                    OR college_id IS NULL
                    OR college_id = public.get_caller_college_id()::text
                )
            );
        CREATE POLICY "community_posts_owner_or_admin_update" ON public.community_posts
            FOR UPDATE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (
                    user_id = auth.uid()
                    OR public.check_is_active_super_admin()
                    OR (public.is_active_admin_or_super_admin() AND college_id = public.get_caller_college_id()::text)
                )
            )
            WITH CHECK (
                public.is_active_authenticated_user()
                AND (
                    user_id = auth.uid()
                    OR public.check_is_active_super_admin()
                    OR (public.is_active_admin_or_super_admin() AND college_id = public.get_caller_college_id()::text)
                )
            );
        CREATE POLICY "community_posts_owner_or_admin_delete" ON public.community_posts
            FOR DELETE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (
                    user_id = auth.uid()
                    OR public.check_is_active_super_admin()
                    OR (public.is_active_admin_or_super_admin() AND college_id = public.get_caller_college_id()::text)
                )
            );
    END IF;

    -- Community Comments
    IF to_regclass('public.community_comments') IS NOT NULL THEN
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'community_comments' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.community_comments', pol.policyname);
        END LOOP;
        CREATE POLICY "community_comments_auth_select" ON public.community_comments
            FOR SELECT TO authenticated
            USING (COALESCE(is_deleted, FALSE) = FALSE);
        CREATE POLICY "community_comments_owner_insert" ON public.community_comments
            FOR INSERT TO authenticated
            WITH CHECK (public.is_active_authenticated_user() AND user_id = auth.uid());
        CREATE POLICY "community_comments_owner_or_admin_update" ON public.community_comments
            FOR UPDATE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (user_id = auth.uid() OR public.is_active_admin_or_super_admin())
            )
            WITH CHECK (
                public.is_active_authenticated_user()
                AND (user_id = auth.uid() OR public.is_active_admin_or_super_admin())
            );
        CREATE POLICY "community_comments_owner_or_admin_delete" ON public.community_comments
            FOR DELETE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND (user_id = auth.uid() OR public.is_active_admin_or_super_admin())
            );
    END IF;

    -- Community Likes & Comment Likes
    IF to_regclass('public.community_likes') IS NOT NULL THEN
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'community_likes' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.community_likes', pol.policyname);
        END LOOP;
        CREATE POLICY "community_likes_auth_select" ON public.community_likes FOR SELECT TO authenticated USING (true);
        CREATE POLICY "community_likes_owner_insert" ON public.community_likes FOR INSERT TO authenticated WITH CHECK (public.is_active_authenticated_user() AND user_id = auth.uid());
        CREATE POLICY "community_likes_owner_delete" ON public.community_likes FOR DELETE TO authenticated USING (public.is_active_authenticated_user() AND user_id = auth.uid());
    END IF;

    IF to_regclass('public.community_comment_likes') IS NOT NULL THEN
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'community_comment_likes' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.community_comment_likes', pol.policyname);
        END LOOP;
        CREATE POLICY "community_comment_likes_auth_select" ON public.community_comment_likes FOR SELECT TO authenticated USING (true);
        CREATE POLICY "community_comment_likes_owner_insert" ON public.community_comment_likes FOR INSERT TO authenticated WITH CHECK (public.is_active_authenticated_user() AND user_id = auth.uid());
        CREATE POLICY "community_comment_likes_owner_delete" ON public.community_comment_likes FOR DELETE TO authenticated USING (public.is_active_authenticated_user() AND user_id = auth.uid());
    END IF;

    -- Poll Votes (require active authenticated user)
    IF to_regclass('public.poll_votes') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Allow student insert poll_votes" ON public.poll_votes;
        DROP POLICY IF EXISTS "Allow student delete poll_votes" ON public.poll_votes;
        CREATE POLICY "Allow student insert poll_votes" ON public.poll_votes
            FOR INSERT TO authenticated
            WITH CHECK (public.is_active_authenticated_user() AND student_id = auth.uid());
        CREATE POLICY "Allow student delete poll_votes" ON public.poll_votes
            FOR DELETE TO authenticated
            USING (
                public.is_active_authenticated_user()
                AND student_id = auth.uid()
                AND (SELECT allow_vote_change FROM public.polls WHERE id = poll_votes.poll_id) = TRUE
            );
    END IF;

    -- Innovations, Forum, Collaborations, Study Groups, Marketplace, Placement Experiences
    FOREACH t IN ARRAY ARRAY[
        'forum_questions', 'forum_replies', 'forum_upvotes',
        'innovations', 'collaboration_applications', 'project_collaborations',
        'study_group_members', 'marketplace_items', 'placement_experiences'
    ] LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
                EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
            END LOOP;
            EXECUTE format('CREATE POLICY "%s_auth_select" ON public.%I FOR SELECT TO authenticated USING (true)', t, t);
            EXECUTE format('CREATE POLICY "%s_owner_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_active_authenticated_user() AND user_id = auth.uid())', t, t);
            EXECUTE format('CREATE POLICY "%s_owner_update" ON public.%I FOR UPDATE TO authenticated USING (public.is_active_authenticated_user() AND (user_id = auth.uid() OR public.is_active_admin_for_user(user_id))) WITH CHECK (public.is_active_authenticated_user() AND (user_id = auth.uid() OR public.is_active_admin_for_user(user_id)))', t, t);
            EXECUTE format('CREATE POLICY "%s_owner_delete" ON public.%I FOR DELETE TO authenticated USING (public.is_active_authenticated_user() AND (user_id = auth.uid() OR public.is_active_admin_for_user(user_id)))', t, t);
        END IF;
    END LOOP;

    IF to_regclass('public.study_groups') IS NOT NULL THEN
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'study_groups' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.study_groups', pol.policyname);
        END LOOP;
        CREATE POLICY "study_groups_auth_select" ON public.study_groups FOR SELECT TO authenticated USING (true);
        CREATE POLICY "study_groups_active_insert" ON public.study_groups FOR INSERT TO authenticated WITH CHECK (public.is_active_authenticated_user());
        CREATE POLICY "study_groups_admin_manage" ON public.study_groups FOR ALL TO authenticated
            USING (public.is_active_admin_or_super_admin() AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id()))
            WITH CHECK (public.is_active_admin_or_super_admin() AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id()));
    END IF;

    -- Daily Challenges: Super Admin write only, authenticated read published
    IF to_regclass('public.daily_challenges') IS NOT NULL THEN
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'daily_challenges' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.daily_challenges', pol.policyname);
        END LOOP;
        CREATE POLICY "daily_challenges_auth_read" ON public.daily_challenges
            FOR SELECT TO authenticated
            USING (COALESCE(status, 'published') = 'published' OR public.check_is_active_super_admin());
        CREATE POLICY "daily_challenges_super_manage" ON public.daily_challenges
            FOR ALL TO authenticated
            USING (public.check_is_active_super_admin())
            WITH CHECK (public.check_is_active_super_admin());
    END IF;

    -- Lock down remaining gamification/progress tables from direct writes and drop broken OR user_id IS NOT NULL policies
    FOREACH t IN ARRAY ARRAY[
        'challenge_attempts', 'daily_challenge_attempts', 'student_challenge_progress',
        'student_streaks', 'xp_transactions', 'daily_quiz_answers', 'daily_quiz_attempts',
        'daily_task_completions', 'reward_transactions', 'explore_quiz_attempts'
    ] LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
                EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
            END LOOP;
            EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', t);
            EXECUTE format('GRANT SELECT ON TABLE public.%I TO authenticated', t);
            EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', t);
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        END IF;
    END LOOP;

    -- Clean own-read policies on gamification tables (handle user_id vs student_id)
    IF to_regclass('public.challenge_attempts') IS NOT NULL THEN
        CREATE POLICY "challenge_attempts_own_read" ON public.challenge_attempts FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;
    IF to_regclass('public.daily_challenge_attempts') IS NOT NULL THEN
        CREATE POLICY "daily_challenge_attempts_own_read" ON public.daily_challenge_attempts FOR SELECT TO authenticated USING (COALESCE(user_id, student_id) = auth.uid() OR public.is_active_admin_for_user(COALESCE(user_id, student_id)));
    END IF;
    IF to_regclass('public.student_challenge_progress') IS NOT NULL THEN
        CREATE POLICY "student_challenge_progress_own_read" ON public.student_challenge_progress FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;
    IF to_regclass('public.student_streaks') IS NOT NULL THEN
        CREATE POLICY "student_streaks_own_read" ON public.student_streaks FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;
    IF to_regclass('public.xp_transactions') IS NOT NULL THEN
        CREATE POLICY "xp_transactions_own_read" ON public.xp_transactions FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_active_admin_for_user(student_id));
    END IF;
    IF to_regclass('public.daily_quiz_answers') IS NOT NULL THEN
        CREATE POLICY "daily_quiz_answers_own_read" ON public.daily_quiz_answers FOR SELECT TO authenticated USING (COALESCE(student_id, user_id) = auth.uid() OR public.is_active_admin_for_user(COALESCE(student_id, user_id)));
    END IF;
    IF to_regclass('public.daily_quiz_attempts') IS NOT NULL THEN
        CREATE POLICY "daily_quiz_attempts_own_read" ON public.daily_quiz_attempts FOR SELECT TO authenticated USING (COALESCE(student_id, user_id) = auth.uid() OR public.is_active_admin_for_user(COALESCE(student_id, user_id)));
    END IF;
    IF to_regclass('public.daily_task_completions') IS NOT NULL THEN
        CREATE POLICY "daily_task_completions_own_read" ON public.daily_task_completions FOR SELECT TO authenticated USING (COALESCE(student_id, user_id) = auth.uid() OR public.is_active_admin_for_user(COALESCE(student_id, user_id)));
    END IF;
    IF to_regclass('public.reward_transactions') IS NOT NULL THEN
        CREATE POLICY "reward_transactions_own_read" ON public.reward_transactions FOR SELECT TO authenticated USING (COALESCE(student_id, user_id) = auth.uid() OR public.is_active_admin_for_user(COALESCE(student_id, user_id)));
    END IF;
    IF to_regclass('public.explore_quiz_attempts') IS NOT NULL THEN
        CREATE POLICY "explore_quiz_attempts_own_read" ON public.explore_quiz_attempts FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_active_admin_for_user(user_id));
    END IF;

    -- Also clean redundant permissive policies on reward_catalog, reward_redemptions, student_career_goals, student_roadmap_progress
    IF to_regclass('public.reward_catalog') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Everyone can view active rewards" ON public.reward_catalog;
    END IF;
    IF to_regclass('public.reward_redemptions') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Students can view own redemptions" ON public.reward_redemptions;
    END IF;
    IF to_regclass('public.student_career_goals') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Students manage own career goals" ON public.student_career_goals;
        DROP POLICY IF EXISTS "Students view own career goals" ON public.student_career_goals;
        CREATE POLICY "student_career_goals_own_read" ON public.student_career_goals FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_active_admin_for_user(user_id));
    END IF;
    IF to_regclass('public.student_roadmap_progress') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Students update own roadmap progress" ON public.student_roadmap_progress;
        DROP POLICY IF EXISTS "Students view own roadmap progress" ON public.student_roadmap_progress;
        CREATE POLICY "student_roadmap_progress_own_read" ON public.student_roadmap_progress FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_active_admin_for_user(user_id));
        CREATE POLICY "student_roadmap_progress_own_write" ON public.student_roadmap_progress FOR ALL TO authenticated
            USING (user_id = auth.uid() AND public.is_active_authenticated_user())
            WITH CHECK (user_id = auth.uid() AND public.is_active_authenticated_user());
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 7. QUIZ ANSWER KEY COLUMN PROTECTION & ANONYMOUS GRIEVANCE PRIVACY (SEC-03, SEC-09)
-- ------------------------------------------------------------------------------

-- Hide correct_option & explanation from direct PostgREST SELECT for students
DO $$
BEGIN
    IF to_regclass('public.daily_quiz_questions') IS NOT NULL THEN
        REVOKE SELECT ON TABLE public.daily_quiz_questions FROM anon, authenticated, PUBLIC;
        GRANT SELECT (id, quiz_id, question_number, question_text, option_a, option_b, option_c, option_d, created_at)
            ON TABLE public.daily_quiz_questions TO authenticated;
        GRANT INSERT, UPDATE, DELETE ON TABLE public.daily_quiz_questions TO authenticated;
        DROP POLICY IF EXISTS "Students can view published quiz questions" ON public.daily_quiz_questions;
        DROP POLICY IF EXISTS "Super admin manage daily quiz questions" ON public.daily_quiz_questions;
        CREATE POLICY "Students can view published quiz questions" ON public.daily_quiz_questions
            FOR SELECT TO authenticated
            USING (
                public.check_is_active_super_admin()
                OR EXISTS (SELECT 1 FROM public.daily_quizzes q WHERE q.id = daily_quiz_questions.quiz_id AND q.status = 'published')
            );
        CREATE POLICY "Super admin manage daily quiz questions" ON public.daily_quiz_questions
            FOR ALL TO authenticated
            USING (public.check_is_active_super_admin())
            WITH CHECK (public.check_is_active_super_admin());
    END IF;

    IF to_regclass('public.explore_quiz_questions') IS NOT NULL THEN
        REVOKE SELECT ON TABLE public.explore_quiz_questions FROM anon, authenticated, PUBLIC;
        GRANT SELECT (id, quiz_id, question_number, question_text, option_a, option_b, option_c, option_d, created_at)
            ON TABLE public.explore_quiz_questions TO authenticated;
        GRANT INSERT, UPDATE, DELETE ON TABLE public.explore_quiz_questions TO authenticated;
        DROP POLICY IF EXISTS "Public quiz questions readable" ON public.explore_quiz_questions;
        DROP POLICY IF EXISTS "Super admin manage explore quiz questions" ON public.explore_quiz_questions;
        CREATE POLICY "Public quiz questions readable" ON public.explore_quiz_questions
            FOR SELECT TO authenticated
            USING (
                public.check_is_active_super_admin()
                OR EXISTS (SELECT 1 FROM public.explore_quizzes q WHERE q.id = explore_quiz_questions.quiz_id AND q.is_published = TRUE)
            );
        CREATE POLICY "Super admin manage explore quiz questions" ON public.explore_quiz_questions
            FOR ALL TO authenticated
            USING (public.check_is_active_super_admin())
            WITH CHECK (public.check_is_active_super_admin());
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_admin_quiz_questions(p_quiz_id UUID)
RETURNS SETOF public.daily_quiz_questions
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
    SELECT * FROM public.daily_quiz_questions
    WHERE quiz_id = p_quiz_id
    ORDER BY question_number ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_quiz_questions(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_quiz_questions(UUID) TO authenticated, service_role;

-- Protect anonymous grievance user_id on direct public.issues SELECT
DO $$
BEGIN
    IF to_regclass('public.issues') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Student read own support issues" ON public.issues;
        DROP POLICY IF EXISTS "Admin master issues" ON public.issues;
        DROP POLICY IF EXISTS "Student write own support issues" ON public.issues;

        CREATE POLICY "Student read own support issues" ON public.issues
            FOR SELECT TO authenticated
            USING (user_id = auth.uid());

        CREATE POLICY "Student write own support issues" ON public.issues
            FOR INSERT TO authenticated
            WITH CHECK (public.is_active_authenticated_user() AND user_id = auth.uid());

        CREATE POLICY "Admin non-anonymous issues read" ON public.issues
            FOR SELECT TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND COALESCE(is_anonymous, FALSE) = FALSE
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );

        CREATE POLICY "Admin college issues write" ON public.issues
            FOR UPDATE TO authenticated
            USING (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            )
            WITH CHECK (
                public.is_active_admin_or_super_admin()
                AND (public.check_is_active_super_admin() OR college_id = public.get_caller_college_id())
            );
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_approved_campus_issues(p_college_id UUID DEFAULT NULL)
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
    response TEXT,
    created_at TIMESTAMPTZ,
    user_id UUID
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_caller_college UUID := public.get_caller_college_id();
    v_is_super BOOLEAN := public.check_is_active_super_admin();
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required.';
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
        i.response::TEXT,
        i.created_at,
        CASE WHEN COALESCE(i.is_anonymous, FALSE) THEN NULL::UUID ELSE i.user_id END AS user_id
    FROM public.issues i
    WHERE i.triage_status = 'approved'
      AND (
          (v_is_super AND (p_college_id IS NULL OR i.college_id = p_college_id))
          OR (NOT v_is_super AND i.college_id = v_caller_college)
      )
    ORDER BY i.created_at DESC
    LIMIT 100;
END;
$$;

REVOKE ALL ON FUNCTION public.get_approved_campus_issues(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_approved_campus_issues(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_admin_grievance_status(
    p_issue_id TEXT,
    p_status TEXT DEFAULT NULL,
    p_triage_status TEXT DEFAULT NULL,
    p_response TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_issue RECORD;
    v_is_super BOOLEAN := public.check_is_active_super_admin();
    v_caller_college UUID := public.get_caller_college_id();
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Active admin privileges required.';
    END IF;

    SELECT id, college_id, status, triage_status INTO v_issue
    FROM public.issues
    WHERE id::text = TRIM(COALESCE(p_issue_id, ''))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Grievance record not found.';
    END IF;

    IF NOT v_is_super AND (v_issue.college_id IS NULL OR v_issue.college_id != v_caller_college) THEN
        RAISE EXCEPTION 'Forbidden: Cross-college grievance modification denied.';
    END IF;

    UPDATE public.issues
    SET status = COALESCE(NULLIF(TRIM(p_status), ''), status),
        triage_status = COALESCE(NULLIF(TRIM(p_triage_status), ''), triage_status),
        response = COALESCE(p_response, response),
        updated_at = NOW()
    WHERE id = v_issue.id;

    PERFORM public.write_admin_audit_log(
        'grievance_moderation',
        'grievance_updated',
        'issues',
        v_issue.id::text,
        v_issue.college_id,
        'success',
        NULL,
        jsonb_build_object('status', p_status, 'triage_status', p_triage_status),
        auth.uid(),
        NULL
    );

    RETURN jsonb_build_object('success', true, 'id', v_issue.id);
END;
$$;

REVOKE ALL ON FUNCTION public.update_admin_grievance_status(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_admin_grievance_status(TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 8. HARDEN ALL REMAINING SECURITY DEFINER FUNCTIONS (SEC-01, SEC-02, SEC-03)
-- ------------------------------------------------------------------------------

-- 8a. CRITICAL: Never trust raw_user_meta_data->>'role' on signup!
CREATE OR REPLACE FUNCTION public.handle_new_user_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_full_name TEXT;
    v_roll_number TEXT;
    v_dob DATE;
    v_pin TEXT;
BEGIN
    v_full_name := LEFT(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), NEW.email, 'Student'), 120);
    v_roll_number := LEFT(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'roll_number'), ''), 'PENDING'), 40);
    BEGIN
        v_dob := (NEW.raw_user_meta_data->>'date_of_birth')::DATE;
    EXCEPTION WHEN OTHERS THEN
        v_dob := NULL;
    END;
    v_pin := LEFT(COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'pin_number'), ''), 'PENDING'), 40);

    -- Force role = 'student' on public signup; admin accounts must be provisioned via service_role/create_college_admin
    INSERT INTO public.users (
        id, email, full_name, role, pin_number, date_of_birth, is_password_set, first_login_completed, is_active
    )
    VALUES (
        NEW.id, NEW.email, v_full_name, 'student', v_pin, v_dob, FALSE, FALSE, TRUE
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.students (
        id, roll_number, full_name, email, pin_number, date_of_birth, is_password_set, year
    )
    VALUES (
        NEW.id, v_roll_number, v_full_name, NEW.email, v_pin, v_dob, FALSE, '1st Year'
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 8b. Revoke anon/authenticated access to get_student_email_for_login (prevent roll->email enumeration)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='get_student_email_for_login') THEN
        REVOKE ALL ON FUNCTION public.get_student_email_for_login(TEXT) FROM PUBLIC, anon, authenticated;
        GRANT EXECUTE ON FUNCTION public.get_student_email_for_login(TEXT) TO service_role;
    END IF;
END $$;

-- 8c. Harden get_college_dashboard_stats (both text and uuid overloads)
CREATE OR REPLACE FUNCTION public.get_college_dashboard_stats(p_college_id text)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_college_uuid UUID;
    v_is_super BOOLEAN := public.check_is_active_super_admin();
    v_caller_college UUID := public.get_caller_college_id();
    v_active_students INTEGER := 0;
    v_total_grievances INTEGER := 0;
    v_pending_grievances INTEGER := 0;
    v_review_grievances INTEGER := 0;
    v_resolved_grievances INTEGER := 0;
    v_total_notifications INTEGER := 0;
    v_total_resources INTEGER := 0;
    v_total_events INTEGER := 0;
    v_total_suggestions INTEGER := 0;
BEGIN
    IF NOT public.is_active_admin_or_super_admin() THEN
        RAISE EXCEPTION 'Forbidden: Active admin privileges required.';
    END IF;

    BEGIN
        v_college_uuid := NULLIF(TRIM(p_college_id), '')::UUID;
    EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Invalid college_id UUID format.';
    END;

    IF NOT v_is_super AND (v_college_uuid IS NULL OR v_college_uuid != v_caller_college) THEN
        RAISE EXCEPTION 'Forbidden: Cannot access dashboard metrics for another college.';
    END IF;

    SELECT COUNT(DISTINCT id) INTO v_active_students FROM public.students WHERE college_id = v_college_uuid;
    IF v_active_students = 0 THEN
        SELECT COUNT(DISTINCT id) INTO v_active_students FROM public.users WHERE college_id = v_college_uuid AND role = 'student';
    END IF;

    SELECT COUNT(*),
           COUNT(*) FILTER (WHERE status = 'pending'),
           COUNT(*) FILTER (WHERE status IN ('in_progress', 'under_review')),
           COUNT(*) FILTER (WHERE status = 'resolved')
    INTO v_total_grievances, v_pending_grievances, v_review_grievances, v_resolved_grievances
    FROM public.issues WHERE college_id = v_college_uuid;

    SELECT COUNT(*) INTO v_total_suggestions FROM public.support_suggestions WHERE college_id = v_college_uuid;
    SELECT COUNT(*) INTO v_total_notifications FROM public.notifications WHERE college_id = v_college_uuid;
    SELECT COUNT(*) INTO v_total_resources FROM public.resources WHERE college_id = v_college_uuid;
    SELECT COUNT(*) INTO v_total_events FROM public.events WHERE college_id = v_college_uuid;

    RETURN json_build_object(
        'active_students', v_active_students,
        'total_students', v_active_students,
        'total_grievances', v_total_grievances,
        'pending_grievances', v_pending_grievances,
        'review_grievances', v_review_grievances,
        'resolved_grievances', v_resolved_grievances,
        'total_notifications', v_total_notifications,
        'total_resources', v_total_resources,
        'total_events', v_total_events,
        'total_suggestions', v_total_suggestions
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_college_dashboard_stats(p_college_id uuid)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RETURN public.get_college_dashboard_stats(p_college_id::text);
END;
$$;

REVOKE ALL ON FUNCTION public.get_college_dashboard_stats(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_college_dashboard_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_college_dashboard_stats(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_college_dashboard_stats(uuid) TO authenticated, service_role;

-- 8d. Harden admin password & user creation RPCs + audit logging
CREATE OR REPLACE FUNCTION public.change_user_password_by_admin(target_user_id uuid, new_plain_password text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    v_target_role TEXT;
BEGIN
    IF NOT public.is_active_admin_for_user(target_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: You do not have authority over this user.';
    END IF;

    SELECT LOWER(TRIM(COALESCE(role, 'student'))) INTO v_target_role
    FROM public.users WHERE id = target_user_id;

    IF v_target_role IN ('super_admin', 'admin', 'inst_admin', 'college_admin', 'campus_admin')
       AND NOT public.check_is_active_super_admin() THEN
        RAISE EXCEPTION 'Unauthorized: Only Super Administrators can reset administrator passwords.';
    END IF;

    IF NOT public.is_strong_admin_password(new_plain_password) THEN
        RAISE EXCEPTION 'Password must be at least 12 characters with uppercase, lowercase, number, and special character.';
    END IF;

    UPDATE auth.users
    SET encrypted_password = crypt(new_plain_password, gen_salt('bf', 10)),
        updated_at = now()
    WHERE id = target_user_id;

    -- Revoke active refresh tokens for target user
    DELETE FROM auth.refresh_tokens WHERE user_id = target_user_id::text;

    PERFORM set_config('app.trusted_rpc', 'true', true);
    UPDATE public.users SET is_password_set = TRUE, first_login_completed = TRUE WHERE id = target_user_id;
    UPDATE public.students SET is_password_set = TRUE WHERE id = target_user_id;

    PERFORM public.write_admin_audit_log(
        'credential_management',
        'admin_password_reset',
        'users',
        target_user_id::text,
        NULL,
        'success',
        NULL,
        jsonb_build_object('target_role', v_target_role),
        auth.uid(),
        NULL
    );

    RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_new_user_by_admin(p_email text, p_password text, p_full_name text, p_role text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_role TEXT := LOWER(TRIM(COALESCE(p_role, 'student')));
BEGIN
    IF NOT public.check_is_active_super_admin() THEN
        RAISE EXCEPTION 'Unauthorized: Only active Super Administrators can create administrative users.';
    END IF;

    IF v_role NOT IN ('student', 'faculty', 'admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin') THEN
        RAISE EXCEPTION 'Invalid role specified.';
    END IF;

    IF NOT public.is_strong_admin_password(p_password) THEN
        RAISE EXCEPTION 'Password must meet complexity requirements (>= 12 chars, upper, lower, digit, symbol).';
    END IF;

    v_user_id := gen_random_uuid();

    INSERT INTO auth.users (
        instance_id, id, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, aud, role, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
    )
    VALUES (
        '00000000-0000-0000-0000-000000000000', v_user_id, LOWER(TRIM(p_email)),
        crypt(p_password, gen_salt('bf', 10)), now(),
        '{"provider": "email", "providers": ["email"]}'::jsonb,
        jsonb_build_object('full_name', TRIM(p_full_name), 'role', v_role),
        'authenticated', 'authenticated', now(), now(), '', '', '', ''
    );

    PERFORM public.write_admin_audit_log(
        'account_provisioning',
        'create_user_by_admin',
        'users',
        v_user_id::text,
        NULL,
        'success',
        NULL,
        jsonb_build_object('role', v_role),
        auth.uid(),
        NULL
    );

    RETURN v_user_id;
END;
$$;

-- Also add audit logging to create_college_admin, update_admin_password, delete_college_admin
CREATE OR REPLACE FUNCTION public.update_admin_password(target_admin_id uuid, new_password text)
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

    UPDATE auth.users SET encrypted_password = encrypted_pw, updated_at = now() WHERE id = target_admin_id;
    IF FOUND THEN
        DELETE FROM auth.refresh_tokens WHERE user_id = target_admin_id::text;
        PERFORM public.write_admin_audit_log('credential_management', 'update_admin_password', 'users', target_admin_id::text, NULL, 'success', NULL, '{}'::jsonb, auth.uid(), 'super_admin');
        RETURN json_build_object('success', true);
    ELSE
        RETURN json_build_object('error', 'Administrator not found.');
    END IF;
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('error', 'Unable to update administrator password.');
END;
$$;

REVOKE ALL ON FUNCTION public.change_user_password_by_admin(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_new_user_by_admin(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_admin_password(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_college_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_user_password_by_admin(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_new_user_by_admin(text, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_admin_password(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_college_admin(uuid) TO authenticated, service_role;

-- Harden trigger/utility search_paths
ALTER FUNCTION public.delete_auth_user() SET search_path = public, auth, pg_temp;
ALTER FUNCTION public.on_event_published_notify() SET search_path = public, pg_temp;
ALTER FUNCTION public.complete_roadmap_phase(varchar, varchar, integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.select_student_career(varchar, varchar, varchar, varchar, varchar, varchar, varchar) SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.delete_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.on_event_published_notify() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_roadmap_phase(varchar, varchar, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.select_student_career(varchar, varchar, varchar, varchar, varchar, varchar, varchar) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_roadmap_phase(varchar, varchar, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.select_student_career(varchar, varchar, varchar, varchar, varchar, varchar, varchar) TO authenticated, service_role;

-- 8e. Harden QR Token Issuance & Verification (secret from internal_signing_keys + event registration check)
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
    v_secret TEXT;
    v_college_id UUID;
    v_feedx_id TEXT;
    v_expires_at TIMESTAMPTZ;
    v_payload TEXT;
BEGIN
    IF NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: Active authenticated session required.';
    END IF;

    IF p_token_type NOT IN ('student_id', 'event_ticket') THEN
        RAISE EXCEPTION 'Invalid QR token type.';
    END IF;

    IF p_token_type = 'event_ticket' THEN
        IF p_event_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM public.event_registrations er
            WHERE er.event_id = p_event_id
              AND (er.user_id = v_uid OR er.student_id = v_uid)
              AND COALESCE(er.status, 'registered') != 'cancelled'
        ) THEN
            RAISE EXCEPTION 'Forbidden: No active event registration found for this ticket.';
        END IF;
    END IF;

    SELECT u.college_id, COALESCE(s.feedx_id, u.feedx_id)
    INTO v_college_id, v_feedx_id
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_uid;

    SELECT secret_hex INTO v_secret FROM public.internal_signing_keys WHERE key_name = 'qr_hmac_v1';

    v_nonce := encode(gen_random_bytes(16), 'hex');
    v_expires_at := NOW() + make_interval(secs => v_ttl);
    v_payload := v_nonce || '|' || v_uid::text || '|' || p_token_type || '|' || COALESCE(p_event_id::text, '') || '|' || extract(epoch from v_expires_at)::bigint::text;
    v_sig := encode(hmac(convert_to(v_payload, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex');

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

    SELECT u.id, u.full_name, u.email, u.college_id, u.is_active, s.roll_number, s.feedx_id, s.quizue_id, s.year, s.identity_status
    INTO v_user
    FROM public.users u
    LEFT JOIN public.students s ON s.id = u.id
    WHERE u.id = v_row.user_id;

    IF COALESCE(v_user.is_active, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Student account is suspended or inactive.';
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

REVOKE ALL ON FUNCTION public.issue_signed_qr_token(TEXT, UUID, INT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.verify_signed_qr_token(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_signed_qr_token(TEXT, UUID, INT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.verify_signed_qr_token(TEXT, UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 9. REWARD ENGINE: SERVER-AUTHORITATIVE ACTIVITY ELIGIBILITY & ACCOUNTING (SEC-03)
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

    -- Rate limit reward claims (60 claims / 10 mins per student)
    v_rl := public.check_rate_limit('rpc:award:' || p_student_id::text, 60, 600);
    IF COALESCE((v_rl ->> 'allowed')::boolean, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Rate limit exceeded for reward claims. Retry after % seconds.', COALESCE(v_rl ->> 'retry_after_seconds', '60');
    END IF;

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
    ELSIF p_activity_type = 'daily_challenge' THEN
        v_tokens_reward := 20;
        v_daily_cap := 3;
    ELSE
        RAISE EXCEPTION 'Invalid or unsupported activity_type: %', p_activity_type;
    END IF;

    -- Idempotency check BEFORE eligibility error on already-awarded retries
    IF EXISTS (
        SELECT 1 FROM public.reward_transactions
        WHERE (user_id = p_student_id OR student_id = p_student_id)
          AND source_type = p_activity_type
          AND source_id = v_ref_id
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
    IF p_activity_type IN ('home_daily_quiz', 'daily_mission_quiz', 'daily_quiz', 'daily_task_quiz', 'explore_quiz', 'quick_quiz', 'quiz_completed') THEN
        SELECT (
            EXISTS (
                SELECT 1 FROM public.daily_quiz_attempts dqa
                WHERE (dqa.user_id = p_student_id OR dqa.student_id = p_student_id)
                  AND dqa.status = 'COMPLETED'
                  AND (dqa.id::text = v_ref_id OR dqa.quiz_id::text = v_ref_id)
            )
            OR EXISTS (
                SELECT 1 FROM public.explore_quiz_attempts eqa
                WHERE eqa.user_id = p_student_id
                  AND (eqa.id::text = v_ref_id OR eqa.quiz_id::text = v_ref_id)
            )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed quiz attempt not found for reference %.', v_ref_id;
        END IF;

    ELSIF p_activity_type IN ('home_daily_quick_learn', 'daily_mission_quick_learn', 'daily_quick_learn', 'explore_quick_learn', 'quick_learn', 'lesson_completed') THEN
        SELECT EXISTS (
            SELECT 1 FROM public.student_lesson_progress slp
            LEFT JOIN public.quick_learn_lessons qll ON qll.id = slp.lesson_id
            WHERE slp.user_id = p_student_id
              AND slp.completed = TRUE
              AND (slp.lesson_id::text = v_ref_id OR slp.id::text = v_ref_id OR qll.slug = v_ref_id)
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed Quick Learn lesson not found for reference %.', v_ref_id;
        END IF;

    ELSIF p_activity_type = 'resource_read' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.resources r WHERE r.id::text = v_ref_id
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Valid academic resource not found for reference %.', v_ref_id;
        END IF;

    ELSIF p_activity_type = 'poll_voted' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.poll_votes pv
            WHERE pv.student_id = p_student_id
              AND (pv.poll_id::text = v_ref_id OR pv.id::text = v_ref_id)
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Poll vote record not found for reference %.', v_ref_id;
        END IF;

    ELSIF p_activity_type IN ('roadmap_task', 'roadmap_completed', 'roadmap', 'phase_completed', 'home_daily_roadmap') THEN
        SELECT EXISTS (
            SELECT 1 FROM public.student_roadmap_progress srp
            WHERE srp.user_id = p_student_id
              AND (
                  jsonb_array_length(COALESCE(srp.completed_phase_ids, '[]'::jsonb)) > 0
                  OR jsonb_array_length(COALESCE(srp.completed_task_ids, '[]'::jsonb)) > 0
              )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed roadmap progress not found.';
        END IF;

    ELSIF p_activity_type = 'daily_challenge' THEN
        SELECT EXISTS (
            SELECT 1 FROM public.daily_challenge_attempts dca
            WHERE (dca.user_id = p_student_id OR dca.student_id = p_student_id)
              AND dca.is_correct = TRUE
              AND (dca.challenge_id::text = v_ref_id OR dca.id::text = v_ref_id)
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Correct daily challenge attempt not found for reference %.', v_ref_id;
        END IF;

    ELSIF p_activity_type IN ('daily_task', 'daily_mission') THEN
        SELECT (
            EXISTS (
                SELECT 1 FROM public.daily_task_completions dtc
                WHERE (dtc.user_id = p_student_id OR dtc.student_id = p_student_id)
                  AND (dtc.task_id = v_ref_id OR dtc.id::text = v_ref_id)
            )
            OR EXISTS (
                SELECT 1 FROM public.tasks t
                WHERE t.user_id = p_student_id AND t.completed = TRUE AND t.id::text = v_ref_id
            )
        ) INTO v_eligible;
        IF NOT v_eligible THEN
            RAISE EXCEPTION 'Eligibility check failed: Completed daily task not found for reference %.', v_ref_id;
        END IF;
    END IF;

    -- Enforce per-activity daily cap & global 250-token daily cap
    SELECT COUNT(*) INTO v_today_count
    FROM public.reward_transactions
    WHERE (user_id = p_student_id OR student_id = p_student_id)
      AND source_type = p_activity_type
      AND created_at >= CURRENT_DATE::timestamptz;

    IF v_today_count >= v_daily_cap THEN
        RAISE EXCEPTION 'Daily limit reached for activity %.', p_activity_type;
    END IF;

    SELECT COALESCE(SUM(points), 0) INTO v_today_tokens
    FROM public.reward_transactions
    WHERE (user_id = p_student_id OR student_id = p_student_id)
      AND created_at >= CURRENT_DATE::timestamptz;

    IF v_today_tokens + v_tokens_reward > 250 THEN
        RAISE EXCEPTION 'Daily maximum Task Token earning cap reached.';
    END IF;

    -- Deterministic atomic ledger writes (no swallowed accounting errors)
    INSERT INTO public.reward_transactions (user_id, student_id, source_type, source_id, coins, points)
    VALUES (p_student_id, p_student_id, p_activity_type, v_ref_id, 0, v_tokens_reward);

    INSERT INTO public.coin_transactions (student_id, user_id, amount, activity_type, reference_id, description)
    VALUES (p_student_id, p_student_id, v_tokens_reward, p_activity_type, v_ref_id, 'Earned +' || v_tokens_reward || ' Task Tokens');

    INSERT INTO public.fx_transactions (user_id, amount, source_type, source_id, description)
    VALUES (p_student_id, v_tokens_reward, p_activity_type, v_ref_id, 'Earned +' || v_tokens_reward || ' Task Tokens');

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

-- Harden complete_daily_login_task: delegate to award_student_activity (no free Gold Coin mint!)
CREATE OR REPLACE FUNCTION public.complete_daily_login_task(p_student_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_res JSONB;
BEGIN
    IF v_uid IS NULL OR v_uid != p_student_id OR NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: You can only complete daily login for your own active account.';
    END IF;

    INSERT INTO public.daily_task_completions (user_id, student_id, task_type, task_date, task_id, coins_earned, status)
    VALUES (p_student_id, p_student_id, 'daily_login', CURRENT_DATE, 'daily_login_' || CURRENT_DATE::text, 0, 'COMPLETED')
    ON CONFLICT DO NOTHING;

    v_res := public.award_student_activity(p_student_id, 'daily_login', 0, 10, 'daily_login_' || CURRENT_DATE::text);
    RETURN v_res;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_daily_login_task(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_daily_login_task(UUID) TO authenticated, service_role;

-- Authoritative Quiz, Lesson, Challenge & Task RPCs
CREATE OR REPLACE FUNCTION public.start_or_get_quiz_attempt(p_quiz_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_row public.daily_quiz_attempts;
BEGIN
    IF NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: Active authenticated account required.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.daily_quizzes WHERE id = p_quiz_id AND status = 'published')
       AND NOT EXISTS (SELECT 1 FROM public.explore_quizzes WHERE id = p_quiz_id AND is_published = TRUE) THEN
        RAISE EXCEPTION 'Quiz not found or not published.';
    END IF;

    SELECT * INTO v_row
    FROM public.daily_quiz_attempts
    WHERE (user_id = v_uid OR student_id = v_uid) AND quiz_id = p_quiz_id
    ORDER BY created_at DESC
    LIMIT 1;

    IF FOUND THEN
        RETURN to_jsonb(v_row);
    END IF;

    INSERT INTO public.daily_quiz_attempts (user_id, student_id, quiz_id, status, current_question)
    VALUES (v_uid, v_uid, p_quiz_id, 'IN_PROGRESS', 1)
    RETURNING * INTO v_row;

    RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.save_quiz_answer_secure(
    p_attempt_id UUID,
    p_question_id UUID,
    p_selected_option TEXT,
    p_question_number INT DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_opt TEXT := UPPER(TRIM(COALESCE(p_selected_option, '')));
    v_attempt RECORD;
BEGIN
    IF NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: Active authenticated account required.';
    END IF;

    IF v_opt NOT IN ('A', 'B', 'C', 'D') THEN
        RAISE EXCEPTION 'Invalid option selected.';
    END IF;

    SELECT id, user_id, student_id, quiz_id, status INTO v_attempt
    FROM public.daily_quiz_attempts
    WHERE id = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND OR COALESCE(v_attempt.user_id, v_attempt.student_id) != v_uid THEN
        RAISE EXCEPTION 'Forbidden: Quiz attempt not owned by caller.';
    END IF;

    IF v_attempt.status = 'COMPLETED' THEN
        RAISE EXCEPTION 'Quiz attempt already completed.';
    END IF;

    INSERT INTO public.daily_quiz_answers (attempt_id, question_id, user_id, student_id, selected_option)
    VALUES (p_attempt_id, p_question_id, v_uid, v_uid, v_opt)
    ON CONFLICT (attempt_id, question_id) DO UPDATE
    SET selected_option = EXCLUDED.selected_option,
        answered_at = NOW();

    UPDATE public.daily_quiz_attempts
    SET current_question = GREATEST(1, COALESCE(p_question_number, 1)),
        updated_at = NOW()
    WHERE id = p_attempt_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

DROP FUNCTION IF EXISTS public.submit_daily_quiz_attempt(UUID) CASCADE;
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

    SELECT EXISTS (SELECT 1 FROM public.daily_quizzes WHERE id = v_quiz_id) INTO v_is_daily_quiz;
    v_act_type := CASE WHEN COALESCE(p_is_daily, v_is_daily_quiz) THEN 'home_daily_quiz' ELSE 'explore_quiz' END;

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
        coins_awarded = CASE WHEN v_act_type = 'home_daily_quiz' THEN 50 ELSE 15 END,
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

CREATE OR REPLACE FUNCTION public.complete_student_lesson(
    p_user_id UUID,
    p_lesson_id TEXT,
    p_fx_reward INT DEFAULT 10
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_lesson_uuid UUID;
    v_reward INT;
BEGIN
    IF v_uid IS NULL OR v_uid != p_user_id OR NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: You can only complete lessons for your own active account.';
    END IF;

    SELECT id, COALESCE(fx_reward, 10) INTO v_lesson_uuid, v_reward
    FROM public.quick_learn_lessons
    WHERE is_published = TRUE
      AND (id::text = TRIM(COALESCE(p_lesson_id, '')) OR slug = TRIM(COALESCE(p_lesson_id, '')))
    LIMIT 1;

    IF v_lesson_uuid IS NULL THEN
        RAISE EXCEPTION 'Quick Learn lesson not found or unpublished.';
    END IF;

    INSERT INTO public.student_lesson_progress (user_id, lesson_id, completed, fx_awarded, completed_at)
    VALUES (p_user_id, v_lesson_uuid, TRUE, v_reward, NOW())
    ON CONFLICT (user_id, lesson_id) DO UPDATE
    SET completed = TRUE,
        completed_at = COALESCE(public.student_lesson_progress.completed_at, NOW());

    RETURN jsonb_build_object('success', true, 'lesson_id', v_lesson_uuid);
END;
$$;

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

    v_is_correct := LOWER(TRIM(COALESCE(v_correct_ans, ''))) = LOWER(TRIM(COALESCE(p_selected_answer, '')));

    IF EXISTS (
        SELECT 1 FROM public.daily_challenge_attempts
        WHERE (user_id = p_user_id OR student_id = p_user_id)
          AND challenge_id = p_challenge_id
          AND is_correct = TRUE
    ) THEN
        v_already_completed := TRUE;
    END IF;

    INSERT INTO public.daily_challenge_attempts (user_id, student_id, challenge_id, selected_answer, score, is_correct, xp_earned)
    VALUES (p_user_id, p_user_id, p_challenge_id, LEFT(TRIM(COALESCE(p_selected_answer, '')), 500), CASE WHEN v_is_correct THEN 100 ELSE 0 END, v_is_correct, CASE WHEN v_is_correct THEN 20 ELSE 0 END);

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
        'correct_answer', v_correct_ans,
        'explanation', COALESCE(v_explanation, 'Standard challenge solution explanation.')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_daily_task(
    p_user_id uuid,
    p_task_id character varying,
    p_coins integer DEFAULT 0,
    p_xp integer DEFAULT 50
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_task_ref TEXT := NULLIF(TRIM(COALESCE(p_task_id, '')), '');
    v_award_result JSONB;
BEGIN
    IF v_uid IS NULL OR v_uid != p_user_id OR NOT public.is_active_authenticated_user() THEN
        RAISE EXCEPTION 'Unauthorized: You can only complete tasks for your own active account.';
    END IF;

    IF v_task_ref IS NULL THEN
        RAISE EXCEPTION 'Invalid task reference.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.tasks t WHERE t.id::text = v_task_ref AND t.user_id = p_user_id
    ) THEN
        RAISE EXCEPTION 'Task not found or not assigned to caller.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.daily_task_completions
        WHERE (user_id = p_user_id OR student_id = p_user_id)
          AND task_id = v_task_ref
    ) THEN
        RETURN jsonb_build_object('success', true, 'already_completed', true, 'message', 'Task already completed');
    END IF;

    UPDATE public.tasks SET completed = TRUE, status = 'completed' WHERE id::text = v_task_ref AND user_id = p_user_id;

    INSERT INTO public.daily_task_completions (user_id, student_id, task_id, task_type, task_date, coins_earned, status, completed_at)
    VALUES (p_user_id, p_user_id, v_task_ref, 'daily_task', CURRENT_DATE, 0, 'COMPLETED', NOW());

    v_award_result := public.award_student_activity(p_user_id, 'daily_task', 0, 50, v_task_ref);

    RETURN jsonb_build_object(
        'success', true,
        'already_completed', false,
        'tokens_awarded', COALESCE((v_award_result ->> 'tokens_awarded')::int, 0),
        'coins_awarded', 0,
        'award_details', v_award_result
    );
END;
$$;

REVOKE ALL ON FUNCTION public.start_or_get_quiz_attempt(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_quiz_answer_secure(UUID, UUID, TEXT, INT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_daily_quiz_attempt(UUID, BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.complete_student_lesson(UUID, TEXT, INT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_daily_challenge(UUID, UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_daily_task(UUID, VARCHAR, INT, INT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.start_or_get_quiz_attempt(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_quiz_answer_secure(UUID, UUID, TEXT, INT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_daily_quiz_attempt(UUID, BOOLEAN) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_student_lesson(UUID, TEXT, INT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_daily_challenge(UUID, UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_daily_task(UUID, VARCHAR, INT, INT) TO authenticated, service_role;

-- Database mutation rate-limiting triggers (SEC-04)
CREATE OR REPLACE FUNCTION public.enforce_table_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_rl JSONB;
    v_max INT := 20;
    v_win INT := 600;
BEGIN
    IF v_uid IS NULL OR current_setting('role', true) = 'service_role' THEN
        RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'community_posts' THEN v_max := 10; v_win := 600;
    ELSIF TG_TABLE_NAME = 'community_comments' THEN v_max := 20; v_win := 600;
    ELSIF TG_TABLE_NAME = 'poll_votes' THEN v_max := 20; v_win := 600;
    ELSIF TG_TABLE_NAME = 'issues' THEN v_max := 5; v_win := 3600;
    END IF;

    v_rl := public.check_rate_limit('db:' || TG_TABLE_NAME || ':' || v_uid::text, v_max, v_win);
    IF COALESCE((v_rl ->> 'allowed')::boolean, TRUE) = FALSE THEN
        RAISE EXCEPTION 'Rate limit exceeded on %. Retry after % seconds.', TG_TABLE_NAME, COALESCE(v_rl ->> 'retry_after_seconds', '60');
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_table_rate_limit() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
    IF to_regclass('public.community_posts') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_rl_community_posts ON public.community_posts;
        CREATE TRIGGER trg_rl_community_posts BEFORE INSERT ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.enforce_table_rate_limit();
    END IF;
    IF to_regclass('public.community_comments') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_rl_community_comments ON public.community_comments;
        CREATE TRIGGER trg_rl_community_comments BEFORE INSERT ON public.community_comments FOR EACH ROW EXECUTE FUNCTION public.enforce_table_rate_limit();
    END IF;
    IF to_regclass('public.poll_votes') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_rl_poll_votes ON public.poll_votes;
        CREATE TRIGGER trg_rl_poll_votes BEFORE INSERT ON public.poll_votes FOR EACH ROW EXECUTE FUNCTION public.enforce_table_rate_limit();
    END IF;
    IF to_regclass('public.issues') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_rl_issues ON public.issues;
        CREATE TRIGGER trg_rl_issues BEFORE INSERT ON public.issues FOR EACH ROW EXECUTE FUNCTION public.enforce_table_rate_limit();
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 10. STORAGE BUCKETS SEEDING & HARDENED OBJECT POLICIES (SEC-13, SEC-16)
-- ------------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('resumes', 'resumes', false, 5242880, ARRAY['application/pdf']),
    ('support-attachments', 'support-attachments', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
    ('identity-media', 'identity-media', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('profile-photos', 'profile-photos', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('community-images1', 'community-images1', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
    ('uploads', 'uploads', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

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
    bucket_id IN ('resumes', 'support-attachments', 'identity-media')
    AND (
        (storage.foldername(name))[1] = auth.uid()::text
        OR public.is_active_admin_for_user(owner)
    )
);

CREATE POLICY "feedx_storage_owner_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
    public.is_active_authenticated_user()
    AND bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes', 'identity-media')
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND COALESCE(owner, auth.uid()) = auth.uid()
);

CREATE POLICY "feedx_storage_owner_update"
ON storage.objects FOR UPDATE TO authenticated
USING (
    public.is_active_authenticated_user()
    AND bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes', 'identity-media')
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND owner = auth.uid()
)
WITH CHECK (
    public.is_active_authenticated_user()
    AND bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes', 'identity-media')
    AND name NOT LIKE '%..%'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND owner = auth.uid()
);

CREATE POLICY "feedx_storage_owner_delete"
ON storage.objects FOR DELETE TO authenticated
USING (
    public.is_active_authenticated_user()
    AND bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes', 'identity-media')
    AND (
        ((storage.foldername(name))[1] = auth.uid()::text AND owner = auth.uid())
        OR public.check_is_active_super_admin()
    )
);

COMMIT;

NOTIFY pgrst, 'reload schema';
