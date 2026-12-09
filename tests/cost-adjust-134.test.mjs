/* v56.134 — مستند تعديل التكلفة (قرار المالك 2026-12-08): مطفأ ⇒ الدفاتر والتكلفة كما هي حرفيًا؛ مفعّل ومعتمد ⇒
   الرصيد القائم بتاريخ المستند يُعاد تقييمه، والفرق على 5506، وما صُرف قبله لا يتغير، والمخزون في الأستاذ = تقييمه. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const r2 = (n) => Math.round(n * 100) / 100;
const org = (on, extra) => ({ branches: [{ id: 'b1', name: 'فرع' }], items: [{ id: 'i1', name: 'دقيق', unit: 'كيلو', cost: 10, type: 'stock' }],
  purchaseCfg: { perpetualFrom: '2026-01' }, ...(on ? { costAdjCfg: { on: true } } : {}), ...(extra || {}) });
const ops = (adj) => ({
  invoices: [{ id: 'p1', supplierName: 'مورد', invoiceNo: 'P-1', amount: 1000, date: '2026-01-05', lines: [{ stock: true, net: 1000, itemId: 'i1' }] }],
  stockMoves: [
    { id: 'm1', date: '2026-01-05', at: '2026-01-05T09:00:00Z', itemId: 'i1', kind: 'purchase', qty: 100, unitCost: 10, invoiceId: 'p1' },
    { id: 'o1', date: '2026-01-07', at: '2026-01-07T09:00:00Z', itemId: 'i1', kind: 'out', qty: -40 },
    { id: 'o2', date: '2026-01-15', at: '2026-01-15T09:00:00Z', itemId: 'i1', kind: 'out', qty: -60 }],
  costAdjs: adj ? [adj] : [] });
const doc = (nc, st) => ({ id: 'ca1', no: 'CA-1', date: '2026-01-10', itemId: 'i1', newCost: nc, reason: 'تصحيح سعر الشراء', status: st || 'posted', by: 'منى', byId: 'u1', apBy: 'ليلى', apById: 'u2' });
const bal = (A, re) => r2(A.entries.reduce((t, e) => t + e.lines.filter(l => re.test(String(l.code))).reduce((a, l) => a + l.debit - l.credit, 0), 0));

test('مطفأ: المستند المعتمد لا يغيّر الدفاتر ولا التكلفة ولا الحسابات (مطابقة حرفية)', () => {
  const A0 = E.buildAccounting(org(false), ops(null)), A1 = E.buildAccounting(org(false), ops(doc(12)));
  assert.equal(JSON.stringify(A1), JSON.stringify(A0));
  assert.equal(JSON.stringify(E.stockCosting(org(false), ops(doc(12)))), JSON.stringify(E.stockCosting(org(false), ops(null))));
  // مفعّل بلا مستندات معتمدة: القيود والتكلفة كما هي (الحساب 5506 يظهر في الدليل فقط)
  const A2 = E.buildAccounting(org(true), ops(doc(12, 'pending')));
  assert.equal(JSON.stringify(A2.entries), JSON.stringify(A0.entries));
  assert.ok(A2.accounts.some(a => a.code === '5506')); assert.ok(!A0.accounts.some(a => a.code === '5506'));
  // الطريقة الدورية: لا أثر
  const per = org(true, { purchaseCfg: {} });
  assert.equal(JSON.stringify(E.buildAccounting(per, ops(doc(12))).entries), JSON.stringify(E.buildAccounting(org(false, { purchaseCfg: {} }), ops(doc(12))).entries));
});

test('مفعّل ومعتمد (رفع): الرصيد 60 × (12 − 10) = 120 مدين المستودع / دائن 5506، والصرف اللاحق بالتكلفة الجديدة، والسابق كما هو', () => {
  const A = E.buildAccounting(org(true), ops(doc(12))), A0 = E.buildAccounting(org(false), ops(null));
  const e = A.entries.find(x => x.id === 'cadj:ca1'); assert.ok(e); assert.equal(e.date, '2026-01-10'); assert.equal(e.balanced, true);
  assert.deepEqual(e.lines.map(l => [l.code, l.debit, l.credit]), [['1601', 120, 0], ['5506', 0, 120]]);
  const SC = E.stockCosting(org(true), ops(doc(12)));
  assert.equal(SC.at['sm:o1'], 10, 'الصرف قبل المستند لا يتغير'); assert.equal(SC.at['sm:o2'], 12, 'الصرف بعده بالتكلفة الجديدة');
  assert.equal(JSON.stringify(A.entries.find(x => x.id === 'stk:sm:o1')), JSON.stringify(A0.entries.find(x => x.id === 'stk:sm:o1')));
  assert.equal(bal(A, /^1601/), 0, 'نفد الرصيد ⇒ المخزون صفر في الأستاذ');
  assert.equal(bal(A, /^5506$/), -120); assert.ok(A.entries.every(x => x.balanced));
  const P = E.costAdjPreview(org(true), ops(null), doc(12));
  assert.deepEqual(P, { qty: 60, oldCost: 10, newCost: 12, delta: 120 });
});

test('مفعّل ومعتمد (تخفيض): الفرق مدين 5506 / دائن المستودع، والسجل الفرعي للمخزون بلا فرق', () => {
  const o = ops(doc(8)); o.stockMoves = o.stockMoves.filter(m => m.id !== 'o2');
  const A = E.buildAccounting(org(true), o), e = A.entries.find(x => x.id === 'cadj:ca1');
  assert.deepEqual(e.lines.map(l => [l.code, l.debit, l.credit]), [['5506', 120, 0], ['1601', 0, 120]]);
  assert.equal(bal(A, /^1601/), 480, '60 × 8');
  const chk = E.subledgerChecks(A, { ...org(true), subledgerChk: { on: true } }, o, '2026-01').find(x => x.k === 'stksub');
  assert.equal(chk.n, 0, chk.ar);
});

test('الوارد أولًا: كل طبقات الرصيد تأخذ التكلفة الجديدة', () => {
  const o2 = org(true, { costCfg: { method: 'fifo' } }), A = E.buildAccounting(o2, ops(doc(12)));
  assert.equal(E.stockCosting(o2, ops(doc(12))).at['sm:o2'], 12);
  assert.equal(bal(A, /^1601/), 0); assert.equal(bal(A, /^5506$/), -120);
});

test('المصدر: مركزي في الحفظ، والاعتماد لغير المنشئ، والقفل والسبب، والمفتاح لا يُكتب إلا إن فُعّل', () => {
  assert.ok(E.CORE_COLS.includes('costAdjs'));
  const s = rd('mods/inv/CostAdjust.jsx');
  assert.match(s, /periodLocked\(org, f\.date\)/); assert.match(s, /periodLocked\(org, x\.date\)/);
  assert.match(s, /x\.byId === me\.id \|\| x\.by === me\.name/);
  assert.match(s, /reason\.trim\(\)\.length < 5/);
  assert.match(s, /if \(ok === false\) return/);
  assert.match(s, /actionType: approve \? 'approve' : 'reject', targetType: 'cost_adjust'/); assert.match(s, /actionType: 'create', targetType: 'cost_adjust'/);   // سجل التدقيق للإنشاء والاعتماد والرفض
  const pc = rd('mods/inv/PurchaseCfg.jsx'); assert.match(pc, /data-costadjcfg/); assert.match(pc, /costAdjOn\(org\) \|\| \(org && org\.costAdjCfg\) != null/);
});
