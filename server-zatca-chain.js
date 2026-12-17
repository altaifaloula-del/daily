/**
 * v56.315 — فاتورة م2 (G2): عدّاد جهاز الإصدار (ICV) وتجزئة السلسلة (PIH) محفوظان على الخادم وحده.
 * قبلها كان سجل الجهاز (icv, pih) في بيانات المنشأة التي يكتبها المتصفح ⇒ يمكن تصفيره أو تفرّعه من جهازين.
 *   • zatca_chain/<env>_<egsId>             رأس السلسلة: icv, pih, open (المستند المحجوز غير المختوم أو '') — سلسلة لكل بيئة،
 *     فلا تشارك مستندات المحاكاة عدّاد الإنتاج. الرأس يُنشأ صراحةً بـ init (لا يُنشأ ضمنيًا عند الحجز ⇒ لا تصفير صامت).
 *   • zatca_chain_docs/<env>_<egsId>__<uuid> حالة كل مستند ونصه الموقّع (xml) لإعادة إرساله كما هو عند ضياع الرد.
 *   • zatca_chain_void/…                     أثر تدقيق لكل مسودة أُلغيت قبل ختمها.
 *   • كل تغيير معاملة Firestore واحدة (تقرأ الرأس والمستند وتكتبهما معًا)، وتُعاد عند التزاحم — لا رقم مكرر ولا فجوة.
 *   • القواعد التطبيقية من zatca/chain.js (نقية ومختبرة)، وهذا الملف يحفظ نتيجتها فقط.
 *   • قواعد Firestore تمنع المتصفح من المجموعتين قراءةً وكتابة (القاعدة العامة الأخيرة) — حساب الخدمة وحده.
 * مطفأ: لا يُركَّب أي مسار إلا بـ ZATCA_CHAIN=1، وحتى حينها مسار واحد للقراءة (الطابور) للأدوار المفوَّضة.
 * الحجز والختم والنتيجة دوال داخلية يستدعيها مسار الإصدار على الخادم (G3) بعد التوقيع والإرسال — لا من المتصفح،
 * فلا يستطيع المتصفح ادعاء أن فاتورة «أُبلغت».
 */
import { saTokenSource } from './server-billing.js';
import { FIRST_PIH } from './zatca/invoice.js';
import { newChain, reserve as cReserve, sealDoc, applyResult, releaseDraft, queueReport, UUID_RE } from './zatca/chain.js';

export const EGS_RE = /^[A-Za-z0-9_-]{1,40}$/;
export const chainEnabled = (env = process.env) => env.ZATCA_CHAIN === '1';
const HASH_RE = /^[A-Za-z0-9+/]{43}=$/;   // SHA-256 بترميز base64 (44 حرفًا) كما يصدره invoice.js
const CHAIN_ROLES = new Set(['system_admin', 'general_management', 'head_office']);
const err = (code, msg) => Object.assign(new Error(code + ': ' + msg), { code });
const ENVS = ['sandbox', 'simulation', 'production'];
const XML_MAX = 500000;   // حد مستند Firestore 1MiB — الفاتورة الموقّعة عادةً بضع عشرات من الكيلوبايت
/** مرجع السلسلة { env, egs } ⇒ معرّف الرأس env_egs بعد التحقق (يمنع حقن المسار) */
const chainKey = (ref) => { const r = ref || {};
  if (!ENVS.includes(r.env)) throw err('bad-env', 'بيئة غير صالحة');
  if (!EGS_RE.test(String(r.egs))) throw err('bad-egs', 'معرّف الجهاز غير صالح');
  return r.env + '_' + r.egs; };
const checkUuid = (u) => { if (!UUID_RE.test(String(u))) throw err('bad-uuid', 'معرّف المستند ليس UUID'); };
const seg = (p) => p.split('/').map(encodeURIComponent).join('/');

const S = (v) => ({ stringValue: String(v) }), I = (v) => ({ integerValue: String(v) });
const val = (f) => !f ? undefined : 'stringValue' in f ? f.stringValue : 'integerValue' in f ? Number(f.integerValue) : 'booleanValue' in f ? f.booleanValue : undefined;
const fieldsOf = (d) => { const o = {}; Object.entries((d && d.fields) || {}).forEach(([k, f]) => { o[k] = val(f); }); return o; };
const enc = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, typeof v === 'number' ? I(v) : S(v)]));

/** v56.343: رقم الفاتورة وتاريخها من النص الموقّع نفسه (لا من الطالب) — للعرض في شاشة المتابعة */
const unesc = (v) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
export const metaOf = (xml) => { const m = /<cbc:ProfileID>[^<]*<\/cbc:ProfileID><cbc:ID>([^<]{1,200})<\/cbc:ID>(?:<cbc:UUID>[^<]*<\/cbc:UUID>)?<cbc:IssueDate>(\d{4}-\d{2}-\d{2})<\/cbc:IssueDate>(?:<cbc:IssueTime>(\d{2}:\d{2}:\d{2})<)?/.exec(String(xml || ''));
  return m ? { invId: unesc(m[1]).slice(0, 120), issueDate: m[2], ...(m[3] ? { issueTime: m[3] } : {}) } : {}; };
const ALERT_KEYS = new Set(['csid', 'clearance-off', 'already-submitted']);
/** v56.343: معلومات آخر محاولة (رسائل المنصة كما هي، 10 على الأكثر، بحدود طول) — warn='1' إن كان فيها تحذير */
export function lastTryInfo(extra = {}) {
  const raw = Array.isArray(extra && extra.msgs) ? extra.msgs.slice(0, 10) : [];
  const msgs = raw.filter(m => m && typeof m === 'object').map(m => ({ type: String(m.type || '').slice(0, 20), code: String(m.code || '').slice(0, 60), category: String(m.category || '').slice(0, 60), message: String(m.message || '').slice(0, 300) }));
  const http = Number.isSafeInteger(extra && extra.http) && extra.http >= 0 && extra.http < 1000 ? extra.http : 0;
  const alert = extra && ALERT_KEYS.has(extra.alert) ? extra.alert : '';
  return { msgs: JSON.stringify(msgs), http, alert, warn: msgs.some(m => /warn/i.test(m.type)) ? '1' : '0' };
}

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
  const getDoc = (t, p, tx) => call(t, '/documents/' + seg(p) + (tx ? '?transaction=' + encodeURIComponent(tx) : ''), null, 'GET');
  const headPath = (ck) => 'zatca_chain/' + ck, docPath = (ck, uuid) => 'zatca_chain_docs/' + ck + '__' + uuid;
  const name = (t, p) => root(t) + '/documents/' + p;

  /** معاملة: يقرأ الرأس والمستند، يبني سلسلة مصغّرة، ويطبّق fn النقية، ثم يكتب ما تغيّر. يعيد ما تعيده fn. */
  async function txn(t, ref, uuid, fn) {
    const ck = chainKey(ref); checkUuid(uuid);
    for (let attempt = 0; attempt < 5; attempt++) {
      const { transaction: tx } = await call(t, '/documents:beginTransaction', { options: { readWrite: {} } });
      const [hd, dd] = await Promise.all([getDoc(t, headPath(ck), tx), getDoc(t, docPath(ck, uuid), tx)]);
      const h = fieldsOf(hd), d = dd ? fieldsOf(dd) : null;
      // لا تصفير صامت: رأس مفقود أو تالف ⇒ خطأ صريح (الإنشاء بـ init فقط)
      if (!hd || !Number.isSafeInteger(h.icv) || h.icv < 0 || !h.pih) { await call(t, '/documents:rollback', { transaction: tx }).catch(() => {}); throw err('no-chain', 'سلسلة الجهاز غير مهيّأة أو تالفة — لا يُصدر'); }
      const c = { ...newChain(ck), icv: h.icv, pih: h.pih, docs: {} };
      if (h.open && h.open !== uuid) c.docs[h.open] = { icv: c.icv, state: 'reserved' };   // يكفي لمنع حجز ثانٍ قبل الختم
      if (d) c.docs[uuid] = d;
      let out;
      try { out = fn(c, !!dd); } catch (e) { await call(t, '/documents:rollback', { transaction: tx }).catch(() => {}); throw e; }
      if (!out.writes.length) { await call(t, '/documents:rollback', { transaction: tx }).catch(() => {}); return out.ret; }
      const writes = out.writes.map(w => w.del ? { delete: name(t, w.path), currentDocument: { exists: true } }
        : { update: { name: name(t, w.path), fields: enc(w.fields) }, ...(w.mask ? { updateMask: { fieldPaths: Object.keys(w.fields) } } : {}), ...(w.pre ? { currentDocument: w.pre } : {}) });
      try { await call(t, '/documents:commit', { writes, transaction: tx }); return out.ret; }
      // التزاحم وحده يُعاد؛ «موجود سابقًا» (شرط exists:false) تعارض حقيقي لا تنفع إعادته
      catch (e) { if (e.code === 'ALREADY_EXISTS') throw err('conflict', 'تعارض: المستند أو العلامة موجودة سابقًا'); if (e.code === 'ABORTED' || e.status === 409) continue; throw e; }
    }
    throw err('contention', 'تزاحم — أعد المحاولة');
  }
  const head = (c, open) => ({ path: headPath(c.egsId), fields: { chain: c.egsId, icv: c.icv, pih: c.pih, open } });
  const docW = (c, uuid, mask, extra = {}) => { const d = c.docs[uuid]; return { path: docPath(c.egsId, uuid), mask, fields: { chain: c.egsId, uuid, ...d, ...extra } }; };

  return {
    /** إنشاء رأس السلسلة صراحةً (جهاز جديد أو نقل جهاز قائم بموافقة المالك) — يرفض إن كان موجودًا */
    async init(t, ref, { icv = 0, pih = FIRST_PIH } = {}) {
      const ck = chainKey(ref);
      if (!Number.isSafeInteger(icv) || icv < 0 || !(pih === FIRST_PIH || HASH_RE.test(String(pih)))) throw err('bad-init', 'عداد أو تجزئة غير صالحة');
      try { await call(t, '/documents:commit', { writes: [{ update: { name: name(t, headPath(ck)), fields: enc({ chain: ck, icv, pih, open: '' }) }, currentDocument: { exists: false } }] }); }
      catch (e) { if (e.code === 'ALREADY_EXISTS' || e.status === 409) throw err('exists', 'سلسلة الجهاز موجودة — لا تُعاد تهيئتها'); throw e; }
      return { icv, pih };
    },
    /** المسودة المحجوزة غير المختومة (للاستعادة بعد انقطاع: تُختم أو تُلغى) */
    async openDraft(t, ref) { const ck = chainKey(ref); const h = fieldsOf(await getDoc(t, headPath(ck))); return h.open || ''; },
    /** المستند الذي صحّح مستندًا مرفوضًا (إن وُجد) */
    async replacedBy(t, ref, uuid) { const ck = chainKey(ref); checkUuid(uuid); const d = await getDoc(t, 'zatca_chain_repl/' + ck + '__' + uuid); return d ? String(fieldsOf(d).by || '') : ''; },
    /** النص الموقّع المحفوظ لإعادة إرساله كما هو */
    async signed(t, ref, uuid) { const ck = chainKey(ref); checkUuid(uuid); const d = await getDoc(t, docPath(ck, uuid)); return d ? fieldsOf(d) : null; },
    /** يحجز العداد والتجزئة السابقة — إعادة الطلب للمستند نفسه تعيد رقمه بلا كتابة */
    reserve: (t, egs, uuid) => txn(t, egs, uuid, (c) => {
      const r = cReserve(c, uuid);
      if (r.existing) return { ret: { icv: r.icv, pih: r.pih, existing: true }, writes: [] };
      return { ret: { icv: r.icv, pih: r.pih, existing: false }, writes: [head(r.chain, uuid), { ...docW(r.chain, uuid, false), pre: { exists: false } }] };
    }),
    /** يثبّت تجزئة المستند ونصه الموقّع بعد توقيعه على الخادم — وقت الختم من ساعة الخادم.
     *  آمن للإعادة: إن خُتم سابقًا بالتجزئة والنوع نفسيهما يعيد النجاح بلا كتابة، وإن اختلفا فخطأ صريح. */
    seal: (t, ref, uuid, { hash, kind, xml, digest, replaces }) => {
      if (replaces != null && (!UUID_RE.test(String(replaces)) || replaces === uuid)) return Promise.reject(err('bad-replaces', 'مرجع المستند المرفوض غير صالح'));
      if (digest != null && !/^[0-9a-f]{64}$/.test(String(digest))) return Promise.reject(err('bad-digest', 'بصمة المدخلات غير صالحة'));
      if (!HASH_RE.test(String(hash || ''))) return Promise.reject(err('bad-hash', 'تجزئة غير صالحة'));
      if (typeof xml !== 'string' || !xml.startsWith('<?xml') || xml.length > XML_MAX) return Promise.reject(err('bad-xml', 'النص الموقّع مفقود أو أكبر من المسموح'));
      return txn(t, ref, uuid, (c) => {
        const d = c.docs[uuid];
        if (d && d.state !== 'reserved') { if (d.hash === hash && d.kind === kind && (digest == null || d.digest === digest)) return { ret: { icv: d.icv, existing: true }, writes: [] }; throw err('sealed', 'المستند مختوم بتجزئة أخرى'); }
        const n = sealDoc(c, uuid, { hash, kind, at: now() });
        // التصحيح مرة واحدة لكل مرفوض: علامة لا تُنشأ إن وُجدت (تمنع تصحيحين متزامنين)
        const mark = replaces ? [{ path: 'zatca_chain_repl/' + c.egsId + '__' + replaces, fields: { chain: c.egsId, rejected: replaces, by: uuid }, pre: { exists: false } },
          // v56.343: المرفوضة تُعلَّم «صُحّحت» فتخرج من استعلام المتابعة (needFix) — لا يكبر مع تاريخ السلسلة
          { path: docPath(c.egsId, replaces), mask: true, fields: { needFix: '0', replacedBy: uuid }, pre: { exists: true } }] : [];
        return { ret: { icv: n.docs[uuid].icv }, writes: [head(n, ''), { ...docW(n, uuid, true, { xml, ...metaOf(xml), ...(digest ? { digest } : {}), ...(replaces ? { replaces } : {}) }), pre: { exists: true } }, ...mark] };
      });
    },
    /** نتيجة المنصة: REPORTED | CLEARED | REJECTED | NETWORK */
    /** extra.clearedXml: نص الفاتورة الضريبية المختوم من المنصة بعد اعتمادها — هو ما يُسلَّم للمشتري */
    /** v56.343: extra.msgs (رسائل المنصة كما هي، 10 على الأكثر) وextra.alert وextra.http تُحفظ مع آخر محاولة لشاشة المتابعة */
    result: (t, ref, uuid, status, extra = {}) => {
      const cx = extra && extra.clearedXml; if (cx != null && (status !== 'CLEARED' || typeof cx !== 'string' || cx.length > XML_MAX)) return Promise.reject(err('bad-cleared', 'نص الاعتماد غير صالح'));
      const info = lastTryInfo(extra);
      return txn(t, ref, uuid, (c) => { const n = applyResult(c, uuid, { status, at: now() });
        const fix = n.docs[uuid].state === 'rejected' ? { needFix: '1' } : {};
        return { ret: { state: n.docs[uuid].state }, writes: [{ ...docW(n, uuid, true, { ...(cx ? { clearedXml: cx } : {}), ...info, ...fix, leaseUntil: '' }), pre: { exists: true } }] }; });
    },
    /** إلغاء مسودة محجوزة لم تُختم، مع أثر تدقيق. شرط على مسار الإصدار (G3): لا يُسلَّم ولا يُطبع ولا يُرسل شيء قبل الختم. */
    release: (t, ref, uuid, why = '') => txn(t, ref, uuid, (c) => { const d = c.docs[uuid]; const n = releaseDraft(c, uuid);
      return { ret: { icv: n.icv }, writes: [head(n, ''), { path: docPath(c.egsId, uuid), del: true },
        { path: 'zatca_chain_void/' + c.egsId + '__' + uuid + '__' + d.icv, fields: { chain: c.egsId, uuid, icv: d.icv, pih: d.pih, at: now(), why: String(why).slice(0, 200) }, pre: { exists: false } }] }; }),
    /** v56.343 — قفل إرسال قصير (60 ثانية) داخل معاملة قبل إعادة الإرسال: نقرتان أو تبويبان لا يرسلان المستند مرتين معًا */
    lease: (t, ref, uuid, secs = 60) => txn(t, ref, uuid, (c) => {
      const d = c.docs[uuid];
      if (!d) throw err('not-found', 'المستند غير موجود');
      if (d.state !== 'queued') throw err('not-queued', 'المستند ليس معلّقًا');
      const n0 = Date.parse(now());
      if (d.leaseUntil && Date.parse(d.leaseUntil) > n0) throw err('busy', 'المستند يُرسل الآن من جلسة أخرى — حدّث الشاشة بعد دقيقة');
      const until = new Date(n0 + secs * 1000).toISOString();
      return { ret: { until }, writes: [{ path: docPath(c.egsId, uuid), mask: true, fields: { leaseUntil: until }, pre: { exists: true } }] };
    }),
    /** v56.343 — شاشة المتابعة: المعلّق والمرفوض والمقبول مع تحذير لهذا الجهاز، بلا النص الموقّع (select يستثني xml).
     *  ثلاثة استعلامات مساواة (لا تحتاج فهرسًا مركّبًا)، وحد لكل منها مع إعلام صريح عند تجاوزه. */
    async monitor(t, ref) {
      const ck = chainKey(ref), LIM = 300;
      const F = ['uuid', 'icv', 'kind', 'state', 'sealedAt', 'tries', 'lastTry', 'doneAt', 'msgs', 'alert', 'http', 'invId', 'issueDate', 'issueTime', 'replaces', 'replacedBy', 'leaseUntil'];
      const q = (coll, field, value, fields) => call(t, '/documents:runQuery', { structuredQuery: { from: [{ collectionId: coll }], limit: LIM + 1, ...(fields ? { select: { fields: fields.map(f => ({ fieldPath: f })) } } : {}),
        where: { compositeFilter: { op: 'AND', filters: [{ fieldFilter: { field: { fieldPath: 'chain' }, op: 'EQUAL', value: S(ck) } }, { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: S(value) } }] } } } })
        .then(rows => (Array.isArray(rows) ? rows : []).filter(r => r.document).map(r => { const o = fieldsOf(r.document); delete o.xml; delete o.clearedXml; delete o.digest; return o; }));   // احتياط فوق select
      // المرفوضة التي لم تُصحَّح فقط (needFix='1')؛ التصحيح يجعلها '0' في معاملة الختم نفسها
      const [queued, rejected, warned, h] = await Promise.all([q('zatca_chain_docs', 'state', 'queued', F), q('zatca_chain_docs', 'needFix', '1', F), q('zatca_chain_docs', 'warn', '1', F), getDoc(t, headPath(ck))]);
      const seen = new Set(); const docs = [];
      [...queued.slice(0, LIM), ...rejected.slice(0, LIM), ...warned.slice(0, LIM)].forEach(d => { if (!d.uuid || seen.has(d.uuid)) return; seen.add(d.uuid); docs.push(d); });
      const head0 = h ? fieldsOf(h) : null;
      return { docs, openDraft: (head0 && head0.open) || '', chainReady: !!head0, truncated: [queued, rejected, warned].some(a => a.length > LIM) };
    },
    /** الطابور: المستندات المختومة بانتظار الإرسال لهذا الجهاز */
    async queue(t, ref) {
      const ck = chainKey(ref), LIM = 500;
      const rows = await call(t, '/documents:runQuery', { structuredQuery: { from: [{ collectionId: 'zatca_chain_docs' }], limit: LIM + 1,
        where: { compositeFilter: { op: 'AND', filters: [{ fieldFilter: { field: { fieldPath: 'chain' }, op: 'EQUAL', value: S(ck) } }, { fieldFilter: { field: { fieldPath: 'state' }, op: 'EQUAL', value: S('queued') } }] } } } });
      const docs = (Array.isArray(rows) ? rows : []).filter(r => r.document);
      const c = newChain(ck);
      docs.slice(0, LIM).forEach(r => { const d = fieldsOf(r.document); delete d.xml; if (d.uuid) c.docs[d.uuid] = d; });
      // أكثر من 500 معلّق ⇒ يُعلَم صراحةً (لا إخفاء لمتأخر)
      return { ...queueReport(c, now()), truncated: docs.length > LIM };
    }
  };
}

/** يركّب مسار قراءة الطابور فقط، وفقط بـ ZATCA_CHAIN=1. يعيد true إن رُكّب. */
export function mountZatcaChain(app, { env = process.env, requireMember, rateLimit, T, fetchImpl = fetch, now, log = console } = {}) {
  if (!chainEnabled(env)) return false;
  const store = makeChainStore({ fetchImpl, ...(now ? { now } : {}) });
  const tenantOf = (req) => T.byId((req.user && req.user.tenant) || 'default') || T.def;
  const lim = rateLimit ? rateLimit({ windowMs: 60 * 1000, max: 30, keyFn: (r) => 'zchain:' + ((r.user && r.user.email) || r.ip) }) : (q, r, n) => n();
  app.get('/api/zatca/chain/queue', requireMember, lim, async (req, res) => {
    if (!CHAIN_ROLES.has(req.user && req.user.role)) return res.status(403).json({ error: 'متابعة طابور الفوترة للمفوَّضين فقط' });
    const egs = String((req.query && req.query.egs) || ''), envName = String((req.query && req.query.env) || '');
    if (!EGS_RE.test(egs) || !ENVS.includes(envName)) return res.status(400).json({ error: 'معرّف الجهاز أو البيئة غير صالح' });
    const t = tenantOf(req);
    if (!t || !t.sa) return res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' });
    try { res.json(await store.queue(t, { env: envName, egs })); }
    catch (e) { log.error('zatca/chain/queue', t.id, e.message); res.status(502).json({ error: 'تعذّرت قراءة الطابور' }); }
  });
  return true;
}
