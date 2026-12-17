// v56.329 — فاتورة م2 (G3): مسار إصدار الفواتير على الخادم (server-zatca-issue.js) — محاكاة فقط، بيانات اصطناعية، بلا شبكة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { makeChainStore } from '../server-zatca-chain.js';
import { makeIssuer, mountZatcaIssue, issueEnabled, outcomeOf, alertOf, inputDigest, ksaStamp, ISSUE_ENVS, MAX_LINES } from '../server-zatca-issue.js';
import { generateEgsKeys } from '../zatca/csr.js';
import { seal } from '../zatca/vault.js';

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });
const T0 = { id: 'default', projectId: 'demo-prod', sa: { client_email: 'ops@demo-prod.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), project_id: 'demo-prod' } };
const CERT = JSON.parse(fs.readFileSync(new URL('./fixtures/zatca-sandbox-cert.json', import.meta.url), 'utf8')).certificate;
const VAULT = { secret: 'k'.repeat(40), tenant: 'default' };
const U = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const K = generateEgsKeys();
const egsRec = (env = 'simulation', x = {}) => ({ env, egsId: 'br1', icv: 0, vault: seal({ privateKeyPem: K.privateKeyPem, production: { token: Buffer.from(CERT).toString('base64'), secret: 's' } }, 'egs|' + env + '|br1', VAULT), ...x });
const ORG = (x = {}) => ({ einvCfg: { name: 'منشأة اختبار', vat: '399999999900003', crn: '1010010000', address: { building: '1234', street: 'شارع', district: 'حي', city: 'الرياض', postal: '12345' } }, zatcaEgs: { b1: { simulation: egsRec(), sandbox: egsRec('sandbox') } }, ...x });
const CLEARED_XML = '<?xml version="1.0" encoding="UTF-8"?><Invoice><cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">WkFUQ0EtU1RBTVBFRC1RUg==</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference></Invoice>';
const SIMP = { kind: 'simplified', doc: 'invoice', id: 'INV-1', lines: [{ name: 'صنف', qty: 2, price: 10 }], payment: 'cash' };
const STD = { kind: 'standard', doc: 'invoice', id: 'INV-2', lines: [{ name: 'صنف', qty: 1, price: 100 }], payment: 'transfer', buyer: { name: 'مشترٍ', vat: '399999999800003', address: { building: '5678', street: 'ش', district: 'ح', city: 'جدة', postal: '22222' } } };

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


/** منصة «فاتورة» وهمية: ترد بحسب السيناريو وتسجل ما أُرسل */
function fakeZatca(mode = 'ok') {
  const sent = []; let m = mode;
  const reply = (kind) => async (env, auth, inv) => { sent.push({ env, kind, uuid: inv.uuid, hash: inv.hash, xml: inv.xml });
    if (m === 'down') throw new Error('ECONNRESET');
    if (m === '500') return { status: 500, ok: false, json: null };
    if (m === '401') return { status: 401, ok: false, json: null };
    if (m === 'reject') return { status: 400, ok: false, json: { [kind === 'r' ? 'reportingStatus' : 'clearanceStatus']: kind === 'r' ? 'NOT_REPORTED' : 'NOT_CLEARED', validationResults: { errorMessages: [{ type: 'ERROR', code: 'BR-KSA-XX', message: 'synthetic' }] } } };
    return { status: 200, ok: true, json: kind === 'r' ? { reportingStatus: 'REPORTED' } : { clearanceStatus: 'CLEARED', clearedInvoice: Buffer.from(CLEARED_XML).toString('base64') } }; };
  return { api: { reportInvoice: reply('r'), clearInvoice: reply('c') }, sent, set: (x) => { m = x; } };
}
function setup({ org = ORG(), mode } = {}) {
  const f = fakeDb(); const z = fakeZatca(mode); let O = org;
  const store = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-16T10:00:00.000Z' });
  const I = makeIssuer({ store, loadOrg: async () => O, vaultOf: () => VAULT, api: z.api, now: () => '2026-12-16T10:00:00.000Z' });
  return { f, z, I, store, setOrg: (o) => { O = o; } };
}

test('مطفأ افتراضيًا: لا مسار إلا بـ ZATCA_ISSUE=1 مع ZATCA_CHAIN=1، والإنتاج ليس من بيئاته', () => {
  assert.equal(issueEnabled({}), false); assert.equal(issueEnabled({ ZATCA_ISSUE: '1' }), false); assert.equal(issueEnabled({ ZATCA_ISSUE: '1', ZATCA_CHAIN: '1' }), true);
  const routes = []; const app = { post: (p) => routes.push(p), get: (p) => routes.push(p) };
  assert.equal(mountZatcaIssue(app, { env: { ZATCA_CHAIN: '1' } }), false); assert.deepEqual(routes, []);
  assert.deepEqual(ISSUE_ENVS, ['sandbox', 'simulation']);
});

test('الإنتاج مرفوض حتى لو وُجد له جهاز', async () => {
  const { I } = setup({ org: ORG({ zatcaEgs: { b1: { production: egsRec('production') } } }) });
  await assert.rejects(I.issue(T0, { env: 'production', branchId: 'b1', uuid: U(1), doc: SIMP }), (e) => e.code === 'env');
  await assert.rejects(I.initChain(T0, { env: 'production', branchId: 'b1' }), (e) => e.code === 'env');
});

test('مبسّطة: حجز ← توقيع ← ختم ← إبلاغ، وتُسلَّم، والعداد يتقدم والتجزئة تنتقل', async () => {
  const { I, z, f } = setup();
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.deepEqual([a.icv, a.state, a.deliverable], [1, 'reported', true]); assert.ok(a.qr.length > 50);
  assert.equal(z.sent[0].kind, 'r'); assert.equal(z.sent[0].env, 'simulation');
  assert.ok(z.sent[0].xml.includes('<cbc:IssueDate>2026-12-16</cbc:IssueDate><cbc:IssueTime>13:00:00</cbc:IssueTime>'), 'توقيت الرياض');
  const b = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: { ...SIMP, id: 'INV-3' } });
  assert.equal(b.icv, 2);
  assert.ok(z.sent[1].xml.includes(a.hash), 'PIH للثانية = تجزئة الأولى');
  assert.equal(f.F('zatca_chain/simulation_br1').icv, 2);
});

