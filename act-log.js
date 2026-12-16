/**
 * v56.316 — «سجل النشاط» لكل مستند: فواتير المبيعات (وإشعاراتها وتحويلاتها وتحصيلاتها) وعروض الأسعار وبطاقات العملاء والموردين.
 * قرار المالك 2026-12-15 «المبيعات والعملاء أولًا». التصميم: docs/design/ACTIVITY_LOG_SALES_DESIGN.md (الخيار (أ) وحده — حكم security-auditor).
 * مفتاح المنشأة org.actLog.sales — مُفعّل افتراضيًا منذ v56.322 بقرار المالك، ويُطفأ بـ false. لا كتابة جديدة ولا ترحيل ولا تغيير قواعد: قراءة من audit_log القائم عند فتح اللوحة فقط.
 * دوال نقية بلا React ولا Firebase (تُختبر في Node: tests/act-log-282.test.mjs). كل الأمثلة في الاختبارات وهمية.
 */
import { isQuotaErr, AUDIT_FULL } from './read-guard.js';

/* ---------- المفتاح ---------- */
/** التشغيل الافتراضي — تغييره سطر واحد بعد قرار المالك (السؤال 1 في التصميم §10). */
export const ACT_LOG_DEFAULT = true;   // v56.322: قرار المالك 2026-12-16 «يعمل للجميع فورًا» (يُطفأ بـ org.actLog.sales = false)
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
/** true مفعّل، false مطفأ، الغياب ⇒ ACT_LOG_DEFAULT (مُفعّل)؛ قيمة مشوّهة للمفتاح (actLog ليس كائنًا) ⇒ مطفأ احتياطًا */
export const actLogOn = (org) => { if (!isObj(org)) return ACT_LOG_DEFAULT; const a = org.actLog; if (a == null) return ACT_LOG_DEFAULT; if (!isObj(a)) return false;
  return a.sales === true || (a.sales === undefined && ACT_LOG_DEFAULT); };
export const actLogSet = (org, on) => ({ ...(org || {}), actLog: { ...(isObj(org && org.actLog) ? org.actLog : {}), sales: !!on } });
export const ACT_LOG_AR = 'سجل النشاط لمستندات المبيعات والعملاء';
export const ACT_LOG_HELP = 'زر «سجل النشاط» في فاتورة المبيعات وإشعاراتها وعرض السعر وبطاقة العميل/المورد: من فعل ماذا ومتى لهذا المستند وحده. قرّاء سجل التدقيق يرون إدخالاته، وغيرهم يرى ما هو مكتوب في المستند نفسه فقط. قراءة فقط — لا يغيّر أي بيانات.';

/* ---------- الثوابت ---------- */
export const AL_IN = 30;              // حد Firestore لقيم «in»
export const AL_PAGE = 50;            // صفحة واحدة
export const AL_SKEW_MS = 10 * 60000; // هامش انحراف ساعة الجهاز عن الخادم (security-auditor 5)
export const AL_TTL_MS = 10 * 60000;  // عمر ذاكرة الجلسة
export const AL_MATCH_MS = 120000;    // حدث مشتق يطابق إدخال تدقيق على المعرّف نفسه خلال دقيقتين ⇒ لا يتكرر

const tms = (x) => { const t = typeof x === 'number' ? x : Date.parse(String(x || '')); return Number.isFinite(t) ? t : 0; };
const str = (v) => (v == null ? '' : String(v));

/* ---------- المستندات المرتبطة والمعرّفات ---------- */
/** kind: 'si' (فاتورة/إشعار) | 'sq' (عرض سعر) | 'partner' — ctx: { invoices, quotes }
 *  يعيد [{ id, at, r, rel }] — rel: self | orig | note | conv | quote | inv */
