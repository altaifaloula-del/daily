// v56.267 — فاتورة المرحلة الثانية: سلسلة جهاز الإصدار وطابور الإبلاغ (zatca/chain.js)
// دوال نقية بلا شبكة ولا قاعدة بيانات — بيانات اصطناعية فقط. الوحدة غير موصولة بأي شاشة أو مسار (مطفأة).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRST_PIH } from '../zatca/invoice.js';
import * as chainMod from '../zatca/chain.js';
import { newChain, releaseDraft, reserve, sealDoc, applyResult, queueReport, docProblems, deliverable, canAlter, ALERT_HOURS, DEADLINE_HOURS, issueEnabled } from '../zatca/chain.js';

const H = (n) => Buffer.from('hash-' + n).toString('base64');
const U = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const at = (h) => new Date(Date.UTC(2026, 11, 15, 0, 0, 0) + h * 3600000).toISOString();

test('الميزة مطفأة افتراضيًا ولا تعمل إلا بتفعيل صريح', () => {
  assert.equal(issueEnabled(undefined), false);
  assert.equal(issueEnabled({}), false);
  assert.equal(issueEnabled({ zatcaIssue: { on: 'true' } }), false, 'نص لا يكفي');
  assert.equal(issueEnabled({ zatcaIssue: { on: true } }), true);
  assert.equal(chainMod.releaseDraft.length, 2);
});

test('السلسلة تبدأ بالعداد 1 وتجزئة البداية الرسمية، وكل مستند يأخذ تجزئة سابقه', () => {
  let c = newChain('egs-1');
  let r = reserve(c, U(1)); c = r.chain;
  assert.equal(r.icv, 1); assert.equal(r.pih, FIRST_PIH);
  c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  r = reserve(c, U(2)); c = r.chain;
  assert.equal(r.icv, 2); assert.equal(r.pih, H(1));
});

test('لا يُعطى مستند جديد رقمًا قبل ختم السابق (لا فجوة في السلسلة)', () => {
  let c = reserve(newChain('e'), U(1)).chain;
  assert.throws(() => reserve(c, U(2)), /pending-seal/);
});

test('ضياع الرد: إعادة طلب المستند نفسه تعيد رقمه نفسه، لا رقمًا جديدًا', () => {
  let c = newChain('e'); let r = reserve(c, U(1)); c = r.chain;
  c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  const again = reserve(c, U(1));
  assert.equal(again.icv, 1); assert.equal(again.pih, FIRST_PIH); assert.equal(again.existing, true);
  assert.equal(again.chain.icv, 1, 'العداد لم يتقدم');
});

test('الرفض لا يعيد رقم العداد، والمرفوض يبقى في السلسلة، والبديل يأخذ رقمًا جديدًا', () => {
  let c = newChain('e'); c = reserve(c, U(1)).chain; c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  c = applyResult(c, U(1), { status: 'REJECTED', at: at(1) });
  assert.equal(c.docs[U(1)].state, 'rejected');
  const r = reserve(c, U(3));
  assert.equal(r.icv, 2); assert.equal(r.pih, H(1), 'تجزئة المرفوض هي السابقة للبديل');
});

test('المستند المختوم لا يُعاد ختمه بتجزئة أخرى، ولا يُختم ما لم يُحجز', () => {
  let c = newChain('e'); c = reserve(c, U(1)).chain; c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  assert.throws(() => sealDoc(c, U(1), { hash: H(9), kind: 'simplified', at: at(0) }), /sealed/);
  assert.throws(() => sealDoc(newChain('e'), U(4), { hash: H(1), kind: 'simplified', at: at(0) }), /not-reserved/);
});

test('خطأ الشبكة يبقي المستند في الطابور لإعادة إرساله كما هو', () => {
  let c = newChain('e'); c = reserve(c, U(1)).chain; c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  c = applyResult(c, U(1), { status: 'NETWORK', at: at(1) });
  assert.equal(c.docs[U(1)].state, 'queued'); assert.equal(c.docs[U(1)].tries, 1);
  c = applyResult(c, U(1), { status: 'REPORTED', at: at(2) });
  assert.equal(c.docs[U(1)].state, 'reported');
  assert.throws(() => applyResult(c, U(1), { status: 'REJECTED', at: at(3) }), /final/);
});

test('طابور المبسّطة: تنبيه عند 20 ساعة وتأخر بعد 24 ساعة', () => {
  assert.equal(ALERT_HOURS, 20); assert.equal(DEADLINE_HOURS, 24);
  let c = newChain('e'); c = reserve(c, U(1)).chain; c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  assert.equal(queueReport(c, at(19)).alerts.length, 0);
  assert.deepEqual(queueReport(c, at(20.5)).alerts.map(a => a.uuid), [U(1)]);
  assert.deepEqual(queueReport(c, at(24.5)).overdue.map(a => a.uuid), [U(1)]);
  c = applyResult(c, U(1), { status: 'REPORTED', at: at(21) });
  assert.equal(queueReport(c, at(30)).pending.length, 0);
});

test('الضريبية لا تُسلَّم للمشتري قبل الاعتماد، والمبسّطة تُسلَّم فورًا', () => {
  let c = newChain('e'); c = reserve(c, U(5)).chain; c = sealDoc(c, U(5), { hash: H(1), kind: 'standard', at: at(0) });
  assert.equal(deliverable(c, U(5)), false);
  c = applyResult(c, U(5), { status: 'CLEARED', at: at(0.1) });
  assert.equal(deliverable(c, U(5)), true);
  c = reserve(c, U(6)).chain; c = sealDoc(c, U(6), { hash: H(2), kind: 'simplified', at: at(1) });
  assert.equal(deliverable(c, U(6)), true);
});

