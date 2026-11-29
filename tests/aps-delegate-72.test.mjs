/**
 * v56.72 — تفويض تعديل «إعدادات التطبيق» (قرار المالك: «مسؤول النظام مع إمكانية أن يضع مسؤول النظام صلاحية لمن أراد»).
 * (1) الدوال النقية في settings-registry.js، (2) شكل الكتابة على الخادم = شكل batch6Flip في الواجهة، (3) المسار
 * POST /api/app-settings/flip بـ fetch وهمي لـ Google وFirestore: 401/403/400، والنجاح بشرط مسبق + تدقيق في الالتزام نفسه،
 * وإعادة المحاولة عند التعارض بلا محو لكتابة متزامنة، والمستند متعدد الأجزاء بصيغة storage.js نفسها. كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import * as R from '../settings-registry.js';
import { mountAppSettings, apsFlipInput, apsOrgWrites, splitUtf8 as srvSplit, APS_LIMITS } from '../server-appsettings.js';
import { createRateLimiter } from '../server-ratelimit.js';
import { loadTenants } from '../tenants.js';
import { buildEngine } from './build-engine.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, 'tests', '.cache');
let U, E;
before(async () => {
  fs.mkdirSync(cache, { recursive: true });
  const tag = process.pid + '-' + Math.random().toString(36).slice(2, 8);
  const entry = path.join(cache, 'Aps72-' + tag + '.jsx'), out = path.join(cache, 'aps72-' + tag + '.mjs');
  fs.writeFileSync(entry, "export * from '../../settings-registry.js';\nimport '../../mods/admin/AppSettings.jsx';\n"
    + "export { batch6Flip } from '../../mods/admin/SystemMaintenance.jsx';\nexport { splitUtf8 } from '../../storage.js';\nexport { ROLES, budVOn, ppOn } from '../../App.jsx';\n");
  await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error',
    loader: { '.js': 'jsx' }, define: { 'import.meta.env': '{}' }, jsx: 'automatic',
    external: ['react', 'react-dom', 'react-dom/*', 'lucide-react', 'recharts', 'firebase/*'] });
  try { U = await import(out); } finally { for (const f of [entry, out]) { try { fs.unlinkSync(f); } catch { } } }
  E = await buildEngine();
});

const ROLES = { system_admin: { admin: true }, accountant: {}, general_management: {} };
const USERS = [{ id: 'u7', name: 'منى', email: 'Dlg@Test.sa', role: 'accountant' }, { id: 'u8', name: 'سارة', email: 'other@test.sa', role: 'finance_department', isActive: true },
  { id: 'u9', name: 'موقوف', email: 'off@test.sa', role: 'accountant', isActive: false }, { id: 'u10', name: 'مدير فرع', email: 'bm@test.sa', role: 'branch_manager' },
  { id: 'u11', name: 'اطلاع', email: 'view@test.sa', role: 'accountant_view' }, { id: 'u1', name: 'المسؤول', email: 'own@test.sa', role: 'system_admin' }];
const ON = (editors, on = true) => ({ users: USERS, appSettingsUi: { on, at: '2026-11-28T10:00:00Z', editors } });
const D = (email, role = 'accountant') => ({ email, role });

/* ---------------- (1) الدوال النقية ---------------- */
test('(1) المفوَّض: مطابقة البريد بلا اعتبار لحالة الأحرف، والمفتاح مطفأ ⇒ لا مفوَّض، وتطبيق غير معروف ⇒ لا شيء', () => {
  const org = ON({ acct: [' Dlg@Test.SA ', 'other@test.sa', 'dlg@test.sa', 'ليس بريدًا', 5] });
  assert.deepEqual(R.apsEditorsOf(org, 'acct'), ['dlg@test.sa', 'other@test.sa'], 'تطبيع وإزالة تكرار وغير الصالح');
  assert.equal(R.apsIsDelegate(D('DLG@test.sa'), org, 'acct'), true);
  assert.equal(R.apsIsDelegate(D('dlg@test.sa'), org, 'pos'), false, 'تفويض لكل تطبيق');
  assert.equal(R.apsIsDelegate(D('x@test.sa'), org, 'acct'), false);
  assert.equal(R.apsIsDelegate({}, org, 'acct'), false); assert.equal(R.apsIsDelegate(null, org, 'acct'), false);
  assert.equal(R.apsIsDelegate(D('dlg@test.sa'), ON({ acct: ['dlg@test.sa'] }, false), 'acct'), false, 'الزر مطفأ ⇒ لا تفويض');
  assert.equal(R.apsIsDelegate(D('dlg@test.sa'), { users: USERS, appSettingsUi: { on: 'true', editors: { acct: ['dlg@test.sa'] } } }, 'acct'), false, 'on === true فقط');
  assert.deepEqual(R.apsEditorsOf(ON({ acct: 'dlg@test.sa' }), 'acct'), [], 'قيمة غير قائمة');
  assert.deepEqual(R.apsEditorsOf(ON({ constructor: ['a@b.c'] }), 'constructor'), [], 'تطبيق غير معروف');
  assert.deepEqual(R.apsEditorsOf({}, 'acct'), []); assert.deepEqual(R.apsEditorsOf(null, 'acct'), []);
});

