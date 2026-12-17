/**
 * v56.329 — فاتورة م2 (G3): مسار إصدار الفواتير على الخادم — بيئة المطورين والمحاكاة فقط، والإنتاج مرفوض في الكود.
 * التسلسل لكل مستند (معرّفه UUID يولّده الطالب فيكون الطلب آمنًا للإعادة):
 *   1) بيانات البائع (org.einvCfg) وسجل الجهاز (org.zatcaEgs[الفرع][البيئة]) من قاعدة المنشأة بحساب الخدمة — لا من جسم الطلب.
 *   2) فحص المستند (docProblems) ← حجز العداد والتجزئة السابقة (server-zatca-chain) ← التوقيع على الخادم بمفتاح الجهاز المفكوك من الخزنة
 *   3) ختم السلسلة مع النص الموقّع وبصمة المدخلات ← ثم فقط الإرسال: المبسّطة «إبلاغ»، والضريبية «اعتماد».
 *   5) المرفوضة: تُصحَّح بفاتورة جديدة (معرّف وعداد وتجزئة جديدة) تحمل replaces = معرّف المرفوضة وتاريخ ووقت إصدارها الأصلي
 *      — توصية مُكتسَب ونفّذها المالك في 2026-12-16 («نفذ التوصيات»)، لا إشعار دائن لمستند لم يقبله النظام.
 *   4) نتيجة المنصة تُحفظ: مقبول/مرفوض نهائي، أو «في الطابور» عند انقطاع أو خطأ خادم (يُعاد إرسال النص نفسه لا مستند جديد).
 * لا يُعاد للطالب ما يُسلَّم للعميل قبل الختم، والضريبية لا تُعلَّم قابلة للتسليم قبل اعتمادها.
 * مطفأ: لا مسار إلا بـ ZATCA_ISSUE=1 مع ZATCA_CHAIN=1، وللمفوَّضين فقط في هذه المرحلة (تجربة المحاكاة، لا نقطة البيع).
 */
import crypto from 'node:crypto';
import { signInvoice, TYPE_CODE } from './zatca/invoice.js';
import { reportInvoice, clearInvoice, certFromToken } from './zatca/api.js';
import { sellerProblems } from './zatca/onboard.js';
import { open } from './zatca/vault.js';
import { docProblems, UUID_RE } from './zatca/chain.js';
import { chainEnabled, EGS_RE, makeChainStore } from './server-zatca-chain.js';
import { saTokenSource } from './server-billing.js';

export const ISSUE_ENVS = ['sandbox', 'simulation'];   // الإنتاج غير مدعوم هنا عمدًا — يحتاج موافقة المالك ومرحلة مستقلة
export const issueEnabled = (env = process.env) => env.ZATCA_ISSUE === '1' && chainEnabled(env);
const ISSUE_ROLES = new Set(['system_admin', 'general_management', 'head_office']);
const BR_RE = /^[A-Za-z0-9_-]{1,100}$/;
const err = (code, msg, status = 400) => Object.assign(new Error(msg), { code, status, own: true });
// حدود المستند قبل أي حجز (طلب ضخم لا يحجز رقمًا ثم يفشل ختمه فيقفل سلسلة الجهاز). قيمة افتراضية تقنية قابلة للتعديل بقرار المالك.
export const MAX_LINES = 300, MAX_TEXT = 200;

