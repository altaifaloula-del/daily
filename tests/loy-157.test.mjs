/** v56.157 — نقاط الولاء بالتوزيع النسبي: الحصة، الإطفاء بالقيمة الدفترية، المجانية، والإحالة. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loyShare, loyLedger, loyV2Adj, loyKind, loyV2On } from '../loy-v2.js';
const at = (d) => d + 'T10:00:00';
test('الحصة: وجبة 115 شاملة ونقاط اسمية 5 (4.35 بعد الضريبة) ⇒ 4.17 (مثال المراجع المستقل)', () => {
  assert.equal(loyShare({ total: 115, vat: 15 }, 50, 0.1, 15), 4.17);
  assert.equal(loyShare({ total: 115, vat: 15, loyalty: { pv: 0.2 } }, 50, 0.1, 15), r(100 * 8.6957 / 108.6957));
});
function r(n) { return Math.round(n * 100) / 100; }
test('الاستبدال يطفئ بالقيمة الدفترية لا الاسمية، فلا يصير الرصيد سالبًا', () => {
  const orders = [{ id: 'o1', total: 115, vat: 15 }];
  const doc = { tx: [{ id: 'o1:e', phone: 'A', pts: 50, at: at('2027-01-05') }, { id: 'o2:r', phone: 'A', pts: -50, at: at('2027-02-01') }] };
  const L1 = loyLedger(doc, orders, { pv: 0.1, rate: 15, asOf: '2027-01-31' }); assert.equal(L1.target, 4.17);
  const L2 = loyLedger(doc, orders, { pv: 0.1, rate: 15, asOf: '2027-02-28' }); assert.equal(L2.target, 0); assert.equal(L2.months['2027-02'].redeem, 4.17);
  // الدفتر اليومي: منح 4.35 ثم استبدال 4.35 ⇒ صفر؛ وبعد يناير: الدفتر 4.35 والمستهدف 4.17 ⇒ تسوية 0.18 مدين 2106 دائن 4101
  assert.deepEqual(loyV2Adj(L1, '2027-01', 4.35), { target: 4.17, bal: 4.35, trueUp: 0.18, freeRedeem: 0 });
  assert.equal(loyV2Adj(L2, '2027-02', 4.35 - 4.35 + 0.18 - 0.18).trueUp, 0);
});
test('المجانية تُستبدل أولًا بالأقدم وتُعاد تصنيفًا؛ الإحالة لا؛ والتصحيح اليدوي السالب يبدأ بالمجانية', () => {
  const doc = { tx: [{ id: 'bd:A:2027', phone: 'A', pts: 100, at: at('2027-01-01') }, { id: 'rf:A:1', phone: 'A', pts: 100, at: at('2027-01-02') }, { id: 'o3:r', phone: 'A', pts: -150, at: at('2027-01-10') }] };
  const L = loyLedger(doc, [], { pv: 0.1, rate: 15, asOf: '2027-01-31' }), nom = (p) => p * 0.1 * 100 / 115;
  assert.equal(L.months['2027-01'].freeRedeem, r(nom(100)), 'الهدية كلها، والإحالة لا'); assert.equal(L.target, r(nom(50)));
  const doc2 = { tx: [{ id: 'la1', phone: 'B', pts: 30, at: at('2027-01-01') }, { id: 'o4:e', phone: 'B', pts: 10, at: at('2027-01-02') }, { id: 'la2', phone: 'B', pts: -30, at: at('2027-01-03') }] };
  const L2 = loyLedger(doc2, [], { pv: 0.1, rate: 15, asOf: '2027-01-31' }); assert.equal(L2.target, r(nom(10)), 'التصحيح أخذ الهدية لا المكتسبة');
});
test('إلغاء المنح يأخذ دفعة فاتورته، والانتهاء بالقيمة الدفترية', () => {
  const orders = [{ id: 'o5', total: 230, vat: 30 }, { id: 'o6', total: 115, vat: 15 }];
  const doc = { tx: [{ id: 'o5:e', phone: 'C', pts: 100, at: at('2027-01-01') }, { id: 'o6:e', phone: 'C', pts: 50, at: at('2027-01-02') }, { id: 'o6:ve', phone: 'C', pts: -50, at: at('2027-01-03') }, { id: 'ex:C:2028-01', phone: 'C', pts: -100, at: at('2028-01-05') }] };
  const L1 = loyLedger(doc, orders, { pv: 0.1, rate: 15, asOf: '2027-01-31' }); assert.equal(L1.target, loyShare(orders[0], 100, 0.1, 15));
  const L2 = loyLedger(doc, orders, { pv: 0.1, rate: 15, asOf: '2028-01-31' }); assert.equal(L2.target, 0); assert.equal(L2.months['2028-01'].expire, loyShare(orders[0], 100, 0.1, 15));
  assert.equal(loyKind({ id: 'rw:1', pts: -5 }), 'prize'); assert.equal(loyKind({ id: 'rw:1:undo', pts: 5 }), 'undo');
  assert.equal(loyV2On({}), false); assert.equal(loyV2On({ loyV2: { on: true } }), true);
});