test('(1) المراجعة الأمنية: المفوَّض مستخدم نشط في org.users وبدور مركزي غير «عرض فقط» — وإلا لا تفويض حتى لو كان في القائمة', () => {
  const org = ON({ acct: ['dlg@test.sa', 'off@test.sa', 'bm@test.sa', 'view@test.sa', 'ghost@test.sa', 'own@test.sa', 'other@test.sa'] });
  assert.equal(R.apsDelegateOk(org, 'acct', 'dlg@test.sa', 'accountant'), true);
  assert.equal(R.apsDelegateOk(org, 'acct', 'other@test.sa', 'finance_department'), true);
  assert.equal(R.apsDelegateOk(org, 'acct', 'off@test.sa', 'accountant'), false, 'موقوف (isActive false)');
  assert.equal(R.apsDelegateOk(org, 'acct', 'ghost@test.sa', 'accountant'), false, 'غير موجود في org.users');
  assert.equal(R.apsDelegateOk(org, 'acct', 'bm@test.sa', 'branch_manager'), false, 'دور فرع');
  assert.equal(R.apsDelegateOk(org, 'acct', 'view@test.sa', 'accountant_view'), false, 'عرض فقط');
  assert.equal(R.apsDelegateOk(org, 'acct', 'own@test.sa', 'system_admin'), false, 'مسؤول النظام لا يُفوَّض (يعدّل أصلًا)');
  assert.equal(R.apsDelegateOk(org, 'acct', 'dlg@test.sa', 'cashier'), false, 'الدور من الرمز لا من القائمة');
  assert.deepEqual(R.apsCandidates(org).map(u => u.email).sort(), ['Dlg@Test.sa', 'other@test.sa'], 'مرشحو الواجهة: مركزيون نشطون فقط');
});

test('(1) انجراف: APS_DELEGATE_ROLES = أدوار ROLES بنطاق all عدا readOnly وعدا system_admin', () => {
  const exp = Object.keys(U.ROLES).filter(k => U.ROLES[k].scope === 'all' && !U.ROLES[k].readOnly && k !== 'system_admin').sort();
  assert.deepEqual([...R.APS_DELEGATE_ROLES].sort(), exp); assert.ok(Object.isFrozen(R.APS_DELEGATE_ROLES));
});

test('(1) apsCanEditItem: مسؤول النظام كل البنود؛ المفوَّض مفاتيح toggle المسموحة فقط؛ البطاقة والرابط لا', () => {
  const org = ON({ acct: ['dlg@test.sa'], pos: ['dlg@test.sa'] }); const dlg = { email: 'dlg@test.sa', role: 'accountant' }, adm = { email: 'own@test.sa', role: 'system_admin' };
  const tg = (key) => ({ key, type: 'toggle' });
  for (const it of [tg('budgetV'), tg('prepaid'), { key: 'ecl', type: 'card' }, { key: 'taxCfg', type: 'link' }]) assert.equal(R.apsCanEditItem(adm, ROLES, {}, 'acct', it), true, 'المسؤول ' + it.key);
  assert.equal(R.apsCanEditItem({ email: 'off@test.sa', role: 'accountant' }, ROLES, ON({ acct: ['off@test.sa'] }), 'acct', tg('budgetV')), false, 'موقوف');
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', tg('budgetV')), true);
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', tg('prepaid')), true);
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', { key: 'budgetV', type: 'card' }), false, 'النوع toggle شرط');
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', { key: 'ecl', type: 'card' }), false, 'البطاقة لمسؤول النظام');
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', { key: 'taxCfg', type: 'link' }), false, 'الرابط لمسؤول النظام');
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', tg('finStrict')), false, 'مفتاح غير مسموح');
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'pos', tg('budgetV')), false, 'القائمة لكل تطبيق');
  assert.equal(R.apsCanEditItem({ email: 'x@test.sa', role: 'general_management' }, ROLES, org, 'acct', tg('budgetV')), false, 'غير مفوَّض');
  assert.equal(R.apsCanEditItem(dlg, ROLES, ON({ acct: ['dlg@test.sa'] }, false), 'acct', tg('budgetV')), false, 'الميزة مطفأة');
  assert.equal(R.apsCanEditItem(dlg, ROLES, org, 'acct', null), false);
  // سلوك v56.70 لمسؤول النظام كما هو
  assert.equal(R.apsCanEdit(adm, ROLES), true); assert.equal(R.apsCanEdit(dlg, ROLES), false);
});

test('(1) القائمة المسموحة: مفاتيح toggle المسجّلة فقط بعناوينها نفسها، ولا مفاتيح من سلسلة النماذج', () => {
  assert.deepEqual(Object.keys(R.APS_SERVER_KEYS), ['acct']); assert.deepEqual(Object.keys(R.APS_SERVER_KEYS.acct), ['budgetV', 'prepaid']);
  assert.ok(Object.isFrozen(R.APS_SERVER_KEYS) && Object.isFrozen(R.APS_SERVER_KEYS.acct));
  for (const [app, keys] of Object.entries(R.APS_SERVER_KEYS)) for (const [k, ar] of Object.entries(keys)) {
    const it = U.appSettingsOf(app).find(x => x.key === k); assert.ok(it, app + ':' + k + ' مسجّل'); assert.equal(it.type, 'toggle', k + ' مفتاح تشغيل'); assert.equal(it.ar, ar, 'العنوان نفسه');
  }
  for (const app of Object.keys(U.APS_APPS)) U.appSettingsOf(app).filter(x => x.type !== 'toggle').forEach(x => assert.equal(R.apsServerKey(app, x.key), '', 'البطاقة/الرابط خارج القائمة: ' + x.key));
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) { assert.equal(R.apsServerKey('acct', k), ''); assert.equal(R.apsServerKey(k, 'budgetV'), ''); }
  assert.equal(R.apsServerKey('acct', 'budgetV'), 'الموازنات بالإصدارات');
});

