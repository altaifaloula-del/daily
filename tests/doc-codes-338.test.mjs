/** v56.338 — الرموز الموحّدة (طلب المالك 2026-12-16): MISC للقيود، BILL للمشتريات، INV للمبيعات. org.docNo.codes معطّل افتراضيًا، وللجديد فقط. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import { codesStamp, CODE_COLS, docCodesOn, jePre, jeAlias, jeNumOn, jeNumPer, jeStamp, docStamp, docNoOn, docNoPer, docNoNext } from '../je-core.js';
let E; before(async () => { E = await buildEngine(); });
const CD = { docNo: { codes: true } }, OFF = {}, DN = { docNo: { on: true } };

test('المفتاح معطّل افتراضيًا ولا يُفعَّل إلا بـ true صريحة', () => {
  assert.deepEqual([docCodesOn(OFF), docCodesOn({ docNo: { codes: 1 } }), docCodesOn(CD)], [false, false, true]);
  assert.deepEqual([jePre(OFF), jePre(CD), jeAlias(OFF), jeAlias(CD)], ['JV', 'MISC', '', 'JV']);
  assert.deepEqual([jeNumOn(OFF), jeNumOn(CD), jeNumOn(DN), jeNumOn({ jeCtl: { on: true } })], [false, true, true, true]);
  assert.deepEqual([jeNumPer({ docNo: { codes: true, per: 'y' } }), jeNumPer({ jeCtl: { on: true, per: 'm' } }), jeNumPer(CD), jeNumPer(DN)], ['y', 'm', 'm', 'y'], 'شهري افتراضيًا مع الرموز (قرار المالك)، وسنوي صريح ممكن، وسياسة الترقيم وحدها كما كانت');
  assert.deepEqual([docNoOn(CD), docNoPer(CD), docNoPer(DN), docNoOn(OFF)], [true, 'm', 'y', false]);
});

test('القيد اليدوي: MISC يكمل عدّ JV في السنة نفسها، والقديم لا يتغير، ولا تكرار', () => {
  const old = [{ id: 'a', date: '2026-02-01', status: 'posted', jeNo: 'JV-2026-000123' }, { id: 'b', date: '2025-12-30', status: 'posted', jeNo: 'JV-2025-000400' }];
  const snap = JSON.stringify(old);
  const R = jeStamp(old, [{ id: 'n1', date: '2026-12-16', status: 'posted' }, { id: 'n2', date: '2026-12-16', status: 'posted' }], 'y', CD);
  assert.deepEqual(R.map(r => r.jeNo).sort(), ['MISC-2026-000124', 'MISC-2026-000125']);
  assert.equal(JSON.stringify(old), snap, 'القائمة القديمة لم تُمس');
  // بلا المفتاح: كما كان حرفيًا
  assert.equal(jeStamp(old, [{ id: 'n3', date: '2026-12-16', status: 'posted' }], 'y')[0].jeNo, 'JV-2026-000124');
  // بعد أول MISC يستمر العدّ من MISC وJV معًا
  const L2 = [...old, { id: 'm', date: '2026-12-01', status: 'posted', jeNo: 'MISC-2026-000130' }];
  assert.equal(jeStamp(L2, [{ id: 'n4', date: '2026-12-20', status: 'posted' }], 'y', CD)[0].jeNo, 'MISC-2026-000131');
  // سنة جديدة تبدأ من 1
  assert.equal(jeStamp(L2, [{ id: 'n5', date: '2027-01-02', status: 'posted' }], 'y', CD)[0].jeNo, 'MISC-2027-000001');
  // المعلّق لا يأخذ رقمًا (الرقم عند الترحيل)
  assert.equal(jeStamp(old, [{ id: 'p', date: '2026-12-16', status: 'pending' }], 'y', CD)[0].jeNo, undefined);
  // الرقم يطابق شكل القواعد المحمية (fin_journal)
  assert.match('MISC-2026-000124', /^[A-Z]{1,6}-[0-9]{4}(-[0-9]{2})?-[0-9]{4,8}$/);
  // docStamp بلا alias يبقى كما كان
  assert.equal(docStamp(old, ['x'], 'JV', 'jeNo', 'y').length, 2);
});

test('القيود الدورية: MISC عند المفتاح، وJV بلا تغيير عند سياسة الترقيم وحدها', () => {
  const src = fs.readFileSync('App.jsx', 'utf8');
  assert.match(src, /const R = jeNumOn\(org\) \? jeStamp\(d\.journalManual, recs, jeNumPer\(org\), org\) : recs;/);
});

test('المشتريات: قيد فاتورة المورد BILL حتى لو كانت سياسة الترقيم مطفأة، والقديم PJ يبقى', () => {
  const prev = [{ id: 'o', date: '2026-01-01', jeNo: 'PJ-000009' }], next = [...prev, { id: 'a', date: '2026-03-02' }, { id: 'c', date: '2026-02-01', importBatch: 'x' }];
  assert.deepEqual(E.pjStamp(prev, next, CD).map(i => i.jeNo), ['PJ-000009', 'BILL-2026-03-0001', 'PJ-000010'], 'شهري مع الرموز');
  assert.deepEqual(E.pjStamp(prev, next, { docNo: { codes: true, per: 'y' } }).map(i => i.jeNo), ['PJ-000009', 'BILL-2026-000001', 'PJ-000010']);
  const rn = [...prev, { id: 'b2', date: '2026-12-16' }, { id: 'r1', date: '2026-12-16', creditNote: true }, { id: 'r2', date: '2026-12-17', creditNote: true }];
  assert.deepEqual(E.pjStamp(prev, rn, CD).map(i => i.jeNo), ['PJ-000009', 'BILL-2026-12-0001', 'RBILL-2026-12-0001', 'RBILL-2026-12-0002'], 'مرتجع المشتريات RBILL بعدّاد مستقل');
  assert.deepEqual(E.pjStamp(prev, rn, DN).map(i => i.jeNo), ['PJ-000009', 'BILL-2026-000001', 'BILL-2026-000002', 'BILL-2026-000003'], 'سياسة الترقيم وحدها كما كانت');
  assert.deepEqual(E.pjStamp(prev, next, OFF).map(i => i.jeNo), ['PJ-000009', 'PJ-000011', 'PJ-000010'], 'بلا المفتاح كما كان');
  const src = fs.readFileSync('mods/inv/Suppliers.jsx', 'utf8');
  assert.match(src, /const pre = \(docCodesOn\(org\) \? 'BILL-' : 'INV-'\) \+ today\(\)/, 'الرقم الآلي لفاتورة المورد بلا رقم: BILL بدل INV');
});

const si = (o) => ({ id: o.id, kind: o.kind || 'invoice', type: 'simplified', date: o.date || '2026-12-16', lines: [{ desc: 'صنف', qty: 1, price: 100, vatRate: 15, net: 100, vat: 15 }], net: 100, vat: 15, total: 115, terms: 'cash' });
test('المبيعات: INV يكمل عدّاد الفواتير نفسه، والإشعارات بلا تغيير، والسلسلة سليمة، والقديم لا يتغير', () => {
  let L = []; L.push(E.siStamp(L, si({ id: 's1' }), OFF)); L.push(E.siStamp(L, si({ id: 's2' }), OFF)); L.push(E.siStamp(L, { ...si({ id: 'c1', kind: 'credit' }), refId: 's1' }, OFF));
  const snap = JSON.stringify(L);
  assert.deepEqual(L.map(x => x.no), ['فاتورة-2026-00001', 'فاتورة-2026-00002', 'إشعار-2026-00001']);
  const n3 = E.siStamp(L, si({ id: 's3' }), CD); L = [...L, n3];
  assert.equal(n3.no, 'INV-2026-00003', 'يكمل العدّاد ولا يبدأ من 1');
  assert.equal(n3.icv, 4); assert.equal(n3.pih, JSON.parse(snap)[2].hash, 'ICV/PIH مستمران');
  const c2 = E.siStamp(L, { ...si({ id: 'c2', kind: 'credit' }), refId: 's3' }, CD); L = [...L, c2];
  assert.equal(c2.no, 'RINV-2026-00002', 'مرتجع المبيعات RINV يكمل عدّاد الإشعارات');
  assert.equal(JSON.stringify(L.slice(0, 3)), snap, 'المستندات القديمة لم تُمس');
  assert.equal(E.siVerify(L).ok, true, 'سلسلة البصمات سليمة بعد الخلط');
  const nos = L.map(x => x.no); assert.equal(new Set(nos).size, nos.length, 'لا تكرار');
  assert.equal(E.siStamp(L, si({ id: 's9', date: '2027-01-01' }), CD).no, 'INV-2027-00001');
});

test('التحويل المخزني والسندات وأوامر الشراء: شهري مع الرموز', () => {
  assert.equal(docNoNext([{ no: 'TRF-20261201-ABC' }, { no: 'TRF-2026-12-0004' }], 'no', 'TRF', '2026-12-16', docNoPer(CD)), 'TRF-2026-12-0005');
  assert.equal(E.cvNextNo({ cashVouchers: [{ no: 'RV-000012' }] }, 'rv', CD, '2026-12-16'), 'RV-2026-12-0001');
  assert.match(fs.readFileSync('mods/inv/WarehousesPanel.jsx', 'utf8'), /no: docCodesOn\(org\) \? docNoNext\(list, 'no', 'TRF', today\(\), docNoPer\(org\)\)/);
});

test('البحث: يجد القديم والجديد وبلا حساسية لحالة الأحرف، ورقم القيد الثابت في بحث القيود', () => {
  const s = fs.readFileSync('mods/pos/SalesInvoices.jsx', 'utf8');
  assert.match(s, /String\(v\)\.toLowerCase\(\)\.includes\(q\.trim\(\)\.toLowerCase\(\)\)/);
  assert.match(fs.readFileSync('mods/shell/JeApp.jsx', 'utf8'), /no: r => \[r\._no, r\._no0, r\.jeNo \|\| ''\]/);
  const q = 'inv-2026'; const rows = ['فاتورة-2026-00001', 'INV-2026-00003'].filter(n => n.toLowerCase().includes(q.toLowerCase()));
  assert.deepEqual(rows, ['INV-2026-00003']);
});

test('الإعداد في بطاقة ترقيم المستندات ويُسجَّل في سجل التدقيق', () => {
  const s = fs.readFileSync('mods/admin/DocNoCard.jsx', 'utf8');
  assert.match(s, /data-doccodes checked=\{cd\}/); assert.match(s, /set\(\{ codes: !cd \}/);
  const a = fs.readFileSync('mods/acct/Accounting.jsx', 'utf8');
  assert.match(a, /docStamp\(d\.journalManual, \[\.\.\.P\], jePre\(org\), 'jeNo', jePer, false, jeAlias\(org\)\)/);
  assert.match(a, /jeStamp\(d\.journalManual, rs, jePer, org\)/);
});

test('كل مستند تسلسلي: الطبقة المركزية ترقّم الجديد فقط (طلبات وتحويلات وطلبات شراء وعروض أسعار ودفعات وتحصيلات) ولا تمس القديم ولا الموقَّع', () => {
  const prev = { whTransfers: [{ id: 'a', no: 'TRF-20261101-AAA', date: '2026-11-01' }, { id: 'a2', no: 'REQ-2026-12-0004', date: '2026-12-01' }], rfqs: [{ id: 'q0', no: 'RFQ-000007' }],
    invoices: [{ id: 'i1', date: '2026-12-01', payments: [{ id: 'legacy', amount: 9 }, { id: 'p1', amount: 5, no: 'PAY-2026-12-0001' }, { id: 'p0', amount: 4 }] }],
    salesInvoices: [{ id: 's1', no: 'INV-2026-00001', receipts: [{ id: 'r0', amount: 10 }] }] };
  const snap = JSON.stringify(prev);
  const next = { ...prev, whTransfers: [{ id: 'b', no: 'REQ-20261216-XYZ', date: '2026-12-16' }, { id: 'c', no: 'TRF-20261216-QQQ', date: '2026-12-16', sigSubmit: 'g1' }, ...prev.whTransfers],
    purchaseReqs: [{ id: 'pr', no: 'PR-20261216-K1', date: '2026-12-16' }], rfqs: [{ id: 'q1', no: 'RFQ-000008', date: '2026-12-16' }, ...prev.rfqs],
    invoices: [{ ...prev.invoices[0], payments: [...prev.invoices[0].payments, { id: 'p2', amount: 3, date: '2026-12-16' }] }, { id: 'i2', date: '2026-12-16', payments: [{ id: 'p3', amount: 7 }] }],
    salesInvoices: [{ ...prev.salesInvoices[0], receipts: [...prev.salesInvoices[0].receipts, { id: 'r1', amount: 20, date: '2026-12-16' }] }] };
  const r = codesStamp(prev, next, CD, '2026-12-16');
  assert.deepEqual(r.whTransfers.map(x => x.no), ['REQ-2026-12-0005', 'TRF-20261216-QQQ', 'TRF-20261101-AAA', 'REQ-2026-12-0004'], 'الجديد يكمل عدّ رمزه في الشهر، والموقَّع والقديم كما هما');
  assert.equal(r.purchaseReqs[0].no, 'PR-2026-12-0001'); assert.deepEqual(r.rfqs.map(x => x.no), ['RFQ-2026-12-0001', 'RFQ-000007']);
  assert.deepEqual(r.invoices[0].payments.map(y => y.no), [undefined, 'PAY-2026-12-0001', undefined, 'PAY-2026-12-0002'], 'الدفعة القديمة بلا رقم تبقى بلا رقم');
  assert.equal(r.invoices[1].payments[0].no, 'PAY-2026-12-0003');
  assert.deepEqual(r.salesInvoices[0].receipts.map(y => y.no), [undefined, 'RCPT-2026-000001'], 'تحصيل المبيعات سنوي');
  assert.equal(JSON.stringify(prev), snap, 'القديم لم يُمس');
  assert.equal(codesStamp(prev, next, OFF, '2026-12-16'), next, 'بلا الرموز: كما كان حرفيًا');
  assert.equal(codesStamp(prev, prev, CD, '2026-12-16'), prev, 'بلا تغيير لا شيء يُرقَّم');
  assert.ok(CODE_COLS.includes('zakatDocs') && CODE_COLS.includes('invWd'));
  assert.match(fs.readFileSync('App.jsx', 'utf8'), /if \(r\) r = codesStamp\(d, r, orgNow\.current, today\(\)\);/);
});
