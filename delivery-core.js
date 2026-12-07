/**
 * v56.120 — MUKTASAB Delivery Intelligence (P02، الجزء النقي) — دوال نقية بلا اعتماديات ولا كتابة بيانات.
 * • المبالغ كلها هللات صحيحة؛ النسب أجزاء من المليون (ppm): 8% = 80000، 2.875% = 28750.
 * • لا ثوابت للنسب ولا للضريبة: كلها معلمات. ضريبة القيمة المضافة تُقرأ من جدول بتاريخ سريان (vatRateAt).
 * • لا اتصال بـ buildAccounting ولا بالقواعد ولا بالإنتاج. الميزة معطّلة افتراضيًا (org.deliveryIntel) ولا تُستدعى من الواجهة بعد.
 * • قرارات المالك 2026-12-07: أصيل · أساس عمولة قبل الضريبة (غير مثبت لكيتا) · تسامح 1.00 ر.س تنبيه فقط · تقريب مطابق للتطبيق.
 */

const PPM = 1000000;
const isInt = Number.isSafeInteger;

/** نص مبلغ → هللات. يرفض أكثر من منزلتين، والنص غير الرقمي، وصيغة العلمي. لا حساب عشري عائم */
export function toHalalas(v) {
  const s = String(v == null ? '' : v).trim().replace(/٫/g, '.');
  if (s === '') return 0;
  const m = /^(-)?(\d+)(?:\.(\d*))?$/.exec(s);
  if (!m) throw new Error('مبلغ غير رقمي: ' + s);
  const frac = m[3] || '';
  if (/[1-9]/.test(frac.slice(2))) throw new Error('أكثر من منزلتين عشريتين: ' + s);
  const n = Number(m[2]) * 100 + Number((frac + '00').slice(0, 2));
  if (!isInt(n)) throw new Error('مبلغ خارج الحد الآمن: ' + s);
  return m[1] ? -n : n;
}

/** نص نسبة («8%» أو «2.87500%») → ppm صحيحة. يرفض ما لا ينتج عددًا صحيحًا من ppm */
export function parseRatePpm(v) {
  const s = String(v == null ? '' : v).trim().replace('%', '').trim();
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new Error('نسبة غير صالحة: ' + v);
  const frac = (m[2] || '').padEnd(4, '0');
  if (/[1-9]/.test(frac.slice(4))) throw new Error('نسبة أدق من 4 منازل: ' + v);
  return Number(m[1]) * 10000 + Number(frac.slice(0, 4));
}

/** قسمة صحيحة مقرّبة نصف للأعلى (بعيدًا عن الصفر للسالب) */
export function divRound(num, den) {
  if (!isInt(num) || !isInt(den) || den <= 0) throw new Error('قسمة غير صالحة');
  const a = Math.abs(num), q = Math.floor(a / den), r = a - q * den;
  const res = q + (r * 2 >= den ? 1 : 0);
  return num < 0 ? -res : res;
}
/** مبلغ × نسبة ppm بتقريب نصف للأعلى */
export const mulPpm = (amountH, ppm) => divRound(amountH * ppm, PPM);

/** نسبة الضريبة السارية بتاريخ ISO من جدول [{from:'YYYY-MM-DD', ppm}] — لا قيمة افتراضية */
export function vatRateAt(schedule, dateISO) {
  const s = (schedule || []).filter(x => x && x.from <= dateISO).sort((a, b) => (a.from < b.from ? 1 : -1));
  if (!s.length) throw new Error('لا نسبة ضريبة سارية بتاريخ ' + dateISO + ' — اضبط الجدول');
  return s[0].ppm;
}

/** فصل ضريبة من مبلغ شامل: الضريبة = المبلغ × نسبة ÷ (1+نسبة) */
export function splitVatInclusive(grossH, vatPpm) {
  const vat = divRound(grossH * vatPpm, PPM + vatPpm);
  return { netH: grossH - vat, vatH: vat };
}
/** إضافة ضريبة على مبلغ قبل الضريبة */
export const addVat = (netH, vatPpm) => ({ netH, vatH: mulPpm(netH, vatPpm), grossH: netH + mulPpm(netH, vatPpm) });

