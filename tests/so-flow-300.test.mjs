/**
 * v56.300 — أمر البيع والتسليم (org.soFlow.on — مُطفأ افتراضيًا). بيانات اصطناعية فقط. التصميم: docs/design/SALES_ORDER_DELIVERY_SPEC.md
 * قرارات المالك 2026-12-15: لا أثر قبل موافقة العميل؛ «كل شيء عند التسليم» (المخزون وتكلفة المبيعات بالمحرك القائم)؛
 * الفاتورة من الأمر بلا حركة مخزون؛ إرجاع التسليم بتكلفته الأصلية؛ الرصيد السالب «يسمح مع تنبيه».
 * قبل التغيير: الدوال غير موجودة (soProgress/dnPlan/…)، والفاتورة ذات soId تولّد حركات si_ (ازدواج).
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

const items = [{ id: 'rug', name: 'سجادة 2×3', unit: 'حبة', type: 'stock', cost: 0 }, { id: 'svc', name: 'تركيب', unit: 'خدمة', type: 'service' }];
const org = (x = {}) => ({ items, branches: [{ id: 'b1', name: 'الفرع 1' }], siItems: { on: true }, soFlow: { on: true }, docPlus: { on: true }, ...x });
const perp = (x = {}) => org({ purchaseCfg: { perpetualFrom: '2026-01' }, ...x });
const opening = [
  { id: 'o1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 50, date: '2026-01-01', at: '2026-01-01T08:00:00.000Z' },
  { id: 'o2', itemId: 'rug', kind: 'in', qty: 10, unitCost: 70, date: '2026-01-02', at: '2026-01-02T08:00:00.000Z' },
];
const quote = (o = {}) => ({ id: 'q1', no: 'QT-2026-0001', date: '2026-01-03', validUntil: '2026-02-28', customerKey: 'c1', buyer: { name: 'شركة العميل' }, status: 'sent',
  lines: [{ desc: 'سجادة 2×3', qty: 10, price: 100, vatRate: 15, net: 1000, vat: 150, itemId: 'rug' }, { desc: 'تركيب', qty: 1, price: 50, vatRate: 15, net: 50, vat: 7.5 }],
  net: 1050, vat: 157.5, total: 1207.5, ...o });
const me = { name: 'المحاسب', id: 'u1', role: 'finance_department' };
const keeper = { name: 'أمين المستودع', id: 'u2', role: 'cost_controller' };
const TD = '2026-01-31';
const approved = () => E.sqApprove(quote(), { date: '2026-01-04', method: 'email', ref: 'رسالة 12' }, me, '2026-01-04T09:00:00.000Z');
/** عرض معتمد ← أمر بيع (فرع b1) على ops المعطاة */
const withOrder = (ops = {}, O = org()) => { const r = E.soCreate(O, { stockMoves: opening, ...ops, salesQuotes: [approved()] }, 'q1', { date: '2026-01-05', branchId: 'b1', whId: 'wh-main', id: 'so1', at: '2026-01-05T09:00:00.000Z', td: TD }, me); assert.ok(!r.err, r.err); return r; };
const deliver = (d, qty, o = {}, O = org(), who = keeper) => E.dnPlan(O, d, 'so1', { date: '2026-01-06', qtys: { 0: qty }, at: '2026-01-06T10:00:00.000Z', td: TD, ...o }, who);
const invFrom = (O, d, qtys, o = {}) => { const so = d.salesOrders.find(x => x.id === 'so1');
  const lines = E.soInvoiceDraft(O, d, so).filter(l => qtys[l.soLine] != null).map(l => ({ ...l, qty: qtys[l.soLine], net: Math.round(qtys[l.soLine] * l.price * 100) / 100, vat: Math.round(qtys[l.soLine] * l.price * l.vatRate) / 100 }));
  return { id: o.id || 'si1', no: o.no || 'فاتورة-2026-00001', kind: 'invoice', type: 'standard', soId: 'so1', branchId: 'b1', date: o.date || '2026-01-07', at: (o.date || '2026-01-07') + 'T11:00:00.000Z', customerKey: 'c1', buyer: { name: 'شركة العميل' },
    lines: E.soInvLines(O, d, so, lines, o.date || '2026-01-07'), terms: 'credit', by: 'م', ...o }; };
const stk = (A, id) => A.entries.find(e => e.id === 'stk:sm:' + id);
const amt = (e, code, side) => Math.round(e.lines.filter(l => l.code === code).reduce((a, l) => a + l[side], 0) * 100) / 100;

test('المفتاح مُطفأ افتراضيًا، ويتطلب ربط البنود بالأصناف وعروض الأسعار', () => {
  assert.equal(E.soOn({}), false);
  assert.equal(E.soOn({ soFlow: { on: true } }), false, 'بلا ربط الأصناف وعروض الأسعار');
  assert.equal(E.soOn(org()), true);
  assert.equal(E.soOn(org({ soFlow: { on: false } })), false);
  assert.equal(E.soSodOn(org()), false, 'فصل المهام مُطفأ افتراضيًا');
});