export function actRelated(kind, rec, ctx) {
  const C = ctx || {}; const out = []; const seen = new Set();
  const add = (id, r, rel) => { const s = str(id).trim(); if (!s || s.length > 300 || seen.has(s)) return; seen.add(s); out.push({ id: s, at: r ? tms(r.at) : 0, r: r || null, rel }); };
  if (!rec) return out;
  const inv = Array.isArray(C.invoices) ? C.invoices.filter(Boolean) : [], qs = Array.isArray(C.quotes) ? C.quotes.filter(Boolean) : [];
  const byId = (id) => inv.find(x => x.id === id) || null;
  if (kind === 'si') {
    add(rec.id, rec, 'self');
    if (rec.refId) add(rec.refId, byId(rec.refId), 'orig');
    if (rec.convTo) add(rec.convTo, byId(rec.convTo), 'conv');
    if (rec.convFrom) add(rec.convFrom, byId(rec.convFrom), 'orig');
    inv.forEach(x => { if (x.id !== rec.id && (x.refId === rec.id || x.convFrom === rec.id || x.convTo === rec.id)) add(x.id, x, x.convFrom === rec.id ? 'conv' : 'note'); });
    qs.forEach(q => { if (q.convertedTo === rec.id) add(q.id, q, 'quote'); });
  } else if (kind === 'sq') {
    add(rec.id, rec, 'self'); if (rec.convertedTo) add(rec.convertedTo, byId(rec.convertedTo), 'inv');
  } else if (kind === 'partner') {
    // الشريك يُسجَّل بثلاث صيغ معرّف (التصميم §1): key، id، وبادئة نوعه — بلا وقت إنشاء ⇒ يُستعلم دائمًا
    add(rec.key, null, 'self'); add(rec.id, null, 'self'); if (rec.id) add((rec.type === 'supplier' ? 'sup:' : 'cust:') + rec.id, null, 'self');
  }
  return out;
}
export const actIds = (kind, rec, ctx) => actRelated(kind, rec, ctx).map(x => x.id);
/** تقسيم المعرّفات إلى دفعات ≤ 30 (حد «in») */
export function alBatches(ids, n = AL_IN) { const L = (ids || []).filter(Boolean); const out = []; for (let i = 0; i < L.length; i += n) out.push(L.slice(i, i + n)); return out; }

/* ---------- قرار المصدر (security-auditor 5) ---------- */
/** يعيد: 'derived' (غير قارئ: بلا استعلام) | 'feed' (السجل المحمّل يغطي المستند: صفر قراءات) | 'query'
 *  feed/feedWhole/feedUid من آخر جلب ناجح؛ whole = جلب كامل مكتمل وما تلاه بلا فجوة. ats = أوقات إنشاء المستندات المرتبطة (ms). */
export function alSource({ reader, feed, feedWhole, feedUid, uid, ats }) {
  if (!reader) return 'derived';
  if (!Array.isArray(feed) || feedWhole !== true || !uid || feedUid !== uid) return 'query';
  if (feed.length < AUDIT_FULL) return 'feed';   // الجلب الكامل أعاد أقل من السقف ⇒ هو السجل كله
  if (!Array.isArray(ats) || !ats.length || ats.some(t => !(Number(t) > 0))) return 'query';
  let min = Infinity; feed.forEach(x => { if (x && !x.legacy) { const t = Number(x.srvAt) || 0; if (t > 0 && t < min) min = t; } });
  if (!Number.isFinite(min)) return 'query';
  return Math.min(...ats.map(Number)) > min + AL_SKEW_MS ? 'feed' : 'query';
}

/* ---------- إدخالات سجل التدقيق ---------- */
/** مطابقة إدخالات بالمعرّفات (يفهم targetId المفصول بفاصلة أو «→» كما auditHits في ui-shell.js) */
export function alHits(audit, ids) { const S = new Set((ids || []).filter(Boolean).map(String)); if (!S.size) return [];
  return (Array.isArray(audit) ? audit : []).filter(a => a && a.targetId != null && String(a.targetId).split(/,|→/).some(x => S.has(x.trim()))); }
/** صف عرض من إدخال تدقيق — المنفّذ من البريد والدور الموثّقين بالقواعد (security-auditor 10)، لا من userName */
export function alAuditRow(a, i) {
  const legacy = !!a.legacy; const em = str(a.email).slice(0, 120);
  return { k: 'a' + (a.id || i), at: tms(a.at || a.timestamp), who: legacy && (!em || em === 'legacy') ? '' : em, role: str(a.userRole || a.role).slice(0, 40), legacy,
    ar: str(a.title).slice(0, 200), en: str(a.title).slice(0, 200), details: str(a.details).slice(0, 1000), tid: str(a.targetId), src: 'audit', kind: str(a.actionType) || 'audit' };
}
/** تحويل مستند Firestore إلى إدخال بشكل auditFetch نفسه (+ srvAt للترقيم و_s للمؤشر) */
export function alDocRow(x) {
  const d = (x && x.data && x.data()) || {}; const ms = d.at && d.at.toMillis ? d.at.toMillis() : 0;
  const at = d.legacy && d.origAt ? (Date.parse(d.origAt) || ms) : ms;
  const row = { id: x.id, srvAt: ms, at, email: str(d.email), role: str(d.role), userRole: str(d.role), actionType: str(d.actionType), targetType: str(d.targetType), targetId: str(d.targetId),
    title: str(d.title), details: str(d.details), legacy: !!d.legacy };
  Object.defineProperty(row, '_s', { value: x, enumerable: false });   // مؤشر startAfter — لا يُنسخ ولا يُعرض
  return row;
}