/** بصمة مدخلات المستند (بترتيب مفاتيح ثابت) — لمنع إعادة استعمال المعرّف نفسه لمحتوى مختلف */
export function inputDigest(d) {
  const pick = (o, ks) => Object.fromEntries(ks.filter(k => o && o[k] !== undefined).map(k => [k, o[k]]));
  const norm = (v) => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])])) : v;
  return crypto.createHash('sha256').update(JSON.stringify(norm(pick(d, ['kind', 'doc', 'id', 'lines', 'buyer', 'payment', 'reason', 'refId', 'note', 'deliveryDate', 'replaces'])))).digest('hex');
}
/** وقت الإصدار بتوقيت الرياض (UTC+3 بلا توقيت صيفي) */
export const ksaStamp = (iso) => { const t = new Date(Date.parse(iso) + 3 * 3600e3).toISOString(); return { issueDate: t.slice(0, 10), issueTime: t.slice(11, 19) }; };
/** ترجمة رد المنصة إلى حالة السلسلة */
export function outcomeOf(r, kind) {
  const j = (r && r.json) || {}; const st = j.reportingStatus || j.clearanceStatus || '';
  if (r && r.ok && (st === 'REPORTED' || st === 'CLEARED')) return kind === 'simplified' ? 'REPORTED' : 'CLEARED';
  if (r && (r.status === 400 || st === 'NOT_REPORTED' || st === 'NOT_CLEARED')) return 'REJECTED';
  return 'NETWORK';   // انقطاع، مهلة، 401/303/429/5xx… يبقى في الطابور ويُعاد بالنص نفسه (مع تنبيه للحالتين الأوليين)
}
/** تنبيه إعداد لا يحلّه التكرار: 401 شهادة الجهاز منتهية أو ملغاة، 303 الاعتماد موقوف لدى المنصة (يُبلَّغ بدله) */
// v56.343: 409 = المنصة استلمت هذا المستند سابقًا (ضاع ردها الأول) — يبقى معلّقًا بتنبيه مطابقة، ولا يُعاد إرساله من الشاشة
export const alertOf = (r) => !r ? '' : r.status === 401 ? 'csid' : r.status === 303 ? 'clearance-off' : r.status === 409 ? 'already-submitted' : '';
/** حدود المستند قبل الحجز */
export function sizeProblems(d) {
  const p = []; const L = Array.isArray(d.lines) ? d.lines : [];
  if (L.length > MAX_LINES) p.push('عدد البنود أكثر من ' + MAX_LINES);
  const long = (v) => typeof v === 'string' && v.length > MAX_TEXT;
  if (L.some(l => l && typeof l === 'object' && (long(l.name) || long(l.unit) || long(l.exemptReason)))) p.push('نص بند أطول من ' + MAX_TEXT + ' حرفًا');
  if (['id', 'reason', 'refId', 'note', 'payment', 'deliveryDate'].some(k => long(d[k]))) p.push('حقل أطول من ' + MAX_TEXT + ' حرفًا');
  if (JSON.stringify(d.buyer || {}).length > 2000) p.push('بيانات المشتري أطول من المسموح');
  return p;
}
const msgsOf = (r) => { const v = r && r.json && r.json.validationResults; return v ? [...(v.errorMessages || []), ...(v.warningMessages || [])].slice(0, 10).map(m => ({ type: m.type || '', code: m.code || '', category: m.category || '', message: String(m.message || '').slice(0, 300) })) : []; };
const stampOf = (xml) => { const m = /<cbc:IssueDate>(\d{4}-\d{2}-\d{2})<\/cbc:IssueDate><cbc:IssueTime>(\d{2}:\d{2}:\d{2})<\/cbc:IssueTime>/.exec(String(xml || '')); return m ? { issueDate: m[1], issueTime: m[2] } : null; };
const qrOf = (xml) => { const m = /<cbc:ID>QR<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject[^>]*>([^<]+)</.exec(String(xml || '')); return m ? m[1] : ''; };