test('آلة الحالات: لا أمر بيع قبل تسجيل موافقة العميل (تاريخ + طريقة)، والموافقة تُسجَّل بمن سجّلها آليًا', () => {
  const q = quote();
  assert.match(E.soCreateCheck(org(), q, { date: '2026-01-05' }, TD), /موافقة العميل/);
  assert.match(E.soCreateCheck(org(), { ...q, status: 'accepted' }, { date: '2026-01-05' }, TD), /موافقة العميل/, 'زر «قُبل» القديم بلا سجل موافقة لا يكفي');
  assert.match(E.sqApproveCheck(q, { method: 'email' }, TD), /تاريخ/);
  assert.match(E.sqApproveCheck(q, { date: '2026-01-04' }, TD), /طريقة/);
  assert.match(E.sqApproveCheck(q, { date: '2026-01-02', method: 'email' }, TD), /قبل تاريخ العرض/);
  assert.match(E.sqApproveCheck(q, { date: '2026-02-05', method: 'email' }, TD), /مستقبلي/);
  assert.match(E.sqApproveCheck({ ...q, status: 'rejected' }, { date: '2026-01-04', method: 'email' }, TD), /مرفوض/);
  assert.match(E.sqApproveCheck({ ...q, validUntil: '2026-01-10' }, { date: '2026-01-04', method: 'email' }, TD), /منتهي/);
  assert.equal(E.sqApproveCheck(q, { date: '2026-01-04', method: 'email' }, TD), '');
  const a = approved();
  assert.equal(a.status, 'accepted'); assert.deepEqual(a.approval, { date: '2026-01-04', method: 'email', ref: 'رسالة 12', note: '', by: 'المحاسب', byId: 'u1', at: '2026-01-04T09:00:00.000Z' });
  assert.equal(E.sqStatus(a, TD), 'accepted');
  assert.match(E.soCreateCheck(org(), a, { date: '2026-01-03' }, TD), /قبل تاريخ موافقة العميل/);
  assert.match(E.soCreateCheck(org({ soFlow: {} }), a, { date: '2026-01-05' }, TD), /غير مفعّلة/);
  const { next, so } = withOrder();
  assert.equal(so.no, 'SO-2026-0001'); assert.equal(so.status, 'open'); assert.equal(so.branchId, 'b1'); assert.deepEqual(so.approval, a.approval);
  const q2 = next.salesQuotes[0]; assert.equal(q2.soId, 'so1'); assert.equal(E.sqStatus(q2, TD), 'ordered'); assert.equal(E.SQ_ST_AR.ordered, 'حُوّل لأمر بيع');
  assert.match(E.soCreateCheck(org(), q2, { date: '2026-01-05' }, TD), /حُوّل من قبل/, 'لا أمر ثانٍ من العرض نفسه');
  assert.match(E.soCreateCheck(org(), { ...a, convertedTo: 'si9' }, { date: '2026-01-05' }, TD), /حُوّل من قبل/);
  assert.equal(E.soNext([so], '2026-03-01'), 'SO-2026-0002'); assert.equal(E.soNext([so], '2027-01-01'), 'SO-2027-0001');
});

test('لا حركة مخزون ولا قيد قبل التسليم (العرض والموافقة والأمر بلا أثر)', () => {
  const { next } = withOrder();
  assert.deepEqual(next.stockMoves, opening);
  const A0 = E.buildAccounting(perp(), { stockMoves: opening }), A1 = E.buildAccounting(perp(), next);
  assert.deepEqual(A1.entries.map(e => e.id).sort(), A0.entries.map(e => e.id).sort());
  assert.equal(E.stockByWh(perp(), next).byWh['wh-main'].rug, 20);
});

test('التسليم الجزئي: حركة dn_ ثابتة المعرّف وقيد تكلفة المبيعات بالمحرك القائم — المتوسط المرجّح (رقم معروف)', () => {
  const { next } = withOrder();
  const r = deliver(next, 6, { id: 'dn1' });
  assert.ok(!r.err, r.err);
  assert.equal(r.dn.no, 'DN-2026-0001'); assert.equal(r.dn.kind, 'out');
  assert.deepEqual(r.moves.map(m => ({ id: m.id, kind: m.kind, qty: m.qty, whId: m.whId, itemId: m.itemId, branchId: m.branchId, dnId: m.dnId, soId: m.soId })),
    [{ id: 'dn_dn1_0', kind: 'sale', qty: -6, whId: 'wh-main', itemId: 'rug', branchId: 'b1', dnId: 'dn1', soId: 'so1' }]);
  assert.equal(E.stockByWh(perp(), r.next).byWh['wh-main'].rug, 14);
  const A = E.buildAccounting(perp(), r.next); const e = stk(A, 'dn_dn1_0');
  assert.ok(e && e.balanced);
  assert.equal(amt(e, '5505', 'debit'), 360, '6 × 60 = (10×50 + 10×70) ÷ 20');
  assert.equal(amt(e, '1601', 'credit'), 360);
  assert.equal(e.branchId, 'b1', 'فرع القيد = فرع الأمر لا فرع المستودع');
  assert.equal(A.entries.filter(x => x.lines.some(l => l.code === '1610')).length, 0, 'لا حساب وسيط');
  // إعادة المحاولة بالمعرّف نفسه تعطي المعرّفات نفسها (يلتقطها حارس التكرار dedupeSameId)
  assert.deepEqual(deliver(next, 6, { id: 'dn1' }).moves.map(m => m.id), ['dn_dn1_0']);
});

test('التسليم بطريقة الوارد أولًا صادر أولًا (FIFO) — رقم معروف', () => {
  const q15 = E.sqApprove(quote({ lines: [{ desc: 'سجادة', qty: 15, price: 100, vatRate: 15, net: 1500, vat: 225, itemId: 'rug' }] }), { date: '2026-01-04', method: 'signature' }, me, 'x');
  const next = E.soCreate(org(), { stockMoves: opening, salesQuotes: [q15] }, 'q1', { date: '2026-01-05', branchId: 'b1', id: 'so1', td: TD }, me).next;
  const r = deliver(next, 12, { id: 'dn1' }); assert.ok(!r.err, r.err);
  const SC = E.stockCosting(perp(), r.next, null, 'fifo');
  assert.equal(Math.round(SC.at['sm:dn_dn1_0'] * 12 * 100) / 100, 640, '10×50 + 2×70');
  const A = E.buildAccounting(perp({ costCfg: { method: 'fifo' } }), r.next); const e = stk(A, 'dn_dn1_0');
  assert.ok(e); assert.equal(amt(e, '5505', 'debit'), 640);
});

test('الطريقة الدورية: التسليم حركة كمية فقط بلا قيد', () => {
  const { next } = withOrder();
  const r = deliver(next, 6, { id: 'dn1' });
  assert.equal(E.buildAccounting(org(), r.next).entries.filter(e => String(e.id).startsWith('stk:')).length, 0);
  assert.equal(E.stockByWh(org(), r.next).byWh['wh-main'].rug, 14);
});

