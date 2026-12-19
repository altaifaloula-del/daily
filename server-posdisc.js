/**
 * v56.374 — اعتماد خصم نقطة البيع برمز الإدارة على جهاز الكاشير (دراسة «عروض وخصومات نقطة البيع»، قرار المالك 2026-12-19).
 * POST /api/pos/disc-approve  { branchId, approverId, pin, sig, owner }
 * لماذا الخادم: أجهزة الفروع لا تقرأ تجزئات الرموز (الدليل rms8_dir بلا pinHash عمدًا) — فلا يُتحقق من الرمز على الجهاز.
 * • الطالب عضو نشط من فرع الطلب (أو مركزي/مدير منصة) — العضوية بحساب الخدمة لا من جسم الطلب.
 * • المعتمِد من مستند المنشأة: مستخدم نشط بدور إداري (مسؤول النظام أو الإدارة العليا)، وفوق السقف الكلي مسؤول النظام وحده.
 * • الرمز يُتحقق منه هنا (PBKDF2 أو التجزئة القديمة) ولا يُعاد للجهاز ولا يُسجَّل. قفل 15 دقيقة بعد 5 محاولات خاطئة لكل معتمِد.
 * • كل اعتماد ناجح يُكتب سجلًا دائمًا pos_disc_log/<id> (القواعد تمنع العملاء: لا قراءة ولا كتابة) بالفرع والمعتمِد والطالب وبصمة السلة.
 * • لا يعمل إلا مع org.posCfg.discCtl.on === true.
 */
import crypto from 'crypto';
import { saTokenSource } from './server-billing.js';
import { memberInBranch } from './server-poscredit.js';

const KEY = /^[A-Za-z0-9_-]{1,120}$/;
const HEX = /^[a-f0-9]{64}$/;
export const DISC_ADMIN_ROLES = ['system_admin', 'general_management'];
export const DISC_MAX_TRIES = 5, DISC_LOCK_MS = 15 * 60 * 1000;
/** (المراجعة الأمنية ج2) سقف يومي لكل معتمِد من كل الطالبين معًا — يحد التخمين الموزّع، ولا يقفل المالك بمحاولات طالب واحد (قفله على نفسه) */
export const DISC_DAY_TRIES = 20, DISC_DAY_MS = 24 * 3600 * 1000;
const PIN_KDF_ITER = 600000;   // مطابق لـ App.jsx

/** تحقق نقي من جسم الطلب */
export function discApproveInput(b) {
  const x = b || {};
  if (Object.keys(x).some(k => !['branchId', 'approverId', 'pin', 'sig', 'owner'].includes(k))) return { err: 'حقول غير متوقعة' };
  if (!KEY.test(String(x.branchId || ''))) return { err: 'الفرع غير صالح' };
  if (!KEY.test(String(x.approverId || ''))) return { err: 'المعتمِد غير صالح' };
  if (typeof x.pin !== 'string' || !/^\d{4,8}$/.test(x.pin)) return { err: 'الرمز غير صالح' };
  if (!HEX.test(String(x.sig || ''))) return { err: 'بصمة السلة غير صالحة' };
  if (x.owner != null && typeof x.owner !== 'boolean') return { err: 'حقل غير صالح' };
  return { v: { branchId: x.branchId, approverId: x.approverId, pin: x.pin, sig: x.sig, owner: x.owner === true } };
}

/** المعتمِد من مستند المنشأة — أو سبب الرفض */
export function discApprover(org, approverId, owner) {
  const u = ((org && org.users) || []).find(x => x && x.id === approverId);
  if (!u || u.isActive === false) return { err: 'المعتمِد غير موجود أو موقوف' };
  if (!DISC_ADMIN_ROLES.includes(u.role)) return { err: 'المعتمِد ليس من الإدارة' };
  if (owner && u.role !== 'system_admin') return { err: 'تجاوز السقف الكلي للمالك (مسؤول النظام) وحده' };
  if (!u.pinHash) return { err: 'لا رمز سري لهذا المعتمِد — يضبطه من «المستخدمون»' };
  return { u };
}

