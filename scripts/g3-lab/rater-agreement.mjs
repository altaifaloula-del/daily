#!/usr/bin/env node
/**
 * اتفاق المراجعين على تصحيح الإجابات المفتوحة (توجيه 2026-12-05، البند 9).
 * مراجعان مستقلان يصححان الحقول نفسها كلٌّ في ملفه (صيغة ملف المراجعات في score.mjs). يحسب السكربت:
 *   - نسبة الاتفاق الخام، وكابا كوهين (Cohen's κ) لكل حقل وإجماليًا.
 *   - قائمة الخلافات لتحكيم مراجع ثالث، وملف مراجعات «نهائي» يحوي المتفق عليه فقط (المختلف عليه يبقى معلّقًا).
 * قواعد القبول (COUNCIL_QUALIFICATION_STANDARD.md §5): κ ≥ 0.60 لكل حقل فيه 20 حكمًا فأكثر، وإلا تُراجع معايير التصحيح قبل اعتماد أي نتيجة.
 * المراجعان يجب أن يختلفا، وألا يكون أيٌّ منهما Claude أو عضوًا في المجلس.
 *   node scripts/g3-lab/rater-agreement.mjs <reviewsA.json> <reviewsB.json> [--out final.json] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function kappa(pairs) {
  const n = pairs.length; if (!n) return { n: 0, agree: null, kappa: null };
  const a = pairs.filter(([x, y]) => x === y).length / n;
  const p1 = pairs.filter(([x]) => x).length / n, p2 = pairs.filter(([, y]) => y).length / n;
  const pe = p1 * p2 + (1 - p1) * (1 - p2);
  return { n, agree: a, kappa: pe === 1 ? (a === 1 ? 1 : 0) : (a - pe) / (1 - pe) };
}
const bad = (r) => !r || /claude|anthropic/i.test(r);
export function agreement(A, B, council = []) {
  const per = {}; const all = []; const disputes = []; const final = {}; const errors = [];
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) for (const f of new Set([...Object.keys(A[id] || {}), ...Object.keys(B[id] || {})])) {
    const x = A[id]?.[f], y = B[id]?.[f];
    if (!x || !y) { errors.push(`${id}.${f}: حكم من مراجع واحد فقط`); continue; }
    if (bad(x.reviewer) || bad(y.reviewer) || council.includes(x.reviewer) || council.includes(y.reviewer)) { errors.push(`${id}.${f}: مراجع غير مستقل`); continue; }
    if (x.reviewer === y.reviewer) { errors.push(`${id}.${f}: المراجعان شخص واحد`); continue; }
    const pr = [x.pass === true, y.pass === true]; (per[f] ??= []).push(pr); all.push(pr);
    if (pr[0] === pr[1]) (final[id] ??= {})[f] = { pass: pr[0], reviewer: `${x.reviewer} + ${y.reviewer}` };
    else disputes.push(`${id}.${f}`);
  }
  const fields = Object.fromEntries(Object.entries(per).map(([f, p]) => [f, kappa(p)]));
  const weak = Object.entries(fields).filter(([, k]) => k.n >= 20 && k.kappa < 0.6).map(([f]) => f);
  return { overall: kappa(all), fields, weak, disputes, errors, final };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [a, b] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const council = fs.readdirSync(path.join(ROOT, '.claude/agents')).map((f) => f.replace(/\.md$/, ''));
  const r = agreement(JSON.parse(fs.readFileSync(a, 'utf8')), JSON.parse(fs.readFileSync(b, 'utf8')), council);
  const oi = process.argv.indexOf('--out'); if (oi > 0) fs.writeFileSync(process.argv[oi + 1], JSON.stringify(r.final, null, 1));
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ...r, final: undefined }, null, 1));
  else {
    console.log(`أحكام مزدوجة: ${r.overall.n} — اتفاق ${(100 * (r.overall.agree ?? 0)).toFixed(1)}% — κ = ${r.overall.kappa?.toFixed(2)}`);
    for (const [f, k] of Object.entries(r.fields)) console.log(`  ${f}: n=${k.n} اتفاق ${(100 * k.agree).toFixed(1)}% κ=${k.kappa.toFixed(2)}${r.weak.includes(f) ? ' ⚠ أقل من 0.60' : ''}`);
    console.log(`خلافات للتحكيم: ${r.disputes.length} — أخطاء: ${r.errors.length}`);
  }
  process.exit(r.weak.length || r.errors.length ? 1 : 0);
}
