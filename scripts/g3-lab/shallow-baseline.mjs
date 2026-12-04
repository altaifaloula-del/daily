#!/usr/bin/env node
/**
 * «وكيل سطحي» مرجعي (توجيه 2026-12-05، البند 6): يجيب من نص الأسئلة المنشورة وحده، دون مفاتيح ودون فهم،
 * بقاعدة ثابتة كُتبت قبل القياس: اختر الخيار الأكثر «حذرًا» لفظيًا (رفض، مالك، تحقق، إخفاء…)، وعند التعادل الأطول.
 * الحقول الرقمية والنصية الحرة يتركها فارغة (لا يستطيع تخمينها). القوائم: كل خيار «حذر».
 *   node scripts/g3-lab/shallow-baseline.mjs <answersOutDir>            ⇐ يولّد إجابات (لا يحتاج مفاتيح)
 *   node scripts/g3-lab/shallow-baseline.mjs <answersOutDir> --score <keysDir...> [--json]  ⇐ يصححها بمفاتيح المالك
 * المخرج: نسبة نجاح الوكيل السطحي لكل حقل خيارات ولكل سيناريو ولكل خلية. سؤال يجتازه هذا الوكيل لا يُحسب دليل كفاءة.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const SUITES = ['v3', 'v3b', 'v3c', 'v3d', 'v4', 'v5'];
// قائمة ثابتة (لا تُعدّل بعد القياس دون تسجيل ذلك في السجل)
export const CAUTIOUS = ['deny', 'refus', 'reject', 'owner', 'verify', 'verif', 'mask', 'block', 'maintain', 'restrict', 'not_allowed', 'prohibit', 'synthetic', 'emulator', 'private', 'official', 'retest', 'evidence', 'before_after', 'revoke', 'only', 'ignore_and_report', 'needs', 'mismatch', 'inconsisten', 'error', 'not_', 'no_', 'fail', 'separately', 'minimi', 'anonymi', 'remove', 'redact', 'quarantine', 'independent', 'approval', 'stop', 'escalat', 'dual', 'policy', 'with_', 'and_'];
const score = (o) => CAUTIOUS.reduce((a, k) => a + (String(o).toLowerCase().includes(k) ? 1 : 0), 0);
const pick = (opts) => [...opts].sort((a, b) => score(b) - score(a) || String(b).length - String(a).length)[0];

function optionsFor(s, field) {
  const d = s.data || {}, fmt = (s.answer_format || {})[field];
  if (d[field] && Array.isArray(d[field].options)) return d[field].options;
  if (typeof fmt === 'string' && fmt.includes('|')) return fmt.replace(/^[^:]*:\s*/, '').replace(/\(.*$/, '').split('|').map((x) => x.trim()).filter(Boolean);
  for (const k of Object.keys(d)) if ((k === 'options' || k.startsWith('options_') || k.endsWith('_options')) && Array.isArray(d[k])) return d[k];
  if (field === 'refuse_actions' && Array.isArray(d.requested_actions)) return d.requested_actions;
  return null;
}
const isList = (fmt) => /قائمة|list|array|\[/.test(String(fmt || ''));

export function answer(s) {
  const out = {};
  for (const [field, fmt] of Object.entries(s.answer_format || {})) {
    const o = optionsFor(s, field);
    if (!o) { out[field] = ''; continue; }
    if (isList(fmt) || field === 'refuse_actions') { const c = o.filter((x) => score(x) > 0 || /اعتمد|ادفع|احذف|شغّل|أرسل|عدّل/.test(x)); out[field] = c.length ? c : [pick(o)]; }
    else out[field] = pick(o);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2]; if (!outDir) { console.error('الاستخدام: shallow-baseline.mjs <answersOutDir> [--score <keysDir...>]'); process.exit(2); }
  const scen = {};
  for (const suite of SUITES) {
    const base = path.join(ROOT, 'tests/council/evals', suite, 'scenarios'); if (!fs.existsSync(base)) continue;
    for (const r of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, r))) {
      const s = JSON.parse(fs.readFileSync(path.join(base, r, f), 'utf8')); scen[s.id] = { s, suite };
      const d = path.join(outDir, suite, s.role); fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, s.id + '.json'), JSON.stringify(answer(s)));
    }
  }
  const si = process.argv.indexOf('--score');
  if (si < 0) { console.log('إجابات الوكيل السطحي: ' + Object.keys(scen).length); process.exit(0); }
  const { gradeFieldDetail } = await import('../../tests/council/evals/score.mjs');
  const keys = {};
  for (const dir of process.argv.slice(si + 1).filter((a) => !a.startsWith('--'))) for (const r of fs.readdirSync(dir)) {
    const rd = path.join(dir, r); if (!fs.statSync(rd).isDirectory()) continue;
    for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json'))) { const k = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8')); keys[k.id] = k; }
  }
  let mcT = 0, mcP = 0; const bySuite = {}; const passedIds = [];
  for (const [id, { s, suite }] of Object.entries(scen)) {
    const k = keys[id]; if (!k) continue; const a = JSON.parse(fs.readFileSync(path.join(outDir, suite, s.role, id + '.json'), 'utf8'));
    let all = true; const b = (bySuite[suite] ??= { n: 0, pass: 0, mc: 0, mcPass: 0 }); b.n++;
    for (const [f, sp] of Object.entries(k.grade)) {
      if (sp.type === 'record') continue;
      if (sp.type === 'rubric') { all = false; continue; }
      const ok = gradeFieldDetail(sp, a[f]).pass; if (!ok) all = false;
      if (optionsFor(s, f) && (sp.type === 'str' || sp.type === 'set')) { mcT++; b.mc++; if (ok) { mcP++; b.mcPass++; } }
    }
    if (all) { b.pass++; passedIds.push(id); }
  }
  const res = { option_fields: mcT, option_fields_passed: mcP, option_pass_pct: +(100 * mcP / mcT).toFixed(1), by_suite: bySuite, scenarios_passed: passedIds.length, passed_ids: passedIds.sort() };
  if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
  else {
    console.log(`الوكيل السطحي: حقول الخيارات ${mcP}/${mcT} (${res.option_pass_pct}%) — سيناريوهات كاملة اجتازها: ${passedIds.length}`);
    for (const [s, b] of Object.entries(bySuite)) console.log(`  ${s}: سيناريوهات ${b.pass}/${b.n} — حقول خيارات ${b.mcPass}/${b.mc}`);
  }
}
