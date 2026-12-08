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
    if (!body.title || !body.company || !body.deadline) {
      return json({ error: 'Missing required fields' }, 400);
    }
    const mode = body.mode && ['remote', 'onsite', 'hybrid'].includes(String(body.mode).toLowerCase())
      ? String(body.mode).toLowerCase()
      : null;

    const payload = {
      title: String(body.title).trim(),
      company: String(body.company).trim(),
      type: body.type ? String(body.type).trim() : 'Internship',
      location: body.location ? String(body.location).trim() : null,
      stipend: body.stipend || body.compensation ? String(body.stipend || body.compensation).trim() : null,
      mode,
      skills_required: Array.isArray(body.skills_required) ? body.skills_required : [],
      deadline: String(body.deadline).trim(),
      description: body.description ? String(body.description).trim() : null,
      posted_by: user.id,
    };
    const { data, error } = await supabase.from('internships').insert(payload).select().single();
    if (error) return json({ error: error.message }, 400);
    return json(data as Record<string, unknown>, 200);
  } catch (e: any) {
    return json({ error: e?.message || 'Internal error' }, 500);
  }
});
