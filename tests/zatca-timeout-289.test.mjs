// v56.289 — مهلة طلبات منصة «فاتورة» (zatca/api.js): نتيجة منظّمة عند انتهاء المهلة أو فشل الشبكة، بلا إعادة محاولة.
// بلا شبكة: fetch العام مُستبدل بمحاكاة في كل اختبار — بيانات اصطناعية فقط.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZATCA_TIMEOUT_MS, complianceCsid, complianceCheck, productionCsid, reportInvoice, clearInvoice } from '../zatca/api.js';

const AUTH = { token: 'dGVzdA==', secret: 'not-a-secret' };
const INV = { hash: 'aGFzaA==', uuid: '00000000-0000-4000-8000-000000000001', xml: '<Invoice/>' };
const realFetch = globalThis.fetch;
let calls = [];
const mock = (impl) => { calls = []; globalThis.fetch = (url, init) => { calls.push({ url, init }); return impl(url, init); }; };
test.afterEach(() => { globalThis.fetch = realFetch; });

// وعد معلّق لا يُحل أبدًا إلا عند إلغاء الإشارة (يحاكي بوابة متوقفة).
// مؤقّت AbortSignal.timeout غير مُثبِّت لحلقة الأحداث (unref)، والمقبس الحقيقي هو ما يُبقيها حية؛ المؤقّت keep يحاكي ذلك.
const hung = (url, init) => new Promise((_, reject) => {
  const s = init && init.signal;
  const keep = setTimeout(() => reject(new Error('لم تُلغَ الإشارة — لا مهلة')), 5000);
  if (!s) return;
  const stop = () => { clearTimeout(keep); reject(s.reason); };
  if (s.aborted) return stop();
  s.addEventListener('abort', stop, { once: true });
});

test('المهلة الافتراضية 30 ثانية وتُمرَّر إشارة إلغاء مع كل طلب', async () => {
  assert.equal(ZATCA_TIMEOUT_MS, 30000);
  mock(async () => new Response('{"x":1}', { status: 200 }));
  await complianceCheck('sandbox', AUTH, INV);
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  assert.equal(calls[0].init.signal.aborted, false);
});

test('انتهاء المهلة في الاعتماد ← نتيجة منظّمة outcomeUnknown بلا استثناء وبلا إعادة محاولة', async () => {
  mock(hung);
  const t0 = Date.now();
  const r = await clearInvoice('sandbox', AUTH, INV, { timeoutMs: 50 });
  assert.ok(Date.now() - t0 < 5000);
  assert.equal(r.status, 0); assert.equal(r.ok, false); assert.equal(r.json, null);
  assert.equal(r.timeout, true); assert.equal(r.error, 'timeout'); assert.equal(r.outcomeUnknown, true);
  assert.match(r.message, /مهلة/); assert.match(r.message, /UUID/);
  assert.equal(calls.length, 1, 'لا إعادة محاولة تلقائية');
});

test('انتهاء المهلة في الإبلاغ ← outcomeUnknown أيضًا', async () => {
  mock(hung);
  const r = await reportInvoice('sandbox', AUTH, INV, { timeoutMs: 30 });
  assert.equal(r.timeout, true); assert.equal(r.outcomeUnknown, true); assert.equal(calls.length, 1);
});

test('انتهاء المهلة في طلبات الشهادات وفحص الامتثال ← بلا outcomeUnknown', async () => {
  for (const f of [() => complianceCsid('sandbox', 'CSR', '123456', { timeoutMs: 20 }), () => complianceCheck('sandbox', AUTH, INV, { timeoutMs: 20 }), () => productionCsid('sandbox', AUTH, 'R1', { timeoutMs: 20 })]) {
    mock(hung);
    const r = await f();
    assert.deepEqual(Object.keys(r).sort(), ['error', 'json', 'message', 'ok', 'status', 'timeout']);
    assert.equal(r.error, 'timeout'); assert.equal(r.outcomeUnknown, undefined);
  }
});

test('فشل الشبكة ← { status: 0, ok: false, error: "network" } بلا تفاصيل داخلية', async () => {
  mock(async () => { throw new TypeError('fetch failed: connect ECONNREFUSED 10.0.0.1 secret-in-msg'); });
  const r = await complianceCheck('sandbox', AUTH, INV);
  assert.equal(r.status, 0); assert.equal(r.ok, false); assert.equal(r.error, 'network');
  assert.equal(r.timeout, undefined); assert.equal(r.outcomeUnknown, undefined);
  assert.ok(!JSON.stringify(r).includes('secret-in-msg') && !JSON.stringify(r).includes('ECONNREFUSED'));
  mock(async () => { throw new TypeError('fetch failed'); });
  const c = await clearInvoice('sandbox', AUTH, INV);
  assert.equal(c.error, 'network'); assert.equal(c.outcomeUnknown, true, 'فشل الشبكة في الاعتماد قد يقع بعد وصول الطلب');
  assert.equal(calls.length, 1);
});

