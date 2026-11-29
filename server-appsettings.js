/**
 * v56.72 — تفويض تعديل «إعدادات التطبيق» (قرار المالك: «مسؤول النظام مع إمكانية أن يضع مسؤول النظام صلاحية لمن أراد»).
 * POST /api/app-settings/flip  { appId, key, on }  ⇒  { ok, on, again? }
 * • قواعد Firestore لا تسمح بكتابة مستند المنشأة (platform/rms8_org) إلا للمدير — وفيه الأدوار والفروع والمستخدمون، فلا يُفتح للمفوَّض.
 *   لذلك يكتب الخادم بحساب خدمة المنشأة، ولمفاتيح بعينها فقط (APS_SERVER_KEYS في settings-registry.js — القائمة نفسها في الواجهة).
 * • الترتيب: حد بالعنوان ← التحقق من الهوية ← حد بالمستخدم ← محلل JSON صغير (2kb).
 * • يُقرأ مستند المنشأة طازجًا ويُشترط (apsDelegateOk): appSettingsUi.on === true، وبريد الطالب ضمن editors[appId]، والطالب مستخدم نشط
 *   في org.users بدور مركزي غير «عرض فقط» (APS_DELEGATE_ROLES)، والمفتاح في القائمة المسموحة. الهوية والدور من الرمز (requireMember).
 * • (المراجعة الأمنية v56.72) حماية الحصة: 5/دقيقة و60/يوم لكل مستخدم و300/يوم لكل منشأة، وفحص أولي رخيص من نسخة منشأة مخزّنة 60 ثانية
 *   يرفض غير المفوَّض قبل القراءة الطازجة (قد يتأخر قبول مفوَّض أُضيف للتو حتى 60 ثانية — الرفض وحده يُخزَّن).
 * • (المراجعة الأمنية v56.72) لا تفريغ لأجزاء نسخة جديدة إلا عند تعارض مؤكد (لم يُطبَّق الالتزام)؛ أي خطأ آخر ⇒ إعادة قراءة الرأس:
 *   يشير إلى نسختنا ⇒ نجاح؛ لا يشير ⇒ تُفرَّغ؛ تعذّرت القراءة ⇒ لا تفريغ (الأجزاء اليتيمة لا تضر).
 * • الكتابة بشرط مسبق (currentDocument.updateTime لرأس المستند المقروء) — كتابة متزامنة من الواجهة لا تُمحى أبدًا؛ التعارض ⇒ قراءة جديدة
 *   وإعادة (حتى 3 مرات). شكل التخزين كما يكتبه storage.js (fsWriteIf) حرفيًا: الرأس { parts, updatedAt, value, [ver], [cv] }،
 *   والمستند الكبير أجزاء rms8_org__<ver>_<i> = { chunk } تُكتب أولًا بنسخة جديدة ثم يُحوَّل الرأس إليها ذريًا.
 * • سجل التدقيق (audit_log) في الالتزام نفسه مع الرأس — يُكتبان معًا أو لا يُكتب أيهما — بالحقول وحدود القواعد نفسها.
 * • لا يعيد بريد أي مستخدم آخر في الردود، ولا يسجّل البريد في سجل الخادم.
 */
import crypto from 'crypto';
import { saTokenSource } from './server-billing.js';
import { APS_APPS, APS_DELEGATE_ROLES, apsOn, apsDelegateOk, apsUserOf, apsEmail, apsServerKey, apsServerFlip, apsToggleTitle } from './settings-registry.js';

const ORG = 'platform/rms8_org';
const CHUNK_BYTES = 900000;     // مطابق لـ storage.js
const MAX_PARTS = 500;          // مطابق لـ storage.js والقواعد
const CHUNK_BATCH = 2;          // جزآن (≈1.8MB قبل الترميز) لكل طلب — هامش واسع تحت حد الطلب الواحد (10MiB) مع ترميز JSON
const FETCH_MS = 10000;
const TRIES = 3;

