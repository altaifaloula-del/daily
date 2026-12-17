/**
 * v56.341 — R1 المرحلة 2 (الخيار «أ»، قرارات المالك 2026-12-16/17): الحضور المتحقق منه في الخادم.
 * الدوال النقية (att-srv.js)، ونقاط الخادم على Express حقيقي بمخزن في الذاكرة (server-att.js)، واختبار ش6 الشامل على المحرك.
 * كل البيانات وهمية.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import express from 'express';
import { buildEngine } from './build-engine.mjs';
import * as A from '../att-srv.js';
import { mountAtt, memoryAttStore, attKeysOf, attEmpKey, attPreFpNode, badgeHash, ATT_DENY, attSeal } from '../server-att.js';
import { pinHash } from '../server-hrsign.js';

let E;
before(async () => { E = await buildEngine(); });

// ===== الدوال النقية =====
test('الرقم: 6 أرقام ولا بديهي', () => {
  assert.equal(A.attPinErr('483920'), '');
  for (const p of ['12345', '1234567', 'abcdef', '111111', '123456', '654321', '121212', '123123', '', null]) assert.notEqual(A.attPinErr(p), '', String(p));
});

test('المحاولات أشد من توقيع القسائم: 3 خاطئة ⇒ قفل 15 دقيقة (مع إشارة تنبيه)، و6 في اليوم ⇒ قفل يومي لا ينفك وحده', () => {
  assert.ok(A.ATT_TRY_STREAK < 5 && A.ATT_TRY_DAY < 10 && A.ATT_ACTOR_HOUR < 15, 'أشد من hr-sign (5/10/15)');
  let s = null, t = Date.parse('2026-12-17T06:00:00Z'), locks = [];
  for (let i = 0; i < A.ATT_TRY_STREAK; i++) { assert.ok(A.attTryAllowed(s, t).ok); const r = A.attTryReserve(s, t); s = r.s; if (r.locked) locks.push(r.locked); }
  assert.deepEqual(locks, ['lock']); assert.equal(A.attTryAllowed(s, t).why, 'lock'); assert.ok(A.attTryAllowed(s, t + A.ATT_TRY_LOCK_MS + 1).ok);
  t += A.ATT_TRY_LOCK_MS + 1; let last = '';
  for (let i = A.ATT_TRY_STREAK; i < A.ATT_TRY_DAY; i++) { const r = A.attTryReserve(s, t); s = r.s; last = r.locked || last; }
  assert.equal(last, 'hard'); assert.equal(A.attTryAllowed(s, t + 86400e3).why, 'hard');
  const ok = A.attTrySuccess(A.attTryReserve({ streak: 1, dayFails: 1, day: A.attSrvDay(t) }, t).s); assert.equal(ok.dayFails, 1); assert.equal(ok.streak, 0);
});

test('قرار الخادم: دخول ثم انصراف خلال 16 ساعة، ودقيقتان على الأقل، ودخول مفتوح أقدم من 12 ساعة ⇒ سؤال، والطلب لا يفرض النوع', () => {
  const t0 = Date.parse('2026-12-17T05:00:00Z');
  assert.deepEqual(A.attSrvPlan(null, t0), { ok: true, type: 'in' });
  assert.deepEqual(A.attSrvPlan(null, t0, 'close'), { ok: true, type: 'in' }, 'لا يُقبل الاختيار حيث لا سؤال');
  assert.equal(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 60e3).why, 'gap');
  assert.equal(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 60e3).waitS, 60);
  assert.equal(A.attSrvPlan({ type: 'out', atMs: t0 }, t0 + 119e3).why, 'gap', 'الدقيقتان لأي نوع');
  assert.deepEqual(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 120e3), { ok: true, type: 'out' });
  assert.deepEqual(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 8 * 3600e3, 'new'), { ok: true, type: 'out' }, 'الاختيار يُتجاهل قبل 12 ساعة');
  assert.equal(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 13 * 3600e3).why, 'ask');
  assert.deepEqual(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 13 * 3600e3, 'close'), { ok: true, type: 'out' });
  assert.deepEqual(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 13 * 3600e3, 'new'), { ok: true, type: 'in' });
  assert.deepEqual(A.attSrvPlan({ type: 'in', atMs: t0 }, t0 + 17 * 3600e3), { ok: true, type: 'in' }, 'بعد 16 ساعة ⇒ دخول جديد');
  assert.deepEqual(A.attSrvPlan({ type: 'out', atMs: t0 }, t0 + 3600e3), { ok: true, type: 'in' });
  assert.deepEqual(A.attLastOf([{ id: 'a', type: 'in', atMs: 1 }, { id: 'b', type: 'out', atMs: 5, status: 'void' }, { id: 'c', type: 'out', atMs: 3 }]), { type: 'out', atMs: 3, id: 'c' }, 'الملغى لا يُحسب');
});

test('انجراف: الأدوار والثوابت مطابقة للتطبيق والقواعد، والإصدار الإلزامي = إصدار هذه الدفعة', () => {
  assert.deepEqual([...A.ATT_VO_ROLES].sort(), [...E.OPSH_VOID_ROLES].sort());
  assert.deepEqual([...A.ATT_PIN_WRITERS].sort(), [...E.HR_PIN_WRITERS].sort());
  assert.equal(A.ATT_MAX_MS, E.ATT_MAX_MS); assert.equal(A.ATT_REVIEW_MS, E.ATT_REVIEW_MS);
  const rules = fs.readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const vo = rules.match(/h == 'attendanceEvents' \?[^\n]*'vo': \[([^\]]*)\]/)[1].split(',').map(x => x.trim().replace(/'/g, '')).sort();
  assert.deepEqual(vo, [...A.ATT_VO_ROLES].sort());
  const v = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version.split('.').map(Number);
  // الحد الأدنى ثابت عند إصدار المرحلة 2 (v56.341)، ولا يتجاوز إصدار الحزمة الحالي (لا ينكسر مع كل رفع إصدار لاحق)
  assert.equal(A.ATT_MIN_CV, 56 * 10000 + 341 * 100);
  assert.ok(A.ATT_MIN_CV <= v[0] * 10000 + v[1] * 100, 'الإصدار الإلزامي لا يسبق إصدار الحزمة');
  assert.ok(E.ROLES.kiosk && E.ROLES.kiosk.scope === 'own' && E.ROLES.kiosk.tabs.length === 0, 'دور الكشك بلا تبويبات');
});

test('بصمة ما قبل التفعيل: SHA-256 النقي = crypto، وأي تعديل في الحدث يغيّرها', () => {
  for (const s of ['', 'abc', 'عربي', 'x'.repeat(1000)]) assert.equal(A.sha256HexSync(s), crypto.createHash('sha256').update(s).digest('hex'));
  const x = { id: 'a1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-01T05:00:00.000Z', lat: 1 };
  assert.equal(A.attPreFp(x), attPreFpNode(x));
  for (const k of ['id', 'branchId', 'employeeId', 'type', 'at']) assert.notEqual(A.attPreFp({ ...x, [k]: x[k] + 'z' }), A.attPreFp(x), k);
  assert.equal(A.attPreFp({ ...x, lat: 9 }), A.attPreFp(x), 'الموقع لا يمس الرواتب');
});

test('تجميد الشهر في الخادم يطابق hrMonthFrozen (بأشد صيغه — علامة الفرع)', () => {
  const ym = '2026-11'; const cases = [
    [{}, {}, {}], [{ periodLocks: { lockedThrough: '2026-11' } }, {}, {}],
    [{}, { ledgerEntries: [{ month: ym, kind: 'salary_payout' }] }, {}], [{}, { ledgerEntries: [{ month: ym, kind: 'salary_accrual' }] }, {}],
    [{}, { ledgerEntries: [{ month: ym, kind: 'salary_accrual', status: 'void' }] }, {}], [{}, { hrScoreSnapshots: [{ ym, locked: true }] }, {}],
    [{}, {}, { hrSignDocs: [{ docType: 'payslip', month: ym, status: 'pending' }] }], [{}, {}, { hrPayMonths: [{ month: ym, src: ['perf'] }] }], [{}, {}, { hrPayMonths: [{ month: ym }] }]];
  for (const [org, core, br] of cases) {
    const ops = { ...core, ...br, ledgerEntries: [...(core.ledgerEntries || [])] };
    assert.equal(A.attSrvFrozen(org, core, br, ym), E.hrMonthFrozen(org, ops, ym, false), JSON.stringify([org, core, br]));
  }
});

// ===== نقاط الخادم على Express حقيقي =====
const SECRET = 'k'.repeat(48);
const ORG = { employees: [{ id: 'e1', branchId: 'b1', name: 'موظف أ', isActive: true }, { id: 'e2', branchId: 'b1', name: 'موظف ب', isActive: true }, { id: 'e9', branchId: 'b2', name: 'فرع آخر', isActive: true }],
  branches: [{ id: 'b1', name: 'فرع تجريبي' }, { id: 'b2', name: 'فرع ثانٍ' }] };
const MEM = {
  'adm@x.test': { m: { active: true, role: 'system_admin', scope: 'all', noEmpRec: true }, admin: true },
  'bm@x.test': { m: { active: true, role: 'branch_manager', scope: 'branch', branchId: 'b1', noEmpRec: true }, admin: false },
  'bm2@x.test': { m: { active: true, role: 'branch_manager', scope: 'branch', branchId: 'b2' }, admin: false },
  'cash@x.test': { m: { active: true, role: 'cashier', scope: 'branch', branchId: 'b1' }, admin: false },
  'kio@x.test': { m: { active: true, role: 'kiosk', scope: 'branch', branchId: 'b1' }, admin: false },
  'kio2@x.test': { m: { active: true, role: 'kiosk', scope: 'branch', branchId: 'b2' }, admin: false },
  'kio1b@x.test': { m: { active: true, role: 'kiosk', scope: 'branch', branchId: 'b1' }, admin: false },
  'kioadm@x.test': { m: { active: true, role: 'kiosk', scope: 'branch', branchId: 'b1' }, admin: false },
  'bmself@x.test': { m: { active: true, role: 'branch_manager', scope: 'branch', branchId: 'b1', employeeId: 'e1' }, admin: false },
  'gm@x.test': { m: { active: true, role: 'general_management', scope: 'all', noEmpRec: true }, admin: false },
  'ho@x.test': { m: { active: true, role: 'head_office', scope: 'all', noEmpRec: true }, admin: false },
  'view@x.test': { m: { active: true, role: 'accountant_view', scope: 'all' }, admin: false } };
const T0 = Date.parse('2026-12-17T05:00:00Z');
const M1 = Date.parse('2026-12-01T06:00:00Z');   // أول الشهر بتوقيت الرياض (09:00) — التفعيل والإطفاء (قرار المالك ج)
const OPEN = new Set(); after(() => { OPEN.forEach(c => c()); });
async function boot(over = {}) {
  const K = attKeysOf(SECRET + '|default');
  const docs = { 'platform/attmode': { on: ['b1'], br: { b1: { at: T0 - 86400e3, by: 'adm@x.test' } } }, ...(over.docs || {}) };
  if (over.mode === null) delete docs['platform/attmode'];
  const store = memoryAttStore({ org: over.org || ORG, members: over.members || MEM, release: { minCv: A.ATT_MIN_CV }, core: over.core || {}, branches: over.branches || {}, pinDocs: over.pinDocs || {}, docs });
  const salt = '11'.repeat(16);
  if (over.pins !== false) for (const e of ['e1', 'e2']) store.D.set('att_pins/' + attEmpKey('b1', e), { h: pinHash(e === 'e1' ? '483920' : '572913', salt, K), salt, kid: K.kid, at: T0 - 1, emp: e, br: 'b1' });
  let clock = over.t0 || T0;
  const app = express();
  const requireMember = (req, res, next) => { const h = String(req.headers['x-user'] || ''); if (!h) return res.status(401).json({ error: 'يلزم تسجيل الدخول' }); const [email, mfa] = h.split('|'); req.user = { email, mfa: mfa === 'mfa', tenant: 'default' }; next(); };
  mountAtt(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => store, secretFor: () => over.secret ?? (SECRET + '|default'), keySrcFor: () => over.keySrc ?? 'ATT_SRV_KEY',
    signPinMatch: over.signPinMatch || null, signPinGuard: over.signPinGuard || null, now: () => clock, log: { error() {}, log() {} } });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const post = async (path, user, body) => { const r = await fetch('http://127.0.0.1:' + srv.address().port + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(user ? { 'x-user': user } : {}) }, body: JSON.stringify(body) });
    const txt = await r.text(); return { status: r.status, j: JSON.parse(txt || '{}'), raw: txt, cc: r.headers.get('cache-control') }; };
  const close = () => { OPEN.delete(close); srv.close(); }; OPEN.add(close);
  return { store, K, post, close, tick: (ms) => { clock += ms; }, setNow: (ms) => { clock = ms; }, now: () => clock };
}
let idn = 0; const idem = () => 'idem' + String(++idn).padStart(8, '0');
const punch = (X, user, b = {}) => X.post('/api/att/punch', user, { branchId: 'b1', employeeId: 'e1', pin: '483920', idem: idem(), ...b });

test('البصمة: 401 بلا دخول، 400 لحقول غير متوقعة أو بلا رقم، 403 لفرع آخر، 409 مطفأ أو بلا مفتاح، 200 للصحيح بوقت الخادم وختمه', async () => {
  const X = await boot();
  assert.equal((await punch(X, '')).status, 401);
  assert.equal((await punch(X, 'kio@x.test', { type: 'in' })).status, 400, 'النوع لا يأتي من الطلب');
  assert.equal((await punch(X, 'kio@x.test', { at: '2026-01-01T00:00:00Z' })).status, 400, 'الوقت لا يأتي من الطلب');
  assert.equal((await punch(X, 'kio@x.test', { pin: undefined })).status, 400, 'البطاقة وحدها لا تكفي — الرقم إلزامي');
  assert.equal((await punch(X, 'kio@x.test', { pin: '4839' })).status, 400, '6 أرقام');
  assert.equal((await punch(X, 'kio2@x.test')).status, 403, 'كشك فرع آخر');
  assert.equal((await punch(X, 'view@x.test')).status, 403, 'للعرض فقط');
  assert.equal((await X.post('/api/att/punch', 'kio@x.test', { branchId: 'b2', employeeId: 'e9', pin: '483920', idem: idem() })).status, 403);
  const r = await punch(X, 'kio@x.test'); assert.equal(r.status, 200); assert.equal(r.cc, 'no-store');
  assert.equal(r.j.ev.type, 'in'); assert.equal(r.j.ev.at, new Date(T0).toISOString(), 'وقت الخادم');
  const ev = [...X.store.D.entries()].find(([k]) => k.startsWith('att_ev/'))[1];
  assert.equal(ev.via, 'pin'); assert.equal(ev.by, 'kio@x.test'); assert.equal(ev.status, 'active'); assert.equal(ev.seal, attSeal(ev, X.K), 'الختم يطابق المحتوى');
  assert.ok(!/salt|"h"|483920/.test(r.raw), 'لا رقم ولا تجزئة في الرد');
  X.close();
  const Y = await boot({ mode: null }); assert.equal((await punch(Y, 'kio@x.test')).status, 409, 'الفرع غير مفعّل ⇒ 409'); Y.close();
  const Z = await boot({ secret: 'short' }); assert.equal((await punch(Z, 'kio@x.test')).status, 409, 'بلا مفتاح ⇒ 409'); Z.close();
});

test('الخادم يحدد النوع، ودقيقتان، ومفتاح منع التكرار يعيد الحدث نفسه بلا حدث جديد، والدخول المفتوح القديم يسأل', async () => {
  const X = await boot(); const n = () => [...X.store.D.keys()].filter(k => k.startsWith('att_ev/')).length;
  const k1 = idem(); const a = await punch(X, 'kio@x.test', { idem: k1 }); assert.equal(a.j.ev.type, 'in');
  const dup = await punch(X, 'kio@x.test', { idem: k1 }); assert.equal(dup.status, 200); assert.equal(dup.j.dup, true); assert.equal(dup.j.ev.id, a.j.ev.id); assert.equal(n(), 1);
  X.tick(60e3); const g = await punch(X, 'kio@x.test'); assert.equal(g.status, 409); assert.equal(g.j.gap, true); assert.equal(n(), 1);
  assert.equal(g.j.error, 'بصمتك مسجّلة قبل قليل — لا حاجة للإعادة', 'D8: رسالة محايدة');
  X.tick(61e3); const b = await punch(X, 'kio@x.test'); assert.equal(b.j.ev.type, 'out');
  X.tick(3 * 60e3); assert.equal((await punch(X, 'kio@x.test')).j.ev.type, 'in');
  X.tick(13 * 3600e3); const q = await punch(X, 'kio@x.test'); assert.equal(q.status, 200); assert.equal(q.j.ask, true); assert.equal(n(), 3, 'السؤال لا يسجّل');
  const c = await punch(X, 'kio@x.test', { choice: 'new' }); assert.equal(c.j.ev.type, 'in', 'وردية جديدة');
  // جهازان في اللحظة نفسها لموظف واحد ⇒ حدث واحد (المعاملة على att_last)
  X.tick(20 * 3600e3); const [p1, p2] = await Promise.all([punch(X, 'kio@x.test', { employeeId: 'e2', pin: '572913' }), punch(X, 'kio1b@x.test', { employeeId: 'e2', pin: '572913' })]);
  assert.deepEqual([p1.status, p2.status].sort(), [200, 409]);
  X.close();
});

test('التخمين: رد موحّد، قفل بعد 3 مع تنبيه للمدير والمركز، وحد الحساب يحجب قبل scrypt ولو بالرقم الصحيح', async () => {
  const X = await boot();
  const bad = await punch(X, 'kio@x.test', { pin: '000001' }); assert.equal(bad.status, 403); assert.equal(bad.j.error, ATT_DENY);
  const ghost = await punch(X, 'kio@x.test', { employeeId: 'zz', pin: '000001' }); assert.equal(ghost.j.error, ATT_DENY, 'موظف غير موجود ⇒ الرد نفسه');
  await punch(X, 'kio@x.test', { pin: '000002' }); await punch(X, 'kio@x.test', { pin: '000003' });
  const lk = await punch(X, 'kio@x.test'); assert.equal(lk.status, 423, 'مقفل ولو بالرقم الصحيح');
  assert.ok(X.store.L.some(x => x.c === 'att_log' && x.alert && x.kind === 'lock'), 'تنبيه القفل في att_log');
  assert.ok(X.store.L.some(x => x.c === 'audit_log' && /قفل مؤقت/.test(x.title)), 'وسجل التدقيق');
  const al = await X.post('/api/att/alerts', 'bm@x.test', { branchId: 'b1' }); assert.equal(al.status, 200); assert.ok(al.j.rows.some(r => r.kind === 'lock'));
  assert.equal((await X.post('/api/att/alerts', 'ho@x.test', { branchId: 'b1' })).status, 200, 'المركز');
  assert.equal((await X.post('/api/att/alerts', 'cash@x.test', { branchId: 'b1' })).status, 403);
  assert.equal((await X.post('/api/att/alerts', 'bm2@x.test', { branchId: 'b1' })).status, 403, 'مدير فرع آخر');
  // فك القفل (قرار المالك 2026-12-17): الافتراضي مدير الفرع والإدارة — الكاشير والكشك لا؛ والفك مدقَّق وينبّه المركز
  assert.equal((await X.post('/api/att/unlock', 'cash@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 403);
  assert.equal((await X.post('/api/att/unlock', 'kio@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 403);
  assert.equal((await X.post('/api/att/unlock', 'bm@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 200);
  assert.ok(X.store.L.some(x => x.c === 'att_log' && x.kind === 'unlock' && x.alert === true), 'تنبيه الفك للمركز');
  assert.ok(X.store.L.some(x => x.c === 'audit_log' && /فك قفل/.test(x.title)), 'الفك في سجل التدقيق');
  assert.ok((await X.post('/api/att/alerts', 'ho@x.test', { branchId: 'b1' })).j.rows.some(r => r.kind === 'unlock'), 'المركز يرى الفك');
  assert.equal((await punch(X, 'kio@x.test')).status, 200);
  // حد الحساب: 8 خاطئة في الساعة (على موظفين مختلفين) ⇒ حجب ساعة قبل أي scrypt
  X.tick(5 * 60e3); const ids = ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8'];
  for (const e of ids) assert.equal((await punch(X, 'kio1b@x.test', { employeeId: e, pin: '999991' })).status, 403);
  const cap = await punch(X, 'kio1b@x.test', { employeeId: 'e2', pin: '572913' }); assert.equal(cap.status, 429, 'الحساب محجوب ولو بالرقم الصحيح');
  assert.ok(X.store.L.some(x => x.c === 'att_log' && x.kind === 'cap'));
  X.close();
  const Y = await boot({ org: { ...ORG, attSrv: { unlockRoles: ['head_office'] } } });
  assert.equal((await Y.post('/api/att/unlock', 'bm@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 403, 'الضبط يحصر فك القفل');
  assert.equal((await Y.post('/api/att/unlock', 'ho@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 200);
  Y.close();
});

test('البطاقة مع الرقم: سر بـ crypto يُعرض مرة، والبطاقة بلا رقمها الصحيح مرفوضة، وبطاقة قديمة تتوقف', async () => {
  const X = await boot();
  assert.equal((await X.post('/api/att/badge', 'cash@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 403);
  const b = await X.post('/api/att/badge', 'bm@x.test', { branchId: 'b1', employeeId: 'e1' }); assert.equal(b.status, 200);
  const m = b.j.payload.match(/^ATT2:e1:([A-Za-z0-9_-]{32})$/); assert.ok(m, 'سر 24 بايت base64url');
  assert.ok(!JSON.stringify([...X.store.D.values()]).includes(m[1]), 'السر لا يُخزَّن');
  assert.equal((await punch(X, 'kio@x.test', { badge: m[1], pin: '000009' })).status, 403, 'بطاقة بلا رقمها');
  const ok = await punch(X, 'kio@x.test', { badge: m[1] }); assert.equal(ok.status, 200);
  assert.equal([...X.store.D.values()].find(v => v && v.id === ok.j.ev.id).via, 'badge');
  const b2 = await X.post('/api/att/badge', 'bm@x.test', { branchId: 'b1', employeeId: 'e1' }); assert.notEqual(b2.j.payload, b.j.payload);
  X.tick(5 * 60e3); assert.equal((await punch(X, 'kio@x.test', { badge: m[1] })).status, 403, 'البطاقة السابقة ملغاة');
  X.close();
});

test('ضبط الأرقام عبر الخادم: لمدير الفرع والمركز، لا للكاشير ولا الكشك، ولا يُعاد الرقم أو تجزئته في أي رد', async () => {
  const X = await boot({ pins: false });
  assert.equal((await X.post('/api/att/pin', 'cash@x.test', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).status, 403);
  assert.equal((await X.post('/api/att/pin', 'kio@x.test', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).status, 403);
  assert.equal((await X.post('/api/att/pin', 'bm2@x.test', { branchId: 'b1', employeeId: 'e1', pin: '483920' })).status, 403, 'مدير فرع آخر');
  assert.equal((await X.post('/api/att/pin', 'bm@x.test', { branchId: 'b1', employeeId: 'e1', pin: '123456' })).status, 422, 'بديهي');
  assert.equal((await X.post('/api/att/pin', 'bm@x.test', { branchId: 'b1', employeeId: 'e9', pin: '483920' })).status, 404, 'موظف فرع آخر');
  const s = await X.post('/api/att/pin', 'bm@x.test', { branchId: 'b1', employeeId: 'e1', pin: '483920' }); assert.equal(s.status, 200); assert.ok(!s.raw.includes('483920'));
  const d = X.store.D.get('att_pins/' + attEmpKey('b1', 'e1')); assert.ok(d.salt && d.h && !JSON.stringify(d).includes('483920'), 'ملح + بصمة فقط');
  const st = await X.post('/api/att/pins', 'bm@x.test', { branchId: 'b1' }); assert.equal(st.status, 200);
  assert.deepEqual(st.j.rows.map(r => [r.employeeId, r.pin]), [['e1', true], ['e2', false]]); assert.ok(!/salt|"h"/.test(st.raw));
  assert.equal((await punch(X, 'kio@x.test')).status, 200);
  X.close();
});

test('التصحيح (ش5): إدخال يدوي وإلغاء لمدير الفرع والإدارة بسبب إلزامي، يحترم تجميد الشهر، ويظهر «يدوي»', async () => {
  const X = await boot();
  const at = new Date(T0 - 3600e3).toISOString(), body = (o = {}) => ({ branchId: 'b1', employeeId: 'e1', type: 'in', at, reason: 'نسي البصمة', idem: idem(), ...o });
  assert.equal((await X.post('/api/att/fix', 'cash@x.test', body())).status, 403, 'الكاشير لا يصحح');
  assert.equal((await X.post('/api/att/fix', 'kio@x.test', body())).status, 403);
  assert.equal((await X.post('/api/att/fix', 'bm2@x.test', body())).status, 403, 'مدير فرع آخر');
  assert.equal((await X.post('/api/att/fix', 'bm@x.test', body({ reason: '' }))).status, 400, 'السبب إلزامي');
  assert.equal((await X.post('/api/att/fix', 'bm@x.test', body({ at: new Date(T0 + 3600e3).toISOString() }))).status, 400, 'لا مستقبل');
  assert.equal((await X.post('/api/att/fix', 'bm@x.test', body({ at: new Date(T0 - 3 * 86400e3).toISOString() }))).status, 409, 'قبل التفعيل للقراءة فقط');
  const f = await X.post('/api/att/fix', 'bm@x.test', body()); assert.equal(f.status, 200);
  const ev = X.store.D.get('att_ev/' + f.j.ev.id); assert.equal(ev.via, 'manual'); assert.equal(ev.reason, 'نسي البصمة'); assert.equal(ev.by, 'bm@x.test');
  assert.equal(X.store.D.get('att_last/' + attEmpKey('b1', 'e1')).id, f.j.ev.id, 'آخر حدث يُعاد حسابه');
  assert.equal((await X.post('/api/att/void', 'cash@x.test', { id: f.j.ev.id, reason: 'خطأ إدخال' })).status, 403);
  assert.equal((await X.post('/api/att/void', 'bm@x.test', { id: f.j.ev.id, reason: '' })).status, 400);
  assert.equal((await X.post('/api/att/void', 'ho@x.test', { id: f.j.ev.id, reason: 'خطأ إدخال' })).status, 200, 'الإدارة');
  const v = X.store.D.get('att_ev/' + f.j.ev.id); assert.equal(v.status, 'void'); assert.equal(v.voidReason, 'خطأ إدخال'); assert.ok(v.id, 'لا حذف');
  assert.equal((await X.post('/api/att/void', 'bm@x.test', { id: f.j.ev.id, reason: 'مرة ثانية' })).status, 409);
  assert.deepEqual(X.store.D.get('att_last/' + attEmpKey('b1', 'e1')), { type: '', atMs: 0, id: '' });
  assert.ok(X.store.L.filter(x => x.c === 'audit_log').length >= 2, 'التصحيح والإلغاء في سجل التدقيق');
  X.close();
  const ym = A.attSrvDay(T0).slice(0, 7);
  const Y = await boot({ core: { ledgerEntries: [{ month: ym, kind: 'salary_payout' }] } });
  const fz = await Y.post('/api/att/fix', 'bm@x.test', body()); assert.equal(fz.status, 423, 'شهر صُرفت رواتبه'); assert.match(fz.j.error, /صُرفت/);
  Y.close();
});

test('التفعيل (مسؤول النظام بالخطوتين): الإصدار الإلزامي وأرقام كل الموظفين وحذف التجزئات القديمة، ثم لقطة التاريخ؛ والإطفاء بتأكيد', async () => {
  const hist = [{ id: 'h1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-01T05:00:00.000Z' }];
  const X = await boot({ t0: M1, mode: null, pins: false, branches: { b1: { attendanceEvents: hist, hrPins: [{ employeeId: 'e1', branchId: 'b1', pinHash: 'p2$x$y' }] } } });
  assert.equal((await X.post('/api/att/mode', 'adm@x.test', { branchId: 'b1', on: true })).status, 403, 'بلا خطوتين');
  assert.equal((await X.post('/api/att/mode', 'bm@x.test|mfa', { branchId: 'b1', on: true })).status, 403);
  const m1 = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(m1.status, 409); assert.deepEqual(m1.j.missing, ['e1', 'e2']);
  for (const [e, p] of [['e1', '483920'], ['e2', '572913']]) await X.post('/api/att/pin', 'bm@x.test', { branchId: 'b1', employeeId: e, pin: p });
  const m2 = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(m2.status, 409); assert.equal(m2.j.legacy, 1, 'تجزئة قديمة مقروءة');
  X.close();
  const Y = await boot({ t0: M1, mode: null, branches: { b1: { attendanceEvents: hist, hrPins: [{ employeeId: 'e1', branchId: 'b1', pinHash: '' }] } } });
  const ok = await Y.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(ok.status, 200); assert.equal(ok.j.preN, 1);
  const md = Y.store.D.get('platform/attmode'); assert.deepEqual(md.on, ['b1']); assert.equal(md.br.b1.at, M1); assert.equal(md.br.b1.first, M1);
  assert.equal(Y.store.D.get('att_pre/b1').fp, A.attPreFp(hist[0]));
  assert.equal((await Y.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: false })).status, 409, 'الإطفاء يحتاج تأكيدًا');
  assert.equal((await Y.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: false, ack: true })).status, 200);
  assert.deepEqual(Y.store.D.get('platform/attmode').on, []);
  Y.close();
});

test('الإصدار الإلزامي الأقدم يمنع التفعيل', async () => {
  const X = await boot({ t0: M1, mode: null });
  X.store.release = async () => ({ minCv: A.ATT_MIN_CV - 1 });
  const r = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(r.status, 409); assert.equal(r.j.needCv, A.ATT_MIN_CV);
  X.close();
});

test('الكشك: لا يملك إلا قائمة الموظفين والبصمة (لا أرقام ولا تصحيح ولا تنبيهات ولا تفعيل)، والقائمة بلا أي تجزئة', async () => {
  const X = await boot();
  const r = await X.post('/api/att/roster', 'kio@x.test', { branchId: 'b1' }); assert.equal(r.status, 200);
  assert.deepEqual(r.j.emps.map(e => e.id), ['e1', 'e2']); assert.ok(!/salt|pinHash|"h"/.test(r.raw));
  assert.equal((await X.post('/api/att/roster', 'kio@x.test', { branchId: 'b2' })).status, 403);
  for (const [p, b] of [['/api/att/pins', { branchId: 'b1' }], ['/api/att/alerts', { branchId: 'b1' }], ['/api/att/mode', { branchId: 'b1', on: false }], ['/api/att/void', { id: 'av_' + '0'.repeat(20), reason: 'xxx' }]])
    assert.equal((await X.post(p, 'kio@x.test', b)).status, 403, p);
  X.close();
});

// ===== ش6: حدث مدسوس في ملف فرع مفعّل لا يغيّر أي مخرج =====
test('ش6: الإضافي والغياب والتأخر والدرجة وساعات العمالة وتخطيط العمالة لا تتغير بحدث مدسوس في ملف فرع مفعّل (بعد التفعيل، بتاريخ رجعي، أو بتعديل حدث قديم)', () => {
  const enableAt = Date.parse('2026-11-10T00:00:00Z');
  const tpl = { id: 't1', name: 'صباحي', startTime: '08:00', endTime: '16:00' };
  const org = { employees: [{ id: 'e1', name: 'موظف أ', branchId: 'b1', isActive: true, basicSalary: 4000 }, { id: 'e2', name: 'موظف ب', branchId: 'b2', isActive: true, basicSalary: 4000 }],
    branches: [{ id: 'b1', name: 'ف1' }, { id: 'b2', name: 'ف2' }], hrPolicies: { workHoursPerDay: 8, weeklyOffDays: [] } };
  const ev = (id, b, e, type, at) => ({ id, branchId: b, branchName: b, employeeId: e, employeeName: e, type, at, via: 'pin' });
  const hist = [ev('h1', 'b1', 'e1', 'in', '2026-11-02T05:00:00.000Z'), ev('h2', 'b1', 'e1', 'out', '2026-11-02T15:00:00.000Z')];
  const srvEvs = [{ id: 'av_1', branchId: 'b1', employeeId: 'e1', employeeName: 'موظف أ', type: 'in', at: '2026-11-11T05:10:00.000Z', atMs: Date.parse('2026-11-11T05:10:00.000Z'), via: 'pin', by: 'k@x.test', status: 'active' },
    { id: 'av_2', branchId: 'b1', employeeId: 'e1', employeeName: 'موظف أ', type: 'out', at: '2026-11-11T16:00:00.000Z', atMs: Date.parse('2026-11-11T16:00:00.000Z'), via: 'manual', reason: 'نسي', by: 'bm@x.test', status: 'active' },
    { id: 'av_3', branchId: 'b1', employeeId: 'e1', employeeName: 'موظف أ', type: 'in', at: '2026-11-12T05:00:00.000Z', atMs: Date.parse('2026-11-12T05:00:00.000Z'), via: 'pin', by: 'k@x.test', status: 'void' }];
  const ctl = [ev('c1', 'b2', 'e2', 'in', '2026-11-11T05:00:00.000Z'), ev('c2', 'b2', 'e2', 'out', '2026-11-11T14:00:00.000Z')];
  const shifts = ['2026-11-02', '2026-11-09', '2026-11-16'].flatMap(w => ['e1', 'e2'].map(e => ({ id: 'sa' + w + e, empId: e, weekStart: w, shiftIds: ['t1', 't1', 't1', 't1', 't1', '', ''], branchId: e === 'e1' ? 'b1' : 'b2' })));
  const snap = A.attPreSnap(hist, 'b1', enableAt);
  E.attSrvSetForTest({ on: ['b1'], br: { b1: { at: enableAt } } }, { b1: srvEvs }, { b1: snap.fp });
  const outputs = (brFile1, brFile2) => {
    const brMap = { b1: E.attJoin('b1', { attendanceEvents: brFile1, shiftAssignments: shifts.filter(s => s.branchId === 'b1') }), b2: E.attJoin('b2', { attendanceEvents: brFile2, shiftAssignments: shifts.filter(s => s.branchId === 'b2') }) };
    const ops = { ...E.composeOps({ shiftTemplates: [tpl] }, brMap), shiftTemplates: [tpl] };
    return JSON.stringify(org.employees.map(e => ({
      ot: E.otFromAttendance(org, ops, e, '2026-11'), det: E.hrAttendanceDetail(org, ops, e, '2026-11-01', '2026-11-30'), st: E.hrEmpStats(org, ops, e, '2026-11-01', '2026-11-30'),
      score: E.hrScoreFor(org, ops, e, '2026-11'), days: [...E.attEmpDays(ops.attendanceEvents, e.id).keys()].sort() })).concat([E.staffingPlan(org, ops, { branchId: 'b1' })]));
  };
  const base = outputs(hist, ctl);
  const b1 = JSON.parse(base)[0];
  assert.deepEqual(b1.days, ['2026-11-02', '2026-11-11'], 'التاريخ «قبل التحقق» + أحداث الخادم غير الملغاة');
  assert.equal(b1.ot.manual, 1, '«يدوي» في الإضافي');
  const inj = [
    ['بعد التفعيل', [...hist, ev('x1', 'b1', 'e1', 'in', '2026-11-13T05:00:00.000Z'), ev('x2', 'b1', 'e1', 'out', '2026-11-13T20:00:00.000Z')]],
    ['بتاريخ رجعي', [...hist, ev('x3', 'b1', 'e1', 'in', '2026-11-05T05:00:00.000Z'), ev('x4', 'b1', 'e1', 'out', '2026-11-05T20:00:00.000Z')]],
    ['نسخة من حدث قديم بمعرّف جديد', [...hist, { ...hist[1], id: 'h2b', at: '2026-11-03T15:00:00.000Z' }, { ...hist[0], id: 'h1b', at: '2026-11-03T05:00:00.000Z' }]]];
  for (const [why, L] of inj) assert.equal(outputs(L, ctl), base, why);
  // تعديل حدث تاريخي أو حذفه في الملف: يخرج من الأرقام (لا يُقبل المعدَّل) ويُكشف للمراجعة — اللقطة بصمات لا نسخ (حد حجم المستند)
  const pre = { at: enableAt, fp: A.attFpSet(snap.fp) };
  assert.equal(A.attPreGone(hist, pre), 0);
  assert.equal(A.attPreGone([hist[0], { ...hist[1], at: '2026-11-02T21:00:00.000Z' }], pre), 1, 'المعدَّل مكشوف');
  assert.equal(A.attPreGone([hist[0]], pre), 1, 'المحذوف مكشوف');
  assert.equal(outputs([hist[0], { ...hist[1], at: '2026-11-02T21:00:00.000Z' }], ctl), outputs([hist[0]], ctl), 'الوقت المعدَّل لا يدخل الأرقام (كالمحذوف)');
  // الضبط: الفرع غير المفعّل يتأثر (الاختبار حساس)، وغياب اللقطة ⇒ فشل مغلق (لا تاريخ) لا قبول ما لا يُتحقق منه
  assert.notEqual(outputs(hist, [...ctl, ev('y1', 'b2', 'e2', 'in', '2026-11-12T05:00:00.000Z')]), base, 'غير المفعّل كما اليوم');
  E.attSrvSetForTest({ on: ['b1'], br: { b1: { at: enableAt } } }, { b1: srvEvs }, { b1: null });
  assert.deepEqual(JSON.parse(outputs(hist, ctl))[0].days, ['2026-11-11']);
  E.attSrvSetForTest(null, {}, {});
  const plain = JSON.parse(outputs(hist, ctl))[0]; assert.deepEqual(plain.days, ['2026-11-02'], 'بلا وضع: ملف الفرع كما هو حرفيًا');
});

test('الكتابة: أي حفظ يغيّر حضور فرع مفعّل يُرفض، والنسخ إلى ops_rec يستبعد الفرع المفعّل، ومؤشرات المرحلة 1 تتجاهل أحداث الخادم', () => {
  const on = new Map([['b1', { at: 1 }]]);
  const L = { attendanceEvents: [{ id: 'a', branchId: 'b1', employeeId: 'e1', type: 'in', at: 'x' }, { id: 'b', branchId: 'b2', employeeId: 'e2', type: 'in', at: 'y' }] };
  assert.deepEqual(A.attSrvBlock(L, { attendanceEvents: [...L.attendanceEvents, { id: 'c', branchId: 'b1', employeeId: 'e1', type: 'out', at: 'z' }] }, on), ['b1']);
  assert.deepEqual(A.attSrvBlock(L, { attendanceEvents: L.attendanceEvents.slice(1) }, on), ['b1'], 'الحذف أيضًا');
  assert.deepEqual(A.attSrvBlock(L, { attendanceEvents: [...L.attendanceEvents, { id: 'd', branchId: 'b2', employeeId: 'e2', type: 'out', at: 'w' }] }, on), [], 'غير المفعّل كما اليوم');
  assert.deepEqual(A.attSrvBlock(L, { ...L }, new Map()), []);
  E.attSrvSetForTest({ on: ['b1'], br: { b1: { at: 1 } } }, {}, {});
  assert.deepEqual(E.attSrvPlain(L).attendanceEvents.map(x => x.id), ['b']);
  const r = E.attWatchScan([{ id: 'av_1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-11T05:10:00.000Z', srv: true }], [], { month: '2026-11' });
  assert.equal(r.rows.length, 0); assert.equal(r.total, 0);
  E.attSrvSetForTest(null, {}, {});
});

test('كل قارئ للحضور يقرأ ops.attendanceEvents المضمومة (لا ملف الفرع الخام) — مفصل واحد يغطي الواجهات', () => {
  for (const f of ['mods/hr/Workforce.jsx', 'mods/hr/ShiftEngine.jsx', 'mods/hr/PointsLedger.jsx', 'mods/hr/HrMaster.jsx', 'mods/admin/SystemMaintenance.jsx', 'mods/hr/OvertimeSheet.jsx', 'mods/hr/HrDashboard.jsx']) {
    const s = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    const raw = s.split('\n').filter(l => /brRead\(|rms8_br_|brKey\(/.test(l));
    assert.ok(raw.every(l => !/attendance/i.test(l)), f + ' لا يقرأ حضور ملف الفرع مباشرة (قراءاته الخام للتشخيص فقط)');
    assert.ok(!/\.attendanceEvents/.test(s) || /(ops|o|O)\.attendanceEvents/.test(s), f);
  }
});

/* ===================== الجولة 2 (مراجعات الأمن والمحاسبة والتصميم) ===================== */
import { kioskPathOk, KIOSK_PATHS, memberGate } from '../server-auth.js';
import { mountHrSign, memoryHrStore, keysOf as hrKeysOf } from '../server-hrsign.js';
import { mountPosCredit } from '../server-poscredit.js';
import { attPinMatchStore } from '../server-att.js';