test('التسليم والفوترة الجزئيان: المتبقي لكل سطر، والفوترة بالمسلَّم فقط للأصناف وبالمطلوب للخدمات', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const so = d1.salesOrders[0];
  let P = E.soProgress(org(), d1, so);
  assert.deepEqual(P.lines.map(r => [r.i, r.stock, r.ordered, r.dNet, r.iNet, r.toDeliver, r.toInvoice]), [[0, true, 10, 6, 0, 4, 6], [1, false, 1, 0, 0, 0, 1]]);
  assert.equal(P.status, 'partial');
  assert.deepEqual(E.soInvoiceDraft(org(), d1, so).map(l => [l.soLine, l.qty, l.price]), [[0, 6, 100], [1, 1, 50]]);
  assert.match(deliver(d1, 5).err, /أكبر من المتبقي للتسليم \(4\)/);
  assert.match(E.dnPlan(org(), d1, 'so1', { date: '2026-01-06', qtys: { 1: 1 }, td: TD }, keeper).err, /خدمي/);
  // فاتورة 4 من 6 مسلَّمة
  const I = invFrom(org(), d1, { 0: 4 });
  assert.equal(E.soInvoiceCheck(org(), d1, I), '');
  assert.equal(I.lines[0].dnMv, 'dn_dn1_0'); assert.equal(I.lines[0].dnWh, 'wh-main');
  assert.match(E.soInvoiceCheck(org(), d1, { ...I, lines: [{ ...I.lines[0], qty: 7 }] }), /أكبر من المسلَّم غير المفوتر \(6\)/, 'لا فوترة أكثر من المسلَّم');
  assert.match(E.soInvoiceCheck(org(), d1, { ...I, lines: [{ ...I.lines[0], price: 90 }] }), /سعر البند/);
  assert.match(E.soInvoiceCheck(org(), d1, { ...I, branchId: '' }), /فرع الفاتورة/);
  assert.match(E.soInvoiceCheck(org(), d1, { ...I, lines: [{ ...I.lines[0], soLine: 7 }] }), /ليس من الأمر/);
  const d2 = { ...d1, salesInvoices: [I] };
  P = E.soProgress(org(), d2, so);
  assert.deepEqual(P.lines.map(r => [r.iNet, r.toInvoice]), [[4, 2], [0, 1]]);
  assert.equal(E.soAwaiting(org(), d2).length, 1); assert.equal(E.soAwaiting(org(), d2)[0].stockQty, 2);
  assert.equal(E.soAwaiting(org(), d2)[0].net, 250, '2 × 100 + خدمة 50');
  // تسليم الباقي ثم فوترته ⇒ منجَز
  const d3 = deliver(d2, 4, { id: 'dn2', date: '2026-01-08', at: '2026-01-08T10:00:00.000Z' }).next;
  assert.equal(E.soProgress(org(), d3, so).status, 'delivered');
  const I2 = invFrom(org(), d3, { 0: 6, 1: 1 }, { id: 'si2', no: 'فاتورة-2026-00002', date: '2026-01-09' });
  assert.equal(E.soInvoiceCheck(org(), d3, I2), '');
  assert.deepEqual(I2.lines[0].alloc, [{ mv: 'dn_dn1_0', wh: 'wh-main', qty: 2 }, { mv: 'dn_dn2_0', wh: 'wh-main', qty: 4 }], 'تخصيص FIFO: باقي التسليم الأقدم ثم التالي');
  assert.equal(I2.lines[0].dnMv, 'dn_dn1_0', 'dnMv = أول شريحة (توافق)');
  const d4 = { ...d3, salesInvoices: [I, I2] };
  assert.equal(E.soProgress(org(), d4, so).status, 'done');
  assert.deepEqual(E.soAwaiting(org(), d4), []);
});

test('حارس الازدواج: الفاتورة من الأمر (soId) لا تولّد حركة si_ حتى لو حملت مستودعًا، والفاتورة العادية كما في المرحلة 1', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const I = { ...invFrom(org(), d1, { 0: 6 }), whId: 'wh-main' };
  assert.deepEqual(E.siStockMoves(org(), [], I), []);
  const { soId, ...plain } = I;
  assert.equal(E.siStockMoves(org(), [], { ...plain, lines: plain.lines.map(({ soLine, dnMv, dnWh, ...l }) => l) }).length, 1, 'بلا soId: حركة si_ كالمرحلة 1');
  // القيد: تكلفة المبيعات مرة واحدة فقط (من التسليم)
  const ops = { ...d1, salesInvoices: [I], stockMoves: [...d1.stockMoves, ...E.siStockMoves(org(), [], I)] };
  const A = E.buildAccounting(perp(), ops);
  const cogs = A.entries.filter(e => String(e.id).startsWith('stk:')).reduce((a, e) => a + amt(e, '5505', 'debit') - amt(e, '5505', 'credit'), 0);
  assert.equal(Math.round(cogs * 100) / 100, 360);
});

test('إرجاع التسليم قبل الفاتورة: بتكلفة التسليم الأصلية (costRef) لا بالمتوسط الجاري، وبحد المسلَّم غير المفوتر', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const buy = { id: 'p1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 120, date: '2026-01-07', at: '2026-01-07T08:00:00.000Z' };
  const d2 = { ...d1, stockMoves: [...d1.stockMoves, buy], salesInvoices: [invFrom(org(), d1, { 0: 4 })] };
  assert.match(E.dnPlan(org(), d2, 'so1', { date: '2026-01-08', from: 'dn1', qtys: { 0: 3 }, td: TD }, keeper).err, /أكبر من المسلَّم غير المفوتر في هذا الإذن \(2\)/, 'المفوتر يُرجع بإشعار دائن');
  assert.match(E.dnPlan(org(), d2, 'so1', { date: '2026-01-05', from: 'dn1', qtys: { 0: 1 }, td: TD }, keeper).err, /قبل/);
  const r = E.dnPlan(org(), d2, 'so1', { date: '2026-01-08', from: 'dn1', qtys: { 0: 1 }, id: 'dr1', at: '2026-01-08T10:00:00.000Z', td: TD }, keeper);
  assert.ok(!r.err, r.err);
  assert.equal(r.dn.kind, 'return'); assert.equal(r.dn.from, 'dn1'); assert.equal(r.dn.whId, 'wh-main');
  assert.deepEqual(r.moves.map(m => [m.id, m.qty, m.costRef, m.branchId]), [['dn_dr1_0', 1, 'sm:dn_dn1_0', 'b1']]);
  const A = E.buildAccounting(perp(), r.next); const e = stk(A, 'dn_dr1_0');
  assert.equal(amt(e, '1601', 'debit'), 60, 'بتكلفة التسليم 60 لا بالمتوسط بعد شراء 120'); assert.equal(amt(e, '5505', 'credit'), 60);
  const P = E.soProgress(org(), r.next, r.next.salesOrders[0]);
  assert.deepEqual([P.lines[0].dNet, P.lines[0].toDeliver, P.lines[0].toInvoice], [5, 5, 1]);
});

