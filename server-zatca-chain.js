/**
 * v56.273 — فاتورة م2 (G2): عدّاد جهاز الإصدار (ICV) وتجزئة السلسلة (PIH) محفوظان على الخادم وحده.
 * قبلها كان سجل الجهاز (icv, pih) في بيانات المنشأة التي يكتبها المتصفح ⇒ يمكن تصفيره أو تفرّعه من جهازين.
 *   • zatca_chain/<egsId>            رأس السلسلة: icv, pih, open (المستند المحجوز غير المختوم أو '')
 *   • zatca_chain_docs/<egsId>_<uuid> حالة كل مستند: icv, pih, state, hash, kind, sealedAt, tries…
 *   • كل تغيير معاملة Firestore واحدة (تقرأ الرأس والمستند وتكتبهما معًا)، وتُعاد عند التزاحم — لا رقم مكرر ولا فجوة.
 *   • القواعد التطبيقية من zatca/chain.js (نقية ومختبرة)، وهذا الملف يحفظ نتيجتها فقط.
 *   • قواعد Firestore تمنع المتصفح من المجموعتين قراءةً وكتابة (القاعدة العامة الأخيرة) — حساب الخدمة وحده.
 * مطفأ: لا يُركَّب أي مسار إلا بـ ZATCA_CHAIN=1، وحتى حينها مسار واحد للقراءة (الطابور) للأدوار المفوَّضة.
 * الحجز والختم والنتيجة دوال داخلية يستدعيها مسار الإصدار على الخادم (G3) بعد التوقيع والإرسال — لا من المتصفح،
 * فلا يستطيع المتصفح ادعاء أن فاتورة «أُبلغت».
 */
import { saTokenSource } from './server-billing.js';
import { FIRST_PIH } from './zatca/invoice.js';
import { newChain, reserve as cReserve, sealDoc, applyResult, releaseDraft, queueReport } from './zatca/chain.js';

export const EGS_RE = /^[A-Za-z0-9_-]{1,40}$/;
export const chainEnabled = (env = process.env) => env.ZATCA_CHAIN === '1';
const HASH_RE = /^[A-Za-z0-9+/]{43}=$/;   // SHA-256 بترميز base64 (44 حرفًا) كما يصدره invoice.js
const CHAIN_ROLES = new Set(['system_admin', 'general_management', 'head_office']);
const err = (code, msg) => Object.assign(new Error(code + ': ' + msg), { code });
const checkEgs = (e) => { if (!EGS_RE.test(String(e))) throw err('bad-egs', 'معرّف الجهاز غير صالح'); };

const S = (v) => ({ stringValue: String(v) }), I = (v) => ({ integerValue: String(v) });
const val = (f) => !f ? undefined : 'stringValue' in f ? f.stringValue : 'integerValue' in f ? Number(f.integerValue) : 'booleanValue' in f ? f.booleanValue : undefined;
const fieldsOf = (d) => { const o = {}; Object.entries((d && d.fields) || {}).forEach(([k, f]) => { o[k] = val(f); }); return o; };
const enc = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, typeof v === 'number' ? I(v) : S(v)]));

