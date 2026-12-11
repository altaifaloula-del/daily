// v56.198 — الأصول تحت الإنشاء (FA-06): التكاليف إلى 1790 بلا إهلاك، وإعادة تصنيف فاتورة المورد، والرسملة أصولًا حسب الفئة
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const inv = { id: 'iv1', invoiceNo: 'C-77', supplierName: 'المقاول', date: '2026-03-01', amount: 115000, vatAmt: 15000, accCode: '1701', branchId: 'b1' };
const proj = { id: 'p1', name: 'فرع الحرازات', branchId: 'b1', costs: [
  { id: 'c1', date: '2026-02-10', amount: 40000, fund: '1201' }, { id: 'c2', date: '2026-03-05', amount: 100000, invId: 'iv1' }] };
const base = { branches: [{ id: 'b1', name: 'ف1' }], company: {}, faCwip: { on: true }, faCat: { on: true }, cwip: [proj] };
const ops = { invoices: [inv] };
const bal = (A, code) => Math.round(A.entries.reduce((t, e) => t + e.lines.filter(l => l.code === code).reduce((s, l) => s + l.debit - l.credit, 0), 0) * 100) / 100;

test('المفتاح معطّل افتراضيًا، والحساب 1790 لا يظهر بلا مشروعات', () => {
  assert.equal(E.faCwipOn({}), false);
  assert.equal(E.buildAccounting({ branches: base.branches, company: {} }, {}).accounts.some(a => a.code === '1790'), false);
});

test('التكاليف: البنك إلى 1790، والفاتورة تُعاد من 1701 إلى 1790، بلا إهلاك', () => {
  const A = E.buildAccounting(base, ops);
  assert.equal(bal(A, '1790'), 140000);
  assert.equal(bal(A, '1201'), -40000);
  assert.equal(bal(A, '1701'), 0, 'فاتورة المقاول قيّدت 1701 بـ 100,000 ثم أُعيدت إلى 1790');
  assert.equal(bal(A, '1791'), 0, 'لا إهلاك قبل الرسملة');
  assert.deepEqual(E.cwipBal(base, proj), { cost: 140000, cap: 0, left: 140000 });
});

test('التحقق من التكلفة: الفاتورة لا تُستعمل مرتين، ولا تاريخ مستقبلي ولا قبل الفاتورة', () => {
  const td = '2026-12-12';
  assert.match(E.cwipCostErr(base, ops, proj, { id: 'c3', date: '2026-04-01', amount: 1, invId: 'iv1' }, td), /يتجاوز المتبقي/);
  assert.equal(E.cwipCostErr(base, ops, proj, { id: 'c2', date: '2026-03-05', amount: 100000, invId: 'iv1' }, td), '', 'التكلفة نفسها لا تُعدّ على نفسها');
  assert.match(E.cwipCostErr(base, ops, proj, { id: 'c4', date: '2027-01-01', amount: 5, fund: '1201' }, td), /مستقبلي/);
  assert.match(E.cwipCostErr({ ...base, cwip: [] }, ops, { ...proj, costs: [] }, { id: 'c5', date: '2026-02-01', amount: 5, invId: 'iv1' }, td), /قبل تاريخ الفاتورة/);
  assert.match(E.cwipCostErr({ ...base, periodLocks: { lockedThrough: '2026-02' } }, ops, proj, { id: 'c6', date: '2026-02-20', amount: 5, fund: '1201' }, td), /مقفلة/);
  assert.equal(E.faInvChoices(base, ops).find(x => x.id === 'iv1').left, 0, 'فاتورة المشروع لا تظهر متاحة لأصل آخر');
});

test('الرسملة: أصول حسب الفئة بتاريخ الجاهزية، و1790 يُفرَّغ إلى 1701، والإهلاك يبدأ من الجاهزية', () => {
  const rows = [{ name: 'تحسينات المبنى', cat: 'lhi', lifeYears: 10, cost: 90000 }, { name: 'معدات المطبخ', cat: 'kit', lifeYears: 5, cost: 50000 }];
  assert.match(E.cwipCapErr(base, proj, rows, '2026-03-01'), /قبل آخر تكلفة/);
  assert.match(E.cwipCapErr(base, proj, [{ ...rows[0], cost: 200000 }], '2026-04-01'), /يتجاوز المتبقي/);
  assert.match(E.cwipCapErr(base, proj, [{ ...rows[0], cat: 'x' }], '2026-04-01'), /فئة/);
  assert.equal(E.cwipCapErr(base, proj, rows, '2026-04-01'), '');
  const org2 = E.cwipCapitalize(base, proj, rows, '2026-04-01', { name: 'م' });
  assert.equal(org2.assets.length, 2); assert.equal(org2.assets[0].fund, '1790'); assert.equal(org2.assets[0].inUse, '2026-04-01');
  assert.equal(org2.cwip[0].status, 'done'); assert.equal(org2.cwip[0].capDate, '2026-04-01');
  const A = E.buildAccounting(org2, ops);
  assert.equal(bal(A, '1790'), 0); assert.equal(bal(A, '1701'), 140000);
  const dep = A.entries.filter(e => e.lines.some(l => l.code === '1791' && l.credit > 0)).map(e => String(e.date).slice(0, 7)).sort();
  assert.ok(dep.length > 0 && dep[0] >= '2026-04', 'أول إهلاك من شهر الجاهزية: ' + dep[0]);
  assert.match(E.cwipCostErr(org2, ops, org2.cwip[0], { id: 'c9', date: '2026-05-01', amount: 5, fund: '1201' }, '2026-12-12'), /رُسمل/);
});

test('رسملة جزئية تُبقي المشروع مفتوحًا بالمتبقي', () => {
  const org3 = E.cwipCapitalize(base, proj, [{ name: 'معدات', cat: 'kit', lifeYears: 5, cost: 40000 }], '2026-04-01', { name: 'م' });
  assert.equal(org3.cwip[0].status, undefined); assert.deepEqual(E.cwipBal(org3, org3.cwip[0]), { cost: 140000, cap: 40000, left: 100000 });
  assert.equal(bal(E.buildAccounting(org3, ops), '1790'), 100000);
});
