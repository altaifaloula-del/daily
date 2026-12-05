/** v56.103 (ت1) — ربط سطر الكشف بقيده: مفاتيح ثابتة، تمييز المتطابق، القيد القائم يمنع الثاني، المرفوض لا يمنع، والمفتاح معطّل افتراضيًا. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine } from './build-engine.mjs';
let E; before(async () => { E = await buildEngine(); });
const L = (i, date, amount, desc) => ({ i, date, amount, desc });

test('معطّل افتراضيًا', () => { assert.equal(E.stmtLinkOn({}), false); assert.equal(E.stmtLinkOn(null), false); assert.equal(E.stmtLinkOn({ stmtLink: { on: true } }), true); });

test('المفتاح: ثابت لنفس السطر، ومختلف بالحساب والمبلغ والتاريخ، ويتجاهل الفروق في المسافات والحالة', () => {
  const a = E.stmtKeys([L(1, '2026-11-05', 120, 'Fee  Charge')], '1201'), b = E.stmtKeys([L(9, '2026-11-05', 120.0, ' fee charge ')], '1201');
  assert.equal(a[1], b[9], 'رقم الصف لا يدخل في المفتاح (إعادة رفع الكشف لا تغيّره)');
  assert.notEqual(a[1], E.stmtKeys([L(1, '2026-11-05', 120, 'Fee Charge')], '1202')[1]);
  assert.notEqual(a[1], E.stmtKeys([L(1, '2026-11-05', 121, 'Fee Charge')], '1201')[1]);
  assert.notEqual(a[1], E.stmtKeys([L(1, '2026-11-06', 120, 'Fee Charge')], '1201')[1]);
});

test('سطران متطابقان تمامًا في الكشف: مفتاحان مختلفان بالترتيب فلا يحجب أحدهما الآخر', () => {
  const k = E.stmtKeys([L(1, '2026-11-05', -50, 'رسوم'), L(2, '2026-11-05', -50, 'رسوم'), L(3, '2026-11-05', -60, 'رسوم')], '1201');
  assert.notEqual(k[1], k[2]); assert.match(k[1], /#1$/); assert.match(k[2], /#2$/); assert.match(k[3], /#1$/);
  const J = [{ id: 'a', stmtKey: k[1], status: 'pending' }];
  assert.ok(E.stmtLinked(J, k[1])); assert.equal(E.stmtLinked(J, k[2]), null, 'السطر الثاني المتطابق ما زال قابلًا للقيد');
});

test('القيد القائم أو المنتظر للاعتماد يمنع الثاني؛ المرفوض لا يمنع؛ وبلا مفتاح لا شيء', () => {
  const k = 'k#1';
  assert.equal(E.stmtLinked([{ stmtKey: k, status: 'posted' }], k).status, 'posted');
  assert.equal(E.stmtLinked([{ stmtKey: k, status: 'pending' }], k).status, 'pending');
  assert.equal(E.stmtLinked([{ stmtKey: k }], k).stmtKey, k, 'قيد قديم بلا حالة = مرحّل');
  assert.equal(E.stmtLinked([{ stmtKey: k, status: 'rejected' }], k), null);
  assert.equal(E.stmtLinked([{ stmtKey: 'other' }], k), null); assert.equal(E.stmtLinked(null, k), null); assert.equal(E.stmtLinked([{ stmtKey: k }], ''), null);
});