test('ش2: حساب الكشك يُرفض في كل مسار /api إلا البصمة وقائمة الموظفين — بالبوابة نفسها التي يستعملها server.js', async () => {
  assert.deepEqual([...KIOSK_PATHS], ['/api/att/roster', '/api/att/punch']);
  for (const u of ['/api/att/punch', '/api/att/roster', '/API/ATT/PUNCH', '/api/att/punch/', '/api/att/roster?x=1']) assert.equal(kioskPathOk(u), true, u);
  for (const u of ['/api/att/ready', '/api/att/pins', '/api/att/fix', '/api/pos/credit-auth', '/api/hr/sign/open', '/api/refs', '/api/ai/feedback', '/api/att/punchx', '/api/att', '']) assert.equal(kioskPathOk(u), false, u);
  const who = { 'kio@x.test': { email: 'kio@x.test', role: 'kiosk', tenant: 'default', mfa: false }, 'cash@x.test': { email: 'cash@x.test', role: 'cashier', tenant: 'default', mfa: false } };
  const requireMember = memberGate({ verify: async (tok) => who[tok] || null, fbReady: true, isProd: true, log: { error() {} } });
  const app = express(); const hit = [];
  mountPosCredit(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), T: { byId: () => null, def: {} } });
  mountHrSign(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => null, secretFor: () => '' });
  const store = memoryAttStore({ org: ORG, members: MEM, release: { minCv: A.ATT_MIN_CV }, docs: { 'platform/attmode': { on: ['b1'], br: { b1: { at: T0 - 86400e3 } } } } });
  mountAtt(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => store, secretFor: () => SECRET + '|default', now: () => T0, log: { error() {} } });
  for (const p of ['/api/refs', '/api/refs/search', '/api/ai/feedback']) app.all(p, requireMember, (req, res) => { hit.push(p); res.json({ ok: true }); });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); }); OPEN.add(() => srv.close());
  const call = async (method, path, tok, body = {}) => { const r = await fetch('http://127.0.0.1:' + srv.address().port + path, { method, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, ...(method === 'GET' ? {} : { body: JSON.stringify(body) }) }); return { status: r.status, j: await r.json().catch(() => ({})) }; };
  for (const [m, p] of [['POST', '/api/pos/credit-auth'], ['POST', '/api/hr/sign/open'], ['POST', '/api/hr/sign/enroll'], ['GET', '/api/refs'], ['POST', '/api/refs/search'], ['POST', '/api/ai/feedback'], ['POST', '/api/att/pins'], ['POST', '/api/att/ready'], ['POST', '/api/att/fix'], ['POST', '/api/att/alerts']]) {
    const r = await call(m, p, 'kio@x.test'); assert.equal(r.status, 403, p); assert.equal(r.j.code, 'kiosk-only', p);
  }
  assert.equal(hit.length, 0, 'لم يصل الكشك إلى أي معالج');
  assert.equal((await call('GET', '/api/refs', 'cash@x.test')).status, 200, 'الضبط: غير الكشك يمر من البوابة');
  assert.equal((await call('POST', '/api/att/roster', 'kio@x.test', { branchId: 'b1' })).status, 200, 'مسار الكشك يمر');
  assert.equal((await call('POST', '/api/att/punch', '')).status, 401);
});

