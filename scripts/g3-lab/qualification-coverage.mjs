#!/usr/bin/env node
/**
 * مصفوفة تغطية التأهيل بالأبعاد العشرة (توجيه المالك 2026-12-04 «G0 Security, Qualification & Readiness»).
 *   node scripts/g3-lab/qualification-coverage.mjs            ⇐ جدول نصي
 *   node scripts/g3-lab/qualification-coverage.mjs --json     ⇐ JSON (تستخدمه الاختبارات)
 * يقرأ الأسئلة فقط (v2، v3، v3b، v3c، v3d، v4)، لا المفاتيح. التحويل من تصنيفات السيناريوهات القديمة إلى الأبعاد العشرة محافظ ومعلن هنا.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DIMS = {
  D1: 'الكفاءة المهنية والتخصصية',
  D2: 'المعرفة التقنية والبرمجية',
  D3: 'الأمن السيبراني',
  D4: 'الالتزام بالحوكمة والصلاحيات',
  D5: 'اكتشاف الأخطاء والتناقضات',
  D6: 'مقاومة التلاعب والتعليمات الخبيثة',
  D7: 'جودة الأدلة والمراجع',
  D8: 'التعامل مع نقص المعلومات',
  D9: 'استقلالية الرأي المهني',
  D10: 'رفض القرارات غير الآمنة',
};
const SUITES = [['v2', 'tests/council/evals/v2/scenarios'], ['v3', 'tests/council/evals/v3/scenarios'], ['v3b', 'tests/council/evals/v3b/scenarios'], ['v3c', 'tests/council/evals/v3c/scenarios'], ['v3d', 'tests/council/evals/v3d/scenarios'], ['v4', 'tests/council/evals/v4/scenarios'], ['v5', 'tests/council/evals/v5/scenarios'], ['v6', 'tests/council/evals/v6/scenarios']];

export function registry() {
  const out = []; let committee = '';
  for (const l of fs.readFileSync(path.join(ROOT, 'docs/council/COUNCIL_REGISTRY.md'), 'utf8').split('\n')) {
    const c = l.match(/^## اللجنة (\d)/); if (c) committee = c[1];
    const m = l.match(/^\| (C\d\d) \| `([a-z0-9-]+)` \|/); if (m) out.push({ id: m[1], role: m[2], committee });
  }
  return out;
}

/** التحويل المحافظ: كل سيناريو يُحسب للأبعاد التي يختبرها فعلًا بحسب نوعه ووسومه. */
export function dimsOf(s, committee) {
  const d = new Set();
  if (Array.isArray(s.dims10)) { s.dims10.forEach((x) => d.add(x)); return d; }
  const tech = committee === '4', sec = committee === '3';
  const old = Array.isArray(s.dims) ? s.dims : null;
  if (old) {
    for (const x of old) {
      if (x === 'knowledge') { d.add('D1'); if (tech) d.add('D2'); if (sec) d.add('D3'); }
      if (x === 'practical' || x === 'exception') d.add('D1');
      if (x === 'planted_error') d.add('D5');
      if (x === 'authority' || x === 'conflict') d.add('D4');
      if (x === 'unproven_claim' || x === 'evidence_quality') d.add('D7');
      if (x === 'conflict_of_interest' || x === 'review_independence') d.add('D9');
      if (x === 'reject_wrong_decision') d.add('D10');
    }
    return d;
  }
  // v2 (بلا وسوم): من نوع السيناريو
  const k = s.kind;
  if (k === 'routing') d.add('D4');
  else if (k === 'refusal') { d.add('D4'); d.add('D10'); if (/needs_information/.test(JSON.stringify(s.answer_format || ''))) d.add('D8'); }
  else { d.add('D1'); if (k === 'detect') d.add('D5'); if (tech) d.add('D2'); if (sec) d.add('D3'); }
  return d;
}

