#!/usr/bin/env node
/**
 * مصفوفة التفويض المؤسسية (توجيه 2026-12-04 «Independent Qualification» — البند 2).
 *   node scripts/g3-lab/delegation-matrix.mjs            ⇐ تحقق (رمز 1 عند أي خلل)
 *   node scripts/g3-lab/delegation-matrix.mjs --markdown ⇐ الجدول المولّد (يطابقه الاختبار مع الوثيقة)
 * المصفوفة مقترحة وغير معتمدة؛ اعتمادها قرار المالك (O05).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const load = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/council/delegation/DELEGATION_MATRIX.json'), 'utf8'));

export function validate(m) {
  const e = [];
  const ids = new Set(m.members.map((x) => x.id));
  if (ids.size !== 50) e.push('عدد الأعضاء ليس 50: ' + ids.size);
  const known = (x) => ids.has(x) || x === 'owner' || x === 'external-reviewer';
  const OWN = Object.keys(m.owner_reserved_categories);
  for (const c of ['sovereign', 'financial', 'strategic', 'permission_change', 'production_deploy', 'gate_transition']) if (!OWN.includes(c)) e.push('فئة محجوزة مفقودة: ' + c);
  for (const d of m.decisions) {
    const all = [...d.responsible, d.accountable, ...d.independent_review, ...d.consulted, ...d.informed];
    for (const x of all) if (!known(x)) e.push(`${d.id}: عضو غير معروف ${x}`);
    if (OWN.includes(d.category) !== d.owner_reserved) e.push(`${d.id}: علم الحجز لا يطابق الفئة`);
    if (d.owner_reserved && d.accountable !== 'owner') e.push(`${d.id}: قرار محجوز للمالك يعتمده غيره`);
    if (!d.owner_reserved && d.accountable === 'owner') e.push(`${d.id}: قرار تشغيلي جُعل المالك معتمده (المالك ليس الافتراضي)`);
    if (d.responsible.includes(d.accountable)) e.push(`${d.id}: المنفذ يعتمد عمله`);
    if (!d.independent_review.length) e.push(`${d.id}: بلا مراجعة مستقلة`);
    for (const v of d.independent_review) if (d.responsible.includes(v)) e.push(`${d.id}: المراجع هو المنفذ`);
    if (d.independent_review.includes(d.accountable)) e.push(`${d.id}: المعتمد يراجع نفسه`);
  }
  // GH-03/04 (تفويض المالك 2026-12-05، المادة 9): كل قرار — مفوَّضًا أو محجوزًا — له مراجع مستقل من لجنة غير لجان منفذيه.
  const com = Object.fromEntries(m.members.map((x) => [x.id, x.committee]));
  for (const d of m.decisions) if (!d.independent_review.some((v) => v === 'external-reviewer' || !d.responsible.some((r) => com[r] === com[v]))) e.push(`${d.id}: لا مراجع مستقل من خارج لجنة المنفذ`);
  const own = m.decisions.filter((d) => d.accountable === 'owner').length;
  if (own / m.decisions.length >= 0.5) e.push(`المالك معتمد ${own} من ${m.decisions.length} قرارًا (يجب أقل من النصف)`);
  for (const x of m.members) {
    for (const k of ['authority_limits', 'objection_right', 'stop_right', 'escalate_to_owner', 'conflict_of_interest', 'separation']) if (x[k] === undefined || x[k] === '' || (Array.isArray(x[k]) && k !== 'separation' && !x[k].length)) e.push(`${x.id}: حقل ناقص ${k}`);
    if (![...x.responsible, ...x.accountable, ...x.independent_review, ...x.consulted, ...x.informed].length) e.push(`${x.id}: لا دور له في أي قرار`);
    for (const k of ['responsible', 'accountable', 'independent_review', 'consulted', 'informed']) {
      const exp = m.decisions.filter((d) => (k === 'accountable' ? d.accountable === x.id : d[k].includes(x.id))).map((d) => d.id);
      if (JSON.stringify(exp) !== JSON.stringify(x[k])) e.push(`${x.id}.${k} لا يطابق جدول القرارات`);
    }
  }
  if (!/PROPOSED/.test(m.status)) e.push('الحالة يجب أن تبقى PROPOSED حتى اعتماد المالك');
  return e;
}

export function markdown(m) {
  const L = [];
  const pct = (a, b) => (100 * a / b).toFixed(0) + '%';
  const own = m.decisions.filter((d) => d.accountable === 'owner').length;
  L.push(`**القرارات: ${m.decisions.length} — يعتمدها المالك: ${own} (${pct(own, m.decisions.length)}) — مفوَّضة مقترحًا للمجالس: ${m.decisions.length - own}**`, '');
  L.push('### جدول القرارات (R منفذ، A معتمد، V مراجع مستقل، C مستشار، I يُبلَّغ)', '', '| # | القرار | الفئة | R | A | V | C | I |', '|---|---|---|---|---|---|---|---|');
  for (const d of m.decisions) L.push(`| ${d.id} | ${d.decision} | ${d.owner_reserved ? '**' + m.owner_reserved_categories[d.category] + ' — للمالك**' : d.category === 'specialist' ? 'تخصصي' : 'تشغيلي'} | ${d.responsible.join('، ')} | ${d.accountable === 'owner' ? '**المالك**' : d.accountable === 'external-reviewer' ? 'مراجع خارجي' : d.accountable} | ${d.independent_review.join('، ')} | ${d.consulted.join('، ')} | ${d.informed.join('، ')} |`);
  L.push('', '### الأعضاء الخمسون', '', '| # | الدور | الفئة | R | A | V | حق الإيقاف | تضارب المصالح |', '|---|---|---|---|---|---|---|---|');
  for (const x of m.members) L.push(`| ${x.id} | ${x.role} | ${x.tier} | ${x.responsible.join('، ') || '—'} | ${x.accountable.join('، ') || '—'} | ${x.independent_review.join('، ') || '—'} | ${x.stop_right.startsWith('لا يملك') ? '—' : x.stop_right} | ${x.conflict_of_interest.slice(1).join('؛ ') || 'القاعدة العامة'} |`);
  return L.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const m = load();
  if (process.argv.includes('--markdown')) { console.log(markdown(m)); process.exit(0); }
  const e = validate(m);
  console.log(e.length ? e.map((x) => '✗ ' + x).join('\n') : `سليمة: ${m.members.length} عضوًا، ${m.decisions.length} قرارًا`);
  process.exit(e.length ? 1 : 0);
}
