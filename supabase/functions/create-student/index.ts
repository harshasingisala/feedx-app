import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace('Bearer ', '');
    if (!token) return json({ error: 'Unauthorized' }, 401);

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );
    const {
      data: { user },
    } = await userClient.auth.getUser(token);
    if (!user) return json({ error: 'Unauthorized' }, 401);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    const { data: actor } = await supabase
      .from('users')
      .select('role, is_active, college_id')
      .eq('id', user.id)
      .single();
    const actorRole = String(actor?.role || '').trim().toLowerCase();
    const allowedRoles = ['admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin'];
    if (!allowedRoles.includes(actorRole) || actor?.is_active === false) {
      return json({ error: 'Forbidden' }, 403);
    }

    const body = await req.json();
    const rollNo = String(body.roll_no || '').trim();
    const dob = String(body.date_of_birth || '').trim();
    const pinNumber = String(body.pin_number || body.pin || rollNo).trim();
    if (!rollNo || !dob || !pinNumber) {
      return json({ error: 'Missing roll_no, pin_number or date_of_birth' }, 400);
    }

    const email = String(body.email || `${rollNo}@feedx.app`).trim().toLowerCase();
    const password = String(body.password || crypto.randomUUID());

    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError || !created.user) {
      return json({ error: createError?.message || 'Failed to create auth user' }, 400);
    }

    const userId = created.user.id;
    const assignedCollegeId = actorRole === 'super_admin' ? (body.college_id || null) : (actor?.college_id || body.college_id || null);

    const { error: userError } = await supabase
      .from('users')
      .upsert({
        id: userId,
        full_name: body.name || rollNo,
        email,
        role: 'student',
        college_id: assignedCollegeId,
        phone: body.phone || null,
        pin_number: pinNumber,
        date_of_birth: dob,
        is_password_set: false,
        first_login_completed: false,
      }, { onConflict: 'id' });
    if (userError) {
      await supabase.auth.admin.deleteUser(userId).catch(() => {});
      return json({ error: userError.message }, 400);
    }

    const { error: profileError } = await supabase
      .from('student_profiles')
      .upsert({
        user_id: userId,
        roll_no: rollNo,
        college: body.college || null,
        branch: body.branch || null,
        year: body.year ?? null,
        section: body.section || null,
        date_of_birth: dob,
        pin_number: pinNumber,
        gender: body.gender || null,
        address: body.address || null,
        interests: body.interests || [],
        skills: body.skills || [],
        cgpa: body.cgpa ?? null,
        bio: body.bio || null,
        force_password_change: true,
      }, { onConflict: 'user_id' });
    if (profileError) {
      await supabase.from('users').delete().eq('id', userId).catch(() => {});
      await supabase.auth.admin.deleteUser(userId).catch(() => {});
      return json({ error: profileError.message }, 400);
    }

    return json({ user_id: userId, email }, 200);
  } catch (e: any) {
    return json({ error: e?.message || 'Internal error' }, 500);
  }
});