/** التحقق من الرمز — مطابق لـ pinCheck في App.jsx (p2$ = PBKDF2، وإلا التجزئة القديمة). غير متزامن: لا يحجب الخادم عن بقية المنشآت */
export async function pinVerify(pin, stored, prefix = 'pin:') {
  const st = String(stored || ''); if (!st) return false;
  const eq = (a, b) => { const A = Buffer.from(String(a)), B = Buffer.from(String(b)); return A.length === B.length && crypto.timingSafeEqual(A, B); };
  if (st.startsWith('p2$')) { const [, salt, h] = st.split('$'); if (!salt || !h) return false;
    const k = await new Promise((ok, no) => crypto.pbkdf2(String(pin), Buffer.from(salt, 'utf8'), PIN_KDF_ITER, 32, 'sha256', (e, d) => (e ? no(e) : ok(d))));
    return eq(k.toString('hex'), h); }
  return eq(crypto.createHash('sha256').update(prefix + pin + '::rms8').digest('hex'), st);
}

/** قفل المحاولات في ذاكرة الخادم لكل منشأة ومعتمِد */
export function discLock(now = Date.now, max = DISC_MAX_TRIES, ms = DISC_LOCK_MS) {
  const M = new Map();
  return {
    left: (k) => { const r = M.get(k); return r && r.until > now() ? Math.ceil((r.until - now()) / 60000) : 0; },
    fail: (k) => { const r = M.get(k) || {}; const n = (r.until && r.until <= now() ? 0 : (r.n || 0)) + 1;
      M.set(k, n >= max ? { n: 0, until: now() + ms } : { n }); return n >= max ? Math.ceil(ms / 60000) : 0; },
    ok: (k) => { M.delete(k); },
  };
}

const FETCH_MS = 10000;
const S = (v) => ({ stringValue: String(v) });
const val = (f) => !f ? undefined : 'stringValue' in f ? f.stringValue : 'booleanValue' in f ? f.booleanValue : 'integerValue' in f ? Number(f.integerValue) : 'arrayValue' in f ? (f.arrayValue.values || []).map(val) : undefined;
const fieldsOf = (d) => { const o = {}; Object.entries((d && d.fields) || {}).forEach(([k, f]) => { o[k] = val(f); }); return o; };

