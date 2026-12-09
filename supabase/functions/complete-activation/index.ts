import { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  assertAllowedFields,
  enforceRateLimit,
  getClientIp,
  getSupabaseAdmin,
  handleCorsAndMethod,
  jsonResponse,
  readJsonBody,
  sha256Hex,
} from '../_shared/security.ts';

function validatePasswordStrength(password: string): string | null {
  if (password.length < 12 || password.length > 72) {
    return 'Password must be between 12 and 72 characters.';
  }
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include a number.';
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include a special character.';
  }
  return null;
}

async function finalizeActivation(
  supabaseAdmin: SupabaseClient,
  userId: string,
  now: string,
  sessionId: string,
  email: string,
): Promise<void> {
  const updatePayload = {
    is_password_set: true,
    first_login_completed: true,
    password_changed_at: now,
    updated_at: now,
  };

  const { error: uErr } = await supabaseAdmin.from('users').update(updatePayload).eq('id', userId);
  if (uErr) {
    throw new Error(`Failed to update users activation flags: ${uErr.message}`);
  }
  const { error: sErr } = await supabaseAdmin
    .from('students')
    .update({ is_password_set: true })
    .eq('id', userId);
  if (sErr) {
    console.warn('[complete-activation] students update warning:', sErr.message);
  }
  if (email) {
    await supabaseAdmin
      .from('students')
      .update({ is_password_set: true })
      .eq('email', email.toLowerCase());
  }
  await supabaseAdmin
    .from('student_profiles')
    .update({
      is_password_set: true,
      first_login_completed: true,
      force_password_change: false,
    })
    .eq('user_id', userId);

  await supabaseAdmin
    .from('activation_sessions')
    .update({ used: true })
    .eq('id', sessionId);

  await supabaseAdmin.from('activation_logs').insert({
    user_id: userId,
    event_type: 'activation_complete',
  });
}

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 16384);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  const fieldErr = assertAllowedFields(
    body,
    ['activation_token', 'password', 'confirm_password'],
    corsHeaders,
  );
  if (fieldErr) return fieldErr;

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const ipHash = await sha256Hex(getClientIp(req));

    const ipLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `complete_activation:ip:${ipHash}`,
      10,
      900,
      corsHeaders,
    );
    if (ipLimitErr) return ipLimitErr;

    const activationToken =
      typeof body.activation_token === 'string'
        ? body.activation_token.trim()
        : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword =
      typeof body.confirm_password === 'string' ? body.confirm_password : '';

    if (!activationToken || !password || !confirmPassword) {
      return jsonResponse(
        { success: false, error: 'Missing required fields.' },
        400,
        corsHeaders,
      );
    }

    if (!/^[A-Za-z0-9_-]{16,256}$/.test(activationToken)) {
      return jsonResponse(
        { success: false, error: 'Invalid activation session token.' },
        401,
        corsHeaders,
      );
    }

    if (password !== confirmPassword) {
      return jsonResponse(
        { success: false, error: 'Passwords do not match.' },
        400,
        corsHeaders,
      );
    }

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      return jsonResponse(
        { success: false, error: strengthError },
        400,
        corsHeaders,
      );
    }

    // Step 1: Preview activation session WITHOUT consuming it yet
    const nowIso = new Date().toISOString();
    const { data: previewSession, error: previewErr } = await supabaseAdmin
      .from('activation_sessions')
      .select('id, user_id, expires_at, used')
      .eq('token', activationToken)
      .eq('used', false)
      .gt('expires_at', nowIso)
      .maybeSingle();

    if (previewErr) {
      return jsonResponse(
        { success: false, error: 'Unable to verify activation session.' },
        500,
        corsHeaders,
      );
    }

    if (!previewSession) {
      return jsonResponse(
        {
          success: false,
          error: 'Session expired or already used. Please verify again.',
        },
        401,
        corsHeaders,
      );
    }

    const profileUserId = String(previewSession.user_id);

    // Step 2: Check role === 'student' and is_active !== false BEFORE consuming token
    const { data: userRow, error: userFetchErr } = await supabaseAdmin
      .from('users')
      .select('id, email, full_name, role, is_active, pin_number, date_of_birth')
      .eq('id', profileUserId)
      .maybeSingle();

    if (userFetchErr) {
      return jsonResponse(
        { success: false, error: 'Unable to verify account status.' },
        500,
        corsHeaders,
      );
    }

    if (userRow?.is_active === false) {
      return jsonResponse(
        {
          success: false,
          error:
            'Account is suspended or deactivated. Please contact your administrator.',
        },
        403,
        corsHeaders,
      );
    }

    const { data: studentRow } = await supabaseAdmin
      .from('students')
      .select('id, email, full_name, roll_number, pin_number, date_of_birth')
      .eq('id', profileUserId)
      .maybeSingle();

    if (!userRow && !studentRow) {
      return jsonResponse(
        { success: false, error: 'Student account not found.' },
        403,
        corsHeaders,
      );
    }

    if (
      userRow &&
      String(userRow.role ?? '').trim().toLowerCase() !== 'student'
    ) {
      return jsonResponse(
        {
          success: false,
          error: 'Activation is restricted strictly to student accounts.',
        },
        403,
        corsHeaders,
      );
    }

    const email = (
      userRow?.email?.trim() ||
      studentRow?.email?.trim() ||
      ''
    ).toLowerCase();
    const fullName =
      userRow?.full_name?.trim() || studentRow?.full_name?.trim() || '';
    const pinNumber = userRow?.pin_number ?? studentRow?.pin_number ?? null;
    const dateOfBirth =
      userRow?.date_of_birth ?? studentRow?.date_of_birth ?? null;
    const rollNumber = studentRow?.roll_number?.trim() || '';

    if (!email) {
      return jsonResponse(
        {
          success: false,
          error:
            'No email on record for this account. Please contact your administrator.',
        },
        422,
        corsHeaders,
      );
    }

    // Step 3: Atomically consume the activation session after pre-checks succeed
    const { data: claimedSession, error: claimErr } = await supabaseAdmin
      .from('activation_sessions')
      .update({ used: true })
      .eq('id', previewSession.id)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .select('id, user_id')
      .maybeSingle();

    if (claimErr) {
      return jsonResponse(
        { success: false, error: 'Unable to claim activation session.' },
        500,
        corsHeaders,
      );
    }

    if (!claimedSession) {
      return jsonResponse(
        {
          success: false,
          error: 'Session expired or already used. Please verify again.',
        },
        401,
        corsHeaders,
      );
    }

    // Step 4: Resolve or create the auth.users entry strictly by profileUserId (no listUsers merge)
    const { data: existingByIdRes, error: getUserErr } =
      await supabaseAdmin.auth.admin.getUserById(profileUserId);

    if (!getUserErr && existingByIdRes?.user?.id) {
      const { error: updateErr } =
        await supabaseAdmin.auth.admin.updateUserById(profileUserId, {
          password,
          email_confirm: true,
        });

      if (updateErr) {
        console.error(
          '[complete-activation] updateUserById failed:',
          updateErr.message,
        );
        return jsonResponse(
          { success: false, error: 'Unable to update account credentials.' },
          500,
          corsHeaders,
        );
      }

      await finalizeActivation(
        supabaseAdmin,
        profileUserId,
        new Date().toISOString(),
        String(claimedSession.id),
        email,
      );

      return jsonResponse(
        {
          success: true,
          message: 'Your password has been created successfully.',
        },
        200,
        corsHeaders,
      );
    }

    const { data: created, error: createErr } =
      await supabaseAdmin.auth.admin.createUser({
        id: profileUserId,
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName || email,
          roll_number: rollNumber || 'PENDING',
          role: 'student',
          pin_number: pinNumber,
          date_of_birth: dateOfBirth,
          must_change_password: false,
          is_password_set: true,
          first_login_completed: true,
        },
      });

    if (createErr || !created?.user) {
      console.error(
        '[complete-activation] createUser failed:',
        createErr?.message ?? 'unknown',
      );
      return jsonResponse(
        { success: false, error: 'Unable to complete account activation.' },
        400,
        corsHeaders,
      );
    }

    await finalizeActivation(
      supabaseAdmin,
      String(created.user.id),
      new Date().toISOString(),
      String(claimedSession.id),
      email,
    );

    return jsonResponse(
      {
        success: true,
        message: 'Your password has been created successfully.',
      },
      200,
      corsHeaders,
    );
  } catch {
    return jsonResponse(
      { success: false, error: 'Unable to complete activation. Please try again.' },
      500,
      corsHeaders,
    );
  }
});
