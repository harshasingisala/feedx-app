import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const results = [];

function check(name, fn) {
  try {
    fn();
    results.push({ name, status: 'PASS' });
  } catch (err) {
    results.push({ name, status: 'FAIL', error: err.message });
  }
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

// 1. P0 SQL Migration checks
const migration = read('supabase/migrations/20261209_sentinel_aegis_remediation.sql');
check('SQL migration has balanced BEGIN/COMMIT', () => {
  assert.match(migration, /^\s*BEGIN;/m);
  assert.match(migration, /\bCOMMIT;\s*$/);
});
check('SQL migration defines college-scoped is_active_admin_for_user', () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.is_active_admin_for_user\(p_target_user_id UUID\)/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.is_active_admin_for_user\(UUID\) TO authenticated, service_role/);
});
check('SQL migration serializes award_student_activity with advisory lock and supports poll_voted', () => {
  assert.match(migration, /pg_advisory_xact_lock\(hashtext\('award_' \|\| p_student_id::text\)\)/);
  assert.match(migration, /ELSIF p_activity_type = 'poll_voted' THEN/);
});
check('SQL migration deactivates users.is_active on account deletion', () => {
  assert.match(migration, /UPDATE public\.users SET is_active = FALSE, updated_at = NOW\(\) WHERE id = v_uid/);
});
check('SQL migration sets search_path on all SECURITY DEFINER functions', () => {
  const blocks = migration.split(/CREATE OR REPLACE FUNCTION\s+/g).slice(1);
  for (const b of blocks) {
    if (/SECURITY DEFINER/i.test(b)) {
      assert.match(b, /SET search_path\s*=/i, `Missing SET search_path in function: ${b.slice(0, 60)}`);
    }
  }
});

// 2. P1 Edge Function checks
const deletionFn = read('supabase/functions/account-deletion-request/index.ts');
check('account-deletion-request passes JWT (not userId) to auth.admin.signOut', () => {
  assert.doesNotMatch(deletionFn, /signOut\(resolvedUserId\)/);
  assert.match(deletionFn, /signOut\(callerJwt,\s*'global'\)/);
  assert.doesNotMatch(deletionFn, /support@feedx\.app/);
  assert.match(deletionFn, /feedxhub@gmail\.com/);
});

const otpFn = read('supabase/functions/otp-auth/index.ts');
check('otp-auth removes skipEmailCheck bypass and checks record.verified replay', () => {
  assert.doesNotMatch(otpFn, /skipEmailCheck/);
  assert.match(otpFn, /if \(record\.verified\)/);
  assert.doesNotMatch(otpFn, /noreply@feedx\.app/);
  assert.match(otpFn, /noreply@feedxpolytechnic\.com/);
});

const completeActFn = read('supabase/functions/complete-activation/index.ts');
check('complete-activation atomically claims activation_sessions and checks is_active', () => {
  assert.match(completeActFn, /\.update\(\{\s*used:\s*true\s*\}\)\s*\.eq\('token',\s*activation_token\)\s*\.eq\('used',\s*false\)/);
  assert.match(completeActFn, /userRow\?\.is_active === false/);
});

const sendNotifFn = read('supabase/functions/send-notification/index.ts');
check('send-notification enforces targetUser existence and college_id match', () => {
  assert.match(sendNotifFn, /if \(!targetUser \|\| !targetUser\.college_id \|\| targetUser\.college_id !== actor\.college_id\)/);
});

// 3. Mobile & Legal consistency checks
const termsScreen = read('app/terms-conditions.tsx');
check('app/terms-conditions.tsx uses canonical record_legal_acceptance signature', () => {
  assert.match(termsScreen, /p_document_type:/);
  assert.match(termsScreen, /p_document_version:/);
  assert.match(termsScreen, /p_consent_type:/);
  assert.match(termsScreen, /p_accepted:/);
});

const aboutScreen = read('app/about-feedx.tsx');
check('app/about-feedx.tsx has no government affiliation claims', () => {
  assert.doesNotMatch(aboutScreen, /Government of Telangana/);
  assert.doesNotMatch(aboutScreen, /IAS/);
});

const userCtx = read('context/UserContext.tsx');
check('UserContext clears all auxiliary caches on signOut and SIGNED_OUT', () => {
  assert.match(userCtx, /cacheService\.clearAll\(\)/);
  assert.match(userCtx, /swrCache\.clear\(\)/);
  assert.match(userCtx, /cacheManager\.clear\(\)/);
  assert.match(userCtx, /storage\.remove\('adaptive-ui-store'\)/);
  assert.match(userCtx, /storage\.remove\('account_deletion_request_status'\)/);
});

// 4. Website routes check
for (const route of ['privacy-policy', 'terms-and-conditions', 'account-deletion', 'community-guidelines', 'child-safety']) {
  check(`Website route /${route}/index.html exists`, () => {
    assert.ok(fs.existsSync(path.join(root, 'website', route, 'index.html')));
  });
}

// 5. Secret scan across app/services/context/supabase/website
const scanDirs = ['app', 'components', 'context', 'lib', 'services', 'store', 'supabase/functions', 'website'];
const secretPatterns = [
  /service_role['"\s:=]+[A-Za-z0-9._-]{20,}/i,
  /re_[A-Za-z0-9]{20,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
check('No hardcoded service_role, Resend API, or private keys in source', () => {
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx|html|json)$/.test(entry.name)) {
        const txt = fs.readFileSync(full, 'utf8');
        for (const pat of secretPatterns) {
          assert.doesNotMatch(txt, pat, `Potential secret matched ${pat} in ${full}`);
        }
      }
    }
  }
  for (const d of scanDirs) {
    if (fs.existsSync(path.join(root, d))) walk(path.join(root, d));
  }
});

let failed = 0;
for (const r of results) {
  if (r.status === 'PASS') {
    console.log(`PASS: ${r.name}`);
  } else {
    failed++;
    console.error(`FAIL: ${r.name} -> ${r.error}`);
  }
}
console.log(`\nSUMMARY: ${results.length - failed}/${results.length} passed, ${failed} failed.`);
process.exit(failed > 0 ? 1 : 0);