/** نسخة الخادم من splitUtf8 في storage.js (حرفيًا — اختبار تطابق في tests/aps-delegate-72.test.mjs) */
export function splitUtf8(s, maxBytes = CHUNK_BYTES) {
  const out = [];
  let start = 0, bytes = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const pair = c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length;
    const n = c < 0x80 ? 1 : c < 0x800 ? 2 : pair ? 4 : 3;
    if (bytes + n > maxBytes && i > start) { out.push(s.slice(start, i)); start = i; bytes = 0; }
    bytes += n;
    if (pair) i++;
  }
  out.push(s.slice(start));
  return out;
}

/** تحقق نقي من جسم الطلب */
export function apsFlipInput(b) {
  const x = b;
  if (!x || typeof x !== 'object' || Array.isArray(x)) return { err: 'طلب غير صالح' };
  if (Object.keys(x).some(k => !['appId', 'key', 'on'].includes(k))) return { err: 'حقول غير متوقعة' };
  if (typeof x.appId !== 'string' || !Object.prototype.hasOwnProperty.call(APS_APPS, x.appId)) return { err: 'التطبيق غير صالح' };
  if (typeof x.key !== 'string' || !/^[A-Za-z][\w]{0,60}$/.test(x.key)) return { err: 'البند غير صالح' };
  if (typeof x.on !== 'boolean') return { err: 'القيمة غير صالحة' };
  return { v: { appId: x.appId, key: x.key, on: x.on } };
}

const S = (v) => ({ stringValue: String(v) });
const I = (n) => ({ integerValue: String(Math.trunc(Number(n) || 0)) });
const val = (f) => !f ? undefined : 'stringValue' in f ? f.stringValue : 'integerValue' in f ? Number(f.integerValue) : 'doubleValue' in f ? Number(f.doubleValue) : 'booleanValue' in f ? f.booleanValue
  : 'arrayValue' in f ? (f.arrayValue.values || []).map(val) : 'timestampValue' in f ? f.timestampValue : 'nullValue' in f ? null : undefined;
const fieldsOf = (d) => { const o = {}; Object.entries((d && d.fields) || {}).forEach(([k, f]) => { o[k] = val(f); }); return o; };
const chunkPath = (ver, i) => ORG + '__' + (ver ? ver + '_' : '') + i;
const newVer = (now) => Number(now).toString(36) + crypto.randomBytes(4).toString('hex').slice(0, 5);

/**
 * كتابات النسخة الجديدة (نقية): { chunks: [[{update}…]…] دفعات الأجزاء، head: حقول الرأس }.
 * الرأس مطابق لـ fsWriteIf: جزء واحد ⇒ { parts:1, updatedAt, value, cv }؛ أجزاء ⇒ { parts, updatedAt, value:'', ver, cv }.
 */
export function apsOrgWrites({ docRoot, text, now, cv = 0, ver = '' }) {
  const parts = splitUtf8(text);
  if (parts.length > MAX_PARTS) { const e = new Error('doc-too-large'); e.code = 'too-large'; throw e; }
  const n = parts.length; const v = n > 1 ? ver : '';
  if (n > 1 && !v) throw new Error('ver required');
  const head = { parts: I(n), updatedAt: I(now), value: S(n > 1 ? '' : text), ...(v ? { ver: S(v) } : {}), ...(cv ? { cv: I(cv) } : {}) };
  const chunks = [];
  if (n > 1) for (let s = 0; s < n; s += CHUNK_BATCH) chunks.push(parts.slice(s, s + CHUNK_BATCH).map((chunk, k) => ({ update: { name: docRoot + '/' + chunkPath(v, s + k), fields: { chunk: S(chunk) } } })));
  return { parts: n, ver: v, head, chunks };
}