test('الإرجاع بعد الفاتورة: الإشعار الدائن على فاتورة من الأمر يُعيد البضاعة بتكلفة حركة التسليم', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const I = invFrom(org(), d1, { 0: 6 });
  assert.equal(E.siCnHasLinked(org(), [I], I), true);
  const cn = { id: 'cn1', kind: 'credit', refId: I.id, date: '2026-01-10', at: '2026-01-10T10:00:00.000Z', branchId: 'b1', restock: true, lines: [{ src: 0, desc: 'سجادة', qty: 2, price: 100, vatRate: 15, net: 200, vat: 30 }] };
  const mv = E.siStockMoves(org(), [I], cn);
  assert.deepEqual(mv.map(m => [m.id, m.qty, m.whId, m.costRef]), [['si_cn1_0', 2, 'wh-main', 'sm:dn_dn1_0']]);
  assert.deepEqual(E.siStockMoves(org(), [I], { ...cn, restock: false }), [], 'إشعار مالي فقط');
  const d2 = { ...d1, salesInvoices: [I, cn], stockMoves: [...d1.stockMoves, ...mv] };
  const P = E.soProgress(org(), d2, d2.salesOrders[0]).lines[0];
  assert.deepEqual([P.dNet, P.iNet, P.toInvoice, P.toDeliver], [4, 4, 0, 6], 'المرتجع يُنقص المسلَّم والمفوتر معًا');
  const e = stk(E.buildAccounting(perp(), d2), 'si_cn1_0'); assert.equal(amt(e, '1601', 'debit'), 120);
});

test('الرصيد السالب في التسليم: سياسة المرحلة 1 نفسها — تنبيه لا يمنع افتراضيًا، والمنع بالإعداد', () => {
  const { next } = withOrder();
  const big = E.soCreate(org(), { stockMoves: opening, salesQuotes: [E.sqApprove(quote({ lines: [{ desc: 'سجادة', qty: 25, price: 100, vatRate: 15, net: 2500, vat: 375, itemId: 'rug' }] }), { date: '2026-01-04', method: 'phone' }, me, 'x')] }, 'q1', { date: '2026-01-05', branchId: 'b1', id: 'so1', td: TD }, me).next;
  const r = deliver(big, 25, { id: 'dn1' });
  assert.ok(!r.err, r.err); assert.deepEqual(r.neg, [{ itemId: 'rug', need: 25, avail: 20 }]);
  assert.deepEqual(E.negStockChanges(org(), big, r.next), [], 'الحارس العام يستثني kind sale');
  const B = org({ siItems: { on: true, negStock: 'block' } });
  const rb = deliver(big, 25, {}, B); assert.match(rb.err, /أكبر من المتاح/); assert.equal(rb.block, true);
  assert.ok(!deliver(next, 6, {}, B).err, 'الكمية المتاحة لا تُمنع');
});

test('الحراس: الفترة المقفلة، والتاريخ قبل الأمر، وفصل المهام (اختياري)، والإلغاء والإغلاق بسبب', () => {
  const { next } = withOrder();
  assert.match(deliver(next, 1, {}, org({ periodLocks: { lockedThrough: '2026-01' } })).err, /مقفل/);
  assert.match(deliver(next, 1, { date: '2026-01-04' }).err, /قبل تاريخ الأمر/);
  assert.match(deliver(next, 1, {}, org({ soFlow: { on: true, sod: true } }), me).err, /فصل المهام/, 'من سجّل الموافقة لا يسلّم');
  assert.ok(!deliver(next, 1, {}, org({ soFlow: { on: true, sod: true } }), keeper).err);
  assert.ok(!deliver(next, 1, {}, org(), me).err, 'فصل المهام مُطفأ افتراضيًا');
  assert.match(E.soEnd(org(), next, 'so1', 'cancel', ' ', me).err, /السبب/);
  assert.match(E.soEnd(org(), next, 'so1', 'close', 'x', me).err, /إلغاء/);
  const c = E.soEnd(org(), next, 'so1', 'cancel', 'العميل ألغى', me, 'T');
  assert.equal(c.so.status, 'cancelled'); assert.equal(c.so.end.reason, 'العميل ألغى');
  assert.match(deliver(c.next, 1).err, /ملغى/);
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  assert.match(E.soEnd(org(), d1, 'so1', 'cancel', 'x', me).err, /إغلاق الباقي/);
  const cl = E.soEnd(org(), d1, 'so1', 'close', 'الباقي لن يُسلَّم', me);
  const P = E.soProgress(org(), cl.next, cl.so);
  assert.equal(P.status, 'closed'); assert.deepEqual(P.lines.map(r => [r.toDeliver, r.toInvoice]), [[0, 6], [0, 0]], 'المسلَّم يبقى بانتظار الفوترة');
  assert.match(deliver(cl.next, 1).err, /مغلق/);
});

test('التوافق الرجعي (المفتاح مطفأ/بيانات قديمة): العرض والفاتورة والقيود كما كانت حرفيًا', () => {
  const q = quote({ status: 'accepted' });
  assert.equal(E.sqStatus(q, TD), 'accepted'); assert.equal(E.sqStatus({ ...q, convertedTo: 'si1' }, TD), 'converted');
  const inv = { id: 'si1', no: 'ف-1', kind: 'invoice', date: '2026-01-10', at: '2026-01-10T10:00:00.000Z', branchId: 'b1', whId: 'wh-main', lines: [{ desc: 'سجادة', qty: 3, price: 100, vatRate: 15, net: 300, vat: 45, itemId: 'rug' }], net: 300, vat: 45, total: 345, terms: 'cash' };
  assert.deepEqual(E.siStockMoves(org({ soFlow: undefined }), [], inv).map(m => m.id), ['si_si1_0']);
  const s0 = E.siStamp([], inv); assert.ok(E.siVerify([s0]).ok);
  const ops = { stockMoves: [...opening, ...E.siStockMoves(org(), [], inv)], salesInvoices: [inv] };
  const A = E.buildAccounting(perp({ soFlow: undefined }), ops), B = E.buildAccounting(perp(), { ...ops, salesOrders: [], deliveryNotes: [] });
  assert.deepEqual(JSON.stringify(A.entries), JSON.stringify(B.entries));
  // البصمة: الفاتورة من الأمر تُدخل soId ومراجع السطور، وتعديلها بعد الإصدار يكسر السلسلة
  const { next } = withOrder(); const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const I = E.siStamp([], { ...invFrom(org(), d1, { 0: 6 }), net: 600, vat: 90, total: 690 });
  assert.ok(E.siVerify([I]).ok);
  assert.equal(E.siVerify([{ ...I, soId: 'so9' }]).ok, false);
  assert.equal(E.siVerify([{ ...I, lines: I.lines.map(l => ({ ...l, dnMv: 'dn_x_0' })) }]).ok, false);
  assert.ok(E.CORE_COLS.includes('salesOrders') && E.CORE_COLS.includes('deliveryNotes'), 'مركزية: يرفضها مسار الفرع');
});