test('ش3: البصمة وقائمة الموظفين لحساب الكشك المخصص لفرعه وحده — لا كاشير ولا مدير فرع ولا مركز، والمسؤول للاختبار بمفتاح صريح وبالخطوتين', async () => {
  const X = await boot();
  for (const u of ['cash@x.test', 'bm@x.test', 'ho@x.test', 'adm@x.test', 'adm@x.test|mfa', 'kio2@x.test']) {
    assert.equal((await punch(X, u)).status, 403, 'punch ' + u); assert.equal((await X.post('/api/att/roster', u, { branchId: 'b1' })).status, 403, 'roster ' + u);
  }
  assert.equal((await punch(X, 'kio@x.test')).status, 200);
  X.close();
  const Y = await boot({ org: { ...ORG, attSrv: { adminKioskTest: true } } });
  assert.equal((await Y.post('/api/att/roster', 'adm@x.test', { branchId: 'b1' })).status, 403, 'بلا خطوتين');
  assert.equal((await Y.post('/api/att/roster', 'adm@x.test|mfa', { branchId: 'b1' })).status, 200, 'المسؤول بالخطوتين مع مفتاح الاختبار');
  assert.equal((await Y.post('/api/att/roster', 'bm@x.test', { branchId: 'b1' })).status, 403, 'المفتاح للمسؤول وحده');
  Y.close();
});

