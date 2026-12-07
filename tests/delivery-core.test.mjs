/* v56.120 — اختبارات delivery-core.js (بيانات اصطناعية فقط؛ لا بيانات منشأة). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { toHalalas, parseRatePpm, divRound, mulPpm, vatRateAt, splitVatInclusive, addVat, feeVatTreatment, commissionBaseH, commissionComponents,
  commissionMismatchH, classifyDiff, orderKey, draftEntries, receivableBalanceH, appPrice, breakEvenH, contributionH } from '../delivery-core.js';

test('toHalalas: هللات صحيحة ويرفض أكثر من منزلتين والنص غير الرقمي', () => {
  assert.equal(toHalalas('862.50'), 86250); assert.equal(toHalalas(5), 500); assert.equal(toHalalas('-0.04'), -4); assert.equal(toHalalas('12.5'), 1250);
  assert.equal(toHalalas('1.10'), 110); assert.equal(toHalalas('1.100'), 110);
  assert.throws(() => toHalalas('1.005')); assert.throws(() => toHalalas('abc')); assert.throws(() => toHalalas('1e3'));
});
test('parseRatePpm: النسب كنص تُحلَّل بلا ثوابت', () => {
  assert.equal(parseRatePpm('8%'), 80000); assert.equal(parseRatePpm('2.87500%'), 28750); assert.equal(parseRatePpm('15'), 150000);
  assert.throws(() => parseRatePpm('8.00001%')); assert.throws(() => parseRatePpm('x%'));
});
test('divRound: نصف للأعلى بلا خطأ العائم (2.675 → 2.68 و1.005 → 1.01)', () => {
  assert.equal(divRound(2675, 10), 268); assert.equal(divRound(1005, 10), 101); assert.equal(divRound(3333500, 100000), 33); assert.equal(divRound(-25, 10), -3);
  assert.equal(mulPpm(26750, 100000), 2675);   // 267.50 × 10% = 26.75
});
test('vatRateAt: لا قيمة افتراضية، والنسبة بتاريخ السريان', () => {
  const sch = [{ from: '2020-07-01', ppm: 150000 }, { from: '2030-01-01', ppm: 160000 }];
  assert.equal(vatRateAt(sch, '2026-12-07'), 150000); assert.equal(vatRateAt(sch, '2030-01-01'), 160000);
  assert.throws(() => vatRateAt(sch, '2019-01-01')); assert.throws(() => vatRateAt([], '2026-01-01'));
});
test('ضريبة: فصل المبلغ الشامل وإضافتها', () => {
  assert.deepEqual(splitVatInclusive(115000, 150000), { netH: 100000, vatH: 15000 });
  assert.deepEqual(addVat(100000, 150000), { netH: 100000, vatH: 15000, grossH: 115000 });
});
test('feeVatTreatment: غير المحدد لا يرحّل شيئًا', () => {
  assert.deepEqual(feeVatTreatment(3750, 'yes'), { inputVatH: 3750, costVatH: 0, pending: false });
  assert.deepEqual(feeVatTreatment(3750, 'no'), { inputVatH: 0, costVatH: 3750, pending: false });
  assert.deepEqual(feeVatTreatment(3750, 'unknown'), { inputVatH: 0, costVatH: 0, pending: true });
  assert.equal(feeVatTreatment(3750, undefined).pending, true);
});
test('مكونات العمولة (عينة اصطناعية): حد أدنى على المجموع ورسوم المسافة فوقه', () => {
  const p = { trafficPpm: 80000, logisticsPpm: 100000, minFeeH: 500 };
  const a = commissionComponents({ ...p, baseH: commissionBaseH(6700, -1200) });   // 55.00
  assert.deepEqual(a, { traffic: 440, logistics: 550, minTopUp: 0, distance: 0, pickup: 0, totalH: 990 });
  const b = commissionComponents({ ...p, baseH: commissionBaseH(3500, -900), distanceH: 100 });   // 26.00 → 2.08+2.60=4.68 → حد أدنى 5.00 + مسافة 1.00
  assert.deepEqual(b, { traffic: 208, logistics: 260, minTopUp: 32, distance: 100, pickup: 0, totalH: 600 });
  assert.equal(commissionMismatchH(600, b), 0); assert.equal(commissionMismatchH(750, b), 150);
});
test('classifyDiff: التسامح تنبيه لا إغلاق', () => {
  assert.deepEqual(classifyDiff(86250, 86250, 100), { state: 'MATCHED', diffH: 0, withinTolerance: true, autoClose: false });
  assert.deepEqual(classifyDiff(86250, 86200, 100), { state: 'PENDING_REVIEW', diffH: -50, withinTolerance: true, autoClose: false });
  assert.equal(classifyDiff(86250, 80000, 100).state, 'UNDERPAID'); assert.equal(classifyDiff(86250, 90000, 100).state, 'OVERPAID');
  assert.equal(classifyDiff(86250, 80000, 100).autoClose, false);
});
test('orderKey: نص، ورقم مقرّب مرفوض، ونوع المعاملة جزء من المفتاح', () => {
  const o = { platformId: 'p', storeExtId: 's', orderNo: '5800000000000001', txnType: 'طلب توصيل' };
  assert.equal(orderKey(o), 'p|s|5800000000000001|طلب توصيل');
  assert.notEqual(orderKey(o), orderKey({ ...o, txnType: 'الاسترداد الجزئي' }));
  assert.throws(() => orderKey({ ...o, orderNo: '5.8E+15' })); assert.throws(() => orderKey({ ...o, orderNo: '580000.0' })); assert.throws(() => orderKey({ ...o, orderNo: '' }));
});
const ACC = { receivable: 'AR', revenue: 'REV', outputVat: 'OUT', commissionExpense: 'COMM', inputVat: 'IN', bank: 'BANK' };
test('مثال الأمر: 1000/150/250/37.50/862.50 — قيود متوازنة والذمة تُقفل', () => {
  const e = draftEntries({ netSalesH: 100000, outputVatH: 15000, commissionNetH: 25000, commissionVatH: 3750, recoverable: 'yes', accounts: ACC });
  assert.equal(e.sale.drH, 115000); assert.equal(e.commission.drH, 28750); assert.equal(e.netTransferH, 86250);
  assert.ok(e.sale.balanced && e.commission.balanced && e.collection.balanced);
  assert.equal(receivableBalanceH([e.sale, e.commission, e.collection], 'AR'), 0);
});
test('ضريبة العمولة غير مستردة: تدخل المصروف ولا مدخلات؛ وغير المحددة بلا قيد عمولة', () => {
  const n = draftEntries({ netSalesH: 100000, outputVatH: 15000, commissionNetH: 25000, commissionVatH: 3750, recoverable: 'no', accounts: ACC });
  assert.equal(n.commission.lines[0].dr, 28750); assert.ok(!n.commission.lines.some(l => l.acc === 'IN')); assert.ok(n.commission.balanced);
  const u = draftEntries({ netSalesH: 100000, outputVatH: 15000, commissionNetH: 25000, commissionVatH: 3750, recoverable: 'unknown', accounts: ACC });
  assert.ok(u.error && !u.commission);
});
test('appPrice: تعادل ومستهدف (هللات) ويستحيل عند مجموع النسب ≥ 100%', () => {
  const b = { costH: 30000, feeRatePpm: 250000, fixedH: 0, vatOnFeePpm: 150000, marginPpm: 300000 };
  assert.equal(breakEvenH({ ...b, feeVatRecoverable: true }).priceH, 40000);
  assert.equal(appPrice({ ...b, feeVatRecoverable: true }).priceH, 66667);
  assert.equal(appPrice({ ...b, feeVatRecoverable: false }).priceH, 72728);
  assert.equal(appPrice({ ...b, feeVatRecoverable: true, feeRatePpm: 700000 }).impossible, true);
  assert.throws(() => appPrice({ ...b }));
});
test('contributionH: 1000 قبل الضريبة، مستردة 450 وغير مستردة 412.50 (تكلفة 300)', () => {
  const b = { costH: 30000, feeRatePpm: 250000, vatOnFeePpm: 150000 };
  assert.equal(contributionH(100000, { ...b, feeVatRecoverable: true }), 45000);
  assert.equal(contributionH(100000, { ...b, feeVatRecoverable: false }), 41250);
});
test('الهامش الفعلي ≥ المستهدف بعد التقريب للأعلى (round-trip)', () => {
  const b = { costH: 30000, feeRatePpm: 250000, fixedH: 0, vatOnFeePpm: 150000, feeVatRecoverable: false };
  const p = appPrice({ ...b, marginPpm: 300000 }).priceH;
  assert.ok(contributionH(p, b) * 1000000 >= 300000 * p);
});