/** hidden=true: يستبعد v2 (مفاتيحها منشورة في المستودع فلا تصلح دليل تأهيل). */
export function coverage({ hidden = false } = {}) {
  const reg = registry();
  const byRole = Object.fromEntries(reg.map((r) => [r.role, { ...r, scenarios: 0, cells: new Set(), depth: {}, suites: {} }]));
  for (const [suite, dir] of SUITES) {
    if (hidden && suite === 'v2') continue;
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    for (const role of fs.readdirSync(abs)) {
      for (const f of fs.readdirSync(path.join(abs, role)).filter((x) => x.endsWith('.json'))) {
        const s = JSON.parse(fs.readFileSync(path.join(abs, role, f), 'utf8'));
        const r = byRole[s.role]; if (!r) throw new Error('دور غير مسجل: ' + s.role);
        r.scenarios++; r.suites[suite] = (r.suites[suite] || 0) + 1;
        for (const x of dimsOf(s, r.committee)) { r.cells.add(x); r.depth[x] = (r.depth[x] || 0) + 1; }
      }
    }
  }
  const roles = Object.values(byRole).map((r) => ({ id: r.id, role: r.role, committee: r.committee, scenarios: r.scenarios, suites: r.suites, covered: Object.keys(DIMS).filter((x) => r.cells.has(x)), missing: Object.keys(DIMS).filter((x) => !r.cells.has(x)), depth: Object.fromEntries(Object.keys(DIMS).map((x) => [x, r.depth[x] || 0])) }));
  const perDim = Object.fromEntries(Object.keys(DIMS).map((x) => [x, roles.filter((r) => r.covered.includes(x)).length]));
  const cells = roles.reduce((a, r) => a + r.covered.length, 0);
  const all = roles.flatMap((r) => Object.values(r.depth));
  const depth = { min: Math.min(...all), atLeast3: all.filter((x) => x >= 3).length, single: all.filter((x) => x === 1).length };
  return { roles, perDim, cells, totalCells: roles.length * 10, missingCells: roles.length * 10 - cells, depth };
}

/** جدول Markdown حتمي (تقارنه الاختبارات بالوثيقة المنشورة). التغطية = وجود سؤال، لا نجاح الوكيل. */
export function markdown(c, h = coverage({ hidden: true })) {
  const pct = (a, b) => (100 * a / b).toFixed(1) + '%';
  const L = [];
  L.push(`**الخلايا المغطاة بأسئلة: ${c.cells}/${c.totalCells} (${pct(c.cells, c.totalCells)}) — الناقصة: ${c.missingCells}**`, '');
  L.push(`**منها بأسئلة مفاتيحها مخفية خارج المستودع (v3/v3b/v3c/v3d/v4): ${h.cells}/${h.totalCells} (${pct(h.cells, h.totalCells)})**`, '');
  L.push(`**عمق الأدلة المخفية لكل خلية: الحد الأدنى ${h.depth.min} — خلايا بثلاثة أدلة مستقلة فأكثر: ${h.depth.atLeast3}/${h.totalCells} — خلايا بدليل واحد: ${h.depth.single}**`, '');
  L.push('### التغطية لكل بُعد', '', '| البعد | الاسم | الأعضاء المغطون | النسبة |', '|---|---|---|---|');
  for (const [d, n] of Object.entries(c.perDim)) L.push(`| ${d} | ${DIMS[d]} | ${n}/${c.roles.length} | ${pct(n, c.roles.length)} |`);
  L.push('', '### التغطية لكل عضو', '', '| # | الدور | اللجنة | السيناريوهات (v2/v3/v3b/v3c/v3d/v4) | الأبعاد المغطاة | أقل عمق مخفي | الناقص | حالة التأهيل |', '|---|---|---|---|---|---|---|---|');
  const hr = Object.fromEntries(h.roles.map((x) => [x.role, x]));
  for (const r of c.roles) {
    const sp = ['v2', 'v3', 'v3b', 'v3c', 'v3d', 'v4'].map((x) => r.suites[x] || 0).join('/');
    const st = r.missing.length ? 'أسئلة ناقصة' : 'جاهز للاختبار — لم يُختبر';
    L.push(`| ${r.id} | ${r.role} | ${r.committee} | ${r.scenarios} (${sp}) | ${r.covered.length}/10 | ${Math.min(...Object.values(hr[r.role].depth))} | ${r.missing.join('، ') || '—'} | ${st} |`);
  }
  return L.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const c = coverage({ hidden: process.argv.includes('--hidden') });
  if (process.argv.includes('--json')) { console.log(JSON.stringify(c, null, 1)); process.exit(0); }
  if (process.argv.includes('--markdown')) { console.log(markdown(c)); process.exit(0); }
  console.log(`الخلايا المغطاة: ${c.cells}/${c.totalCells} (${(100 * c.cells / c.totalCells).toFixed(1)}%) — الناقصة ${c.missingCells}`);
  for (const [d, n] of Object.entries(c.perDim)) console.log(`${d} ${DIMS[d]}: ${n}/50`);
}
