/* نموذج أولي «واجهة العمل v2» (ERP workspace shell) — منطق نقي بلا React (يُختبر في tests/ui-shell-87.test.mjs)
   • معطّل افتراضيًا: لا يظهر شيء إلا بـ org.uiShell.v2 === true (مفتاح صريح من «صيانة النظام»).
   • واجهة فقط: لا مجموعة بيانات جديدة ولا قاعدة جديدة ولا كتابة؛ يقرأ الحقول القائمة نفسها (ops.invoices، pulse.audit).
   • التجربة الأولى (pilot): فواتير الموردين داخل تطبيق «المشتريات». بقية التطبيقات كما هي حرفيًا.
   • المفضلات (البحث المحفوظ) على الجهاز فقط (localStorage) — لا تُرسل لأي خادم. */

/** المفتاح: صريح فقط (true) — أي قيمة أخرى أو غياب المفتاح ⇒ مطفأ */
export const shellOn = (org) => !!(org && org.uiShell && org.uiShell.v2 === true);
/** المراكز المشمولة بالتجربة — مركز «المشتريات» وحده في الدفعة الأولى */
export const SHELL_HUBS = Object.freeze({ purchasing: true });
export const shellHub = (org, hubId) => shellOn(org) && Object.prototype.hasOwnProperty.call(SHELL_HUBS, hubId);

/* ===== حالة فاتورة المورد كما يحسبها النظام اليوم (لا حالة جديدة) =====
   الحفظ في النظام الحالي يسجّل الفاتورة ويرحّل قيدها فورًا (لا مسودة ولا اعتماد لفواتير الموردين اليوم).
   المراحل المعروضة مشتقة من المتبقي والمسدد والاستحقاق فقط — نفس دوال الشاشة القائمة (remOf/paidOf). */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export function supInvState(inv, rem, paid, td) {
  const R = r2(rem), P = r2(paid);
  if (R <= 0) return 'paid';
  if (inv && inv.dueDate && String(inv.dueDate) < String(td || '')) return 'overdue';
  return P > 0 ? 'partial' : 'open';
}
export const SUP_INV_ST = Object.freeze({
  open: { ar: 'قيد السداد', en: 'Awaiting payment', badge: 'b-amber' },
  partial: { ar: 'مسددة جزئيًا', en: 'Partially paid', badge: 'b-sky' },
  overdue: { ar: 'متأخرة', en: 'Overdue', badge: 'b-rose' },
  paid: { ar: 'مسددة', en: 'Paid', badge: 'b-mint' },
});
/** شريط الحالة: مسجّلة ومرحّلة ← مسددة جزئيًا ← مسددة؛ «متأخرة» استثناء يظهر بجانب الشريط لا مرحلة فيه */
export function supInvSteps(state) {
  const order = ['posted', 'partial', 'paid'];
  const at = state === 'paid' ? 2 : state === 'partial' ? 1 : (state === 'overdue' ? -1 : 0);
  const cur = at === -1 ? 0 : at;   // المتأخرة غير المسددة جزئيًا تبقى في «مسجّلة»
  const L = { posted: ['مسجّلة ومرحّلة', 'Recorded & posted'], partial: ['مسددة جزئيًا', 'Partially paid'], paid: ['مسددة', 'Paid'] };
  return order.map((id, i) => ({ id, ar: L[id][0], en: L[id][1], done: i < cur, cur: i === cur }));
}
/** المتأخرة المسددة جزئيًا: المرحلة «مسددة جزئيًا» — نحسبها من المسدد لا من الحالة */
export function supInvStepsOf(inv, rem, paid, td) {
  const st = supInvState(inv, rem, paid, td);
  const base = st === 'overdue' ? (r2(paid) > 0 ? 'partial' : 'open') : st;
  return { state: st, steps: supInvSteps(base), late: st === 'overdue' };
}

/* ===== البحث الموحّد: نص (حقول) + مرشحات + تجميع =====
   المرشحات في المجموعة الواحدة «أو»، وبين المجموعات «و» (كما في أنظمة ERP الحديثة) */