export function makeChainStore({ fetchImpl = fetch, now = () => new Date().toISOString() } = {}) {
  const tokens = new Map();
  const tok = (t) => { if (!tokens.has(t.id)) tokens.set(t.id, saTokenSource(t.sa, { fetchImpl })); return tokens.get(t.id)(); };
  const root = (t) => 'projects/' + (t.dataProject || t.projectId) + '/databases/(default)';
  const call = async (t, path, body, method = 'POST') => {
    const r = await fetchImpl('https://firestore.googleapis.com/v1/' + root(t) + path, { method, headers: { authorization: 'Bearer ' + await tok(t), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; e.code = j.error && j.error.status; throw e; }
    return j;
  };
  const getDoc = (t, p, tx) => call(t, '/documents/' + p + '?transaction=' + encodeURIComponent(tx), null, 'GET');
  const headPath = (egs) => 'zatca_chain/' + egs, docPath = (egs, uuid) => 'zatca_chain_docs/' + egs + '_' + uuid;
  const name = (t, p) => root(t) + '/documents/' + p;

  /** معاملة: يقرأ الرأس والمستند، يبني سلسلة مصغّرة، ويطبّق fn النقية، ثم يكتب ما تغيّر. يعيد ما تعيده fn. */
  async function txn(t, egs, uuid, fn) {
    checkEgs(egs);
    for (let attempt = 0; attempt < 5; attempt++) {
      const { transaction: tx } = await call(t, '/documents:beginTransaction', { options: { readWrite: {} } });
      const [hd, dd] = await Promise.all([getDoc(t, headPath(egs), tx), getDoc(t, docPath(egs, uuid), tx)]);
      const h = fieldsOf(hd), d = dd ? fieldsOf(dd) : null;
      const c = { ...newChain(egs), icv: Number(h.icv) || 0, pih: h.pih || FIRST_PIH, docs: {} };
      if (h.open && h.open !== uuid) c.docs[h.open] = { icv: c.icv, state: 'reserved' };   // يكفي لمنع حجز ثانٍ قبل الختم
      if (d) c.docs[uuid] = d;
      let out;
      try { out = fn(c, !!dd); } catch (e) { await call(t, '/documents:rollback', { transaction: tx }).catch(() => {}); throw e; }
      if (!out.writes.length) { await call(t, '/documents:rollback', { transaction: tx }).catch(() => {}); return out.ret; }
      const writes = out.writes.map(w => w.del ? { delete: name(t, w.path), currentDocument: { exists: true } }
        : { update: { name: name(t, w.path), fields: enc(w.fields) }, ...(w.mask ? { updateMask: { fieldPaths: Object.keys(w.fields) } } : {}), ...(w.pre ? { currentDocument: w.pre } : {}) });
      try { await call(t, '/documents:commit', { writes, transaction: tx }); return out.ret; }
      catch (e) { if (e.code === 'ABORTED' || e.status === 409) continue; throw e; }
    }
    throw err('contention', 'تزاحم — أعد المحاولة');
  }
  const head = (c, open) => ({ path: headPath(c.egsId), fields: { egsId: c.egsId, icv: c.icv, pih: c.pih, open } });
  const docW = (c, uuid, mask) => { const d = c.docs[uuid]; return { path: docPath(c.egsId, uuid), mask, fields: { egsId: c.egsId, uuid, ...d } }; };

  return {
    /** يحجز العداد والتجزئة السابقة — إعادة الطلب للمستند نفسه تعيد رقمه بلا كتابة */
    reserve: (t, egs, uuid) => txn(t, egs, uuid, (c) => {
      const r = cReserve(c, uuid);
      if (r.existing) return { ret: { icv: r.icv, pih: r.pih, existing: true }, writes: [] };
      return { ret: { icv: r.icv, pih: r.pih, existing: false }, writes: [head(r.chain, uuid), { ...docW(r.chain, uuid, false), pre: { exists: false } }] };
    }),
    /** يثبّت تجزئة المستند بعد توقيعه على الخادم — وقت الختم من ساعة الخادم */
    seal: (t, egs, uuid, { hash, kind }) => {
      if (!HASH_RE.test(String(hash || ''))) return Promise.reject(err('bad-hash', 'تجزئة غير صالحة'));
      return txn(t, egs, uuid, (c) => { const n = sealDoc(c, uuid, { hash, kind, at: now() }); return { ret: { icv: n.docs[uuid].icv }, writes: [head(n, ''), { ...docW(n, uuid, true), pre: { exists: true } }] }; });
    },
    /** نتيجة المنصة: REPORTED | CLEARED | REJECTED | NETWORK */
    result: (t, egs, uuid, status) => txn(t, egs, uuid, (c) => { const n = applyResult(c, uuid, { status, at: now() }); return { ret: { state: n.docs[uuid].state }, writes: [{ ...docW(n, uuid, true), pre: { exists: true } }] }; }),
    /** إلغاء مسودة محجوزة لم تُوقَّع */
    release: (t, egs, uuid) => txn(t, egs, uuid, (c) => { const n = releaseDraft(c, uuid); return { ret: { icv: n.icv }, writes: [head(n, ''), { path: docPath(egs, uuid), del: true }] }; }),
    /** الطابور: المستندات المختومة بانتظار الإرسال لهذا الجهاز */
    async queue(t, egs) {
      checkEgs(egs);
      const rows = await call(t, '/documents:runQuery', { structuredQuery: { from: [{ collectionId: 'zatca_chain_docs' }], limit: 500,
        where: { compositeFilter: { op: 'AND', filters: [{ fieldFilter: { field: { fieldPath: 'egsId' }, op: 'EQUAL', value: S(egs) } }, { fieldFilter: { field: { fieldPath: 'state' }, op: 'EQUAL', value: S('queued') } }] } } } });
      const c = newChain(egs);
      (Array.isArray(rows) ? rows : []).forEach(r => { if (r.document) { const d = fieldsOf(r.document); if (d.uuid) c.docs[d.uuid] = d; } });
      return queueReport(c, now());
    }
  };
}

/** يركّب مسار قراءة الطابور فقط، وفقط بـ ZATCA_CHAIN=1. يعيد true إن رُكّب. */
export function mountZatcaChain(app, { env = process.env, requireMember, T, fetchImpl = fetch, now, log = console } = {}) {
  if (!chainEnabled(env)) return false;
  const store = makeChainStore({ fetchImpl, ...(now ? { now } : {}) });
  const tenantOf = (req) => T.byId((req.user && req.user.tenant) || 'default') || T.def;
  app.get('/api/zatca/chain/queue', requireMember, async (req, res) => {
    if (!CHAIN_ROLES.has(req.user && req.user.role)) return res.status(403).json({ error: 'متابعة طابور الفوترة للمفوَّضين فقط' });
    const egs = String((req.query && req.query.egs) || '');
    if (!EGS_RE.test(egs)) return res.status(400).json({ error: 'معرّف الجهاز غير صالح' });
    const t = tenantOf(req);
    if (!t || !t.sa) return res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' });
    try { res.json(await store.queue(t, egs)); }
    catch (e) { log.error('zatca/chain/queue', t.id, e.message); res.status(502).json({ error: 'تعذّرت قراءة الطابور' }); }
  });
  return true;
}