test('(1) تعيين المفوَّضين: يحفظ بقية appSettingsUi، والقائمة الفارغة تحذف التطبيق، والحد الأعلى، والتدقيق بلا بريد في العنوان', () => {
  const o0 = { company: { name: 'منشأة تجريبية' }, appSettingsUi: { on: true, at: 'T0', editors: { pos: ['p@test.sa'] } } };
  const o1 = R.apsSetEditors(o0, 'acct', ['A@Test.sa', 'a@test.sa', 'b@test.sa', 'bad']);
  assert.deepEqual(o1.appSettingsUi, { on: true, at: 'T0', editors: { pos: ['p@test.sa'], acct: ['a@test.sa', 'b@test.sa'] } });
  assert.deepEqual(o0.appSettingsUi.editors, { pos: ['p@test.sa'] }, 'بلا تعديل للأصل'); assert.equal(o1.company, o0.company);
  assert.deepEqual(R.apsSetEditors(o1, 'acct', []).appSettingsUi.editors, { pos: ['p@test.sa'] });
  assert.throws(() => R.apsSetEditors(o0, 'xx', []), /تطبيق غير معروف/);
  assert.throws(() => R.apsSetEditors(o0, 'acct', Array.from({ length: R.APS_MAX_EDITORS + 1 }, (_, i) => 'u' + i + '@test.sa')), /الحد الأعلى/);
  const uo = { users: [{ id: 'a', name: 'أحمد', email: 'A@test.sa' }, { id: 'b', name: 'بدر', email: 'b@test.sa' }] };
  const lg = R.apsEditorsAudit('acct', ['a@test.sa'], ['a@test.sa', 'b@test.sa', 'nobody@test.sa'], uo);
  assert.equal(lg.title, 'مفوَّضو تعديل إعدادات «المالية والمحاسبة»: 1 ← 3'); assert.doesNotMatch(lg.title, /@/, 'لا بريد في العنوان');
  assert.deepEqual([lg.actionType, lg.targetType, lg.targetId], ['settings', 'app_settings:acct', 'editors']);
  assert.match(lg.details, /أُضيف: بدر، 1 بلا اسم/); assert.doesNotMatch(lg.details, /@/, 'لا بريد خام في التفاصيل');
  assert.match(R.apsEditorsAudit('acct', ['a@test.sa'], [], uo).details, /أُزيل: أحمد/);
  assert.doesNotMatch(R.apsEditorsAudit('acct', ['x@test.sa'], [], { users: [{ name: 'x@test.sa', email: 'x@test.sa' }] }).details, /@/, 'اسم عرض فيه بريد يُنزع منه @');
  const big = R.apsEditorsAudit('acct', [], Array.from({ length: 50 }, (_, i) => 'long.user.name.' + i + '@example-company.test'), { users: Array.from({ length: 50 }, (_, i) => ({ name: 'اسم عرض طويل جدًا للمستخدم رقم ' + i, email: 'long.user.name.' + i + '@example-company.test' })) });
  assert.ok(big.details.length <= 1000 && big.title.length <= 200 && big.targetType.length <= 40, 'حدود القواعد');
});

/* ---------------- (2) شكل الكتابة: الخادم = الواجهة ---------------- */
test('(2) apsServerFlip ينتج شكل batch6Flip نفسه لكل مفتاح مسموح (on وat وبقية الحقول)، ولا شيء آخر يتغير', async () => {
  for (const key of Object.keys(R.APS_SERVER_KEYS.acct)) for (const start of [undefined, { on: false }, { on: true, at: 'T0', note: 'يبقى' }, { at: 'T0' }, 'نص', ['x', 'y'], 5, true]) {
    const org = { company: { name: 'منشأة' }, users: [{ id: 'u1' }], ...(start ? { [key]: start } : {}) };
    const wasOn = key === 'budgetV' ? U.budVOn(org) : U.ppOn(org);
    let mut = null; const ok = await U.batch6Flip({ commitOrg: async (fn) => { mut = fn; return true; }, say: () => {}, isAdm: true }, key, wasOn, 'عنوان');
    assert.equal(ok, true); const client = mut(JSON.parse(JSON.stringify(org)));
    const srv = R.apsServerFlip(org, 'acct', key, !wasOn, client[key].at);
    assert.equal(srv.changed, true); assert.equal(srv.was, wasOn);
    assert.deepEqual(srv.org, client, key + ' ' + JSON.stringify(start) + ': الشكل نفسه');
    assert.equal(typeof client[key].at, 'string');
    if (typeof start !== 'object' || Array.isArray(start)) assert.deepEqual(Object.keys(client[key]).sort(), ['at', 'on'], 'قيمة غير كائن ⇒ تبدأ من {}');
    assert.deepEqual(R.apsServerFlip(org, 'acct', key, wasOn, 'T9'), { org, was: wasOn, changed: false }, 'الحالة نفسها ⇒ بلا كتابة');
  }
  assert.ok(R.apsServerFlip({}, 'acct', 'ecl', true, 'T').err); assert.ok(R.apsServerFlip({}, 'pos', 'budgetV', true, 'T').err); assert.ok(R.apsServerFlip({}, 'acct', 'budgetV', 'true', 'T').err);
});

test('(2) المفتاحان لا يمسّان القيود ولا الدليل العام: lockedLedgerChanged ثابت مع شهر مقفل ومصروف مدفوع مقدمًا', () => {
  const org = { company: { name: 'اختبار' }, branches: [{ id: 'b1', name: 'فرع', isActive: true }], taxCfg: { enabled: false }, periodLocks: { lockedThrough: '2025-06' },
    customAccounts: [{ code: '1450', name: 'إيجار مدفوع مقدمًا', kind: 'asset' }] };
  const ops = { prepaids: [{ id: 'p1', no: 'PP-1', desc: 'إيجار', date: '2025-01-15', start: '2025-01', months: 12, amount: 1200, assetAcc: '1450', expAcc: '5301', branchId: 'b1', status: 'approved' }] };
  for (const key of ['budgetV', 'prepaid']) for (const on of [true, false]) {
    const nx = R.apsServerFlip(org, 'acct', key, on, '2026-11-28T10:00:00Z').org;
    assert.equal(E.lockedLedgerChanged(org, ops, nx, ops), false, key + '=' + on);
  }
});