test('ش4 (معدّل في الجولة 4 — M1): التفرّد يُفحص في تسجيل رقم التوقيع وحده (بعد استهلاك الرمز) — ضبط رقم الحضور لا يقارن برقم التوقيع', async () => {
  const HS = 's'.repeat(48), HK = hrKeysOf(HS);
  const X = await boot({ pins: false });
  // رقم توقيع مخزّن للموظف e1 في hr_sign_pins (مخزن التوقيع)
  const hs = memoryHrStore({ org: { hrPii: { on: true, mode: 'split', slipSrv: true }, employees: ORG.employees }, perm: { roles: { finance_department: ['sal'] } },
    members: { 'hr@x.sa': { m: { active: true, scope: 'all', role: 'finance_department' }, admin: false }, 'cash@x.sa': { m: { active: true, role: 'cashier', branchId: 'b1' }, admin: false } } });
  const { pinHash: ph } = await import('../server-hrsign.js'); const crypto2 = (await import('node:crypto')).default;
  const k1 = crypto2.createHash('sha256').update('b1|e1').digest('hex').slice(0, 40); hs.D.set('hr_sign_pins/' + k1, { h: ph('739184', '22'.repeat(16), HK), salt: '22'.repeat(16), kid: HK.kid });
  X.close();
  const Y = await boot({ pins: false });
  assert.equal((await Y.post('/api/att/pin', 'bm@x.test', { branchId: 'b1', employeeId: 'e1', pin: '628493' })).status, 200);
  assert.equal(await attPinMatchStore(Y.store, Y.K, 'b1', 'e1', '628493'), true);
  // الاتجاه الآخر: تسجيل رقم التوقيع يرفض رقم الحضور الخادمي (الفرع المفعّل بلا الحقل القديم)
  const app = express(); let clock = T0;
  const rm = (req, res, next) => { const [email, mfa] = String(req.headers['x-user'] || '').split('|'); req.user = { email, mfa: mfa === 'mfa', tenant: 'default' }; next(); };
  mountHrSign(app, { express, requireMember: rm, rateLimit: () => (q, r, n) => n(), storeFor: () => hs, secretFor: () => HS, now: () => clock, log: { error() {} },
    attPinCheck: (req, b, e, pin) => attPinMatchStore(Y.store, Y.K, b, e, pin) });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); }); OPEN.add(() => srv.close());
  const post = async (p, u, body) => { const x = await fetch('http://127.0.0.1:' + srv.address().port + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user': u }, body: JSON.stringify(body) }); return { status: x.status, j: await x.json() }; };
  const c = await post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' }); assert.equal(c.status, 200);
  const en = await post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '628493' }); assert.equal(en.status, 422); assert.match(en.j.error, /رقم الحضور/);
  // J1أ: التطابق يستهلك الرمز (كل تجربة تكلّف رمزًا جديدًا)
  assert.equal(en.j.newCode, true); assert.equal((await post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '591736' })).status, 403, 'الرمز استُهلك');
  const c2 = await post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' });
  assert.equal((await post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c2.j.code, pin: '591736' })).status, 200);
  Y.close();
});

test('ش8: التفعيل يشترط ATT_SRV_KEY نفسه، /ready يعرض مصدر المفتاح، ومعرّف المفتاح بـ HMAC لا sha256 خام', async () => {
  const sec = 'z'.repeat(40), K = attKeysOf(sec);
  assert.equal(K.kid, crypto.createHmac('sha256', 'att-srv:1|' + sec).update('kid').digest('hex').slice(0, 8));
  assert.notEqual(K.kid, crypto.createHash('sha256').update('att-srv:1|' + sec).digest('hex').slice(0, 8));
  const X = await boot({ t0: M1, mode: null, keySrc: 'HR_SIGN_KEY' });
  const r = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(r.status, 409); assert.equal(r.j.keySrc, 'HR_SIGN_KEY');
  const rd = await X.post('/api/att/ready', 'adm@x.test|mfa', {}); assert.equal(rd.j.keySrc, 'HR_SIGN_KEY'); assert.match(rd.j.kid, /^[0-9a-f]{8}$/);
  X.close();
});

test('قرار المالك 2026-12-17 (ج): التفعيل والإطفاء في أول الشهر فقط (قابل للتغيير)، والإطفاء ممنوع والشهر المفتوح فيه أحداث خادم', async () => {
  const X = await boot({ mode: null });   // 17 ديسمبر
  const r = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(r.status, 409); assert.equal(r.j.monthStart, true);
  X.close();
  const Y = await boot({ org: { ...ORG, attSrv: { monthStartOnly: false } } });   // مفعّل منذ 16 ديسمبر، والضبط يسمح منتصف الشهر
  assert.equal((await punch(Y, 'kio@x.test')).status, 200);
  const d = await Y.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: false, ack: true }); assert.equal(d.status, 409); assert.equal(d.j.openMonth, 1, 'للشهر المفتوح أحداث خادم');
  Y.close();
});

test('قرار المالك 2026-12-17 (أ): لا يصحّح أحد حضوره بنفسه ولا يلغيه (العضوية مربوطة بالموظف أو بريده) — يصحّحه المركز؛ والضبط يعطّله', async () => {
  const at = new Date(T0 - 3600e3).toISOString(), body = (o = {}) => ({ branchId: 'b1', employeeId: 'e1', type: 'in', at, reason: 'نسي البصمة', idem: idem(), ...o });
  const X = await boot({ org: { ...ORG, employees: ORG.employees.map(e => e.id === 'e2' ? { ...e, email: 'BM@x.test' } : e) } });
  const s1 = await X.post('/api/att/fix', 'bmself@x.test', body()); assert.equal(s1.status, 403); assert.match(s1.j.error, /بنفسه/);
  assert.equal((await X.post('/api/att/fix', 'bm@x.test', body({ employeeId: 'e2' }))).status, 403, 'بريد الموظف = بريد الفاعل');
  assert.equal((await X.post('/api/att/fix', 'bmself@x.test', body({ employeeId: 'e2' }))).status, 200, 'موظف آخر');
  const f = await X.post('/api/att/fix', 'ho@x.test', body()); assert.equal(f.status, 200, 'المركز يصحّح حضور مدير الفرع');
  assert.equal((await X.post('/api/att/void', 'bmself@x.test', { id: f.j.ev.id, reason: 'خطأ إدخال' })).status, 403, 'ولا يلغيه بنفسه');
  X.close();
  const Y = await boot({ org: { ...ORG, attSrv: { selfFixBlocked: false } } });
  assert.equal((await Y.post('/api/att/fix', 'bmself@x.test', body())).status, 200, 'الضبط يعطّل المنع');
  Y.close();
});

test('م1: وردية تعبر لحظة التفعيل (دخول قبله وانصراف بعده) تُغلق وردية واحدة بساعاتها — بذرة att_seed/att_last', async () => {
  const hist = [{ id: 'h1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-01T03:00:00+03:00' }];   // 03:00 بالرياض، والتفعيل 09:00
  const X = await boot({ t0: M1, mode: null, branches: { b1: { attendanceEvents: hist } } });
  assert.equal((await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true })).status, 200);
  const k = attEmpKey('b1', 'e1'); assert.equal(X.store.D.get('att_seed/' + k).id, 'pre:h1'); assert.equal(X.store.D.get('att_last/' + k).type, 'in');
  assert.deepEqual(X.store.D.get('att_last/' + attEmpKey('b1', 'e2')), { type: '', atMs: 0, id: '' }, 'بلا تاريخ ⇒ فارغ');
  X.tick(4 * 3600e3); const o = await punch(X, 'kio@x.test'); assert.equal(o.status, 200); assert.equal(o.j.ev.type, 'out', 'الخادم يغلق الوردية المفتوحة قبل التفعيل');
  // القراءة (المحرك): التاريخ المقبول + حدث الخادم ⇒ وردية واحدة مغلقة 10 ساعات (03:00 ← 13:00) ⇒ ساعتان إضافيتان (يوم 8 ساعات)
  const srvEvs = [...X.store.D.entries()].filter(([kk]) => kk.startsWith('att_ev/')).map(([, v]) => v);
  E.attSrvSetForTest(X.store.D.get('platform/attmode'), { b1: srvEvs }, { b1: X.store.D.get('att_pre/b1').fp });
  const org = { employees: [{ id: 'e1', name: 'موظف أ', branchId: 'b1', isActive: true, basicSalary: 4000 }], branches: [{ id: 'b1' }], hrPolicies: { workHoursPerDay: 8, weeklyOffDays: [] } };
  const ops = E.composeOps({}, { b1: E.attJoin('b1', { attendanceEvents: hist }) });
  const ot = E.otFromAttendance(org, ops, org.employees[0], '2026-12'); assert.equal(ot.days, 1); assert.equal(ot.open, 0); assert.equal(ot.hours, 2);
  E.attSrvSetForTest(null, {}, {});
  X.close();
});