test('ضريبية: اعتماد قبل التسليم؛ المرفوضة لا تُسلَّم والبديلة برقم جديد', async () => {
  const { I, z } = setup();
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: STD });
  assert.deepEqual([a.state, a.deliverable, a.clearedXml, a.qr], ['cleared', true, CLEARED_XML, 'WkFUQ0EtU1RBTVBFRC1RUg==']); assert.equal(z.sent[0].kind, 'c');
  const again = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: STD });
  assert.equal(again.qr, 'WkFUQ0EtU1RBTVBFRC1RUg==', 'المحفوظ هو نص المنصة المختوم');
  z.set('reject');
  const r = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: { ...STD, id: 'INV-9' } });
  assert.deepEqual([r.state, r.deliverable, r.icv, r.qr], ['rejected', false, 2, '']); assert.equal(r.messages[0].code, 'BR-KSA-XX');
  z.set('ok');
  const n = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(3), doc: { ...STD, id: 'INV-9b' } });
  assert.equal(n.icv, 3, 'الرفض لا يعيد الرقم');
});

test('انقطاع المنصة: المبسّطة تُسلَّم وتبقى في الطابور، وإعادة الطلب بالمعرّف نفسه ترسل النص نفسه', async () => {
  const { I, z, store } = setup({ mode: 'down' });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.deepEqual([a.state, a.deliverable], ['queued', true]);
  z.set('500');
  const b = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.equal(b.state, 'queued');
  z.set('ok');
  const c = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.deepEqual([c.state, c.icv, c.existing], ['reported', 1, true]);
  assert.equal(new Set(z.sent.map(s => s.xml)).size, 1, 'النص الموقّع نفسه في كل محاولة');
  const d = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.equal(z.sent.length, 3, 'المقبول لا يُرسل ثانية'); assert.equal(d.state, 'reported');
  assert.equal((await store.queue(T0, { env: 'simulation', egs: 'br1' })).pending.length, 0);
});

