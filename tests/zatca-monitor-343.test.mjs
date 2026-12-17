// v56.343 — فاتورة م2: شاشة متابعة الفواتير المعلّقة والمرفوضة (zatca/monitor.js + مسارا المتابعة وإعادة الإرسال) — محاكاة فقط، بيانات اصطناعية، بلا شبكة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { makeChainStore, lastTryInfo, metaOf } from '../server-zatca-chain.js';
import { explainMsg, monitorRows, CATALOG, ALERT_HOURS as MA, DEADLINE_HOURS as MD } from '../zatca/monitor.js';
import { ALERT_HOURS, DEADLINE_HOURS } from '../zatca/chain.js';
import { zatcaMonEnabled } from '../mods/acct/zatca-mon-flag.js';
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
    if (m === 'warn') return { status: 202, ok: true, json: { reportingStatus: 'REPORTED', validationResults: { warningMessages: [{ type: 'WARNING', code: 'BR-KSA-98', category: 'KSA', message: 'The simplified invoice should be submitted within 24 hours' }], errorMessages: [] } } };
    if (m === 'reject') return { status: 400, ok: false, json: { [kind === 'r' ? 'reportingStatus' : 'clearanceStatus']: kind === 'r' ? 'NOT_REPORTED' : 'NOT_CLEARED', validationResults: { errorMessages: [{ type: 'ERROR', code: 'BR-KSA-37', category: 'KSA', message: 'synthetic building number' }] } } };
    return { status: 200, ok: true, json: kind === 'r' ? { reportingStatus: 'REPORTED' } : { clearanceStatus: 'CLEARED', clearedInvoice: Buffer.from(CLEARED_XML).toString('base64') } }; };
  return { api: { reportInvoice: reply('r'), clearInvoice: reply('c') }, sent, set: (x) => { m = x; } };
}
function setup({ org = ORG(), mode } = {}) {
  const f = fakeDb(); const z = fakeZatca(mode); let O = org;
  const store = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-16T10:00:00.000Z' });
  const I = makeIssuer({ store, loadOrg: async () => O, vaultOf: () => VAULT, api: z.api, now: () => '2026-12-16T10:00:00.000Z' });
  return { f, z, I, store, setOrg: (o) => { O = o; } };
}


test('مطفأة افتراضيًا: الشاشة لا تظهر إلا بـ org.zatcaMon.on === true، والمساران داخل مفتاحَي الإصدار نفسيهما', () => {
  assert.equal(zatcaMonEnabled({}), false); assert.equal(zatcaMonEnabled({ zatcaMon: { on: 'true' } }), false); assert.equal(zatcaMonEnabled(null), false);
  assert.equal(zatcaMonEnabled({ zatcaMon: { on: true } }), true);
  const routes = []; const app = { post: (p) => routes.push(p), get: (p) => routes.push(p) };
  assert.equal(mountZatcaIssue(app, { env: {} }), false); assert.deepEqual(routes, []);
  mountZatcaIssue(app, { env: { ZATCA_ISSUE: '1', ZATCA_CHAIN: '1' } });
  assert.ok(routes.includes('/api/zatca/monitor') && routes.includes('/api/zatca/resend'));
  assert.equal(MA, ALERT_HOURS); assert.equal(MD, DEADLINE_HOURS);   // نفس مهلة السلسلة
});

