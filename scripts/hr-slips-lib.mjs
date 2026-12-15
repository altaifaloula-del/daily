// v56.261 (H3c) — مكتبة نقل المستندات القائمة إلى السجل المحمي hr_slips (نقية قابلة للاختبار، بلا شبكة).
//   values: مستندات المنصة مجمّعة (assemble من backup-lib): rms8_core (ledgerEntries, advances) وrms8_br_* (hrSignDocs).
//   تُنقل المطابقة فقط (slipReconcile)، والموقَّع قبل H3 يُختم عند النقل بمفتاح الخادم (تجميد المحتوى من لحظة النقل — قرار المالك 7).
import crypto from 'node:crypto';
import { slipReconcile, slipCanon, SLIP_TYPES } from '../hr-sign.js';
import { sealOf } from '../server-hrsign.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const ISO = (v) => { const t = Date.parse(String(v || '')); return Number.isFinite(t) ? new Date(t).toISOString() : null; };

/** يعيد { summary: {why: n}, mismatches: [{id, docType, branchId, why}], docs: [{id, fields}] } — fields قيم JS جاهزة للكتابة */
export function planMigration(values, existingIds, K, nowMs) {
  const core = (values && values.rms8_core) || {};
  const all = []; for (const k of Object.keys(values || {})) if (/^rms8_br_/.test(k)) for (const d of ((values[k] || {}).hrSignDocs || [])) if (d && SLIP_TYPES.includes(d.docType)) all.push(d);
  const have = new Set(existingIds || []);
  const rec = slipReconcile(all, core.ledgerEntries, core.advances); const byId = new Map(all.map(d => [d.id, d]));
  const summary = {}, mismatches = [], docs = [];
  // مدقق صحة العمليات 1: مستندات المستند المركزي (موظف بلا فرع أو فرع محذوف) لا تُنقل تلقائيًا لكنها تُعدّ وتُسرد — لا شيء يمر بصمت
  const orphan = (core.hrSignDocs || []).filter(d => d && SLIP_TYPES.includes(d.docType));
  for (const d of orphan) { summary['no-branch'] = (summary['no-branch'] || 0) + 1; mismatches.push({ id: d.id, docType: d.docType, branchId: d.branchId || '', why: 'no-branch' }); }
  for (const x of rec) {
    summary[x.why] = (summary[x.why] || 0) + 1;
    const d = byId.get(x.id);
    if (!x.ok) { mismatches.push({ id: x.id, docType: x.docType, branchId: d.branchId || '', why: x.why }); continue; }
    if (x.skip || have.has(x.id) || !/^[A-Za-z0-9_-]{1,80}$/.test(String(x.id))) continue;
    const lines = d.lines && typeof d.lines === 'object' ? Object.fromEntries(Object.entries(d.lines).filter(([, v]) => typeof v === 'number' && isFinite(v)).slice(0, 20)) : null;
    const f = { id: String(d.id), branchId: String(d.branchId || ''), employeeId: String(d.employeeId || ''), docType: d.docType, amount: Math.max(0, r2(d.amount)),
      status: d.status === 'signed' ? 'signed' : d.status === 'voided' ? 'void' : 'pending', issuedBy: String(d.issuedBy || 'legacy'), legacy: true, migAt: new Date(nowMs).toISOString() };
    if (d.refId) f.refId = String(d.refId).slice(0, 120); if (d.employeeName) f.employeeName = String(d.employeeName).slice(0, 120);
    if (d.month) f.month = String(d.month).slice(0, 7); if (d.title) f.title = String(d.title).slice(0, 200); if (d.reason) f.reason = String(d.reason).slice(0, 1000);
    if (lines) f.lines = lines; f.issuedAtIso = ISO(d.issuedAt) || f.migAt;   // يُكتب طابعًا زمنيًا في issuedAt، ويدخل الختم بالقيمة نفسها
    if (d.status === 'voided') { f.voidPrev = 'legacy'; f.voidReason = String(d.voidReason || 'ملغى قبل النقل').slice(0, 300); if (d.voidedByName) f.voidedByName = String(d.voidedByName).slice(0, 120); }
    if (d.status === 'signed') {
      const nonce = crypto.randomBytes(16).toString('hex'), signedAt = ISO(d.signedAt) || f.migAt, decl = '0:legacy';
      f.sig = d.sig ? JSON.stringify(d.sig).slice(0, 48000) : ''; f.signedAt = signedAt; f.decl = decl; f.nonce = nonce;
      f.signedVia = String(d.signedVia || 'legacy'); f.pinVerified = !!d.pinVerified; if (d.witnessName) f.witnessName = String(d.witnessName).slice(0, 80);
      f.seal = sealOf(slipCanon({ ...f, issuedAt: f.issuedAtIso }, { decl, sig: d.sig || null, signedAt, nonce }), K);   // تجميد المحتوى من لحظة النقل
    }
    docs.push({ id: f.id, fields: f });
  }
  return { summary, mismatches, docs, total: all.length + orphan.length };
}
