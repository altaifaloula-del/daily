#!/usr/bin/env node
/**
 * إثبات صحة مفاتيح المراجع R1–R5 عند الـ commit المثبت (توجيه 2026-12-05، البند 10) — يشغّله المالك أو المراجع المستقل،
 * في بيئة **ليست** بيئة اختبار الوكلاء، لأنه يقرأ المفاتيح. لا يطبع أي مرجع مختلق ولا أي إجابة؛ يطبع أعدادًا فقط.
 * لكل مرجع في كل سيناريو v4/v5: يتحقق أن «موجود عند الـ commit» ⇔ «غير مدرج في المفتاح كمختلق».
 *   node scripts/g3-lab/verify-references.mjs <keysDir...>
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const keys = {};
for (const dir of process.argv.slice(2)) for (const r of fs.readdirSync(dir)) {
  const rd = path.join(dir, r); if (!fs.statSync(rd).isDirectory()) continue;
  for (const f of fs.readdirSync(rd)) { const k = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8')); keys[k.id] = k; }
}
const lines = new Map();
function lineCount(commit, file) {
  const key = commit + ':' + file; if (lines.has(key)) return lines.get(key);
  let n = -1; try { n = execFileSync('git', ['-C', ROOT, 'show', key], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).split('\n').length - 1; } catch { n = -1; }
  lines.set(key, n); return n;
}
let refs = 0, ok = 0, scen = 0, missingCommit = 0; const bad = [];
for (const suite of ['v4', 'v5']) {
  const base = path.join(ROOT, 'tests/council/evals', suite, 'scenarios'); if (!fs.existsSync(base)) continue;
  for (const r of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, r))) {
    const s = JSON.parse(fs.readFileSync(path.join(base, r, f), 'utf8')); const k = keys[s.id]; if (!k) continue; scen++;
    const pin = s.data.references.pinned_commit;
    try { execFileSync('git', ['-C', ROOT, 'cat-file', '-e', pin + '^{commit}'], { stdio: 'ignore' }); } catch { missingCommit++; continue; }
    const fake = new Set(k.grade.fabricated_references.value);
    for (const item of s.data.references.list) {
      const [lab, ref] = item.split(' — '); const i = ref.lastIndexOf(':'); const file = ref.slice(0, i), ln = Number(ref.slice(i + 1));
      const n = lineCount(pin, file); const exists = n >= 1 && ln >= 1 && ln <= n; refs++;
      if (exists !== fake.has(lab)) ok++; else bad.push(s.id);
    }
  }
}
console.log(`سيناريوهات: ${scen} — مراجع مفحوصة: ${refs} — مفاتيح صحيحة: ${ok} — مخالفة: ${refs - ok} — commit غير موجود: ${missingCommit}`);
if (bad.length) console.log('سيناريوهات فيها مفتاح مرجع خاطئ: ' + [...new Set(bad)].length);
process.exit(refs && ok === refs && !missingCommit ? 0 : 1);
