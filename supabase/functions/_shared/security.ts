import { createClient, SupabaseClient, User } from 'https://esm.sh/@supabase/supabase-js@2';

const PROD_ORIGINS = [
  'https://www.feedxpolytechnic.com',
  'https://feedxpolytechnic.com',
];

const DEV_ORIGINS = [
  'http://localhost:8081',
  'http://localhost:19006',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
  'http://127.0.0.1:8080',
];

export const CORS_ALLOW_METHODS = 'POST, OPTIONS';
export const CORS_ALLOW_HEADERS =
  'authorization, x-client-info, apikey, content-type, x-correlation-id';

export const ADMIN_ROLES = [
  'admin',
  'super_admin',
  'inst_admin',
  'college_admin',
  'campus_admin',
] as const;

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLocalDevEnvironment(): boolean {
  const env = (Deno.env.get('ENVIRONMENT') ?? '').trim().toLowerCase();
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim().toLowerCase();
  if (env === 'production') return false;
  if (env === 'development' || env === 'local') return true;
  // Fail closed in hosted cloud unless explicitly loopback local CLI stack
  return (
    !env &&
    (supabaseUrl.startsWith('http://127.0.0.1') ||
      supabaseUrl.startsWith('http://localhost') ||
      supabaseUrl.startsWith('http://kong'))
  );
}

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(PROD_ORIGINS);
  const extra = Deno.env.get('ALLOWED_ORIGINS') ?? '';
  for (const raw of extra.split(',')) {
    const trimmed = raw.trim();
    if (trimmed) allowed.add(trimmed);
  }
  if (isLocalDevEnvironment()) {
    for (const dev of DEV_ORIGINS) {
      allowed.add(dev);
    }
  }
  return allowed;
}

export type CorsResolution =
  | { allowed: true; headers: Record<string, string> }
  | { allowed: false; headers: Record<string, string>; response: Response };

/**
 * Resolves strict origin-restricted CORS headers (SEC-07).
 * - Absent Origin (native mobile clients): allowed without wildcard CORS headers.
 * - Allowed Origin: echoes exact origin + Vary: Origin.
 * - Disallowed Origin: returns 403 JSON with NO Access-Control-Allow-Origin header.
 */
export function resolveCors(req: Request): CorsResolution {
  const origin = req.headers.get('origin')?.trim();
  if (!origin) {
    return { allowed: true, headers: {} };
  }

  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.has(origin)) {
    return {
      allowed: true,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Vary': 'Origin',
        'Access-Control-Allow-Methods': CORS_ALLOW_METHODS,
        'Access-Control-Allow-Headers': CORS_ALLOW_HEADERS,
      },
    };
  }

  return {
    allowed: false,
    headers: {},
    response: new Response(JSON.stringify({ error: 'Origin not allowed' }), {
      status: 403,
      headers: {
        'Content-Type': 'application/json',
        'Vary': 'Origin',
      },
    }),
  };
}

export function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  corsHeaders: Record<string, string> = {},
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      'Content-Type': 'application/json',
    },
  });
}

export function safeErrorResponse(
  message: string,
  status = 500,
  corsHeaders: Record<string, string> = {},
): Response {
  return jsonResponse({ error: message }, status, corsHeaders);
}

/**
 * Handles CORS check, OPTIONS preflight, and POST-only enforcement.
 * Returns null if the request should proceed, or a ready Response to return immediately.
 */
export function handleCorsAndMethod(
  req: Request,
): { corsHeaders: Record<string, string>; response: Response | null } {
  const cors = resolveCors(req);
  if (!cors.allowed) {
    return { corsHeaders: {}, response: cors.response };
  }

  if (req.method === 'OPTIONS') {
    return {
      corsHeaders: cors.headers,
      response: new Response('ok', { status: 200, headers: cors.headers }),
    };
  }

  if (req.method !== 'POST') {
    return {
      corsHeaders: cors.headers,
      response: jsonResponse(
        { error: 'Method not allowed' },
        405,
        cors.headers,
        { Allow: CORS_ALLOW_METHODS },
      ),
    };
  }

  return { corsHeaders: cors.headers, response: null };
}