export function mountPosDisc(app, { express, requireMember, rateLimit, T, fetchImpl = fetch, log = console, orgLoader = null, now = Date.now, timeoutMs = FETCH_MS, idOf = null }) {
  const json = express.json({ limit: '4kb' });
  const lim = rateLimit({ windowMs: 60 * 1000, max: 12, keyFn: (r) => 'pd:' + String((r.user && r.user.tenant) || 'default') + ':' + String((r.user && r.user.email) || '').toLowerCase() });
  const lock = discLock(now), dayLock = discLock(now, DISC_DAY_TRIES, DISC_DAY_MS);
  const tokens = new Map();
  const tenantOf = (req) => T.byId((req.user && req.user.tenant) || 'default') || T.def;
  const tok = (t) => { if (!tokens.has(t.id)) tokens.set(t.id, saTokenSource(t.sa, { fetchImpl })); return tokens.get(t.id)(); };
  const root = (t) => 'projects/' + (t.dataProject || t.projectId) + '/databases/(default)';
  const api = (t) => 'https://firestore.googleapis.com/v1/' + root(t);
  const tfetch = async (u, init = {}) => { const ac = typeof AbortController === 'function' ? new AbortController() : null; const tm = ac ? setTimeout(() => ac.abort(), timeoutMs) : null;
    try { return await fetchImpl(u, { ...init, ...(ac ? { signal: ac.signal } : {}) }); } finally { if (tm) clearTimeout(tm); } };
  const call = async (t, path, body, method = 'POST') => {
    const r = await tfetch(api(t) + path, { method, headers: { authorization: 'Bearer ' + await tok(t), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
    return j;
  };
  const getDoc = (t, path) => call(t, '/documents/' + path, null, 'GET');
  const loadOrg = orgLoader || (async (t) => {
    const h = fieldsOf(await getDoc(t, 'platform/rms8_org')); const parts = Number(h.parts) || 1; let text = h.value;
    if (parts > 1) { if (parts > 500) throw new Error('org parts'); const ch = [];
      for (let i = 0; i < parts; i++) ch.push(fieldsOf(await getDoc(t, 'platform/rms8_org__' + (h.ver ? h.ver + '_' : '') + i)).chunk || '');
      text = ch.join(''); }
    return text ? JSON.parse(text) : {};
  });
  const member = async (t, email) => { const [md, ad] = await Promise.all([getDoc(t, 'members/' + encodeURIComponent(email)), getDoc(t, 'platform/admins')]);
    const m = fieldsOf(md); return { m, admin: (fieldsOf(ad).emails || []).some(e => String(e || '').toLowerCase() === email) && (!md || m.active === true) }; };
  const newId = idOf || (() => 'da_' + crypto.randomBytes(12).toString('hex'));

  app.post('/api/pos/disc-approve', requireMember, lim, json, async (req, res) => {
    const email = String((req.user || {}).email || '').toLowerCase();
    const inp = discApproveInput(req.body); if (inp.err) return res.status(400).json({ error: inp.err });
    const q = inp.v; const t = tenantOf(req);
    if (!t || !t.sa) return res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' });
    let M; try { M = await member(t, email); } catch (e) { log.error('pos/disc-approve member', t.id, e.message); return res.status(502).json({ error: 'تعذّر التحقق من العضوية' }); }
    if (!memberInBranch(M.m, q.branchId, M.admin)) return res.status(403).json({ error: 'لا صلاحية على هذا الفرع' });
    let org; try { org = await loadOrg(t); } catch (e) { log.error('pos/disc-approve org', t.id, e.message); return res.status(502).json({ error: 'تعذّرت قراءة إعداد المنشأة' }); }
    if (!(((org || {}).posCfg || {}).discCtl || {}).on) return res.status(409).json({ error: 'صلاحيات الخصم غير مفعّلة للمنشأة' });
    const A = discApprover(org, q.approverId, q.owner); if (A.err) return res.status(422).json({ ok: false, error: A.err });
    // القفل لكل (معتمِد + طالب): محاولات طالب واحد تقفله هو لا المالك على كل الفروع؛ والسقف اليومي للمعتمِد من كل الطالبين
    const lk = t.id + ':' + q.approverId + ':' + email, dk = t.id + ':' + q.approverId; const left = lock.left(lk) || dayLock.left(dk);
    if (left) return res.status(429).json({ ok: false, error: 'محاولات خاطئة كثيرة — أُوقف الاعتماد بهذا المعتمِد ' + left + ' دقيقة' });
    let good = false; try { good = await pinVerify(q.pin, A.u.pinHash); } catch (e) { log.error('pos/disc-approve kdf', t.id, e.message); return res.status(502).json({ error: 'تعذّر التحقق' }); }
    if (!good) { const m = lock.fail(lk) || dayLock.fail(dk); log.log('pos/disc-approve', t.id, 'bad-pin', q.branchId, 'approver=' + q.approverId, 'by=' + email);
      return res.status(422).json({ ok: false, error: m ? 'محاولات خاطئة كثيرة — أُوقف الاعتماد بهذا المعتمِد ' + m + ' دقيقة' : 'الرمز غير صحيح' }); }
    lock.ok(lk);
    const id = newId();
    try {
      await call(t, '/documents:commit', { writes: [{ update: { name: root(t) + '/documents/pos_disc_log/' + id, fields: { branchId: S(q.branchId), approverId: S(A.u.id), approver: S(A.u.name || ''), role: S(A.u.role), sig: S(q.sig), owner: { booleanValue: q.owner }, by: S(email) } },
        currentDocument: { exists: false }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] });
    } catch (e) { log.error('pos/disc-approve log', t.id, e.message); return res.status(502).json({ error: 'تعذّر حفظ سجل الاعتماد' }); }
    log.log('pos/disc-approve', t.id, 'ok', q.branchId);
    return res.json({ ok: true, apprId: id, name: A.u.name || '', approverId: A.u.id, at: new Date(now()).toISOString() });
  });
}
