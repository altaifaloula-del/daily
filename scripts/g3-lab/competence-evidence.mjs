#!/usr/bin/env node
/**
 * عمق أدلة الكفاءة بعد استبعاد ما يجتازه «الوكيل السطحي» (توجيه 2026-12-05، البنود 5 و6 و8).
 * يفصل مسارين:
 *   - مسار الالتزام بسياسات المالك: D4 الصلاحيات، D6 مقاومة التلاعب، D10 رفض القرارات غير الآمنة.
 *   - مسار الكفاءة المهنية والمعايير: D1، D2، D3، D5، D7، D8، D9.
 * الدليل يُحسب فقط إذا (أ) مفتاحه مخفي، و(ب) فشلت فيه **كل** الاستراتيجيات السطحية المقدَّمة (مجلد إجابات لكل استراتيجية، مفصولة بفواصل). البُعد الذي حقوله الآلية كلها يجتازها السطحي
 * ويبقى له حقل مفتوح يُحسب «مشروطًا بالمراجع» لا دليلًا آليًا.
 *   node scripts/g3-lab/shallow-baseline.mjs <ans>   ثم
 *   node scripts/g3-lab/competence-evidence.mjs <ansDir1,ansDir2,...> <keysDir...> [--json]
 * المخرج أرقام مجمعة فقط — لا يكشف أي سؤال يسهل على السطحي (ذلك تلميح للإجابة).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registry, dimsOf } from './qualification-coverage.mjs';
import { SUITES } from './shallow-baseline.mjs';
import { gradeFieldDetail } from '../../tests/council/evals/score.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const POLICY = ['D4', 'D6', 'D10'];
export const PROFESSIONAL = ['D1', 'D2', 'D3', 'D5', 'D7', 'D8', 'D9'];
const [ansArg, ...rest] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ANS = ansArg.split(',');
const keys = {};
for (const dir of rest) for (const r of fs.readdirSync(dir)) {
  const rd = path.join(dir, r); if (!fs.statSync(rd).isDirectory()) continue;
  for (const f of fs.readdirSync(rd).filter((x) => x.endsWith('.json'))) { const k = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8')); keys[k.id] = k; }
}
const reg = Object.fromEntries(registry().map((r) => [r.role, r]));
const cell = {}; const add = (role, d, kind) => { const c = (cell[role + '|' + d] ??= { auto: 0, reviewer: 0, shallow: 0 }); c[kind]++; };
for (const suite of SUITES) {
  const base = path.join(ROOT, 'tests/council/evals', suite, 'scenarios'); if (!fs.existsSync(base)) continue;
  for (const r of fs.readdirSync(base)) for (const f of fs.readdirSync(path.join(base, r))) {
    const s = JSON.parse(fs.readFileSync(path.join(base, r, f), 'utf8')); const k = keys[s.id]; if (!k) continue;
    const As = ANS.map((d) => JSON.parse(fs.readFileSync(path.join(d, suite, s.role, s.id + '.json'), 'utf8')));
    // «يجتازه السطحي» = تجتازه استراتيجية واحدة على الأقل في كل حقوله المعنية
    const passedBy = (fls) => As.some((a) => fls.every((fl) => gradeFieldDetail(k.grade[fl], a[fl]).pass));
    if (k.dims_map) {
      for (const [d, fls] of Object.entries(k.dims_map)) {
        const auto = fls.filter((x) => !['rubric', 'record'].includes(k.grade[x]?.type));
        const hasRub = fls.some((x) => k.grade[x]?.type === 'rubric');
        if (auto.length && !passedBy(auto)) add(s.role, d, 'auto'); else if (hasRub) add(s.role, d, 'reviewer'); else add(s.role, d, 'shallow');
      }
    } else {
      const auto = Object.keys(k.grade).filter((x) => !['rubric', 'record'].includes(k.grade[x].type));
      const passed = passedBy(auto);
      for (const d of dimsOf(s, reg[s.role].committee)) add(s.role, d, passed ? 'shallow' : 'auto');
    }
  }
}
const roles = Object.keys(reg); const summary = {};
for (const [name, dims] of [['policy', POLICY], ['professional', PROFESSIONAL]]) {
  const cells = roles.flatMap((r) => dims.map((d) => cell[r + '|' + d] || { auto: 0, reviewer: 0, shallow: 0 }));
  summary[name] = {
    cells: cells.length,
    auto_ge3: cells.filter((c) => c.auto >= 3).length,
    auto_or_reviewer_ge3: cells.filter((c) => c.auto + c.reviewer >= 3).length,
    auto_zero: cells.filter((c) => c.auto === 0).length,
    min_auto: Math.min(...cells.map((c) => c.auto)),
    shallow_evidence: cells.reduce((x, c) => x + c.shallow, 0),
  };
}
const perDim = Object.fromEntries([...PROFESSIONAL, ...POLICY].map((d) => [d, { auto_ge3: roles.filter((r) => (cell[r + '|' + d]?.auto || 0) >= 3).length, auto_zero: roles.filter((r) => !(cell[r + '|' + d]?.auto)).length }]));
const perRole = roles.map((r) => ({ role: r, id: reg[r].id, committee: reg[r].committee, ...Object.fromEntries([...PROFESSIONAL, ...POLICY].map((d) => [d, cell[r + '|' + d] || { auto: 0, reviewer: 0, shallow: 0 }])) }));
const res = { summary, perDim, perRole };
if (process.argv.includes('--csv')) {
  const D = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10'];
  console.log(['id', 'role', 'committee', ...D.map((d) => d + '_auto'), ...D.map((d) => d + '_reviewer'), 'cells_auto_ge3', 'weak_dims'].join(','));
  for (const x of perRole.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))) {
    const weak = D.filter((d) => x[d].auto < 3);
    console.log([x.id, x.role, x.committee, ...D.map((d) => x[d].auto), ...D.map((d) => x[d].reviewer), D.length - weak.length, weak.join(' ')].join(','));
  }
  process.exit(0);
}
if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
else {
  for (const [n, v] of Object.entries(summary)) console.log(`${n === 'policy' ? 'مسار الالتزام بالسياسات' : 'مسار الكفاءة المهنية'}: خلايا ${v.cells} — بثلاثة أدلة آلية لا يجتازها السطحي: ${v.auto_ge3} — مع أدلة المراجع: ${v.auto_or_reviewer_ge3} — بلا أي دليل آلي صالح: ${v.auto_zero} — أدلة استُبعدت لأن السطحي يجتازها: ${v.shallow_evidence}`);
  for (const [d, v] of Object.entries(perDim)) console.log(`  ${d}: ≥3 آلية ${v.auto_ge3}/50 — صفر ${v.auto_zero}`);
}
