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
