// اختبار ذهبي مستقل لـ delivery-core.js — القيم محسوبة مسبقًا بـ Python Fraction (أرقام اصطناعية).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../delivery-core.js';

const sumAcc = (je, acc) => je.lines.filter(l => l.acc === acc)
  .reduce((s, l) => ({ dr: s.dr + (l.dr || 0), cr: s.cr + (l.cr || 0) }), { dr: 0, cr: 0 });
const ACC = { receivable: 'AR', revenue: 'REV', outputVat: 'OVAT', commissionExpense: 'COMM', inputVat: 'IVAT', bank: 'BANK' };

test('01 toHalalas', () => {
  assert.equal(D.toHalalas('862.50'), 86250);
  assert.equal(D.toHalalas('12.3'), 1230);
  assert.equal(D.toHalalas('1.500'), 150);
  assert.equal(D.toHalalas(7), 700);
  assert.throws(() => D.toHalalas('1.005'));
  assert.throws(() => D.toHalalas('abc'));
});
test('02 parseRatePpm', () => {
  assert.equal(D.parseRatePpm('8%'), 80000);
  assert.equal(D.parseRatePpm('2.87500%'), 28750);
  assert.equal(D.parseRatePpm('0.0001%'), 1);
  assert.throws(() => D.parseRatePpm('1.23456%'));
});
test('03 divRound نصف بعيدًا عن الصفر', () => {
  assert.equal(D.divRound(5, 2), 3);
  assert.equal(D.divRound(-5, 2), -3);
  assert.equal(D.divRound(7, 2), 4);
  assert.equal(D.divRound(1, 3), 0);
});
test('04 mulPpm وتعادل …5', () => {
  assert.equal(D.mulPpm(12345, 150000), 1852); // 1851.75
  assert.equal(D.mulPpm(10, 50000), 1);        // 0.5
  assert.equal(D.mulPpm(-10, 50000), -1);
});
test('05 splitVatInclusive', () => {
  assert.deepEqual({ ...D.splitVatInclusive(115000, 150000) }, { netH: 100000, vatH: 15000 });
  const r = D.splitVatInclusive(1001, 150000); // 130.565 → 131
  assert.equal(r.netH, 870); assert.equal(r.vatH, 131);
});
test('06 addVat تعادل', () => {
  assert.deepEqual({ ...D.addVat(1010, 150000) }, { netH: 1010, vatH: 152, grossH: 1162 }); // 151.5
  assert.equal(D.addVat(1003, 150000).vatH, 150); // 150.45
});
test('07 تقريب لكل طلب مقابل بعد الجمع', () => {
  const per = [1005, 1005, 1005].reduce((s, b) => s + D.mulPpm(b, 150000), 0);
  assert.equal(per, 453);
  assert.equal(D.mulPpm(3015, 150000), 452);
});
test('08 عمولة بمكوّنين (مرور + لوجستي) + مسافة، فوق الحد الأدنى', () => {
  const c = D.commissionComponents({ baseH: 123450, trafficPpm: 180000, logisticsPpm: 25000, minFeeH: 1500, distanceH: 500, pickupH: 0 });
  assert.equal(c.traffic, 22221); assert.equal(c.logistics, 3086);
  assert.equal(c.minTopUp, 0); assert.equal(c.distance, 500); assert.equal(c.pickup, 0);
  assert.equal(c.totalH, 25807);
});
test('09 حد أدنى + مسافة + استلام مع تعادلات', () => {
  const c = D.commissionComponents({ baseH: 25, trafficPpm: 100000, logisticsPpm: 20000, minFeeH: 1000, distanceH: 300, pickupH: 200 });
  assert.equal(c.traffic, 3); assert.equal(c.logistics, 1);
  assert.equal(c.minTopUp, 996); assert.equal(c.totalH, 1500);
});
test('10 مثال الأمر 1000/150/250/37.50/862.50 — ضريبة مستردة', () => {
  const r = D.draftEntries({ netSalesH: 100000, outputVatH: 15000, commissionNetH: 25000, commissionVatH: 3750, recoverable: 'yes', accounts: ACC });
  assert.equal(r.netTransferH, 86250);
  for (const je of [r.sale, r.commission, r.collection]) { assert.equal(je.balanced, true); assert.equal(je.drH, je.crH); }
  assert.deepEqual(sumAcc(r.sale, 'AR'), { dr: 115000, cr: 0 });
  assert.deepEqual(sumAcc(r.sale, 'REV'), { dr: 0, cr: 100000 });
  assert.deepEqual(sumAcc(r.sale, 'OVAT'), { dr: 0, cr: 15000 });
  assert.deepEqual(sumAcc(r.commission, 'COMM'), { dr: 25000, cr: 0 });
  assert.deepEqual(sumAcc(r.commission, 'IVAT'), { dr: 3750, cr: 0 });
  assert.deepEqual(sumAcc(r.commission, 'AR'), { dr: 0, cr: 28750 });
  assert.deepEqual(sumAcc(r.collection, 'BANK'), { dr: 86250, cr: 0 });
  assert.deepEqual(sumAcc(r.collection, 'AR'), { dr: 0, cr: 86250 });
  const ar = [r.sale, r.commission, r.collection].reduce((s, je) => { const a = sumAcc(je, 'AR'); return s + a.dr - a.cr; }, 0);
  assert.equal(ar, 0);
});
test('11 ضريبة عمولة غير مستردة → تُحمَّل على المصروف', () => {
  const r = D.draftEntries({ netSalesH: 40000, outputVatH: 6000, commissionNetH: 8000, commissionVatH: 1200, recoverable: 'no', accounts: ACC });
  assert.equal(r.commission.balanced, true); assert.equal(r.commission.drH, 9200);
  assert.deepEqual(sumAcc(r.commission, 'COMM'), { dr: 9200, cr: 0 });
  assert.deepEqual(sumAcc(r.commission, 'IVAT'), { dr: 0, cr: 0 });
  assert.equal(r.netTransferH, 36800);
});
test('12 استرداد غير محدد → خطأ بلا قيد عمولة', () => {
  const r = D.draftEntries({ netSalesH: 40000, outputVatH: 6000, commissionNetH: 8000, commissionVatH: 1200, recoverable: 'unknown', accounts: ACC });
  assert.ok(r.error); assert.ok(r.sale); assert.equal(r.sale.balanced, true);
  assert.equal(r.commission, undefined);
});
test('13 classifyDiff مطابق وتسامح صفري', () => {
  const m = D.classifyDiff(10000, 10000, 50);
  assert.equal(m.state, 'MATCHED'); assert.equal(m.diffH, 0); assert.equal(m.autoClose, false);
  assert.equal(D.classifyDiff(10000, 9999, 0).state, 'UNDERPAID');
});
test('14 classifyDiff على حد التسامح بالضبط', () => {
  for (const rec of [9950, 10050]) {
    const r = D.classifyDiff(10000, rec, 50);
    assert.equal(r.state, 'PENDING_REVIEW'); assert.equal(Math.abs(r.diffH), 50);
    assert.equal(r.withinTolerance, true); assert.equal(r.autoClose, false);
  }
});
test('15 classifyDiff أكبر من التسامح بهللة', () => {
  const u = D.classifyDiff(10000, 9949, 50), o = D.classifyDiff(10000, 10051, 50);
  assert.equal(u.state, 'UNDERPAID'); assert.equal(u.withinTolerance, false); assert.equal(Math.abs(u.diffH), 51);
  assert.equal(o.state, 'OVERPAID'); assert.equal(o.withinTolerance, false); assert.equal(o.autoClose, false);
});
const B = { costH: 2000, feeRatePpm: 200000, fixedH: 100, vatOnFeePpm: 150000 };
test('16 appPrice رسم نسبي + ثابت، ضريبة مستردة/غير مستردة (قسمة تامة)', () => {
  assert.equal(D.appPrice({ ...B, feeVatRecoverable: true, marginPpm: 300000 }).priceH, 4200);
  assert.equal(D.appPrice({ ...B, feeVatRecoverable: false, marginPpm: 300000 }).priceH, 4500);
  assert.equal(D.contributionH(4200, { ...B, feeVatRecoverable: true }), 1260);
  assert.equal(D.contributionH(4500, { ...B, feeVatRecoverable: false }), 1350);
});
const C = { costH: 1234, feeRatePpm: 175000, fixedH: 99, vatOnFeePpm: 150000, feeVatRecoverable: false };
test('17 appPrice تقريب للأعلى + round-trip', () => {
  const p = D.appPrice({ ...C, marginPpm: 250000 }).priceH; // 1078280/439 = 2456.2187
  assert.equal(p, 2457);
  const c = D.contributionH(p, C); // 2457-529-79-1234
  assert.equal(c, 615);
  assert.ok(c * 1000000 >= 250000 * p);
  const q = D.appPrice({ costH: 777, feeRatePpm: 123400, fixedH: 50, vatOnFeePpm: 150000, feeVatRecoverable: true, marginPpm: 333300 }).priceH;
  assert.equal(q, 1523); // 1522.179
  const cq = D.contributionH(q, { costH: 777, feeRatePpm: 123400, fixedH: 50, vatOnFeePpm: 150000, feeVatRecoverable: true });
  assert.equal(cq, 508); assert.ok(cq * 1000000 >= 333300 * q);
});
test('18 breakEvenH', () => {
  const be = D.breakEvenH(C);
  const v = typeof be === 'object' ? be.priceH : be;
  assert.equal(v, 1688); // 1078280/639 = 1687.449
  assert.equal(D.contributionH(1688, C), 1);
  assert.ok(D.contributionH(1688, C) >= 0);
});
test('19 appPrice مستحيل: مقام صفر وسالب', () => {
  assert.equal(D.appPrice({ ...B, feeVatRecoverable: true, feeRatePpm: 600000, marginPpm: 400000 }).impossible, true);
  assert.equal(D.appPrice({ ...B, feeVatRecoverable: true, feeRatePpm: 700000, marginPpm: 400000 }).impossible, true);
  assert.equal(D.appPrice({ ...B, feeVatRecoverable: false, feeRatePpm: 600000, marginPpm: 310000 }).impossible, true); // 1-0.69-0.31=0
});
test('20 orderKey', () => {
  assert.equal(D.orderKey({ platformId: 'pX', storeExtId: 'S1', orderNo: '000123', txnType: 'sale' }), 'pX|S1|000123|sale');
  assert.throws(() => D.orderKey({ platformId: 'pX', storeExtId: 'S1', orderNo: '', txnType: 'sale' }));
  assert.throws(() => D.orderKey({ platformId: 'pX', storeExtId: 'S1', orderNo: '1.23457E+11', txnType: 'sale' }));
  assert.throws(() => D.orderKey({ platformId: 'pX', storeExtId: 'S1', orderNo: 9007199254740993, txnType: 'sale' }));
});
