/**
 * v56.267 — فاتورة المرحلة الثانية: سلسلة جهاز الإصدار (EGS) وطابور الإبلاغ — دوال نقية بلا شبكة ولا قاعدة بيانات.
 * مطفأة افتراضيًا: لا تستدعيها أي شاشة ولا أي مسار في الخادم بعد. التفعيل بمفتاح صريح org.zatcaIssue.on === true
 * في مرحلة لاحقة وبموافقة المالك، وبعد ربط التخزين على الخادم (العداد لا يُحفظ في المتصفح).
 *
 * القواعد (الدليل التقني لهيئة الزكاة والضريبة والجمارك):
 *   • العداد ICV يتزايد لكل جهاز ولا يُصفَّر ولا يُعاد استعماله — المرفوض يبقى في السلسلة ويستهلك رقمه.
 *   • PIH = تجزئة المستند السابق المختوم (أول مستند: FIRST_PIH).
 *   • ضياع الرد ⇒ يُعاد إرسال المستند نفسه برقمه نفسه، لا مستند جديد.
 *   • المبسّطة تُسلَّم فورًا وتُبلَّغ خلال 24 ساعة (تنبيه عند 20)، والضريبية لا تُسلَّم قبل الاعتماد.
 *   • المستند المختوم لا يُعدَّل ولا يُحذف؛ التصحيح بإشعار دائن أو مدين مرتبط به.
 * الحالة غير قابلة للتعديل المباشر: كل دالة تعيد نسخة جديدة.
 */
import { FIRST_PIH } from './invoice.js';

export const ALERT_HOURS = 20;
export const DEADLINE_HOURS = 24;
const FINAL = new Set(['reported', 'cleared', 'rejected']);
const err = (code, msg) => Object.assign(new Error(code + ': ' + msg), { code });
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const getDoc = (chain, uuid) => own(chain.docs, uuid) ? chain.docs[uuid] : undefined;
// معرّف المستند UUID قياسي فقط — يمنع مفاتيح مثل __proto__ ومحارف لا تصلح مفاتيح في Firestore
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const checkUuid = (u) => { if (!UUID_RE.test(String(u))) throw err('bad-uuid', 'معرّف المستند ليس UUID'); };
const checkTime = (t, what) => { if (typeof t !== 'string' || !Number.isFinite(Date.parse(t))) throw err('bad-time', what + ' ليس وقتًا صالحًا'); };

/** مفتاح التفعيل — مطفأ ما لم يكن true حرفيًا */
export const issueEnabled = (org) => !!(org && org.zatcaIssue && org.zatcaIssue.on === true);

export const newChain = (egsId) => ({ egsId: String(egsId), icv: 0, pih: FIRST_PIH, docs: {} });

/**
 * يحجز العداد والتجزئة السابقة لمستند. إعادة الطلب للمستند نفسه تعيد رقمه نفسه (existing: true).
 * يرفض حجز مستند جديد ما دام آخر محجوز لم يُختم (لا فجوة ولا تفرّع في السلسلة).
 */
export function reserve(chain, uuid) {
  checkUuid(uuid);
  const d = getDoc(chain, uuid);
  if (d) return { chain, icv: d.icv, pih: d.pih, existing: true };
  const open = Object.entries(chain.docs).find(([, x]) => x.state === 'reserved');
  if (open) throw err('pending-seal', 'المستند ' + open[0] + ' محجوز ولم يُختم بعد');
  const icv = chain.icv + 1, pih = chain.pih;
  return { chain: { ...chain, icv, docs: { ...chain.docs, [uuid]: { icv, pih, state: 'reserved' } } }, icv, pih, existing: false };
}

/** بعد التوقيع: تُثبَّت تجزئة المستند فتصير PIH للتالي. kind: simplified|standard */
export function sealDoc(chain, uuid, { hash, kind, at }) {
  const d = getDoc(chain, uuid);
  if (!d) throw err('not-reserved', 'المستند غير محجوز');
  if (d.state !== 'reserved') throw err('sealed', 'المستند مختوم سابقًا ولا يُعاد ختمه');
  if (!hash || !['simplified', 'standard'].includes(kind)) throw err('bad-seal', 'بيانات الختم ناقصة');
  checkTime(at, 'وقت الختم');
  return { ...chain, pih: hash, docs: { ...chain.docs, [uuid]: { ...d, hash, kind, sealedAt: at, state: 'queued', tries: 0 } } };
}

/** نتيجة الإرسال: REPORTED | CLEARED | REJECTED | NETWORK (لا رد) */
export function applyResult(chain, uuid, { status, at }) {
  const d = getDoc(chain, uuid);
  if (!d || d.state === 'reserved') throw err('not-sealed', 'لا يُرسل مستند غير مختوم');
  if (FINAL.has(d.state)) throw err('final', 'حالة المستند نهائية (' + d.state + ')');
  checkTime(at, 'وقت النتيجة');
  // المبسّطة تُبلَّغ (REPORTED) والضريبية تُعتمد (CLEARED) — لا يُقبل العكس
  if ((status === 'REPORTED' && d.kind !== 'simplified') || (status === 'CLEARED' && d.kind !== 'standard')) throw err('kind-mismatch', status + ' لا يناسب ' + d.kind);
  const next = { ...d, tries: (d.tries || 0) + 1, lastTry: at };
  if (status === 'NETWORK') next.state = 'queued';
  else if (status === 'REPORTED' || status === 'CLEARED' || status === 'REJECTED') { next.state = status.toLowerCase(); next.doneAt = at; }
  else throw err('bad-status', String(status));
  return { ...chain, docs: { ...chain.docs, [uuid]: next } };
}

