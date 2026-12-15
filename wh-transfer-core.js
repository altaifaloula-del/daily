/* v56.265 — دورة التحويل بين المستودعات: «الطلب المتبقي» والتحويلات المتأخرة (مقارنة Odoo — docs/design/INV_ODOO_COMPARE_265.md)
   دوال نقية بلا React — تُختبر في tests/wh-transfer-265.test.mjs.
   • المفتاح org.whCfg غير موجود = كل شيء مطفأ كما كان (قاعدة المالك: الجديد معطّل افتراضيًا).
   • whCfg.backorder: عند صرف المركز لطلب فرع بأقل من المطلوب يُنشأ «طلب متبقٍّ» بحالة «مطلوب» بالباقي.
     لا حركة مخزون ولا قيد: حالة «مطلوب» لا يقرؤها stockByWh ولا قيود الجرد المستمر (تقرأ «في الطريق» و«مُستلم» فقط).
   • whCfg.lateDays (0 = مطفأ): تحويل في الطريق أو طلب لم يُصرف مضى عليه أكثر من N يوم تقويمي بتوقيت الرياض = «متأخر».
   شروط المجلس (المحاسب الأول + المراقب المالي 2026-12-15): معرّف ثابت للمتبقي يمنع التكرار، يُحسب من الكميات قبل حذف
   الأسطر الصفرية، ترقيم -BO1/-BO2، backOf يشير للطلب الأول، at جديد ووقت الطلب الأصلي في reqAt، b2b الصادرة لا تُعدّ مرتين. */

const q3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
export const WH_LATE_MAX = 60;

/** إعدادات دورة التحويل — كلها مطفأة عند غياب المفتاح */
export function whCfgOf(org) {
  const c = (org && org.whCfg) || {};
  const d = Math.floor(Number(c.lateDays) || 0);
  return { backorder: c.backorder === true, lateDays: d > 0 ? Math.min(d, WH_LATE_MAX) : 0 };
}

/** الباقي لكل صنف = مجموع المطلوب − مجموع المصروف (تجميع بالصنف: يتحمّل أسطرًا مكررة أو مضافة عند الصرف) */
export function trfRemainder(origLines, sentLines) {
  const req = new Map(), sent = new Map();
  (origLines || []).forEach(l => { if (l && l.itemId) req.set(l.itemId, q3((req.get(l.itemId) || 0) + (Number(l.qtyReq) || 0))); });
  (sentLines || []).forEach(l => { if (l && l.itemId) sent.set(l.itemId, q3((sent.get(l.itemId) || 0) + Math.max(0, Number(l.qtySent) || 0))); });
  const out = [];
  req.forEach((q, itemId) => { const r = q3(q - (sent.get(itemId) || 0)); if (r > 0.0005) out.push({ itemId, qtyReq: r, qtySent: 0, qtyRecv: 0 }); });
  return out;
}

/** سجل «الطلب المتبقي» لطلب يُصرف الآن — أو null إن لم يبقَ شيء أو لم يكن الطلب «مطلوبًا».
 *  المعرّف ثابت (id الأصل + '-bo') فلا يتكرر عند النقر المزدوج أو إعادة المحاولة. */
export function trfBackorder(orig, sentLines, { at, by } = {}) {
  if (!orig || orig.status !== 'requested' || orig.kind) return null;   // طلبات الفرع من الرئيسي فقط (لا فرع←فرع ولا إرجاع)
  const lines = trfRemainder(orig.lines, sentLines);
  if (!lines.length) return null;
  const seq = (Number(orig.boSeq) || 0) + 1;
  const root = orig.boRoot || orig.no || orig.id;
  return {
    id: orig.id + '-bo', no: root + '-BO' + seq, boRoot: root, boSeq: seq,
    backOf: orig.backOf || orig.id, backFrom: orig.id,
    fromWh: orig.fromWh, toWh: orig.toWh, branchId: orig.branchId,
    lines, status: 'requested', requestedBy: orig.requestedBy || '', reqAt: orig.reqAt || orig.at || '',
    at: at || new Date().toISOString(), boBy: by || '',
    ...(orig.note ? { note: orig.note } : {}),
  };
}

