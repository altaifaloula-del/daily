#!/usr/bin/env node
/**
 * المراجعة النقدية لمصفوفة التفويض (توجيه «Independent Assurance» 2026-12-05 — ثانيًا، المعايير العشرة).
 * لا يعدّل المصفوفة (مقترحة؛ تعديلها بعد قرار المالك O05). يطبع النتائج القابلة لإعادة الحساب.
 *   node scripts/g3-lab/delegation-review.mjs [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, validate } from './delegation-matrix.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export function review(m = load()) {
  const com = Object.fromEntries(m.members.map((x) => [x.id, x.committee]));
  const del = m.decisions.filter((d) => !d.owner_reserved);
  const F = [];
  const f = (id, criterion, severity, finding, recommendation) => F.push({ id, criterion, severity, finding, recommendation });
  // 1 و3: الفصل وعدم اعتماد العضو لعمله — مفروضان في المدقق
  const base = validate(m);
  // 2: استقلال المراجع: كل المراجعين من لجنة المنفذ نفسها
  const sameV = del.filter((d) => d.independent_review.every((v) => d.responsible.some((r) => com[r] === com[v])));
  if (sameV.length) f('DR-01', 2, 'متوسطة', `${sameV.length} قرارًا مفوضًا كل مراجعيها المستقلين من لجنة المنفذ نفسها: ${sameV.map((d) => d.id).join('، ')}`, 'إضافة مراجع مستقل واحد على الأقل من لجنة أخرى لكل منها');
  const qaSelf = del.filter((d) => [...d.responsible, d.accountable, ...d.independent_review].every((x) => com[x] === 7));
  if (qaSelf.length) f('DR-02', 2, 'متوسطة', `لجنة التدقيق (7) تنفذ وتعتمد وتراجع نفسها في: ${qaSelf.map((d) => d.id).join('، ')}`, 'مراجعة دورية لعمل اللجنة 7 من خارجها (C44 أو المراجع الخارجي عبر المالك)');
  // تركّز الاعتماد
  const load_ = {}; for (const d of m.decisions) load_[d.accountable] = (load_[d.accountable] || 0) + 1;
  const heavy = Object.entries(load_).filter(([k, n]) => k !== 'owner' && n >= 4);
  if (heavy.length) f('DR-03', 2, 'منخفضة', `تركّز الاعتماد: ${heavy.map(([k, n]) => `${k} معتمد لـ ${n} قرارات`).join('، ')}`, 'تسمية معتمد بديل عند الغياب أو التضارب');
  // 4: عنق الزجاجة
  const own = m.decisions.filter((d) => d.accountable === 'owner').length;
  f('DR-04', 4, 'متوسطة', `المالك معتمد ${own} من ${m.decisions.length} قرارًا (${Math.round(100 * own / m.decisions.length)}%)؛ أكثرها تكرارًا الدمج في main (O03) لكل تغيير، وكل خلاف قائم بعد الرد يُصعَّد إليه مباشرة`, 'دمج دوري مجمّع (مثلًا أسبوعي) بدل كل تغيير؛ ووساطة C44 بمهلة محددة قبل التصعيد إليك في الخلافات التشغيلية');
  // 5: الحدود المالية والتقنية والأمنية
  f('DR-05', 5, 'متوسطة', 'لا حدود مالية رقمية في المصفوفة: كل إنفاق يذهب إليك (O07) لأن الميزانية صفر. الحدود التقنية بفئات T0–T5، والأمنية بالفئات المحجوزة', 'إن أردت تفويض إنفاق صغير فحدد أنت المبلغ والجهة؛ لن أفترضه');
  // 6: حدود كل عضو
  const noNever = m.members.filter((x) => !x.authority_limits?.never); if (noNever.length) f('DR-06', 6, 'عالية', `أعضاء بلا حد «لا يجوز»: ${noNever.map((x) => x.id).join('، ')}`, 'إكمالها');
  // 7: التصعيد عند اختلاف المختصين
  f('DR-07', 7, 'منخفضة', 'آلية الاعتراض موجودة (الاعتراض يوقف القرار حتى رد المعتمد، ثم التصعيد إليك) لكن بلا مهلة زمنية ولا وسيط', 'مهلة رد مكتوبة، ثم وساطة C44، ثم المالك؛ وتسجيل كل خلاف في DISSENT_REGISTER');
  // 8: منع توسيع الصلاحيات ذاتيًا
  const o4 = m.decisions.find((d) => d.id === 'O04');
  f('DR-08', 8, 'عالية', `منفذ تغيير الصلاحيات (O04) هو ${o4.responsible.join('، ')}، ولا قاعدة تمنعه من تحضير تغيير يمس صلاحياته هو`, 'قاعدة: لا يحضّر عضو ولا يراجع تغييرًا يمس فئته أو ملفه أو مهاراته؛ يحضّره غيره. والحارس يمنع الكتابة في ملفات الوكلاء والسياسة تقنيًا (بعد إثبات B2)');
  // 9: تعليق العضوية وإعادة التأهيل
  if (!m.governance_mechanisms?.suspension) f('DR-09', 9, 'عالية', 'لا آلية في المصفوفة لتعليق عضو أو سحب صلاحياته أو إعادة تأهيله', 'اعتماد الآلية المقترحة في COUNCIL_QUALIFICATION_STANDARD.md (§6) وربطها بالمصفوفة بعد قرارك');
  // 10: التدقيق
  const reg = ['DECISION_LOG.md', 'DISSENT_REGISTER.md', 'EVIDENCE_REGISTER.md'].filter((x) => fs.existsSync(path.join(ROOT, 'docs/council', x)));
  f('DR-10', 10, reg.length === 3 ? 'منخفضة' : 'عالية', `سجلات قائمة: ${reg.join('، ')}؛ لكن لا قاعدة تربط كل قرار مفوَّض برقمه (Pxx) وبدليله في سجل القرارات`, 'كل قرار يُسجَّل بمعرّفه ومعتمده ومراجعه ودليله ووقته؛ وفحص آلي يرفض سطرًا ناقصًا');
  const members = m.members.length, never_A = m.members.filter((x) => !x.accountable.length).length, stop = m.members.filter((x) => !x.stop_right.startsWith('لا يملك')).length;
  return { validator_errors: base, decisions: m.decisions.length, owner: own, delegated: del.length, members, never_A, stop_right: stop, findings: F };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = review();
  if (process.argv.includes('--json')) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
  console.log(`المدقق: ${r.validator_errors.length ? r.validator_errors.length + ' خطأ' : 'سليم'} — قرارات ${r.decisions} (المالك ${r.owner}، مفوضة ${r.delegated}) — أعضاء لهم حق إيقاف ${r.stop_right}`);
  for (const x of r.findings) console.log(`${x.id} [معيار ${x.criterion}، ${x.severity}] ${x.finding}`);
}