test('م2: التصحيح والإلغاء يرفضان إن كان شهر الوردية أو الشهر المحلي مجمّدًا (30 نوفمبر 22:00 ← 1 ديسمبر 03:00 واستحقاق نوفمبر مرحّل)', async () => {
  const inEv = { id: 'av_' + 'a'.repeat(20), branchId: 'b1', employeeId: 'e1', employeeName: 'موظف أ', type: 'in', at: '2026-11-30T19:00:00.000Z', atMs: Date.parse('2026-11-30T19:00:00.000Z'), via: 'pin', by: 'kio@x.test', status: 'active' };
  const docs = { 'platform/attmode': { on: ['b1'], br: { b1: { at: Date.parse('2026-11-20T00:00:00Z') } } }, ['att_ev/' + inEv.id]: inEv };
  const body = { branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-12-01T03:00:00+03:00', reason: 'نسي الانصراف', idem: 'idemA2000001' };
  const X = await boot({ docs, core: { ledgerEntries: [{ month: '2026-11', kind: 'salary_accrual' }] } });
  const r = await X.post('/api/att/fix', 'bm@x.test', body); assert.equal(r.status, 423, 'الانصراف يُقرن بدخول نوفمبر'); assert.match(r.j.error, /استحقاق/);
  assert.equal((await X.post('/api/att/void', 'bm@x.test', { id: inEv.id, reason: 'خطأ إدخال' })).status, 423, 'وإلغاء الدخول');
  assert.equal([...X.store.D.keys()].filter(k => k.startsWith('att_ev/')).length, 1, 'لا كتابة');
  X.close();
  const Y = await boot({ docs }); assert.equal((await Y.post('/api/att/fix', 'bm@x.test', body)).status, 200, 'الضبط: بلا تجميد يُقبل'); Y.close();
  // انجراف: يوم الوردية في الخادم = attShiftDay في التطبيق
  const L = [inEv, { ...inEv, id: 'o1', type: 'out', at: '2026-12-01T00:00:00.000Z' }, { ...inEv, id: 'o2', type: 'out', at: '2026-12-02T10:00:00.000Z' }, { ...inEv, id: 'i2', type: 'in', at: '2026-12-02T21:30:00.000Z' }];
  const D = A.attSrvDayOf(L); for (const x of L) assert.equal(D.get(x.id), E.attShiftDay(L, x), x.id);
  assert.deepEqual(A.attSrvMonths([inEv], [inEv, { ...inEv, id: 'o1', type: 'out', at: '2026-12-01T00:00:00.000Z' }], 'o1'), ['2026-11', '2026-12']);
});

test('ش7: إعادة التفعيل لا تعيد اللقطة (اللقطة الأولى + فترة الإطفاء وحدها)، وتُقرأ platform/attmode داخل المعاملة (لا ضياع لتحديث فرع آخر)', async () => {
  const h1 = { id: 'h1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-20T05:00:00.000Z' };
  const branches = { b1: { attendanceEvents: [h1] } };
  const X = await boot({ t0: M1, mode: null, branches });
  assert.equal((await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true })).status, 200);
  const fp1 = X.store.D.get('att_pre/b1').fp; assert.equal(fp1, A.attPreFp(h1));
  X.setNow(Date.parse('2027-01-01T06:00:00Z')); assert.equal((await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: false, ack: true })).status, 200);
  // أثناء الإطفاء: حدث في ملف الفرع (مسموح)، وحدث مدسوس بتاريخ فترة التفعيل الأولى (لا يُقبل)
  const off = { id: 'h2', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2027-01-10T05:00:00.000Z' }, bad = { id: 'x9', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-10T05:00:00.000Z' };
  branches.b1.attendanceEvents = [{ ...h1 }, off, bad];
  X.setNow(Date.parse('2027-02-01T06:00:00Z'));
  // تحديث متزامن لفرع آخر بين قراءة الوضع والكتابة
  const rel0 = X.store.release; X.store.release = async () => { const d = X.store.D.get('platform/attmode'); X.store.D.set('platform/attmode', { ...d, on: [...d.on, 'b2'].sort(), br: { ...d.br, b2: { at: 5, by: 'other' } } }); return rel0(); };
  const re = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(re.status, 200); assert.equal(re.j.re, true); assert.equal(re.j.addN, 1);
  const pre = X.store.D.get('att_pre/b1'); assert.equal(pre.at, M1, 'لحظة اللقطة الأولى باقية');
  assert.deepEqual(pre.fp.split(',').sort(), [A.attPreFp(h1), A.attPreFp(off)].sort(), 'الأولى + فترة الإطفاء، لا المدسوس');
  const md = X.store.D.get('platform/attmode'); assert.deepEqual(md.on, ['b1', 'b2'], 'لم يضع تحديث الفرع الآخر'); assert.equal(md.br.b1.first, M1); assert.equal(md.br.b1.at, Date.parse('2027-02-01T06:00:00Z'));
  assert.equal(A.attModeMap(md).get('b1').since, M1, 'أحداث الخادم منذ التفعيل الأول');
  X.close();
});

test('ش10: att_last يُعاد حسابه داخل معاملة التصحيح/الإلغاء — تصحيح أقدم لا يغلب آخر بصمة، والإلغاء يعيد البذرة', async () => {
  const hist = [{ id: 'h1', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-30T15:00:00.000Z' }];
  const X = await boot({ t0: M1, mode: null, branches: { b1: { attendanceEvents: hist } } });
  assert.equal((await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true })).status, 200);
  const k = attEmpKey('b1', 'e1'); X.tick(3600e3);
  const p = await punch(X, 'kio@x.test'); assert.equal(p.j.ev.type, 'in');
  const f = await X.post('/api/att/fix', 'ho@x.test', { branchId: 'b1', employeeId: 'e1', type: 'out', at: new Date(M1 + 600e3).toISOString(), reason: 'تجربة', idem: idem() }); assert.equal(f.status, 200);
  assert.equal(X.store.D.get('att_last/' + k).id, p.j.ev.id, 'الأحدث يبقى');
  assert.equal((await X.post('/api/att/void', 'ho@x.test', { id: p.j.ev.id, reason: 'خطأ' })).status, 200); assert.equal(X.store.D.get('att_last/' + k).id, f.j.ev.id);
  assert.equal((await X.post('/api/att/void', 'ho@x.test', { id: f.j.ev.id, reason: 'خطأ' })).status, 200); assert.equal(X.store.D.get('att_last/' + k).id, 'pre:h1', 'البذرة');
  X.close();
});

// ===== الجولة 3 (مراجعات الأمن والمحاسبة) — كل اختبار يفشل قبل الإصلاح =====
const hsKey = (b, e) => crypto.createHash('sha256').update(b + '|' + e).digest('hex').slice(0, 40);
const hrSign = (attS, attK) => { const HS = 's'.repeat(48), HK = hrKeysOf(HS);
  const hs = memoryHrStore({ org: { hrPii: { on: true, mode: 'split', slipSrv: true }, employees: ORG.employees }, perm: { roles: { finance_department: ['sal'] } },
    members: { 'hr@x.sa': { m: { active: true, scope: 'all', role: 'finance_department' }, admin: false }, 'cash@x.sa': { m: { active: true, role: 'cashier', branchId: 'b1' }, admin: false } } });
  hs.D.set('hr_sign_pins/' + hsKey('b1', 'e1'), { h: pinHash('739184', '22'.repeat(16), HK), salt: '22'.repeat(16), kid: HK.kid });
  return { HS, HK, hs }; };

test('J1أ (الجولة 3): رمز تسجيل خاطئ + رقم = رقم الحضور ⇒ 403 دائمًا (لا 422 يكشف رقم الحضور)، والرمز الصحيح لا يُستهلك', async () => {
  const X = await boot();   // رقم حضور e1 = 483920
  const { HS, hs } = hrSign();
  const app = express(); const rm = (req, res, next) => { const [email, mfa] = String(req.headers['x-user'] || '').split('|'); req.user = { email, mfa: mfa === 'mfa', tenant: 'default' }; next(); };
  mountHrSign(app, { express, requireMember: rm, rateLimit: () => (q, r, n) => n(), storeFor: () => hs, secretFor: () => HS, now: () => T0, log: { error() {} },
    attPinCheck: (req, b, e, pin) => attPinMatchStore(X.store, X.K, b, e, pin) });
  const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); }); OPEN.add(() => srv.close());
  const post = async (p, u, body) => { const x = await fetch('http://127.0.0.1:' + srv.address().port + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user': u }, body: JSON.stringify(body) }); return { status: x.status, j: await x.json() }; };
  const c = await post('/api/hr/sign/code', 'hr@x.sa|mfa', { employeeId: 'e1' }); assert.equal(c.status, 200);
  const bad = await post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF-GG', pin: '483920' });
  assert.equal(bad.status, 403, 'رمز خاطئ ⇒ 403 قبل أي مقارنة'); assert.doesNotMatch(bad.j.error, /رقم الحضور/);
  assert.equal(hs.L.filter(x => x.kind === 'enroll-attmatch').length, 0, 'لا مقارنة دون رمز صالح');
  assert.equal((await post('/api/hr/sign/enroll', 'cash@x.sa', { branchId: 'b1', employeeId: 'e1', code: c.j.code, pin: '591736' })).status, 200, 'الرمز الصحيح لم يُستهلك بالمحاولة الخاطئة');
  X.close();
});

test('M1 (الجولة 4، أمن): ضبط رقم الحضور لا يقرأ hr_sign_pins إطلاقًا — رقم حضور = رقم التوقيع ⇒ 200 بلا مقارنة ولا احتساب ولا 423', async () => {
  const { HK, hs } = hrSign(); const reads = []; let guardCalls = 0;
  const spy = { ...hs, get: async (p) => { reads.push(p); return hs.get(p); } };
  // حتى لو مُرِّر الحارس القديم (توصيل خاطئ) لا يستدعيه المسار
  const oldGuard = async (req, b, e, pin) => { guardCalls++; const d = await spy.get('hr_sign_pins/' + hsKey(b, e)); return d && d.h === pinHash(pin, d.salt, HK) ? 'match' : ''; };
  const X = await boot({ pins: false, signPinGuard: oldGuard, signPinMatch: async (...a) => (await oldGuard(...a)) === 'match' });
  for (let i = 0; i < 12; i++) { const r = await X.post('/api/att/pin', 'bm@x.test', { branchId: 'b1', employeeId: 'e1', pin: '739184' }); assert.equal(r.status, 200, 'المحاولة ' + i); }
  assert.equal(guardCalls, 0, 'لا استدعاء لحارس التوقيع'); assert.equal(reads.filter(p => p.startsWith('hr_sign_pins/') || p.startsWith('hr_pin_tries/')).length, 0, 'لا قراءة لمخزن التوقيع');
  assert.equal(hs.D.get('hr_pin_tries/' + hsKey('b1', 'e1')), undefined, 'لا احتساب على رقم التوقيع');
  assert.equal(X.store.L.filter(x => x.c === 'att_log' && /^sign/.test(x.kind)).length, 0, 'لا سطر signmatch/signlock');
  assert.equal(await attPinMatchStore(X.store, X.K, 'b1', 'e1', '739184'), true, 'حُفظ رقم الحضور');
  // التوصيل في server.js لا يمرّر شيئًا من مخزن التوقيع إلى mountAtt، ولا يبقى مسار 423 lock:'sign'
  const srvJs = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8'), attJs = fs.readFileSync(new URL('../server-att.js', import.meta.url), 'utf8');
  const call = srvJs.slice(srvJs.indexOf('mountAtt(app'), srvJs.indexOf('mountAtt(app') + 600); assert.doesNotMatch(call.slice(0, call.indexOf('});') + 3), /signPin|hrStoreFor|hrKeysOf/);
  assert.doesNotMatch(attJs, /lock: 'sign'|signPinGuard|signPinMatch|hr_sign_pins/);
  X.close();
});

test('J2 (الجولة 3): التفعيل يرفض ما دام من يصحّح أو يفك القفل لهذا الفرع غير مربوط بسجل موظف ولا مُعلَن «بلا سجل وظيفي»', async () => {
  const mem = { ...MEM, 'ho2@x.test': { m: { active: true, role: 'head_office', scope: 'all' }, admin: false }, 'cash9@x.test': { m: { active: true, role: 'cashier', scope: 'branch', branchId: 'b1' }, admin: false },
    'old@x.test': { m: { active: false, role: 'head_office', scope: 'all' }, admin: false } };
  const X = await boot({ t0: M1, mode: null, members: mem });
  const r = await X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true }); assert.equal(r.status, 409);
  assert.deepEqual(r.j.unlinked, ['ho2@x.test'], 'المركز غير المربوط وحده (لا الكاشير ولا غير النشط ولا مدير فرع آخر)');
  X.close();
  const Y = await boot({ t0: M1, mode: null, members: { ...mem, 'ho2@x.test': { m: { ...mem['ho2@x.test'].m, employeeId: 'e9' }, admin: false } } });
  assert.equal((await Y.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true })).status, 200, 'بعد الربط');
  Y.close();
  assert.deepEqual(A.attLinkGaps([{ email: 'A@x', m: { active: true, role: 'branch_manager', branchId: 'b1' } }, { email: 'b@x', m: { active: true, role: 'branch_manager', branchId: 'b1', noEmpRec: true } }], 'b1', {}), ['a@x']);
});