test('الشرح: رمز معروف ⇐ عربي + خطوة + مكان الإصلاح، والنص الرسمي يبقى كما هو', () => {
  const e = explainMsg({ type: 'ERROR', code: 'BR-KSA-37', message: 'building number must be 4 digits' });
  assert.equal(e.level, 'error'); assert.equal(e.known, true); assert.equal(e.at, 'seller'); assert.match(e.title, /رقم مبنى/); assert.match(e.where, /بيانات المنشأة/);
  assert.equal(e.official, 'building number must be 4 digits');
  const w = explainMsg({ type: 'WARNING', code: 'BR-KSA-98' }); assert.equal(w.level, 'warning'); assert.equal(w.at, 'none');
  // رمز غير مدرج: شرح عائلته فقط ولا يُخترع سبب
  const u = explainMsg({ type: 'ERROR', code: 'BR-CO-99', message: 'x' }); assert.equal(u.known, false); assert.equal(u.at, 'system'); assert.match(u.title, /حساب المبالغ/);
  const h = explainMsg({ type: 'ERROR', code: 'something', category: 'INVOICE_HASHING_ERRORS' }); assert.match(h.title, /تجزئة/);
  const z = explainMsg({ code: 'zzz' }); assert.equal(z.known, false); assert.match(z.fix, /الدعم الفني/);
  assert.equal(explainMsg({ code: '__proto__' }).known, false);
  // كل رمز في القاموس له عنوان وخطوة ومكان معروف
  for (const [k, v] of Object.entries(CATALOG)) assert.ok(v.title && v.fix && ['seller', 'buyer', 'item', 'doc', 'system', 'device', 'none'].includes(v.at), k);
});

test('التصنيف: مرفوضة/مصحّحة/متأخرة/تنبيه/معلّقة/بانتظار الاعتماد/مقبولة مع تحذير/مسودة عالقة — والمقبولة السليمة لا تظهر', () => {
  const now = '2026-12-16T12:00:00.000Z', at = (h) => new Date(Date.parse(now) - h * 3600e3).toISOString();
  const rej = JSON.stringify([{ type: 'ERROR', code: 'BR-KSA-44', message: 'buyer vat' }]);
  const docs = [
    { uuid: U(1), icv: 1, kind: 'simplified', state: 'reported', sealedAt: at(30), msgs: '[]' },
    { uuid: U(2), icv: 2, kind: 'simplified', state: 'queued', sealedAt: at(25), tries: 3, http: 503 },
    { uuid: U(3), icv: 3, kind: 'simplified', state: 'queued', sealedAt: at(21), tries: 1 },
    { uuid: U(4), icv: 4, kind: 'simplified', state: 'queued', sealedAt: at(1), tries: 0 },
    { uuid: U(5), icv: 5, kind: 'standard', state: 'queued', sealedAt: at(1), tries: 1, alert: 'csid', http: 401 },
    { uuid: U(6), icv: 6, kind: 'standard', state: 'rejected', sealedAt: at(2), msgs: rej, invId: 'INV-6' },
    { uuid: U(7), icv: 7, kind: 'simplified', state: 'rejected', sealedAt: at(2), msgs: rej, replacedBy: U(8) },
    { uuid: U(9), icv: 9, kind: 'simplified', state: 'reported', sealedAt: at(30), msgs: JSON.stringify([{ type: 'WARNING', code: 'BR-KSA-98' }]) }
  ];
  const { rows, counts, open } = monitorRows(docs, { now, openDraft: U(10) });
  const by = Object.fromEntries(rows.map(r => [r.uuid, r]));
  assert.equal(by[U(1)], undefined);
  assert.equal(by[U(2)].cat, 'overdue'); assert.match(by[U(2)].why, /503/); assert.equal(by[U(2)].canResend, true); assert.ok(by[U(2)].steps.some(s => /BR-KSA-98/.test(s)));
  assert.equal(by[U(3)].cat, 'alert'); assert.equal(by[U(4)].cat, 'pending'); assert.match(by[U(4)].why, /لم تُرسل بعد/);
  assert.equal(by[U(5)].cat, 'awaiting'); assert.match(by[U(5)].why, /شهادة/); assert.match(by[U(5)].steps[0], /أعد تسجيل/);
  assert.equal(by[U(6)].cat, 'rejected'); assert.equal(by[U(6)].canResend, false); assert.equal(by[U(6)].invId, 'INV-6');
  assert.match(by[U(6)].why, /الرقم الضريبي للمشتري/); assert.ok(by[U(6)].steps.some(s => /بطاقة العميل/.test(s))); assert.ok(by[U(6)].steps.some(s => /مصحّحة جديدة/.test(s)));
  assert.equal(by[U(7)].cat, 'corrected'); assert.match(by[U(7)].steps[0], new RegExp(U(8)));
  assert.equal(by[U(9)].cat, 'warned'); assert.equal(by[U(9)].canResend, false);
  assert.equal(by[U(10)].cat, 'draft');
  assert.deepEqual(rows.map(r => r.cat), ['rejected', 'overdue', 'draft', 'alert', 'awaiting', 'pending', 'warned', 'corrected']);
  assert.equal(counts.rejected, 1); assert.equal(open, 6);
  assert.deepEqual(monitorRows([null, 5, { state: 'queued', kind: 'simplified', msgs: '{bad' }], { now }).rows.length, 1);   // مدخلات تالفة لا تكسر الشاشة
});