export function makeIssuer({ store, loadOrg, vaultOf, api = { reportInvoice, clearInvoice }, now = () => new Date().toISOString() }) {
  async function device(t, env, branchId) {
    if (!ISSUE_ENVS.includes(env)) throw err('env', 'الإصدار هنا لبيئة المطورين أو المحاكاة فقط');
    if (!BR_RE.test(String(branchId || ''))) throw err('branch', 'معرّف الفرع غير صالح');
    const org = (await loadOrg(t)) || {};
    const egs = (((org.zatcaEgs || {})[branchId]) || {})[env];
    if (!egs || !egs.vault || !EGS_RE.test(String(egs.egsId || '')) || egs.env !== env) throw err('no-egs', 'لا جهاز مسجّل لهذا الفرع في هذه البيئة', 409);
    const c = org.einvCfg || {}, co = org.company || {};
    const s = { name: c.name || co.name || '', vat: c.vat || co.taxNumber || '', crn: c.crn || co.commercialReg || '', address: c.address || {} };
    const bad = sellerProblems(s); if (bad.length) throw err('seller', 'بيانات المنشأة ناقصة: ' + bad.join('، '), 409);
    return { egs, seller: { name: s.name, vat: s.vat, idValue: s.crn, idScheme: 'CRN', address: s.address }, ref: { env, egs: egs.egsId } };
  }
  const secrets = (t, env, egs) => { const v = open(egs.vault, 'egs|' + env + '|' + egs.egsId, vaultOf(t)); if (!v || !v.privateKeyPem || !v.production) throw err('vault', 'أسرار الجهاز ناقصة', 409); return v; };
  async function send(t, ref, uuid, env, sec, kind, xml, hash) {
    const auth = { token: sec.production.token, secret: sec.production.secret };
    let r; try { r = await (kind === 'simplified' ? api.reportInvoice : api.clearInvoice)(env, auth, { xml, hash, uuid }); } catch { r = null; }
    const status = outcomeOf(r, kind);
    const cleared = status === 'CLEARED' && r.json && typeof r.json.clearedInvoice === 'string' ? Buffer.from(r.json.clearedInvoice, 'base64').toString('utf8') : null;
    const alert = alertOf(r), messages = msgsOf(r);
    // v56.343: سبب آخر محاولة يُحفظ مع المستند (رسائل المنصة، رمز HTTP، التنبيه) لتعرضه شاشة المتابعة
    const { state } = await store.result(t, ref, uuid, status, { ...(cleared ? { clearedXml: cleared } : {}), msgs: messages, http: (r && Number(r.status)) || 0, alert });
    return { state, messages, ...(alert ? { alert } : {}), ...(cleared ? { clearedXml: cleared } : {}) };
  }
  /** ما يُعاد للطالب: الضريبية لا QR ولا تسليم قبل الاعتماد، وبعده من نص المنصة المختوم؛ المرفوض لا يُسلَّم */
  const view = (kind, state, ownXml, clearedXml) => {
    const ok = kind === 'simplified' ? state !== 'rejected' : state === 'cleared';
    const xml = kind === 'standard' ? (state === 'cleared' ? clearedXml || ownXml : '') : ownXml;
    return { deliverable: ok, qr: ok ? qrOf(xml) : '' };
  };
  return {
    /** تهيئة سلسلة جهاز في المحاكاة أو بيئة المطورين من البداية الرسمية (العداد 1). الحماية الفعلية: init يرفض رأسًا موجودًا،
     *  فلا تُصفَّر سلسلة قائمة. (العداد في سجل المنشأة يكتبه المتصفح، فلا يُعتمد عليه.) */
    async initChain(t, { env, branchId }) {
      const { ref } = await device(t, env, branchId);
      return store.init(t, ref);
    },
    /** v56.343 — شاشة المتابعة: مستندات تحتاج انتباهًا لجهاز الفرع في البيئة (قراءة فقط) */
    async monitor(t, { env, branchId }) {
      const { ref } = await device(t, env, branchId);
      return store.monitor(t, ref);
    },
    /** v56.343 — إعادة إرسال مستند معلّق (في الطابور) بالنص الموقّع نفسه ورقمه نفسه — لا مستند جديد ولا توقيع جديد */
    async resend(t, { env, branchId, uuid }) {
      if (!UUID_RE.test(String(uuid || ''))) throw err('uuid', 'معرّف المستند ليس UUID');
      const { egs, ref } = await device(t, env, branchId);
      const prev = await store.signed(t, ref, uuid);
      if (!prev) throw err('not-found', 'المستند غير موجود في سلسلة هذا الجهاز', 404);
      if (prev.state !== 'queued') throw err('not-queued', 'المستند ليس معلّقًا (حالته: ' + prev.state + ') — لا يُعاد إرساله', 409);
      if (prev.alert === 'already-submitted') throw err('already-submitted', 'المنصة استلمت هذا المستند سابقًا — طابِق حالته في بوابة «فاتورة» قبل أي إرسال', 409);
      const sec = secrets(t, env, egs);
      // قفل إرسال قصير داخل معاملة: لا إرسالان متزامنان للمستند نفسه
      try { await store.lease(t, ref, uuid); } catch (e) { if (e && e.code === 'busy') throw err('busy', String(e.message).replace(/^busy: /, ''), 409); if (e && e.code === 'not-queued') throw err('not-queued', 'المستند لم يعد معلّقًا — حدّث الشاشة', 409); throw e; }
      const o = await send(t, ref, uuid, env, sec, prev.kind, prev.xml, prev.hash);
      return { uuid, icv: prev.icv, state: o.state, messages: o.messages, ...(o.alert ? { alert: o.alert } : {}), ...view(prev.kind, o.state, prev.xml, o.clearedXml) };
    },
    async issue(t, { env, branchId, uuid, doc }) {
      if (!UUID_RE.test(String(uuid || ''))) throw err('uuid', 'معرّف المستند ليس UUID');
      const d = doc && typeof doc === 'object' ? doc : {};
      const { egs, seller, ref } = await device(t, env, branchId);
      const probs = [...sizeProblems(d), ...docProblems({ ...d, seller })]; if (probs.length) throw err('doc', 'المستند ناقص: ' + probs.join('، '));
      const digest = inputDigest(d);
      const prev = await store.signed(t, ref, uuid);
      if (prev && prev.state !== 'reserved') {
        if (prev.digest !== digest) throw err('uuid-reused', 'المعرّف مستعمل لمستند بمحتوى مختلف', 409);
        if (prev.state !== 'queued') return { uuid, icv: prev.icv, state: prev.state, hash: prev.hash, ...view(prev.kind, prev.state, prev.xml, prev.clearedXml), existing: true };
        const sec = secrets(t, env, egs);
        const o = await send(t, ref, uuid, env, sec, prev.kind, prev.xml, prev.hash);
        return { uuid, icv: prev.icv, hash: prev.hash, ...o, ...view(prev.kind, o.state, prev.xml, o.clearedXml), existing: true };
      }
      // تصحيح مستند مرفوض: يجب أن يكون المرجع مرفوضًا فعلًا ومن النوع نفسه، ويأخذ تاريخ ووقت إصداره الأصلي (تاريخ المعاملة)
      let stamp = null;
      if (d.replaces != null) {
        if (!UUID_RE.test(String(d.replaces)) || d.replaces === uuid) throw err('replaces', 'مرجع المستند المرفوض غير صالح');
        const old = await store.signed(t, ref, d.replaces);
        if (!old || old.state !== 'rejected') throw err('replaces', 'المرجع ليس مستندًا مرفوضًا من هذا الجهاز', 409);
        const oldType = (/<cbc:InvoiceTypeCode[^>]*>(\d+)<\/cbc:InvoiceTypeCode>/.exec(String(old.xml || '')) || [])[1];
        if (old.kind !== d.kind || oldType !== TYPE_CODE[d.doc || 'invoice']) throw err('replaces', 'نوع التصحيح (مبسّطة/ضريبية، فاتورة/دائن/مدين) يجب أن يطابق نوع المرفوض', 409);
        stamp = stampOf(old.xml); if (!stamp) throw err('replaces', 'تعذّر قراءة تاريخ المرفوض', 409);
        const by = await store.replacedBy(t, ref, d.replaces); if (by && by !== uuid) throw err('replaces', 'المرفوض صُحّح سابقًا بالمستند ' + by, 409);
      }
      const sec = secrets(t, env, egs);
      const { icv, pih } = await store.reserve(t, ref, uuid);
      let signed;
      try {
        const { issueDate, issueTime } = stamp || ksaStamp(now());
        const { replaces, ...dd } = d;
        signed = signInvoice({ ...dd, uuid, icv, pih, issueDate, issueTime, seller, buyer: d.kind === 'standard' ? d.buyer : (d.buyer || null) }, certFromToken(sec.production.token), sec.privateKeyPem);
        await store.seal(t, ref, uuid, { hash: signed.hash, kind: d.kind, xml: signed.xml, digest, ...(d.replaces ? { replaces: d.replaces } : {}) });
      } catch (e) {
        // لم يُختم ⇒ لم يُسلَّم ولم يُرسل شيء: تُلغى المسودة بأثر تدقيق فلا تقفل سلسلة الجهاز
        await store.release(t, ref, uuid, 'فشل التوقيع أو الختم: ' + String((e && e.code) || 'error')).catch(() => {});
        if (d.replaces && e && e.code === 'conflict') throw err('replaces', 'المرفوض صُحّح سابقًا بطلب متزامن', 409);
        throw e;
      }
      // بعد الختم فقط: الإرسال. المبسّطة قابلة للتسليم الآن (تُبلَّغ خلال 24 ساعة)، والضريبية بعد الاعتماد.
      const o = await send(t, ref, uuid, env, sec, d.kind, signed.xml, signed.hash);
      return { uuid, icv, hash: signed.hash, ...o, ...view(d.kind, o.state, signed.xml, o.clearedXml) };
    }
  };
}

