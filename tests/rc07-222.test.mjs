/**
 * v56.222 — RC-07: ضريبة مدخلات عمولة تطبيقات التوصيل (قرار المالك 2026-12-13):
 *   التسجيل عند التسوية بفاتورة التطبيق، من تاريخ بدء يحدده المالك، والنسبة لكل تطبيق بافتراضي 15%.
 *   ١) التسوية بلا ضريبة ⇒ القيد كما كان حرفيًا (توافق رجعي).
 *   ٢) التسوية بضريبة ⇒ 1501 مدين بالضريبة، و5302 بالباقي، والقيد متوازن والذمة المُقفلة كما هي.
 *   ٣) سجل المشتريات (بند 7) يشمل الفاتورة، ومطابقة 1501 تبقى سليمة.
 *   ٤) التاريخ والنسبة والفحوص.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const org0 = (x = {}) => ({ company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'الأول', isActive: true }], taxCfg: { enabled: true, rate: 15 },
  deliveryApps: [{ id: 'ap1', n: 'تطبيق أ', c: 20, vatNo: '300000000000003' }], ...x });
const closing = { id: 'c1', branchId: 'b1', branchName: 'الأول', date: '2026-12-01', status: 'approved', cashSales: 0, cardSales: 0,
  deliverySales: [{ appId: 'ap1', amount: 1150, commissionPercentage: 20 }] };
// عمولة 230 (20% من 1150) ⇒ الذمة 920. التطبيق يخصم ضريبة العمولة 34.50 وغرامة 10 ⇒ يودع 875.50
const stlOld = { id: 's1', appId: 'ap1', date: '2026-12-10', deposit: 875.5, deductions: 44.5, note: '', by: 'م' };
const stlNew = { ...stlOld, vat: 34.5, commNet: 230, invNo: 'INV-77' };
const entry = (A, id) => A.entries.find(e => e.id === id);
const lineMap = (e) => Object.fromEntries(e.lines.map(l => [l.code, [l.debit || 0, l.credit || 0]]));

test('١) التسوية بلا ضريبة: القيد كما كان (البنك + 5302 = الذمة)', () => {
  const A = E.buildAccounting(org0(), { closings: [closing], appSettlements: [stlOld] });
  const e = entry(A, 'astl:s1'); const m = lineMap(e);
  assert.deepEqual(m['1201'], [875.5, 0]);
  assert.deepEqual(m['5302'], [44.5, 0]);
  assert.equal(m['1501'], undefined);
  assert.equal(e.reg, undefined, 'لا يدخل سجل الضريبة');
  assert.equal(e.vat, undefined);
});

test('٢) التسوية بضريبة: 1501 = ضريبة الفاتورة، و5302 = الباقي، والقيد متوازن', () => {
  const A = E.buildAccounting(org0(), { closings: [closing], appSettlements: [stlNew] });
  const e = entry(A, 'astl:s1'); const m = lineMap(e);
  assert.deepEqual(m['1201'], [875.5, 0]);
  assert.deepEqual(m['1501'], [34.5, 0]);
  assert.deepEqual(m['5302'], [10, 0]);
  const dr = e.lines.reduce((s, l) => s + (l.debit || 0), 0), cr = e.lines.reduce((s, l) => s + (l.credit || 0), 0);
  assert.equal(Math.round((dr - cr) * 100), 0, 'متوازن');
  assert.equal(Math.round(cr * 100), 92000, 'المُقفل من الذمة 920 كما هو');
  // الذمة صفر بعد التسوية في الحالتين
  const recv = A.accounts.find(a => a.appId === 'ap1');
  assert.equal(Math.round(recv.balance * 100), 0);
  // 5301 لا يتغير (العمولة الصافية تُسجَّل في الإغلاق)
  const tb = (code) => { const a = A.accounts.find(x => String(x.code) === code); return a ? Math.round(a.balance * 100) / 100 : 0; };
  assert.equal(tb('5301'), 230);
});

test('٢ب) إيداع أعلى من المتوقع بعد فصل الضريبة ⇒ 5302 دائن بالفرق', () => {
  const s = { ...stlNew, deposit: 890, deductions: 30, vat: 34.5 };   // الخصومات 30 أقل من الضريبة 34.5
  const A = E.buildAccounting(org0(), { closings: [closing], appSettlements: [s] });
  const m = lineMap(entry(A, 'astl:s1'));
  assert.deepEqual(m['1501'], [34.5, 0]);
  assert.deepEqual(m['5302'], [0, 4.5]);
});

test('٣) سجل المشتريات يشمل فاتورة العمولة ومطابقة 1501 سليمة', () => {
  const org = org0(), ops = { closings: [closing], appSettlements: [stlNew] };
  const R = E.vatRegister(org, ops, { from: '2026-12-01', to: '2026-12-31' });
  const r = R.purch.find(x => x.doc === 'فاتورة عمولة تطبيق توصيل');
  assert.ok(r, 'في سجل المشتريات');
  assert.equal(r.vat, 34.5); assert.equal(r.net, 230); assert.equal(r.no, 'INV-77'); assert.equal(r.pvat, '300000000000003'); assert.equal(r.party, 'تطبيق أ');
  assert.equal(R.boxes.find(b => b.n === '7').vat, 34.5);
  assert.ok(R.checks.some(c => c.sev === 'ok' && /مطابقان/.test(c.msg)), 'لا فرق بين السجل والدفاتر');
  // وبلا ضريبة: السجل لا يتأثر
  const R0 = E.vatRegister(org, { closings: [closing], appSettlements: [stlOld] }, { from: '2026-12-01', to: '2026-12-31' });
  assert.equal(R0.purch.length, 0);
});

test('٤) تاريخ البدء: بلا تاريخ معطّل، وما قبل التاريخ معطّل', () => {
  assert.equal(E.appCommVatOn({}, '2026-12-10'), false);
  assert.equal(E.appCommVatOn({ appCommVat: { from: '' } }, '2026-12-10'), false);
  assert.equal(E.appCommVatOn({ appCommVat: { from: 'غلط' } }, '2026-12-10'), false);
  assert.equal(E.appCommVatOn({ appCommVat: { from: '2026-12-10' } }, '2026-12-09'), false);
  assert.equal(E.appCommVatOn({ appCommVat: { from: '2026-12-10' } }, '2026-12-10'), true);
});

test('٤ب) النسبة لكل تطبيق: افتراضي 15، والصفر يعني بلا فاتورة ضريبية', () => {
  assert.equal(E.ACV_DEF_RATE, 15);
  assert.equal(E.appVatRate({}), 15);
  assert.equal(E.appVatRate({ vr: '' }), 15);
  assert.equal(E.appVatRate({ vr: 0 }), 0);
  assert.equal(E.appVatRate({ vr: 5 }), 5);
  assert.equal(E.acvSuggest(230, 15), 34.5);
});

test('٤ج) فحوص المدخلات', () => {
  const ok = { ded: 44.5, vat: 34.5, commNet: 230, invNo: 'INV-77', rate: 15 };
  assert.equal(E.acvCheck(ok), '');
  assert.equal(E.acvCheck({ ...ok, vat: 0 }), '', 'بلا ضريبة مسموح');
  assert.match(E.acvCheck({ ...ok, invNo: ' ' }), /رقم فاتورة/);
  assert.match(E.acvCheck({ ...ok, commNet: 0 }), /عمولة الفاتورة/);
  assert.match(E.acvCheck({ ...ok, vat: 50 }), /أكبر من الخصومات/);
  assert.match(E.acvCheck({ ...ok, rate: 0 }), /0%/);
  assert.match(E.acvCheck({ ...ok, vat: -1 }), /سالبة/);
});

test('٥) الواجهة: الحقول خلف المفتاح، والحفظ يمر بالفحص', () => {
  const acc = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8');
  assert.match(acc, /if \(appCommVatOn\(org, stlF\.date\)\) \{[\s\S]{0,400}acvCheck\(/, 'الحفظ يفحص المدخلات فقط حين الميزة مفعّلة');
  assert.match(acc, /\{cvOn && \(\s*<div data-acv-box/, 'الحقول تظهر فقط حين الميزة مفعّلة');
  const dp = fs.readFileSync('mods/admin/DeliveryAppsPanel.jsx', 'utf8');
  assert.match(dp, /data-acv-from/); assert.match(dp, /\{cvOn && <><th>ضريبة العمولة %<\/th>/);
});