test('حفظ سبب المحاولة: رسائل محدودة الطول والعدد، ورمز HTTP، وتنبيه من قائمة مغلقة', () => {
  const many = Array.from({ length: 15 }, (_, i) => ({ type: 'ERROR', code: 'C' + i, message: 'm'.repeat(500) }));
  const i = lastTryInfo({ msgs: many, http: 400, alert: 'evil' });
  const m = JSON.parse(i.msgs); assert.equal(m.length, 10); assert.equal(m[0].message.length, 300); assert.equal(i.http, 400); assert.equal(i.alert, ''); assert.equal(i.warn, '0');
  assert.equal(lastTryInfo({ msgs: [{ type: 'WARNING', code: 'x' }], alert: 'csid' }).warn, '1');
  assert.equal(lastTryInfo({ http: 1e9 }).http, 0); assert.equal(lastTryInfo().msgs, '[]');
  assert.deepEqual(metaOf('<cbc:ProfileID>reporting:1.0</cbc:ProfileID><cbc:ID>INV-7</cbc:ID><cbc:UUID>u</cbc:UUID><cbc:IssueDate>2026-12-16</cbc:IssueDate>'), { invId: 'INV-7', issueDate: '2026-12-16' });
  assert.deepEqual(metaOf('nothing'), {});
  assert.deepEqual(metaOf('<cbc:ProfileID>reporting:1.0</cbc:ProfileID><cbc:ID>A&amp;B</cbc:ID><cbc:UUID>u</cbc:UUID><cbc:IssueDate>2026-12-16</cbc:IssueDate><cbc:IssueTime>09:30:00</cbc:IssueTime>'), { invId: 'A&B', issueDate: '2026-12-16', issueTime: '09:30:00' });
});

test('على الخادم: المرفوضة تظهر بسببها الرسمي ورقمها، والمقبولة مع تحذير تظهر، والسليمة لا', async () => {
  const { I, z, f } = setup({ mode: 'reject' });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  z.set('warn'); await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(2), doc: { ...SIMP, id: 'INV-2' } });
  z.set('ok'); await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(3), doc: { ...SIMP, id: 'INV-3' } });
  const m = await I.monitor(T0, { env: 'simulation', branchId: 'b1' });
  assert.equal(m.chainReady, true); assert.equal(m.openDraft, ''); assert.equal(m.truncated, false);
  assert.equal(m.docs.some(d => 'xml' in d), false);   // النص الموقّع لا يُعاد للشاشة
  const r = monitorRows(m.docs, { now: '2026-12-16T10:00:00.000Z' }).rows;
  assert.deepEqual(r.map(x => [x.invId, x.cat]), [['INV-1', 'rejected'], ['INV-2', 'warned']]);
  assert.equal(r[0].msgs[0].code, 'BR-KSA-37'); assert.match(r[0].why, /رقم مبنى المنشأة/); assert.equal(r[0].issueDate.length, 10);
  // بعد التصحيح بفاتورة جديدة تحمل replaces: تصير «صُحّحت»
  await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(4), doc: { ...SIMP, replaces: U(1) } });
  // بعد التصحيح تخرج المرفوضة من المتابعة (needFix='0' في معاملة الختم نفسها) ويُحفظ مرجع المصحّحة عليها
  const r2 = monitorRows((await I.monitor(T0, { env: 'simulation', branchId: 'b1' })).docs).rows;
  assert.equal(r2.some(x => x.uuid === U(1)), false);
  assert.equal(f.F('zatca_chain_docs/simulation_br1__' + U(1)).replacedBy, U(4)); assert.equal(f.F('zatca_chain_docs/simulation_br1__' + U(1)).needFix, '0');
});

