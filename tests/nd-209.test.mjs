// v56.209 — إيضاحات ND-01..03: أعمار الذمم المدينة بالاستحقاق (11.43)، استحقاق ذمم الموردين (11.43A)، نص نهاية الخدمة (28.41/28.19)
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const AS = '2026-12-31';
const org = (on, ecl) => ({ company: {}, ...(on ? { ndPack: { on: true } } : {}), ...(ecl ? { ecl: { on: true, expAcc: '5290', allowAcc: '1390' } } : {}),
  partners: [{ id: 'c1', key: 'cust:c1', name: 'عميل أ', type: 'customer' }, { id: 'c2', key: 'cust:c2', name: 'عميل ب', type: 'customer' }],
  suppliers: [{ id: 's1', name: 'مورد أ' }] });
const si = (id, ck, date, due, total, receipts = []) => ({ id, no: id, kind: 'invoice', terms: 'credit', customerKey: ck, date, dueDate: due, total, receipts });
const ops = () => ({
  salesInvoices: [
    si('i1', 'cust:c1', '2026-12-20', '2027-01-19', 1000),                 // لم يستحق
    si('i2', 'cust:c1', '2026-11-01', '2026-12-15', 500),                  // متأخر 16 يومًا
    si('i3', 'cust:c2', '2026-06-01', '2026-07-01', 800, [{ date: '2026-12-01', amount: 300 }]),   // متأخر ~6 أشهر، مفتوح 500
    si('i4', 'cust:c2', '2027-01-05', '2027-02-04', 999),                  // بعد تاريخ القوائم — مستبعد
  ],
  invoices: [
    { id: 'p1', supplierId: 's1', invoiceNo: 'P1', date: '2026-10-01', dueDate: '2026-11-01', amount: 400 },   // متأخر ⇒ خلال شهر
    { id: 'p2', supplierId: 's1', invoiceNo: 'P2', date: '2026-12-10', dueDate: '2027-02-15', amount: 600 },   // 46 يومًا
  ],
  eclDocs: [{ id: 'e1', kind: 'prov', status: 'approved', customerKey: 'cust:c2', amount: 200, date: '2026-12-30' },
    { id: 'e2', kind: 'prov', status: 'approved', customerKey: 'cust:c2', amount: 50, date: '2027-01-10' }],   // بعد التاريخ — لا يدخل
});

test('المفتاح مُطفأ افتراضيًا ولا إيضاحات جديدة', () => {
  assert.equal(E.ndOn({}), false); assert.equal(E.ndOn(org(true)), true);
  const keys = (o) => E.notesPack(o, ops(), E.buildAccounting(o, ops()), '2026-01-01', AS).notes.map(x => x.key);
  const off = keys(org(false)); assert.ok(!off.includes('arage') && !off.includes('apmat'));
  const on = keys(org(true)); assert.ok(on.includes('arage') && on.includes('apmat'), 'مع التفعيل يظهر الإيضاحان');
});

test('ND-01: الفئات بتاريخ الاستحقاق وتطابق إجمالي أعمار العملاء', () => {
  const A = E.ndArAging(org(true), ops(), AS);
  const g = Object.fromEntries(A.rows.map(r => [r.label, r.gross]));
  assert.equal(g['لم يستحق بعد'], 1000);
  assert.equal(g['متأخر حتى شهر'], 500);
  assert.equal(g['متأخر من 3 أشهر إلى سنة'], 500);
  assert.equal(A.tot.gross, 2000); assert.equal(A.ok, true);
  assert.equal(A.tot.allow, 0, 'بلا تفعيل المخصص لا مخصص');
});

test('ND-01: المخصص كما في التاريخ ويوزَّع على الأقدم أولًا', () => {
  const A = E.ndArAging(org(true, true), ops(), AS);
  assert.equal(A.tot.allow, 200, 'مستند ما بعد التاريخ مستبعد');
  const r = A.rows.find(x => x.label === 'متأخر من 3 أشهر إلى سنة'); assert.equal(r.allow, 200); assert.equal(r.net, 300);
  assert.equal(A.tot.net, 1800);
});

test('ND-02: المتأخر في أقرب فئة والباقي بأيام حتى الاستحقاق', () => {
  const M = E.ndApMaturity(org(true), ops(), AS);
  assert.equal(M.rows[0].close, 400); assert.match(M.rows[0].label, /يشمل المستحق المتأخر/);
  assert.equal(M.rows[1].close, 600); assert.equal(M.total, 1000); assert.equal(M.ok, true);
});

test('ND-02: السداد يُخصم من الأقدم', () => {
  const o = ops(); o.invoices[0].payments = [{ date: '2026-11-05', amount: 400 }];
  const M = E.ndApMaturity(org(true), o, AS); assert.equal(M.rows[0].close, 0); assert.equal(M.total, 600); assert.equal(M.ok, true);
});

test('ND-03: نص نهاية الخدمة يذكر التبسيط وسببه', () => {
  assert.match(E.ND_EOSB_TXT, /28\.19/); assert.match(E.ND_EOSB_TXT, /غير ممولة/); assert.match(E.ND_EOSB_TXT, /تكلفة أو جهدًا غير مبرر/);
});

test('بلا تاريخ نهاية (كل الفترات) تُحسب الأعمار كما في اليوم لا «لم يستحق» لكل شيء', () => {
  const A = E.ndArAging(org(true), ops(), '');
  assert.equal(A.rows[0].gross < A.tot.gross, true, 'المتأخر لا يُصنَّف غير مستحق');
});