test('طباعة إذن التسليم بلا أسعار وبنصوص مُهرَّبة', () => {
  const { next } = withOrder();
  const r = deliver(next, 6, { id: 'dn1', receiver: '<b>سالم</b>' });
  const h = E.dnHtml(org(), r.next.salesOrders[0], r.dn);
  assert.match(h, /DN-2026-0001/); assert.match(h, /SO-2026-0001/); assert.match(h, /الكمية المسلَّمة/);
  assert.doesNotMatch(h, /<b>سالم<\/b>/); assert.match(h, /&lt;b&gt;سالم/);
  assert.doesNotMatch(h, /100\.00|1,000/, 'بلا أسعار');
});

/* ── بعد المراجعة المستقلة لـ PR #505 (F1–F5 والتصميم 8) ── */
const twoDeliveries = (O = org()) => { const { next } = withOrder({}, O);
  const d1 = deliver(next, 4, { id: 'dn1', date: '2026-01-06', at: '2026-01-06T10:00:00.000Z' }, O).next;
  return deliver(d1, 6, { id: 'dn2', date: '2026-01-07', at: '2026-01-07T10:00:00.000Z', whId: 'wh-b1' }, O).next; };
const cnOn = (I, id, qty, date, o = {}) => ({ id, kind: 'credit', refId: I.id, date, at: date + 'T12:00:00.000Z', branchId: 'b1', restock: true, lines: [{ src: 0, desc: 'سجادة', qty, price: 100, vatRate: 15, net: qty * 100, vat: qty * 15 }], ...o });

test('F1: سطر فاتورة الأمر يحمل تخصيص FIFO على شرائح التسليم، والإشعار الدائن يُعيد كل شريحة لمستودعها وبتكلفة حركتها (الأقدم أولًا)', () => {
  const d = twoDeliveries(); const so = d.salesOrders[0];
  const I = invFrom(org(), d, { 0: 10 }, { date: '2026-01-08' });
  assert.deepEqual(I.lines[0].alloc, [{ mv: 'dn_dn1_0', wh: 'wh-main', qty: 4 }, { mv: 'dn_dn2_0', wh: 'wh-b1', qty: 6 }]);
  assert.equal(E.soInvoiceCheck(org(), d, I), '');
  // إشعار كامل: حركتان (شريحة لكل تسليم)
  const full = E.siStockMoves(org(), [I], cnOn(I, 'cn1', 10, '2026-01-09'));
  assert.deepEqual(full.map(m => [m.id, m.qty, m.whId, m.costRef]), [['si_cn1_0', 4, 'wh-main', 'sm:dn_dn1_0'], ['si_cn1_0_1', 6, 'wh-b1', 'sm:dn_dn2_0']]);
  // إشعاران جزئيان 3 ثم 5: الأول من الشريحة الأقدم، والثاني يكمل الأقدم ثم ينتقل للتالية
  const c1 = cnOn(I, 'cn1', 3, '2026-01-09'), m1 = E.siStockMoves(org(), [I], c1);
  assert.deepEqual(m1.map(m => [m.qty, m.whId, m.costRef]), [[3, 'wh-main', 'sm:dn_dn1_0']]);
  const c2 = cnOn(I, 'cn2', 5, '2026-01-10'), m2 = E.siStockMoves(org(), [I, c1], c2);
  assert.deepEqual(m2.map(m => [m.id, m.qty, m.whId, m.costRef]), [['si_cn2_0', 1, 'wh-main', 'sm:dn_dn1_0'], ['si_cn2_0_1', 4, 'wh-b1', 'sm:dn_dn2_0']]);
  // إعادة الحساب والمستند محفوظ: الإشعارات اللاحقة له لا تُحتسب قبله (ثبات الحركات)
  assert.deepEqual(E.siStockMoves(org(), [I, c1, c2], c1).map(m => m.qty), [3]);
  // الإشعار المالي فقط لا يستهلك شرائح
  const cf = cnOn(I, 'cf', 2, '2026-01-09', { restock: false });
  assert.deepEqual(E.siStockMoves(org(), [I, cf], cnOn(I, 'cn3', 4, '2026-01-10')).map(m => [m.qty, m.costRef]), [[4, 'sm:dn_dn1_0']]);
  assert.ok(so);
});

test('F1 توافق: سطر بالشكل الأول (dnMv/dnWh بلا alloc) يُقرأ كما هو — الكمية كلها على حركة dnMv', () => {
  const d = twoDeliveries(); const I0 = invFrom(org(), d, { 0: 10 }, { date: '2026-01-08' });
  const I = { ...I0, lines: I0.lines.map(({ alloc, ...l }) => ({ ...l, dnMv: 'dn_dn2_0', dnWh: 'wh-b1' })) };
  assert.deepEqual(E.soLineAlloc(I.lines[0]), [{ mv: 'dn_dn2_0', wh: 'wh-b1', qty: 10 }]);
  assert.deepEqual(E.siStockMoves(org(), [I], cnOn(I, 'cn1', 10, '2026-01-09')).map(m => [m.qty, m.whId, m.costRef]), [[10, 'wh-b1', 'sm:dn_dn2_0']]);
  assert.equal(E.siCnHasLinked(org(), [I], I), true);
  // الشكل الأول يستهلك الشرائح FIFO في حساب المتاح للفوترة
  const S = E.soSlices(org(), { ...d, salesInvoices: [I] }, d.salesOrders[0]);
  assert.deepEqual(S.map(x => [x.mv, x.avail]), [['dn_dn1_0', 0], ['dn_dn2_0', 0]]);
});