test('المعرّف نفسه بمحتوى مختلف مرفوض', async () => {
  const { I } = setup();
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: { ...SIMP, lines: [{ name: 'صنف', qty: 3, price: 10 }] } }), (e) => e.code === 'uuid-reused');
});

test('بيانات البائع والجهاز من قاعدة المنشأة، والنواقص تُرفض قبل أي حجز', async () => {
  const { I, f, setOrg } = setup();
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b9', uuid: U(1), doc: SIMP }), (e) => e.code === 'no-egs');
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: { ...SIMP, doc: 'credit' } }), (e) => e.code === 'doc' && /المرجع/.test(e.message));
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: 'x', doc: SIMP }), (e) => e.code === 'uuid');
  setOrg(ORG({ einvCfg: { name: 'م', vat: '1' } }));
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP }), (e) => e.code === 'seller');
  assert.equal(f.F('zatca_chain/simulation_br1').icv, 0, 'لا حجز');
});

test('التهيئة مرة واحدة: لا تُصفَّر سلسلة قائمة', async () => {
  const s2 = setup(); await s2.I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  await assert.rejects(s2.I.initChain(T0, { env: 'simulation', branchId: 'b1' }), /exists/);
});

test('ترجمة رد المنصة ووقت الرياض وبصمة المدخلات', () => {
  assert.equal(outcomeOf({ ok: true, status: 200, json: { reportingStatus: 'REPORTED' } }, 'simplified'), 'REPORTED');
  assert.equal(outcomeOf({ ok: true, status: 202, json: { reportingStatus: 'REPORTED' } }, 'simplified'), 'REPORTED');
  assert.equal(outcomeOf({ ok: false, status: 400, json: {} }, 'standard'), 'REJECTED');
  for (const r of [null, { ok: false, status: 401 }, { ok: false, status: 429 }, { ok: false, status: 503 }]) assert.equal(outcomeOf(r, 'simplified'), 'NETWORK');
  assert.deepEqual(ksaStamp('2026-12-16T22:30:00.000Z'), { issueDate: '2026-12-17', issueTime: '01:30:00' });
  assert.equal(inputDigest({ id: 'a', kind: 'simplified', extra: 1 }), inputDigest({ kind: 'simplified', id: 'a' }));
  assert.notEqual(inputDigest({ id: 'a', deliveryDate: '2026-12-01' }), inputDigest({ id: 'a', deliveryDate: '2026-12-02' }));
  assert.deepEqual([alertOf({ status: 401 }), alertOf({ status: 303 }), alertOf({ status: 500 }), alertOf(null)], ['csid', 'clearance-off', '', '']);
});

test('المسار: للمفوَّضين فقط، ويرد بالخطأ المفهوم', async () => {
  const { I } = setup(); const routes = {};
  const app = { post: (p, ...h) => (routes[p] = h), get: (p, ...h) => (routes[p] = h) };
  const users = { owner: { email: 'o@x.sa', role: 'system_admin', tenant: 'default' }, cash: { email: 'c@x.sa', role: 'cashier', tenant: 'default' } };
  const requireMember = (req, res, next) => { req.user = users[req.who]; next(); };
  mountZatcaIssue(app, { env: { ZATCA_ISSUE: '1', ZATCA_CHAIN: '1' }, requireMember, T: { byId: () => T0, def: T0 }, issuer: I, log: { log() {}, error() {} } });
  const call = async (p, who, body) => { const out = { status: 200 }; const req = { who, body };
    const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes[p]) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  assert.equal((await call('/api/zatca/issue', 'cash', { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP })).status, 403);
  assert.equal((await call('/api/zatca/chain/init', 'owner', { env: 'simulation', branchId: 'b1' })).status, 200);
  const ok = await call('/api/zatca/issue', 'owner', { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.equal(ok.status, 200); assert.equal(ok.json.state, 'reported');
  const bad = await call('/api/zatca/issue', 'owner', { env: 'production', branchId: 'b1', uuid: U(2), doc: SIMP });
  assert.equal(bad.status, 400); assert.equal(bad.json.code, 'env');
});

test('مراجعة مستقلة: طلب ضخم يُرفض قبل الحجز ولا يقفل الجهاز', async () => {
  const { I, f } = setup(); await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const big = { ...SIMP, lines: Array.from({ length: 1000 }, (_, i) => ({ name: 'صنف ' + i, qty: 1, price: 1 })) };
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: big }), (e) => e.code === 'doc' && new RegExp(String(MAX_LINES)).test(e.message));
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: { ...SIMP, lines: [{ name: 'x'.repeat(201), qty: 1, price: 1 }] } }), (e) => e.code === 'doc');
  assert.equal(f.F('zatca_chain/simulation_br1').icv, 0);
  const ok = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: SIMP }); assert.equal(ok.icv, 1);
});