test('(2) صيغة التخزين: splitUtf8 على الخادم = storage.js، والرأس كما يكتبه fsWriteIf', () => {
  const s = JSON.stringify({ a: 'عربي'.repeat(300), e: '😀'.repeat(200), x: 'y'.repeat(1000) });
  for (const n of [7, 100, 1001, 5000, 900000]) assert.deepEqual(srvSplit(s, n), U.splitUtf8(s, n), 'حد ' + n);
  const one = apsOrgWrites({ docRoot: 'R', text: '{"a":1}', now: 1700000000000, cv: 567200, ver: 'zz1' });
  assert.deepEqual(one.head, { parts: { integerValue: '1' }, updatedAt: { integerValue: '1700000000000' }, value: { stringValue: '{"a":1}' }, cv: { integerValue: '567200' } }, 'جزء واحد: بلا ver');
  assert.deepEqual(one.chunks, []);
  const big = JSON.stringify({ b: 'x'.repeat(2000000) }); const W = apsOrgWrites({ docRoot: 'R', text: big, now: 1, cv: 0, ver: 'v9' });
  assert.equal(W.parts, 3); assert.deepEqual(Object.keys(W.head), ['parts', 'updatedAt', 'value', 'ver']); assert.equal(W.head.value.stringValue, ''); assert.equal(W.head.ver.stringValue, 'v9');
  const names = W.chunks.flat().map(w => w.update.name); assert.deepEqual(names, ['R/platform/rms8_org__v9_0', 'R/platform/rms8_org__v9_1', 'R/platform/rms8_org__v9_2']);
  assert.equal(W.chunks.flat().map(w => w.update.fields.chunk.stringValue).join(''), big);
  assert.ok(W.chunks.every(b => b.length <= 2), 'دفعات صغيرة تحت حد الطلب');
});

test('(2) مدخل المسار: الحقول الثلاثة فقط وبأنواعها', () => {
  assert.deepEqual(apsFlipInput({ appId: 'acct', key: 'budgetV', on: true }).v, { appId: 'acct', key: 'budgetV', on: true });
  for (const bad of [null, [], 'x', { appId: 'acct', key: 'budgetV', on: 'true' }, { appId: 'acct', key: 'budgetV' }, { appId: 'xx', key: 'budgetV', on: true },
    { appId: 'constructor', key: 'budgetV', on: true }, { appId: 'acct', key: 'a.b', on: true }, { appId: 'acct', key: 'budgetV', on: true, email: 'x@y.z' }]) assert.ok(apsFlipInput(bad).err, JSON.stringify(bad));
});