test('F2: فاتورة الأمر بتاريخ يسبق التسليم تُرفض (يُعاد الفحص على أحدث نسخة)، والتخصيص من التسليمات المؤرخة حتى تاريخها فقط', () => {
  const d = twoDeliveries();
  const early = invFrom(org(), d, { 0: 5 }, { date: '2026-01-06' });   // في 01-06 سُلّم 4 فقط
  assert.match(E.soInvoiceCheck(org(), d, early), /يسبق تسليم البند «سجادة 2×3»: المسلَّم غير المفوتر حتى هذا التاريخ 4/);
  assert.equal(E.soInvoiceCheck(org(), d, invFrom(org(), d, { 0: 4 }, { date: '2026-01-06' })), '');
  const before = invFrom(org(), d, { 0: 1 }, { date: '2026-01-05' });
  assert.match(E.soInvoiceCheck(org(), d, before), /يسبق تسليم/);
  // على أحدث نسخة: فاتورة 4 في 01-06 استهلكت الإذن الأول ⇒ فاتورة أخرى في 01-06 تُرفض رغم أن المسلَّم الكلي يكفي
  const I1 = invFrom(org(), d, { 0: 4 }, { date: '2026-01-06', id: 'si1' }); const d2 = { ...d, salesInvoices: [I1] };
  assert.match(E.soInvoiceCheck(org(), d2, invFrom(org(), d2, { 0: 2 }, { date: '2026-01-06', id: 'si2' })), /يسبق تسليم/);
  assert.equal(E.soInvoiceCheck(org(), d2, invFrom(org(), d2, { 0: 2 }, { date: '2026-01-07', id: 'si2' })), '');
  assert.deepEqual(E.soDeliveredUpTo(org(), d2, d.salesOrders[0], '2026-01-06'), { 0: 0 });
});

test('F3 (S12): التسليم من مستودعين ثم إشعاران دائنان ⇒ كل مستودع يسترد كميته (رقم معروف)', () => {
  const O = perp({ warehouses: [{ id: 'wh-main', name: 'الرئيسي', kind: 'main', accCode: '160101' }, { id: 'wh-b1', name: 'الفرع', kind: 'branch', branchId: 'b1', parentId: 'wh-main', accCode: '160102' }] }); const op2 = [{ id: 'o1', whId: 'wh-main', itemId: 'rug', kind: 'in', qty: 10, unitCost: 50, date: '2026-01-01', at: '2026-01-01T08:00:00.000Z' }, { id: 'o2', whId: 'wh-b1', itemId: 'rug', kind: 'in', qty: 10, unitCost: 90, date: '2026-01-01', at: '2026-01-01T09:00:00.000Z' }];
  const r = E.soCreate(O, { stockMoves: op2, salesQuotes: [approved()] }, 'q1', { date: '2026-01-05', branchId: 'b1', whId: 'wh-main', id: 'so1', at: '2026-01-05T09:00:00.000Z', td: TD }, me);
  let d = deliver(r.next, 5, { id: 'dn1', whId: 'wh-main' }, O).next; d = deliver(d, 5, { id: 'dn2', whId: 'wh-b1', date: '2026-01-07', at: '2026-01-07T10:00:00.000Z' }, O).next;
  const I = invFrom(O, d, { 0: 10 }, { date: '2026-01-08' }); d = { ...d, salesInvoices: [I] };
  const c1 = cnOn(I, 'cn1', 5, '2026-01-09'); d = { ...d, salesInvoices: [...d.salesInvoices, c1], stockMoves: [...d.stockMoves, ...E.siStockMoves(O, d.salesInvoices, c1)] };
  const c2 = cnOn(I, 'cn2', 5, '2026-01-10'); d = { ...d, salesInvoices: [...d.salesInvoices, c2], stockMoves: [...d.stockMoves, ...E.siStockMoves(O, d.salesInvoices, c2)] };
  const W = E.stockByWh(O, d).byWh; assert.deepEqual([W['wh-main'].rug, W['wh-b1'].rug], [10, 10]);
  const A = E.buildAccounting(O, d); let main = 0, br = 0, cogs = 0;
  A.entries.forEach(e => e.lines.forEach(l => { const v = (l.debit || 0) - (l.credit || 0); if (l.code === '160101') main += v; if (l.code === '160102') br += v; if (l.code === '5505') cogs += v; }));
  assert.deepEqual([Math.round(main * 100) / 100, Math.round(br * 100) / 100, Math.round(cogs * 100) / 100], [500, 900, 0]);
});

test('F4: أمر سُلّم كله ثم أُرجع كله قبل الفوترة يُلغى بسبب إلزامي؛ ولا يُلغى ما دام عليه مسلَّم صافٍ أو فاتورة', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  assert.match(E.soEnd(org(), d1, 'so1', 'cancel', 'x', me).err, /إغلاق الباقي/);
  const d2 = E.dnPlan(org(), d1, 'so1', { date: '2026-01-07', from: 'dn1', qtys: { 0: 6 }, id: 'dr1', td: TD }, keeper).next;
  assert.match(E.soEnd(org(), d2, 'so1', 'cancel', ' ', me).err, /السبب/);
  const c = E.soEnd(org(), d2, 'so1', 'cancel', 'أعاد العميل البضاعة', me, 'T');
  assert.ok(!c.err, c.err); assert.equal(c.so.status, 'cancelled');
  assert.equal(E.soProgress(org(), c.next, c.so).status, 'cancelled');
  // خدمة مفوترة ⇒ لا إلغاء
  const I = invFrom(org(), d2, { 1: 1 }); assert.match(E.soEnd(org(), { ...d2, salesInvoices: [I] }, 'so1', 'cancel', 'x', me).err, /فاتورة/);
});

