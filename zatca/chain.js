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

/** مفتاح التفعيل — مطفأ ما لم يكن true حرفيًا */
export const issueEnabled = (org) => !!(org && org.zatcaIssue && org.zatcaIssue.on === true);

export const newChain = (egsId) => ({ egsId: String(egsId), icv: 0, pih: FIRST_PIH, docs: {} });

/**
 * يحجز العداد والتجزئة السابقة لمستند. إعادة الطلب للمستند نفسه تعيد رقمه نفسه (existing: true).
 * يرفض حجز مستند جديد ما دام آخر محجوز لم يُختم (لا فجوة ولا تفرّع في السلسلة).
 */
export function reserve(chain, uuid) {
  const d = chain.docs[uuid];
  if (d) return { chain, icv: d.icv, pih: d.pih, existing: true };
  const open = Object.entries(chain.docs).find(([, x]) => x.state === 'reserved');
  if (open) throw err('pending-seal', 'المستند ' + open[0] + ' محجوز ولم يُختم بعد');
  const icv = chain.icv + 1, pih = chain.pih;
  return { chain: { ...chain, icv, docs: { ...chain.docs, [uuid]: { icv, pih, state: 'reserved' } } }, icv, pih, existing: false };
}

/** بعد التوقيع: تُثبَّت تجزئة المستند فتصير PIH للتالي. kind: simplified|standard */
export function sealDoc(chain, uuid, { hash, kind, at }) {
  const d = chain.docs[uuid];
  if (!d) throw err('not-reserved', 'المستند غير محجوز');
  if (d.state !== 'reserved') throw err('sealed', 'المستند مختوم سابقًا ولا يُعاد ختمه');
  if (!hash || !['simplified', 'standard'].includes(kind) || !at) throw err('bad-seal', 'بيانات الختم ناقصة');
  return { ...chain, pih: hash, docs: { ...chain.docs, [uuid]: { ...d, hash, kind, sealedAt: at, state: 'queued', tries: 0 } } };
}

/** نتيجة الإرسال: REPORTED | CLEARED | REJECTED | NETWORK (لا رد) */
export function applyResult(chain, uuid, { status, at }) {
  const d = chain.docs[uuid];
  if (!d || d.state === 'reserved') throw err('not-sealed', 'لا يُرسل مستند غير مختوم');
  if (FINAL.has(d.state)) throw err('final', 'حالة المستند نهائية (' + d.state + ')');
  const next = { ...d, tries: (d.tries || 0) + 1, lastTry: at };
  if (status === 'NETWORK') next.state = 'queued';
  else if (status === 'REPORTED' || status === 'CLEARED' || status === 'REJECTED') { next.state = status.toLowerCase(); next.doneAt = at; }
  else throw err('bad-status', String(status));
  return { ...chain, docs: { ...chain.docs, [uuid]: next } };
}

/** الطابور: المعلّق، وما تجاوز 20 ساعة (تنبيه)، وما تجاوز 24 ساعة (متأخر) */
export function queueReport(chain, now) {
  const t = Date.parse(now);
  const pending = Object.entries(chain.docs).filter(([, d]) => d.state === 'queued')
    .map(([uuid, d]) => ({ uuid, icv: d.icv, kind: d.kind, tries: d.tries || 0, ageHours: (t - Date.parse(d.sealedAt)) / 3600000 }))
    .sort((a, b) => a.icv - b.icv);
  return { pending, alerts: pending.filter(p => p.ageHours >= ALERT_HOURS && p.ageHours < DEADLINE_HOURS), overdue: pending.filter(p => p.ageHours >= DEADLINE_HOURS) };
}

/** هل يجوز تسليم المستند للعميل؟ المبسّطة بعد الختم، والضريبية بعد الاعتماد فقط */
export function deliverable(chain, uuid) {
  const d = chain.docs[uuid];
  if (!d || d.state === 'reserved' || d.state === 'rejected') return false;
  return d.kind === 'simplified' ? true : d.state === 'cleared';
}

/** التعديل مسموح للمسودة المحجوزة فقط */
export const canAlter = (chain, uuid) => { const d = chain.docs[uuid]; return !d || d.state === 'reserved'; };

const vatOk = (v) => /^3\d{13}3$/.test(String(v || ''));
/** فحص المستند قبل الإصدار — يعيد قائمة نواقص بالعربية (فارغة = سليم) */
export function docProblems(d = {}) {
  const p = [];
  if (!['simplified', 'standard'].includes(d.kind)) p.push('نوع الفاتورة (ضريبية أو مبسّطة)');
  if (!['invoice', 'credit', 'debit'].includes(d.doc || 'invoice')) p.push('نوع المستند');
  if (!d.seller || !String(d.seller.name || '').trim() || !vatOk(d.seller.vat)) p.push('بيانات البائع (الاسم والرقم الضريبي)');
  const lines = Array.isArray(d.lines) ? d.lines : [];
  if (!lines.length) p.push('بند واحد على الأقل');
  lines.forEach((l, i) => {
    if (!String(l.name || '').trim()) p.push('اسم البند ' + (i + 1));
    if (!(Number(l.qty) > 0)) p.push('الكمية في البند ' + (i + 1) + ' (أكبر من صفر؛ المرتجع بإشعار دائن)');
    if (!(Number(l.price) >= 0)) p.push('السعر في البند ' + (i + 1));
  });
  if (d.doc === 'credit' || d.doc === 'debit') {
    if (!String(d.refId || '').trim()) p.push('المرجع: رقم الفاتورة الأصلية');
    if (!String(d.reason || '').trim()) p.push('سبب الإشعار');
  }
  if (d.kind === 'standard') {
    const b = d.buyer || {}, a = b.address || {};
    if (!String(b.name || '').trim()) p.push('اسم المشتري');
    if (!vatOk(b.vat)) p.push('الرقم الضريبي للمشتري');
    if (!String(a.street || '').trim() || !String(a.city || '').trim() || !/^\d{5}$/.test(String(a.postal || '')) || !/^\d{4}$/.test(String(a.building || ''))) p.push('عنوان المشتري الوطني (الشارع، المبنى، المدينة، الرمز البريدي)');
  }
  return p;
}
