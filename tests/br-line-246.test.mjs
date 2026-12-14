/**
 * v56.246 — الفرع لكل سطر في فواتير الموردين (قرارات المالك 2026-12-14):
 *   ١) بلا brLines: القيد كما كان.  ٢) فاتورة توريد لفرعين: المخزون في مستودع كل فرع، والمصروف بمركز تكلفة بنده.
 *   ٣) فاتورة خدمات لفرعين: كل بند بفرعه، و1501/2101 بفرع الرأس.  ٤) الفحص: مجموعة بنكية واحدة، ومستودع الفرع.
 *   ٥) نصيب الفرع للإشعار.  ٦) المفتاح.  ٧) ربط الواجهة.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const org0 = (x = {}) => ({ company: { name: 'اختبار' }, taxCfg: { enabled: true, rate: 15 }, purchaseCfg: { perpetualFrom: '2026-01' }, suppliers: [{ id: 's1', name: 'مورد' }],
  branches: [{ id: 'b1', name: 'الأول', isActive: true, bankAcc: '1201' }, { id: 'b2', name: 'الثاني', isActive: true, bankIban: 'SA01', bankAcc: '1201' }, { id: 'b3', name: 'الثالث', isActive: true, bankIban: 'SA01' }],
  warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '1601' }, { id: 'w1', name: 'مستودع الأول', kind: 'branch', branchId: 'b1', accCode: '1602' }, { id: 'w2', name: 'مستودع الثاني', kind: 'branch', branchId: 'b2', accCode: '1603' }], ...x });
const lns = (e) => e.lines.map(l => [l.code, l.debit || 0, l.credit || 0, l.branchId || '']);

test('١) بلا brLines: القيد كما كان', () => {
  const inv = { id: 'i0', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'A', date: '2026-12-05', branchId: 'b1', amount: 230, vatAmt: 30, taxable: true, paidAmount: 0, whId: 'w1',
    lines: [{ itemId: 'x', qty: 1, net: 100, stock: true }, { itemId: 'y', qty: 1, net: 100, stock: false }] };
  const A = E.buildAccounting(org0(), { invoices: [inv] }); const e = A.entries.find(x => x.id === 'inv:i0');
  assert.deepEqual(lns(e).map(l => l.slice(0, 3)).sort(), [['1501', 30, 0], ['1602', 100, 0], ['2101', 0, 230], ['5198', 100, 0]].sort());
  assert.ok(e.lines.every(l => !l.branchId), 'لا مركز سطر');
});

test('٢) فاتورة توريد لفرعين: المخزون بمستودع كل فرع، والمصروف بفرع بنده', () => {
  const inv = { id: 'i1', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'B', date: '2026-12-05', branchId: 'b1', amount: 345, vatAmt: 45, taxable: true, paidAmount: 0, whId: 'w1', brLines: true, brs: ['b1', 'b2'],
    lines: [{ itemId: 'x', qty: 1, net: 100, stock: true, br: 'b1', whId: 'w1' }, { itemId: 'x', qty: 1, net: 120, stock: true, br: 'b2', whId: 'w2' }, { itemId: 'y', qty: 1, net: 80, stock: false, br: 'b2' }] };
  const A = E.buildAccounting(org0(), { invoices: [inv] }); const e = A.entries.find(x => x.id === 'inv:i1');
  const L = lns(e);
  assert.ok(L.some(l => l[0] === '1602' && l[1] === 100)); assert.ok(L.some(l => l[0] === '1603' && l[1] === 120));
  assert.ok(L.some(l => l[0] === '5198' && l[1] === 80 && l[3] === 'b2'), 'المصروف بفرع بنده');
  const dr = e.lines.reduce((t, l) => t + (l.debit || 0), 0), cr = e.lines.reduce((t, l) => t + (l.credit || 0), 0);
  assert.equal(Math.round(dr * 100), Math.round(cr * 100), 'متوازن');
});

test('٣) فاتورة خدمات لفرعين: كل بند بفرعه، وبند المركز بالعلامة الصريحة', () => {
  const inv = { id: 'i2', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'C', date: '2026-12-05', branchId: 'b1', amount: 345, vatAmt: 45, taxable: true, paidAmount: 0, brLines: true, brs: ['b1', 'b2', ''],
    expLines: [{ desc: 'أ', accCode: '5301', net: 100, vat: 15, br: 'b1' }, { desc: 'ب', accCode: '5301', net: 100, vat: 15, br: 'b2' }, { desc: 'ج', accCode: '5301', net: 100, vat: 15, br: '' }] };
  const A = E.buildAccounting(org0(), { invoices: [inv] }); const e = A.entries.find(x => x.id === 'inv:i2');
  const ex = e.lines.filter(l => l.code === '5301').map(l => l.branchId);
  assert.deepEqual(ex, ['b1', 'b2', 'central']);
  assert.ok(!e.lines.find(l => l.code === '1501').branchId && !e.lines.find(l => l.code === '2101').branchId, 'الضريبة والذمة بفرع الرأس');
});

test('٤) الفحص: المجموعة بحساب بنك الفرع في الدليل، وفرع الرأس داخل الفحص، والفرع بلا بنك، ومستودع الصنف المخزني', () => {
  const o = org0();
  assert.equal(E.blBankKey(o, 'b1'), E.blBankKey(o, 'b2'), 'الحساب نفسه في الدليل (1201)');
  assert.notEqual(E.blBankKey(o, 'b2'), E.blBankKey(o, 'b3'), 'الآيبان نفسه لا يكفي: حساب الدليل مختلف');
  assert.equal(E.blCheck(o, [{ br: 'b1', stock: true }, { br: 'b2', stock: true }]), '');
  assert.match(E.blCheck(o, [{ br: 'b1' }, { br: 'b3' }]), /مجموعات بنكية مختلفة/);
  assert.match(E.blCheck(o, [{ br: 'b1' }, { br: '' }]), /مجموعات بنكية مختلفة/, 'المركز مجموعة مستقلة');
  assert.match(E.blCheck(o, [{ br: 'b1' }], 'b3'), /مجموعات بنكية مختلفة/, 'فرع الرأس داخل الفحص (المراجعة)');
  assert.equal(E.blCheck(o, [{ br: 'b1' }], 'b2'), '');
  const o2 = org0({ branches: [...o.branches, { id: 'b4', name: 'الرابع', isActive: true }] });
  assert.match(E.blCheck(o2, [{ br: 'b1' }, { br: 'b4' }]), /الرابع» بلا حساب بنكي/);
  assert.equal(E.blCheck(o2, [{ br: 'b4' }]), '', 'فرع واحد بلا بنك مقبول');
  const o3 = org0({ branches: [...o.branches, { id: 'b5', name: 'الخامس', isActive: true, bankAcc: '1201' }] });
  assert.match(E.blCheck(o3, [{ br: 'b5', stock: true }]), /الخامس» بلا مستودع/);
  assert.equal(E.blCheck(o3, [{ br: 'b5', stock: false }]), '', 'المصروف لا يحتاج مستودعًا');
  assert.equal(E.blWhOf(o, ''), 'wh-main'); assert.equal(E.blWhOf(o, 'b2'), 'w2'); assert.equal(E.blWhOf({ ...o, warehouses: [] }, 'b2'), '');
});

test('٥) نصيب الفرع للإشعار', () => {
  const inv = { id: 'i2', expLines: [{ net: 100, br: 'b1' }, { net: 250, br: 'b2' }] };
  assert.equal(E.blBrRoom(inv, [], 'b2'), 250);
  assert.equal(E.blBrRoom(inv, [{ appliesTo: 'i2', creditNote: true, branchId: 'b2', amount: -115, vatAmt: -15 }], 'b2'), 150);
  assert.equal(E.blBrRoom(inv, [{ appliesTo: 'i2', creditNote: true, branchId: 'b2', amount: -115, vatAmt: -15 }], 'b1'), 100);
});

test('٦) المفتاح مطفأ افتراضيًا', () => {
  assert.equal(E.blOn(org0()), false); assert.equal(E.blOn(org0({ brLineV: { on: true } })), true);
});

test('٧) ربط الواجهة', () => {
  const s = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(s, /\(Array\.isArray\(i\.brs\) && i\.brs\.some\(b => b && ids\.includes\(b\)\)\)/, 'ظهورها لمدير كل فرع مذكور');
  assert.match(s, /&& !\(\(i\.brs \|\| \[\]\)\.length > 1 && ROLES\[me\.role\]\?\.scope !== 'all'\)/, 'تعديلها للمركز وحده');
  assert.match(s, /if \(blA\) \{ const hd = String\(f\.branchId \|\|/); assert.match(s, /const e = blCheck\(org, k\.ls\.map\(x => \(\{ br: brOfL\(x\.l\), stock: isStocked\(x\.it\) \}\)\), hd\)/); assert.match(s, /if \(blOn\(org\)\) \{ const e = blCheck\(org, ls\.map/);
  assert.match(s, /brLines: true, brs: \[\.\.\.new Set\(lines\.map/); assert.match(s, /data-pdnbr/);
  const st = fs.readFileSync(new URL('../mods/admin/AppSettings.jsx', import.meta.url), 'utf8'); assert.match(st, /b6\('brLineV'/);
});

test('٨) الجرد الدوري: الصنف المخزني مصروف بفرع بنده', () => {
  const inv = { id: 'i3', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'D', date: '2026-12-05', branchId: 'b1', amount: 220, vatAmt: 0, paidAmount: 0, brLines: true, brs: ['b1', 'b2'],
    lines: [{ itemId: 'x', qty: 1, net: 100, stock: true, br: 'b1', whId: 'w1' }, { itemId: 'x', qty: 1, net: 120, stock: true, br: 'b2', whId: 'w2' }] };
  const A = E.buildAccounting(org0({ purchaseCfg: {} }), { invoices: [inv] }); const e = A.entries.find(x => x.id === 'inv:i3');
  assert.deepEqual(e.lines.filter(l => l.code === '5198').map(l => [l.debit, l.branchId]), [[100, 'b1'], [120, 'b2']]);
});

test('٩) المراجعة: الإشعار على فاتورة فرع واحد بفرع بندها، والسقف بالفرع والفئة معًا، والخصم بنسبة الفروع، والتقارير بنصيب الفرع', () => {
  const inv = { id: 'i9', expLines: [{ net: 1000, br: 'b1', vc: 'S' }, { net: 1000, br: 'b2', vc: 'Z' }], brLines: true };
  assert.equal(E.blCatRoom(inv, [], 'b1', 'Z'), 0, 'الفرع الأول بلا بند صفري'); assert.equal(E.blCatRoom(inv, [], 'b2', 'Z'), 1000);
  assert.deepEqual(E.blShares(inv), { b1: 0.5, b2: 0.5 }); assert.equal(E.blShares({ lines: [{ net: 1 }] }), null);
  // خصم 230 مقيّد بنسبة الفروع
  const base = { id: 'i8', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'E', date: '2026-12-05', branchId: 'b1', amount: 2300, vatAmt: 300, taxable: true, paidAmount: 0, brLines: true, brs: ['b1', 'b2'],
    expLines: [{ desc: 'أ', accCode: '5301', net: 1500, vat: 225, br: 'b1' }, { desc: 'ب', accCode: '5301', net: 500, vat: 75, br: 'b2' }] };
  const disc = { id: 'd8', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'PDN-D', date: '2026-12-06', branchId: 'b1', amount: -230, vatAmt: -30, creditNote: true, debitNote: true, disc: true, appliesTo: 'i8', accCode: '4202', brShares: E.blShares(base) };
  const A = E.buildAccounting(org0(), { invoices: [base, disc] }); const e = A.entries.find(x => x.id === 'inv:d8');
  assert.deepEqual(e.lines.filter(l => l.code === '4202').map(l => [l.credit, l.branchId]), [[150, 'b1'], [50, 'b2']]);
  // تقرير المشتريات بفرع
  const R = E.supplierPurchReport(org0(), { invoices: [base] }, { A, branchId: 'b2' });
  const row = R.rows.find(x => x.supplierId === 's1');
  assert.ok(row, 'المورد ظاهر في تقرير الفرع الثاني'); assert.equal(Math.round(row.net * 100) / 100, 450, 'نصيب الفرع الثاني 25%: 500 ناقص نصيبه من الخصم 50');
  const R1 = E.supplierPurchReport(org0(), { invoices: [base] }, { A, branchId: 'b1' }); assert.equal(Math.round(R1.rows.find(x => x.supplierId === 's1').net * 100) / 100, 1350, '1500 ناقص نصيبه من الخصم 150');
});

test('١٠) إعادة المراجعة: ضريبة التقرير بنصيب ضريبة بنود الفرع لا بنسبة الصافي', () => {
  const vl = E.vlCalc([{ net: 1000, vc: 'S' }, { net: 1000, vc: 'Z' }], 0.15, '');
  const inv = { id: 'iv', kind: 'svc', supplierId: 's1', supplierName: 'مورد', invoiceNo: 'V', date: '2026-12-05', branchId: 'b1', amount: 2150, vatAmt: 150, taxable: true, paidAmount: 0, brLines: true, brs: ['b1', 'b2'], vatCats: vl.cats,
    expLines: [{ desc: 'أ', accCode: '5301', net: 1000, vat: 150, br: 'b1', vc: 'S' }, { desc: 'ب', accCode: '5301', net: 1000, vat: 0, br: 'b2', vc: 'Z' }] };
  const A = E.buildAccounting(org0(), { invoices: [inv] });
  const r = (b) => { const x = E.supplierPurchReport(org0(), { invoices: [inv] }, { A, branchId: b }).rows.find(y => y.supplierId === 's1'); return [Math.round(x.net * 100) / 100, Math.round(x.vat * 100) / 100]; };
  assert.deepEqual(r('b1'), [1000, 150]); assert.deepEqual(r('b2'), [1000, 0]);
});