test('F5: لا إذن ولا أمر مرتين بالمعرّف نفسه، والمجموعتان في حارس الضغط المكرر', () => {
  const { next } = withOrder();
  const r1 = deliver(next, 3, { id: 'dn1' });
  assert.match(deliver(r1.next, 3, { id: 'dn1' }).err, /محفوظ من قبل/);
  assert.match(E.soCreate(org(), { ...next, salesQuotes: [approved()] }, 'q1', { date: '2026-01-05', branchId: 'b1', id: 'so1', td: TD }, me).err, /محفوظ من قبل/);
  const dn2 = { ...r1.dn, id: 'dn9', no: 'DN-2026-0002', at: new Date(Date.parse(r1.dn.at) + 30000).toISOString() };
  const dups = E.findRecentDups({ deliveryNotes: [r1.dn] }, { deliveryNotes: [r1.dn, dn2] });
  assert.equal(dups.length, 1); assert.equal(dups[0].col, 'deliveryNotes');
  const so2 = { ...next.salesOrders[0], id: 'so9', no: 'SO-2026-0002', at: new Date(Date.parse(next.salesOrders[0].at) + 30000).toISOString() };
  assert.equal(E.findRecentDups({ salesOrders: next.salesOrders }, { salesOrders: [...next.salesOrders, so2] }).length, 1);
});

test('الإرجاع من إذن: بحد شريحته غير المفوترة (FIFO)، و«إرجاع» يختفي متى لم يبقَ ما يُرجع', () => {
  const d = twoDeliveries(); const so = d.salesOrders[0];
  const I = invFrom(org(), d, { 0: 4 }, { date: '2026-01-08' }); const d2 = { ...d, salesInvoices: [I] };   // الفاتورة استهلكت الإذن الأول كله
  const dn1 = d.deliveryNotes.find(n => n.id === 'dn1'), dn2 = d.deliveryNotes.find(n => n.id === 'dn2');
  assert.deepEqual(E.dnReturnable(org(), d2, so, dn1), {}); assert.deepEqual(E.dnReturnable(org(), d2, so, dn2), { 0: 6 });
  assert.match(E.dnPlan(org(), d2, 'so1', { date: '2026-01-09', from: 'dn1', qtys: { 0: 1 }, td: TD }, keeper).err, /\(0\)/, 'شريحة الإذن الأول مفوترة ⇒ إشعار دائن');
  assert.ok(!E.dnPlan(org(), d2, 'so1', { date: '2026-01-09', from: 'dn2', qtys: { 0: 6 }, td: TD }, keeper).err);
  const I2 = invFrom(org(), d2, { 0: 6 }, { date: '2026-01-09', id: 'si2' });
  assert.deepEqual(E.dnReturnable(org(), { ...d2, salesInvoices: [I, I2] }, so, dn2), {}, 'مفوتر كله ⇒ لا زر إرجاع');
});

test('التصميم 8: الأمر المغلق بباقٍ يظهر «مغلق» حتى لو فُوتر مسلَّمه كله', () => {
  const { next } = withOrder(); const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const d2 = { ...d1, salesInvoices: [invFrom(org(), d1, { 0: 6, 1: 1 })] };
  const cl = E.soEnd(org(), d2, 'so1', 'close', 'الباقي لن يُسلَّم', me);
  assert.equal(E.soProgress(org(), cl.next, cl.so).status, 'closed');
});

test('التصميم 2/3: نصوص الأمر المركّبة والرسائل الجديدة مترجمة كاملة بالإنجليزية (لا عربية متبقية)', async () => {
  globalThis.localStorage = globalThis.localStorage || { getItem: () => 'en', setItem() { } };
  const I = await import('../i18n.js'); const P = await import('../i18n-en/index.js');
  Object.assign(I.EN, P.default); I.EN_RX.unshift(...(P.RX || []));
  const S = ['صدر DN-2026-0001 ✓ · تنبيه: صار الرصيد سالبًا للأصناف: 2', 'صدر DN-2026-0001 ✓ · تجاوز الرصيد السالب للأصناف: 1', 'صدر DN-2026-0001 ✓', 'حُدّث ✓', 'عرض السعر QT-2026-0001', 'إرجاع عن DN-2026-0001', 'إرجاع',
    'فاتورة من أمر البيع SO-2026-0001: الأصناف بالكمية المسلَّمة غير المفوترة والخدمات بالمطلوبة — لا تمس المخزون (التسليم خصمه وقيّد تكلفته).', 'بانتظار الفوترة 3',
    'تاريخ الفاتورة 2026-01-06 يسبق تسليم البند «Rug»: المسلَّم غير المفوتر حتى هذا التاريخ 4 — اجعل تاريخ الفاتورة في يوم التسليم أو بعده', 'الإذن محفوظ من قبل (ضغط مكرر على «إصدار»)',
    'على الأمر تسليم صافٍ أو فاتورة — استعمل «إغلاق الباقي»', 'لا مسلَّم صافٍ ولا فاتورة على الأمر — يُلغى بلا أثر.', 'القابل للإرجاع', 'تأكيد الإلغاء', 'تأكيد الإغلاق', 'اكتب السبب', 'مغلق'];
  for (const t of S) { const v = I.trWord(t); assert.ok(v && !/[؀-ۿ]/.test(v), 'بلا ترجمة كاملة: ' + t + ' ⇒ ' + v); }
  assert.match(I.trWord('أُغلق الباقي: سبب'), /^Remainder closed: /); assert.match(I.trWord('أُلغي: سبب'), /^Cancelled: /);
});

test('F4 (المراجعة 2، S4b): سُلّم وفُوتر ثم أعاد إشعار دائن كل البضاعة ⇒ «إغلاق الباقي» مسموح بسبب، والإلغاء ممنوع لوجود الفاتورة', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;
  const I = invFrom(org(), d1, { 0: 6 });
  const cn = { id: 'cn1', kind: 'credit', refId: I.id, date: '2026-01-10', at: '2026-01-10T10:00:00.000Z', branchId: 'b1', restock: true, lines: [{ src: 0, desc: 'سجادة', qty: 6, price: 100, vatRate: 15, net: 600, vat: 90 }] };
  const d2 = { ...d1, salesInvoices: [I, cn], stockMoves: [...d1.stockMoves, ...E.siStockMoves(org(), [I], cn)] };
  assert.match(E.soEnd(org(), d2, 'so1', 'cancel', 'x', me).err, /إغلاق الباقي/);
  const cl = E.soEnd(org(), d2, 'so1', 'close', 'أعاد العميل البضاعة ولن يُسلَّم الباقي', me, 'T');
  assert.ok(!cl.err, cl.err); assert.equal(cl.so.status, 'closed');
});

