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

    const { user_id, college_id, title, message, type = 'system' } = await req.json();
    if (!title || !message) {
      return json({ error: 'Missing notification title or message' }, 400);
    }

    const targetCollegeId = actorRole === 'super_admin' ? (college_id || null) : (actor?.college_id || null);
    if (actorRole !== 'super_admin' && !targetCollegeId && !user_id) {
      return json({ error: 'College-scoped admins must specify a recipient or belong to a college.' }, 403);
    }
    if (actorRole !== 'super_admin' && user_id && actor?.college_id) {
      const { data: targetUser } = await supabase.from('users').select('college_id').eq('id', user_id).maybeSingle();
      if (targetUser && targetUser.college_id && targetUser.college_id !== actor.college_id) {
        return json({ error: 'Forbidden: recipient belongs to another college.' }, 403);
      }
    }

    const { error } = await supabase.from('notifications').insert({
      user_id: user_id || null,
      college_id: targetCollegeId,
      title: String(title).trim(),
      message: String(message).trim(),
      type,
      created_by: user.id,
    });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true }, 200);
  } catch (e: any) {
    return json({ error: e?.message || 'Internal error' }, 500);
  }
});
