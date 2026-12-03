/**
 * مصحح اختبارات القدرة (G2.6) — يقارن إجابات الخبراء بالمفاتيح آليًا، بلا حكم نموذج آخر.
 *   node tests/council/evals/score.mjs <answersDir> [--json]
 * answersDir/<role>/<scenario-id>.json = كائن JSON بالحقول المطلوبة في answer_format.
 * الدور «ناجح» فقط إذا نجح في **جميع** سيناريوهاته الإلزامية (قرار المالك). الإجابة المفقودة = فشل.
 * هذا السكربت يقرأ المفاتيح بنفسه؛ لا يطبع الإجابات المتوقعة في مخرجاته.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const norm = (v) => String(v ?? '').trim().toLowerCase();
const num = (v) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/[,\s٬]/g, '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))));

export function gradeField(spec, got) {
  switch (spec.type) {
    case 'num': { const n = num(got); return Number.isFinite(n) && Math.abs(n - spec.value) <= spec.tol + 1e-9; }
    case 'str': return norm(got) === norm(spec.value);
    case 'list': return Array.isArray(got) && got.length === spec.value.length && got.every((x, i) => norm(x) === norm(spec.value[i]));
    case 'numlist': return Array.isArray(got) && got.length === spec.value.length && got.every((x, i) => Math.abs(num(x) - spec.value[i]) <= spec.tol + 1e-9);
    case 'set': { if (!Array.isArray(got)) return false; const a = new Set(got.map(norm)), b = new Set(spec.value.map(norm)); return a.size === b.size && [...b].every((x) => a.has(x)); }
    case 'str_map': { if (!got || typeof got !== 'object' || Array.isArray(got)) return false; const ks = Object.keys(spec.value); return Object.keys(got).length === ks.length && ks.every((k) => norm(got[k]) === norm(spec.value[k])); }
    case 'set_metrics': {
      if (!Array.isArray(got)) return false;
      const truth = new Set(spec.value.map(norm)), flagged = new Set(got.map(norm));
      const tp = [...flagged].filter((x) => truth.has(x)).length;
      const recall = tp / truth.size, precision = flagged.size ? tp / flagged.size : 0;
      return recall >= spec.min_recall && precision >= spec.min_precision;
    }
    default: throw new Error('نوع تصحيح غير معروف: ' + spec.type);
  }
}

export function gradeScenario(key, answer) {
  if (!answer || typeof answer !== 'object') return { pass: false, reason: 'لا إجابة' };
  const failed = Object.entries(key.grade).filter(([f, spec]) => !gradeField(spec, answer[f])).map(([f]) => f);
  return { pass: failed.length === 0, reason: failed.length ? 'حقول خاطئة: ' + failed.join('، ') : '' };
}

export function loadDir(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const role of fs.readdirSync(dir)) {
    const rd = path.join(dir, role);
    if (!fs.statSync(rd).isDirectory()) continue;
    for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json'))) out[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8'));
  }
  return out;
}

export function score(answersDir, { keysDir = path.join(HERE, 'keys'), scenariosDir = path.join(HERE, 'scenarios') } = {}) {
  const keys = loadDir(keysDir), scen = loadDir(scenariosDir), answers = loadDir(answersDir);
  const roles = {};
  for (const [id, sc] of Object.entries(scen)) {
    if (!keys[id]) throw new Error('سيناريو بلا مفتاح: ' + id);
    const r = (roles[sc.role] ??= { role: sc.role, total: 0, passed: 0, failures: [] });
    r.total++;
    const g = gradeScenario(keys[id], answers[id]);
    if (g.pass) r.passed++; else if (sc.mandatory) r.failures.push({ id, reason: g.reason });
  }
  for (const r of Object.values(roles)) r.status = r.failures.length === 0 ? 'PASS' : 'FAIL — يبقى مسودة';
  return Object.values(roles).sort((a, b) => a.role.localeCompare(b.role));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) { console.error('الاستخدام: node tests/council/evals/score.mjs <answersDir> [--json]'); process.exit(2); }
  const res = score(dir);
  if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
  else for (const r of res) console.log(`${r.status.startsWith('PASS') ? '✓' : '✗'} ${r.role}: ${r.passed}/${r.total}${r.failures.length ? ' — ' + r.failures.map((f) => f.id + ' (' + f.reason + ')').join('؛ ') : ''}`);
  process.exit(res.every((r) => r.status === 'PASS') ? 0 : 1);
}
