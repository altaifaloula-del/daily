// v56.273 — فاتورة م2 (G2): عدّاد جهاز الإصدار وسلسلته محفوظان على الخادم في معاملة Firestore (server-zatca-chain.js)
// خادم Firestore REST وهمي في الذاكرة — بيانات اصطناعية فقط، بلا شبكة. الوحدة مطفأة: لا مسار إلا بـ ZATCA_CHAIN=1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { makeChainStore, mountZatcaChain, chainEnabled, EGS_RE } from '../server-zatca-chain.js';
import { FIRST_PIH } from '../zatca/invoice.js';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const T0 = { id: 'default', projectId: 'demo-prod', sa: { client_email: 'ops@demo-prod.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'demo-prod' } };
const U = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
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
    const k = decodeURIComponent(u.split('/documents/')[1] || '').split('?')[0];
    return db[k] ? ok(db[k]) : { ok: false, status: 404, json: async () => ({}) };
  };
  const F = (k) => { const d = db[k]; if (!d) return null; const o = {}; Object.entries(d.fields).forEach(([n, f]) => { o[n] = f.stringValue ?? (f.integerValue != null ? Number(f.integerValue) : f.booleanValue); }); return o; };
  return { db, fetchImpl, F, commits };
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
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-15T10:00:00.000Z' });
  const a = await S.reserve(T0, 'br1', U(1));
  assert.deepEqual([a.icv, a.pih, a.existing], [1, FIRST_PIH, false]);
  assert.equal(f.F('zatca_chain/br1').open, U(1));
  await S.seal(T0, 'br1', U(1), { hash: H(1), kind: 'simplified' });
  assert.deepEqual([f.F('zatca_chain/br1').pih, f.F('zatca_chain/br1').open], [H(1), '']);
  const d = f.F('zatca_chain_docs/br1_' + U(1));
  assert.equal(d.state, 'queued'); assert.equal(d.sealedAt, '2026-12-15T10:00:00.000Z', 'وقت الختم من الخادم لا من المتصفح');
  const b = await S.reserve(T0, 'br1', U(2));
  assert.deepEqual([b.icv, b.pih], [2, H(1)]);
});

test('لا حجز جديد قبل ختم السابق، وإعادة طلب المستند نفسه تعيد رقمه', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  await S.reserve(T0, 'br1', U(1));
  await assert.rejects(S.reserve(T0, 'br1', U(2)), /pending-seal/);
  const again = await S.reserve(T0, 'br1', U(1));
  assert.deepEqual([again.icv, again.existing], [1, true]);
  assert.equal(f.F('zatca_chain/br1').icv, 1);
});

test('التزاحم: المعاملة تُعاد ولا يتكرر الرقم', async () => {
  const f = fakeDb({ abortFirst: 2 }); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  const a = await S.reserve(T0, 'br1', U(1));
  assert.equal(a.icv, 1); assert.equal(f.commits.length, 3); assert.equal(f.F('zatca_chain/br1').icv, 1);
});

test('النتيجة: المرفوض نهائي ويبقى في السلسلة، وخطأ الشبكة يبقيه في الطابور', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-15T10:00:00.000Z' });
  await S.reserve(T0, 'br1', U(1)); await S.seal(T0, 'br1', U(1), { hash: H(1), kind: 'simplified' });
  await S.result(T0, 'br1', U(1), 'NETWORK');
  assert.equal(f.F('zatca_chain_docs/br1_' + U(1)).state, 'queued'); assert.equal(f.F('zatca_chain_docs/br1_' + U(1)).tries, 1);
  await S.result(T0, 'br1', U(1), 'REJECTED');
  await assert.rejects(S.result(T0, 'br1', U(1), 'REPORTED'), /final/);
  const n = await S.reserve(T0, 'br1', U(2)); assert.deepEqual([n.icv, n.pih], [2, H(1)]);
});

test('إلغاء مسودة لم تُختم يعيد العداد؛ المختوم لا يُلغى', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  await S.reserve(T0, 'br1', U(1)); await S.release(T0, 'br1', U(1));
  assert.equal(f.F('zatca_chain/br1').icv, 0); assert.equal(f.F('zatca_chain_docs/br1_' + U(1)), null);
  await S.reserve(T0, 'br1', U(2)); await S.seal(T0, 'br1', U(2), { hash: H(2), kind: 'simplified' });
  await assert.rejects(S.release(T0, 'br1', U(2)), /sealed/);
});

test('الطابور: تنبيه 20 ساعة للمبسّطة، والضريبية في «بانتظار الاعتماد»', async () => {
  const f = fakeDb(); let t = '2026-12-15T00:00:00.000Z'; const S = makeChainStore({ fetchImpl: f.fetchImpl, now: () => t });
  await S.reserve(T0, 'br1', U(1)); await S.seal(T0, 'br1', U(1), { hash: H(1), kind: 'simplified' });
  await S.reserve(T0, 'br1', U(2)); await S.seal(T0, 'br1', U(2), { hash: H(2), kind: 'standard' });
  t = '2026-12-15T21:00:00.000Z';
  const q = await S.queue(T0, 'br1');
  assert.deepEqual(q.alerts.map(x => x.uuid), [U(1)]); assert.deepEqual(q.awaitingClearance.map(x => x.uuid), [U(2)]);
});

test('مدخلات فاسدة تُرفض قبل أي كتابة', async () => {
  const f = fakeDb(); const S = makeChainStore({ fetchImpl: f.fetchImpl });
  for (const bad of ['', 'a/b', '../x', 'x'.repeat(41), '__proto__ x']) { assert.equal(EGS_RE.test(bad), false); await assert.rejects(S.reserve(T0, bad, U(1)), /bad-egs/); }
  await assert.rejects(S.reserve(T0, 'br1', '__proto__'), /bad-uuid/);
  await S.reserve(T0, 'br1', U(1));
  await assert.rejects(S.seal(T0, 'br1', U(1), { hash: 'not base64!', kind: 'simplified' }), /bad-hash/);
  assert.equal(f.F('zatca_chain/br1').open, U(1), 'الحجز باقٍ بلا ختم');
});

test('مسار الطابور: للأدوار المفوَّضة فقط، ومنشأة بلا حساب خدمة ⇒ 409', async () => {
  const f = fakeDb(); const routes = {};
  const app = { get: (p, ...h) => (routes[p] = h), post: () => {} };
  const users = { owner: { email: 'o@x.sa', role: 'system_admin', tenant: 'default' }, cash: { email: 'c@x.sa', role: 'cashier', tenant: 'default' } };
  const requireMember = (req, res, next) => { req.user = users[req.who]; next(); };
  let tenant = T0;
  mountZatcaChain(app, { env: { ZATCA_CHAIN: '1' }, requireMember, T: { byId: () => tenant, def: tenant }, fetchImpl: f.fetchImpl });
  const call = async (who, egs) => { const out = { status: 200 }; const req = { who, query: { egs } };
    const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes['/api/zatca/chain/queue']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  assert.equal((await call('cash', 'br1')).status, 403);
  assert.equal((await call('owner', 'a/b')).status, 400);
  const ok = await call('owner', 'br1'); assert.equal(ok.status, 200); assert.deepEqual(ok.json.pending, []);
  tenant = { ...T0, sa: null }; assert.equal((await call('owner', 'br1')).status, 409);
});