export const APS_LIMITS = Object.freeze({ ipMin: 60, userMin: 5, userDay: 60, tenantDay: 300, cacheMs: 60000 });
export function mountAppSettings(app, { express, requireMember, rateLimit, T, cv = 0, fetchImpl = fetch, log = console, now = Date.now, timeoutMs = FETCH_MS, blankMs = 60000, cacheMs = APS_LIMITS.cacheMs }) {
  const json = express.json({ limit: '2kb' });
  const DAY = 24 * 3600 * 1000;
  const ten = (r) => String((r.user && r.user.tenant) || 'default'), who = (r) => ten(r) + ':' + String((r.user && r.user.email) || '').toLowerCase();
  const ipLim = rateLimit({ windowMs: 60 * 1000, max: APS_LIMITS.ipMin, keyFn: (r) => 'apsip:' + (r.ip || 'anon'), name: 'aps-ip' });   // قبل الهوية: لا استنزاف للتحقق من الرموز
  const lim = rateLimit({ windowMs: 60 * 1000, max: APS_LIMITS.userMin, keyFn: (r) => 'aps:' + who(r), name: 'aps-user-min' });
  const limDay = rateLimit({ windowMs: DAY, max: APS_LIMITS.userDay, keyFn: (r) => 'apsd:' + who(r), name: 'aps-user-day' });
  const limTen = rateLimit({ windowMs: DAY, max: APS_LIMITS.tenantDay, keyFn: (r) => 'apst:' + ten(r), name: 'aps-tenant-day' });
  const orgCache = new Map();   // tenant → { org, at } — للفحص الأولي فقط، والكتابة دائمًا على قراءة طازجة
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
    if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; e.code = j.error && j.error.status; throw e; }
    return j;
  };
  const getDoc = (t, path) => call(t, '/documents/' + path, null, 'GET');
  const commit = (t, writes) => call(t, '/documents:commit', { writes });
  /** قراءة الرأس وتجميع المنشأة — كما يفعل fsAssemble: أجزاء صالحة العدد، وكل جزء نص */
  const readOrg = async (t) => {
    const hd = await getDoc(t, ORG); if (!hd) return null;
    const h = fieldsOf(hd); const parts = h.parts == null ? 1 : Number(h.parts);
    if (!Number.isInteger(parts) || parts < 1 || parts > MAX_PARTS) throw Object.assign(new Error('org parts'), { corrupt: true });
    let text = h.value;
    if (parts > 1) { const ch = [];
      for (let i = 0; i < parts; i++) { const c = fieldsOf(await getDoc(t, chunkPath(h.ver || '', i))).chunk; if (typeof c !== 'string') throw Object.assign(new Error('org chunk ' + i), { corrupt: true }); ch.push(c); }
      text = ch.join(''); }
    if (typeof text !== 'string' || !text) throw Object.assign(new Error('org empty'), { corrupt: true });
    let org; try { org = JSON.parse(text); } catch { throw Object.assign(new Error('org json'), { corrupt: true }); }
    if (!org || typeof org !== 'object' || Array.isArray(org)) throw Object.assign(new Error('org shape'), { corrupt: true });
    return { org, updateTime: hd.updateTime, parts, ver: h.ver || '' };
  };
  // تفريغ أجزاء لم تعد مستخدمة (الحذف ممنوع بالقواعد على العملاء فتُفرَّغ كما يفعل storage.js) — بأفضل جهد ولا يؤثر في الرد
  const blank = async (t, ver, parts) => { try { for (let s = 0; s < parts; s += CHUNK_BATCH) {
    const w = []; for (let i = s; i < Math.min(parts, s + CHUNK_BATCH); i++) w.push({ update: { name: root(t) + '/documents/' + chunkPath(ver, i), fields: { chunk: S('') } } });
    await commit(t, w); } } catch (e) { log.error('app-settings/flip blank', t.id, e.message); } };
  /** تفريغ مؤجَّل محروس (المراجعة الأمنية 2): بعد blankMs يُعاد قراءة الرأس، ولا تُفرَّغ النسخة إلا إن كان الرأس لا يشير إليها.
   *  يُستعمل بعد خطأ غير مؤكد: التزام متأخر (أُلغي بالمهلة أو 5xx وما زال Firestore يعالجه) قد يحوّل الرأس إليها بعد التحقق الأول.
   *  تعذّرت القراءة ⇒ لا تفريغ (الأجزاء اليتيمة لا تضر). */
  const blankIfUnused = (t, ver, parts) => { if (!ver || parts < 2) return;
    const tm = setTimeout(async () => { try { const hd = await getDoc(t, ORG); const h = fieldsOf(hd);
      if (hd && String(h.ver || '') === ver) { log.log('app-settings/flip late-applied', t.id); return; }
      await blank(t, ver, parts); } catch (e) { log.error('app-settings/flip deferred blank', t.id, e.message); } }, blankMs);
    if (tm && tm.unref) tm.unref(); };
  const blankLater = (t, ver, parts) => { if (!ver || parts < 2) return; const tm = setTimeout(() => { blank(t, ver, parts); }, blankMs); if (tm && tm.unref) tm.unref(); };
  // تعارض مؤكد = رفض الشرط المسبق أو إلغاء المعاملة: الالتزام لم يُطبَّق قطعًا. لا يشمل المهلة ولا انقطاع الشبكة ولا 5xx
  const conflict = (e) => !!e && (e.code === 'FAILED_PRECONDITION' || e.code === 'ABORTED' || e.status === 409 || e.status === 412);
  /** بعد خطأ غير مؤكد: هل طُبّق التزامنا؟ true/false، أو null إن تعذّرت القراءة */
  const applied = async (t, W, ts, text) => {
    try { const hd = await getDoc(t, ORG); if (!hd) return false; const h = fieldsOf(hd);
      return Number(h.updatedAt) === ts && Number(h.parts || 1) === W.parts && String(h.ver || '') === W.ver && (W.parts > 1 || h.value === text); }
    catch (e) { log.error('app-settings/flip verify', t.id, e.message); return null; }
  };
  const NOT_DEL = 'لست مفوَّضًا بتعديل إعدادات هذا التطبيق — يحدد ذلك مسؤول النظام';
  const denyOf = (org, appId, email, role) => !apsOn(org) ? 'إعدادات التطبيق غير مفعّلة للمنشأة' : apsDelegateOk(org, appId, email, role) ? '' : NOT_DEL;

  // (المراجعة الأمنية 2) الدور قبل أي حد بالمستخدم أو المنشأة: غير المؤهل لا يستهلك حصة المنشأة اليومية فيحجب المفوَّضين الحقيقيين
  const roleGate = (req, res, next) => { const u = req.user || {};
    if (!apsEmail(u.email) || !APS_DELEGATE_ROLES.includes(String(u.role || ''))) return res.status(403).json({ error: NOT_DEL });
    next(); };
  app.post('/api/app-settings/flip', ipLim, requireMember, roleGate, lim, limDay, limTen, json, async (req, res) => {
    const inp = apsFlipInput(req.body); if (inp.err) return res.status(400).json({ error: inp.err });
    const q = inp.v; const label = apsServerKey(q.appId, q.key);
    if (!label) return res.status(403).json({ error: 'هذا البند لا يُعدَّل بالتفويض — يعدّله مسؤول النظام' });
    const u = req.user || {}; const email = apsEmail(u.email);
    if (!email || !APS_DELEGATE_ROLES.includes(String(u.role || ''))) return res.status(403).json({ error: NOT_DEL });   // بلا أي قراءة
    const t = tenantOf(req);
    if (!t || !t.sa) return res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' });
    const docRoot = root(t) + '/documents';
    const cached = orgCache.get(t.id);
    if (cached && now() - cached.at < cacheMs) { const d = denyOf(cached.org, q.appId, email, u.role); if (d) return res.status(403).json({ error: d }); }
    for (let attempt = 0; attempt < TRIES; attempt++) {
      let cur;
      try { cur = await readOrg(t); }
      catch (e) { log.error('app-settings/flip read', t.id, e.message); return res.status(502).json({ error: e.corrupt ? 'مستند المنشأة غير مقروء — راجع مسؤول النظام' : 'تعذّرت قراءة إعداد المنشأة' }); }
      if (!cur) return res.status(409).json({ error: 'لا يوجد مستند منشأة بعد' });
      orgCache.set(t.id, { org: cur.org, at: now() });
      { const d = denyOf(cur.org, q.appId, email, u.role); if (d) return res.status(403).json({ error: d }); }
      const at = new Date(now()).toISOString();
      const r = apsServerFlip(cur.org, q.appId, q.key, q.on, at);
      if (r.err) return res.status(403).json({ error: r.err });
      if (!r.changed) return res.json({ ok: true, on: q.on, again: true });
      let W; const ts = now(); const text = JSON.stringify(r.org);
      try { W = apsOrgWrites({ docRoot, text, now: ts, cv, ver: newVer(ts) }); }
      catch (e) { log.error('app-settings/flip size', t.id, e.message); return res.status(409).json({ error: 'مستند المنشأة أكبر من الحد — لم يُحفظ شيء' }); }
      const me = apsUserOf(cur.org, email) || {};
      const audit = { email: S(email), role: S(String(u.role || '').slice(0, 40)), title: S(apsToggleTitle(label, r.was).slice(0, 200)), cv: I(cv),
        actionType: S('settings'), targetType: S('app_settings:' + q.appId), targetId: S(q.key),
        details: S('بتفويض من مسؤول النظام · من إعدادات التطبيق · عبر الخادم'), ...(me.name ? { userName: S(String(me.name).slice(0, 120)) } : {}) };
      const auditId = crypto.randomBytes(15).toString('base64url');
      // (أ) أجزاء نسخة جديدة لا يقرؤها أحد بعد (الرأس ما زال على القديمة) — فشلها قبل التزام الرأس ⇒ تفريغها آمن
      try { for (const batch of W.chunks) await commit(t, batch); }
      catch (e) { if (W.parts > 1) await blank(t, W.ver, W.parts); log.error('app-settings/flip chunks', t.id, e.message); return res.status(502).json({ error: 'تعذّر حفظ الإعداد' }); }
      // (ب) الرأس + التدقيق في التزام واحد بشرط مسبق
      try {
        await commit(t, [
          { update: { name: docRoot + '/' + ORG, fields: W.head }, currentDocument: { updateTime: cur.updateTime } },
          { update: { name: docRoot + '/audit_log/' + auditId, fields: audit }, currentDocument: { exists: false }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] },
        ]);
      } catch (e) {
        if (conflict(e)) { if (W.parts > 1) await blank(t, W.ver, W.parts); log.log('app-settings/flip conflict', t.id, attempt + 1); continue; }
        // نتيجة غير مؤكدة (مهلة/انقطاع/5xx): ربما طُبّق الالتزام — لا تفريغ قبل التحقق من الرأس
        const ap = await applied(t, W, ts, text);
        if (ap !== true) {
          if (ap === false && W.parts > 1) blankIfUnused(t, W.ver, W.parts);   // لا يشير إليها الآن — لكن قد يصل التزام متأخر: تفريغ مؤجَّل محروس
          log.error('app-settings/flip write', t.id, e.message, ap === null ? 'unverified' : 'not-applied');
          return res.status(502).json({ error: ap === null ? 'تعذّر التأكد من الحفظ — أعد فتح الإعدادات للتحقق' : 'تعذّر حفظ الإعداد' });
        }
        log.log('app-settings/flip applied-after-error', t.id);
      }
      orgCache.set(t.id, { org: r.org, at: now() });
      if (cur.parts > 1 && cur.ver !== W.ver) blankLater(t, cur.ver, cur.parts);
      log.log('app-settings/flip', t.id, q.appId, q.key, q.on ? 'on' : 'off');
      return res.json({ ok: true, on: q.on });
    }
    return res.status(409).json({ error: 'عدّل غيرك إعدادات المنشأة في اللحظة نفسها — أعد المحاولة' });
  });
}
