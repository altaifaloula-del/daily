// v56.294 — فاتورة م2 (G2): عدّاد جهاز الإصدار وسلسلته محفوظان على الخادم في معاملة Firestore (server-zatca-chain.js)
// خادم Firestore REST وهمي في الذاكرة — بيانات اصطناعية فقط، بلا شبكة. الوحدة مطفأة: لا مسار إلا بـ ZATCA_CHAIN=1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeChainStore, mountZatcaChain, chainEnabled, EGS_RE } from '../server-zatca-chain.js';
import { FIRST_PIH } from '../zatca/invoice.js';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const T0 = { id: 'default', projectId: 'demo-prod', sa: { client_email: 'ops@demo-prod.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'demo-prod' } };
const U = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const R = { env: 'simulation', egs: 'br1' }, HP = 'zatca_chain/simulation_br1', DP = (n) => 'zatca_chain_docs/simulation_br1__' + U(n);
const X = (n) => '<?xml version="1.0" encoding="UTF-8"?><Invoice>' + n + '</Invoice>';
const H = (n) => crypto.createHash('sha256').update('doc-' + n).digest('base64');

/** Firestore وهمي يحترم currentDocument.exists ويحاكي تزاحمًا اختياريًا */
function fakeDb({ abortFirst = 0 } = {}) {
  const db = {}; let aborts = abortFirst; const commits = [];
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  const fetchImpl = async (u, i = {}) => {
    if (u.includes('oauth2')) return ok({ access_token: 'AT', expires_in: 3600 });
    if (u.endsWith(':beginTransaction')) return ok({ transaction: 'TX' });
    if (u.endsWith(':rollback')) return ok({});
    if (u.endsWith(':runQuery')) { const q = JSON.parse(i.body).structuredQuery; const fs = q.where.compositeFilter.filters.map(f => f.fieldFilter);
      const docs = Object.entries(db).filter(([k]) => k.startsWith(q.from[0].collectionId + '/')).filter(([, d]) => fs.every(f => (d.fields[f.field.fieldPath] || {}).stringValue === f.value.stringValue));
      return ok(docs.map(([k, d]) => ({ document: { name: 'x/documents/' + k, fields: d.fields } }))); }
    if (u.endsWith(':commit')) { const b = JSON.parse(i.body); commits.push(b);
      if (aborts > 0) { aborts--; return { ok: false, status: 409, json: async () => ({ error: { status: 'ABORTED' } }) }; }
      for (const w of b.writes) { const k = (w.update ? w.update.name : w.delete).split('/documents/')[1]; const p = w.currentDocument;
        if (p && p.exists === false && db[k]) return { ok: false, status: 409, json: async () => ({ error: { status: 'ALREADY_EXISTS' } }) };
        if (p && p.exists === true && !db[k]) return { ok: false, status: 404, json: async () => ({ error: { status: 'NOT_FOUND' } }) }; }
      for (const w of b.writes) { if (w.delete) { delete db[w.delete.split('/documents/')[1]]; continue; }
        const k = w.update.name.split('/documents/')[1]; db[k] = w.updateMask ? { fields: { ...(db[k] || {}).fields, ...w.update.fields } } : { fields: { ...w.update.fields } }; }
      return ok({}); }
    const k = decodeURIComponent(u.split('/documents/')[1] || '').split('?')[0]; reads.push(k);
    return db[k] ? ok(db[k]) : { ok: false, status: 404, json: async () => ({}) };
  };
  const reads = []; const F = (k) => { const d = db[k]; if (!d) return null; const o = {}; Object.entries(d.fields).forEach(([n, f]) => { o[n] = f.stringValue ?? (f.integerValue != null ? Number(f.integerValue) : f.booleanValue); }); return o; };
  return { db, fetchImpl, F, commits, reads };
}

test('مطفأ افتراضيًا: لا يُركَّب أي مسار إلا بـ ZATCA_CHAIN=1 حرفيًا', () => {
  assert.equal(chainEnabled({}), false); assert.equal(chainEnabled({ ZATCA_CHAIN: 'true' }), false); assert.equal(chainEnabled({ ZATCA_CHAIN: '1' }), true);
  const routes = []; const app = { get: (p) => routes.push(p), post: (p) => routes.push(p) };
  assert.equal(mountZatcaChain(app, { env: {}, requireMember: () => {}, T: { byId: () => T0, def: T0 } }), false);
  assert.deepEqual(routes, []);
  assert.equal(mountZatcaChain(app, { env: { ZATCA_CHAIN: '1' }, requireMember: () => {}, T: { byId: () => T0, def: T0 } }), true);
  assert.deepEqual(routes, ['/api/zatca/chain/queue'], 'قراءة الطابور فقط — لا حجز ولا ختم ولا نتيجة من المتصفح');
});

test('الحجز والختم على الخادم: العداد يتزايد والتجزئة السابقة تنتقل، في معاملة', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-15T10:00:00.000Z' }); await S.init(T0, R);
  const a = await S.reserve(T0, R, U(1));
  assert.deepEqual([a.icv, a.pih, a.existing], [1, FIRST_PIH, false]);
  assert.equal(f.F(HP).open, U(1));
  await S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified', xml: X(1) });
  assert.deepEqual([f.F(HP).pih, f.F(HP).open], [H(1), '']);
  const d = f.F(DP(1));
  assert.equal(d.state, 'queued'); assert.equal(d.sealedAt, '2026-12-15T10:00:00.000Z', 'وقت الختم من الخادم لا من المتصفح');
  const b = await S.reserve(T0, R, U(2));
  assert.deepEqual([b.icv, b.pih], [2, H(1)]);
});

test('لا حجز جديد قبل ختم السابق، وإعادة طلب المستند نفسه تعيد رقمه', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl }); await S.init(T0, R);
  await S.reserve(T0, R, U(1));
  await assert.rejects(S.reserve(T0, R, U(2)), /pending-seal/);
  const again = await S.reserve(T0, R, U(1));
  assert.deepEqual([again.icv, again.existing], [1, true]);
  assert.equal(f.F(HP).icv, 1);
});