/** ضريبة رسوم/عمولة: 'yes' ← مدخلات، 'no' ← تكلفة، 'unknown' ← لا أثر (معلّقة) */
export function feeVatTreatment(vatH, recoverable) {
  if (recoverable === 'yes') return { inputVatH: vatH, costVatH: 0, pending: false };
  if (recoverable === 'no') return { inputVatH: 0, costVatH: vatH, pending: false };
  return { inputVatH: 0, costVatH: 0, pending: true };
}

/** أساس العمولة لكيتا (مثبت على العينة): سعر الصنف + دعم التوصيل الممول من المطعم (يُمرَّر بإشارته: سالب) */
export const commissionBaseH = (itemPriceH, merchantFundedDeliverySubsidyH) => itemPriceH + merchantFundedDeliverySubsidyH;

/**
 * مكونات عمولة الطلب. الحد الأدنى يُطبَّق على (زيارات + لوجستية) فقط، ورسوم المسافة والاستلام تُضاف فوقه.
 * الإجمالي مرجع والمكونات تفصيل: لا يُجمعان معًا أبدًا.
 */
export function commissionComponents({ baseH, trafficPpm, logisticsPpm, minFeeH = 0, distanceH = 0, pickupH = 0 }) {
  const traffic = mulPpm(baseH, trafficPpm), logistics = mulPpm(baseH, logisticsPpm);
  const sum = traffic + logistics;
  const minTopUp = Math.max(0, minFeeH - sum);
  return { traffic, logistics, minTopUp, distance: distanceH, pickup: pickupH, totalH: sum + minTopUp + distanceH + pickupH };
}
/** اتساق: إجمالي معلن مقابل مكوناته — يعيد الفرق (0 = متسق) */
export const commissionMismatchH = (declaredTotalH, comp) => declaredTotalH - comp.totalH;

/** تصنيف فرق التحويل. التسامح تنبيه فقط: لا إغلاق تلقائي لأي فرق */
export function classifyDiff(expectedH, receivedH, toleranceH) {
  const diffH = receivedH - expectedH;
  if (diffH === 0) return { state: 'MATCHED', diffH, withinTolerance: true, autoClose: false };
  const within = Math.abs(diffH) <= toleranceH;
  return { state: within ? 'PENDING_REVIEW' : (diffH < 0 ? 'UNDERPAID' : 'OVERPAID'), diffH, withinTolerance: within, autoClose: false };
}

/** مفتاح الطلب: منصة + متجر + رقم الطلب (نص) + نوع المعاملة. رقم طلب مقرّب ← خطأ */
export function orderKey({ platformId, storeExtId, orderNo, txnType }) {
  // رقم عددي خارج المدى الآمن يُقرَّب قبل وصوله هنا ← يُرفض (قد يتطابق طلبان مختلفان). المطلوب نص.
  if (typeof orderNo === 'number' && !Number.isSafeInteger(orderNo)) throw new Error('رقم طلب عددي خارج المدى الآمن — يُقرأ نصًا');
  const o = String(orderNo == null ? '' : orderNo).trim();
  if (!o) throw new Error('لا رقم طلب — يُصنَّف بند غير طلب');
  if (/^\d+\.0+$/.test(o) || /[eE][+-]?\d/.test(o)) throw new Error('رقم طلب مقرّب أو بصيغة علمية');
  return [platformId, storeExtId, o, txnType].map(x => String(x == null ? '' : x).trim()).join('|');
}

