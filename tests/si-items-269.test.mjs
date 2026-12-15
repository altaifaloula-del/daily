/**
 * v56.269 — ربط بنود فواتير المبيعات وعروض الأسعار بالأصناف (org.siItems.on — مُطفأ افتراضيًا).
 * بيانات اصطناعية فقط. التصميم: docs/design/SALES_ITEM_LINES_SPEC.md
 * قبل التغيير: siStockMoves غير موجودة، والإشعار الدائن لا يُعيد شيئًا للمخزون، وstockCosting تتجاهل costRef.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const items = [
  { id: 'rug', name: 'سجادة 2×3', unit: 'حبة', type: 'stock', cost: 0 },
  { id: 'svc', name: 'تركيب', unit: 'خدمة', type: 'service' },
];
const org = (extra = {}) => ({ items, branches: [{ id: 'b1', name: 'الفرع 1' }], ...extra });
const inv = (o = {}) => ({ id: 'si1', no: 'فاتورة-2026-00001', kind: 'invoice', type: 'simplified', date: '2026-01-10', at: '2026-01-10T10:00:00.000Z', branchId: 'b1', whId: 'wh-main', by: 'م',
  lines: [{ desc: 'سجادة 2×3', qty: 3, price: 100, vatRate: 15, net: 300, vat: 45, itemId: 'rug' }, { desc: 'تركيب', qty: 1, price: 50, vatRate: 15, net: 50, vat: 7.5 }],
  net: 350, vat: 52.5, total: 402.5, terms: 'cash', ...o });
const cn = (o = {}) => ({ id: 'cn1', no: 'إشعار-2026-00001', kind: 'credit', refId: 'si1', date: '2026-01-20', at: '2026-01-20T10:00:00.000Z', branchId: 'b1', by: 'م',
  lines: [{ src: 0, desc: 'سجادة 2×3', qty: 1, price: 100, vatRate: 15, net: 100, vat: 15 }], net: 100, vat: 15, total: 115, terms: 'cash', ...o });

test('المفتاح مُطفأ افتراضيًا', () => {
  assert.equal(E.siItemsOn({}), false);
  assert.equal(E.siItemsOn({ siItems: {} }), false);
  assert.equal(E.siItemsOn({ siItems: { on: true } }), true);
});

test('الفاتورة: حركة «خصم مبيعات» لكل بند مربوط بصنف مخزني فقط — البند النصي والخدمي بلا حركة', () => {
  const mv = E.siStockMoves(org(), [], inv());
  assert.equal(mv.length, 1);
  assert.deepEqual({ id: mv[0].id, whId: mv[0].whId, itemId: mv[0].itemId, kind: mv[0].kind, qty: mv[0].qty, date: mv[0].date, auto: mv[0].auto },
    { id: 'si_si1_0', whId: 'wh-main', itemId: 'rug', kind: 'sale', qty: -3, date: '2026-01-10', auto: true });
  const svcLinked = inv({ lines: [{ desc: 'تركيب', qty: 1, price: 50, vatRate: 15, net: 50, vat: 7.5, itemId: 'svc' }] });
  assert.deepEqual(E.siStockMoves(org(), [], svcLinked), [], 'الصنف الخدمي لا رصيد له');
});

test('التوافق الرجعي: فاتورة قديمة بلا ربط، أو ضمن إغلاق الوردية، أو بلا مستودع ⇒ لا حركة', () => {
  const old = inv({ whId: undefined, lines: [{ desc: 'سجادة', qty: 3, price: 100, vatRate: 15, net: 300, vat: 45 }] });
  assert.deepEqual(E.siStockMoves(org(), [], old), []);
  assert.deepEqual(E.siStockMoves(org(), [], inv({ inClosing: true })), []);
  assert.deepEqual(E.siStockMoves(org(), [], inv({ whId: '' })), []);
});

test('الإشعار الدائن يُعيد الكمية لمستودع الفاتورة الأصلية بمرجع تكلفة حركتها', () => {
  const I = inv();
  const mv = E.siStockMoves(org(), [I], cn());
  assert.equal(mv.length, 1);
  assert.equal(mv[0].qty, 1); assert.equal(mv[0].whId, 'wh-main'); assert.equal(mv[0].itemId, 'rug');
  assert.equal(mv[0].costRef, 'sm:si_si1_0');
  assert.equal(mv[0].id, 'si_cn1_0');
  // إشعار خصم التعجيل (بلا src) لا يمس المخزون
  assert.deepEqual(E.siStockMoves(org(), [I], cn({ disc: true, lines: [{ desc: 'خصم تعجيل سداد', qty: 1, price: 10, vatRate: 15, net: 10, vat: 1.5 }] })), []);
});

test('التحويل مبسّطة ← ضريبية: الزوج بلا حركة، والإشعار اللاحق على الضريبية يرجع لأصل التحويل', () => {
  const I = inv();
  const c = { key: 'c1', name: 'شركة', tax: '300000000000003', address: 'الرياض', na: {} };
  const r = E.siConvert({ siConv: { on: true }, items }, { salesInvoices: [I] }, 'si1', c, { name: 'م' }, { date: '2026-01-15', invId: 'si2', cnId: 'cn0' });
  assert.ok(!r.err, r.err);
  assert.equal(r.inv.lines[0].itemId, 'rug', 'الربط ينتقل للضريبية'); assert.equal(r.inv.whId, 'wh-main');
  assert.deepEqual(E.siStockMoves(org(), [I], r.cn), [], 'إشعار التحويل بلا حركة');
  assert.deepEqual(E.siStockMoves(org(), [I, r.cn], r.inv), [], 'فاتورة التحويل بلا حركة');
  const later = cn({ id: 'cn9', refId: 'si2' });
  const mv = E.siStockMoves(org(), r.next.salesInvoices, later);
  assert.equal(mv.length, 1); assert.equal(mv[0].costRef, 'sm:si_si1_0', 'تكلفة حركة الأصل'); assert.equal(mv[0].whId, 'wh-main');
});

const opening = [
  { id: 'o1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 50, date: '2026-01-01', at: '2026-01-01T08:00:00.000Z' },
  { id: 'o2', itemId: 'rug', kind: 'in', qty: 10, unitCost: 70, date: '2026-01-02', at: '2026-01-02T08:00:00.000Z' },
];
const later = { id: 'o3', itemId: 'rug', kind: 'in', qty: 10, unitCost: 120, date: '2026-01-15', at: '2026-01-15T08:00:00.000Z' };

test('التكلفة: المرتجع بتكلفة البيع الأصلية لا بالمتوسط الجاري (المتوسط المرجّح)', () => {
  const I = inv(); const C = cn();
  const ops = { stockMoves: [...opening, ...E.siStockMoves(org(), [], I), later, ...E.siStockMoves(org(), [I], C)] };
  const SC = E.stockCosting(org(), ops, null, 'avg');
  assert.equal(SC.at['sm:si_si1_0'], 60, 'البيع بمتوسط 60 = (10×50 + 10×70) ÷ 20');
  assert.equal(SC.at['sm:si_cn1_0'], 60, 'المرتجع بـ 60 لا بالمتوسط الجاري بعد شراء 120');
  // بلا costRef (السلوك السابق) كان المرتجع بالمتوسط الجاري: (17×60 + 10×120) ÷ 27
  const noRef = { stockMoves: ops.stockMoves.map(m => m.costRef ? { ...m, costRef: undefined } : m) };
  assert.ok(Math.abs(E.stockCosting(org(), noRef, null, 'avg').at['sm:si_cn1_0'] - 82.2222) < 0.001);
});

test('التكلفة: المرتجع بتكلفة البيع الأصلية (FIFO)', () => {
  const I = inv(); const C = cn();
  const ops = { stockMoves: [...opening, ...E.siStockMoves(org(), [], I), later, ...E.siStockMoves(org(), [I], C)] };
  const SC = E.stockCosting(org(), ops, null, 'fifo');
  assert.equal(SC.at['sm:si_si1_0'], 50, 'FIFO: 3 من طبقة 50');
  assert.equal(SC.at['sm:si_cn1_0'], 50);
});

const perpOrg = () => org({ purchaseCfg: { perpetualFrom: '2026-01' } });
const stk = (A, id) => A.entries.find(e => e.id === 'stk:sm:' + id);
const amt = (e, code, side) => Math.round(e.lines.filter(l => l.code === code).reduce((a, l) => a + l[side], 0) * 100) / 100;

test('الجرد المستمر: الفاتورة تولّد قيد تكلفة المبيعات بالمحرك القائم، والإشعار يعكسه بالتكلفة نفسها', () => {
  const I = inv(); const C = cn();
  const ops = { stockMoves: [...opening, ...E.siStockMoves(org(), [], I), ...E.siStockMoves(org(), [I], C)] };
  const A = E.buildAccounting(perpOrg(), ops);
  const s = stk(A, 'si_si1_0'), r = stk(A, 'si_cn1_0');
  assert.ok(s && r);
  assert.equal(amt(s, '5505', 'debit'), 180, '3 × 60'); assert.equal(amt(s, '1601', 'credit'), 180);
  assert.equal(amt(r, '1601', 'debit'), 60, '1 × 60'); assert.equal(amt(r, '5505', 'credit'), 60);
  assert.ok(s.balanced && r.balanced);
  const B = E.stockByWh(perpOrg(), ops).byWh['wh-main'];
  assert.equal(B.rug, 18, '20 − 3 + 1');
});

test('الطريقة الدورية: حركة كمية فقط بلا قيد تكلفة إضافي (لا ازدواج)', () => {
  const I = inv();
  const ops = { stockMoves: [...opening, ...E.siStockMoves(org(), [], I)] };
  const A = E.buildAccounting(org(), ops);
  assert.equal(A.entries.filter(e => String(e.id).startsWith('stk:')).length, 0);
  assert.equal(E.stockByWh(org(), ops).byWh['wh-main'].rug, 17);
});

test('الرصيد السالب: تنبيه لا يمنع — الحارس المركزي لا يرفض حركة البيع', () => {
  const I = inv({ lines: [{ desc: 'سجادة', qty: 25, price: 100, vatRate: 15, net: 2500, vat: 375, itemId: 'rug' }] });
  const before = { stockMoves: opening };
  const after = { stockMoves: [...opening, ...E.siStockMoves(org(), [], I)] };
  assert.deepEqual(E.negStockChanges(org(), before, after), []);
  assert.deepEqual(E.siNegWarn(org(), before, 'wh-main', I.lines), [{ itemId: 'rug', need: 25, avail: 20 }]);
  assert.deepEqual(E.siNegWarn(org(), before, 'wh-main', inv().lines), [], 'الكمية متاحة');
});

test('البصمة: الفاتورة القديمة بلا ربط كما هي، وتعديل الصنف أو المستودع بعد الإصدار يكسر السلسلة', () => {
  const plain = { ...inv(), whId: undefined, lines: inv().lines.map(({ itemId, ...l }) => l) };
  const a = E.siStamp([], plain); const ok1 = E.siVerify([a]); assert.ok(ok1.ok);
  const b = E.siStamp([], inv()); assert.ok(E.siVerify([b]).ok);
  assert.notEqual(a.hash, b.hash);
  assert.equal(E.siVerify([{ ...b, lines: b.lines.map((l, i) => i === 0 ? { ...l, itemId: 'svc' } : l) }]).ok, false);
  assert.equal(E.siVerify([{ ...b, whId: 'wh-x' }]).ok, false);
});

test('عرض السعر: الربط بالصنف ينتقل في sqCalc، والبند النصي كما هو', () => {
  const C = E.sqCalc([{ desc: 'سجادة', qty: '2', price: '100', vatRate: '15', itemId: 'rug' }, { desc: 'تركيب', qty: '1', price: '50', vatRate: '15' }]);
  assert.equal(C.lines[0].itemId, 'rug');
  assert.equal('itemId' in C.lines[1], false);
});
