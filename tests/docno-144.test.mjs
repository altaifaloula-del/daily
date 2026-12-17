/** v56.144 — سياسة ترقيم المستندات (org.docNo، معطّلة افتراضيًا). */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import { docNoNext, docNoOn, docNoPer, posInvNo, posCrnNo } from '../je-core.js';
let E; before(async () => { E = await buildEngine(); });
const ON = { docNo: { on: true } }, ONM = { docNo: { on: true, per: 'm' } };
test('الرقم التالي: لكل رمز وسنة، والشهري لكل شهر، ولا يختلط بالصيغ القديمة', () => {
  const L = [{ no: 'RV-000077' }, { no: 'RV-2026-000004' }, { no: 'RV-2025-000099' }, { no: 'PV-2026-000050' }, { no: 'RV-2026-03-0002' }];
  assert.equal(docNoNext(L, 'no', 'RV', '2026-07-01', 'y'), 'RV-2026-000005'); assert.equal(docNoNext(L, 'no', 'RV', '2027-01-01', 'y'), 'RV-2027-000001');
  assert.equal(docNoNext(L, 'no', 'RV', '2026-03-09', 'm'), 'RV-2026-03-0003'); assert.equal(docNoNext([], 'no', 'PO', '2026-12-09', 'y'), 'PO-2026-000001');
  assert.deepEqual([docNoOn({}), docNoOn({ docNo: { on: 1 } }), docNoPer(ON), docNoPer(ONM)], [false, false, 'y', 'm']);
});
test('السندات: معطّلة كما كانت، ومفعّلة بالسنة من تاريخ السند', () => {
  const ops = { cashVouchers: [{ no: 'RV-000012' }, { no: 'RV-2026-000003' }] };
  assert.equal(E.cvNextNo(ops, 'rv'), 'RV-000013'); assert.equal(E.cvNextNo(ops, 'rv', ON, '2026-05-01'), 'RV-2026-000004'); assert.equal(E.cvNextNo(ops, 'pv', ONM, '2026-05-01'), 'PV-2026-05-0001');
});
test('فواتير الموردين: الجديدة BILL بسنة تاريخها، والمستوردة تبقى PJ، ومعطّلة كما كانت', () => {
  const prev = [{ id: 'o', date: '2026-01-01', jeNo: 'PJ-000009' }], next = [...prev, { id: 'a', date: '2026-03-02' }, { id: 'b', date: '2026-02-01' }, { id: 'c', date: '2026-02-01', importBatch: 'x' }];
  const on = E.pjStamp(prev, next, ON); assert.deepEqual(on.map(i => i.jeNo), ['PJ-000009', 'BILL-2026-000002', 'BILL-2026-000001', 'PJ-000010']);
  assert.deepEqual(E.pjStamp(prev, next).map(i => i.jeNo), ['PJ-000009', 'PJ-000012', 'PJ-000010', 'PJ-000011']);
});
test('نقطة البيع: رقم الفاتورة من عدّاد الجهاز المستمر', () => { assert.equal(posInvNo(2, 'D1', 37), 'INV-2-D1-00000037'); assert.equal(posCrnNo(1, 'K', 5), 'CRN-1-K-00000005'); });
test('الربط: الدوال مستعملة في مواضعها', () => {
  const r = (f) => fs.readFileSync(f, 'utf8'); assert.match(r('mods/pos/PosApp.jsx'), /invNo: posInvNoOf\(org, br, bi, devTag, \(prev\.icv \|\| 0\) \+ 1\)/); assert.match(r('mods/pos/PosApp.jsx'), /invNo: posRetNoOf\(/);   // v56.344: عبر رمز الفرع (بلا الرموز = posInvNo/posCrnNo حرفيًا)
  assert.match(r('mods/inv/Suppliers.jsx'), /docNoNext\(ops\.purchaseOrders, 'poNo', 'PO'/); assert.match(r('mods/acct/CashVouchers.jsx'), /cvNextNo\(d, f\.kind, org, v\.date\)/); assert.match(r('App.jsx'), /pjStamp\(d\.invoices, r\.invoices, orgNow\.current\)/);
});
