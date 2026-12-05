#!/usr/bin/env node
/**
 * فحص انحياز موضع الإجابة في سيناريوهات القدرة المخفية (v3، v3b، v3c، v3d).
 * يحتاج المفاتيح (خارج المستودع): node scripts/g3-lab/answer-position-bias.mjs <keysDir> [<keysDir>...]
 * يطبع: نسبة الأسئلة التي تكون إجابتها الصحيحة الخيار الأول، مقارنة بالمتوقع بالصدفة (مجموع 1/عدد الخيارات).
 * يفشل (رمز 1) إن زادت النسبة على المتوقع بأكثر من 10 نقاط مئوية ⇒ انحياز موضعي يجعل التخمين أسهل.
 * ويطبع احتمال اجتياز سيناريو كامل بالتخمين العشوائي (حاصل ضرب 1/عدد الخيارات لحقوله الخيارية؛ الحقول الرقمية تُعد غير قابلة للتخمين).
 * لا يطبع أي إجابة.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const keys = {};
for (const dir of process.argv.slice(2)) for (const r of fs.readdirSync(dir)) {
  const rd = path.join(dir, r); if (!fs.statSync(rd).isDirectory()) continue;
  for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json'))) { const k = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8')); keys[k.id] = k; }
}
const optsFor = (s, field) => {
  const d = s.data || {};
  if (d[field] && Array.isArray(d[field].options)) return d[field].options;
  const fmt = (s.answer_format || {})[field];
  if (typeof fmt === 'string' && fmt.includes('|')) return fmt.split('|').map((x) => x.trim());
  for (const k of Object.keys(d)) if ((k === 'options' || k.startsWith('options_') || k.endsWith('_options')) && Array.isArray(d[k])) return d[k];
  return null;
};
let tot = 0, first = 0, expected = 0; const per = {}; const guess = [];
for (const suite of ['v3', 'v3b', 'v3c', 'v3d']) {
  const base = path.join(ROOT, 'tests/council/evals', suite, 'scenarios'); if (!fs.existsSync(base)) continue;
  for (const r of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, r))) {
    const s = JSON.parse(fs.readFileSync(path.join(base, r, f), 'utf8')); const k = keys[s.id]; if (!k) continue;
    let g = 1;
    for (const [field, spec] of Object.entries(k.grade)) {
      if (spec.type === 'num') g *= 0; else if (spec.type === 'set') { const o = optsFor(s, field) || []; g *= o.length ? 1 / (2 ** o.length - 1) : 0; }
      if (spec.type !== 'str') continue;
      const o = optsFor(s, field); if (!o || !o.includes(spec.value)) continue;
      tot++; expected += 1 / o.length; g *= 1 / o.length; (per[suite] ??= [0, 0])[1]++;
      if (o[0] === spec.value) { first++; per[suite][0]++; }
    }
    if (k) guess.push(g);
  }
}
if (!tot) { console.error('لا مفاتيح مطابقة'); process.exit(2); }
console.log(`أسئلة خيارات: ${tot} — الصحيح هو الخيار الأول: ${first} (${(100 * first / tot).toFixed(1)}%) — المتوقع بالصدفة ≈ ${(100 * expected / tot).toFixed(1)}%`);
for (const [s, [a, b]] of Object.entries(per)) console.log(`  ${s}: ${a}/${b}`);
const mean = guess.reduce((a, b) => a + b, 0) / guess.length;
const hi = guess.filter((x) => x >= 0.25).length;
console.log(`احتمال اجتياز سيناريو كامل بالتخمين: المتوسط ${(100 * mean).toFixed(1)}% — سيناريوهات احتمالها ≥ 25%: ${hi} من ${guess.length}`);
process.exit((first - expected) / tot > 0.10 ? 1 : 0);
