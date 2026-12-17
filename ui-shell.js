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
/** v56.90 الدفعة 1 (قرار المالك 2026-12-01): تطبيقات خارج «Hub» بإطارها الخاص — «المخزون والمنتجات» (التبويب inv). المفتاح نفسه، بلا مفتاح جديد */
/* v56.92 الدفعة 2 (spec §7، المالك: «المضي بالترتيب»): «الخزينة والترحيل» (treasury) و«المحاسبة» (acct) — قسمان في مركز «المالية والمحاسبة» (finhub) بإطارهما الخاص. المفتاح نفسه */
export const SHELL_APPS = Object.freeze({ inv: true, treasury: true, acct: true });
export const shellApp = (org, appId) => shellOn(org) && Object.prototype.hasOwnProperty.call(SHELL_APPS, appId);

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
/** v56.333 (طلب المالك 2026-12-16): شارات الحقل الواحد تُجمع بـ«أو» (رقم الأمر 0003 أو 0004 يُظهر الاثنين)، والحقول المختلفة بـ«و»؛
 *  شارات «أي حقل» (any) تبقى كل واحدة شرطًا مستقلًا (تضييق النص الحر). */
export function facetGroups(facets) {
  const out = [], ix = new Map();
  (facets || []).forEach(fc => { if (!fc) return; const k = !fc.f || fc.f === 'any' ? null : fc.f;
    if (k === null) { out.push([fc]); return; } let g = ix.get(k); if (!g) { g = []; ix.set(k, g); out.push(g); } g.push(fc); });
  return out;
}
export function applySearch(rows, st, defs) {
  const S = st || {}, D = defs || {}, G = facetGroups(S.facets);
  return (rows || []).filter(r => G.every(g => g.some(fc => facetMatch(r, fc, D.fields))) && filterMatch(r, S.flt, D.filters));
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

/* ============================================================
   v56.90 — الدفعة 1 (قرار المالك 2026-12-01): بقية المشتريات + المخزون
   أوامر الشراء · طلبات عروض الأسعار · الأصناف · السندات المخزنية.
   كل المراحل مشتقة من حقول قائمة فقط (status/st/decidedBy/approvals) — لا حالة جديدة ولا حقل جديد.
   ============================================================ */
const stepList = (order, L, cur) => order.map((id, i) => ({ id, ar: L[id][0], en: L[id][1], done: i < cur, cur: i === cur }));

/* ===== أمر الشراء =====
   الحالات الموجودة في الكود (mods/inv/Suppliers.jsx): pending · rejected · open · partial · received · closed.
   الحالة المجهولة أو الغائبة تُعامل «مفتوح» كما تعرضها الشاشة القائمة («بانتظار التوريد» هو الفرع الأخير في عمود الاستلام). */
export const PO_ST = Object.freeze({
  pending: { ar: 'بانتظار الاعتماد', en: 'Awaiting approval', badge: 'b-amber' },
  rejected: { ar: 'مرفوض', en: 'Rejected', badge: 'b-rose' },
  open: { ar: 'بانتظار التوريد', en: 'Awaiting delivery', badge: 'b-sky' },
  partial: { ar: 'جزئي', en: 'Partially received', badge: 'b-amber' },
  received: { ar: 'مستلم كاملاً', en: 'Fully received', badge: 'b-mint' },
  closed: { ar: 'أُقفل المتبقي', en: 'Remainder closed', badge: 'b-dim' },
});
export const PO_ORDER = ['pending', 'open', 'partial', 'received', 'closed', 'rejected'];
export const poState = (po) => { const s = po && po.status; return Object.prototype.hasOwnProperty.call(PO_ST, s) ? s : 'open'; };
/** هل مرّ الأمر (أو يمر) بالاعتماد؟ — يُنشأ «pending» فقط حين يحتاج اعتمادًا (savePo/rfqToPOs)، ويُكتب decidedBy عند القرار، وapprovals لمستويات المسار */
export const poHadApproval = (po) => { const s = poState(po); return s === 'pending' || s === 'rejected' || !!(po && po.decidedBy) || ((po && po.approvals) || []).length > 0; };
/** شريط الحالة: [بانتظار الاعتماد ←] مفتوح ← جزئي ← مستلم.
    «أُقفل المتبقي» (قرار المالك 2026-12-01): مرحلة نهائية موازية تحل محل «مستلم» — [اعتماد ✓ ←] مفتوح ✓ ← جزئي ✓ ← أُقفل المتبقي (حالية)؛ لا يُقفل إلا الجزئي.
    «مرفوض» استثناء بجانب الشريط (ليس مرحلة) ويقف عند الاعتماد.
    wf (اختياري، من wfState القائم): { done, req } ⇒ «المستوى n/m» بجانب الشريط وهو بانتظار الاعتماد. */
export function poStepsOf(po, wf) {
  const st = poState(po); const appr = poHadApproval(po);
  const L = { appr: ['بانتظار الاعتماد', 'Awaiting approval'], open: ['مفتوح', 'Open'], partial: ['جزئي', 'Partial'], received: ['مستلم', 'Received'], closed: ['أُقفل المتبقي', 'Remainder closed'] };
  const order = [...(appr ? ['appr'] : []), 'open', 'partial', st === 'closed' ? 'closed' : 'received'];
  const at = { pending: 'appr', rejected: 'appr', open: 'open', partial: 'partial', closed: 'closed', received: 'received' }[st];
  const tier = st === 'pending' && wf && (wf.req || []).length ? { n: (wf.done || []).length + 1, of: wf.req.length, label: (wf.next && wf.next.label) || '' } : null;
  return { state: st, steps: stepList(order, L, order.indexOf(at)), exc: st === 'rejected' ? st : null, tier };
}
/** مجموع الأمر وكمياته (نفس معادلات الشاشة القائمة: poTotal/remOfLine) */
export const poTotalOf = (po) => ((po && po.lines) || []).reduce((t, l) => t + (Number(l.qty) || 0) * (Number(l.price) || 0), 0);
export const poLineRem = (l) => Math.max(0, (Number(l.qty) || 0) - (Number(l.received) || 0) - (Number(l.inQc) || 0));
/** «مستلَم غير مفوتر» — قرار المالك 2026-12-01 (الجولة الثالثة، بملاحظة رئيس الحسابات): يُحسب لكل استلام لا لكل أمر.
    = Σ على استلامات الأمر المكتملة (grn.status === 'done') غير المربوطة بفاتورة مرحّلة (!grn.invoiceId):
      الكمية المقبولة (grn.qc.lines[k].acc) × سعر بند الأمر المحفوظ في الاستلام (grn.lines[k].price)، قبل الضريبة.
    v56.93 (قرار المالك 2026-12-01، التوحيد): قائمة «مستلم لم يُفوتر» في الشاشة القائمة (mods/inv/Suppliers.jsx، billOnly) تُبنى من هذه الدوال نفسها
    (الصفوف poGrnsNotBilled، والقيمة poRecvNotBilled، والإجمالي Σ poRecvNotBilled) ⇒ إجمالي القائمة = Σ المؤشر على الأوامر حرفيًا، ومنه استلامات فاتورة الفرق المعلّقة.
    أما grnsToBill هناك فللتحويل لفاتورة فقط (openCv/زر «تحويل لفاتورة»/عدد «مفحوص لم يُفوتر»/حارس المرتجع)، ونفس الربط (status 'done' و!g.invoiceId والمقبول > 0)
    مع استبعاد واحد مقصود: استلامات po.pinv.grnRefs (فاتورة بفرق سعر بانتظار الاعتماد) لأنها «لا تُحوَّل مرتين» — وهنا تُحسب،
      لأن فاتورة pinv محفوظة على الأمر (varHold) لا في الفواتير، ولا يُكتب grn.invoiceId إلا عند ترحيلها (postInv)، فيبقى 2105 مفتوحًا.
    • ما زال قيد الفحص (status 'qc') لا يُحسب. والاستلام المطابق المفوتر آليًا لا سجل استلام له (أو له invoiceId) ⇒ 0.
    • الربط بالمعرّف لا برقم الفاتورة: الفاتورة المرحّلة برقم فارغ تبقى مربوطة.
    مثال: أمر 10,000 استُلم منه 4,000 بلا فاتورة ⇒ 4,000. عرض فقط — لا قيد ولا حساب جديد. */
export const poGrnAccVal = (g) => ((g && g.lines) || []).reduce((t, l, k) => t + (Number((((g.qc || {}).lines || [])[k] || {}).acc) || 0) * (Number(l && l.price) || 0), 0);
export const poGrnsNotBilled = (po) => ((po && po.grns) || []).filter(g => g && g.status === 'done' && !g.invoiceId
  && (g.lines || []).some((l, k) => (Number((((g.qc || {}).lines || [])[k] || {}).acc) || 0) > 0));
export const poRecvNotBilled = (po) => r2(poGrnsNotBilled(po).reduce((t, g) => t + poGrnAccVal(g), 0));
export const poRecvPct = (po) => { const q = ((po && po.lines) || []).reduce((t, l) => t + (Number(l.qty) || 0), 0); if (!(q > 0)) return 0; const r = ((po && po.lines) || []).reduce((t, l) => t + Math.min(Number(l.received) || 0, Number(l.qty) || 0), 0); return Math.max(0, Math.min(100, Math.round(r / q * 100))); };

/* ===== طلب عروض الأسعار =====
   الحالات الموجودة (App.jsx RFQ_ST): open «مفتوح» · awarded «مُرسى» · cancelled «ملغى» (لا يُلغى إلا المفتوح — mods/inv/Rfq.jsx). */
export const RFQ_STS = Object.freeze({
  open: { ar: 'مفتوح', en: 'Open', badge: 'b-sky' },
  awarded: { ar: 'مُرسى', en: 'Awarded', badge: 'b-mint' },
  cancelled: { ar: 'ملغى', en: 'Cancelled', badge: 'b-dim' },
});
export const rfqState = (r) => { const s = r && r.status; return Object.prototype.hasOwnProperty.call(RFQ_STS, s) ? s : 'open'; };
/** مفتوح ← مُرسى، و«ملغى» استثناء بجانب الشريط (يقف عند «مفتوح») */
export function rfqStepsOf(r) {
  const st = rfqState(r); const L = { open: ['مفتوح', 'Open'], awarded: ['مُرسى', 'Awarded'] };
  return { state: st, steps: stepList(['open', 'awarded'], L, st === 'awarded' ? 1 : 0), exc: st === 'cancelled' ? 'cancelled' : null };
}
/** عدد العروض المدخلة من عدد الموردين (حقول قائمة: quotes/suppliers) */
export const rfqQuoted = (r) => ({ n: Object.keys((r && r.quotes) || {}).length, of: ((r && r.suppliers) || []).length });

/* ===== السند المخزني (voucherList القائمة) =====
   سندات الحركة (توريد/صرف/إتلاف/تسوية/افتتاحي/إنتاج) تُسجَّل وتؤثر في الرصيد عند الحفظ — لا مراحل لها ⇒ لا شريط حالة.
   سند التحويل وحده له حالة قائمة: st = sent «في الطريق» ← received «مستلَم» (voucherList لا تُدرج غيرهما). */
export const VCH_ST = Object.freeze({
  posted: { ar: 'مسجّل', en: 'Recorded', badge: 'b-mint' },
  sent: { ar: 'في الطريق', en: 'In transit', badge: 'b-amber' },
  received: { ar: 'مستلَم', en: 'Received', badge: 'b-mint' },
});
export const vchState = (v) => (v && v.type === 'trf' ? (v.st === 'received' ? 'received' : 'sent') : 'posted');
export function vchStepsOf(v) {
  if (!v || v.type !== 'trf') return { state: vchState(v), steps: null };
  const st = vchState(v); const L = { sent: ['مُرسَل (في الطريق)', 'Sent (in transit)'], received: ['مستلَم', 'Received'] };
  return { state: st, steps: stepList(['sent', 'received'], L, st === 'received' ? 1 : 0) };
}
/** معرّفات الحركات التي يتكوّن منها السند (لربط سجل التدقيق القائم بـ targetId) — رقم السند vno على الحركة نفسها */
export function vchIds(v, ops) {
  if (!v) return [];
  if (v.type === 'trf') { const t = ((ops && ops.whTransfers) || []).find(x => (x.no || x.id) === v.no); return t ? [t.id] : []; }
  return [...((ops && ops.stockMoves) || []), ...((ops && ops.whMoves) || [])].filter(m => m && m.vno === v.no).map(m => m.id);
}

/* ===== الصنف: لا مراحل (سجل رئيسي) — الحالة كما تحسبها الشاشة القائمة (stateOf في Inventory.jsx) ===== */
export const ITEM_ST = Object.freeze({
  low: { ar: 'اطلب الآن', en: 'Reorder now', badge: 'b-rose' },
  near: { ar: 'قارب الحد', en: 'Near minimum', badge: 'b-amber' },
  ok: { ar: 'جيد', en: 'Good', badge: 'b-mint' },
  nostock: { ar: 'لا يُخزَّن', en: 'Not stocked', badge: 'b-dim' },
  off: { ar: 'مؤرشف', en: 'Archived', badge: 'b-dim' },
});
export function itemStateOf(it, bal, stocked) {
  if (!it) return 'ok'; if (it.isActive === false) return 'off'; if (!stocked) return 'nostock';
  const b = Number(bal) || 0, mn = Number(it.minQty) || 0;
  if (mn > 0 && b <= mn) return 'low'; if (mn > 0 && b <= mn * 1.3) return 'near'; return 'ok';
}

/* ===== سجل النشاط العام (لأي سجل): من حقول السجل نفسه + سجل التدقيق القائم بـ targetId (أو ضمن targetId المفصول بفواصل) ===== */
/* v56.92: targetId قد يكون مفصولًا بفواصل (القيود الدورية) أو «الأصل → الجديد» (تعديل قيد يدوي — saveJm) */
const auditHits = (audit, ids) => { const S = new Set((ids || []).filter(Boolean).map(String)); if (!S.size) return [];
  return (audit || []).filter(a => a && a.targetId != null && String(a.targetId).split(/,|→/).some(x => S.has(x.trim()))); };
const auditRows = (hits) => hits.map((a, i) => ({ k: 'a' + (a.id || i), at: tms(a.at || a.timestamp), who: a.userName || '', ar: String(a.title || ''), en: String(a.title || ''), details: String(a.details || ''), src: 'audit', kind: a.actionType || 'audit', verified: !!a.verified }));
const ev = (k, at, who, ar, en, kind, x) => ({ k, at: tms(at), who: who || '', ar, en, src: 'rec', kind, ...(x || {}) });
/** kind: 'po' | 'rfq' | 'vch' | 'item' — opt: { ids, supName(id) } */
export function recChatter(kind, rec, audit, opt) {
  if (!rec) return []; const O = opt || {}; const hits = auditHits(audit, O.ids || [rec.id]); const hasCreate = hits.some(a => a.actionType === 'create');
  const out = [];
  if (kind === 'po') {
    if (!hasCreate && (rec.by || rec.at)) out.push(ev('cr', rec.at || rec.date, rec.by, 'أنشأ أمر الشراء' + (rec.reqNo ? ' من طلب ' + rec.reqNo : ''), 'Created the purchase order' + (rec.reqNo ? ' from request ' + rec.reqNo : ''), 'create'));
    (rec.approvals || []).forEach((a, i) => a && out.push(ev('ap' + i, a.at, a.by, 'اعتمد المستوى «' + (a.label || a.tier || '') + '»', 'Approved level «' + (a.label || a.tier || '') + '»', 'approve')));
    if (rec.decidedBy) out.push(ev('dc', rec.decidedAt, rec.decidedBy, rec.status === 'rejected' ? 'رفض أمر الشراء' + (rec.rejectNote ? ' — ' + rec.rejectNote : '') : 'اعتمد أمر الشراء', rec.status === 'rejected' ? 'Rejected the purchase order' + (rec.rejectNote ? ' — ' + rec.rejectNote : '') : 'Approved the purchase order', rec.status === 'rejected' ? 'reject' : 'approve'));
    (rec.grns || []).forEach((g, i) => { if (!g) return; out.push(ev('g' + i, g.at || g.date, g.by, 'سجّل استلامًا ' + (g.grn || ''), 'Recorded a receipt ' + (g.grn || ''), 'receive'));
      if (g.qc && !g.qc.direct && g.qc.by) out.push(ev('q' + i, g.qc.at || g.qc.date, g.qc.by, 'فحص الاستلام ' + (g.grn || ''), 'Inspected receipt ' + (g.grn || ''), 'approve')); });
    if (rec.closedBy) out.push(ev('cl', rec.closedAt, rec.closedBy, 'أقفل المتبقي' + (rec.closeNote ? ' — ' + rec.closeNote : ''), 'Closed the remainder' + (rec.closeNote ? ' — ' + rec.closeNote : ''), 'close'));
  } else if (kind === 'rfq') {
    const sn = O.supName || ((x) => x);
    if (!hasCreate && (rec.by || rec.at)) out.push(ev('cr', rec.at || rec.date, rec.by, 'أنشأ طلب عروض الأسعار', 'Created the request for quotation', 'create'));
    Object.entries(rec.quotes || {}).forEach(([sid, q]) => q && out.push(ev('q' + sid, q.at, q.by, 'أدخل عرض ' + sn(sid), 'Entered the quote of ' + sn(sid), 'edit')));
    if (rec.award) out.push(ev('aw', rec.award.at, rec.award.by, 'أرسى الطلب ⇢ ' + (rec.award.poNos || []).join('، '), 'Awarded ⇢ ' + (rec.award.poNos || []).join(', '), 'approve'));
    if (rec.cancelledBy) out.push(ev('cn', rec.cancelledAt, rec.cancelledBy, 'ألغى الطلب' + (rec.cancelReason ? ' — ' + rec.cancelReason : ''), 'Cancelled the request' + (rec.cancelReason ? ' — ' + rec.cancelReason : ''), 'close'));
  } else if (kind === 'vch') {
    if (!hasCreate && (rec.by || rec.at)) out.push(ev('cr', rec.at || rec.date, rec.by, rec.type === 'trf' ? 'أرسل التحويل' : 'أصدر السند', rec.type === 'trf' ? 'Sent the transfer' : 'Issued the voucher', 'create'));
    if (rec.type === 'trf' && rec.st === 'received') out.push(ev('rv', rec.recvDate, rec.recvBy, 'استلم التحويل', 'Received the transfer', 'receive'));
  } else if (kind === 'item') {
    if (rec.archivedAt) out.push(ev('ar', rec.archivedAt, rec.archivedBy, 'أرشف الصنف', 'Archived the item', 'close'));
  } else if (kind === 'cv' || kind === 'ds') {
    /* v56.92: سند القبض/الصرف (CashVouchers.jsx: save/decideCv) وأمر الصرف (DisbursementForm/decideDs/handDs/recDs) — حقول قائمة فقط */
    const cv = kind === 'cv';
    if (!hasCreate && (rec.by || rec.at || rec.createdAt)) out.push(ev('cr', rec.at || rec.createdAt || rec.date, rec.by, cv ? 'أصدر السند' : 'أصدر أمر الصرف', cv ? 'Issued the voucher' : 'Issued the disbursement order', 'create'));
    if (!cv && rec.cashAt && rec.cashBy) out.push(ev('ch', rec.cashRecAt || rec.cashAt, rec.cashBy, 'سجّل تسليم النقد قبل الاعتماد (' + rec.cashAt + ')', 'Recorded the cash handover before approval (' + rec.cashAt + ')', 'pay'));
    if (rec.selfPosted) out.push(ev('sp', rec.approvedAt, rec.approvedBy, 'رحّله المالك بنفسه', 'Posted directly by the owner', 'approve'));   // وسم صريح يكتبه الحفظ
    else if (rec.approvedBy && rec.status === 'posted') out.push(ev('ap', rec.approvedAt, rec.approvedBy, cv ? 'اعتمد السند' : 'اعتمد أمر الصرف', cv ? 'Approved the voucher' : 'Approved the disbursement order', 'approve'));   // قرار المالك 1: صياغة محايدة
    if (rec.rejectedBy) out.push(ev('rj', rec.rejectedAt, rec.rejectedBy, (cv ? 'رفض السند' : 'رفض أمر الصرف') + (rec.rejectReason ? ' — ' + rec.rejectReason : ''), (cv ? 'Rejected the voucher' : 'Rejected the disbursement order') + (rec.rejectReason ? ' — ' + rec.rejectReason : ''), 'reject'));
    if (rec.withdrawnBy) out.push(ev('wd', rec.withdrawnAt, rec.withdrawnBy, cv ? 'سحب السند' : 'سحب أمر الصرف', cv ? 'Withdrew the voucher' : 'Withdrew the disbursement order', 'close'));
    if (!cv && rec.recAt) out.push(ev('rc', rec.recAt, rec.recBy, 'سجّل استرداد النقد إلى الخزينة', 'Recorded the cash recovery to the treasury', 'receive'));
  } else if (kind === 'je') {
    /* v56.92: القيد اليدوي (Accounting.jsx: saveJm/decideJe/reverseJe) — قرار المالك 1: «اعتمد القيد» محايدًا من approvedBy، بلا حكم «قيد المالك» من تطابق الأسماء */
    if (!hasCreate && (rec.by || rec.createdAt)) out.push(ev('cr', rec.createdAt || rec.date, rec.by, rec.reverses ? 'أنشأ القيد العكسي' : 'أدخل القيد', rec.reverses ? 'Created the reversing entry' : 'Entered the entry', 'create'));
    (rec.approvals || []).forEach((a, i) => a && out.push(ev('ap' + i, a.at, a.by, 'اعتمد المستوى «' + (a.label || a.tier || '') + '»', 'Approved level «' + (a.label || a.tier || '') + '»', 'approve')));
    if (rec.status === 'posted' && rec.approvedBy) out.push(ev('dc', rec.approvedAt, rec.approvedBy, 'اعتمد القيد', 'Approved the entry', 'approve'));
    if (rec.status === 'rejected' && rec.rejectedBy) out.push(ev('rj', rec.rejectedAt, rec.rejectedBy, 'رفض القيد' + (rec.rejectReason ? ' — ' + rec.rejectReason : ''), 'Rejected the entry' + (rec.rejectReason ? ' — ' + rec.rejectReason : ''), 'reject'));
  }
  auditRows(hits).forEach(x => out.push(x));
  return out.sort((a, b) => b.at - a.at);
}

/** س6 (قرار المالك): العرض الافتراضي قائمة على الحاسوب وبطاقات على الجوال — ما لم يختر المستخدم عرضًا محفوظًا على جهازه */
export const defaultView = (saved, mobile) => (saved === 'kanban' || saved === 'list' ? saved : (mobile ? 'kanban' : 'list'));
/** «حديثة» = خلال آخر n يومًا من اليوم (بتواريخ YYYY-MM-DD نصية) */
export const withinDays = (d, td, n) => { const a = Date.parse(String(d || '').slice(0, 10)), b = Date.parse(String(td || '').slice(0, 10)); if (!Number.isFinite(a) || !Number.isFinite(b)) return false; const k = (b - a) / 864e5; return k >= 0 && k <= n; };


/* ============================================================
   v56.92 — الدفعة 2 (spec §7؛ المالك: «المضي بالترتيب»): الخزينة (سندات القبض والصرف، أوامر الصرف) والمحاسبة (القيود اليدوية).
   «مراحل اعتماد قائمة»: الحقل status كما تكتبه الشاشات القائمة حرفيًا — لا حالة جديدة ولا حقل جديد ولا قاعدة جديدة.
   • سند القبض/الصرف (mods/acct/CashVouchers.jsx save/decideCv، وApp.jsx cvLive/cvNeedsAppr/cvApprove):
     بلا status ⇒ مرحّل عند الحفظ (القديم وكل سند خارج نطاق اعتماد سندات الصرف org.cvAppr)؛ داخل النطاق سند الصرف 'pending' ← 'posted' (approvedBy)
     أو 'rejected' أو 'withdrawn'؛ وسند المالك 'posted' مباشرة بوسم selfPosted.
   • أمر الصرف (App.jsx DisbursementForm/dsLive، وmods/acct/Treasury.jsx decideDs): النمط نفسه بنطاق org.dsRoute.
   • القيد اليدوي (mods/acct/Accounting.jsx saveJm/decideJe، وApp.jsx jeLive): 'pending' ← 'posted' أو 'rejected'؛ قيد المالك 'posted' مباشرة
     (approvedBy = اسمه)؛ مسار الاعتماد المهيّأ wfState يضيف approvals[] بمستوياته. (قرار المالك 1: لا يُستنتج «قيد المالك» من تطابق الأسماء.)
   الحالة غير المعروفة: الدوال القائمة (cvLive/dsLive/jeLive) لا ترحّلها ⇒ «غير مرحّل» (other) بنصها كما هو، بلا شريط.
   ============================================================ */
export const FIN_ST = Object.freeze({
  posted: { ar: 'مرحّل', en: 'Posted', badge: 'b-mint' },
  pending: { ar: 'بانتظار الاعتماد', en: 'Awaiting approval', badge: 'b-amber' },
  rejected: { ar: 'مرفوض', en: 'Rejected', badge: 'b-rose' },
  withdrawn: { ar: 'مسحوب', en: 'Withdrawn', badge: 'b-dim' },
  other: { ar: 'غير مرحّل', en: 'Not posted', badge: 'b-dim' },
});
export const FIN_ORDER = ['pending', 'posted', 'rejected', 'withdrawn', 'other'];
/** الحالة كما تقرؤها cvLive/dsLive/jeLive: بلا status أو 'posted' ⇒ مرحّل */
export const finState = (r) => { const s = r && r.status; if (!s || s === 'posted') return 'posted'; return ['pending', 'rejected', 'withdrawn'].includes(s) ? s : 'other'; };
/** مرّ السجل (أو يمر) بمرحلة الاعتماد؟ — قرار المالك 1 (v56.92): لا حكم من مقارنة الأسماء (approvedBy === by) إطلاقًا.
   الشريط فقط بدليل صريح من حقول قائمة: معلّق/مرفوض/مسحوب، أو له مستويات اعتماد approvals[] (wfApprove)،
   أو (أمر الصرف) lateAppr الذي لا تكتبه إلا decideDs عند الاعتماد. selfPosted صريح ⇒ رُحّل مباشرة بلا شريط.
   المرحّل بلا selfPosted وبلا دليل صريح (ومنه أوامر الصرف القديمة v56.29–v56.30 بلا selfPosted) ⇒ لا شريط ولا تصنيف،
   ويُعرض «اعتمده: <الاسم>» محايدًا من approvedBy (finApprBy). */
const hadExplicit = (r) => { if (!r) return false; const st = finState(r); if (st === 'other') return false; if (st !== 'posted') return true;
  if (r.selfPosted) return false; return (r.approvals || []).length > 0; };
export const cvHadAppr = (r) => hadExplicit(r);
export const dsHadAppr = (x) => hadExplicit(x) || !!(x && finState(x) === 'posted' && !x.selfPosted && x.lateAppr === true);
/** القيد اليدوي: معلّق/مرفوض، أو له مستويات اعتماد approvals[] — لا حقل صريح غيرها يميّز قيد المالك من المعتمد (saveJm/decideJe يكتبان approvedBy كليهما) */
export const jeHadAppr = (j) => hadExplicit(j);
/** «اعتمده: <الاسم>» محايدًا — approvedBy كما هو للمرحّل، بلا تصنيف مالك/مباشر من الاسم */
export const finApprBy = (r) => (r && r.approvedBy && finState(r) === 'posted' ? String(r.approvedBy) : '');
/** شريط المراحل: بانتظار الاعتماد ← معتمد ومرحّل — فقط لما مرّ بالاعتماد؛ غيره «مسجّل ومرحّل» بلا شريط (steps = null).
    «مرفوض»/«مسحوب» استثناء بجانب الشريط يقف عند الاعتماد. wf (اختياري، wfState القائم للقيود): «المستوى n/m» وهو معلّق. */
export function finStepsOf(r, had, wf) {
  const st = finState(r);
  if (!had) return { state: st, steps: null, exc: null, tier: null };
  const L = { appr: ['بانتظار الاعتماد', 'Awaiting approval'], posted: ['معتمد ومرحّل', 'Approved & posted'] };
  const tier = st === 'pending' && wf && (wf.req || []).length ? { n: (wf.done || []).length + 1, of: wf.req.length, label: (wf.next && wf.next.label) || '' } : null;
  return { state: st, steps: stepList(['appr', 'posted'], L, st === 'posted' ? 1 : 0), exc: st === 'rejected' || st === 'withdrawn' ? st : null, tier };
}
export const cvStepsOf = (v) => finStepsOf(v, cvHadAppr(v));
export const dsStepsOf = (x) => finStepsOf(x, dsHadAppr(x));
export const jeStepsOf = (j, wf) => finStepsOf(j, jeHadAppr(j), wf);

/* أنواع السند (App.jsx CV_KIND) ونوع الجهة (CashVouchers.jsx PT) — بأسمائها القائمة */
export const CV_KINDS = Object.freeze({ rv: { ar: 'سند قبض', en: 'Receipt voucher', badge: 'b-mint' }, pv: { ar: 'سند صرف', en: 'Payment voucher', badge: 'b-rose' }, ov: { ar: 'سند مقاصّة', en: 'Offset voucher', badge: 'b-amber' }, tv: { ar: 'سند تحويل', en: 'Transfer voucher', badge: 'b-sky' } });
export const CV_PT = Object.freeze({ cust: ['عميل', 'Customer'], sup: ['مورد', 'Supplier'], acc: ['حساب من الدليل', 'Account from chart'], emp: ['موظف', 'Employee'], tv: ['تحويل بين الحسابات', 'Transfer between accounts'], ov: ['مقاصّة', 'Offset'] });
export const cvPtOf = (v) => (v && (v.kind === 'tv' || v.kind === 'ov') ? v.kind : ((v && v.party) || {}).t || '');
/** المخصّص على الفواتير و«على الحساب» (عرض فقط: amount − Σ alloc) */
export const cvAllocSum = (v) => r2(((v && v.alloc) || []).reduce((t, x) => t + (Number(x && x.amount) || 0), 0));
/** مؤشر «صرف مرحّل هذا الشهر» (قرار المالك 2026-12-01): سندات الصرف المرحّلة (finState = posted، كـ cvLive) بتاريخ السند في الشهر الحالي.
   الإجمالي gross = Σ amount (قبل الاستقطاع، كما كان). الصافي المدفوع لكل سند = r2(r2(amount) − r2(whtAmt)) حرفيًا كما في whtRows
   (App.jsx: «net: r2(g - w)») وكما يقيّده المحرك (مدين الذمة الإجمالي / دائن النقدية الصافي / دائن 2107 الاستقطاع)، والسند بلا استقطاع صافيه = إجماليه. */
export const cvPayMonth = (list, td) => {
  const rows = (list || []).filter(r => r && r.kind === 'pv' && finState(r) === 'posted' && inMonth(r.date, td));
  const whtOf = (r) => ((Number(r.whtAmt) || 0) > 0 ? r2(r.whtAmt) : 0);
  const gross = r2(rows.reduce((t, r) => t + (Number(r.amount) || 0), 0));
  const wht = r2(rows.reduce((t, r) => t + whtOf(r), 0));
  const net = r2(rows.reduce((t, r) => t + r2(r2(r.amount) - whtOf(r)), 0));
  return { rows, n: rows.length, gross, wht, net };
};
/* طريقة أمر الصرف (Treasury.jsx) وطريقة دفع السند (CashVouchers.jsx) */
export const DS_METHOD = Object.freeze({ cash: ['نقداً', 'Cash'], bank_transfer: ['تحويل بنكي', 'Bank transfer'], cheque: ['شيك', 'Cheque'] });
export const CV_PM = Object.freeze({ cash: ['نقدًا', 'Cash'], bank: ['تحويل بنكي', 'Bank transfer'], cheque: ['شيك', 'Cheque'] });

/* نوع القيد اليدوي — كما يسمّيه المحرك (App.jsx buildAccounting: src) */
export const JE_KIND = Object.freeze({ man: { ar: 'قيد يدوي', en: 'Manual entry', badge: 'b-sky' }, open: { ar: 'قيد افتتاحي', en: 'Opening entry', badge: 'b-violet' }, vatc: { ar: 'إقفال ضريبي', en: 'VAT close', badge: 'b-amber' }, vatp: { ar: 'سداد ضريبة', en: 'VAT payment', badge: 'b-amber' }, mzs: { ar: 'مبيعات مستوردة', en: 'Imported sales', badge: 'b-dim' } });
export const jeKind = (j) => (!j ? 'man' : j.opening ? 'open' : j.vatClose ? 'vatc' : j.vatPay ? 'vatp' : j.mizanSales ? 'mzs' : 'man');
/** مجموع المدين والدائن (jeAmt القائمة = Σ المدين مقرّبًا) والتوازن */
export const jeTotals = (j) => { const L = (j && j.lines) || []; const d = r2(L.reduce((t, l) => t + (Number(l && l.debit) || 0), 0)), c = r2(L.reduce((t, l) => t + (Number(l && l.credit) || 0), 0)); return { d, c, ok: Math.abs(d - c) < 0.005 }; };
/** القيد العكسي القائم لهذا القيد (غير المرفوض) — كما في شاشة القيود اليومية */
export const jeReversalOf = (list, j) => (list || []).find(x => x && j && x.reverses === j.id && x.status !== 'rejected') || null;
/** في الشهر الحالي (YYYY-MM) */
export const inMonth = (d, td) => !!d && String(d).slice(0, 7) === String(td || '').slice(0, 7);
