/**
 * v56.374 — خصومات نقطة البيع: الموجة 0 (حصة المرتجع من الخصم في 4104 + توزيع الخصومات والضريبة على الأسطر)
 * والموجة 1 (صلاحيات الخصم: حد الكاشير، النسبة الجاهزة، السقف الكلي، الحد الأدنى للسعر، منع التراكب، تقرير الخصومات).
 * كل الأرقام وهمية. بلا تفعيل (org.posCfg.discCtl.on / org.posGl.retDiscRanges) يبقى السلوك القديم حرفيًا.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
import * as D from '../pos-disc.js';

let E; before(async () => { E = await buildEngine(); });
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.006, (m || '') + ' ' + a + ' ≠ ' + b);

// فاتورة: A ×2 بـ100 وعليها عرض 20، B ×1 بـ100؛ خصم يدوي 28 ⇒ الإجمالي 252 (شامل 15%)
const REF = { id: 'o1', branchId: 'b1', date: '2026-12-20', rate: 15, gross: 300, disc: 48, manualDisc: 28, total: 252, vat: 32.87,
  lines: [{ productId: 'A', qty: 2, price: 100, disc: 20 }, { productId: 'B', qty: 1, price: 100 }] };
const RET = { id: 'r1', kind: 'return', refId: 'o1', branchId: 'b1', date: '2026-12-20', rate: 15, total: -81, vat: -10.57, retLines: [{ i: 0, qty: 1 }] };

test('الموجة 0: حصة المرتجع من الخصم = خصم السطر بنسبة كميته + خصم الفاتورة بنسبة المبلغ المردود', () => {
  // 10 من عرض السطر + 28 × 81/252 = 9 ⇒ 19 = 100 (السعر) − 81 (المردود)
  near(D.posRetDiscShare(RET, REF), 19);
  // مرتجع كامل للفاتورة ⇒ الخصم كله
  near(D.posRetDiscShare({ ...RET, total: -252, retLines: [{ i: 0, qty: 2 }, { i: 1, qty: 1 }] }, REF), 48);
  // استبدال النقاط لا يدخل (له حساب 2106 مستقل)
  near(D.posRetDiscShare({ ...RET, total: -252, retLines: [{ i: 0, qty: 2 }, { i: 1, qty: 1 }] }, { ...REF, disc: 58, total: 242, loyalty: { redeemAmt: 10 } }), 48);
  // بلا خصم أو بلا مرجع ⇒ صفر
  assert.equal(D.posRetDiscShare(RET, { ...REF, disc: 0 }), 0); assert.equal(D.posRetDiscShare(RET, null), 0);
  // بلا retLines ⇒ بالنسبة وحدها
  near(D.posRetDiscShare({ ...RET, retLines: undefined }, REF), 48 * 81 / 252);
});

test('الموجة 0: posGlDay — بلا تفعيل كما كان، ومع التفعيل يقل 4104 بحصة المرتجع والصافي لا يتغيّر', () => {
  const O = [REF, RET];
  const a = E.posGlDay(O, 'b1', '2026-12-20', 0, 15);
  const b = E.posGlDay(O, 'b1', '2026-12-20', 0, 15, null, { retDisc: true });
  const k0 = (252 - 32.87) / 252;
  near(a.disc, 48 * k0, 'السلوك القديم: المرتجع لا يمس 4104');
  near(b.disc, Math.round(48 * k0 * 100) / 100 - Math.round(19 * k0 * 100) / 100, 'بنسبة صافي الفاتورة الأصلية');
  const c = E.posGlDay(O, 'b1', '2026-12-20', 0, 15, null, { retDisc: true, refOk: () => false }); near(c.disc, a.disc, 'فاتورة لم يُقيَّد خصمها في 4104 ⇒ لا عكس');
  near(a.net, b.net, 'الصافي ثابت'); near(a.vat, b.vat);
  const sum = (L, acc, side) => L.filter(x => x[0] === acc).reduce((s, x) => s + x[side], 0);
  const La = E.posGlLines(a), Lb = E.posGlLines(b);
  near(sum(La, '4101', 2) - sum(La, '4101', 1) - sum(La, '4104', 1), sum(Lb, '4101', 2) - sum(Lb, '4101', 1) - sum(Lb, '4104', 1), 'صافي المبيعات واحد');
  assert.ok(sum(Lb, '4104', 1) < sum(La, '4104', 1));
});

test('الموجة 0: نطاقات التفعيل بالتاريخ — الماضي لا يتغيّر', () => {
  const org = { posGl: { retDiscRanges: [{ from: '2026-12-20', to: '2026-12-25' }, { from: '2027-01-05' }] } };
  assert.equal(D.posRetDiscAt(org, '2026-12-19'), false); assert.equal(D.posRetDiscAt(org, '2026-12-22'), true);
  assert.equal(D.posRetDiscAt(org, '2026-12-30'), false); assert.equal(D.posRetDiscAt(org, '2027-02-01'), true);
  assert.equal(D.posRetDiscFrom(org), '2027-01-05'); assert.equal(D.posRetDiscAt({}, '2026-12-22'), false);
});

test('الموجة 0: توزيع الخصومات والضريبة على الأسطر بالهللة', () => {
  assert.deepEqual(D.halSplit(100, [1, 1, 1]), [34, 33, 33]); assert.deepEqual(D.halSplit(0, [1, 2]), [0, 0]); assert.deepEqual(D.halSplit(5, [0, 0]), [0, 0]);
  const A = D.posLineAlloc(REF.lines, 28, 0, 252, 32.87);
  near(A.od.reduce((a, x) => a + x, 0), 28); near(A.amt.reduce((a, x) => a + x, 0), 252); near(A.vat.reduce((a, x) => a + x, 0), 32.87);
  near(A.amt[0], 162); near(A.amt[1], 90);
  const B = D.posLineAlloc([{ qty: 1, price: 33.33 }, { qty: 1, price: 33.33 }, { qty: 1, price: 33.34 }], 10, 5, 85, 11.09);
  near(B.amt.reduce((a, x) => a + x, 0), 85); near(B.rd.reduce((a, x) => a + x, 0), 5); near(B.vat.reduce((a, x) => a + x, 0), 11.09);
});

test('الموجة 1: الإعداد مطفأ افتراضيًا وقيمه آمنة', () => {
  const c = D.discCtlOf({}); assert.equal(c.on, false); assert.equal(c.cap, 30); assert.equal(c.floor, 10); assert.ok(c.reasons.includes('أخرى'));
  assert.equal(D.discCtlOf({ posCfg: { discCtl: { on: 'yes' } } }).on, false, 'true حرفيًا فقط');
  assert.ok(D.discCtlOf({ posCfg: { discCtl: { reasons: ['قطعة عرض'] } } }).reasons.includes('أخرى'));
  assert.equal(D.discCtlErr({ amt: 100, pct: 5, cap: 30, floor: 10 }), '');
  assert.ok(D.discCtlErr({ amt: -1, pct: 5, cap: 30, floor: 10 })); assert.ok(D.discCtlErr({ amt: 0, pct: 40, cap: 30, floor: 10 })); assert.ok(D.discCtlErr({ amt: 0, pct: 0, cap: 0, floor: 10 }));
});

test('الموجة 1: حد الكاشير بالمبلغ أو النسبة الجاهزة، والسقف الكلي للمالك، والحد الأدنى', () => {
  const cfg = D.discCtlOf({ posCfg: { discCtl: { on: true, amt: 50, pct: 5 } } });
  assert.equal(D.discCheck(cfg, { gross: 1000, manual: 40, nonLoyDisc: 40 }).needAdmin, false);
  assert.deepEqual(D.discCheck(cfg, { gross: 1000, manual: 60, nonLoyDisc: 60 }).why, ['amt']);
  assert.equal(D.discCheck(cfg, { gross: 2000, manual: 100, preset: true, nonLoyDisc: 100 }).needAdmin, false, 'النسبة الجاهزة مسموحة ولو تجاوزت المبلغ');
  const only = D.discCtlOf({ posCfg: { discCtl: { on: true, amt: 0, pct: 5 } } });
  assert.deepEqual(D.discCheck(only, { gross: 1000, manual: 10, nonLoyDisc: 10 }).why, ['pct']);
  assert.equal(D.discCheck(only, { gross: 1000, manual: 0, nonLoyDisc: 200 }).needAdmin, false, 'عروض الإدارة لا تُحسب على حد الكاشير');
  const cap = D.discCheck(cfg, { gross: 1000, manual: 20, nonLoyDisc: 320 }); assert.ok(cap.needOwner); assert.ok(cap.why.includes('cap')); near(cap.pct, 32);
  assert.ok(D.discCheck(cfg, { gross: 1000, manual: 0, nonLoyDisc: 0, low: [{ i: 0 }] }).why.includes('floor'));
  // الحد الأدنى: تكلفة 80، هامش 10% ⇒ 88 قبل الضريبة؛ سعر 115 شامل وخصم سطر 15 ⇒ 100 شامل = 86.96 صافي ⇒ تحت الحد
  const F = D.floorRows([{ productId: 'A', name: 'كنبة', qty: 1, price: 115, disc: 15 }, { productId: 'B', qty: 1, price: 50 }], [0, 0], 15, (id) => (id === 'A' ? 80 : null), 10);
  assert.equal(F.low.length, 1); near(F.low[0].min, 88); assert.deepEqual(F.unknown, ['B']);
  assert.equal(D.floorRows([{ productId: 'A', qty: 1, price: 115 }], [0], 15, () => 80, 10).low.length, 0);
});

test('الموجة 1: منع التراكب — عرض الفاتورة لا يُضاف فوق عرض سطر إلا إن عُلِّم الاثنان', () => {
  const products = [{ id: 'p1', name: 'سجادة', sellPrice: 100, cat: 'سجاد' }];
  const cart = [{ key: 'a', productId: 'p1', price: 100, qty: 1 }];
  const now = new Date(2026, 11, 20, 12, 0);
  const P = (s1, s2) => [{ id: 'l', name: 'سجاد 10%', type: 'pct', value: 10, scope: 'cats', cats: ['سجاد'], ...(s1 ? { stack: true } : {}) }, { id: 'o', name: 'فوق 50', type: 'order', mode: 'pct', value: 5, minTotal: 50, ...(s2 ? { stack: true } : {}) }];
  near(E.posPriceCart(cart, products, P(false, false), { now }).orderDisc, 4.5, 'بلا الضوابط كما كان');
  assert.equal(E.posPriceCart(cart, products, P(false, false), { now, noStack: true }).orderDisc, 0);
  assert.equal(E.posPriceCart(cart, products, P(false, true), { now, noStack: true }).orderDisc, 0);
  near(E.posPriceCart(cart, products, P(true, true), { now, noStack: true }).orderDisc, 4.5);
  near(E.posPriceCart([{ key: 'a', productId: 'p1', price: 100, qty: 1 }], [{ id: 'p1', name: 'x', sellPrice: 100, cat: 'أخرى' }], P(false, false), { now, noStack: true }).orderDisc, 5, 'بلا عرض سطر يُطبّق عرض الفاتورة');
});

test('الموجة 1: تقرير الخصومات اليدوية حسب الكاشير والسبب والمعتمِد', () => {
  const R = D.posDiscReport([
    { by: 'سارة', manualDisc: 20, discReason: 'عميل مميز' },
    { by: 'سارة', manualDisc: 80, discReason: 'قطعة عرض', dctl: { apprBy: 'المدير' } },
    { by: 'خالد', manualDisc: 10, discReason: 'عميل مميز', status: 'void' },
    { by: 'خالد', kind: 'return', manualDisc: 5 }, { by: 'خالد', manualDisc: 0 }]);
  assert.equal(R.n, 2); near(R.amt, 100); assert.equal(R.nAppr, 1);
  assert.equal(R.byCashier[0].k, 'سارة'); assert.equal(R.byReason[0].k, 'قطعة عرض'); assert.equal(R.byApprover[0].k, 'المدير');
});

test('المراجعة المحاسبية: مرتجعات الوحدة واحدة واحدة تعكس بالضبط ما قُيِّد في البيع، ويوم المرتجعات الغالبة دائن في 4104 لا سالب', () => {
  // 3 أسطر وخصم فاتورة 7.77 — كل وحدة في مرتجع مستقل
  const ref = { id: 'o9', branchId: 'b1', date: '2026-12-20', rate: 15, disc: 7.77, total: 0, vat: 0, lines: [{ qty: 3, price: 13.33 }, { qty: 2, price: 7.1 }, { qty: 1, price: 19.99 }] };
  const gross = 3 * 13.33 + 2 * 7.1 + 19.99; ref.total = Math.round((gross - 7.77) * 100) / 100; ref.vat = Math.round(ref.total * 15 / 115 * 100) / 100;
  const nets = [39.99, 14.2, 19.99]; const per = nets.map((n, i) => n / ref.lines[i].qty * ref.total / gross);
  const R = []; let n = 0; ref.lines.forEach((l, i) => { for (let q = 0; q < l.qty; q++) R.push({ id: 'r' + (++n), kind: 'return', refId: 'o9', branchId: 'b1', date: '2026-12-21', at: '2026-12-21T10:0' + n + ':00Z', rate: 15, total: -Math.round(per[i] * 100) / 100, vat: 0, retLines: [{ i, qty: 1 }] }); });
  const k = (ref.total - ref.vat) / ref.total;
  const sold = E.posGlDay([ref], 'b1', '2026-12-20', 0, 15).disc;
  const back = E.posGlDay([ref, ...R], 'b1', '2026-12-21', 0, 15, null, { retDisc: true }).disc;
  near(sold, Math.round(7.77 * k * 100) / 100); assert.equal(Math.round((sold + back) * 100), 0, 'لا هللة متبقية في 4104: ' + sold + ' / ' + back);
  // يوم فيه مرتجع خصم أكبر من خصومات مبيعاته ⇒ سطر 4104 دائن موجب
  const L = E.posGlLines({ net: 10, disc: -5, redeem: 0, vat: 0, earn: 0 });
  const l4104 = L.find(x => x[0] === '4104'); assert.deepEqual([l4104[1], l4104[2]], [0, 5]); assert.ok(L.every(x => x[1] >= 0 && x[2] >= 0));
});