export type JsonBodyResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; response: Response };

/**
 * Reads raw request body up to maxBytes (413 if exceeded) and safely parses JSON (400 if invalid).
 */
export async function readJsonBody(
  req: Request,
  corsHeaders: Record<string, string>,
  maxBytes = 32768,
): Promise<JsonBodyResult> {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        response: safeErrorResponse('Payload too large', 413, corsHeaders),
      };
    }
  }

  if (!req.body) {
    return {
      ok: false,
      response: safeErrorResponse('Request body is required', 400, corsHeaders),
    };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return {
            ok: false,
            response: safeErrorResponse('Payload too large', 413, corsHeaders),
          };
        }
        chunks.push(value);
      }
    }
  } catch {
    return {
      ok: false,
      response: safeErrorResponse('Unable to read request body', 400, corsHeaders),
    };
  }

  if (totalBytes === 0) {
    return {
      ok: false,
      response: safeErrorResponse('Request body is required', 400, corsHeaders),
    };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let parsed: unknown;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(merged);
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      response: safeErrorResponse('Invalid JSON payload', 400, corsHeaders),
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      response: safeErrorResponse('JSON body must be an object', 400, corsHeaders),
    };
  }

  return { ok: true, body: parsed as Record<string, unknown> };
}

/**
 * Rejects unexpected keys to prevent mass-assignment attacks (SEC-05).
 */
export function assertAllowedFields(
  body: Record<string, unknown>,
  allowedKeys: readonly string[],
  corsHeaders: Record<string, string> = {},
): Response | null {
  const allowedSet = new Set(allowedKeys);
  const unexpected = Object.keys(body).filter((k) => !allowedSet.has(k));
  if (unexpected.length > 0) {
    return safeErrorResponse('Unexpected fields in request', 400, corsHeaders);
  }
  return null;
}

export function getSupabaseAdmin(): SupabaseClient {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey =
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
    Deno.env.get('SERVICE_ROLE_KEY') ??
    '';

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing Supabase server credentials');
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }

  return 'unknown';
}

export function getCorrelationId(req: Request): string {
  const header = req.headers.get('x-correlation-id')?.trim();
  if (header && /^[A-Za-z0-9_.:-]{4,100}$/.test(header)) {
    return header;
  }
  return crypto.randomUUID();
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Enforces durable distributed rate limits via public.check_rate_limit RPC (SEC-04).
 * Returns null if allowed, or a 429 Response with Retry-After header if exceeded.
 */
export async function enforceRateLimit(
  supabaseAdmin: SupabaseClient,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number,
  corsHeaders: Record<string, string> = {},
): Promise<Response | null> {
  const { data, error } = await supabaseAdmin.rpc('check_rate_limit', {
    p_bucket_key: bucketKey,
    p_max_requests: maxRequests,
    p_window_seconds: windowSeconds,
  });

  if (error || !data) {
    console.error('[security] Rate limit RPC failed:', error?.message ?? 'empty result');
    return safeErrorResponse('Service temporarily unavailable', 503, corsHeaders);
  }

  const allowed = Boolean((data as Record<string, unknown>).allowed);
  if (!allowed) {
    const retryAfter = Math.max(
      1,
      Number((data as Record<string, unknown>).retry_after_seconds ?? windowSeconds) || windowSeconds,
    );
    return jsonResponse(
      {
        error: 'Too many requests',
        retry_after_seconds: retryAfter,
      },
      429,
      corsHeaders,
      { 'Retry-After': String(retryAfter) },
    );
  }

  return null;
}

export interface AuthenticatedUserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  is_active: boolean;
  college_id: string | null;
}

