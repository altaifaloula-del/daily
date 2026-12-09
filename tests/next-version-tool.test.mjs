// أداة الرقم التالي: يجب أن تقرأ الفروع المجلوبة فعلًا (كان أمر الصدفة يفشل بصمت بسبب الأقواس في --format)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const src = fs.readFileSync(new URL('../scripts/next-version.mjs', import.meta.url), 'utf8');
test('next-version: فحص الفروع بلا صدفة، والفشل يُبلَّغ لا يُبتلع', () => {
  assert.match(src, /execFileSync\('git', \['for-each-ref', '--format=%\(refname:short\)'/);
  assert.doesNotMatch(src, /execSync\("git for-each-ref --format=%\(refname/);
  assert.match(src, /تعذّر فحص الفروع المجلوبة/);
});
test('next-version: الناتج أكبر من رقم App.jsx ومن أعلى APP_VER في كل فرع مجلوب', () => {
  const out = execFileSync('node', ['scripts/next-version.mjs'], { encoding: 'utf8' }).trim();
  const n = +out.match(/^v56\.(\d+)$/)[1];
  const vs = [+fs.readFileSync('App.jsx', 'utf8').match(/const APP_VER = 'v56\.(\d+)'/)[1]];
  let refs = []; try { refs = execFileSync('git', ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/'], { encoding: 'utf8' }).split('\n').filter(Boolean); } catch { }
  for (const r of refs) { try { const m = execFileSync('git', ['show', r + ':App.jsx'], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).match(/const APP_VER = 'v56\.(\d+)'/); if (m) vs.push(+m[1]); } catch { } }
  assert.ok(n > Math.max(...vs), out + ' يجب أن يتجاوز v56.' + Math.max(...vs));
});