test('مراجعة مستقلة: فشل التوقيع بعد الحجز يلغي المسودة بأثر تدقيق ولا يقفل الجهاز', async () => {
  const bad = ORG(); bad.zatcaEgs.b1.simulation = egsRec('simulation'); 
  const { I, f, setOrg } = setup(); await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  // أسرار بشهادة تالفة: يفك المفتاح لكن certFromToken/التوقيع يفشل
  const broken = ORG(); broken.zatcaEgs.b1.simulation = { env: 'simulation', egsId: 'br1', icv: 0, vault: seal({ privateKeyPem: K.privateKeyPem, production: { token: Buffer.from('not a cert').toString('base64'), secret: 's' } }, 'egs|simulation|br1', VAULT) };
  setOrg(broken);
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP }));
  assert.deepEqual([f.F('zatca_chain/simulation_br1').icv, f.F('zatca_chain/simulation_br1').open], [0, '']);
  assert.ok(f.F('zatca_chain_void/simulation_br1__' + U(1) + '__1'));
  setOrg(bad);
  const ok = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: SIMP }); assert.equal(ok.icv, 1);
});

test('مراجعة مستقلة: إعادة إرسال تنتهي بالرفض لا تُسلَّم، و401 تنبيه شهادة', async () => {
  const { I, z } = setup({ mode: '401' }); await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.deepEqual([a.state, a.alert, a.deliverable], ['queued', 'csid', true]);
  z.set('reject');
  const b = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.deepEqual([b.state, b.deliverable, b.qr], ['rejected', false, '']);
});

test('مراجعة مستقلة: الضريبية في الطابور بلا QR ولا تسليم', async () => {
  const { I } = setup({ mode: 'down' }); await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: STD });
  assert.deepEqual([a.state, a.deliverable, a.qr], ['queued', false, '']);
});

test('مراجعة مستقلة: أخطاء Firestore لا يُعاد نصها للطالب', async () => {
  const routes = {}; const app = { post: (p, ...h) => (routes[p] = h), get: (p, ...h) => (routes[p] = h) };
  const boom = Object.assign(new Error('internal firestore detail projects/x'), { status: 403, code: 'PERMISSION_DENIED' });
  const issuer = { issue: async () => { throw boom; }, initChain: async () => { throw boom; } };
  mountZatcaIssue(app, { env: { ZATCA_ISSUE: '1', ZATCA_CHAIN: '1' }, requireMember: (q, r, n) => { q.user = { role: 'system_admin', tenant: 'default' }; n(); }, T: { byId: () => T0, def: T0 }, issuer, log: { log() {}, error() {} } });
  const out = { status: 200 }; const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
  const req = { body: {} };
  for (const h of routes['/api/zatca/issue']) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; }
  assert.equal(out.status, 502); assert.equal(JSON.stringify(out.json).includes('projects/x'), false);
});

