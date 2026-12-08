-- ==============================================================================
-- FEEDX Production Security, RLS & Performance Index Hardening (Idempotent)
-- ==============================================================================
-- Safe additive/policy-replacement migration. Does NOT drop tables or student data.
-- Execute in Supabase SQL Editor after backing up or reviewing active policies.
-- ==============================================================================

-- 1. Expanded role helper functions covering all campus/institution admin roles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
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
      AND LOWER(TRIM(role)) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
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
      AND LOWER(TRIM(role)) = 'super_admin'
  );
END;
$$;

-- 2. Lock down unauthenticated anon table exposure on activation_sessions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'activation_sessions') THEN
    ALTER TABLE public.activation_sessions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "activation_sessions_select_by_token" ON public.activation_sessions;
    DROP POLICY IF EXISTS "Allow public select on activation_sessions" ON public.activation_sessions;
    DROP POLICY IF EXISTS "Allow public insert to activation_sessions" ON public.activation_sessions;
    DROP POLICY IF EXISTS "Allow public update on activation_sessions" ON public.activation_sessions;
  END IF;
END $$;

-- 3. Remove permissive OR user_id IS NOT NULL / USING (true) policies on student tables
DO $$
BEGIN
  -- Daily Streaks
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'daily_streaks') THEN
    ALTER TABLE public.daily_streaks ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Students can manage own streaks" ON public.daily_streaks;
    DROP POLICY IF EXISTS "Students read own daily_streaks" ON public.daily_streaks;
    DROP POLICY IF EXISTS "Students write own daily_streaks" ON public.daily_streaks;

    CREATE POLICY "Students read own daily_streaks"
      ON public.daily_streaks FOR SELECT TO authenticated
      USING (auth.uid() = student_id OR public.is_admin());

    CREATE POLICY "Students write own daily_streaks"
      ON public.daily_streaks FOR ALL TO authenticated
      USING (auth.uid() = student_id OR public.is_admin())
      WITH CHECK (auth.uid() = student_id OR public.is_admin());
  END IF;

  -- Student Wallets
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_wallets') THEN
    ALTER TABLE public.student_wallets ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Students read own wallet" ON public.student_wallets;
    DROP POLICY IF EXISTS "Students write own wallet" ON public.student_wallets;

    CREATE POLICY "Students read own wallet"
      ON public.student_wallets FOR SELECT TO authenticated
      USING (auth.uid() = student_id OR public.is_admin());
  END IF;

  -- Daily Quiz Attempts
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'daily_quiz_attempts') THEN
    ALTER TABLE public.daily_quiz_attempts ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Students read own quiz attempts" ON public.daily_quiz_attempts;
    DROP POLICY IF EXISTS "Students insert own quiz attempts" ON public.daily_quiz_attempts;
    DROP POLICY IF EXISTS "Students update own quiz attempts" ON public.daily_quiz_attempts;

    CREATE POLICY "Students read own quiz attempts"
      ON public.daily_quiz_attempts FOR SELECT TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = student_id OR public.is_admin());

    CREATE POLICY "Students insert own quiz attempts"
      ON public.daily_quiz_attempts FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id OR auth.uid() = student_id);

    CREATE POLICY "Students update own quiz attempts"
      ON public.daily_quiz_attempts FOR UPDATE TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = student_id);
  END IF;

  -- Daily Quiz Answers
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'daily_quiz_answers') THEN
    ALTER TABLE public.daily_quiz_answers ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Students manage own quiz answers" ON public.daily_quiz_answers;

    CREATE POLICY "Students manage own quiz answers"
      ON public.daily_quiz_answers FOR ALL TO authenticated
      USING (auth.uid() = user_id OR auth.uid() = student_id OR public.is_admin())
      WITH CHECK (auth.uid() = user_id OR auth.uid() = student_id);
  END IF;

  -- Student Roadmap Progress
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_roadmap_progress') THEN
    ALTER TABLE public.student_roadmap_progress ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Students manage own roadmap progress" ON public.student_roadmap_progress;

    CREATE POLICY "Students manage own roadmap progress"
      ON public.student_roadmap_progress FOR ALL TO authenticated
      USING (auth.uid() = user_id OR public.is_admin())
      WITH CHECK (auth.uid() = user_id);
  END IF;

  -- Notification Reads
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notification_reads') THEN
    ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users manage own notification_reads" ON public.notification_reads;

    CREATE POLICY "Users manage own notification_reads"
      ON public.notification_reads FOR ALL TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;

  -- Community Reports (only reporter or admin can read)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'community_reports') THEN
    ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users read own reports or admin" ON public.community_reports;
    DROP POLICY IF EXISTS "Users create own reports" ON public.community_reports;

    CREATE POLICY "Users read own reports or admin"
      ON public.community_reports FOR SELECT TO authenticated
      USING (auth.uid() = reported_by OR public.is_admin());

    CREATE POLICY "Users create own reports"
      ON public.community_reports FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = reported_by);
  END IF;

  -- Event Registrations
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'event_registrations') THEN
    ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Students read own event registrations" ON public.event_registrations;
    DROP POLICY IF EXISTS "Students create own event registrations" ON public.event_registrations;
    DROP POLICY IF EXISTS "Students update own event registrations or admin" ON public.event_registrations;

    CREATE POLICY "Students read own event registrations"
      ON public.event_registrations FOR SELECT TO authenticated
      USING (auth.uid() = student_id OR auth.uid() = user_id OR public.is_admin());

    CREATE POLICY "Students create own event registrations"
      ON public.event_registrations FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = student_id OR auth.uid() = user_id);

    CREATE POLICY "Students update own event registrations or admin"
      ON public.event_registrations FOR UPDATE TO authenticated
      USING (auth.uid() = student_id OR auth.uid() = user_id OR public.is_admin());
  END IF;