/** يدمج الصرف والمتبقي في قائمة التحويلات (داخل mutator الحفظ نفسه):
 *  يصرف الأصل إن كان «مطلوبًا»، ويضيف المتبقي إن طُلب ولم يوجد سجل بالمعرّف نفسه، ويُعلِّم boSkipped إن أُسقط الباقي عمدًا. */
export function trfApplySend(list, id, sentLines, stamp, { backorder = false, keep = true, at, by } = {}) {
  const arr = list || [];
  const orig = arr.find(t => t && t.id === id);
  if (!orig || orig.status !== 'requested') return { list: arr, bo: null, skipped: false };
  const bo = backorder ? trfBackorder(orig, sentLines, { at, by }) : null;
  const skipped = !!bo && !keep;
  const sent = arr.map(t => t.id === id && t.status === 'requested' ? { ...t, lines: sentLines.filter(l => (Number(l.qtySent) || 0) > 0), ...stamp, ...(skipped ? { boSkipped: true } : {}) } : t);
  if (!bo || skipped || sent.some(t => t && t.id === bo.id)) return { list: sent, bo: null, skipped };
  return { list: [bo, ...sent], bo, skipped: false };
}

/** يوم تقويمي بتوقيت الرياض (UTC+3 بلا توقيت صيفي): وقت بمنطقة يُحوَّل، ونص تاريخ فقط يؤخذ كما هو */
export function riyadhDay(at) {
  const s = String(at || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (!/(Z|[+-]\d\d:?\d\d)$/i.test(s)) return s.slice(0, 10);
  const t = Date.parse(s); if (Number.isNaN(t)) return s.slice(0, 10);
  return new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
}
export const riyadhToday = (now = Date.now()) => new Date(now + 3 * 3600e3).toISOString().slice(0, 10);
const dayDiff = (a, b) => { const x = Date.parse(a + 'T00:00:00Z'), y = Date.parse(b + 'T00:00:00Z'); return Number.isNaN(x) || Number.isNaN(y) ? 0 : Math.round((y - x) / 864e5); };

/** حالة التأخر: 'recv' (في الطريق ولم يُستلم) · 'send' (مطلوب/بانتظار الاعتماد ولم يُصرف) · '' (غير متأخر أو الميزة مطفأة).
 *  فرع←فرع: الصادرة «b2b» بعد اعتمادها لا تُعدّ (تُعدّ نسختها الواردة b2b-in)، والواردة لا تُعدّ في «الصرف». */
export function trfLate(t, todayR, days) {
  if (!t || !(days > 0)) return '';
  if (t.status === 'sent') {
    if (t.kind === 'b2b') return '';
    const d = String(t.sentDate || '').slice(0, 10) || riyadhDay(t.sentAt || t.approvedAt || t.at);
    return d && dayDiff(d, todayR) > days ? 'recv' : '';
  }
  if (t.status === 'requested' || t.status === 'proposed') {
    if (t.kind === 'b2b-in') return '';
    const d = riyadhDay(t.at);
    return d && dayDiff(d, todayR) > days ? 'send' : '';
  }
  return '';
}
/** عمر التحويل بالأيام منذ الصرف (أو الطلب) — للعرض */
export function trfAgeDays(t, todayR) {
  const d = t && t.status === 'sent' ? (String(t.sentDate || '').slice(0, 10) || riyadhDay(t.sentAt || t.at)) : riyadhDay(t && t.at);
  return d ? Math.max(0, dayDiff(d, todayR)) : 0;
}

/** ملخص المتأخر: العدد في كل حالة وقيمة المتأخر في الطريق بتكلفة لحظة الصرف (unitAt(t, i) — مطابقة لما رُحِّل في 1609).
 *  للعرض فقط — لا يُرحَّل شيء. */
export function trfLateSummary(transfers, todayR, days, unitAt) {
  const out = { recv: 0, send: 0, recvVal: 0, ids: [] };
  if (!(days > 0)) return out;
  (transfers || []).forEach(t => {
    const k = trfLate(t, todayR, days); if (!k) return;
    out[k]++; out.ids.push(t.id);
    // تقريب كل تحويل لهللتين كما في قيده (stx/srx)، ثم الجمع — فيطابق المعروض ما رُحِّل
    if (k === 'recv' && typeof unitAt === 'function') out.recvVal += Math.round((t.lines || []).reduce((s, l, i) => s + (Number(l.qtySent) || 0) * (Number(unitAt(t, i)) || 0), 0) * 100) / 100;
  });
  out.recvVal = Math.round(out.recvVal * 100) / 100;
  return out;
}

/* v56.272 — قرار المالك (2026-12-15): «السماح للكمية بالسالب» — صرف تحويل من المستودع الرئيسي قبل إدخال فاتورة المورد.
   • مطفأ افتراضيًا: org.whCfg.negTransfer === true، ولا يعمل مع طريقة FIFO (رئيس المحاسبين ومحاسب التكاليف: طبقات FIFO لا تُصحَّح).
   • من المركز فقط، وبسبب مكتوب إلزامي يُحفظ على التحويل (negOk) ويظهر في سجل التدقيق.
   • الحارس المركزي للرصيد السالب يبقى كما هو لكل شيء آخر: يُستثنى فقط الصنف الذي يصرفه هذا الحفظ نفسه بتحويل موسوم من مستودعه المصدر.
   • التكلفة: بالمتوسط المرجّح القائم لحظة الصرف (أو تكلفة الصنف إن لم يوجد)، وحين تُدخل فاتورة الشراء يُعاد حساب المتوسط على مستوى المنشأة
     فيتطابق إجمالي المخزون في الأستاذ مع تقييمه؛ والرصيد السالب القائم يظهر في التنبيه وفي فحص الإقفال (المخزون مقابل التقييم). */
export const negTrfOn = (org, method) => !!(org && org.whCfg && org.whCfg.negTransfer === true) && method !== 'fifo';

/** المستثنى من الحارس في هذا الحفظ: Map «مستودع|صنف» ← الكمية المصروفة بتحويلات موسومة negOk صارت «في الطريق» في هذا الحفظ.
 *  من الرئيسي وحده، ولما ذكره الوسم من أصناف وحده، ومن حالة لم تُصرف قبلها (لا «في الطريق» ولا «مستلم» ولا «ملغى»)؛ والحارس يقارن النقص بهذه الكمية. */
export function negTrfExempt(beforeT, afterT) {
  const was = new Map((beforeT || []).map(t => [t && t.id, t && t.status]));
  const ex = new Map();
  (afterT || []).forEach(t => {
    if (!t || !t.negOk || !Array.isArray(t.negOk.items) || t.status !== 'sent' || t.kind) return;
    const w = was.get(t.id); if (w === 'sent' || w === 'received' || w === 'cancelled' || w === 'rejected') return;
    if ((t.fromWh || 'wh-main') !== 'wh-main') return;
    const ids = new Set(t.negOk.items);
    (t.lines || []).forEach(l => { if (!l || !ids.has(l.itemId)) return; const k = 'wh-main|' + l.itemId; ex.set(k, q3((ex.get(k) || 0) + Math.max(0, Number(l.qtySent) || 0))); });
  });
  return ex;
}

/** الأصناف التي يتجاوز صرفها رصيد المصدر: [{ itemId, have, send, short }] */
export function negTrfShort(lines, have) {
  const need = {};
  (lines || []).forEach(l => { if (l && l.itemId) need[l.itemId] = q3((need[l.itemId] || 0) + Math.max(0, Number(l.qtySent) || 0)); });
  return Object.entries(need).map(([itemId, send]) => { const h = q3((have || {})[itemId] || 0); return { itemId, have: h, send, short: q3(send - Math.max(0, h)) }; })
    .filter(x => x.send > x.have + 0.0005);
}
