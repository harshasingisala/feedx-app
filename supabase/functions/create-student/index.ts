import {
  ADMIN_ROLES,
  assertAllowedFields,
  enforceRateLimit,
  getCorrelationId,
  getSupabaseAdmin,
  handleCorsAndMethod,
  isValidUuid,
  jsonResponse,
  readJsonBody,
  requireAuthenticatedUser,
  safeErrorResponse,
  stripHtmlTags,
  writeAuditLog,
} from '../_shared/security.ts';

const ROLL_PIN_REGEX = /^[A-Z0-9_-]{3,32}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s]{7,20}$/;

function parseDobIso(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  let year: number;
  let month: number;
  let day: number;

  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const slash = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const dash = trimmed.match(/^(\d{2})-(\d{2})-(\d{4})$/);

  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]);
    day = Number(iso[3]);
  } else if (slash) {
    day = Number(slash[1]);
    month = Number(slash[2]);
    year = Number(slash[3]);
  } else if (dash) {
    day = Number(dash[1]);
    month = Number(dash[2]);
    year = Number(dash[3]);
  } else {
    return null;
  }

  if (year < 1950 || year > 2020 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function validateStrongPassword(password: string): string | null {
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

function generateStrongTempPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#$%^&*_-+=';
  const all = upper + lower + digits + special;
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    special[bytes[3] % special.length],
  ];
  for (let i = 4; i < 24; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  return chars.join('');
}

function sanitizeStringArray(val: unknown): string[] | null {
  if (val === undefined || val === null) return [];
  if (!Array.isArray(val) || val.length > 30) return null;
  const out: string[] = [];
  for (const item of val) {
    if (typeof item !== 'string') return null;
    const clean = stripHtmlTags(item).slice(0, 64);
    if (clean) out.push(clean);
  }
  return out;
}

Deno.serve(async (req) => {
  const { corsHeaders, response: preflightOrMethodErr } = handleCorsAndMethod(req);
  if (preflightOrMethodErr) return preflightOrMethodErr;

  const bodyResult = await readJsonBody(req, corsHeaders, 32768);
  if (!bodyResult.ok) return bodyResult.response;
  const body = bodyResult.body;

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const correlationId = getCorrelationId(req);

    const auth = await requireAuthenticatedUser(req, supabaseAdmin, corsHeaders, {
      allowedRoles: ADMIN_ROLES,
      requireCollegeId: true,
    });
    if (!auth.ok) return auth.response;

    const rateLimitErr = await enforceRateLimit(
      supabaseAdmin,
      `create_student:admin:${auth.profile.id}`,
      30,
      600,
      corsHeaders,
    );
    if (rateLimitErr) return rateLimitErr;

    const fieldErr = assertAllowedFields(
      body,
      [
        'roll_no',
        'roll_number',
        'pin_number',
        'pin',
        'date_of_birth',
        'email',
        'password',
        'name',
        'full_name',
        'phone',
        'college_id',
        'college',
        'branch',
        'branch_id',
        'year',
        'academic_year_id',
        'section',
        'section_id',
        'gender',
        'address',
        'interests',
        'skills',
        'cgpa',
        'bio',
      ],
      corsHeaders,
    );
    if (fieldErr) return fieldErr;

    const rollNo = String(body.roll_no ?? body.roll_number ?? '')
      .trim()
      .toUpperCase();
    const pinNumber = String(body.pin_number ?? body.pin ?? rollNo)
      .trim()
      .toUpperCase();
    const dob = parseDobIso(body.date_of_birth);

    if (!ROLL_PIN_REGEX.test(rollNo)) {
      return safeErrorResponse(
        'Invalid roll_no format (3-32 alphanumeric, underscore, or hyphen).',
        400,
        corsHeaders,
      );
    }
    if (!ROLL_PIN_REGEX.test(pinNumber)) {
      return safeErrorResponse(
        'Invalid pin_number format (3-32 alphanumeric, underscore, or hyphen).',
        400,
        corsHeaders,
      );
    }
    if (!dob) {
      return safeErrorResponse(
        'Invalid date_of_birth. Expected YYYY-MM-DD.',
        400,
        corsHeaders,
      );
    }

    const email = body.email
      ? String(body.email).trim().toLowerCase()
      : `${rollNo.toLowerCase()}@feedx.app`;
    if (!email || email.length > 160 || !EMAIL_REGEX.test(email)) {
      return safeErrorResponse('Invalid email address.', 400, corsHeaders);
    }

    let password: string;
    if (body.password !== undefined && body.password !== null && body.password !== '') {
      if (typeof body.password !== 'string') {
        return safeErrorResponse('Invalid password.', 400, corsHeaders);
      }
      const pwErr = validateStrongPassword(body.password);
      if (pwErr) return safeErrorResponse(pwErr, 400, corsHeaders);
      password = body.password;
    } else {
      password = generateStrongTempPassword();
    }

    let assignedCollegeId: string | null;
    if (auth.profile.role === 'super_admin') {
      if (body.college_id !== undefined && body.college_id !== null && body.college_id !== '') {
        if (!isValidUuid(body.college_id)) {
          return safeErrorResponse('Invalid college_id UUID.', 400, corsHeaders);
        }
        assignedCollegeId = body.college_id.trim();
      } else {
        assignedCollegeId = null;
      }
    } else {
      if (
        body.college_id !== undefined &&
        body.college_id !== null &&
        body.college_id !== '' &&
        String(body.college_id).trim() !== auth.profile.college_id
      ) {
        return safeErrorResponse(
          'Forbidden: Cannot create students for another college.',
          403,
          corsHeaders,
        );
      }
      assignedCollegeId = auth.profile.college_id;
    }

    for (const uuidField of ['branch_id', 'academic_year_id', 'section_id'] as const) {
      const val = body[uuidField];
      if (val !== undefined && val !== null && val !== '' && !isValidUuid(val)) {
        return safeErrorResponse(`Invalid ${uuidField} UUID.`, 400, corsHeaders);
      }
    }

    const phone = body.phone ? String(body.phone).trim() : null;
    if (phone && !PHONE_REGEX.test(phone)) {
      return safeErrorResponse('Invalid phone number format.', 400, corsHeaders);
    }

    let cgpa: number | null = null;
    if (body.cgpa !== undefined && body.cgpa !== null && body.cgpa !== '') {
      const parsedCgpa = Number(body.cgpa);
      if (!Number.isFinite(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        return safeErrorResponse('CGPA must be between 0 and 10.', 400, corsHeaders);
      }
      cgpa = parsedCgpa;
    }

    let yearValue: string | number | null = null;
    if (body.year !== undefined && body.year !== null && body.year !== '') {
      if (typeof body.year === 'number') {
        if (!Number.isInteger(body.year) || body.year < 1 || body.year > 6) {
          return safeErrorResponse('Invalid year value.', 400, corsHeaders);
        }
        yearValue = body.year;
      } else if (typeof body.year === 'string') {
        const cleanYear = stripHtmlTags(body.year).slice(0, 32);
        if (!cleanYear) return safeErrorResponse('Invalid year value.', 400, corsHeaders);
        yearValue = cleanYear;
      } else {
        return safeErrorResponse('Invalid year value.', 400, corsHeaders);
      }
    }

    const interests = sanitizeStringArray(body.interests);
    const skills = sanitizeStringArray(body.skills);
    if (interests === null || skills === null) {
      return safeErrorResponse(
        'interests and skills must be arrays of up to 30 short strings.',
        400,
        corsHeaders,
      );
    }

    const fullName = stripHtmlTags(
      String(body.name ?? body.full_name ?? rollNo),
    ).slice(0, 120) || rollNo;

    const { data: created, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          roll_number: rollNo,
          role: 'student',
        },
      });

    if (createError || !created?.user) {
      console.error('[create-student] auth createUser failed:', createError?.message);
      const isConflict = String(createError?.message || '')
        .toLowerCase()
        .includes('already');
      return safeErrorResponse(
        isConflict
          ? 'A student account with this email already exists.'
          : 'Unable to create student account.',
        isConflict ? 409 : 400,
        corsHeaders,
      );
    }

    const userId = created.user.id;

    const rollback = async () => {
      await supabaseAdmin.from('student_profiles').delete().eq('user_id', userId).catch(() => {});
      await supabaseAdmin.from('students').delete().eq('id', userId).catch(() => {});
      await supabaseAdmin.from('users').delete().eq('id', userId).catch(() => {});
      await supabaseAdmin.auth.admin.deleteUser(userId).catch(() => {});
    };

    const { error: userError } = await supabaseAdmin.from('users').upsert(
      {
        id: userId,
        full_name: fullName,
        email,
        role: 'student',
        college_id: assignedCollegeId,
        phone,
        pin_number: pinNumber,
        date_of_birth: dob,
        branch: body.branch ? stripHtmlTags(String(body.branch)).slice(0, 80) : null,
        year: yearValue !== null ? String(yearValue) : null,
        section: body.section ? stripHtmlTags(String(body.section)).slice(0, 32) : null,
        bio: body.bio ? stripHtmlTags(String(body.bio)).slice(0, 500) : null,
        is_active: true,
        is_password_set: false,
        first_login_completed: false,
      },
      { onConflict: 'id' },
    );

    if (userError) {
      console.error('[create-student] users upsert failed:', userError.message);
      await rollback();
      return safeErrorResponse('Unable to create student user record.', 400, corsHeaders);
    }

    const { error: studentError } = await supabaseAdmin.from('students').upsert(
      {
        id: userId,
        roll_number: rollNo,
        full_name: fullName,
        email,
        phone,
        college_id: assignedCollegeId,
        branch_id: body.branch_id ? String(body.branch_id).trim() : null,
        academic_year_id: body.academic_year_id
          ? String(body.academic_year_id).trim()
          : null,
        section_id: body.section_id ? String(body.section_id).trim() : null,
        date_of_birth: dob,
        cgpa,
        bio: body.bio ? stripHtmlTags(String(body.bio)).slice(0, 500) : null,
        is_password_set: false,
        year: yearValue !== null ? String(yearValue) : null,
        pin_number: pinNumber,
      },
      { onConflict: 'id' },
    );

    if (studentError) {
      console.error('[create-student] students upsert failed:', studentError.message);
      await rollback();
      return safeErrorResponse(
        'Unable to create student directory record.',
        400,
        corsHeaders,
      );
    }

    const { error: profileError } = await supabaseAdmin
      .from('student_profiles')
      .upsert(
        {
          user_id: userId,
          roll_no: rollNo,
          college: body.college ? stripHtmlTags(String(body.college)).slice(0, 120) : null,
          branch: body.branch ? stripHtmlTags(String(body.branch)).slice(0, 80) : null,
          year: typeof yearValue === 'number' ? yearValue : null,
          date_of_birth: dob,
          pin_number: pinNumber,
          gender: body.gender ? stripHtmlTags(String(body.gender)).slice(0, 32) : null,
          address: body.address ? stripHtmlTags(String(body.address)).slice(0, 300) : null,
          interests,
          skills,
          cgpa,
          bio: body.bio ? stripHtmlTags(String(body.bio)).slice(0, 500) : null,
          is_password_set: false,
          first_login_completed: false,
          force_password_change: true,
        },
        { onConflict: 'user_id' },
      );

    if (profileError) {
      console.error('[create-student] student_profiles upsert failed:', profileError.message);
      await rollback();
      return safeErrorResponse(
        'Unable to create student profile record.',
        400,
        corsHeaders,
      );
    }

    await writeAuditLog(supabaseAdmin, {
      actionCategory: 'student_management',
      action: 'student_created',
      targetType: 'students',
      targetId: userId,
      collegeId: assignedCollegeId,
      operationResult: 'success',
      correlationId,
      summary: {
        roll_no: rollNo,
        pin_number: pinNumber,
        email,
      },
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
    });

    return jsonResponse({ user_id: userId, email }, 200, corsHeaders);
  } catch {
    return safeErrorResponse('Unable to create student.', 500, corsHeaders);
  }
});
