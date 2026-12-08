import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

// 1. Verify route completeness: every file in app/ resolves cleanly and +not-found exists
const appFiles = [];
function walkApp(dir, rel = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const nextRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walkApp(full, nextRel);
    else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) appFiles.push(nextRel);
  }
}
walkApp(path.join(root, 'app'));
assert.ok(appFiles.includes('+not-found.tsx'), 'Missing app/+not-found.tsx');

// 2. Verify all static router targets in app/, screens/, components/ resolve to actual routes
const routeSet = new Set();
for (const file of appFiles) {
  let clean = '/' + file.replace(/\.(ts|tsx|js|jsx)$/, '');
  if (clean.endsWith('/_layout') || clean.endsWith('/+not-found')) continue;
  if (clean.endsWith('/index')) clean = clean.slice(0, -'/index'.length) || '/';
  routeSet.add(clean);
  routeSet.add(clean.replace(/\/\([^)]+\)/g, '') || '/');
}

const missingRoutes = [];
for (const dirName of ['app', 'screens', 'components']) {
  function walkSrc(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkSrc(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          const m = line.match(/router\.(push|replace)\(\s*['"]([^'"?]+)['"]\s*(?:as any)?\s*\)/);
          if (m) {
            const target = m[2].replace(/\/$/, '') || '/';
            if (!routeSet.has(target) && !target.includes('[')) {
              missingRoutes.push(`${path.relative(root, full)}:${idx + 1} -> ${target}`);
            }
          }
        });
      }
    }
  }
  walkSrc(path.join(root, dirName));
}
assert.deepEqual(missingRoutes, [], `Broken static routes detected: ${missingRoutes.join(', ')}`);

// 3. Verify shadowed cacheManager.js was removed and cacheManager.ts exports legacy cache API
assert.equal(fs.existsSync(path.join(root, 'services/cacheManager.js')), false, 'services/cacheManager.js still shadows .ts');
const cacheManagerTs = fs.readFileSync(path.join(root, 'services/cacheManager.ts'), 'utf8');
for (const sym of ['cacheManager', 'getCachedData', 'forceRefresh', 'clearCache', 'clearAllCaches']) {
  assert.ok(cacheManagerTs.includes(`export ${sym === 'cacheManager' ? 'const' : 'async function'} ${sym}`), `Missing export ${sym}`);
}

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

function loadTranspiled(relPath) {
  const src = fs.readFileSync(path.join(root, relPath), 'utf8');
  const compiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', compiled);
  fn(mod.exports, (id) => {
    if (id === './mediaResolver') return loadTranspiled('utils/mediaResolver.ts');
    return require(id);
  }, mod);
  return mod.exports;
}

// 4. Verify security & role helpers in googleDrive.js, validation.ts, roles.ts
const { sanitizeUrl } = loadTranspiled('utils/googleDrive.js');
assert.equal(sanitizeUrl('javascript:alert(1)'), '');
assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '');
assert.ok(sanitizeUrl('https://drive.google.com/file/d/abc1234567890/view').includes('/preview'));

const { sanitizeFilterString } = loadTranspiled('utils/validation.ts');
assert.equal(sanitizeFilterString('test,role.eq.admin)'), 'test role.eq.admin');

const { isAdminRole, isSuperAdminRole } = loadTranspiled('utils/roles.ts');
for (const r of ['admin', 'super_admin', 'inst_admin', 'college_admin', 'campus_admin']) {
  assert.equal(isAdminRole(r), true, `Expected ${r} to be admin`);
}
assert.equal(isAdminRole('student'), false);
assert.equal(isSuperAdminRole('super_admin'), true);
assert.equal(isSuperAdminRole('college_admin'), false);

// 5. Verify saGetPlatformMetrics 13-item destructuring and removed hardcoded college UUID fallback
const supaSvc = fs.readFileSync(path.join(root, 'services/supabaseService.js'), 'utf8');
assert.ok(supaSvc.includes('activityDownloadsCount,\n  ] = await Promise.all') || supaSvc.includes('activityDownloadsCount,\r\n  ] = await Promise.all'), 'activityDownloadsCount binding missing');
assert.equal(supaSvc.includes('6dd12d63-e276-4ff8-8e58-bcd2cc878626'), false, 'Hardcoded college UUID still present in supabaseService.js');

// 6. Verify 10 Polytechnic Career Roadmaps present
const roadmapsSrc = fs.readFileSync(path.join(root, 'constants/roadmaps/polytechnicRoadmaps.ts'), 'utf8');
for (let i = 1; i <= 10; i++) {
  const num = String(i).padStart(2, '0');
  assert.ok(roadmapsSrc.includes(`number: '${num}'`), `Missing sector ${num}`);
}

console.log(`ALL CHECKS PASSED: ${appFiles.length} app files, ${routeSet.size} resolved routes, 0 broken links, 10 roadmaps verified.`);