/** مسودات قيود الأصيل: مبيعات (ذمة بالإجمالي) ← عمولة ← تحصيل. الحسابات تُمرَّر؛ لا ترحيل */
export function draftEntries({ netSalesH, outputVatH, commissionNetH, commissionVatH, recoverable, accounts: a }) {
  const sale = [{ acc: a.receivable, dr: netSalesH + outputVatH, cr: 0 }, { acc: a.revenue, dr: 0, cr: netSalesH }, { acc: a.outputVat, dr: 0, cr: outputVatH }];
  const t = feeVatTreatment(commissionVatH, recoverable);
  if (t.pending) return { error: 'ضريبة العمولة غير محددة الاسترداد — لا قيد عمولة', sale: finalize(sale) };
  const commission = [{ acc: a.commissionExpense, dr: commissionNetH + t.costVatH, cr: 0 }, ...(t.inputVatH ? [{ acc: a.inputVat, dr: t.inputVatH, cr: 0 }] : []),
    { acc: a.receivable, dr: 0, cr: commissionNetH + commissionVatH }];
  const netTransferH = netSalesH + outputVatH - commissionNetH - commissionVatH;
  const collection = [{ acc: a.bank, dr: netTransferH, cr: 0 }, { acc: a.receivable, dr: 0, cr: netTransferH }];
  return { sale: finalize(sale), commission: finalize(commission), collection: finalize(collection), netTransferH };
}
function finalize(lines) {
  const dr = lines.reduce((s, l) => s + l.dr, 0), cr = lines.reduce((s, l) => s + l.cr, 0);
  return { lines, drH: dr, crH: cr, balanced: dr === cr && dr > 0 };
}
export const receivableBalanceH = (entries, acc) => entries.flatMap(e => e.lines).filter(l => l.acc === acc).reduce((s, l) => s + l.dr - l.cr, 0);

/**
 * أسعار التطبيق (قبل الضريبة) — BigInt لتفادي تجاوز الدقة. المعلمات:
 *  costH تكلفة الوصفة+التغليف · feeRatePpm نسبة الرسوم الفعلية على السعر قبل الضريبة · fixedH رسم ثابت لكل طلب
 *  vatOnFeePpm ضريبة العمولة · feeVatRecoverable (true/false) · marginPpm هامش المساهمة المستهدف من السعر قبل الضريبة.
 * المعادلة: p = (K + u·f) ÷ (1 − u·a − m)، u = 1 + (1−r)·τ. التقريب دائمًا للأعلى (لا خسارة بالتقريب).
 * 'IMPOSSIBLE' عندما المقام ≤ 0 (مجموع النسب ≥ 100%).
 */
export function appPrice({ costH, feeRatePpm, fixedH = 0, vatOnFeePpm = 0, feeVatRecoverable, marginPpm = 0 }) {
  if (feeVatRecoverable !== true && feeVatRecoverable !== false) throw new Error('استرداد ضريبة العمولة غير محدد');
  const x = BigInt(feeVatRecoverable ? 0 : vatOnFeePpm), P = BigInt(PPM);
  const num = (BigInt(costH) * P + BigInt(fixedH) * (P + x)) * P;
  const den = P * P - BigInt(feeRatePpm) * (P + x) - BigInt(marginPpm) * P;
  if (den <= 0n) return { impossible: true };
  const ceil = (n, d) => (n + d - 1n) / d;
  return { impossible: false, priceH: Number(ceil(num, den)) };
}
export const breakEvenH = (o) => appPrice({ ...o, marginPpm: 0 });
/** مساهمة طلب بسعر معلوم (تقريب نصف للأعلى لكل مكوّن): السعر − الرسوم − ضريبة العمولة غير المستردة − التكلفة */
export function contributionH(priceH, { costH, feeRatePpm, fixedH = 0, vatOnFeePpm = 0, feeVatRecoverable }) {
  const fee = mulPpm(priceH, feeRatePpm) + fixedH;
  const vatFee = feeVatRecoverable ? 0 : mulPpm(fee, vatOnFeePpm);
  return priceH - fee - vatFee - costH;
}