/* ---------------- (3) المسار ---------------- */
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const SA = JSON.stringify({ client_email: 'ops@test-prod.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'test-prod' });
const ENV = { FIREBASE_API_KEY: 'AIzaSy' + 'a'.repeat(33), FIREBASE_PROJECT_ID: 'test-prod', FIREBASE_SERVICE_ACCOUNT: SA };
const BASE_ORG = () => ({ company: { name: 'منشأة تجريبية' }, users: [{ id: 'u1', name: 'المسؤول', email: 'own@test.sa', role: 'system_admin' }, { id: 'u7', name: 'منى', email: 'Dlg@Test.sa', role: 'accountant' },
  { id: 'u9', name: 'موقوف', email: 'off@test.sa', role: 'accountant', isActive: false }, { id: 'u10', name: 'مدير فرع', email: 'bm@test.sa', role: 'branch_manager' }],
  roles: { x: 1 }, appSettingsUi: { on: true, at: 'T0', editors: { acct: ['dlg@test.sa', 'off@test.sa', 'bm@test.sa'] } } });
const I = (n) => ({ integerValue: String(n) }), S = (v) => ({ stringValue: String(v) });
function harness({ org = BASE_ORG(), env = ENV, multi = 0, onCommit = null, headFail = null, rl = null, clock = null } = {}) {
  const routes = {}; const app = { post: (p, ...h) => (routes[p] = h) }; const limits = []; let jsonOpt = null;
  const users = { dlg: { email: 'DLG@test.sa', role: 'accountant', tenant: 'default' }, other: { email: 'o@test.sa', role: 'general_management', tenant: 'default' }, adm: { email: 'own@test.sa', role: 'system_admin', tenant: 'default' },
    off: { email: 'off@test.sa', role: 'accountant', tenant: 'default' }, bm: { email: 'bm@test.sa', role: 'branch_manager', tenant: 'default' } };
  const requireMember = (req, res, next) => { const u = users[req.who]; if (!u) return res.status(401).json({ error: 'يلزم تسجيل الدخول' }); req.user = u; next(); };
  const db = {}; let ut = 0; const tick = () => 'UT' + (++ut);
  const putOrg = (o, ver = '') => { const text = JSON.stringify(o);
    if (!multi) { db['platform/rms8_org'] = { fields: { parts: I(1), updatedAt: I(1000), value: S(text), cv: I(567100) }, updateTime: tick() }; return; }
    const ch = U.splitUtf8(text, multi); ch.forEach((c, i) => { db['platform/rms8_org__' + ver + '_' + i] = { fields: { chunk: S(c) }, updateTime: tick() }; });
    db['platform/rms8_org'] = { fields: { parts: I(ch.length), updatedAt: I(1000), value: S(''), ver: S(ver), cv: I(567100) }, updateTime: tick() }; };
  putOrg(org, 'old1');
  const commits = []; let fails = 0; let gets = 0; let getFail = false; let late = null; let lateDone = false;
  const fetchImpl = async (u, i = {}) => {
    const ok = (j) => ({ ok: true, status: 200, json: async () => j });
    if (u.includes('oauth2')) return ok({ access_token: 'AT', expires_in: 3600 });
    if (u.endsWith(':commit')) { const b = JSON.parse(i.body); if (onCommit) await onCommit(b, { db, putOrg, tick });
      const isHead = b.writes.some(w => w.currentDocument && w.currentDocument.updateTime);
      // headFail: 'before' = لم يُطبَّق ثم انقطاع؛ 'after' = طُبّق ثم انقطع الرد؛ 'after-noverify' = طُبّق وتعذّرت إعادة القراءة أيضًا
      if (isHead && headFail === 'before') throw Object.assign(new Error('network reset'), { name: 'TypeError' });
      // late: لم يُطبَّق بعد ثم انقطع الرد؛ يطبّقه «Firestore» بعد قراءة التحقق الأولى (الشرط المسبق ما زال صالحًا)
      if (isHead && headFail === 'late' && !late) { late = b; throw Object.assign(new Error('aborted'), { name: 'AbortError' }); }
      for (const w of b.writes) { const k = w.update.name.split('/documents/')[1]; const cd = w.currentDocument || {};
        if (cd.updateTime && (!db[k] || db[k].updateTime !== cd.updateTime)) { fails++; return { ok: false, status: 400, json: async () => ({ error: { status: 'FAILED_PRECONDITION', message: 'precondition' } }) }; }
        if (cd.exists === false && db[k]) return { ok: false, status: 409, json: async () => ({ error: { status: 'ALREADY_EXISTS' } }) }; }
      for (const w of b.writes) { const k = w.update.name.split('/documents/')[1]; db[k] = { fields: { ...w.update.fields, ...(w.updateTransforms ? { at: { timestampValue: 'REQUEST_TIME' } } : {}) }, updateTime: tick() }; }
      commits.push(b);
      if (isHead && headFail === 'after') return { ok: false, status: 503, json: async () => ({ error: { status: 'UNAVAILABLE' } }) };
      if (isHead && headFail === 'after-noverify') { getFail = true; const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
      return ok({ commitTime: 'NOW' }); }
    gets++; if (getFail) return { ok: false, status: 503, json: async () => ({}) };
    const k = decodeURIComponent((u.split('/documents/')[1] || '').split('?')[0]);
    if (late && !lateDone && k === 'platform/rms8_org') { const snap = { name: k, ...db[k] }; lateDone = true; const b = late;
      setTimeout(() => { for (const w of b.writes) { const kk = w.update.name.split('/documents/')[1]; db[kk] = { fields: { ...w.update.fields, ...(w.updateTransforms ? { at: { timestampValue: 'REQUEST_TIME' } } : {}) }, updateTime: tick() }; } commits.push(b); }, 0);
      return ok(snap); }
    return db[k] ? ok({ name: k, ...db[k] }) : { ok: false, status: 404, json: async () => ({}) };
  };
  const rateLimit = rl || ((o) => { const f = (q, r, n) => n(); f.keyFn = o.keyFn; f.opt = o; limits.push(f); return f; });
  const now = clock || (() => Date.parse('2026-11-28T10:00:00Z'));
  mountAppSettings(app, { express: { json: (o) => { jsonOpt = o; return (q, r, n) => n(); } }, requireMember, rateLimit, T: loadTenants(env), cv: 567200, fetchImpl, log: { log() {}, error() {} }, now, blankMs: 0 });
  const call = async (who, body) => { const req = { who, body, ip: '10.0.0.1' }; const out = { status: 200 };
    const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/app-settings/flip']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  const readOrg = () => { const h = db['platform/rms8_org'].fields; const parts = Number(h.parts.integerValue);
    if (parts === 1) return JSON.parse(h.value.stringValue);
    return JSON.parse(Array.from({ length: parts }, (_, i) => db['platform/rms8_org__' + h.ver.stringValue + '_' + i].fields.chunk.stringValue).join('')); };
  return { call, db, commits, readOrg, routes, limits, jsonOpt: () => jsonOpt, fails: () => fails, gets: () => gets };
}
const audits = (db) => Object.entries(db).filter(([k]) => k.startsWith('audit_log/')).map(([, v]) => v.fields);
const body = (x = {}) => ({ appId: 'acct', key: 'budgetV', on: true, ...x });

test('(3) ترتيب الحراس: حد بالعنوان ← الهوية ← حد بالمستخدم ← JSON صغير (2kb)', () => {
  const H = harness(); const hs = H.routes['/api/app-settings/flip'];
  assert.equal(hs.length, 8); assert.equal(hs[0], H.limits[0]); assert.match(H.limits[0].keyFn({ ip: '1.2.3.4' }), /^apsip:1\.2\.3\.4$/);
  const ux = { user: { tenant: 't1', email: 'A@B.c' } };
  assert.deepEqual([hs[3], hs[4], hs[5]], [H.limits[1], H.limits[2], H.limits[3]], 'بوابة الدور (hs[2]) قبل كل حدود المستخدم والمنشأة');
  assert.deepEqual(H.limits.slice(1).map(f => [f.keyFn(ux), f.opt.max, f.opt.windowMs]), [['aps:t1:a@b.c', 5, 60000], ['apsd:t1:a@b.c', 60, 86400000], ['apst:t1', 300, 86400000]]);
  assert.equal(new Set(H.limits.map(f => f.opt.name)).size, 4, 'أسماء مميّزة لكل محدِّد');
  assert.deepEqual(H.jsonOpt(), { limit: '2kb' });
});

test('(3) 401 بلا هوية، 400 لمدخل خاطئ، 403 لغير المفوَّض وللمفتاح غير المسموح وللميزة المطفأة — بلا أي كتابة ولا بريد في الرد', async () => {
  const H = harness();
  assert.equal((await H.call('nobody', body())).status, 401);
  for (const b of [body({ on: 'yes' }), body({ extra: 1 }), { appId: 'acct' }, body({ appId: 'zz' }), null]) assert.equal((await H.call('dlg', b)).status, 400, JSON.stringify(b));
  for (const k of ['ecl', 'finStrict', 'constructor', 'toString']) { const r = await H.call('dlg', body({ key: k })); assert.equal(r.status, 403, k); }
  assert.equal((await H.call('dlg', body({ key: '__proto__' }))).status, 400, 'مفتاح بصيغة غير صالحة');
  let r = await H.call('other', body()); assert.equal(r.status, 403); assert.match(r.json.error, /لست مفوَّضًا/); assert.doesNotMatch(JSON.stringify(r.json), /@/);
  assert.equal((await H.call('dlg', body({ appId: 'pos', key: 'budgetV' }))).status, 403, 'التفويض لكل تطبيق');
  assert.equal((await H.call('adm', body())).status, 403, 'المسؤول يكتب من الواجهة مباشرة — المسار للمفوَّضين فقط');
  const off = harness({ org: { ...BASE_ORG(), appSettingsUi: { on: false, editors: { acct: ['dlg@test.sa'] } } } });
  r = await off.call('dlg', body()); assert.equal(r.status, 403); assert.match(r.json.error, /غير مفعّلة/);
  const none = harness({ org: { ...BASE_ORG(), appSettingsUi: { on: true } } }); assert.equal((await none.call('dlg', body())).status, 403, 'بلا مفوَّضين = v56.70');
  assert.equal((await harness({ env: { FIREBASE_API_KEY: ENV.FIREBASE_API_KEY, FIREBASE_PROJECT_ID: 'test-prod' } }).call('dlg', body())).status, 409, 'بلا حساب خدمة');
  assert.equal(H.commits.length + off.commits.length + none.commits.length, 0, 'لا كتابة');
});

test('(3) النجاح: الرأس بشرط updateTime وبصيغة storage.js، والتدقيق في الالتزام نفسه، وبقية المنشأة كما هي، والتكرار بلا كتابة', async () => {
  const H = harness(); const before = H.readOrg(); const ut0 = H.db['platform/rms8_org'].updateTime;
  const r = await H.call('dlg', body()); assert.equal(r.status, 200); assert.deepEqual(r.json, { ok: true, on: true });
  assert.equal(H.commits.length, 1); const w = H.commits[0].writes; assert.equal(w.length, 2);
  assert.deepEqual(w[0].currentDocument, { updateTime: ut0 }, 'شرط مسبق على الرأس المقروء');
  assert.deepEqual(Object.keys(w[0].update.fields), ['parts', 'updatedAt', 'value', 'cv']);
  assert.equal(w[0].update.fields.updatedAt.integerValue, String(Date.parse('2026-11-28T10:00:00Z')));
  assert.equal(w[0].update.fields.cv.integerValue, '567200');
  const after = H.readOrg(); assert.deepEqual(after.budgetV, { on: true, at: '2026-11-28T10:00:00.000Z' });
  delete after.budgetV; assert.deepEqual(after, before, 'لا شيء آخر تغيّر (الأدوار والمستخدمون والمفوَّضون)');
  assert.deepEqual(w[1].currentDocument, { exists: false }); assert.deepEqual(w[1].updateTransforms, [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }]);
  const [a] = audits(H.db); assert.ok(a);
  const v = Object.fromEntries(Object.entries(a).map(([k, f]) => [k, f.stringValue ?? f.integerValue ?? f.timestampValue]));
  assert.deepEqual(Object.keys(v).sort(), ['actionType', 'at', 'cv', 'details', 'email', 'role', 'targetId', 'targetType', 'title', 'userName'].sort());
  assert.equal(v.email, 'dlg@test.sa'); assert.equal(v.role, 'accountant'); assert.equal(v.userName, 'منى'); assert.equal(v.title, 'الموازنات بالإصدارات: مُطفأ ← مُفعّل');
  assert.equal(v.targetType, 'app_settings:acct'); assert.equal(v.targetId, 'budgetV'); assert.equal(v.actionType, 'settings'); assert.equal(v.at, 'REQUEST_TIME');
  assert.ok(v.title.length <= 200 && v.details.length <= 1000 && v.targetType.length <= 40);
  // التكرار: الحالة نفسها ⇒ لا كتابة
  const again = await H.call('dlg', body()); assert.deepEqual(again.json, { ok: true, on: true, again: true }); assert.equal(H.commits.length, 1);
  // الإيقاف
  const r2 = await H.call('dlg', body({ key: 'prepaid', on: true })); assert.equal(r2.status, 200);
  const r3 = await H.call('dlg', body({ on: false })); assert.equal(r3.status, 200);
  assert.equal(H.readOrg().budgetV.on, false); assert.equal(H.readOrg().prepaid.on, true);
  assert.deepEqual(audits(H.db).map(x => x.title.stringValue).sort(), ['الموازنات بالإصدارات: مُطفأ ← مُفعّل', 'الموازنات بالإصدارات: مُفعّل ← مُطفأ', 'المصروفات المدفوعة مقدمًا: مُطفأ ← مُفعّل'].sort());
});

test('(3) التعارض: كتابة متزامنة من الواجهة لا تُمحى — قراءة جديدة وإعادة؛ وبعد 3 محاولات 409 بلا كتابة', async () => {
  let n = 0;
  const H = harness({ onCommit: async (b, { db, putOrg }) => { if (n++ === 0) { const o = JSON.parse(db['platform/rms8_org'].fields.value.stringValue); putOrg({ ...o, company: { name: 'عدّلها المسؤول للتو' } }); } } });
  const r = await H.call('dlg', body()); assert.equal(r.status, 200); assert.equal(H.fails(), 1, 'محاولة أولى رُفضت بالشرط المسبق');
  const o = H.readOrg(); assert.equal(o.company.name, 'عدّلها المسؤول للتو', 'كتابة الواجهة المتزامنة باقية'); assert.equal(o.budgetV.on, true);
  assert.equal(audits(H.db).length, 1, 'تدقيق واحد فقط (لا تدقيق للمحاولة المرفوضة)');
  const X = harness({ onCommit: async (b, { db, putOrg }) => { const o2 = JSON.parse(db['platform/rms8_org'].fields.value.stringValue); putOrg({ ...o2, n: (o2.n || 0) + 1 }); } });
  const rx = await X.call('dlg', body()); assert.equal(rx.status, 409); assert.match(rx.json.error, /أعد المحاولة/); assert.equal(X.fails(), 3);
  assert.equal(X.readOrg().budgetV, undefined, 'لم يُكتب شيء'); assert.equal(audits(X.db).length, 0);
});

test('(3) المستند متعدد الأجزاء: أجزاء بنسخة جديدة أولًا ثم الرأس ذريًا، والقديمة تُفرَّغ بعد المهلة، والتالف 502 بلا كتابة', async () => {
  // من أجزاء إلى جزء واحد (المستند صغر): الرأس بلا ver والأجزاء القديمة تُفرَّغ
  { const S1 = harness({ org: { ...BASE_ORG(), blob: 'ب'.repeat(3000) }, multi: 2000 }); assert.ok(Number(S1.db['platform/rms8_org'].fields.parts.integerValue) > 1);
    assert.equal((await S1.call('dlg', body())).status, 200); const h1 = S1.db['platform/rms8_org'].fields;
    assert.deepEqual(Object.keys(h1), ['parts', 'updatedAt', 'value', 'cv']); assert.equal(S1.readOrg().budgetV.on, true);
    await new Promise(res => setTimeout(res, 20));
    assert.ok(Object.entries(S1.db).filter(([k]) => k.startsWith('platform/rms8_org__old1_')).every(([, v]) => v.fields.chunk.stringValue === '')); }
  const org = { ...BASE_ORG(), blob: 'x'.repeat(1000000) };
  const H = harness({ org, multi: 900000 });
  assert.ok(Number(H.db['platform/rms8_org'].fields.parts.integerValue) > 1);
  const r = await H.call('dlg', body()); assert.equal(r.status, 200);
  const h = H.db['platform/rms8_org'].fields; const ver = h.ver.stringValue;
  assert.notEqual(ver, 'old1'); assert.equal(h.value.stringValue, ''); assert.deepEqual(Object.keys(h), ['parts', 'updatedAt', 'value', 'ver', 'cv']);
  const last = H.commits.find(c => c.writes.some(w => w.update.name.endsWith('/platform/rms8_org')));
  assert.deepEqual(last.writes[0].currentDocument.updateTime != null, true);
  const idxHead = H.commits.indexOf(last), idxChunks = H.commits.findIndex(c => c.writes.some(w => w.update.name.includes('rms8_org__' + ver + '_')));
  assert.ok(idxChunks >= 0 && idxChunks < idxHead, 'الأجزاء قبل الرأس');
  const o = H.readOrg(); assert.equal(o.budgetV.on, true); assert.equal(o.blob, org.blob);
  await new Promise(res => setTimeout(res, 20));
  assert.ok(Object.entries(H.db).filter(([k]) => k.startsWith('platform/rms8_org__old1_')).every(([, v]) => v.fields.chunk.stringValue === ''), 'الأجزاء القديمة فُرّغت');
  // جزء تالف
  const B = harness({ org, multi: 900000 }); delete B.db['platform/rms8_org__old1_1'];
  const rb = await B.call('dlg', body()); assert.equal(rb.status, 502); assert.equal(B.commits.length, 0);
  // تعارض مع أجزاء: الجديدة غير المعتمدة تُفرَّغ والقديمة تبقى
  let n = 0; const C = harness({ org, multi: 900000, onCommit: async (b, { db, tick }) => { if (b.writes.some(w => w.currentDocument && w.currentDocument.updateTime) && n++ === 0) db['platform/rms8_org'].updateTime = tick(); } });
  assert.equal((await C.call('dlg', body())).status, 200); assert.equal(C.fails(), 1);
  const vers = new Set(Object.keys(C.db).filter(k => /rms8_org__/.test(k)).map(k => k.split('__')[1].replace(/_\d+$/, '')));
  assert.equal(vers.size, 3, 'القديمة + المرفوضة (مفرّغة) + المعتمدة');
  assert.equal(C.readOrg().budgetV.on, true);
});

test('(3) المراجعة الأمنية: الموقوف ودور الفرع ومسؤول النظام 403، ودور الفرع ومسؤول النظام بلا أي قراءة', async () => {
  const H = harness();
  let r = await H.call('off', body()); assert.equal(r.status, 403, 'موقوف في org.users رغم أنه في القائمة'); assert.match(r.json.error, /لست مفوَّضًا/);
  const g0 = H.gets(); r = await H.call('bm', body()); assert.equal(r.status, 403, 'دور فرع'); r = await H.call('adm', body()); assert.equal(r.status, 403);
  assert.equal(H.gets(), g0, 'رفض بالدور قبل أي قراءة'); assert.equal(H.commits.length, 0);
});

test('(3) حماية الحصة: الفحص الأولي من نسخة مخزّنة 60 ثانية يرفض غير المفوَّض بلا قراءة، والكتابة دائمًا على قراءة طازجة', async () => {
  let t = Date.parse('2026-11-28T10:00:00Z'); const H = harness({ clock: () => t });
  assert.equal((await H.call('other', body())).status, 403); const g1 = H.gets(); assert.ok(g1 > 0, 'أول طلب يقرأ');
  for (let i = 0; i < 4; i++) assert.equal((await H.call('other', body())).status, 403);
  assert.equal(H.gets(), g1, 'الرفض من النسخة المخزّنة بلا قراءة');
  t += 61000; assert.equal((await H.call('other', body())).status, 403); assert.ok(H.gets() > g1, 'بعد 60 ثانية قراءة جديدة');
  const g2 = H.gets(); assert.equal((await H.call('dlg', body())).status, 200); assert.ok(H.gets() > g2, 'المفوَّض: قراءة طازجة قبل الكتابة');
});

test('(3) حماية الحصة: 5/دقيقة و60/يوم لكل مستخدم و300/يوم لكل منشأة (المحدِّد الحقيقي)', async () => {
  assert.deepEqual({ ...APS_LIMITS }, { ipMin: 60, userMin: 5, userDay: 60, tenantDay: 300, cacheMs: 60000 });
  let t = Date.parse('2026-11-28T00:00:00Z'); const L = createRateLimiter({ now: () => t });
  const H = harness({ rl: L.rateLimit, clock: () => t });
  const st = []; for (let i = 0; i < 6; i++) st.push((await H.call('dlg', body({ on: i % 2 === 0 }))).status);
  assert.deepEqual(st, [200, 200, 200, 200, 200, 429], 'السادس في الدقيقة نفسها');
  let n = 5; for (let m = 1; m < 30 && n < 61; m++) { t += 61000; for (let k = 0; k < 5 && n < 61; k++, n++) { const s = (await H.call('dlg', body({ on: n % 2 === 0 }))).status; if (n < 60) assert.notEqual(s, 429, 'الطلب ' + (n + 1)); else assert.equal(s, 429, 'الحادي والستون في اليوم'); } }
  // حد المنشأة على المحدِّد المركَّب فعلًا (hs[4]): مستخدمون مختلفون من المنشأة نفسها
  const tenLim = H.routes['/api/app-settings/flip'][5];
  const codes = []; for (let i = 0; i < 301; i++) { let c = 200; tenLim({ user: { tenant: 'x', email: 'u' + i + '@t.sa' } }, { setHeader() {}, status(x) { c = x; return { json() {} }; } }, () => {}); codes.push(c); }
  const other = []; tenLim({ user: { tenant: 'y', email: 'u0@t.sa' } }, { setHeader() {}, status(x) { other.push(x); return { json() {} }; } }, () => other.push(200)); assert.deepEqual(other, [200], 'منشأة أخرى مستقلة');
  assert.equal(codes.filter(c => c === 200).length, 300); assert.equal(codes[300], 429);
});

test('(3) المراجعة الأمنية: الالتزام طُبّق ثم انقطع الرد ⇒ نجاح بلا تفريغ والمستند سليم؛ لم يُطبَّق ⇒ 502 وتُفرَّغ الجديدة؛ تعذّر التحقق ⇒ 502 بلا تفريغ', async () => {
  const org = { ...BASE_ORG(), blob: 'x'.repeat(1000000) };
  // (أ) طُبّق ثم 503 في الرد — جزء واحد ومتعدد
  for (const multi of [0, 900000]) {
    const H = harness({ org: multi ? org : BASE_ORG(), multi, headFail: 'after' });
    const r = await H.call('dlg', body()); assert.equal(r.status, 200, 'multi=' + multi); assert.deepEqual(r.json, { ok: true, on: true });
    await new Promise(res => setTimeout(res, 20));
    const o = H.readOrg(); assert.equal(o.budgetV.on, true, 'المستند يُجمَّع JSON صالحًا بالقيمة الجديدة'); if (multi) assert.equal(o.blob.length, 1000000);
    assert.equal(audits(H.db).length, 1);
  }
  // (ب) لم يُطبَّق (انقطاع قبل الوصول) ⇒ 502، والرأس على القديمة سليمة، والجديدة مفرّغة
  { const H = harness({ org, multi: 900000, headFail: 'before' });
    const r = await H.call('dlg', body()); assert.equal(r.status, 502);
    const o = H.readOrg(); assert.equal(o.budgetV, undefined); assert.equal(o.blob.length, 1000000);
    assert.equal(H.db['platform/rms8_org'].fields.ver.stringValue, 'old1', 'الرأس لم يتغير');
    await new Promise(res => setTimeout(res, 30));   // التفريغ مؤجَّل ومحروس بإعادة قراءة الرأس
    const fresh = Object.entries(H.db).filter(([k]) => /rms8_org__/.test(k) && !k.includes('old1_'));
    assert.ok(fresh.length > 0 && fresh.every(([, v]) => v.fields.chunk.stringValue === ''), 'أجزاء غير معتمدة فُرّغت'); }
  // (ج) طُبّق وتعذّرت إعادة القراءة ⇒ 502 «تعذّر التأكد» ولا تفريغ — المستند يبقى سليمًا بالقيمة الجديدة
  { const H = harness({ org, multi: 900000, headFail: 'after-noverify' });
    const r = await H.call('dlg', body()); assert.equal(r.status, 502); assert.match(r.json.error, /تعذّر التأكد/);
    const o = H.readOrg(); assert.equal(o.budgetV.on, true, 'لم تُفرَّغ أجزاء يشير إليها الرأس'); assert.equal(o.blob.length, 1000000); }
});

test('(3) المراجعة الأمنية 2: التزام متأخر يصل بعد قراءة التحقق ⇒ لا تفريغ لأجزاء صار الرأس يشير إليها، والمستند سليم بالقيمة الجديدة', async () => {
  const org = { ...BASE_ORG(), blob: 'x'.repeat(1000000) };
  const H = harness({ org, multi: 900000, headFail: 'late' });
  const r = await H.call('dlg', body()); assert.equal(r.status, 502, 'لم يُرَ مطبّقًا وقت التحقق');
  await new Promise(res => setTimeout(res, 40));
  const h = H.db['platform/rms8_org'].fields; assert.notEqual(h.ver.stringValue, 'old1', 'الالتزام المتأخر حوّل الرأس');
  const o = H.readOrg(); assert.equal(o.budgetV.on, true, 'يُجمَّع JSON صالحًا بالقيمة الجديدة'); assert.equal(o.blob.length, 1000000);
  assert.ok(Object.entries(H.db).filter(([k]) => k.startsWith('platform/rms8_org__' + h.ver.stringValue + '_')).every(([, v]) => v.fields.chunk.stringValue.length > 0), 'أجزاء النسخة المعتمدة لم تُفرَّغ');
});

test('(3) المراجعة الأمنية 2: غير المؤهلين بالدور لا يستهلكون حصة المنشأة اليومية — المفوَّض يبقى قادرًا', async () => {
  let t = Date.parse('2026-11-28T00:00:00Z'); const L = createRateLimiter({ now: () => t });
  const H = harness({ rl: L.rateLimit, clock: () => t });
  for (let i = 0; i < 320; i++) { if (i % 50 === 49) t += 61000; const s = (await H.call(i % 2 ? 'bm' : 'adm', body())).status; assert.equal(s, 403, 'رفض بالدور ' + i); }
  assert.equal(H.gets(), 0, 'بلا قراءة');
  assert.equal((await H.call('dlg', body())).status, 200, 'حصة المنشأة لم تُستهلك');
});