test('التزاحم: المعاملة تُعاد ولا يتكرر الرقم', async () => {
  const f = fakeDb({ abortFirst: 2 }); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  f.db[HP] = { fields: { chain: { stringValue: 'simulation_br1' }, icv: { integerValue: '0' }, pih: { stringValue: FIRST_PIH }, open: { stringValue: '' } } };
  const a = await S.reserve(T0, R, U(1));
  assert.equal(a.icv, 1); assert.equal(f.commits.length, 3, 'محاولتان مُجهَضتان ثم النجاح'); assert.equal(f.F(HP).icv, 1);
});

test('النتيجة: المرفوض نهائي ويبقى في السلسلة، وخطأ الشبكة يبقيه في الطابور', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-15T10:00:00.000Z' }); await S.init(T0, R);
  await S.reserve(T0, R, U(1)); await S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified', xml: X(1) });
  await S.result(T0, R, U(1), 'NETWORK');
  assert.equal(f.F(DP(1)).state, 'queued'); assert.equal(f.F(DP(1)).tries, 1);
  await S.result(T0, R, U(1), 'REJECTED');
  await assert.rejects(S.result(T0, R, U(1), 'REPORTED'), /final/);
  const n = await S.reserve(T0, R, U(2)); assert.deepEqual([n.icv, n.pih], [2, H(1)]);
});

test('إلغاء مسودة لم تُختم يعيد العداد؛ المختوم لا يُلغى', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl }); await S.init(T0, R);
  await S.reserve(T0, R, U(1)); await S.release(T0, R, U(1));
  assert.equal(f.F(HP).icv, 0); assert.equal(f.F(DP(1)), null);
  const v = f.F('zatca_chain_void/simulation_br1__' + U(1) + '__1'); assert.equal(v.icv, 1, 'أثر تدقيق للمسودة الملغاة');
  await S.reserve(T0, R, U(2)); await S.seal(T0, R, U(2), { hash: H(2), kind: 'simplified', xml: X(1) });
  await assert.rejects(S.release(T0, R, U(2)), /sealed/);
});

test('الطابور: تنبيه 20 ساعة للمبسّطة، والضريبية في «بانتظار الاعتماد»', async () => {
  const f = fakeDb(); let t = '2026-12-15T00:00:00.000Z'; const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => t }); await S.init(T0, R);
  await S.reserve(T0, R, U(1)); await S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified', xml: X(1) });
  await S.reserve(T0, R, U(2)); await S.seal(T0, R, U(2), { hash: H(2), kind: 'standard', xml: X(1) });
  t = '2026-12-15T21:00:00.000Z';
  const q = await S.queue(T0, R);
  assert.deepEqual(q.alerts.map(x => x.uuid), [U(1)]); assert.deepEqual(q.awaitingClearance.map(x => x.uuid), [U(2)]);
});

test('مدخلات فاسدة تُرفض قبل أي كتابة', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl }); await S.init(T0, R);
  for (const bad of ['', 'a/b', '../x', 'x'.repeat(41), '__proto__ x']) { assert.equal(EGS_RE.test(bad), false); await assert.rejects(S.reserve(T0, { env: 'simulation', egs: bad }, U(1)), /bad-egs/); }
  await assert.rejects(S.reserve(T0, { env: 'prod', egs: 'br1' }, U(1)), /bad-env/);
  const n0 = f.reads.length;
  for (const bad of ['__proto__', 'a/../../platform/admins', U(1) + '/x', U(1) + '?y']) {
    await assert.rejects(S.reserve(T0, R, bad), /bad-uuid/); await assert.rejects(S.seal(T0, R, bad, { hash: H(1), kind: 'simplified', xml: X(1) }), /bad-uuid|bad-hash/);
    await assert.rejects(S.result(T0, R, bad, 'REPORTED'), /bad-uuid/); await assert.rejects(S.release(T0, R, bad), /bad-uuid/); }
  assert.equal(f.reads.length, n0, 'المعرّف الفاسد يُرفض قبل أي قراءة');
  await S.reserve(T0, R, U(1));
  await assert.rejects(S.seal(T0, R, U(1), { hash: 'not base64!', kind: 'simplified', xml: X(1) }), /bad-hash/);
  await assert.rejects(S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified' }), /bad-xml/);
  assert.equal(f.F(HP).open, U(1), 'الحجز باقٍ بلا ختم');
});