/** يركّب مسارَي التهيئة والإصدار فقط بـ ZATCA_ISSUE=1 وZATCA_CHAIN=1. يعيد true إن رُكّبا. */
export function mountZatcaIssue(app, { env = process.env, express, requireMember, requireFeature, rateLimit, T, issuer, log = console } = {}) {
  if (!issueEnabled(env)) return false;
  const json = express ? express.json({ limit: '256kb' }) : (q, r, n) => n();
  const lim = rateLimit ? rateLimit({ windowMs: 60 * 1000, max: 30, keyFn: (r) => 'zissue:' + ((r.user && r.user.email) || r.ip) }) : (q, r, n) => n();
  const feat = requireFeature ? requireFeature('zatca') : (q, r, n) => n();
  const tenantOf = (req) => T.byId((req.user && req.user.tenant) || 'default') || T.def;
  const guard = (req, res) => {
    if (!ISSUE_ROLES.has(req.user && req.user.role)) { res.status(403).json({ error: 'إصدار الفواتير التجريبية للمفوَّضين فقط' }); return null; }
    const t = tenantOf(req); if (!t || !t.sa) { res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' }); return null; }
    return t;
  };
  // أخطاؤنا فقط تُعاد بنصها؛ أخطاء Firestore وغيرها رسالة عامة (لا تسريب لنص داخلي)
  const fail = (res, t, where, e) => { if (e && e.own) return res.status(e.status).json({ error: e.message, code: e.code });
    if (e && /^(bad-|pending-seal|no-chain|exists|final|kind-mismatch)/.test(String(e.code || ''))) return res.status(409).json({ error: String(e.message || ''), code: e.code });
    log.error('zatca/' + where, t && t.id, e && e.message); return res.status(502).json({ error: 'تعذّر إكمال الطلب — أعد المحاولة بالمعرّف نفسه' }); };
  app.post('/api/zatca/chain/init', requireMember, feat, lim, json, async (req, res) => {
    const t = guard(req, res); if (!t) return; const b = req.body || {};
    try { res.json(await issuer.initChain(t, { env: b.env, branchId: b.branchId })); } catch (e) { fail(res, t, 'chain/init', e); }
  });
  app.post('/api/zatca/issue', requireMember, feat, lim, json, async (req, res) => {
    const t = guard(req, res); if (!t) return; const b = req.body || {};
    try { const r = await issuer.issue(t, { env: b.env, branchId: b.branchId, uuid: b.uuid, doc: b.doc });
      log.log('zatca/issue', t.id, b.env, b.branchId, r.icv, r.state); res.json(r); }
    catch (e) { fail(res, t, 'issue', e); }
  });
  // v56.343 — شاشة المتابعة: قراءة المعلّق والمرفوض، وإعادة إرسال المعلّق بالنص نفسه (المفوَّضون فقط، المحاكاة وبيئة المطورين)
  app.get('/api/zatca/monitor', requireMember, feat, lim, async (req, res) => {
    const t = guard(req, res); if (!t) return; const q = req.query || {};
    try { res.json(await issuer.monitor(t, { env: String(q.env || ''), branchId: String(q.branchId || '') })); } catch (e) { fail(res, t, 'monitor', e); }
  });
  app.post('/api/zatca/resend', requireMember, feat, lim, json, async (req, res) => {
    const t = guard(req, res); if (!t) return; const b = req.body || {};
    try { const r = await issuer.resend(t, { env: b.env, branchId: b.branchId, uuid: b.uuid });
      log.log('zatca/resend', t.id, b.env, b.branchId, r.icv, r.state); res.json(r); }
    catch (e) { fail(res, t, 'resend', e); }
  });
  return true;
}

/** قارئ بيانات المنشأة (platform/rms8_org وأجزاؤها) بحساب الخدمة — النمط نفسه في server-posdev.js */
export function makeOrgLoader({ fetchImpl = fetch } = {}) {
  const tokens = new Map();
  const tok = (t) => { if (!tokens.has(t.id)) tokens.set(t.id, saTokenSource(t.sa, { fetchImpl })); return tokens.get(t.id)(); };
  const get = async (t, path) => { const r = await fetchImpl('https://firestore.googleapis.com/v1/projects/' + (t.dataProject || t.projectId) + '/databases/(default)/documents/' + path, { headers: { authorization: 'Bearer ' + await tok(t) } });
    if (r.status === 404) return {}; const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
    const o = {}; Object.entries(j.fields || {}).forEach(([k, f]) => { o[k] = f.stringValue ?? (f.integerValue != null ? Number(f.integerValue) : undefined); }); return o; };
  return async (t) => { const h = await get(t, 'platform/rms8_org'); const parts = Number(h.parts) || 1; let text = h.value;
    if (parts > 1) { if (parts > 500) throw new Error('org parts'); const ch = []; for (let i = 0; i < parts; i++) ch.push((await get(t, 'platform/rms8_org__' + (h.ver ? h.ver + '_' : '') + i)).chunk || ''); text = ch.join(''); }
    return text ? JSON.parse(text) : {}; };
}
/** تركيب كامل من server.js: المخزن والقارئ والخزنة */
export function mountZatcaIssueDefault(app, { express, requireMember, requireFeature, rateLimit, T, vaultOf }) {
  if (!issueEnabled()) return false;
  const issuer = makeIssuer({ store: makeChainStore(), loadOrg: makeOrgLoader(), vaultOf });
  return mountZatcaIssue(app, { express, requireMember, requireFeature, rateLimit, T, issuer });
}
