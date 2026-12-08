-- ============================================================================
-- FEEDX: Fix Admin Creation/Modification Schema & Real Last Session Login
-- Run in Supabase SQL Editor to ensure create_college_admin & Admin Dossier
-- show accurate auth.users.last_sign_in_at / last_login timestamps.
-- ============================================================================

-- 1. Add last_login to public.users if missing and backfill from auth.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ;

UPDATE public.users u
SET last_login = COALESCE(u.last_login, a.last_sign_in_at)
FROM auth.users a
WHERE u.id = a.id
  AND a.last_sign_in_at IS NOT NULL
  AND u.last_login IS NULL;

-- 2. Fix create_college_admin RPC to use verified public.admins(name) column
DROP FUNCTION IF EXISTS public.create_college_admin(text, text, text, uuid, text);

CREATE OR REPLACE FUNCTION public.create_college_admin(
    admin_email text,
    admin_password text,
    admin_name text,
    college_id uuid,
    admin_role text DEFAULT 'inst_admin'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
    new_user_id uuid;
    encrypted_pw text;
    caller_role text;
BEGIN
    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    IF caller_role IS DISTINCT FROM 'super_admin' THEN
        RETURN json_build_object('error', 'Unauthorized: Only Super Administrators can create college administrators.');
    END IF;

    IF EXISTS (SELECT 1 FROM auth.users WHERE LOWER(email) = LOWER(admin_email)) THEN
        RETURN json_build_object('error', 'Email already in use.');
    END IF;

    new_user_id := gen_random_uuid();
    encrypted_pw := extensions.crypt(admin_password, extensions.gen_salt('bf'));

    INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, recovery_sent_at, last_sign_in_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
        '00000000-0000-0000-0000-000000000000', new_user_id, 'authenticated', 'authenticated',
        LOWER(TRIM(admin_email)), encrypted_pw,
        now(), NULL, NULL,
        '{"provider":"email","providers":["email"]}',
        json_build_object('full_name', TRIM(admin_name), 'role', admin_role, 'college_id', college_id),
        now(), now(),
        '', '', '', ''
    );

    INSERT INTO public.users (id, full_name, email, role, college_id, is_active)
    VALUES (new_user_id, TRIM(admin_name), LOWER(TRIM(admin_email)), admin_role, college_id, true)
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        college_id = EXCLUDED.college_id,
        is_active = true,
        updated_at = now();

    INSERT INTO public.admins (id, name, email, institution_id, role)
    VALUES (new_user_id, TRIM(admin_name), LOWER(TRIM(admin_email)), college_id, admin_role)
    ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        institution_id = EXCLUDED.institution_id,
        role = EXCLUDED.role;

    RETURN json_build_object('success', true, 'user_id', new_user_id);
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('error', SQLERRM);
END;
$$;

-- 3. Super-admin directory RPC joining auth.users.last_sign_in_at accurately
DROP FUNCTION IF EXISTS public.sa_list_admins();

CREATE OR REPLACE FUNCTION public.sa_list_admins()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    caller_role text;
BEGIN
    SELECT role INTO caller_role FROM public.users WHERE id = auth.uid();
    IF caller_role IS DISTINCT FROM 'super_admin' THEN
        RAISE EXCEPTION 'Unauthorized: Super Admin access required.';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(
            jsonb_build_object(
                'id', u.id,
                'full_name', u.full_name,
                'email', u.email,
                'phone', u.phone,
                'role', u.role,
                'avatar_url', u.avatar_url,
                'created_at', u.created_at,
                'updated_at', u.updated_at,
                'is_active', u.is_active,
                'college_id', u.college_id,
                'last_login', COALESCE(u.last_login, au.last_sign_in_at),
                'last_sign_in_at', au.last_sign_in_at,
                'admins', COALESCE((
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'institution_id', adm.institution_id,
                            'colleges', CASE WHEN c.id IS NOT NULL THEN jsonb_build_object(
                                'college_name', c.college_name,
                                'college_code', c.college_code
                            ) ELSE NULL END
                        )
                    )
                    FROM public.admins adm
                    LEFT JOIN public.colleges c ON c.id = adm.institution_id
                    WHERE adm.id = u.id
                ), '[]'::jsonb)
            )
            ORDER BY u.created_at DESC
        )
        FROM public.users u
        LEFT JOIN auth.users au ON au.id = u.id
        WHERE u.role IN ('admin', 'inst_admin', 'super_admin')
    ), '[]'::jsonb);
END;
$$;
