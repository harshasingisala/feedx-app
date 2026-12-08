-- ==============================================================================
-- FEEDX — GRIEVANCE & SUPPORT SYSTEM PRODUCTION HARDENING MIGRATION
-- Safe, idempotent migration for Supabase SQL Editor.
-- ==============================================================================

BEGIN;

-- 1. Ensure public.issues has all required columns
ALTER TABLE public.issues
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'General',
  ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'Medium',
  ADD COLUMN IF NOT EXISTS location TEXT,
  ADD COLUMN IF NOT EXISTS building TEXT,
  ADD COLUMN IF NOT EXISTS floor TEXT,
  ADD COLUMN IF NOT EXISTS room TEXT,
  ADD COLUMN IF NOT EXISTS triage_status TEXT DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS affected_count INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS merged_into_id VARCHAR(50),
  ADD COLUMN IF NOT EXISTS response TEXT,
  ADD COLUMN IF NOT EXISTS attachments TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS attachment_urls TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 2. Ensure support_suggestions & support_feedbacks carry college_id for college-admin scoping
ALTER TABLE public.support_suggestions
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;

ALTER TABLE public.support_feedbacks
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE SET NULL;

-- Backfill college_id on issues, suggestions, and feedbacks from student/user records
UPDATE public.issues i
SET college_id = COALESCE(s.college_id, u.college_id)
FROM public.users u
LEFT JOIN public.students s ON s.id = u.id
WHERE i.user_id = u.id
  AND i.college_id IS NULL
  AND COALESCE(s.college_id, u.college_id) IS NOT NULL;

UPDATE public.support_suggestions ss
SET college_id = COALESCE(s.college_id, u.college_id)
FROM public.users u
LEFT JOIN public.students s ON s.id = u.id
WHERE ss.user_id = u.id
  AND ss.college_id IS NULL
  AND COALESCE(s.college_id, u.college_id) IS NOT NULL;

UPDATE public.support_feedbacks sf
SET college_id = COALESCE(s.college_id, u.college_id)
FROM public.users u
LEFT JOIN public.students s ON s.id = u.id
WHERE sf.user_id = u.id
  AND sf.college_id IS NULL
  AND COALESCE(s.college_id, u.college_id) IS NOT NULL;

-- 3. Performance indexes
CREATE INDEX IF NOT EXISTS idx_issues_user_id ON public.issues(user_id);
CREATE INDEX IF NOT EXISTS idx_issues_college_id ON public.issues(college_id);
CREATE INDEX IF NOT EXISTS idx_issues_status ON public.issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_triage_status ON public.issues(triage_status);
CREATE INDEX IF NOT EXISTS idx_issue_timeline_issue_id ON public.issue_timeline(issue_id);
CREATE INDEX IF NOT EXISTS idx_support_suggestions_college_id ON public.support_suggestions(college_id);
CREATE INDEX IF NOT EXISTS idx_support_feedbacks_college_id ON public.support_feedbacks(college_id);

-- 4. Ensure RLS Policies allow full student + admin + super_admin workflows
ALTER TABLE public.issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_feedbacks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin master issues" ON public.issues;
CREATE POLICY "Admin master issues" ON public.issues
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND LOWER(COALESCE(u.role, '')) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND LOWER(COALESCE(u.role, '')) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
    )
  );

DROP POLICY IF EXISTS "Student read own support issues" ON public.issues;
CREATE POLICY "Student read own support issues" ON public.issues
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Student write own support issues" ON public.issues;
CREATE POLICY "Student write own support issues" ON public.issues
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin master issue_timeline" ON public.issue_timeline;
CREATE POLICY "Admin master issue_timeline" ON public.issue_timeline
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND LOWER(COALESCE(u.role, '')) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid()
        AND LOWER(COALESCE(u.role, '')) IN ('admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin')
    )
  );

DROP POLICY IF EXISTS "Student read own support issue timeline" ON public.issue_timeline;
CREATE POLICY "Student read own support issue timeline" ON public.issue_timeline
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.issues i
      WHERE i.id = issue_id AND i.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Student insert own support issue timeline" ON public.issue_timeline;
CREATE POLICY "Student insert own support issue timeline" ON public.issue_timeline
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.issues i
      WHERE i.id = issue_id AND i.user_id = auth.uid()
    )
  );

-- 5. Provision support-attachments storage bucket for evidence photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('support-attachments', 'support-attachments', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- 6. Enable Realtime publications
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['issues', 'issue_timeline', 'support_suggestions', 'support_feedbacks']
  LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

COMMIT;