test('المستند المختوم لا يُعدَّل ولا يُحذف', () => {
  let c = newChain('e'); c = reserve(c, U(1)).chain;
  assert.equal(canAlter(c, U(1)), true, 'قبل الختم مسودة');
  c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  assert.equal(canAlter(c, U(1)), false);
});

test('فحص المستند قبل الإصدار: الإشعار يحتاج مرجعًا وسببًا، والضريبية تحتاج بيانات المشتري', () => {
  const seller = { name: 'منشأة اختبار', vat: '399999999900003' };
  const line = [{ name: 'صنف', qty: 1, price: 10 }];
  assert.deepEqual(docProblems({ kind: 'simplified', doc: 'invoice', seller, lines: line }), []);
  assert.ok(docProblems({ kind: 'simplified', doc: 'credit', seller, lines: line }).some(p => /المرجع/.test(p)));
  assert.ok(docProblems({ kind: 'simplified', doc: 'credit', seller, lines: line, refId: 'INV-1' }).some(p => /سبب/.test(p)));
  assert.deepEqual(docProblems({ kind: 'simplified', doc: 'credit', seller, lines: line, refId: 'INV-1', reason: 'إرجاع' }), []);
  const std = docProblems({ kind: 'standard', doc: 'invoice', seller, lines: line, buyer: { name: 'مشترٍ' } });
  assert.ok(std.some(p => /الرقم الضريبي للمشتري/.test(p)) && std.some(p => /عنوان المشتري/.test(p)));
  assert.ok(docProblems({ kind: 'simplified', doc: 'invoice', seller, lines: [] }).some(p => /بند/.test(p)));
  assert.ok(docProblems({ kind: 'simplified', doc: 'invoice', seller, lines: [{ name: 'x', qty: -1, price: 5 }] }).some(p => /الكمية/.test(p)));
});

test('مراجعة مستقلة: معرّفات خاصة وأوقات فاسدة ونتيجة لا تناسب النوع تُرفض', () => {
  const c0 = newChain('e');
  for (const bad of ['__proto__', 'toString', 'a/b', 'x.y', '']) assert.throws(() => reserve(c0, bad), /bad-uuid/);
  let c = reserve(c0, U(1)).chain;
  assert.throws(() => sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: 'not a date' }), /bad-time/);
  c = sealDoc(c, U(1), { hash: H(1), kind: 'simplified', at: at(0) });
  assert.throws(() => queueReport(c, 'x'), /bad-time/);
  assert.throws(() => applyResult(c, U(1), { status: 'CLEARED', at: at(1) }), /kind-mismatch/);
  c = reserve(c, U(2)).chain; c = sealDoc(c, U(2), { hash: H(2), kind: 'standard', at: at(0) });
  assert.throws(() => applyResult(c, U(2), { status: 'REPORTED', at: at(1) }), /kind-mismatch/);
});

test('الضريبية المعلّقة لا تدخل مهلة 24 ساعة وتظهر «بانتظار الاعتماد»', () => {
  let c = reserve(newChain('e'), U(5)).chain; c = sealDoc(c, U(5), { hash: H(1), kind: 'standard', at: at(0) });
  const q = queueReport(c, at(30));
  assert.equal(q.overdue.length, 0); assert.equal(q.alerts.length, 0);
  assert.deepEqual(q.awaitingClearance.map(x => x.uuid), [U(5)]);
});

test('إلغاء مسودة لم تُوقَّع يعيد العداد، ولا يُلغى المختوم', () => {
  let c = reserve(newChain('e'), U(1)).chain;
  c = releaseDraft(c, U(1));
  assert.equal(c.icv, 0); assert.equal(c.pih, FIRST_PIH);
  const r = reserve(c, U(2)); assert.equal(r.icv, 1);
  c = sealDoc(r.chain, U(2), { hash: H(2), kind: 'simplified', at: at(0) });
  assert.throws(() => releaseDraft(c, U(2)), /sealed/);
});

test('فحص البنود صارم: نص أسي أو لانهائي أو بند فارغ', () => {
  const seller = { name: 'منشأة اختبار', vat: '399999999900003' };
  assert.ok(docProblems({ kind: 'simplified', seller, lines: [{ name: 'x', qty: '1e3', price: 1 }] }).some(p => /الكمية/.test(p)));
  assert.ok(docProblems({ kind: 'simplified', seller, lines: [{ name: 'x', qty: 1, price: 'Infinity' }] }).some(p => /السعر/.test(p)));
  assert.ok(docProblems({ kind: 'simplified', seller, lines: [null] }).length > 0);
  const addr = { street: 'ش', building: '1234', district: 'حي', city: 'الرياض', postal: '12345' };
  assert.deepEqual(docProblems({ kind: 'standard', seller, lines: [{ name: 'x', qty: 1, price: 1 }], buyer: { name: 'م', idValue: '1010010000', address: addr } }), [], 'غير مسجّل بمعرّف آخر');
  assert.ok(docProblems({ kind: 'standard', seller, lines: [{ name: 'x', qty: 1, price: 1 }], buyer: { name: 'م', vat: '399999999800003', address: { ...addr, district: '' } } }).some(p => /الحي/.test(p)));
});