test('انقطاع أثناء قراءة جسم الرد ← نتيجة منظّمة لا استثناء', async () => {
  mock(async () => ({ status: 200, ok: true, text: async () => { throw new TypeError('terminated'); } }));
  const r = await reportInvoice('sandbox', AUTH, INV);
  assert.equal(r.status, 0); assert.equal(r.error, 'network'); assert.equal(r.outcomeUnknown, true);
});

test('توافق رجعي: شكل النجاح وخطأ HTTP دون تغيير', async () => {
  mock(async () => new Response(JSON.stringify({ clearanceStatus: 'CLEARED' }), { status: 200 }));
  const ok = await clearInvoice('sandbox', AUTH, INV);
  assert.deepEqual(ok, { status: 200, ok: true, json: { clearanceStatus: 'CLEARED' }, text: undefined });
  assert.equal(calls[0].init.headers['Clearance-Status'], '1');
  assert.equal(JSON.parse(calls[0].init.body).uuid, INV.uuid);
  mock(async () => new Response('Bad Gateway', { status: 502 }));
  const bad = await reportInvoice('sandbox', AUTH, INV);
  assert.deepEqual(bad, { status: 502, ok: false, json: null, text: 'Bad Gateway' });
});

test('مهلة غير صالحة ← تُستعمل الافتراضية', async () => {
  for (const timeoutMs of [0, -5, NaN, 'x', Infinity]) {
    mock(async () => new Response('{}', { status: 200 }));
    const r = await complianceCheck('sandbox', AUTH, INV, { timeoutMs });
    assert.equal(r.ok, true);
  }
});

test('لا حلقة إعادة محاولة في zatca/api.js', () => {
  const src = fs.readFileSync(new URL('../zatca/api.js', import.meta.url), 'utf8');
  assert.equal((src.match(/fetch\(/g) || []).length, 1);
  assert.ok(!/\b(for|while)\s*\(/.test(src));
});

test('المستدعي onboardEgs: فشل الشبكة يظهر رسالة عربية بدل «HTTP 0» ويتوقف بلا استثناء', async () => {
  const { onboardEgs } = await import('../zatca/onboard.js');
  mock(async () => { throw new TypeError('fetch failed'); });
  const seller = { name: 'منشأة اختبار', vat: '399999999900003', crn: '1010010000', address: { building: '1234', street: 'شارع اختبار', district: 'حي اختبار', city: 'الرياض', postal: '12345' } };
  const r = await onboardEgs({ env: 'sandbox', otp: '123456', seller, branch: { id: 'b1', name: 'Test' } });
  assert.equal(r.ok, false);
  const last = r.steps[r.steps.length - 1];
  assert.equal(last.k, 'شهادة الامتثال'); assert.equal(last.ok, false);
  assert.match(last.detail, /تعذّر الاتصال بمنصة «فاتورة»/);
  assert.equal(calls.length, 1);
});

test('المستدعي onboardEgs: انقطاع بعد صدور شهادة الامتثال يوقف فحوص الامتثال عند أول فشل (لا 6 × 30 ثانية)', async () => {
  const { onboardEgs } = await import('../zatca/onboard.js');
  const CERT = JSON.parse(fs.readFileSync(new URL('./fixtures/zatca-sandbox-cert.json', import.meta.url), 'utf8')).certificate;
  const tok = Buffer.from(CERT).toString('base64');   // certFromToken يعيدها كما هي
  mock(async () => {
    if (calls.length === 1) return new Response(JSON.stringify({ dispositionMessage: 'ISSUED', binarySecurityToken: tok, secret: 's', requestID: 1 }), { status: 200 });
    throw new TypeError('fetch failed');
  });
  const seller = { name: 'منشأة اختبار', vat: '399999999900003', crn: '1010010000', address: { building: '1234', street: 'شارع اختبار', district: 'حي اختبار', city: 'الرياض', postal: '12345' } };
  const r = await onboardEgs({ env: 'sandbox', otp: '123456', seller, branch: { id: 'b1', name: 'Test' } });
  assert.equal(r.ok, false);
  assert.equal(calls.length, 2);
  const last = r.steps[r.steps.length - 1];
  assert.match(last.k, /^امتثال: /); assert.equal(last.ok, false);
});
