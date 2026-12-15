// v56.267 — فاتورة المرحلة الثانية: سلسلة جهاز الإصدار وطابور الإبلاغ (zatca/chain.js)
// دوال نقية بلا شبكة ولا قاعدة بيانات — بيانات اصطناعية فقط. الوحدة غير موصولة بأي شاشة أو مسار (مطفأة).
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRST_PIH } from '../zatca/invoice.js';
import { newChain, reserve, sealDoc, applyResult, queueReport, docProblems, deliverable, canAlter, ALERT_HOURS, DEADLINE_HOURS, issueEnabled } from '../zatca/chain.js';

const H = (n) => Buffer.from('hash-' + n).toString('base64');
const at = (h) => new Date(Date.UTC(2026, 11, 15, 0, 0, 0) + h * 3600000).toISOString();

test('الميزة مطفأة افتراضيًا ولا تعمل إلا بتفعيل صريح', () => {
  assert.equal(issueEnabled(undefined), false);
  assert.equal(issueEnabled({}), false);
  assert.equal(issueEnabled({ zatcaIssue: { on: 'true' } }), false, 'نص لا يكفي');
  assert.equal(issueEnabled({ zatcaIssue: { on: true } }), true);
});

test('السلسلة تبدأ بالعداد 1 وتجزئة البداية الرسمية، وكل مستند يأخذ تجزئة سابقه', () => {
  let c = newChain('egs-1');
  let r = reserve(c, 'u1'); c = r.chain;
  assert.equal(r.icv, 1); assert.equal(r.pih, FIRST_PIH);
  c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  r = reserve(c, 'u2'); c = r.chain;
  assert.equal(r.icv, 2); assert.equal(r.pih, H(1));
});

test('لا يُعطى مستند جديد رقمًا قبل ختم السابق (لا فجوة في السلسلة)', () => {
  let c = reserve(newChain('e'), 'u1').chain;
  assert.throws(() => reserve(c, 'u2'), /pending-seal/);
});

test('ضياع الرد: إعادة طلب المستند نفسه تعيد رقمه نفسه، لا رقمًا جديدًا', () => {
  let c = newChain('e'); let r = reserve(c, 'u1'); c = r.chain;
  c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  const again = reserve(c, 'u1');
  assert.equal(again.icv, 1); assert.equal(again.pih, FIRST_PIH); assert.equal(again.existing, true);
  assert.equal(again.chain.icv, 1, 'العداد لم يتقدم');
});

test('الرفض لا يعيد رقم العداد، والمرفوض يبقى في السلسلة، والبديل يأخذ رقمًا جديدًا', () => {
  let c = newChain('e'); c = reserve(c, 'u1').chain; c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  c = applyResult(c, 'u1', { status: 'REJECTED', at: at(1) });
  assert.equal(c.docs.u1.state, 'rejected');
  const r = reserve(c, 'u1-fix');
  assert.equal(r.icv, 2); assert.equal(r.pih, H(1), 'تجزئة المرفوض هي السابقة للبديل');
});

test('العداد لا يرجع ولا يُصفَّر: حالة بعداد أقل أو تجزئة مختلفة تُرفض', () => {
  let c = newChain('e'); c = reserve(c, 'u1').chain; c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  assert.throws(() => sealDoc(c, 'u1', { hash: H(9), kind: 'simplified', at: at(0) }), /sealed/);
  assert.throws(() => sealDoc(newChain('e'), 'zz', { hash: H(1), kind: 'simplified', at: at(0) }), /not-reserved/);
});

test('خطأ الشبكة يبقي المستند في الطابور لإعادة إرساله كما هو', () => {
  let c = newChain('e'); c = reserve(c, 'u1').chain; c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  c = applyResult(c, 'u1', { status: 'NETWORK', at: at(1) });
  assert.equal(c.docs.u1.state, 'queued'); assert.equal(c.docs.u1.tries, 1);
  c = applyResult(c, 'u1', { status: 'REPORTED', at: at(2) });
  assert.equal(c.docs.u1.state, 'reported');
  assert.throws(() => applyResult(c, 'u1', { status: 'REJECTED', at: at(3) }), /final/);
});

test('طابور المبسّطة: تنبيه عند 20 ساعة وتأخر بعد 24 ساعة', () => {
  assert.equal(ALERT_HOURS, 20); assert.equal(DEADLINE_HOURS, 24);
  let c = newChain('e'); c = reserve(c, 'u1').chain; c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  assert.equal(queueReport(c, at(19)).alerts.length, 0);
  assert.deepEqual(queueReport(c, at(20.5)).alerts.map(a => a.uuid), ['u1']);
  assert.deepEqual(queueReport(c, at(24.5)).overdue.map(a => a.uuid), ['u1']);
  c = applyResult(c, 'u1', { status: 'REPORTED', at: at(21) });
  assert.equal(queueReport(c, at(30)).pending.length, 0);
});

test('الضريبية لا تُسلَّم للمشتري قبل الاعتماد، والمبسّطة تُسلَّم فورًا', () => {
  let c = newChain('e'); c = reserve(c, 's1').chain; c = sealDoc(c, 's1', { hash: H(1), kind: 'standard', at: at(0) });
  assert.equal(deliverable(c, 's1'), false);
  c = applyResult(c, 's1', { status: 'CLEARED', at: at(0.1) });
  assert.equal(deliverable(c, 's1'), true);
  c = reserve(c, 'p1').chain; c = sealDoc(c, 'p1', { hash: H(2), kind: 'simplified', at: at(1) });
  assert.equal(deliverable(c, 'p1'), true);
});

test('المستند المختوم لا يُعدَّل ولا يُحذف', () => {
  let c = newChain('e'); c = reserve(c, 'u1').chain;
  assert.equal(canAlter(c, 'u1'), true, 'قبل الختم مسودة');
  c = sealDoc(c, 'u1', { hash: H(1), kind: 'simplified', at: at(0) });
  assert.equal(canAlter(c, 'u1'), false);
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
