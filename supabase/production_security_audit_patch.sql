-- FEEDX Production Security & Schema Hardening Patch (Idempotent & Safe)
-- Run Section A in Supabase SQL Editor right away.
-- Run Section B only AFTER deploying server-side OTP Edge Function verification
-- (so current First-Time Login / Forgot Password client queries keep working until then).

-- ============================================================
-- SECTION A: Safe Immediate Schema & Activation Session Locks
-- ============================================================

-- 1. Add missing columns queried by the app if absent
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notifications') THEN
    ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'support_suggestions') THEN
    ALTER TABLE public.support_suggestions ADD COLUMN IF NOT EXISTS college_id UUID;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'support_feedbacks') THEN
    ALTER TABLE public.support_feedbacks ADD COLUMN IF NOT EXISTS college_id UUID;
  END IF;
END $$;

-- 2. Lock down direct table access on activation_sessions
-- (create_activation_session runs as SECURITY DEFINER and complete-activation uses service_role)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'activation_sessions') THEN
    ALTER TABLE public.activation_sessions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Allow public insert to activation_sessions" ON public.activation_sessions;
    DROP POLICY IF EXISTS "Allow public select on activation_sessions" ON public.activation_sessions;
    DROP POLICY IF EXISTS "Allow public update on activation_sessions" ON public.activation_sessions;
    DROP POLICY IF EXISTS "activation_sessions_anon_insert" ON public.activation_sessions;
    DROP POLICY IF EXISTS "activation_sessions_anon_select" ON public.activation_sessions;
    DROP POLICY IF EXISTS "activation_sessions_anon_update" ON public.activation_sessions;
    DROP POLICY IF EXISTS "activation_sessions_select_by_token" ON public.activation_sessions;
    DROP POLICY IF EXISTS "activation_sessions_authenticated_only" ON public.activation_sessions;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'activation_sessions' AND column_name = 'user_id'
    ) THEN
      CREATE POLICY "activation_sessions_authenticated_only"
        ON public.activation_sessions FOR SELECT TO authenticated
        USING (auth.uid() = user_id);
    END IF;
  END IF;
END $$;

-- 3. Remove public read on activation_attempts & activation_logs (Edge Functions / service_role only)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'activation_attempts') THEN
    ALTER TABLE public.activation_attempts ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow public insert to activation_attempts" ON public.activation_attempts;
    DROP POLICY IF EXISTS "Allow public select on activation_attempts" ON public.activation_attempts;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'activation_logs') THEN
    ALTER TABLE public.activation_logs ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Allow public insert to activation_logs" ON public.activation_logs;
    DROP POLICY IF EXISTS "Allow public select on activation_logs" ON public.activation_logs;
  END IF;
END $$;