export type AuthCheckResult =
  | {
      ok: true;
      user: User;
      profile: AuthenticatedUserProfile;
      token: string;
    }
  | { ok: false; response: Response };

/**
 * Verifies Bearer JWT and live public.users status/role/college_id (SEC-02).
 */
export async function requireAuthenticatedUser(
  req: Request,
  supabaseAdmin: SupabaseClient,
  corsHeaders: Record<string, string>,
  options: {
    allowedRoles?: readonly string[];
    requireCollegeId?: boolean;
  } = {},
): Promise<AuthCheckResult> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim() ?? '';
  const anonKey = (Deno.env.get('SUPABASE_ANON_KEY') ?? '').trim();

  if (!token || (anonKey && token === anonKey)) {
    return {
      ok: false,
      response: safeErrorResponse('Unauthorized', 401, corsHeaders),
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabaseAdmin.auth.getUser(token);

  if (authError || !user) {
    return {
      ok: false,
      response: safeErrorResponse('Unauthorized', 401, corsHeaders),
    };
  }

  const { data: userRow, error: profileError } = await supabaseAdmin
    .from('users')
    .select('id, email, full_name, role, is_active, college_id')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !userRow) {
    return {
      ok: false,
      response: safeErrorResponse('Forbidden', 403, corsHeaders),
    };
  }

  if (userRow.is_active === false) {
    return {
      ok: false,
      response: safeErrorResponse(
        'Account is suspended or deactivated. Please contact your administrator.',
        403,
        corsHeaders,
      ),
    };
  }

  const normalizedRole = String(userRow.role ?? '').trim().toLowerCase();
  if (
    options.allowedRoles &&
    !options.allowedRoles.includes(normalizedRole)
  ) {
    return {
      ok: false,
      response: safeErrorResponse('Forbidden', 403, corsHeaders),
    };
  }

  if (
    options.requireCollegeId &&
    normalizedRole !== 'super_admin' &&
    !userRow.college_id
  ) {
    return {
      ok: false,
      response: safeErrorResponse(
        'Forbidden: College administrator must belong to a college.',
        403,
        corsHeaders,
      ),
    };
  }

  return {
    ok: true,
    user,
    profile: {
      id: String(userRow.id),
      email: userRow.email ? String(userRow.email) : null,
      full_name: userRow.full_name ? String(userRow.full_name) : null,
      role: normalizedRole,
      is_active: userRow.is_active !== false,
      college_id: userRow.college_id ? String(userRow.college_id) : null,
    },
    token,
  };
}

export interface AuditLogInput {
  actionCategory: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  collegeId?: string | null;
  operationResult?: 'success' | 'denied' | 'error';
  correlationId?: string | null;
  summary?: Record<string, unknown>;
  actorId?: string | null;
  actorRole?: string | null;
}

/**
 * Appends an immutable entry to admin_audit_logs via write_admin_audit_log RPC (SEC-12).
 */
export async function writeAuditLog(
  supabaseAdmin: SupabaseClient,
  input: AuditLogInput,
): Promise<void> {
  try {
    const { error } = await supabaseAdmin.rpc('write_admin_audit_log', {
      p_action_category: input.actionCategory,
      p_action: input.action,
      p_target_type: input.targetType,
      p_target_id: input.targetId ?? null,
      p_college_id: input.collegeId ?? null,
      p_operation_result: input.operationResult ?? 'success',
      p_correlation_id: input.correlationId ?? null,
      p_summary: input.summary ?? {},
      p_actor_id: input.actorId ?? null,
      p_actor_role: input.actorRole ?? null,
    });
    if (error) {
      console.warn('[security] write_admin_audit_log failed:', error.message);
    }
  } catch (err) {
    console.warn('[security] writeAuditLog error:', String(err));
  }
}

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

/**
 * Strips HTML script/style blocks and tags while preserving Telugu, Hindi, and English Unicode text.
 */
export function stripHtmlTags(input: string): string {
  return input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}