test('بصمة الفاتورة (المراجعة 2، بند 13): تخصيص شرائح التسليم (alloc) داخل البصمة — تعديله يكسر السلسلة', () => {
  const d = twoDeliveries();
  const I = E.siStamp([], invFrom(org(), d, { 0: 10 }, { date: '2026-01-08' }), org());
  assert.ok(I.lines[0].alloc && I.lines[0].alloc.length === 2, 'شريحتان');
  assert.equal(E.siVerify([I]).ok, true);
  const bad = { ...I, lines: I.lines.map(l => ({ ...l, alloc: l.alloc.map(z => ({ ...z, wh: 'wh-x' })) })) };
  assert.equal(E.siVerify([bad]).ok, false);
});

test('قرار المالك 2026-12-16: تنبيه قائمة إقفال الشهر «سُلِّم ولم يُفوتر» كما في نهاية الشهر — لا يمنع القفل، ولا تُخفيه فاتورة الشهر التالي', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1' }).next;   // تسليم 2026-01-06
  const A = E.buildAccounting(perp(), d1);
  const chk = (d, m) => E.closeAutoChecks(E.buildAccounting(perp(), d), d, m, perp()).find(x => x.k === 'soawait');
  const c = chk(d1, '2026-01');
  assert.ok(c && c.soft && c.n === 1, 'تنبيه لين في يناير'); assert.equal(c.amt, 650, '6×100 سجاد + خدمة التركيب 50 بانتظار الفوترة بعد التسليم');
  const I = invFrom(org(), d1, { 0: 6 }, { date: '2026-02-02' });
  const d2 = { ...d1, salesInvoices: [I] };
  assert.ok(chk(d2, '2026-01'), 'فاتورة فبراير لا تُخفي تنبيه يناير');
  assert.equal(chk(d2, '2026-02'), undefined, 'فُوتر في فبراير ⇒ لا تنبيه');
  assert.equal(E.soAwaitingAt(org(), d1, '2026-01-05').length, 0, 'قبل التسليم لا شيء');
  assert.ok(A);
});

test('قرار المالك 2026-12-16: بعد إطفاء المفتاح تُكمَل الأوامر القائمة تسليمًا وفوترة، ولا يُنشأ أمر جديد', () => {
  const { next } = withOrder();
  const off = org({ soFlow: { on: false } });
  const r = deliver(next, 4, { id: 'dn1' }, off);
  assert.ok(!r.err, r.err);
  const I = invFrom(off, r.next, { 0: 4 });
  assert.equal(E.soInvoiceCheck(off, r.next, I).err || '', '');
  assert.match(E.soCreate(off, { ...r.next, salesQuotes: [approved()] }, 'q1', { date: '2026-01-05', branchId: 'b1', whId: 'wh-main', id: 'so2', td: TD }, me).err || '', /مفعّل|مفعل/);
});

test('المراجعة المحاسبية 4: إلغاء الأمر أو «إغلاق الباقي» بعد نهاية الشهر لا يُخفي تنبيه ذلك الشهر ولا يُنقص مبلغه', () => {
  const { next } = withOrder();
  const d1 = deliver(next, 6, { id: 'dn1', date: '2026-01-10', at: '2026-01-10T10:00:00.000Z' }).next;
  const ret = E.dnPlan(org(), d1, 'so1', { date: '2026-02-02', from: 'dn1', qtys: { 0: 6 }, id: 'dr1', td: '2026-02-28' }, keeper); assert.ok(!ret.err, ret.err);
  const c = E.soEnd(org(), ret.next, 'so1', 'cancel', 'أعاد العميل البضاعة', me, '2026-02-02T09:00:00.000Z'); assert.ok(!c.err, c.err);
  const jan = E.soAwaitingAt(org(), c.next, '2026-01-31');
  assert.equal(jan.length, 1, 'الإلغاء في فبراير لا يُخفي يناير'); assert.equal(jan[0].net, 650);
  assert.equal(E.soAwaitingAt(org(), c.next, '2026-02-28').length, 0, 'وفي فبراير أُرجع وأُلغي');
  const cl = E.soEnd(org(), d1, 'so1', 'close', 'الباقي لن يُسلَّم', me, '2026-02-03T09:00:00.000Z'); assert.ok(!cl.err, cl.err);
  assert.equal(E.soAwaitingAt(org(), cl.next, '2026-01-31')[0].net, 650, 'الإغلاق في فبراير لا يُسقط خدمة يناير');
});

test('أربع منازل: لا تسليم زائد ولا إخفاء كمية صغيرة من المسودة', () => {
  const d = withOrder().next;
  assert.ok(deliver(d, 10.0001).err);
  assert.ok(deliver(d, 0.00001).err);
  const first = deliver(d, 0.0001, { id: 'small' }).next;
  const so = first.salesOrders[0];
  assert.equal(E.soProgress(org(), first, so).status, 'partial');
  assert.equal(E.soInvoiceDraft(org(), first, so).find(l => l.soLine === 0).qty, 0.0001);
  assert.ok(deliver(first, 0.0001, { id: 'small' }).err);
  assert.ok(deliver(first, 10, { id: 'other' }).err);
  assert.ok(deliver(first, 9.9999, { id: 'other' }).next);
});

test('M04 deliver 6, invoice 4, return 1 unbilled, net delivered 5 with 1 invoiceable',()=>{
  const O=perp(), { next }=withOrder({},O);
  const delivered=deliver(next,6,{id:'dn1'},O).next;
  const invoice=invFrom(O,delivered,{0:4});
  assert.equal(E.soInvoiceCheck(O,delivered,invoice),'');
  const billed={...delivered,salesInvoices:[invoice]};
  const result=E.dnPlan(O,billed,'so1',{from:'dn1',id:'dr1',date:'2026-01-08',qtys:{0:1},td:TD},keeper);
  assert.ok(!result.err,result.err);
  const l=E.soProgress(O,result.next,result.next.salesOrders[0]).lines[0];
  assert.deepEqual([l.dNet,l.iNet,l.toInvoice],[5,4,1]);
  assert.equal(E.stockByWh(O,result.next).byWh['wh-main'].rug,15);
});