-- 3. Provision public Storage buckets expected by the mobile & web apps
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('profile-photos', 'profile-photos', true),
  ('support-attachments', 'support-attachments', true),
  ('uploads', 'uploads', true),
  ('community-images1', 'community-images1', true),
  ('resumes', 'resumes', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  DROP POLICY IF EXISTS "feedx_storage_public_read" ON storage.objects;
  CREATE POLICY "feedx_storage_public_read"
    ON storage.objects FOR SELECT TO public
    USING (bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes'));

  DROP POLICY IF EXISTS "feedx_storage_auth_insert" ON storage.objects;
  CREATE POLICY "feedx_storage_auth_insert"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes'));

  DROP POLICY IF EXISTS "feedx_storage_auth_update" ON storage.objects;
  CREATE POLICY "feedx_storage_auth_update"
    ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id IN ('profile-photos', 'support-attachments', 'uploads', 'community-images1', 'resumes'));
END $$;

-- 4. Ensure Support Suggestions & Feedbacks are readable/insertable by submitting students
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'support_suggestions') THEN
    GRANT SELECT, INSERT ON public.support_suggestions TO authenticated;
    ALTER TABLE public.support_suggestions ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Student insert own support suggestions" ON public.support_suggestions;
    CREATE POLICY "Student insert own support suggestions"
      ON public.support_suggestions FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()) OR user_id IS NULL);
    DROP POLICY IF EXISTS "Student read own support suggestions" ON public.support_suggestions;
    CREATE POLICY "Student read own support suggestions"
      ON public.support_suggestions FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()));
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'support_feedbacks') THEN
    GRANT SELECT, INSERT ON public.support_feedbacks TO authenticated;
    ALTER TABLE public.support_feedbacks ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Student insert own support feedbacks" ON public.support_feedbacks;
    CREATE POLICY "Student insert own support feedbacks"
      ON public.support_feedbacks FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()) OR user_id IS NULL);
    DROP POLICY IF EXISTS "Student read own support feedbacks" ON public.support_feedbacks;
    CREATE POLICY "Student read own support feedbacks"
      ON public.support_feedbacks FOR SELECT TO authenticated
      USING (user_id = (SELECT auth.uid()));
  END IF;

  -- 5. Schema sync & safe high-impact performance indexes (guarded against missing tables/columns)
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'daily_streaks') THEN
    ALTER TABLE public.daily_streaks ADD COLUMN IF NOT EXISTS total_active_days INTEGER NOT NULL DEFAULT 0;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_wallets') THEN
    ALTER TABLE public.student_wallets ADD COLUMN IF NOT EXISTS tokens INTEGER NOT NULL DEFAULT 0;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'bookmarks') THEN
    CREATE INDEX IF NOT EXISTS idx_bookmarks_user_entity ON public.bookmarks(user_id, entity_type, entity_id);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notification_reads') THEN
    CREATE INDEX IF NOT EXISTS idx_notification_reads_user ON public.notification_reads(user_id, notification_id);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'community_posts') THEN
    CREATE INDEX IF NOT EXISTS idx_community_posts_created_pinned ON public.community_posts(pinned DESC, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'community_likes') THEN
    CREATE INDEX IF NOT EXISTS idx_community_likes_post_user ON public.community_likes(post_id, user_id);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'community_comments') THEN
    CREATE INDEX IF NOT EXISTS idx_community_comments_post_created ON public.community_comments(post_id, created_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_roadmap_progress') THEN
    CREATE INDEX IF NOT EXISTS idx_roadmap_progress_user_updated ON public.student_roadmap_progress(user_id, updated_at DESC);
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'issues') THEN
    CREATE INDEX IF NOT EXISTS idx_issues_college_status ON public.issues(college_id, status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_issues_user_created ON public.issues(user_id, created_at DESC);
  END IF;
END $$;

-- ============================================================
-- SECTION B: Run AFTER switching OTP/Lookup flows off anon client queries
-- (Uncomment and execute once check-login-eligibility / server-side OTP replaces
--  direct anon selects in ForgotPasswordScreen.js & FirstTimeLoginScreen.js)
-- ============================================================
/*
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'students') THEN
    DROP POLICY IF EXISTS "students_read_all" ON public.students;
    DROP POLICY IF EXISTS "Allow public read for OTP check" ON public.students;
    DROP POLICY IF EXISTS "students_anon_select" ON public.students;
    DROP POLICY IF EXISTS "students_authenticated_read" ON public.students;

    CREATE POLICY "students_authenticated_read"
      ON public.students FOR SELECT TO authenticated
      USING (
        auth.uid() = id
        OR EXISTS (
          SELECT 1 FROM public.users u
          WHERE u.id = auth.uid()
            AND COALESCE(u.is_active, TRUE) = TRUE
            AND lower(u.role) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
        )
      );
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') THEN
    DROP POLICY IF EXISTS "users_read_all" ON public.users;
    DROP POLICY IF EXISTS "users_anon_select" ON public.users;
    DROP POLICY IF EXISTS "users_authenticated_read" ON public.users;

    CREATE POLICY "users_authenticated_read"
      ON public.users FOR SELECT TO authenticated
      USING (
        auth.uid() = id
        OR EXISTS (
          SELECT 1 FROM public.users u
          WHERE u.id = auth.uid()
            AND COALESCE(u.is_active, TRUE) = TRUE
            AND lower(u.role) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
        )
      );
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'create_activation_session'
  ) THEN
    REVOKE EXECUTE ON FUNCTION public.create_activation_session(text, text) FROM anon;
  END IF;
END $$;
*/