test('إعادة الإرسال: المعلّقة فقط، بالنص الموقّع نفسه ورقمه نفسه، وسبب الانقطاع محفوظ', async () => {
  const { I, z, f } = setup({ mode: '500' });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP }); assert.equal(a.state, 'queued');
  const row = monitorRows((await I.monitor(T0, { env: 'simulation', branchId: 'b1' })).docs, { now: '2026-12-16T10:00:00.000Z' }).rows[0];
  assert.equal(row.cat, 'pending'); assert.equal(row.http, 500); assert.match(row.why, /500/); assert.equal(row.canResend, true);
  const head0 = f.F('zatca_chain/simulation_br1');
  z.set('ok'); const b = await I.resend(T0, { env: 'simulation', branchId: 'b1', uuid: U(1) });
  assert.equal(b.state, 'reported'); assert.equal(b.icv, a.icv);
  assert.equal(z.sent[1].xml, z.sent[0].xml); assert.equal(z.sent[1].hash, z.sent[0].hash);   // لا توقيع جديد
  assert.deepEqual(f.F('zatca_chain/simulation_br1'), head0);   // العداد لم يتحرك
  await assert.rejects(I.resend(T0, { env: 'simulation', branchId: 'b1', uuid: U(1) }), (e) => e.code === 'not-queued');
  await assert.rejects(I.resend(T0, { env: 'simulation', branchId: 'b1', uuid: U(9) }), (e) => e.code === 'not-found');
  await assert.rejects(I.resend(T0, { env: 'simulation', branchId: 'b1', uuid: 'x' }), (e) => e.code === 'uuid');
  assert.equal((await I.monitor(T0, { env: 'simulation', branchId: 'b1' })).docs.length, 0);
});

