#!/usr/bin/env node
// حجز رقم الإصدار التالي بأمر واحد (قرار المالك 2026-12-10 بعد ثلاثة تصادمات في 2026-12-09):
//   1) يجلب كل فروع GitHub   2) يحسب الرقم التالي (next-version.mjs)   3) يكتبه صفًا «محجوز» في docs/VERSION_LEDGER.md
//   4) يلتزم ويرفع الفرع فورًا فيراه الجميع   5) يجلب مرة ثانية ويرفض إن حجز فرع آخر الرقم نفسه في اللحظة نفسها.
// الاستعمال: node scripts/reserve-version.mjs "موضوع العمل"   ·   --dry يعرض الرقم دون كتابة.  لا يعمل على main.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const args = process.argv.slice(2), dry = args.includes('--dry'), what = args.filter(a => a !== '--dry').join(' ').trim();
const fetchAll = () => git('fetch', '-q', 'origin', '+refs/heads/*:refs/remotes/origin/*');
export const ledgerRow = (v, branch, what) => '| ' + v + ' | محجوز | ' + branch + ' | ' + String(what).replace(/\|/g, '/').replace(/\s+/g, ' ').trim() + ' |';
/** الفروع الأخرى التي تذكر الرقم v في سجلها (حجزًا أو استعمالًا) */
export function claimedElsewhere(v, branch, refs, ledgerOf) {
  return refs.filter(r => r !== 'origin/' + branch && r !== 'origin/HEAD').filter(r => (ledgerOf(r) || '').split('\n').some(l => l.startsWith('| ' + v + ' |')));
}
const main = () => {
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (!what && !dry) { console.error('اكتب موضوع العمل: node scripts/reserve-version.mjs "موضوع العمل"'); process.exit(2); }
  if (branch === 'main' || branch === 'HEAD') { console.error('لا يُحجز على main أو بلا فرع — أنشئ فرع العمل أولًا'); process.exit(2); }
  fetchAll();
  const v = execFileSync('node', ['scripts/next-version.mjs'], { encoding: 'utf8' }).trim();
  if (!/^v56\.\d+$/.test(v)) { console.error('ناتج غير متوقع من next-version: ' + v); process.exit(1); }
  if (dry) { console.log(v); return; }
  const p = 'docs/VERSION_LEDGER.md', s = fs.readFileSync(p, 'utf8'); fs.writeFileSync(p, s.replace(/\n*$/, '\n') + ledgerRow(v, branch, what) + '\n');
  git('add', p); git('commit', '-q', '-m', 'حجز ' + v + ': ' + what);
  git('push', '-q', '-u', 'origin', branch);
  fetchAll();   // سباق: هل حجز فرع آخر الرقم نفسه بين الحساب والرفع؟
  const refs = git('for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/').split('\n').filter(Boolean);
  const other = claimedElsewhere(v, branch, refs, (r) => { try { return git('show', r + ':' + p); } catch { return ''; } });
  if (other.length) { console.error('تصادم: ' + v + ' محجوز أيضًا في ' + other.join('، ') + ' — شغّل الأمر مرة أخرى لأخذ الرقم التالي، وغيّر صف هذا الفرع إلى «ملغى».'); process.exit(3); }
  console.log(v + ' محجوز ومرفوع على ' + branch);
};
if (process.argv[1] && process.argv[1].endsWith('reserve-version.mjs')) main();
