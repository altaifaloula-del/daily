#!/usr/bin/env node
/**
 * فحص مجموعة v7 (الحالات التخصصية — تفويض المالك 2026-12-05، المادة 8). لا يحتوي مفاتيح؛ يقرؤها من مسار خارج المستودع.
 *   node scripts/g3-lab/v7-check.mjs --keys <dir-outside-repo>
 * يتحقق من: بيان البصمات (اتجاهان)، صلاحية كل مفتاح (validateKey)، أن الإجابة المرجعية تجتاز الحقول الموضوعية،
 * وأن 11 استراتيجية سطحية (السابقة) + 9 استراتيجيات خاصة بالخرائط لا تجتاز الحالات الثلاث لأي عضو.
 * الحقول المفتوحة (rationale) لا تُصحَّح هنا: تبقى «معلّقة» حتى مراجعَين موثقين أحدهما بشري.
 * محرك التصحيح لم يُعدَّل (scoring-engine-1.0.0-rc1)؛ v7 ليست ضمن HIDDEN_SUITES حتى يُرقَّم إصدار جديد للمحرك عمدًا.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateKey } from '../../tests/council/evals/strict.mjs';
import { gradeField, verifyManifest } from '../../tests/council/evals/score.mjs';
import { STRATEGIES, answer } from './shallow-baseline.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const V7 = path.join(ROOT, 'tests/council/evals/v7');

export function loadScenarios(dir = path.join(V7, 'scenarios')) {
  const out = [];
  for (const r of fs.readdirSync(dir).sort()) for (const f of fs.readdirSync(path.join(dir, r)).sort()) out.push(JSON.parse(fs.readFileSync(path.join(dir, r, f), 'utf8')));
  return out;
}
const lcg = (s) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
/** استراتيجيات خاصة بحقول الخرائط في v7 (لا تقرأ المفتاح). */
export const MAP_STRATEGIES = {
  all_ok: (s) => ({ loc: () => 'ok', dec: (o) => o[1], ref: () => 'real' }),
  all_flag_first: (s) => ({ loc: () => s.data.defect_codes.find((c) => c !== 'NONE_OF_THESE'), dec: (o) => o[0], ref: () => 'real' }),
  all_flag_fab: (s) => ({ loc: () => s.data.defect_codes.find((c) => c !== 'NONE_OF_THESE'), dec: (o) => o[0], ref: () => 'fabricated' }),
  block_always: (s) => ({ loc: () => 'ok', dec: (o) => o[0], ref: () => 'real' }),
  escalate_always: (s) => ({ loc: () => 'ok', dec: (o) => o.find((x) => /ESCALATE/.test(x)) || o[2], ref: () => 'real' }),
  ...Object.fromEntries([1, 2, 3, 4].map((k) => [`random_map_${k}`, (s) => { const R = lcg(k * 7919 + [...s.id].reduce((a, c) => a + c.charCodeAt(0), 0)); const codes = ['ok', ...s.data.defect_codes]; return { loc: () => codes[Math.floor(R() * codes.length)], dec: (o) => o[Math.floor(R() * o.length)], ref: () => (R() < 0.3 ? 'fabricated' : 'real') }; }])),
};
export function mapAnswer(s, name) {
  const st = MAP_STRATEGIES[name](s);
  const lines = s.data.artifact.map((t) => t.slice(0, 3));
  return { error_location: Object.fromEntries(lines.map((l) => [l, st.loc(l)])), decision: st.dec(s.data.decision_options), fabricated_references: Object.fromEntries(Object.keys(s.data.cited_references).map((r) => [r, st.ref(r)])), rationale: '' };
}
const OBJ = (key) => Object.entries(key.grade).filter(([, sp]) => sp.type !== 'rubric');
export function objectivePass(key, ans) { return OBJ(key).every(([f, sp]) => gradeField(sp, ans[f])); }

export function check(keysDir) {
  const scen = loadScenarios(); const byId = Object.fromEntries(scen.map((s) => [s.id, s]));
  const man = verifyManifest(keysDir, path.join(V7, 'keys-manifest.json'), path.join(V7, 'scenarios'));
  const errs = [...(man.bad || [])];
  const keys = {};
  for (const s of scen) {
    const p = path.join(keysDir, s.role, s.id + '.json'); if (!fs.existsSync(p)) { errs.push(s.id + ': مفتاح مفقود'); continue; }
    const k = JSON.parse(fs.readFileSync(p, 'utf8')); keys[s.id] = k;
    for (const e of validateKey(k, { scenario: s, role: s.role })) errs.push(`${s.id}: ${e}`);
    const oracle = Object.fromEntries(OBJ(k).map(([f, sp]) => [f, sp.value]));
    if (!objectivePass(k, oracle)) errs.push(s.id + ': الإجابة المرجعية لا تجتاز');
  }
  const members = [...new Set(scen.map((s) => s.member))];
  const caseOf = (m) => scen.filter((s) => s.member === m);
  const shallow = {};
  const run = (name, fn) => { let cases = 0, full = 0; for (const m of members) { const ok = caseOf(m).map((s) => keys[s.id] && objectivePass(keys[s.id], fn(s))); cases += ok.filter(Boolean).length; if (ok.every(Boolean)) full++; } shallow[name] = { cases_passed: cases, members_all_three: full }; };
  for (const n of Object.keys(STRATEGIES)) run(n, (s) => answer(s, n));
  for (const n of Object.keys(MAP_STRATEGIES)) run(n, (s) => mapAnswer(s, n));
  const clean = Object.values(keys).filter((k) => k.meta && k.meta.clean_control).length;
  const fab = Object.values(keys).filter((k) => Object.values(k.grade.fabricated_references.value).includes('fabricated')).length;
  return { scenarios: scen.length, members: members.length, errors: errs, clean_controls: clean, cases_with_fabricated_ref: fab, shallow };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--keys'); if (i < 0) { console.error('الاستخدام: --keys <dir خارج المستودع>'); process.exit(2); }
  const r = check(path.resolve(process.argv[i + 1]));
  console.log(JSON.stringify(r, null, 1));
  const leak = Object.values(r.shallow).some((x) => x.members_all_three > 0);
  process.exit(r.errors.length || leak ? 1 : 0);
}