/* ---------- الترقيم مع التقسيم (security-auditor 7) ---------- */
/** batches: [{ docs: [row…] (بترتيب الخادم: srvAt تنازليًا), skip }] ؛ prev: { cursors, done } من الصفحة السابقة.
 *  يدمج ويأخذ أول limit بترتيب الخادم؛ مؤشر كل دفعة = آخر ما استُهلك منها؛ ما لم يُعرض يُعاد جلبه في الصفحة التالية. */
const srvCmp = (x, y) => (Number(y.srvAt) || 0) - (Number(x.srvAt) || 0) || (str(y.id) < str(x.id) ? -1 : str(y.id) > str(x.id) ? 1 : 0);
export function alMergePage(batches, limit = AL_PAGE, prev) {
  const B = batches || []; const P = prev || {};
  const all = []; B.forEach((b, bi) => ((b && b.docs) || []).forEach(d => d && all.push({ d, bi })));
  all.sort((x, y) => srvCmp(x.d, y.d));
  const cursors = B.map((_, i) => (P.cursors && P.cursors[i]) || null), used = B.map(() => 0), seen = new Set(), rows = [];
  for (const it of all) { if (rows.length >= limit) break; used[it.bi]++; cursors[it.bi] = it.d; if (seen.has(it.d.id)) continue; seen.add(it.d.id); rows.push(it.d); }
  const done = B.map((b, i) => !!(P.done && P.done[i]) || (!!b && !b.skip && ((b.docs || []).length < limit) && used[i] === (b.docs || []).length));
  return { rows, cursors, done, more: done.some(x => !x) };
}
/** ترتيب العرض: وقت العملية (origAt للمرحّلة كما auditFetch)، الأحدث أولًا */
export const alSortView = (rows) => (rows || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0) || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));

/* ---------- الجلب (security-auditor 4) — نمط أخطاء auditFetch حرفيًا ---------- */
const isDenied = (e) => !!e && (e.code === 'permission-denied' || e.code === 'PERMISSION_DENIED');
/** f: وحدة firestore ({ db, collection, query, where, orderBy, limit, startAfter, getDocs }).
 *  يعيد صفحة { rows, cursors, done, more } | { denied: true } (رفض القواعد) | null (فهرس غير منشور failed-precondition، مهلة، شبكة، حصة).
 *  لا إعادة محاولة تلقائية؛ الحصة تُسجَّل فقط عند resource-exhausted. */
export async function alFetchCore(f, ids, prev, opt) {
  const O = opt || {}; const lim = O.limit || AL_PAGE; const tmo = O.timeout || ((p) => p);
  const B = alBatches(ids);
  if (!B.length) return { rows: [], cursors: [], done: [], more: false };
  try {
    const res = [];
    for (let i = 0; i < B.length; i++) {
      if (prev && prev.done && prev.done[i]) { res.push({ docs: [], skip: true }); continue; }
      const cur = prev && prev.cursors && prev.cursors[i];
      const parts = [f.where('targetId', 'in', B[i]), f.orderBy('at', 'desc')];
      if (cur && cur._s) parts.push(f.startAfter(cur._s));
      parts.push(f.limit(lim));
      const s = await tmo(f.getDocs(f.query(f.collection(f.db, 'audit_log'), ...parts)));
      if (O.meter) O.meter(Math.max(1, (s.docs || []).length));
      res.push({ docs: (s.docs || []).map(alDocRow) });
    }
    return alMergePage(res, lim, prev);
  } catch (e) {
    if (isQuotaErr(e) && O.noteQuota) O.noteQuota(e);
    return isDenied(e) ? { denied: true } : null;
  }
}

/* ---------- ذاكرة الجلسة (security-auditor 8) ---------- */
const CACHE = new Map();
/** المفتاح يحمل معرّف المستخدم + المعرّفات مرتبة */
export const alCacheKey = (uid, ids) => str(uid).slice(0, 120) + '|' + (ids || []).map(String).slice().sort().join(',');
export function alCacheGet(key, now = Date.now()) { const v = CACHE.get(key); if (!v) return null; if (now - v.t > AL_TTL_MS) { CACHE.delete(key); return null; } return v.v; }
export function alCachePut(key, v, now = Date.now()) { CACHE.set(key, { t: now, v }); if (CACHE.size > 60) CACHE.delete(CACHE.keys().next().value); }
/** يُستدعى عند الخروج أو تبديل الحساب أو أي حفظ من الجهاز */
export function alCacheClear() { CACHE.clear(); }
export const alCacheSize = () => CACHE.size;