test('قرار المالك 2026-12-16 (1): المرفوضة تُصحَّح بفاتورة جديدة برقم جديد وبتاريخ المعاملة الأصلي، مرة واحدة', async () => {
  let clock = '2026-12-16T10:00:00.000Z';
  const f = fakeDb(); const z = fakeZatca('reject');
  const store = makeChainStore({ fetchImpl: f.fetchImpl, now: () => clock });
  const I = makeIssuer({ store, loadOrg: async () => ORG(), vaultOf: () => VAULT, api: z.api, now: () => clock });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const bad = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.equal(bad.state, 'rejected');
  z.set('ok'); clock = '2026-12-17T08:00:00.000Z';
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: { ...STD, replaces: U(1) } }), (e) => e.code === 'replaces', 'النوع نفسه');
  const fix = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(3), doc: { ...SIMP, replaces: U(1) } });
  assert.deepEqual([fix.state, fix.icv], ['reported', 2]);
  const xml = z.sent[z.sent.length - 1].xml;
  assert.ok(xml.includes('<cbc:IssueDate>2026-12-16</cbc:IssueDate><cbc:IssueTime>13:00:00</cbc:IssueTime>'), 'تاريخ المعاملة الأصلي لا تاريخ التصحيح');
  assert.ok(xml.includes(bad.hash), 'PIH = تجزئة المرفوضة (السلسلة تشمل المرفوض)');
  assert.equal(f.F('zatca_chain_docs/simulation_br1__' + U(3)).replaces, U(1));
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(4), doc: { ...SIMP, replaces: U(1) } }), (e) => e.code === 'replaces' && e.message.includes(U(3)), 'لا تصحيح ثانٍ');
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(5), doc: { ...SIMP, replaces: U(3) } }), (e) => e.code === 'replaces', 'المقبولة لا «تُصحَّح» بهذا المسار');
  const again = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(3), doc: { ...SIMP, replaces: U(1) } });
  assert.equal(again.existing, true, 'إعادة طلب التصحيح نفسه آمنة');
});

test('قرار المالك 2026-12-16 (2): إعادة تسجيل جهاز الفرع (شهادة ومفتاح جديدان) تكمل عدّاده وسلسلته', async () => {
  const { I, z, setOrg } = setup(); await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  const K2 = generateEgsKeys();
  const o = ORG(); o.zatcaEgs.b1.simulation = { env: 'simulation', egsId: 'br1', icv: 0, vault: seal({ privateKeyPem: K2.privateKeyPem, production: { token: Buffer.from(CERT).toString('base64'), secret: 's2' } }, 'egs|simulation|br1', VAULT) };
  setOrg(o);
  await assert.rejects(I.initChain(T0, { env: 'simulation', branchId: 'b1' }), /exists/, 'لا تصفير عند إعادة التسجيل');
  const b = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: { ...SIMP, id: 'INV-2' } });
  assert.equal(b.icv, 2); assert.ok(z.sent[1].xml.includes(a.hash));
});

test('مراجعة مستقلة (قرار 1): تصحيح المرفوض بنوع مستند مختلف مرفوض، والتصحيح المتزامن لا يمر مرتين', async () => {
  const f = fakeDb(); const z = fakeZatca('reject');
  const store = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-16T10:00:00.000Z' });
  // محاكاة سباق: فحص «صُحّح سابقًا؟» لا يرى التصحيح الأول، فيبقى الحارس الأخير علامة الاستبدال في المعاملة
  const racy = { ...store, replacedBy: async () => null };
  const I = makeIssuer({ store: racy, loadOrg: async () => ORG(), vaultOf: () => VAULT, api: z.api, now: () => '2026-12-16T10:00:00.000Z' });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const CN = { ...SIMP, doc: 'credit', id: 'CN-1', refId: 'INV-0', reason: 'مرتجع' };
  const bad = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: CN });
  assert.equal(bad.state, 'rejected');
  z.set('ok');
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: { ...SIMP, replaces: U(1) } }), (e) => e.code === 'replaces' && e.status === 409, 'إشعار دائن مرفوض لا يُصحَّح بفاتورة');
  const fix = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(3), doc: { ...CN, replaces: U(1) } });
  assert.equal(fix.state, 'reported');
  await assert.rejects(I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(4), doc: { ...CN, replaces: U(1) } }), (e) => e.code === 'replaces' && e.status === 409, 'التصحيح الثاني المتزامن يُرفض');
  assert.equal(f.F('zatca_chain_docs/simulation_br1__' + U(4)), null, 'المسودة الثانية أُلغيت');
  const next = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(5), doc: { ...SIMP, id: 'INV-5' } });
  assert.equal(next.state, 'reported', 'الجهاز لا يُقفل بعد التعارض');
});
