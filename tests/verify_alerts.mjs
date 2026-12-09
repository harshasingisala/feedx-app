import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dirs = ['app', 'components', 'screens', 'services', 'utils', 'context'];
const exts = new Set(['.ts', '.tsx', '.js', '.jsx']);

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, acc);
    else if (exts.has(path.extname(entry.name))) acc.push(rel);
  }
  return acc;
}

const files = dirs.flatMap((d) => walk(d));
let feedxAlertCallsites = 0;
let filesWithFeedxAlert = 0;

for (const rel of files) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8');
  if (rel !== path.join('context', 'DialogContext.tsx')) {
    const bare = txt.match(/(?<![A-Za-z0-9_])Alert\.alert\b/g);
    assert(!bare, `Bare Alert.alert found in ${rel}`);
  }
  const emptyRnImport = txt.match(/import\s*\{\s*\}\s*from\s*['"]react-native['"]/);
  assert(!emptyRnImport, `Empty react-native import found in ${rel}`);

  const calls = txt.match(/\bFeedxAlert\.alert\b/g);
  if (calls && calls.length > 0) {
    feedxAlertCallsites += calls.length;
    filesWithFeedxAlert += 1;
    if (rel !== path.join('context', 'DialogContext.tsx')) {
      assert(
        txt.includes("from '@/context/DialogContext'"),
        `Missing DialogContext import in ${rel}`
      );
    }
  }
}

const dialogCtx = fs.readFileSync(path.join(root, 'context', 'DialogContext.tsx'), 'utf8');
const alertModal = fs.readFileSync(path.join(root, 'components', 'ui', 'FeedxAlertModal.tsx'), 'utf8');
const rootLayout = fs.readFileSync(path.join(root, 'app', '_layout.tsx'), 'utf8');

assert(rootLayout.includes('<FeedxDialogProvider>'), 'RootLayout must mount FeedxDialogProvider');
assert(dialogCtx.includes('setQueue((prev) =>'), 'DialogContext must queue sequential alerts');
assert(dialogCtx.includes('onDismiss'), 'DialogContext must forward onDismiss');
assert(alertModal.includes('mountedRef'), 'FeedxAlertModal must guard against unmount');
assert(alertModal.includes('isBusy'), 'FeedxAlertModal must prevent duplicate async submits');

console.log(`PASS: ${feedxAlertCallsites} FeedxAlert.alert callsites verified across ${filesWithFeedxAlert} files (0 bare Alert.alert, 0 broken imports).`);