test('مسار الطابور: للأدوار المفوَّضة فقط، ومنشأة بلا حساب خدمة ⇒ 409', async () => {
  const f = fakeDb(); const routes = {};
  const app = { get: (p, ...h) => (routes[p] = h), post: () => {} };
  const users = { owner: { email: 'o@x.sa', role: 'system_admin', tenant: 'default' }, cash: { email: 'c@x.sa', role: 'cashier', tenant: 'default' } };
  const requireMember = (req, res, next) => { req.user = users[req.who]; next(); };
  let tenant = T0;
  mountZatcaChain(app, { env: { ZATCA_CHAIN: '1' }, requireMember, T: { byId: () => tenant, def: tenant }, fetchImpl: f.fetchImpl });
  await makeChainStore({ fetchImpl: f.fetchImpl }).init(T0, R);
  const call = async (who, egs, env = 'simulation') => { const out = { status: 200 }; const req = { who, query: { egs, env } };
    const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/zatca/chain/queue']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  assert.equal((await call('cash', 'br1')).status, 403);
  assert.equal((await call('owner', 'a/b')).status, 400);
  assert.equal((await call('owner', 'br1', 'core')).status, 400);
  const ok = await call('owner', 'br1'); assert.equal(ok.status, 200); assert.deepEqual(ok.json.pending, []);
  tenant = { ...T0, sa: null }; assert.equal((await call('owner', 'br1')).status, 409);
});

test('مراجعة مستقلة: لا تصفير صامت — بلا تهيئة لا حجز، والتهيئة مرة واحدة', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  await assert.rejects(S.reserve(T0, R, U(1)), /no-chain/);
  await S.init(T0, R, { icv: 41, pih: H(40) });
  await assert.rejects(S.init(T0, R), /exists/);
  const a = await S.reserve(T0, R, U(1)); assert.deepEqual([a.icv, a.pih], [42, H(40)], 'نقل جهاز قائم يكمل من عدّاده');
  f.db[HP].fields.icv = { stringValue: 'x' };
  await assert.rejects(S.reserve(T0, R, U(2)), /no-chain/, 'رأس تالف لا يُصفَّر');
});

test('مراجعة مستقلة: سلسلة لكل بيئة — المحاكاة لا تشارك عداد غيرها', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  const SB = { env: 'sandbox', egs: 'br1' };
  await S.init(T0, R); await S.init(T0, SB);
  await S.reserve(T0, R, U(1)); await S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified', xml: X(1) });
  const b = await S.reserve(T0, SB, U(2)); assert.deepEqual([b.icv, b.pih], [1, FIRST_PIH]);
});

test('مراجعة مستقلة: الختم آمن للإعادة، والنص الموقّع محفوظ لإعادة الإرسال كما هو', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl }); await S.init(T0, R);
  await S.reserve(T0, R, U(1));
  assert.equal(await S.openDraft(T0, R), U(1), 'استعادة المسودة المفتوحة بعد انقطاع');
  await S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified', xml: X(1) });
  const again = await S.seal(T0, R, U(1), { hash: H(1), kind: 'simplified', xml: X(1) });
  assert.equal(again.existing, true);
  await assert.rejects(S.seal(T0, R, U(1), { hash: H(9), kind: 'simplified', xml: X(9) }), /sealed/);
  assert.equal((await S.signed(T0, R, U(1))).xml, X(1));
  assert.equal(await S.openDraft(T0, R), '');
});

test('مراجعة مستقلة: الطابور يُعلم صراحةً إن تجاوز 500 ولا يعيد النص الموقّع', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-15T00:00:00.000Z' });
  for (let i = 1; i <= 501; i++) f.db['zatca_chain_docs/simulation_br1__' + U(i)] = { fields: { chain: { stringValue: 'simulation_br1' }, uuid: { stringValue: U(i) }, state: { stringValue: 'queued' }, kind: { stringValue: 'simplified' }, icv: { integerValue: String(i) }, sealedAt: { stringValue: '2026-12-14T00:00:00.000Z' }, xml: { stringValue: X(i) } } };
  const q = await S.queue(T0, R);
  assert.equal(q.truncated, true); assert.equal(q.pending.length, 500); assert.equal(q.overdue.length, 500);
  assert.equal(JSON.stringify(q).includes('<Invoice>'), false);
});
