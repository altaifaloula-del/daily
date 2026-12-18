/**
 * v56.252 (H3a) — توقيع القسائم عبر الخادم: الدوال النقية ونقاط الخادم على Express حقيقي بمخزن في الذاكرة (قرارات المالك 2026-12-14).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import { signPinErr, tryAllowed, tryReserve, trySuccess, capFail, slipCanon, slipShapeErr, declOf, TRY_STREAK, TRY_DAY, TRY_LOCK_MS, ACTOR_HOUR } from '../hr-sign.js';
import { firestoreHrStore, attPinMatch, mountHrSign, memoryHrStore, keysOf, pinHash, newSalt, newCode, codeHash, ticketMake, ticketRead, sealOf, DENY, salGranted, kioskMember } from '../server-hrsign.js';

test('رقم التوقيع: 6 أرقام، لا بديهي، ولا يطابق رقم الحضور', () => {
  assert.equal(signPinErr('483920'), '');
  for (const p of ['12345', '1234567', 'abcdef', '111111', '123456', '654321', '121212', '123123']) assert.notEqual(signPinErr(p), '', p);
  assert.match(signPinErr('483920', { attMatch: true }), /رقم الحضور/);
});

test('القفل: 5 خاطئة ⇒ 15 دقيقة، و10 في اليوم ⇒ قفل لا ينفك وحده، والنجاح يلغي المحاولة المحجوزة', () => {
  let s = null, t = Date.parse('2026-12-14T09:00:00Z');
  for (let i = 0; i < TRY_STREAK; i++) { assert.ok(tryAllowed(s, t).ok); s = tryReserve(s, t); }
  assert.equal(tryAllowed(s, t).why, 'lock'); assert.ok(tryAllowed(s, t + TRY_LOCK_MS + 1).ok, 'ينفك وحده بعد 15 دقيقة');
  t += TRY_LOCK_MS + 1; for (let i = TRY_STREAK; i < TRY_DAY; i++) s = tryReserve(s, t);
  assert.equal(tryAllowed(s, t + 86400e3).why, 'hard', 'الحد اليومي لا ينفك بمرور الوقت');
  const r = trySuccess(tryReserve({ streak: 2, dayFails: 2, day: '2026-12-14' }, t)); assert.equal(r.dayFails, 2); assert.equal(r.streak, 0);
});

test('الحد العام لكل مستخدم/منشأة في الساعة مع تنبيه مرة واحدة', () => {
  let c = null, t = Date.parse('2026-12-14T09:00:00Z'), alerts = 0;
  for (let i = 0; i < ACTOR_HOUR + 3; i++) { const x = capFail(c, t, ACTOR_HOUR, 3600e3); c = x.s; if (x.alert) alerts++; }
  assert.equal(alerts, 1); assert.ok(c.blockUntil > t);
});

test('البصمة: الصيغة القانونية تشمل المبلغ والبنود ونص الإقرار ومسار التوقيع، والختم بمفتاح الخادم', () => {
  const rec = { id: 's1', employeeId: 'e1', branchId: 'b1', docType: 'payslip', amount: 3500, lines: { net: 3500, base: 3000.004 } };
  const c1 = slipCanon(rec, { decl: 'أقر', sig: { s: [[1, 2]] }, signedAt: 'T', nonce: 'n' });
  assert.notEqual(c1, slipCanon({ ...rec, amount: 3501 }, { decl: 'أقر', sig: { s: [[1, 2]] }, signedAt: 'T', nonce: 'n' }), 'المبلغ');
  assert.notEqual(c1, slipCanon(rec, { decl: 'أقر.', sig: { s: [[1, 2]] }, signedAt: 'T', nonce: 'n' }), 'نص الإقرار');
  assert.equal(c1, slipCanon({ ...rec, lines: { base: 3000, net: 3500 } }, { decl: 'أقر', sig: { s: [[1, 2]] }, signedAt: 'T', nonce: 'n' }), 'ترتيب البنود والتقريب ثابتان');
  const K = keysOf('x'.repeat(40)), K2 = keysOf('y'.repeat(40));
  assert.notEqual(sealOf(c1, K), sealOf(c1, K2), 'بمفتاح مختلف ⇒ ختم مختلف (لا يُعاد حسابه بلا المفتاح)');
  assert.equal(keysOf('short'), null);
});

test('شكل السجل المحمي عند الإنشاء: لا توقيع ولا ختم، ومعلّق فقط', () => {
  const ok = { id: 's1', branchId: 'b1', employeeId: 'e1', docType: 'payslip', amount: 10, lines: { net: 10 }, status: 'pending' };
  assert.equal(slipShapeErr(ok), '');
  assert.notEqual(slipShapeErr({ ...ok, seal: 'x' }), ''); assert.notEqual(slipShapeErr({ ...ok, status: 'signed' }), '');
  assert.notEqual(slipShapeErr({ ...ok, amount: -1 }), ''); assert.notEqual(slipShapeErr({ ...ok, docType: 'x' }), '');
});

test('التشفير: بصمة الرقم بملح وسر، والرمز 128 بت فأكثر، والتذكرة موقّعة ومنتهية', () => {
  const K = keysOf('k'.repeat(40)), s = newSalt();
  assert.notEqual(pinHash('483920', s, K), pinHash('483920', newSalt(), K), 'ملح لكل موظف');
  const c = newCode(); assert.match(c, /^[A-Z2-9]{4}(-[A-Z2-9]{1,4}){6}$/); assert.equal(codeHash(c, K), codeHash(c.toLowerCase().replace(/-/g, ' '), K));
  const t = ticketMake({ e: 'a' }, K, 1000); assert.equal(ticketRead(t, K, 2000).e, 'a'); assert.equal(ticketRead(t, K, 1000 + 6 * 60e3), null, 'منتهية');
  assert.equal(ticketRead(t.slice(0, -2) + 'xx', K, 2000), null, 'معبوث بها');
  assert.equal(salGranted({ active: true, scope: 'all', role: 'finance_department' }, false, { roles: { finance_department: ['sal'] } }), true);
  assert.equal(salGranted({ active: true, scope: 'branch', role: 'finance_department' }, false, { roles: { finance_department: ['sal'] } }), false);
  assert.equal(kioskMember({ active: true, role: 'cashier', branchId: 'b1' }, 'b2', false), false);
});

// ===== نقاط الخادم على Express حقيقي =====
const SECRET = 's'.repeat(48);
const ORG = { hrPii: { on: true, mode: 'split', slipSrv: true }, employees: [{ id: 'e1', branchId: 'b1', name: 'م', isActive: true }, { id: 'e2', branchId: 'b1', isActive: true }] };
const MEM = { 'hr@x.sa': { m: { active: true, scope: 'all', role: 'finance_department' }, admin: false }, 'cash@x.sa': { m: { active: true, role: 'cashier', branchId: 'b1' }, admin: false },
  'cash2@x.sa': { m: { active: true, role: 'cashier', branchId: 'b2' }, admin: false } };
async function boot(over = {}) {
  const store = memoryHrStore({ org: ORG, perm: { roles: { finance_department: ['sal'] } }, members: MEM, att: { 'b1|e1': [crypto.createHash('sha256').update('111222::rms8').digest('hex')] },
    docs: { 'hr_slips/s1': { id: 's1', branchId: 'b1', employeeId: 'e1', docType: 'payslip', amount: 3500, lines: { net: 3500 }, status: 'pending' }, 'hr_slips/s2': { id: 's2', branchId: 'b1', employeeId: 'e2', docType: 'payslip', amount: 9000, status: 'pending' } }, ...over });
  let clock = Date.parse('2026-12-14T09:00:00Z');
  const app = express();
  const requireMember = (req, res, next) => { const [email, mfa] = String(req.headers['x-user'] || '').split('|'); req.user = { email, mfa: mfa === 'mfa', tenant: 'default' }; next(); };
  mountHrSign(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => store, secretFor: () => over.secret ?? SECRET, now: () => clock, log: { error() {}, log() {} } });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const post = async (path, user, body) => { const r = await fetch('http://127.0.0.1:' + srv.address().port + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user': user }, body: JSON.stringify(body) });
    return { status: r.status, j: await r.json(), cc: r.headers.get('cache-control') }; };
  return { store, post, close: () => srv.close(), tick: (ms) => { clock += ms; } };
}

test('مطفأ: بلا مفتاح الخادم أو بلا تفعيل المنشأة ⇒ 409 لكل النقاط', async () => {
  const a = await boot({ secret: '' }); assert.equal((await a.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).status, 409); a.close();
  const b = await boot({ org: { ...ORG, hrPii: { on: true } } }); assert.equal((await b.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' })).status, 409); b.close();
});

test('المسار الكامل: رمز من صاحب صلاحية الرواتب ⇒ تسجيل في الكشك ⇒ فتح قسيمة الموظف وحده ⇒ ختم التوقيع بوقت الخادم', async () => {
  const A = await boot();
  assert.equal((await A.post('/api/hr/sign/code', 'hr@x.sa', { employeeId: 'e1' })).status, 403, 'بلا خطوتين');
  assert.equal((await A.post('/api/hr/sign/code', 'cash@x.sa|mfa', { employeeId: 'e1' })).status, 403, 'الكاشير لا يصدر رمزًا');
  const c = await A.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' }); assert.equal(c.status, 200); assert.equal(c.cc, 'no-store');
  assert.equal((await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '111222' })).status, 422, 'رقم الحضور مرفوض');
  // v56.341 J1أ: مطابقة رقم الحضور تستهلك الرمز (لا استكشاف مجاني) — رمز جديد
  assert.equal((await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '483920' })).status, 403, 'الرمز استُهلك بالمطابقة');
  const c1 = await A.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' }); c.j.code = c1.j.code;
  assert.equal((await A.post('/api/hr/sign/enroll', 'cash2@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '483920' })).status, 403, 'كاشير فرع آخر');
  assert.equal((await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '483920' })).status, 200);
  assert.equal((await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '583920' })).status, 403, 'الرمز لمرة واحدة');
  const o = await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '483920' });
  assert.equal(o.status, 200); assert.deepEqual(o.j.docs.map(d => [d.id, d.amount]), [['s1', 3500]], 'قسيمة الموظف وحده');
  assert.equal((await A.post('/api/hr/sign/commit', 'cash@x.sa', { ticket: o.j.ticket, docId: 's2', sig: { s: [[1, 2]] } })).status, 403, 'لا يوقّع مستند غيره');
  assert.equal((await A.post('/api/hr/sign/commit', 'cash@x.sa', { ticket: o.j.ticket, docId: 's1', sig: { s: [[1, 2]] }, decl: 'نص من الجهاز' })).status, 400, 'نص الإقرار لا يأتي من الجهاز');
  const s = await A.post('/api/hr/sign/commit', 'cash@x.sa', { ticket: o.j.ticket, docId: 's1', sig: { w: 400, h: 160, s: [[1, 2, 3, 4]] } });
  assert.equal(s.status, 200); const d = A.store.D.get('hr_slips/s1'); assert.equal(d.decl, declOf('payslip'), 'نص الخادم المعتمد برقم إصداره');
  assert.equal(d.status, 'signed'); assert.equal(d.signedAt, '2026-12-14T09:00:00.000Z', 'وقت الخادم'); assert.ok(d.seal.startsWith(keysOf(SECRET + '').kid + ':'));
  assert.equal(typeof d.sig, 'string', 'مسار التوقيع نصًا');
  assert.equal(d.seal, sealOf(slipCanon({ ...d, status: 'pending' }, { decl: d.decl, sig: JSON.parse(d.sig), signedAt: d.signedAt, nonce: d.nonce }), keysOf(SECRET)), 'الختم يطابق المحتوى');
  assert.equal((await A.post('/api/hr/sign/commit', 'cash@x.sa', { ticket: o.j.ticket, docId: 's1', sig: { s: [[1, 2]] } })).status, 409, 'لا توقيع مرتين');
  assert.deepEqual(A.store.L.map(x => x.kind), ['code', 'enroll-attmatch', 'code', 'enroll', 'open', 'sign'], 'سجل إضافي لكل حدث');
  A.close();
});

test('التخمين: رد موحّد، والقفل بعد 5، والحد اليومي يفكه صاحب صلاحية الرواتب، والطلبات المتوازية لا تتجاوز الحد', async () => {
  const A = await boot(); const c = await A.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' });
  await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '483920' });
  const bad = () => A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '000001' });
  const unknown = await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e2', pin: '483920' });
  const wrong = await bad(); assert.equal(unknown.j.error, DENY); assert.equal(wrong.j.error, DENY, 'لا يكشف حالة التسجيل');
  const rs = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(() => bad()));
  assert.equal(rs.filter(r => r.status === 403).length, 4, 'المحاولة تُحجز قبل التحقق: 5 فقط قبل القفل'); assert.ok(rs.some(r => r.status === 423));
  assert.equal((await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).status, 423, 'الصحيح مقفل أيضًا');
  A.tick(TRY_LOCK_MS + 1); for (let i = 0; i < 5; i++) await bad();
  A.tick(TRY_LOCK_MS + 1); assert.match((await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).j.error, /الحد اليومي/);
  assert.equal((await A.post('/api/hr/sign/unlock', 'cash@x.sa|mfa', { employeeId: 'e1' })).status, 403);
  assert.equal((await A.post('/api/hr/sign/unlock', 'hr@x.sa|mfa', { employeeId: 'e1' })).status, 200);
  assert.equal((await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).status, 200);
  A.close();
});

test('التخمين الأفقي: مستخدم يجرب رقمًا على موظفين كثيرين ⇒ يُوقف بعد الحد ويُسجَّل تنبيه', async () => {
  const emps = Array.from({ length: 30 }, (_, i) => ({ id: 'x' + i, branchId: 'b1', isActive: true }));
  const A = await boot({ org: { ...ORG, employees: emps } });
  const rs = []; for (const e of emps) rs.push((await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: e.id, pin: '483920' })).status);
  assert.ok(rs.filter(s => s === 429).length >= 30 - ACTOR_HOUR, rs.join(',')); assert.ok(A.store.L.some(x => x.kind === 'cap' && x.scope === 'actor'));
  A.close();
});

test('مدقق الأمن 1: الدخول الصحيح المتكرر (يوم الرواتب) لا يحجب الكشك، والخاطئ وحده يُحتسب', async () => {
  const emps = Array.from({ length: 20 }, (_, i) => ({ id: 'y' + i, branchId: 'b1', isActive: true }));
  const A = await boot({ org: { ...ORG, employees: emps } });
  for (const e of emps) { const c = await A.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: e.id }); await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: e.id, code: c.j.code, pin: '483920' }); }
  const rs = []; for (const e of emps) rs.push((await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: e.id, pin: '483920' })).status);
  assert.deepEqual([...new Set(rs)], [200], '20 دخولًا صحيحًا في الساعة لا تحجب');
  A.close();
});

test('مدقق الأمن 2: زمن الرد متقارب للموظف المسجّل وغير المسجّل (scrypt دائمًا)', async () => {
  const A = await boot(); const c = await A.post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' });
  await A.post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '483920' });
  const tm = async (emp) => { const t0 = performance.now(); await A.post('/api/hr/sign/open', 'cash@x.sa', { branchId: 'b1', employeeId: emp, pin: '000001' }); return performance.now() - t0; };
  const a = [], b = []; for (let i = 0; i < 3; i++) { a.push(await tm('e1')); b.push(await tm('e2')); }
  const med = (x) => x.sort((p, q) => p - q)[1];
  assert.ok(med(b) > med(a) * 0.5, 'غير المسجّل لا يرد أسرع بوضوح: ' + med(a).toFixed(1) + ' / ' + med(b).toFixed(1));
  A.close();
});

test('v56.255: مطابقة رقم الحضور بالصيغتين — الحديثة (PBKDF2 بملح لكل رقم) والقديمة', async () => {
  const salt = 'ab'.repeat(16); const h = crypto.pbkdf2Sync('111222', Buffer.from(salt, 'utf8'), 600000, 32, 'sha256').toString('hex');
  assert.equal(attPinMatch('111222', 'p2$' + salt + '$' + h), true); assert.equal(attPinMatch('111223', 'p2$' + salt + '$' + h), false);
  assert.equal(attPinMatch('111222', crypto.createHash('sha256').update('111222::rms8').digest('hex')), true);
  assert.equal(attPinMatch('111222', ''), false); assert.equal(attPinMatch('111222', 'p2$$'), false);
  // مطابقة لتجزئة الواجهة نفسها (Web Crypto) — الملح نصًا UTF-8 كما في pinKdf
  const k = await crypto.webcrypto.subtle.importKey('raw', new TextEncoder().encode('111222'), 'PBKDF2', false, ['deriveBits']);
  const w = Buffer.from(await crypto.webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 600000 }, k, 256)).toString('hex');
  assert.equal(w, h, 'الخادم يطابق الواجهة');
});

function scriptedStore(reply) {
  const calls = [];
  const store = firestoreHrStore({ api: '', root: 'db', token: async () => 'test',
    fetchImpl: async (url, opt) => {
      const op = url.split(':').pop();
      const body = JSON.parse(opt.body);
      calls.push([op, body]);
      const data = op === 'beginTransaction' ? { transaction: 'tx' + calls.length } : reply(op, body);
      return { ok: !data.error, status: data.error ? 409 : 200, json: async () => data };
    } });
  return { store, calls };
}

test('تعارض القراءة والحفظ يعيدان القراءة بمعاملة جديدة دون تراكم الكتابات', async () => {
  let reads = 0;
  const aborted = { error: { status: 'ABORTED' } };
  const { store, calls } = scriptedStore((op, body) => {
    if (op === 'batchGet') return ++reads === 1 ? aborted : [{ missing: body.documents[0] }];
    if (op === 'commit' && reads === 2) return aborted;
    return {};
  });
  await store.tx(async X => {
    assert.equal(await X.get('hr_pin_tries/k1'), null);
    X.set('hr_pin_tries/k1', { streak: 1 });
  });
  assert.deepEqual(calls.map(([op]) => op), ['beginTransaction','batchGet','rollback','beginTransaction','batchGet','commit','beginTransaction','batchGet','commit']);
  assert.equal(calls[2][1].transaction, 'tx1');
  assert.equal(calls.at(-1)[1].transaction, 'tx7');
  assert.equal(calls.at(-1)[1].writes.length, 1);
});

test('رد قراءة ناقص أو لمستند آخر يلغي المعاملة ولا يصفر العداد', async () => {
  for (const data of [{}, [], [{ missing: 'other' }], [{ found: { name: 'other' } }], [{ found: { name: 'db/documents/hr_pin_tries/k1', fields: { v: { stringValue: '{' } } } }]]) {
    const { store, calls } = scriptedStore(() => data);
    await assert.rejects(store.tx(X => X.get('hr_pin_tries/k1')), /Invalid Firestore/);
    assert.deepEqual(calls.map(([op]) => op), ['beginTransaction','batchGet','rollback']);
  }
});

test('انقطاع رد الحفظ أو وجود مستند مسبق لا يعيد تنفيذ التوقيع', async () => {
  for (const lost of [true, false]) {
    const { store, calls } = scriptedStore(() => {
      if (lost) throw new Error('response lost');
      return { error: { status: 'ALREADY_EXISTS' } };
    });
    await assert.rejects(store.tx(X => X.add('hr_slip_log', { kind: 'sign' })), lost ? /response lost/ : /HTTP 409/);
    assert.equal(calls.length, 2);
  }
});