export const normQ = (s) => String(s == null ? '' : s).toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim();
/** fields: { key: (row) => نص } — facet: { f: 'any' | key, v } */
export function facetMatch(row, facet, fields) {
  const v = normQ(facet && facet.v); if (!v) return true;
  const keys = !facet.f || facet.f === 'any' ? Object.keys(fields || {}) : [facet.f];
  return keys.some(k => fields[k] && normQ(fields[k](row)).includes(v));
}
/** filters: [{ id, grp, test(row) }] — on: ids المفعّلة */
export function filterMatch(row, on, filters) {
  const act = (filters || []).filter(f => (on || []).includes(f.id)); if (!act.length) return true;
  const grps = [...new Set(act.map(f => f.grp || f.id))];
  return grps.every(g => act.filter(f => (f.grp || f.id) === g).some(f => { try { return !!f.test(row); } catch { return false; } }));
}
export function applySearch(rows, st, defs) {
  const S = st || {}, D = defs || {};
  return (rows || []).filter(r => (S.facets || []).every(fc => facetMatch(r, fc, D.fields)) && filterMatch(r, S.flt, D.filters));
}
/** التجميع: by(row) ⇒ { k, ar, en } — المجموعات بترتيب أول ظهور ما لم يُعط order */
export function groupRows(rows, by, order) {
  const out = [], ix = new Map();
  (rows || []).forEach(r => { const g = by(r) || { k: '', ar: '—', en: '—' }; let G = ix.get(g.k); if (!G) { G = { ...g, rows: [] }; ix.set(g.k, G); out.push(G); } G.rows.push(r); });
  if (order) out.sort((a, b) => { const ia = order.indexOf(a.k), ib = order.indexOf(b.k); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
  return out;
}
/** ترقيم الصفحات: offset من 0 — يعيد { from, to, total, prev, next } (from/to للعرض من 1) */
export function pageOf(total, offset, limit) {
  const T = Math.max(0, total | 0), L = Math.max(1, limit | 0 || 80); let o = Math.max(0, offset | 0); if (o >= T) o = T ? Math.floor((T - 1) / L) * L : 0;
  return { offset: o, limit: L, from: T ? o + 1 : 0, to: Math.min(T, o + L), total: T, prev: o > 0 ? Math.max(0, o - L) : null, next: o + L < T ? o + L : null };
}

/* ===== المفضلات (بحث محفوظ) — على الجهاز فقط ===== */
export const FAV_MAX = 20;
export const favKey = (uid, app) => 'mizan:shellFav:' + String(uid || 'anon').replace(/[^\w@.-]/g, '').slice(0, 80) + ':' + String(app || '').replace(/[^\w-]/g, '').slice(0, 40);
const cleanState = (s, defs) => {
  const fl = new Set(((defs && defs.filters) || []).map(f => f.id)), gb = new Set(((defs && defs.groups) || []).map(g => g.id)), fk = new Set(['any', ...Object.keys((defs && defs.fields) || {})]);
  const x = s || {};
  return { facets: (Array.isArray(x.facets) ? x.facets : []).filter(f => f && fk.has(f.f) && typeof f.v === 'string' && f.v.trim()).slice(0, 8).map(f => ({ f: f.f, v: f.v.trim().slice(0, 80) })),
    flt: (Array.isArray(x.flt) ? x.flt : []).filter(id => fl.has(id)).slice(0, 20), gb: gb.has(x.gb) ? x.gb : '' };
};
export function readFavs(ls, key, defs) {
  try { const v = JSON.parse((ls || globalThis.localStorage).getItem(key) || '[]'); if (!Array.isArray(v)) return [];
    return v.filter(f => f && typeof f.name === 'string' && f.name.trim()).slice(0, FAV_MAX).map(f => ({ name: f.name.trim().slice(0, 60), st: cleanState(f.st, defs), def: !!f.def })); } catch { return []; }
}
export function writeFavs(ls, key, list) { try { (ls || globalThis.localStorage).setItem(key, JSON.stringify((list || []).slice(0, FAV_MAX))); return true; } catch { return false; } }
/** إضافة/استبدال مفضلة بالاسم — def: افتراضية (واحدة فقط) */
export function addFav(list, name, st, defs, def) {
  const n = String(name || '').trim().slice(0, 60); if (!n) return list || [];
  const rest = (list || []).filter(f => f.name !== n).map(f => (def ? { ...f, def: false } : f));
  return [...rest, { name: n, st: cleanState(st, defs), def: !!def }].slice(-FAV_MAX);
}
export const delFav = (list, name) => (list || []).filter(f => f.name !== name);
export const favState = (list, defs) => { const d = (list || []).find(f => f.def); return d ? cleanState(d.st, defs) : null; };

/* ===== سجل النشاط (chatter) — من بيانات السجل نفسه + سجل التدقيق القائم (لا تخزين جديد) ===== */
const tms = (x) => { const t = typeof x === 'number' ? x : Date.parse(String(x || '')); return Number.isFinite(t) ? t : 0; };
/** يعيد [{ k, at, who, ar, en, details, src: 'rec'|'audit', kind }] الأحدث أولًا */
export function chatterOf(rec, audit, money) {
  if (!rec) return [];
  const M = money || ((n) => r2(n).toFixed(2)); const out = [];
  const auditOf = (audit || []).filter(a => a && rec.id && a.targetId === rec.id);
  const hasCreate = auditOf.some(a => a.actionType === 'create');
  if (rec.source === 'closing') out.push({ k: 'cl', at: tms(rec.date), who: '', ar: 'نشأت تلقائيًا من مصروف آجل في وردية معتمدة', en: 'Created automatically from a credit expense in an approved shift', src: 'rec', kind: 'sys' });
  else if (!hasCreate && (rec.createdAt || rec.by)) out.push({ k: 'cr', at: tms(rec.createdAt || rec.at || rec.date), who: rec.by || '', ar: 'سجّل الفاتورة', en: 'Recorded the invoice', src: 'rec', kind: 'create' });
  if (rec.replaces) out.push({ k: 'rp', at: tms(rec.createdAt), who: rec.by || '', ar: 'عدّل الفاتورة (تحل محل النسخة السابقة)', en: 'Edited the invoice (replaces the previous version)', src: 'rec', kind: 'edit' });
  if (rec.aiRead) out.push({ k: 'ai', at: tms(rec.aiRead.at), who: rec.aiRead.by || '', ar: 'استعان بالقراءة الذكية (مقترح راجعه المستخدم)', en: 'Used smart reading (a suggestion reviewed by the user)', src: 'rec', kind: 'ai' });
  if (rec.varApprovedBy) out.push({ k: 'va', at: tms(rec.varApprovedAt), who: rec.varApprovedBy, ar: 'اعتمد فرق السعر عن أمر الشراء', en: 'Approved the price variance against the PO', src: 'rec', kind: 'approve' });
  (Array.isArray(rec.payments) ? rec.payments : []).forEach((p, i) => { if (!p) return;
    out.push({ k: 'p' + i, at: tms(p.at || p.date), who: p.by || '', ar: 'سدّد ' + M(p.amount) + (p.ref ? ' — مرجع ' + p.ref : ''), en: 'Paid ' + M(p.amount) + (p.ref ? ' — ref ' + p.ref : ''), amt: M(p.amount), ref: p.ref ? String(p.ref) : '', src: 'rec', kind: 'pay' }); });
  auditOf.forEach((a, i) => out.push({ k: 'a' + (a.id || i), at: tms(a.at || a.timestamp), who: a.userName || '', ar: String(a.title || ''), en: String(a.title || ''), details: String(a.details || ''), src: 'audit', kind: a.actionType || 'audit', verified: !!a.verified }));
  return out.sort((a, b) => b.at - a.at);
}
/** المرفقات المعروفة للسجل (حقول قائمة فقط) */
export function attachmentsOf(rec) {
  const L = []; if (rec && rec.docId) L.push({ id: String(rec.docId), ar: 'صورة الفاتورة (محفوظة في الأرشيف)', en: 'Invoice image (stored in the archive)' });
  return L;
}
/** الأحرف الأولى لاسم (الصورة الرمزية) */
export const initials = (name) => { const w = String(name || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return '•'; return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };
