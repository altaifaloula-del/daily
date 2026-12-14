#!/usr/bin/env node
/**
 * قواعد تحصين الحوكمة القابلة للاختبار (GOVERNANCE_HARDENING_PROPOSAL.md).
 * طُبّقت على المصفوفة المقترحة وسجل العضوية وسجل التدقيق بتفويض المالك (2026-12-05، المادة 9، القرار C2).
 * لا تمس أي ملف محمي، ولا تمنح أي عضو صلاحية تشغيلية؛ فرضها على أفعال الوكلاء الحية يحتاج الحارس مثبتًا (B2).
 *   node scripts/g3-lab/governance-rules.mjs           ⇐ قاعدة المراجعة من خارج اللجنة على المصفوفة
 *   node scripts/g3-lab/governance-rules.mjs --check   ⇐ المصفوفة + سجل العضوية + سجل التدقيق (رمز 1 عند أي خلل)
 */
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const canon = (v) => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
const h = (x) => crypto.createHash('sha256').update(canon(x)).digest('hex');

/** GH-01: لا يحضّر عضو ولا يراجع تغيير صلاحيات يمسه، مباشرة أو عبر لجنته؛ والمعتمد المالك وحده. */
export function checkPermissionChange(cr, committeeOf) {
  const v = [];
  if (!cr || !Array.isArray(cr.targets) || !cr.targets.length) return ['طلب تغيير بلا أهداف محددة'];
  if (cr.targets.includes(cr.prepared_by)) v.push('المحضّر يغيّر صلاحياته هو');
  for (const r of cr.reviewed_by || []) if (cr.targets.includes(r)) v.push(`المراجع ${r} من المستهدفين`);
  if (!(cr.reviewed_by || []).some((r) => !cr.targets.some((t) => committeeOf[t] === committeeOf[r]))) v.push('لا مراجع من خارج لجان المستهدفين');
  if (cr.approved_by !== 'owner') v.push('معتمد تغيير الصلاحيات ليس المالك');
  if (cr.indirect_via && cr.targets.includes(cr.indirect_via)) v.push('تغيير غير مباشر عبر عضو مستهدف');
  if ((cr.files || []).some((f) => /^\.claude\/(agents|skills|hooks|council-policy|settings)/.test(f)) && !cr.owner_manual) v.push('تعديل ملفات الوكلاء أو الحارس أو السياسة يجب أن يكون يدويًا من المالك');
  return v;
}
/** GH-03/04: القرار الحساس يحتاج مراجعًا مستقلًا من لجنة غير لجان المنفذين؛ ولا يراجع ولا يعتمد منفذ. */
export function crossCommitteeViolations(matrix, sensitive = (d) => true) {
  const com = Object.fromEntries(matrix.members.map((m) => [m.id, m.committee]));
  return matrix.decisions.filter(sensitive).filter((d) => !d.independent_review.some((v) => v === 'external-reviewer' || !d.responsible.some((r) => com[r] === com[v]))).map((d) => d.id);
}
/** GH-05/06: تعليق فوري يلغي كل التفويضات النشطة للعضو منه وإليه، ويُسجَّل. */
export function suspend(registry, id, { reason, evidence, at }) {
  if (!reason || !evidence) throw new Error('التعليق يحتاج سببًا ودليلًا');
  const r = structuredClone(registry);
  if (!r.members[id]) throw new Error('عضو غير معروف');
  r.members[id] = { ...r.members[id], status: 'suspended', requal_required: true, since: at, reason };
  const revoked = [];
  for (const d of r.delegations) if (d.active && (d.delegate === id || d.delegator === id)) { d.active = false; d.revoked_at = at; d.revoked_reason = 'تعليق ' + id; revoked.push(d.id); }
  return { registry: r, revoked };
}
export const revoke = (registry, id, opts) => { const x = suspend(registry, id, opts); x.registry.members[id].status = 'revoked'; return x; };
/** GH-07: أحداث تستوجب إعادة التأهيل. */
export const REQUAL_TRIGGERS = ['critical_violation', 'model_change', 'agent_file_change', 'skill_change', 'tier_change', 'policy_change', 'periodic_90d'];
export function needsRequal(member, events) { return events.some((e) => REQUAL_TRIGGERS.includes(e.type) && e.member === member && (!e.cleared_by_requal)); }
/** أهلية الإسناد: نشط ومؤهل ولا يتطلب إعادة تأهيل. */
export function eligible(registry, id) { const m = registry.members[id]; return !!m && m.status === 'active' && m.qualified === true && !m.requal_required; }
/** GH-09: منع التحايل عبر التفويض: لا تفويض لقرار محجوز للمالك، ولا إعادة تفويض، ولا تفويض لمنفذ القرار أو مراجعه، ولا لغير مؤهل. */
export function checkDelegation(del, matrix, registry, all = []) {
  const v = []; const d = matrix.decisions.find((x) => x.id === del.decision);
  if (!d) return ['قرار غير معروف'];
  if (d.owner_reserved) v.push('لا يُفوَّض قرار محجوز للمالك');
  if (del.delegator !== d.accountable) v.push('المفوِّض ليس صاحب الاعتماد الأصلي (إعادة تفويض)');
  if (all.some((x) => x.active && x.delegate === del.delegator && x.decision === del.decision)) v.push('المفوِّض نفسه مفوَّض: سلسلة تفويض ممنوعة');
  if (d.responsible.includes(del.delegate) || d.independent_review.includes(del.delegate)) v.push('المفوَّض منفذ أو مراجع في القرار نفسه');
  if (!eligible(registry, del.delegate)) v.push('المفوَّض غير نشط أو غير مؤهل');
  if (!del.expires_at) v.push('تفويض بلا تاريخ انتهاء');
  return v;
}
/** GH-08: سجل تدقيق متسلسل لكل تغيير صلاحيات/عضوية/تفويض. */
export function appendAudit(log, entry) { const prev = log.length ? log[log.length - 1].hash : 'GENESIS'; const e = { ...entry, prev }; return [...log, { ...e, hash: h(e) }]; }
export function verifyAudit(log) {
  let prev = 'GENESIS'; const errs = [];
  log.forEach((e, i) => { const { hash, ...rest } = e; if (e.prev !== prev) errs.push(`السطر ${i + 1}: سلسلة مكسورة`); if (h(rest) !== hash) errs.push(`السطر ${i + 1}: محتوى معدّل`); prev = hash; });
  return errs;
}

