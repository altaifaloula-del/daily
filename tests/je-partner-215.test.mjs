/* v56.215 — اسم الشريك بعد اسم الحساب في القيود (jePartnerIndex): من مستند القيد نفسه ولحسابي الذمم 2101 و1380 فقط، ولا تخمين. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const ops = { invoices: [{ id: 'A', supplierName: 'مورد أ' }], salesInvoices: [{ id: 'S', buyer: { name: 'عميل ب' } }],
  cashVouchers: [{ id: 'V1', party: { t: 'sup', name: 'مورد ج' } }, { id: 'V2', party: { t: 'cust', name: 'عميل د' } }] };

test('فاتورة مورد: الاسم على سطر 2101 فقط', () => {
  const f = E.jePartnerIndex(ops);
  assert.equal(f({ id: 'inv:A' }, { code: '2101' }), 'مورد أ');
  assert.equal(f({ id: 'inv:A' }, { code: '5101' }), '', 'سطر المصروف بلا شريك');
  assert.equal(f({ id: 'inv:A:rcm' }, { code: '2101' }), 'مورد أ');
});
test('فاتورة مبيعات وسندات', () => {
  const f = E.jePartnerIndex(ops);
  assert.equal(f({ id: 'si:S' }, { code: '1380' }), 'عميل ب');
  assert.equal(f({ id: 'si:S' }, { code: '2101' }), '', 'العميل لا يظهر على ذمم الموردين');
  assert.equal(f({ id: 'cv:V1' }, { code: '2101' }), 'مورد ج');
  assert.equal(f({ id: 'cv:V2' }, { code: '1380' }), 'عميل د');
  assert.equal(f({ id: 'cv:V1' }, { code: '1380' }), '', 'سند مورد على 1380 لا اسم');
});
test('مستند غير معروف أو بيانات ناقصة يعيد فارغًا بلا خطأ', () => {
  const f = E.jePartnerIndex(ops), g = E.jePartnerIndex(undefined);
  assert.equal(f({ id: 'zk:9' }, { code: '2101' }), ''); assert.equal(f({ id: 'inv:NONE' }, { code: '2101' }), '');
  assert.equal(g({ id: 'inv:A' }, { code: '2101' }), ''); assert.equal(f(null, null), '');
});
test('الربط في الشاشات الثلاث ومشروط بالمفتاح', () => {
  const a = rd('mods/acct/Accounting.jsx'), g = rd('mods/acct/GeneralLedger.jsx');
  assert.ok(/pC = JM\.on &&/.test(a) && /\{pC && <th>الشريك<\/th>\}/.test(a) && /label: 'الشريك'/.test(a) && /'الشريك', 'بيان السطر'/.test(a), 'الشاشة وExcel');
  assert.ok(/pCol = !!\(JM\.on &&/.test(g) && /label: 'الشريك'/.test(g), 'دفتر الأستاذ');
  assert.equal(E.jeMemoOf({}).on, false, 'مطفأ افتراضيًا');
});

const ops2 = { invoices: [{ id: 'A', supplierName: 'مورد أ' }], salesInvoices: [{ id: 'S', buyer: { name: 'عميل ب' }, receipts: [{ id: 'R1' }] }, { id: 'SC', kind: 'credit', buyer: { name: 'عميل ب' } }],
  closingInvPays: [{ id: 'P1', supplierId: 'SUP9' }], eclDocs: [{ id: 'E1', custName: 'عميل هـ' }],
  cashVouchers: [{ id: 'OV', kind: 'ov', supName: 'مورد و', custName: 'عميل و' }] };
const org2 = { suppliers: [{ id: 'SUP9', name: 'مورد ز' }] };
test('قيود السداد والتحصيل والشطب والمقاصّة (بقرار المالك)', () => {
  const f = E.jePartnerIndex(ops2, org2);
  assert.equal(f({ id: 'invp:A' }, { code: '2101' }), 'مورد أ', 'سداد قديم مجمّع');
  assert.equal(f({ id: 'invp:A:pay7' }, { code: '2101' }), 'مورد أ', 'دفعة بتاريخها');
  assert.equal(f({ id: 'cip:P1' }, { code: '2101' }), 'مورد ز', 'سداد مركزي لوردية');
  assert.equal(f({ id: 'sir:R1' }, { code: '1380' }), 'عميل ب', 'تحصيل');
  assert.equal(f({ id: 'ecl:E1' }, { code: '1380' }), 'عميل هـ', 'شطب/استرداد');
  assert.equal(f({ id: 'ecl:E1:vat' }, { code: '2301' }), '', 'خارج حسابي الذمم');
  assert.equal(f({ id: 'cv:OV' }, { code: '2101' }), 'مورد و', 'مقاصّة: المورد على 2101');
  assert.equal(f({ id: 'cv:OV' }, { code: '1380' }), 'عميل و', 'مقاصّة: العميل على 1380');
});
test('إشعار دائن المبيعات، ومعرّف غير موجود في السداد/التحصيل', () => {
  const f = E.jePartnerIndex(ops2, org2);
  assert.equal(f({ id: 'si:SC' }, { code: '1380' }), 'عميل ب');
  assert.equal(f({ id: 'sir:NONE' }, { code: '1380' }), ''); assert.equal(f({ id: 'cip:NONE' }, { code: '2101' }), '');
  assert.equal(E.jePartnerIndex(ops2, {})({ id: 'cip:P1' }, { code: '2101' }), '', 'بلا بيانات المنشأة لا اسم ولا خطأ');
});

test('الاسم من بطاقة جهة الاتصال الحالية (v56.217) ويرجع للمحفوظ على المستند عند تعذّر الربط', () => {
  const o3 = { invoices: [{ id: 'A', supplierId: 'S1', supplierName: 'اسم قديم' }, { id: 'B', supplierId: 'GONE', supplierName: 'محفوظ' }],
    salesInvoices: [{ id: 'S', customerKey: 'cust:C1', buyer: { name: 'اسم قديم للعميل' } }],
    cashVouchers: [{ id: 'V', party: { t: 'sup', key: 'sup:S1', name: 'قديم' } }, { id: 'OV', kind: 'ov', supKey: 'sup:S1', custKey: 'cust:C1', supName: 'x', custName: 'y' }] };
  const g = { suppliers: [{ id: 'S1', name: 'مورد جديد الاسم' }], partners: [{ id: 'C1', name: 'عميل جديد الاسم' }] };
  const f = E.jePartnerIndex(o3, g);
  assert.equal(f({ id: 'inv:A' }, { code: '2101' }), 'مورد جديد الاسم');
  assert.equal(f({ id: 'inv:B' }, { code: '2101' }), 'محفوظ');
  assert.equal(f({ id: 'si:S' }, { code: '1380' }), 'عميل جديد الاسم');
  assert.equal(f({ id: 'cv:V' }, { code: '2101' }), 'مورد جديد الاسم');
  assert.equal(f({ id: 'cv:OV' }, { code: '2101' }), 'مورد جديد الاسم'); assert.equal(f({ id: 'cv:OV' }, { code: '1380' }), 'عميل جديد الاسم');
});
test('رصيد الطرف في النماذج: عرض فقط ومشروط بالمفتاح وموصول في النماذج الثلاثة', () => {
  const c = rd('mods/inv/PartyBalNote.jsx');
  assert.ok(!/commit|setDoc|updateDoc|localStorage/.test(c) && /supBalOn\(org\)/.test(c));
  assert.ok(/<PartyBalNote [^>]*kind="sup"/.test(rd('mods/inv/Suppliers.jsx')) && /<PartyBalNote [^>]*kind="cust"/.test(rd('mods/pos/SalesInvoices.jsx')) && /<PartyBalNote [^>]*kind=\{party\.t\}/.test(rd('mods/acct/CashVouchers.jsx')));
});
