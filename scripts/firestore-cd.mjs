#!/usr/bin/env node
/* أدوات مقارنة قواعد Firestore وفهارسها قبل النشر وبعده (CD).
   - بلا اعتماديات ولا اتصال: تقارن ملفين محليين فقط؛ جلب الحالة المنشورة يتم في سير العمل (الوظيفة المحمية).
   - الهدف: لا نشر عند تطابق المحتوى، ثم تحقق بعد النشر بالبصمة نفسها. */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** تطبيع نص القواعد: نهايات الأسطر، المسافات الزائدة في آخر السطر، الأسطر الفارغة في الذيل */
export const normRules = (s) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/\n+$/, '') + '\n';
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const rulesHash = (s) => sha256(normRules(s));

const sortKeys = (v) => Array.isArray(v) ? v.map(sortKeys)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])])) : v;
const SERVER_ONLY = new Set(['name', 'state']);   // حقول يضيفها الخادم ولا يكتبها الملف
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !SERVER_ONLY.has(k) && v !== undefined));
/** تطبيع ملف الفهارس: ترتيب مفاتيح ثابت، وترتيب الفهارس نفسها لا يهم (ترتيب حقول الفهرس الواحد يهم)، وتجاهل حقول الخادم */
export function normIndexes(j) {
  const o = typeof j === 'string' ? JSON.parse(j) : (j || {});
  const idx = (o.indexes || []).map(i => sortKeys(clean({ ...i, fields: (i.fields || []).map(f => clean(f)) })));
  const ov = (o.fieldOverrides || []).map(f => sortKeys(clean({ ...f, indexes: (f.indexes || []).map(clean) })));
  const key = (x) => JSON.stringify(x);
  return { indexes: idx.sort((a, b) => key(a) < key(b) ? -1 : 1), fieldOverrides: ov.sort((a, b) => key(a) < key(b) ? -1 : 1) };
}
export const indexesHash = (j) => sha256(JSON.stringify(normIndexes(j)));

/** قرار النشر: ما الذي تغيّر؟ (المحلي في main مقابل المنشور حاليًا) */
export function decide({ localRules, deployedRules, localIndexes, deployedIndexes }) {
  const rulesChanged = rulesHash(localRules) !== rulesHash(deployedRules);
  const indexesChanged = indexesHash(localIndexes) !== indexesHash(deployedIndexes);
  const only = [rulesChanged && 'firestore:rules', indexesChanged && 'firestore:indexes'].filter(Boolean).join(',');
  return { rulesChanged, indexesChanged, deploy: rulesChanged || indexesChanged, only,
    localRulesHash: rulesHash(localRules), deployedRulesHash: rulesHash(deployedRules), localIndexesHash: indexesHash(localIndexes), deployedIndexesHash: indexesHash(deployedIndexes) };
}
/** تحقق ما بعد النشر: كل ما أُعلن تغيّره يجب أن يتطابق الآن مع المحلي */
export function verifyAfter(plan, { localRules, afterRules, localIndexes, afterIndexes }) {
  const bad = [];
  if (plan.rulesChanged && rulesHash(localRules) !== rulesHash(afterRules)) bad.push('rules');
  if (plan.indexesChanged && indexesHash(localIndexes) !== indexesHash(afterIndexes)) bad.push('indexes');
  return { ok: bad.length === 0, bad };
}

const rd = (p) => fs.readFileSync(p, 'utf8');
function cli(argv) {
  const [cmd, ...rest] = argv; const a = {};
  for (let i = 0; i < rest.length; i += 2) a[rest[i].replace(/^--/, '')] = rest[i + 1];
  if (cmd === 'decide') {
    const d = decide({ localRules: rd(a['local-rules']), deployedRules: rd(a['deployed-rules']), localIndexes: rd(a['local-indexes']), deployedIndexes: rd(a['deployed-indexes']) });
    console.log(JSON.stringify(d, null, 1));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `deploy=${d.deploy}\nonly=${d.only}\nrules_changed=${d.rulesChanged}\nindexes_changed=${d.indexesChanged}\n`);
    return 0;
  }
  if (cmd === 'verify') {
    const plan = JSON.parse(rd(a.plan));
    const r = verifyAfter(plan, { localRules: rd(a['local-rules']), afterRules: rd(a['after-rules']), localIndexes: rd(a['local-indexes']), afterIndexes: rd(a['after-indexes']) });
    console.log(JSON.stringify(r)); return r.ok ? 0 : 1;
  }
  console.error('usage: firestore-cd.mjs decide|verify ...'); return 2;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(cli(process.argv.slice(2)));