test('J2 (الجولة 3): أي تغيير في org.attSrv يكشفه الخادم ويسجّله تنبيهًا للفرع المفعّل وفي سجل التدقيق (مرة واحدة لكل تغيير)', async () => {
  const X = await boot({ org: { ...ORG, attSrv: { selfFixBlocked: false } } });
  await X.post('/api/att/pins', 'bm@x.test', { branchId: 'b1' }); await X.post('/api/att/pins', 'bm@x.test', { branchId: 'b1' });
  let lg = X.store.L.filter(x => x.c === 'att_log' && x.kind === 'cfg'); assert.equal(lg.length, 1, 'مرة واحدة'); assert.equal(lg[0].alert, true); assert.equal(lg[0].br, 'b1');
  assert.match(lg[0].to, /selfFixBlocked",false/);
  assert.equal(X.store.L.filter(x => x.c === 'audit_log' && x.targetId === 'org.attSrv').length, 1);
  X.store.org = async () => ({ ...ORG, attSrv: { selfFixBlocked: false, monthStartOnly: false } });
  await X.post('/api/att/pins', 'bm@x.test', { branchId: 'b1' });
  lg = X.store.L.filter(x => x.c === 'att_log' && x.kind === 'cfg'); assert.equal(lg.length, 2); assert.match(lg[1].from, /selfFixBlocked",false/);
  X.close();
  const Y = await boot(); await Y.post('/api/att/pins', 'bm@x.test', { branchId: 'b1' });
  assert.equal(Y.store.L.filter(x => x.c === 'att_log' && x.kind === 'cfg').length, 0, 'بلا إعداد ⇒ لا تنبيه'); Y.close();
});

test('J3 (الجولة 3): لا يفك أحد قفل رقمه بنفسه (العضوية مربوطة أو البريد) — يفكه المركز', async () => {
  const X = await boot({ org: { ...ORG, employees: ORG.employees.map(e => e.id === 'e2' ? { ...e, email: 'bm@x.test' } : e) } });
  const s1 = await X.post('/api/att/unlock', 'bmself@x.test', { branchId: 'b1', employeeId: 'e1' }); assert.equal(s1.status, 403); assert.match(s1.j.error, /بنفسه/);
  assert.equal((await X.post('/api/att/unlock', 'bm@x.test', { branchId: 'b1', employeeId: 'e2' })).status, 403, 'بالبريد');
  assert.equal((await X.post('/api/att/unlock', 'bmself@x.test', { branchId: 'b1', employeeId: 'e2' })).status, 200, 'موظف آخر');
  assert.equal((await X.post('/api/att/unlock', 'ho@x.test', { branchId: 'b1', employeeId: 'e1' })).status, 200, 'المركز');
  X.close();
  const m = { active: true, role: 'branch_manager', branchId: 'b1', employeeId: 'e1' };
  assert.equal(A.attUnlockOk(m, 'b1', false, {}), true, 'بلا موظف ⇒ صلاحية الدور (إظهار الزر)');
  assert.equal(A.attUnlockOk(m, 'b1', false, {}, 'x@x', { id: 'e1' }), false);
  assert.equal(A.attUnlockOk({ ...m, role: 'system_admin', scope: 'all' }, 'b1', true, {}, 'x@x', { id: 'e1' }), false, 'ولا المسؤول لنفسه');
});

test('ACC-4 (الجولة 3): الإطفاء في 1 ديسمبر يُرفض وأحداث نوفمبر الخادمية بلا استحقاق مرحّل، ويُقبل بعد الترحيل أو القفل (لا يكفي تجميد الأداء)', async () => {
  const ev = (id, type, at) => ({ id, branchId: 'b1', employeeId: 'e1', employeeName: 'موظف أ', type, at, atMs: Date.parse(at), via: 'pin', by: 'kio@x.test', status: 'active' });
  const docs = { 'platform/attmode': { on: ['b1'], br: { b1: { at: Date.parse('2026-11-01T00:00:00Z'), first: Date.parse('2026-11-01T00:00:00Z') } } },
    'att_ev/av_n1': ev('av_n1', 'in', '2026-11-20T05:00:00.000Z'), 'att_ev/av_n2': ev('av_n2', 'out', '2026-11-20T14:00:00.000Z') };
  const off = (X) => X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: false, ack: true });
  const X = await boot({ t0: M1, docs }); const r = await off(X); assert.equal(r.status, 409); assert.deepEqual(r.j.unfrozen, ['2026-11']); assert.match(r.j.error, /2026-11/);
  assert.deepEqual(X.store.D.get('platform/attmode').on, ['b1'], 'لم يُطفأ'); X.close();
  const P = await boot({ t0: M1, docs, core: { hrScoreSnapshots: [{ ym: '2026-11', locked: true }] } }); assert.equal((await off(P)).status, 409, 'تجميد الأداء لا يكفي'); P.close();
  const Y = await boot({ t0: M1, docs, core: { ledgerEntries: [{ month: '2026-11', kind: 'salary_accrual' }] } }); assert.equal((await off(Y)).status, 200, 'بعد ترحيل الاستحقاق'); Y.close();
  const Z = await boot({ t0: M1, docs, org: { ...ORG, periodLocks: { lockedThrough: '2026-11' } } }); assert.equal((await off(Z)).status, 200, 'الشهر مقفل'); Z.close();
  // حدث ملغى لا يمنع
  const V = await boot({ t0: M1, docs: { ...docs, 'att_ev/av_n1': { ...docs['att_ev/av_n1'], status: 'void' }, 'att_ev/av_n2': { ...docs['att_ev/av_n2'], status: 'void' } } }); assert.equal((await off(V)).status, 200); V.close();
});

test('ACC-4b (الجولة 3): الإدخال اليدوي من بداية يوم التفعيل (00:00 الرياض) لا من لحظته، ولا قبله — ويُقرأ في الرواتب', async () => {
  const docs = { 'platform/attmode': { on: ['b1'], br: { b1: { at: M1, first: M1 } } } };   // تفعيل 1 ديسمبر 09:00
  const X = await boot({ t0: M1 + 5 * 3600e3, docs });
  const fix = (at) => X.post('/api/att/fix', 'ho@x.test', { branchId: 'b1', employeeId: 'e1', type: 'in', at, reason: 'نسي البصمة', idem: idem() });
  assert.equal((await fix('2026-12-01T02:00:00+03:00')).status, 200, 'يوم التفعيل قبل لحظته');
  const r = await fix('2026-11-30T23:30:00+03:00'); assert.equal(r.status, 409, 'قبل يوم التفعيل'); assert.match(r.j.error, /قبل يوم تفعيل/);
  const evs = [...X.store.D.entries()].filter(([k]) => k.startsWith('att_ev/')).map(([, v]) => v);
  const J = A.attSrvJoin([], evs, { at: M1, since: M1, fp: new Set() }); assert.equal(J.length, 1, 'المفصل يقرأ الإدخال اليدوي'); assert.equal(J[0].manual, true);
  assert.equal(A.attDayStartMs(M1), Date.parse('2026-11-30T21:00:00Z'));
  X.close();
});

test('ACC-5 (الجولة 3): hrAttendanceDetail — manual وmanualDays لأيام الإدخال اليدوي بسببها، ولا حقل بلا يدوي (توافق رجعي)', () => {
  const org = { employees: [{ id: 'e1', branchId: 'b1', isActive: true }], hrPolicies: {} }, emp = org.employees[0];
  const ev = (id, type, at, m, reason) => ({ id, branchId: 'b1', employeeId: 'e1', type, at, ...(m ? { manual: true, reason } : {}) });
  const ops = { attendanceEvents: [ev('a', 'in', '2026-11-08T08:00:00+03:00', true, 'نسي البصمة'), ev('b', 'out', '2026-11-08T17:00:00+03:00', true, 'انقطاع الاتصال'),
    ev('c', 'in', '2026-11-09T08:00:00+03:00'), ev('d', 'out', '2026-11-09T17:00:00+03:00'), ev('e', 'in', '2026-11-10T22:00:00+03:00'), ev('f', 'out', '2026-11-11T03:00:00+03:00', true, '')] };
  const d = E.hrAttendanceDetail(org, ops, emp, '2026-11-01', '2026-11-30');
  assert.equal(d.manual, 2); assert.deepEqual(d.manualDays, [{ day: '2026-11-08', reason: 'نسي البصمة؛ انقطاع الاتصال' }, { day: '2026-11-10', reason: '' }], 'الانصراف بعد منتصف الليل في يوم ورديته');
  assert.equal(d.actualDays, 3, 'الحساب لا يتغير');
  const d2 = E.hrAttendanceDetail(org, { attendanceEvents: ops.attendanceEvents.map(({ manual, reason, ...x }) => x) }, emp, '2026-11-01', '2026-11-30');
  assert.equal('manual' in d2, false); assert.equal('manualDays' in d2, false);
  assert.equal(E.hrAttendanceDetail(org, ops, emp, '2026-11-09', '2026-11-09').manual, undefined, 'خارج الفترة لا يُعد');
});

// ===== الجولة 4 (مراجعات الأمن والمحاسبة) — كل اختبار يفشل قبل الإصلاح =====
import { firestoreAttStore } from '../server-att.js';

test('M2 (الجولة 4): الربط يُفرض وقت التشغيل — مدير غير مربوط أُضيف بعد التفعيل ⇒ 409 في التصحيح والإلغاء وفك القفل، ومسؤول بلا عضوية ⇒ 409', async () => {
  const mem = { ...MEM, 'bmx@x.test': { m: { active: true, role: 'branch_manager', scope: 'branch', branchId: 'b1' }, admin: false },
    'bmz@x.test': { m: { active: true, role: 'branch_manager', scope: 'branch', branchId: 'b1', employeeId: 'zz' }, admin: false },
    'adm0@x.test': { m: null, admin: true } };
  const X = await boot({ members: mem });   // الفرع مفعّل منذ أمس، ثم أُضيف مدير غير مربوط
  const at = new Date(T0 - 3600e3).toISOString(), body = (o = {}) => ({ branchId: 'b1', employeeId: 'e2', type: 'in', at, reason: 'نسي البصمة', idem: idem(), ...o });
  const f = await X.post('/api/att/fix', 'bmx@x.test', body()); assert.equal(f.status, 409); assert.equal(f.j.unlinked, true); assert.match(f.j.error, /بلا سجل وظيفي/);
  assert.equal((await X.post('/api/att/unlock', 'bmx@x.test', { branchId: 'b1', employeeId: 'e2' })).status, 409, 'فك القفل');
  const ok = await X.post('/api/att/fix', 'ho@x.test', body()); assert.equal(ok.status, 200, 'المربوط/المُعلَن يصحّح');
  assert.equal((await X.post('/api/att/void', 'bmx@x.test', { id: ok.j.ev.id, reason: 'خطأ إدخال' })).status, 409, 'الإلغاء');
  assert.equal((await X.post('/api/att/fix', 'bmz@x.test', body())).status, 409, 'ربط بموظف غير موجود ليس ربطًا');
  const a = await X.post('/api/att/fix', 'adm0@x.test|mfa', body()); assert.equal(a.status, 409); assert.match(a.j.error, /عضوية/, 'مسؤول بلا عضوية: رسالة واضحة');
  assert.equal((await X.post('/api/att/unlock', 'adm0@x.test|mfa', { branchId: 'b1', employeeId: 'e2' })).status, 409);
  assert.equal((await X.post('/api/att/void', 'adm0@x.test|mfa', { id: ok.j.ev.id, reason: 'خطأ إدخال' })).status, 409);
  assert.equal([...X.store.D.keys()].filter(k => k.startsWith('att_ev/')).length, 1, 'لا كتابة من غير المربوط'); assert.equal(X.store.D.get('att_ev/' + ok.j.ev.id).status, 'active', 'لم يُلغَ');
  assert.equal(X.store.L.filter(x => x.c === 'att_log' && x.kind === 'unlock').length, 0, 'لا فك');
  X.close();
  const Y = await boot({ members: mem, org: { ...ORG, attSrv: { selfFixBlocked: false } } });
  assert.equal((await Y.post('/api/att/fix', 'bmx@x.test', body())).status, 200, 'الضبط يعطّل منع التصحيح الذاتي فلا يُشترط الربط'); Y.close();
});

test('M2 (الجولة 4): التفعيل يرفض (409) إن لم يدعم المخزن قراءة العضويات أو بلغت قراءتها حدها (2000)', async () => {
  const on = (X) => X.post('/api/att/mode', 'adm@x.test|mfa', { branchId: 'b1', on: true });
  const X = await boot({ t0: M1, mode: null }); const m0 = X.store.members; delete X.store.members;
  const r = await on(X); assert.equal(r.status, 409); assert.match(r.j.error, /العضويات/);
  X.store.members = async () => ({ rows: [], capped: true }); const c = await on(X); assert.equal(c.status, 409); assert.equal(c.j.capped, true);
  assert.equal(X.store.D.get('platform/attmode'), undefined, 'لم يُفعَّل');
  X.store.members = m0; assert.equal((await on(X)).status, 200, 'الضبط'); X.close();
  const resp = (n) => Array.from({ length: n }, (_, i) => ({ document: { name: 'projects/p/databases/(default)/documents/members/u' + i + '%40x.test', fields: { active: { booleanValue: true }, role: { stringValue: 'cashier' } } } }));
  const fsOf = (n) => firestoreAttStore({ api: 'http://127.0.0.1:9', root: 'projects/p/databases/(default)', token: async () => 't', fetchImpl: async () => ({ ok: true, status: 200, json: async () => resp(n) }) });
  const big = await fsOf(2000).members(); assert.equal(big.capped, true); assert.equal(big.rows.length, 2000);
  const small = await fsOf(3).members(); assert.equal(small.capped, false); assert.equal(small.rows[0].email, 'u0@x.test');
});

// مخزن Firestore وهمي يطبّق شروط الاستعلام فعلًا (== و>= و<) — يمر عبر منشئ الاستعلام الحقيقي في App.jsx
const fakeFs = (docs, fp) => { const qs = []; const ok = (d, w) => w.op === '==' ? d[w.k] === w.v : w.op === '>=' ? d[w.k] >= w.v : w.op === '<' ? d[w.k] < w.v : false;
  const run = (q) => ({ docs: docs.filter(d => q.w.every(w => ok(d, w))).map(d => ({ id: d.id, data: () => ({ ...d }) })) });
  return { qs, c: { f: { db: {}, collection: (db, n) => ({ n }), where: (k, op, v) => ({ k, op, v }), query: (col, ...w) => { const q = { col: col.n, w }; qs.push(q); return q; },
    getDocs: async (q) => run(q), doc: (db, c, id) => ({ c, id }), getDoc: async () => ({ exists: () => fp != null, data: () => ({ fp }) }), onSnapshot: (q, cb) => { cb(run(q)); return () => {}; } } } }; };
const srvEv = (id, type, at, via = 'pin', o = {}) => ({ id, branchId: 'b1', employeeId: 'e1', employeeName: 'موظف أ', type, at: new Date(Date.parse(at)).toISOString(), atMs: Date.parse(at), via, by: 'kio@x.test', status: 'active', reason: via === 'manual' ? 'نسي البصمة' : '', ...o });
const ORG8 = { employees: [{ id: 'e1', name: 'موظف أ', branchId: 'b1', isActive: true, basicSalary: 4000 }], branches: [{ id: 'b1' }], hrPolicies: { workHoursPerDay: 8, weeklyOffDays: [] } };