/** الطابور: المعلّق، وما تجاوز 20 ساعة (تنبيه)، وما تجاوز 24 ساعة (متأخر) */
// الضريبية المعلّقة لا تخضع لمهلة 24 ساعة (تلك للإبلاغ)، لكنها تحجب التسليم فتظهر في «بانتظار الاعتماد» فورًا
export function queueReport(chain, now) {
  checkTime(now, 'الوقت الحالي');
  const t = Date.parse(now);
  const pending = Object.entries(chain.docs).filter(([, d]) => d.state === 'queued')
    .map(([uuid, d]) => ({ uuid, icv: d.icv, kind: d.kind, tries: d.tries || 0, ageHours: (t - Date.parse(d.sealedAt)) / 3600000 }))
    .sort((a, b) => a.icv - b.icv);
  const simp = pending.filter(p => p.kind === 'simplified');
  return { pending, alerts: simp.filter(p => p.ageHours >= ALERT_HOURS && p.ageHours < DEADLINE_HOURS), overdue: simp.filter(p => p.ageHours >= DEADLINE_HOURS),
    awaitingClearance: pending.filter(p => p.kind === 'standard') };
}

/** إلغاء حجز مسودة لم تُوقَّع قط (لم تخرج من النظام): يعود العداد والتجزئة كما كانا. لا يجوز بعد الختم. */
export function releaseDraft(chain, uuid) {
  const d = getDoc(chain, uuid);
  if (!d) throw err('not-reserved', 'المستند غير محجوز');
  if (d.state !== 'reserved') throw err('sealed', 'المستند مختوم ولا يُلغى؛ التصحيح بإشعار دائن');
  if (d.icv !== chain.icv) throw err('not-last', 'ليست آخر مسودة');
  const docs = { ...chain.docs }; delete docs[uuid];
  return { ...chain, icv: chain.icv - 1, pih: d.pih, docs };
}

/** هل يجوز تسليم المستند للعميل؟ المبسّطة بعد الختم، والضريبية بعد الاعتماد فقط */
export function deliverable(chain, uuid) {
  const d = getDoc(chain, uuid);
  if (!d || d.state === 'reserved' || d.state === 'rejected') return false;
  return d.kind === 'simplified' ? true : d.state === 'cleared';
}

/** التعديل مسموح للمسودة المحجوزة فقط */
export const canAlter = (chain, uuid) => { const d = getDoc(chain, uuid); return !d || d.state === 'reserved'; };

const vatOk = (v) => /^3\d{13}3$/.test(String(v || ''));
/** فحص المستند قبل الإصدار — يعيد قائمة نواقص بالعربية (فارغة = سليم) */
export function docProblems(d = {}) {
  const p = [];
  if (!['simplified', 'standard'].includes(d.kind)) p.push('نوع الفاتورة (ضريبية أو مبسّطة)');
  if (!['invoice', 'credit', 'debit'].includes(d.doc || 'invoice')) p.push('نوع المستند');
  if (!d.seller || !String(d.seller.name || '').trim() || !vatOk(d.seller.vat)) p.push('بيانات البائع (الاسم والرقم الضريبي)');
  const lines = Array.isArray(d.lines) ? d.lines : [];
  if (!lines.length) p.push('بند واحد على الأقل');
  const num = (v) => typeof v === 'number' ? v : (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN);
  lines.forEach((l0, i) => {
    const l = l0 && typeof l0 === 'object' ? l0 : {};
    if (!String(l.name || '').trim()) p.push('اسم البند ' + (i + 1));
    const q = num(l.qty), pr = num(l.price);
    if (!(Number.isFinite(q) && q > 0)) p.push('الكمية في البند ' + (i + 1) + ' (أكبر من صفر؛ المرتجع بإشعار دائن)');
    if (!(Number.isFinite(pr) && pr >= 0)) p.push('السعر في البند ' + (i + 1));
  });
  if (d.doc === 'credit' || d.doc === 'debit') {
    if (!String(d.refId || '').trim()) p.push('المرجع: رقم الفاتورة الأصلية');
    if (!String(d.reason || '').trim()) p.push('سبب الإشعار');
  }
  if (d.kind === 'standard') {
    const b = d.buyer || {}, a = b.address || {};
    if (!String(b.name || '').trim()) p.push('اسم المشتري');
    // المشتري المسجّل: رقمه الضريبي صحيحًا؛ غير المسجّل: معرّف آخر (سجل تجاري ونحوه) — قاعدة الهيئة BR-KSA-14/81 تُراجَع في بيئة المحاكاة
    if (b.vat ? !vatOk(b.vat) : !String(b.idValue || '').trim()) p.push('الرقم الضريبي للمشتري (أو معرّف آخر إن لم يكن مسجلًا)');
    if (!String(a.street || '').trim() || !String(a.district || '').trim() || !String(a.city || '').trim() || !/^\d{5}$/.test(String(a.postal || '')) || !/^\d{4}$/.test(String(a.building || ''))) p.push('عنوان المشتري الوطني (الشارع، المبنى، الحي، المدينة، الرمز البريدي)');
  }
  return p;
}