END $$;

-- 4. Path-scoped Storage write/update policies (owner or admin)
DO $$
BEGIN
  DROP POLICY IF EXISTS "feedx_storage_auth_insert" ON storage.objects;
  CREATE POLICY "feedx_storage_auth_insert"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes')
      AND (
        name LIKE (auth.uid()::text || '/%')
        OR name LIKE ('%/' || auth.uid()::text || '_%')
        OR public.is_admin()
      )
    );

  DROP POLICY IF EXISTS "feedx_storage_auth_update" ON storage.objects;
  CREATE POLICY "feedx_storage_auth_update"
    ON storage.objects FOR UPDATE TO authenticated
    USING (
      bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes')
      AND (
        owner = auth.uid()
        OR name LIKE (auth.uid()::text || '/%')
        OR name LIKE ('%/' || auth.uid()::text || '_%')
        OR public.is_admin()
      )
    );
END $$;

-- 5. High-impact composite indexes for queries across screens (table-existence guarded)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'event_registrations') THEN
    CREATE INDEX IF NOT EXISTS idx_event_registrations_event_student ON public.event_registrations(event_id, student_id);
    CREATE INDEX IF NOT EXISTS idx_event_registrations_qr_token ON public.event_registrations(qr_token);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'students') THEN
    CREATE INDEX IF NOT EXISTS idx_students_college_branch_year ON public.students(college_id, branch_id, academic_year_id);
    CREATE INDEX IF NOT EXISTS idx_students_roll_upper ON public.students(UPPER(roll_number));
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'innovations') THEN
    CREATE INDEX IF NOT EXISTS idx_innovations_status_created ON public.innovations(status, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'daily_challenges') THEN
    CREATE INDEX IF NOT EXISTS idx_daily_challenges_status_created ON public.daily_challenges(status, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'issues') THEN
    CREATE INDEX IF NOT EXISTS idx_issues_college_created ON public.issues(college_id, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'poll_votes') THEN
    CREATE INDEX IF NOT EXISTS idx_poll_votes_poll_user ON public.poll_votes(poll_id, user_id);
  END IF;
END $$;