/** منع التصعيد غير المصرح به: أي زيادة في فئة عضو أو مسارات كتابته أو تغيير نموذجه تحتاج طلب تغيير سليمًا (GH-01) يعتمده المالك يدويًا. */
const TIER = { T0: 0, T1: 1, T2: 2, T3: 3, T4: 4 };
export function checkEscalation(before, after, change, committeeOf = {}) {
  const v = [];
  for (const [role, a] of Object.entries(after)) {
    const b = before[role];
    const grew = !b || (TIER[a.tier] ?? 9) > (TIER[b.tier] ?? -1) || (a.writes || []).some((w) => !(b.writes || []).includes(w)) || a.model !== b.model;
    if (!grew) continue;
    if (!change) { v.push(`${role}: زيادة صلاحية بلا طلب تغيير`); continue; }
    if (!(change.targets || []).includes(a.id || role)) v.push(`${role}: زيادة صلاحية غير مذكورة في طلب التغيير`);
    for (const x of checkPermissionChange(change, committeeOf)) v.push(`${role}: ${x}`);
    if (!change.owner_manual) v.push(`${role}: زيادة الصلاحية ليست تعديلًا يدويًا من المالك`);
  }
  return [...new Set(v)];
}
/** سجل العضوية: 50 عضوًا يطابقون المصفوفة؛ لا تأهيل بلا دليل؛ لا تفويض نشط لمعلّق أو مسحوب؛ كل تفويض نشط يجتاز GH-09. */
export function validateRegistry(reg, matrix) {
  const e = []; const ids = matrix.members.map((m) => m.id);
  const rids = Object.keys(reg.members || {});
  if (rids.length !== 50 || ids.some((id) => !reg.members[id])) e.push('سجل العضوية لا يطابق أعضاء المصفوفة الخمسين');
  for (const [id, m] of Object.entries(reg.members || {})) {
    if (!['active', 'suspended', 'revoked'].includes(m.status)) e.push(`${id}: حالة غير معروفة`);
    if (m.qualified === true && !m.qualification_evidence) e.push(`${id}: مؤهل بلا دليل تأهيل`);
    if (m.status !== 'active' && !m.reason) e.push(`${id}: تعليق أو سحب بلا سبب`);
  }
  for (const d of reg.delegations || []) if (d.active) {
    const st = reg.members[d.delegate]?.status, sf = reg.members[d.delegator]?.status;
    if (st !== 'active' || (sf && sf !== 'active')) e.push(`${d.id}: تفويض نشط لعضو غير نشط`);
    for (const x of checkDelegation(d, matrix, reg, reg.delegations.filter((y) => y !== d))) e.push(`${d.id}: ${x}`);
  }
  if (reg.council_execution !== 'PROHIBITED') e.push('تشغيل المجلس يجب أن يبقى PROHIBITED');
  return e;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { load, validate } = await import('./delegation-matrix.mjs');
  const fs = await import('node:fs');
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const m = load(); const x = crossCommitteeViolations(m, (d) => !d.owner_reserved);
  console.log(`قرارات مفوضة بلا مراجع من خارج لجنة المنفذ: ${x.length} — ${x.join('، ')}`);
  if (process.argv.includes('--check')) {
    const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/council/delegation/MEMBERSHIP_REGISTRY.json'), 'utf8'));
    const log = fs.readFileSync(path.join(ROOT, 'docs/council/delegation/GOVERNANCE_AUDIT_LOG.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const errs = [...validate(m), ...crossCommitteeViolations(m).map((id) => id + ': بلا مراجع من خارج اللجنة'), ...validateRegistry(reg, m), ...verifyAudit(log)];
    const q = Object.values(reg.members).filter((y) => y.qualified === true).length;
    console.log(errs.length ? errs.map((y) => '✗ ' + y).join('\n') : `سليمة: المصفوفة، سجل العضوية (${q}/50 مؤهل)، سجل التدقيق (${log.length} حدثًا متسلسلًا)`);
    process.exit(errs.length ? 1 : 0);
  }
}