test('الإنتاج مرفوض في المتابعة وإعادة الإرسال، والمساران للمفوَّضين فقط', async () => {
  const { I } = setup({ org: ORG({ zatcaEgs: { b1: { production: egsRec('production'), simulation: egsRec() } } }) });
  await assert.rejects(I.monitor(T0, { env: 'production', branchId: 'b1' }), (e) => e.code === 'env');
  await assert.rejects(I.resend(T0, { env: 'production', branchId: 'b1', uuid: U(1) }), (e) => e.code === 'env');
  const routes = {}; const app = { post: (p, ...h) => (routes[p] = h), get: (p, ...h) => (routes[p] = h) };
  const users = { owner: { email: 'o@x.sa', role: 'system_admin', tenant: 'default' }, cash: { email: 'c@x.sa', role: 'cashier', tenant: 'default' } };
  mountZatcaIssue(app, { env: { ZATCA_ISSUE: '1', ZATCA_CHAIN: '1' }, requireMember: (q, r, n) => { q.user = users[q.who]; n(); }, T: { byId: () => T0, def: T0 }, issuer: I, log: { log() {}, error() {} } });
  const call = async (p, who, extra) => { const out = { status: 200 }; const req = { who, body: {}, query: {}, ...extra };
    const res = { status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
    for (const h of routes[p]) { let go = false; await h(req, res, () => { go = true; }); if (!go) break; } return out; };
  assert.equal((await call('/api/zatca/monitor', 'cash', { query: { env: 'simulation', branchId: 'b1' } })).status, 403);
  assert.equal((await call('/api/zatca/resend', 'cash', { body: { env: 'simulation', branchId: 'b1', uuid: U(1) } })).status, 403);
  const p = await call('/api/zatca/monitor', 'owner', { query: { env: 'production', branchId: 'b1' } }); assert.equal(p.status, 400); assert.equal(p.json.code, 'env');
  const ok = await call('/api/zatca/monitor', 'owner', { query: { env: 'simulation', branchId: 'b1' } }); assert.equal(ok.status, 200); assert.equal(ok.json.chainReady, false);
});

test('مراجعة مستقلة: قفل الإرسال يمنع إرسالين متزامنين، والقفل يُفك بالنتيجة', async () => {
  const { I, z, store, f } = setup({ mode: '500' });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  await store.lease(T0, { env: 'simulation', egs: 'br1' }, U(1));   // جلسة أخرى ترسل الآن
  const n = z.sent.length;
  await assert.rejects(I.resend(T0, { env: 'simulation', branchId: 'b1', uuid: U(1) }), (e) => e.code === 'busy' && e.status === 409);
  assert.equal(z.sent.length, n);   // لم يُرسل شيء
  const row = monitorRows((await I.monitor(T0, { env: 'simulation', branchId: 'b1' })).docs, { now: '2026-12-16T10:00:30.000Z' }).rows[0];
  assert.match(row.steps[0], /جلسة أخرى/);
  // بعد انتهاء القفل (ساعة وهمية متقدمة) يُرسل، والنتيجة تفك القفل
  const s2 = makeChainStore({ fetchImpl: f.fetchImpl, now: () => '2026-12-16T10:05:00.000Z' });
  const I2 = makeIssuer({ store: s2, loadOrg: async () => ORG(), vaultOf: () => VAULT, api: z.api, now: () => '2026-12-16T10:05:00.000Z' });
  z.set('ok'); assert.equal((await I2.resend(T0, { env: 'simulation', branchId: 'b1', uuid: U(1) })).state, 'reported');
  assert.equal(f.F('zatca_chain_docs/simulation_br1__' + U(1)).leaseUntil, '');
});

test('مراجعة مستقلة: رد 409 (استُلمت سابقًا) ⇐ تنبيه مطابقة، بلا زر إعادة إرسال، والخادم يرفض إعادتها', async () => {
  const { I, z } = setup({ mode: '500' });
  await I.initChain(T0, { env: 'simulation', branchId: 'b1' });
  const api409 = async (env, auth, inv) => { z.sent.push(inv); return { status: 409, ok: false, json: null }; };
  z.api.reportInvoice = api409;
  const a = await I.issue(T0, { env: 'simulation', branchId: 'b1', uuid: U(1), doc: SIMP });
  assert.equal(a.state, 'queued'); assert.equal(a.alert, 'already-submitted');
  const row = monitorRows((await I.monitor(T0, { env: 'simulation', branchId: 'b1' })).docs, { now: '2026-12-16T10:00:00.000Z' }).rows[0];
  assert.equal(row.canResend, false); assert.match(row.why, /استلمت/); assert.match(row.steps[0], /لا تُعِد الإرسال/);
  await assert.rejects(I.resend(T0, { env: 'simulation', branchId: 'b1', uuid: U(1) }), (e) => e.code === 'already-submitted');
});

test('مراجعة مستقلة: المهلة تُحسب من وقت الإصدار بتوقيت الرياض (المصحّحة تحمل تاريخ المرفوضة)', () => {
  const now = '2026-12-16T12:00:00.000Z';
  const d = { uuid: U(1), icv: 1, kind: 'simplified', state: 'queued', sealedAt: '2026-12-16T11:00:00.000Z', issueDate: '2026-12-15', issueTime: '10:00:00', tries: 1 };
  const r = monitorRows([d], { now }).rows[0];
  assert.equal(r.cat, 'overdue'); assert.equal(r.ageHours, 29);   // 10:00 الرياض = 07:00Z ⇐ 29 ساعة
  assert.equal(monitorRows([{ ...d, issueDate: '', issueTime: '' }], { now }).rows[0].cat, 'pending');
});