test('ACC-1 (الجولة 4): استعلام الواجهة (القراءة والاستماع) يبدأ من بداية يوم التفعيل — إدخال يدوي 07:00 يوم التفعيل (التفعيل 09:00) يظهر في الإضافي والرواتب', async () => {
  const mode = { on: ['b1'], br: { b1: { at: M1, first: M1 } } };
  assert.equal(A.attEvLoMs({ at: M1, since: M1 }), A.attDayStartMs(M1)); assert.equal(A.attEvLoMs({ at: M1 + 86400e3, since: M1 }), A.attDayStartMs(M1), 'أول تفعيل');
  const evs = [srvEv('av_' + '1'.repeat(20), 'in', '2026-12-01T07:00:00+03:00', 'manual'), srvEv('av_' + '2'.repeat(20), 'out', '2026-12-01T17:00:00+03:00'),
    srvEv('av_' + '3'.repeat(20), 'in', '2026-11-30T20:00:00+03:00', 'manual', { branchId: 'b1' })];   // قبل يوم التفعيل — لا يُقرأ
  for (const how of ['fetch', 'listen']) {
    E.attSrvSetForTest(mode, {}, {}); const F = fakeFs(evs, '');
    if (how === 'fetch') assert.equal(await E.attEvFetch(F.c, 'b1'), true); else assert.equal(typeof await E.attEvSub(F.c, 'b1', () => {}), 'function');
    const lo = F.qs[0].w.find(w => w.k === 'atMs' && w.op === '>='); assert.equal(lo.v, A.attDayStartMs(M1), how + ': الحد الأدنى = بداية يوم التفعيل');
    const ops = E.composeOps({}, { b1: E.attJoin('b1', { attendanceEvents: [] }) });
    assert.deepEqual(ops.attendanceEvents.map(x => x.at).sort(), [evs[0].at, evs[1].at], how);
    const ot = E.otFromAttendance(ORG8, ops, ORG8.employees[0], '2026-12'); assert.equal(ot.days, 1, how); assert.equal(ot.hours, 2, how + ': 07:00 ← 17:00 = 10 ساعات ⇒ ساعتان إضافيتان');
    const d = E.hrAttendanceDetail(ORG8, ops, ORG8.employees[0], '2026-12-01', '2026-12-31'); assert.equal(d.actualDays, 1, how); assert.equal(d.manual, 1, how);
  }
  // المصدر: لا حد أدنى «m.since || m.at» خام في App.jsx
  assert.doesNotMatch(fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8'), /'atMs', '>=', m\.since \|\| m\.at/);
  E.attSrvSetForTest(null, {}, {});
});

test('ACC-2 (الجولة 4): أشهر التصحيح والإلغاء تحسب تاريخ ملف الفرع المقبول في اللقطة — دخول 30 نوفمبر 22:00، انصراف 1 ديسمبر 02:00، تفعيل 09:00، يدوي 01:00 واستحقاق نوفمبر ⇒ 423', async () => {
  const hist = [{ id: 'h1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-30T22:00:00+03:00' }, { id: 'h2', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-12-01T02:00:00+03:00' }];
  const seed = { id: 'pre:h2', emp: 'e1', type: 'out', at: new Date(Date.parse(hist[1].at)).toISOString(), atMs: Date.parse(hist[1].at), pre: true, setAt: M1 };
  const docsOf = (fpL) => ({ 'platform/attmode': { on: ['b1'], br: { b1: { at: M1, first: M1 } } }, 'att_pre/b1': { b: 'b1', n: fpL.length, fp: fpL.map(A.attPreFp).sort().join(','), at: M1 }, ['att_seed/' + attEmpKey('b1', 'e1')]: seed });
  const accrued = { ledgerEntries: [{ month: '2026-11', kind: 'salary_accrual' }] }, branches = { b1: { attendanceEvents: hist } };
  const body = () => ({ branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-01T01:00:00+03:00', reason: 'نسي البصمة', idem: idem() });
  const X = await boot({ t0: M1 + 3 * 3600e3, docs: docsOf(hist), core: accrued, branches });
  const r = await X.post('/api/att/fix', 'ho@x.test', body()); assert.equal(r.status, 423, 'انصراف 02:00 ينتقل من وردية 30 نوفمبر إلى 1 ديسمبر'); assert.match(r.j.error, /استحقاق/);
  assert.equal([...X.store.D.keys()].filter(k => k.startsWith('att_ev/')).length, 0, 'لا كتابة'); X.close();
  // الإلغاء: بلا استحقاق يُقبل التصحيح، ثم يُرحَّل نوفمبر ⇒ إلغاؤه يُرفض (الانصراف يعود إلى وردية 30 نوفمبر)
  const Y = await boot({ t0: M1 + 3 * 3600e3, docs: docsOf(hist), branches });
  const f = await Y.post('/api/att/fix', 'ho@x.test', body()); assert.equal(f.status, 200);
  Y.store.core = async () => accrued; const v = await Y.post('/api/att/void', 'ho@x.test', { id: f.j.ev.id, reason: 'خطأ إدخال' }); assert.equal(v.status, 423); assert.match(v.j.error, /استحقاق/);
  Y.close();
  // الضبط: حدث في ملف الفرع ليس في اللقطة (محقون بعد التفعيل) لا يدخل الحساب — كمفصل القراءة
  const Z = await boot({ t0: M1 + 3 * 3600e3, docs: docsOf([hist[1]]), core: accrued, branches });
  assert.equal((await Z.post('/api/att/fix', 'ho@x.test', body())).status, 200, 'الدخول 22:00 خارج اللقطة'); Z.close();
});

test('ACC-3a (الجولة 4): بعد الإطفاء تبقى أحداث الخادم لفترة التفعيل [بداية يوم أول تفعيل، لحظة الإطفاء) مقروءة للقراءة فقط — نوفمبر يبقى بأحداثه', async () => {
  const N1 = Date.parse('2026-11-01T06:00:00Z');
  const mode = { on: [], br: { b1: { at: N1, first: N1, by: 'adm@x.test', offAt: M1, offBy: 'adm@x.test' } } };
  assert.deepEqual([...A.attPastMap(mode)], [['b1', { at: N1, since: N1, off: M1 }]]); assert.equal(A.attModeMap(mode).size, 0);
  assert.equal(A.attPastMap({ on: ['b1'], br: mode.br }).size, 0, 'المفعّل ليس سابقًا'); assert.equal(A.attPastMap({ on: [], br: { b1: { at: N1 } } }).size, 0, 'بلا إطفاء');
  const evs = [srvEv('av_' + '4'.repeat(20), 'in', '2026-11-20T08:00:00+03:00'), srvEv('av_' + '5'.repeat(20), 'out', '2026-11-20T17:00:00+03:00'),
    srvEv('av_' + '6'.repeat(20), 'in', '2026-11-21T08:00:00+03:00', 'pin', { status: 'void' }), srvEv('av_' + '7'.repeat(20), 'in', '2026-12-02T08:00:00+03:00')];   // ملغى، وبعد الإطفاء
  const file = [{ id: 'f1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-05T08:00:00+03:00' }, { id: 'f2', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-12-05T16:00:00+03:00' }];
  E.attSrvSetForTest(mode, {}, {});
  assert.equal(E.attSrvOn('b1'), null, 'ليس مفعّلًا'); assert.equal(E.attHold('b1'), E.ATT_HOLD_EV_MSG, 'فشل مغلق قبل تحميل أحداث الفترة');
  const F = fakeFs(evs, ''); assert.equal(await E.attEvFetch(F.c, 'b1'), true);
  const w = F.qs[0].w; assert.equal(w.find(x => x.op === '>=').v, A.attDayStartMs(N1)); assert.equal(w.find(x => x.op === '<').v, M1, 'حد أعلى = لحظة الإطفاء');
  assert.equal(E.attHold('b1'), '');
  const j = E.attJoin('b1', { attendanceEvents: file });
  const ops = E.composeOps({}, { b1: j });
  assert.equal(E.otFromAttendance(ORG8, ops, ORG8.employees[0], '2026-11').hours, 1, 'نوفمبر بأحداث الخادم (9 ساعات)');
  assert.equal(E.otFromAttendance(ORG8, ops, ORG8.employees[0], '2026-12').days, 1, 'ديسمبر من ملف الفرع وحده (لا حدث خادم بعد الإطفاء)');
  // للقراءة فقط: لا تُكتب في ملف الفرع ولا تُنسخ إلى ops_rec، وإعادة الضم لا تكرّرها
  assert.deepEqual(E.attSrvStrip(j).attendanceEvents, file); assert.equal('_attPast' in E.attSrvStrip(j), false);
  assert.deepEqual(E.attSrvPlain(j).attendanceEvents, file);
  assert.equal(E.attJoin('b1', j, true).attendanceEvents.length, j.attendanceEvents.length, 'لا تكرار');
  // بلا تحميل (تعذّر القراءة) ⇒ الحجب قائم ومعلَّم ناقصًا
  E.attSrvSetForTest(mode, {}, {}); assert.equal(E.attJoin('b1', { attendanceEvents: file })._attMissing, true);
  E.attSrvSetForTest(null, {}, {});
});

// ===== الجولة 5 (ملاحظة المدقق المحاسبي على ACC-3a): بعد الإطفاء، أحداث ملف الفرع داخل نافذة التفعيل [attEvLoMs، offAt) تُقبل فقط إن كانت في لقطة att_pre (ش6) =====
const R5_N1 = Date.parse('2026-11-01T06:00:00Z');
const R5_MODE = { on: [], br: { b1: { at: R5_N1, first: R5_N1, by: 'adm@x.test', offAt: M1, offBy: 'adm@x.test' } } };
const R5_SRV = () => [srvEv('av_' + 'a'.repeat(20), 'in', '2026-11-20T08:00:00+03:00'), srvEv('av_' + 'b'.repeat(20), 'out', '2026-11-20T17:00:00+03:00')];
const R5_PRE = [{ id: 'p1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-10-15T08:00:00+03:00' }, { id: 'p2', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-10-15T18:00:00+03:00' }];   // قبل النافذة وفي اللقطة
const r5Ot = (file, fp, ym) => { E.attSrvSetForTest(R5_MODE, { b1: R5_SRV() }, { b1: fp });
  const j = E.attJoin('b1', { attendanceEvents: file }); return { j, ot: E.otFromAttendance(ORG8, E.composeOps({}, { b1: j }), ORG8.employees[0], ym) }; };
const R5_FP = R5_PRE.map(A.attPreFp).sort().join(',');

test('الجولة 5 S2: انصراف محقون في ملف الفرع 21:00 داخل نافذة التفعيل (ليس في اللقطة) لا يُحسب بعد الإطفاء — ساعة إضافي لا خمس', () => {
  const inj = { id: 'x1', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-20T21:00:00+03:00' };
  const { j, ot } = r5Ot([...R5_PRE, inj], R5_FP, '2026-11');
  assert.equal(ot.hours, 1, 'نوفمبر بأحداث الخادم وحدها (9 ساعات ⇒ ساعة إضافي)'); assert.equal(ot.days, 1);
  assert.equal(j.attendanceEvents.some(x => x.id === 'x1'), false, 'المحقون خارج الأرقام');
  // لا يُحذف من الملف عند الكتابة (يُعاد كما كان — الكشف لا الحذف)
  assert.deepEqual(E.attSrvStrip(j).attendanceEvents.map(x => x.id).sort(), ['p1', 'p2', 'x1']); assert.equal('_attPastHid' in E.attSrvStrip(j), false);
  assert.equal(E.attJoin('b1', j, true).attendanceEvents.length, j.attendanceEvents.length, 'إعادة الضم لا تُرجع المحقون ولا تكرّر');
  assert.equal(E.attHold('b1'), '');
});

test('الجولة 5 S3: يوم كامل محقون في ملف الفرع (22 نوفمبر) داخل نافذة التفعيل لا يُحسب بعد الإطفاء — يوم وساعة لا يومان وخمس', () => {
  const inj = [{ id: 'x2', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-22T08:00:00+03:00' }, { id: 'x3', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-22T20:00:00+03:00' }];
  const { ot } = r5Ot([...R5_PRE, ...inj], R5_FP, '2026-11');
  assert.equal(ot.days, 1); assert.equal(ot.hours, 1);
  // الدالة النقية مباشرة: بلا لقطة (fp غير متاح) ⇒ فشل مغلق — لا يُقبل حدث ملف داخل النافذة
  const past = A.attPastMap(R5_MODE).get('b1');
  assert.deepEqual(A.attPastJoin(inj, [], past).map(x => x.id), [], 'بلا لقطة');
  assert.deepEqual(A.attPastJoin(inj, [], { ...past, fp: new Set(inj.map(A.attPreFp)) }).map(x => x.id), ['x2', 'x3'], 'في اللقطة ⇒ مقبول');
  const moved = { ...inj[0], at: '2026-11-22T06:00:00+03:00' };   // تعديل وقت حدث في اللقطة يغيّر بصمته
  assert.deepEqual(A.attPastJoin([moved], [], { ...past, fp: new Set(inj.map(A.attPreFp)) }).map(x => x.id), [], 'المعدَّل خارج');
});

test('الجولة 5 ضبط: حدث مكتوب في الملف بعد الإطفاء يُحسب، وحدث قبل النافذة في اللقطة يُحسب مرة واحدة، وحدث يوم التفعيل قبل لحظته في اللقطة يُقبل', () => {
  const after = [{ id: 'd1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-05T08:00:00+03:00' }, { id: 'd2', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-12-05T19:00:00+03:00' }];
  const { j, ot } = r5Ot([...R5_PRE, ...after], R5_FP, '2026-12');
  assert.equal(ot.days, 1); assert.equal(ot.hours, 3, 'ديسمبر من الملف (11 ساعة ⇒ 3 إضافي)');
  const oct = E.otFromAttendance(ORG8, E.composeOps({}, { b1: j }), ORG8.employees[0], '2026-10');
  assert.equal(oct.days, 1); assert.equal(oct.hours, 2, 'أكتوبر مرة واحدة (10 ساعات ⇒ 2)');
  assert.equal(j.attendanceEvents.filter(x => x.id === 'p1').length, 1, 'لا تكرار');
  // يوم التفعيل 07:00 (قبل لحظة 09:00) في اللقطة ⇒ داخل النافذة ومقبول
  const d0 = { id: 'n0', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-01T07:00:00+03:00' };
  const past = A.attPastMap(R5_MODE).get('b1');
  assert.deepEqual(A.attPastJoin([d0], [], { ...past, fp: new Set([A.attPreFp(d0)]) }).map(x => x.id), ['n0']);
  assert.deepEqual(A.attPastJoin([d0], [], { ...past, fp: new Set() }).map(x => x.id), [], 'خارج اللقطة');
  // حدث ملف داخل النافذة بمعرّف حدث خادم (ليس في اللقطة) لا يحجب حدث الخادم
  const fake = { ...R5_SRV()[1], at: '2026-11-20T23:00:00+03:00', srv: undefined };
  const L = A.attPastJoin([fake], R5_SRV(), { ...past, fp: new Set() });
  assert.deepEqual(L.map(x => x.at).sort(), R5_SRV().map(x => x.at).sort(), 'أحداث الخادم كما هي');
});

test('الجولة 5: الفرع المُطفأ يقرأ لقطة att_pre مع أحداث فترته، وتعذّرها يحجب الاعتماد (فشل مغلق)', async () => {
  E.attSrvSetForTest(R5_MODE, {}, {});
  let F = fakeFs(R5_SRV(), null); assert.equal(await E.attEvFetch(F.c, 'b1'), true);
  assert.equal(E.attHold('b1'), E.ATT_HOLD_EV_MSG, 'بلا لقطة ⇒ حجب');
  const j = E.attJoin('b1', { attendanceEvents: [...R5_PRE, { id: 'x1', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-20T21:00:00+03:00' }] });
  assert.equal(j._attMissing, true); assert.equal(j.attendanceEvents.some(x => x.id === 'x1'), false);
  E.attSrvSetForTest(R5_MODE, {}, {}); F = fakeFs(R5_SRV(), R5_FP); assert.equal(await E.attEvFetch(F.c, 'b1'), true);
  assert.equal(E.attHold('b1'), '');
  E.attSrvSetForTest(null, {}, {});
});

// ===== الجولة 6 (المدقق الأمني المستقل على 5b307448 — FAIL): المستبعد بعد الإطفاء لا يُحذف من الملف عند الحفظ، ولا يُهرَّب من الملف، ولا يُستبعد بصمت =====
const R6_INJ = { id: 'x1', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-20T21:00:00+03:00' };
const r6Keys = (d) => Object.keys(d || {}).filter(k => k.startsWith('_'));
test('الجولة 6 (1): المسار الكامل للحفظ — attJoin ثم composeOps ثم تعديل عمود آخر ثم splitOps ثم brAttDoc (مسار brWrite) يُبقي المستبعد x1 في الملف المكتوب كما كان', () => {
  for (const fp of [R5_FP, null]) {   // باللقطة، وبلا لقطة (فشل مغلق: كل ما في النافذة مستبعد)
    E.attSrvSetForTest(R5_MODE, { b1: R5_SRV() }, { b1: fp });
    const file = [...R5_PRE, R6_INJ], prev = E.attJoin('b1', { attendanceEvents: file, rev: 3 });
    assert.equal(prev.attendanceEvents.some(x => x.id === 'x1'), false, 'خارج الأرقام');
    const latest = E.composeOps({}, { b1: prev }), next = JSON.parse(JSON.stringify(latest));
    next.cashCounts = [{ id: 'c1', branchId: 'b1' }];   // حفظ لا يمس الحضور
    const { br } = E.splitOps(next, ['b1']);
    const w = E.brAttDoc({ ...br.b1, rev: 4, wtag: 'w' }, prev);
    const ids = w.attendanceEvents.map(x => x.id).sort();
    assert.ok(ids.includes('x1'), 'x1 باقٍ في المستند المكتوب (fp=' + (fp ? 'لقطة' : 'null') + ')');
    assert.deepEqual(w.attendanceEvents.find(x => x.id === 'x1'), R6_INJ, 'كما كان حرفيًا');
    assert.deepEqual(ids, file.map(x => x.id).sort(), 'لا حدث خادم ولا تكرار');
    assert.deepEqual(r6Keys(w), [], 'لا مفتاح _ يُكتب'); assert.equal(w.cashCounts.length, 1);
    // حذف حدث ظاهر (خارج النافذة) ما زال يعمل، والمستبعد باقٍ
    const n2 = JSON.parse(JSON.stringify(latest)); n2.attendanceEvents = n2.attendanceEvents.filter(x => x.id !== 'p2');
    const w2 = E.brAttDoc({ ...E.splitOps(n2, ['b1']).br.b1, rev: 4 }, prev);
    assert.deepEqual(w2.attendanceEvents.map(x => x.id).sort(), ['p1', 'x1']);
  }
  E.attSrvSetForTest(null, {}, {});
});

test('الجولة 6 (2): حقل _attPastHid المخزّن في ملف الفرع لا يُحسب حدثًا ولا يُكتب، وإعادة الضم لا تكرّر بالمعرّف', () => {
  E.attSrvSetForTest(R5_MODE, { b1: [] }, { b1: R5_FP });
  const z9 = { id: 'z9', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-10T08:00:00+03:00' };   // بعد الإطفاء — كان سيُقبل لو عُدّ
  const sm = E.attJoin('b1', { attendanceEvents: R5_PRE, _attPastHid: [z9, z9], _attPast: true });
  assert.deepEqual(sm.attendanceEvents.map(x => x.id).sort(), ['p1', 'p2'], 'المهرَّب لا يدخل الأرقام');
  assert.deepEqual(sm._attPastHid, [], 'ولا يُعامل مستبعدًا');
  const w = E.brAttDoc({ ...E.splitOps(E.composeOps({}, { b1: sm }), ['b1']).br.b1 }, sm);
  assert.deepEqual(w.attendanceEvents.map(x => x.id).sort(), ['p1', 'p2']); assert.deepEqual(r6Keys(w), []);
  // إعادة الضم (المخبأ بعد وصول أحداث الخادم): المستبعد في الذاكرة يُستعاد مرة واحدة ولو تكرر
  const j = E.attJoin('b1', { attendanceEvents: [...R5_PRE, R6_INJ] });
  const rj = E.attJoin('b1', { ...j, _attPastHid: [...j._attPastHid, ...j._attPastHid, { ...R5_PRE[0] }] }, true);
  assert.deepEqual(rj._attPastHid.map(x => x.id), ['x1'], 'بلا تكرار');
  assert.deepEqual(rj.attendanceEvents.map(x => x.id).sort(), ['p1', 'p2'], 'p1 مرة واحدة');
  // إعادة الضم بعد وصول اللقطة: ما استُبعد لغيابها يعود إلى الأرقام
  E.attSrvSetForTest(R5_MODE, { b1: [] }, { b1: null });
  const j0 = E.attJoin('b1', { attendanceEvents: [...R5_PRE, { id: 'n1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-03T08:00:00+03:00' }] });
  E.attSrvSetForTest(R5_MODE, { b1: [] }, { b1: R5_FP + ',' + A.attPreFp({ id: 'n1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-03T08:00:00+03:00' }) });
  assert.ok(E.attJoin('b1', j0, true).attendanceEvents.some(x => x.id === 'n1'));
  E.attSrvSetForTest(null, {}, {});
});

test('الجولة 6 (3): attSrvStrip لا يُسقط مستبعدًا بلا معرّف، ولا مستبعدًا يشارك حدثًا ظاهرًا معرّفه إلا إن كان هو نفسه', () => {
  const vis = { branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-12-05T08:00:00+03:00' }, hidNoId = { branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-20T21:00:00+03:00' };
  assert.equal(E.attSrvStrip({ attendanceEvents: [vis], _attPastHid: [hidNoId] }).attendanceEvents.length, 2, 'بلا معرّف');
  const same = { id: 'k1', branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-20T08:00:00+03:00' }, other = { ...same, at: '2026-11-20T07:00:00+03:00' };
  assert.equal(E.attSrvStrip({ attendanceEvents: [same], _attPastHid: [other] }).attendanceEvents.length, 2, 'معرّف مشترك وبصمة مختلفة ⇒ يبقى');
  assert.equal(E.attSrvStrip({ attendanceEvents: [same], _attPastHid: [{ ...same }] }).attendanceEvents.length, 1, 'هو نفسه ⇒ مرة واحدة');
});

test('الجولة 6 (4): عدّاد المستبعد بعد الإطفاء ظاهر (attPastHidOf)، والحفظ يرفض إدخالًا جديدًا أو تعديلًا داخل نافذة التفعيل لفرع مُطفأ', () => {
  E.attSrvSetForTest(R5_MODE, { b1: [] }, { b1: R5_FP });
  assert.equal(E.attPastHidOf('b1'), 0);
  E.attJoin('b1', { attendanceEvents: [...R5_PRE, R6_INJ, { ...R6_INJ, id: 'x2', at: '2026-11-21T21:00:00+03:00' }] });
  assert.equal(E.attPastHidOf('b1'), 2);
  E.attSrvSetForTest(null, {}, {}); assert.equal(E.attPastHidOf('b1'), 0, 'المطفأ افتراضيًا: لا عدّاد');
  const P = A.attPastMap(R5_MODE), latest = { attendanceEvents: [...R5_PRE] };
  assert.deepEqual(A.attPastAddBlock(latest, { attendanceEvents: [R6_INJ, ...R5_PRE] }, P), ['b1'], 'إدخال جديد داخل النافذة');
  assert.deepEqual(A.attPastAddBlock(latest, { attendanceEvents: [{ ...R5_PRE[0], at: '2026-11-05T08:00:00+03:00' }, R5_PRE[1]] }, P), ['b1'], 'تعديل حدث إلى داخل النافذة');
  assert.deepEqual(A.attPastAddBlock(latest, { attendanceEvents: [{ ...R6_INJ, at: '2026-12-05T21:00:00+03:00' }, ...R5_PRE] }, P), [], 'بعد الإطفاء مسموح');
  assert.deepEqual(A.attPastAddBlock(latest, { attendanceEvents: [R5_PRE[0]] }, P), [], 'الحذف ليس إدخالًا (حارس hrDelBlock مستقل)');
  assert.deepEqual(A.attPastAddBlock(latest, { attendanceEvents: [R6_INJ] }, new Map()), [], 'بلا فرع مُطفأ ⇒ كما كان');
  assert.deepEqual(A.attPastAddBlock(latest, { attendanceEvents: [{ ...R6_INJ, branchId: 'b2' }] }, P), [], 'فرع آخر');
  assert.ok(A.ATT_PAST_ADD_MSG.length > 10);
});

// ===== الجولة 7 (المدقق الأمني على 5536778a — CONDITIONAL): التراجع عن فصل أشهر نقطة البيع يمر بحضور الملف كما قُرئ، ولا تسقط نسخة مكررة =====
test('الجولة 7 (1): posUnsplitBranch لفرع مُطفأ بعد تفعيل لا يحذف حدثًا من الملف، ولا يكتب حدث خادم (srv) ولا مفتاح _att*', async () => {
  const mem = new Map(), had = globalThis.localStorage;
  globalThis.localStorage = had || { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); }, key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear() };
  const LS = globalThis.localStorage;
  const noid = { branchId: 'b1', employeeId: 'e1', type: 'in', at: '2026-11-22T08:00:00+03:00' };
  const file = [...R5_PRE, R6_INJ, { ...R6_INJ, note: 'نسخة ثانية' }, noid];
  for (const fp of [R5_FP, null]) {
    E.attSrvSetForTest(R5_MODE, { b1: R5_SRV() }, { b1: fp });
    LS.setItem('rms8:br_b1', JSON.stringify({ attendanceEvents: file, posOrders: [], posMonths: ['202611'], closings: [{ id: 'c1', branchId: 'b1' }], rev: 2 }));
    LS.setItem('rms8:pos_b1_202611', JSON.stringify({ b: 'b1', ym: '202611', orders: [{ id: 'o1', date: '2026-11-03', branchId: 'b1', total: 5, lines: [] }] }));
    const u = await E.posUnsplitBranch('b1'); assert.equal(u.ok, true, JSON.stringify(u));
    const w = JSON.parse(LS.getItem('rms8:br_b1'));
    assert.equal(w.attendanceEvents.length, file.length, 'كل أحداث الملف باقية (fp=' + (fp ? 'لقطة' : 'null') + ')');
    assert.equal(w.attendanceEvents.some(x => x && x.srv), false, 'لا حدث خادم');
    assert.deepEqual(Object.keys(w).filter(k => k.startsWith('_att')), [], 'لا مفتاح _att*');
    assert.equal('posMonths' in w, false); assert.equal(w.posOrders.length, 1);
  }
  E.attSrvSetForTest(null, {}, {}); if (!had) delete globalThis.localStorage;
});

test('الجولة 7 (2): attSrvStrip يعدّ النسخ — مستبعدان بالبصمة نفسها يبقيان معًا، والظاهر المطابق يُحسب مرة واحدة', () => {
  const a = { id: 'x1', branchId: 'b1', employeeId: 'e1', type: 'out', at: '2026-11-20T21:00:00+03:00' }, b = { ...a, note: 'ب' };
  assert.equal(E.attSrvStrip({ attendanceEvents: [], _attPastHid: [a, b] }).attendanceEvents.length, 2);
  assert.equal(E.attSrvStrip({ attendanceEvents: [{ ...a }], _attPastHid: [a, b] }).attendanceEvents.length, 2, 'واحد ظاهر + واحد يعود');
});