/* ---------- السجل المحمّل في الذاكرة (يضبطه App من auditPoller) ---------- */
let FEED = { feed: null, whole: false, uid: '' };
export function alFeedSet(feed, whole, uid) { FEED = { feed: Array.isArray(feed) ? feed : null, whole: whole === true && Array.isArray(feed), uid: str(uid) }; }
export const alFeedGet = () => FEED;
/* الجالب: يسجّله App.jsx (auditFetchFor) — بلا تسجيل ⇒ لا جلب (يُعامَل كوضع محلي) */
let FETCH = null;
export function alSetFetcher(fn) { FETCH = typeof fn === 'function' ? fn : null; }
export const alFetcher = () => FETCH;

/* ---------- الأحداث المشتقة من المستند نفسه (security-auditor 8: حقول ظاهرة أصلًا فقط) ---------- */
const ev = (k, at, who, ar, en, kind, tid, x) => ({ k, at: tms(at), who: str(who).slice(0, 120), ar, en, src: 'rec', kind, tid: str(tid), ...(x || {}) });
const siName = (r) => r.kind === 'credit' ? ['الإشعار الدائن', 'credit note'] : r.kind === 'debit' ? ['الإشعار المدين', 'debit note'] : r.convFrom ? ['الفاتورة الضريبية', 'tax invoice'] : ['الفاتورة', 'invoice'];
/** money: دالة تنسيق المبلغ (اختيارية) */
export function actDerived(kind, rec, ctx, money) {
  if (!rec) return []; const M = money || ((n) => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2)); const out = [];
  if (kind === 'si') {
    const rel = actRelated('si', rec, ctx);
    rel.forEach(({ r, rel: k }) => {
      if (!r || k === 'quote') return;
      const [ar, en] = siName(r); const no = str(r.no);
      const tid = r.convTo ? str(r.refId) : r.convFrom ? str(r.convFrom) : str(r.id);   // التحويل يُسجَّل على الأصل (SalesInvoices.jsx saveCv)
      if (r.by || r.at) out.push(ev('c:' + r.id, r.at, r.by, 'أصدر ' + ar + ' ' + no + (r.reason && r.kind !== 'invoice' ? ' — ' + str(r.reason).slice(0, 120) : ''),
        'Issued ' + en + ' ' + no + (r.reason && r.kind !== 'invoice' ? ' — ' + str(r.reason).slice(0, 120) : ''), 'create', tid, { no }));
      if (r.kind !== 'credit') (Array.isArray(r.receipts) ? r.receipts : []).forEach((p, i) => { if (!p) return;
        out.push(ev('r:' + r.id + ':' + (p.id || i), p.at || p.date, p.by, 'حصّل ' + M(p.amount) + ' على ' + no, 'Collected ' + M(p.amount) + ' on ' + no, 'pay', r.id, { amt: M(p.amount), no })); });
    });
    rel.filter(x => x.rel === 'quote' && x.r).forEach(({ r: q }) => out.push(ev('q:' + q.id, q.convertedAt, '', 'نشأت الفاتورة من عرض السعر ' + str(q.no), 'Invoice created from quote ' + str(q.no), 'link', '', { no: str(q.no) })));
  } else if (kind === 'sq') {
    const no = str(rec.no);
    if (rec.by || rec.at) out.push(ev('c:' + rec.id, rec.at, rec.by, 'أنشأ عرض السعر ' + no, 'Created quote ' + no, 'create', rec.id, { no }));
    if (rec.sentAt) out.push(ev('s:' + rec.id, rec.sentAt, '', 'أُرسل العرض للعميل', 'Quote sent to the customer', 'update', rec.id));
    if (rec.acceptedAt) out.push(ev('a:' + rec.id, rec.acceptedAt, '', 'قَبِل العميل العرض', 'Customer accepted the quote', 'update', rec.id));
    if (rec.rejectedAt) out.push(ev('j:' + rec.id, rec.rejectedAt, '', 'رفض العميل العرض', 'Customer rejected the quote', 'update', rec.id));
    if (rec.convertedTo) out.push(ev('v:' + rec.id, rec.convertedAt, '', 'حُوّل إلى الفاتورة ' + str(rec.convertedNo), 'Converted to invoice ' + str(rec.convertedNo), 'link', '', { no: str(rec.convertedNo) }));
  }
  // partner: البطاقة بلا حقول من/متى (Partners.jsx) ⇒ لا أحداث مشتقة (سؤال المالك 3)
  return out;
}
/** دمج: إدخالات التدقيق + المشتقة، وحدث مشتق له إدخال تدقيق على المعرّف نفسه خلال دقيقتين لا يتكرر */
export function alCombine(auditRows, derived) {
  const A = auditRows || [];
  const D = (derived || []).filter(e => !(e.tid && e.at && A.some(a => a.tid && String(a.tid).split(/,|→/).some(t => t.trim() === e.tid) && Math.abs((a.at || 0) - e.at) <= AL_MATCH_MS)));
  return alSortView([...A, ...D]);
}
