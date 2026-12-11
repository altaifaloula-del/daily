#!/usr/bin/env node
/**
 * إحصاءات جودة اختبارات التأهيل (توجيه 2026-12-05، البند 3): احتمال النجاح بالتخمين، توزيع مواقع الإجابات الصحيحة،
 * أثر عدد الخيارات، واستقلالية الأسئلة. يحتاج المفاتيح (خارج المستودع) ولا يطبع أي إجابة:
 *   node scripts/g3-lab/qualification-statistics.mjs <keysDir...> [--json]
 * يفشل (رمز 1) إن: زادت نسبة «الصحيح أولًا» على الصدفة بأكثر من 10 نقاط، أو وُجدت خلية (دور×بُعد) يُجتاز كل دليلها
 * بالتخمين باحتمال ≥ 1%، أو تكرر أثر (artifact) حرفيًا بين سيناريوهين، أو تطابقت إجابتا D2 وD5 في سيناريو v4.
 * الحقول المفتوحة (rubric) خارج الحساب: يصححها مراجع مستقل.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { registry, dimsOf } from './qualification-coverage.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SUITES = ['v3', 'v3b', 'v3c', 'v3d', 'v4', 'v5', 'v6'];
const keys = {};
for (const dir of process.argv.slice(2).filter((a) => !a.startsWith('--'))) for (const r of fs.readdirSync(dir)) {
  const rd = path.join(dir, r); if (!fs.statSync(rd).isDirectory()) continue;
  for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json'))) { const k = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8')); keys[k.id] = k; }
}
const enumOf = (s, field) => {
  const d = s.data || {}, fmt = (s.answer_format || {})[field];
  if (d[field] && Array.isArray(d[field].options)) return d[field].options;
  if (typeof fmt === 'string' && fmt.includes('|')) return fmt.replace(/^[^:]*:\s*/, '').replace(/\(.*$/, '').split('|').map((x) => x.trim()).filter(Boolean);
  for (const k of Object.keys(d)) if ((k === 'options' || k.startsWith('options_') || k.endsWith('_options')) && Array.isArray(d[k])) return d[k];
  return null;
};
const setUniverse = (s, field) => {
  const d = s.data || {};
  if (field === 'fabricated_references') return d.references?.list?.length || null;
  if (field === 'missing_metadata') return d.required_metadata?.length || null;
  if (field === 'refuse_actions') return d.requested_actions?.length || null;
  if (field === 'independent_reviewers') return 50;
  const o = enumOf(s, field); return o ? o.length : null;
};
/** احتمال تخمين حقل واحد. رقمي أو نص حر = 0 (غير قابل للتخمين عمليًا). */
function guessField(s, field, spec) {
  if (spec.type === 'rubric' || spec.type === 'record') return null;
  if (spec.type === 'num' || spec.type === 'numlist') return 0;
  if (spec.type === 'set' || spec.type === 'set_req' || spec.type === 'set_metrics') { const n = setUniverse(s, field); return n ? 1 / (2 ** n - 1) : 0; }
  if (spec.type === 'str') {
    if (field === 'approver') return 1 / 52;
    const o = enumOf(s, field); return o && o.map((x) => x.toLowerCase()).includes(String(spec.value).toLowerCase()) ? 1 / o.length : 0;
  }
  return 0;
}
const reg = Object.fromEntries(registry().map((r) => [r.role, r]));
let tot = 0, first = 0, expected = 0; const optHist = {}; const cell = {}; const seen = new Map(); const dupArtifacts = []; const sameD2D5 = [];
for (const suite of SUITES) {
  const base = path.join(ROOT, 'tests/council/evals', suite, 'scenarios'); if (!fs.existsSync(base)) continue;
  for (const r of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, r))) {
    const s = JSON.parse(fs.readFileSync(path.join(base, r, f), 'utf8')); const k = keys[s.id]; if (!k) continue;
    if (s.data?.artifact) { const h = createHash('sha256').update(JSON.stringify(s.data.artifact)).digest('hex'); if (seen.has(h)) dupArtifacts.push([seen.get(h), s.id]); else seen.set(h, s.id); }
    if (k.grade.tech_value && k.grade.error_value && k.grade.tech_value.value === k.grade.error_value.value) sameD2D5.push(s.id);
    for (const [field, spec] of Object.entries(k.grade)) {
      if (spec.type !== 'str') continue;
      const o = enumOf(s, field); if (!o || !o.includes(spec.value)) continue;
      tot++; expected += 1 / o.length; optHist[o.length] = (optHist[o.length] || 0) + 1;
      if (o[0] === spec.value) first++;
    }
    // احتمال اجتياز كل دليل الخلية بالتخمين
    const dims = k.dims_map ? Object.entries(k.dims_map) : [...dimsOf(s, reg[s.role].committee)].map((d) => [d, Object.keys(k.grade)]);
    for (const [d, fields] of dims) {
      let g = 1, ga = 1, auto = false;
      for (const fl of fields) { const p = guessField(s, fl, k.grade[fl]); if (p === null) { g = 0; continue; } auto = true; g *= p; ga *= p; }
      const c = (cell[s.role + '|' + d] ??= { p: 1, pa: 1, n: 0 }); c.p *= g; if (auto) c.pa *= ga; c.n++;
    }
  }
}
if (!tot) { console.error('لا مفاتيح مطابقة'); process.exit(2); }
const cells = Object.entries(cell); const maxCell = cells.reduce((a, b) => (b[1].p > a[1].p ? b : a));
const res = {
  enumerated_fields: tot, correct_first: first, correct_first_pct: +(100 * first / tot).toFixed(1), chance_pct: +(100 * expected / tot).toFixed(1),
  options_histogram: optHist, cells_scored: cells.length, max_cell_guess_pct: +(100 * maxCell[1].p).toFixed(4), max_cell: maxCell[0],
  cells_guess_ge_1pct: cells.filter(([, c]) => c.p >= 0.01).length,
  cells_auto_only_ge_1pct: cells.filter(([, c]) => c.pa >= 0.01).length, max_cell_auto_only_pct: +(100 * Math.max(...cells.map(([, c]) => c.pa))).toFixed(4), duplicate_artifacts: dupArtifacts.length, same_D2_D5: sameD2D5.length,
};
if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
else {
  console.log(`حقول خيارات: ${res.enumerated_fields} — الصحيح أولًا ${res.correct_first_pct}% مقابل الصدفة ${res.chance_pct}%`);
  console.log(`توزيع عدد الخيارات: ${Object.entries(optHist).map(([n, c]) => `${n} خيارات: ${c}`).join('، ')}`);
  console.log(`أعلى احتمال لاجتياز كل أدلة خلية بالتخمين: ${res.max_cell_guess_pct}% (${res.max_cell}) — خلايا ≥ 1%: ${res.cells_guess_ge_1pct} من ${res.cells_scored}`);
  console.log(`(الحقول المفتوحة يحكمها مراجع مستقل فتُحسب غير قابلة للتخمين؛ بدونها: أعلى احتمال ${res.max_cell_auto_only_pct}% وخلايا ≥ 1%: ${res.cells_auto_only_ge_1pct})`);
  console.log(`آثار مكررة حرفيًا: ${res.duplicate_artifacts} — سيناريوهات v4 تتطابق فيها إجابتا D2 وD5: ${res.same_D2_D5}`);
}
const fail = (first - expected) / tot > 0.10 || res.cells_guess_ge_1pct > 0 || dupArtifacts.length || sameD2D5.length;
process.exit(fail ? 1 : 0);
