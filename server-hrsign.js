/**
 * v56.252 (H3a) — توقيع القسائم والإشعارات المالية عبر الخادم (قرارات المالك 2026-12-14 — DECISION_LOG؛ تصميم database-architect
 * ومراجعتا security-auditor وaccounting-validation-agent). **مطفأ**: كل نقطة ترد 409 ما لم يكن platform/hrmode «مزدوج» أو «فصل» (v56.308) ويُضبط HR_SIGN_KEY.
 *
 *   POST /api/hr/sign/code    { employeeId }                       — صاحب صلاحية الرواتب بالخطوتين: رمز مؤقت لمرة واحدة (72 ساعة) يُعرض مرة
 *   POST /api/hr/sign/enroll  { branchId, employeeId, code, pin }   — الكشك: الموظف يضع رقم توقيعه (6 أرقام) بالرمز
 *   POST /api/hr/sign/open    { branchId, employeeId, pin }         — الكشك: يعيد مستندات هذا الموظف المعلّقة وحده + تذكرة 5 دقائق
 *   POST /api/hr/sign/commit  { ticket, docId, sig }                — الكشك: يختم التوقيع ببصمة HMAC بمفتاح الخادم وبوقته
 *   POST /api/hr/sign/unlock  { employeeId }                        — صاحب صلاحية الرواتب بالخطوتين: فك قفل الحد اليومي
 *   POST /api/hr/sign/witness { docId, witnessName, sig }           — (v56.258) التوقيع بالشهادة في المكتب: صاحب sal بالخطوتين، والشاهد غير المُصدِر
 *   POST /api/hr/sign/void    { docId, reason }                     — (v56.258) الإلغاء بسبب إلزامي، بلا حذف
 *   POST /api/hr/sign/wlist   { employeeId }                        — (v56.258) قائمة الشاهد من السجل المحمي (المبلغ الذي يُختم)
 *
 * • رقم التوقيع: scrypt بملح عشوائي لكل موظف + سر الخادم (pepper عبر HMAC) — لا يُستخرج من نسخة احتياطية. لا يطابق رقم الحضور ولا رقمًا بديهيًا.
 * • المحاولة تُحجز داخل معاملة قبل التحقق (لا سباق بين أجهزة)؛ 5 خاطئة ⇒ 15 دقيقة، 10 في اليوم ⇒ قفل يفكه صاحب صلاحية الرواتب؛
 *   وحد لكل مستخدم ولكل منشأة في الساعة يمنع تجربة رقم واحد على كل الموظفين، مع سجل تنبيه.
 * • الرد موحّد لـ «موظف غير موجود/غير مسجّل/رقم خاطئ» فلا يكشف حالة التسجيل. Cache-Control: no-store.
 * • التخزين: مجموعات للخادم وحده (القاعدة العامة تمنع العملاء): hr_sign_pins، hr_sign_codes، hr_pin_tries، hr_pin_caps؛
 *   وhr_slips (يقرؤه صاحب صلاحية الرواتب بالخطوتين) وhr_slip_log (سجل لا يقبل إلا الإضافة).
 */
import crypto from 'crypto';
import { signPinErr, tryAllowed, tryReserve, trySuccess, capAllowed, capFail, slipCanon, declOf, ACTOR_HOUR, ACTOR_BLOCK_MS, TENANT_HOUR } from './hr-sign.js';

const ID = /^[A-Za-z0-9_-]{1,80}$/;
export const CODE_MS = 72 * 3600e3, TICKET_MS = 5 * 60e3;
const SCRYPT = { N: 16384, r: 8, p: 1 };
export const DENY = 'تعذّر التحقق — تأكد من رقم التوقيع، أو راجع المركز';

// ===== التشفير (الخادم وحده) =====
export function keysOf(secret) {
  const s = String(secret || ''); if (s.length < 32) return null;
  const k = (label) => crypto.createHmac('sha256', s).update(label).digest();
  return { pepper: k('pepper'), seal: k('seal'), ticket: k('ticket'), kid: crypto.createHash('sha256').update(s).digest('hex').slice(0, 8) };
}
export function pinHash(pin, salt, K) {
  const pre = crypto.createHmac('sha256', K.pepper).update(String(pin)).digest();
  return crypto.scryptSync(pre, Buffer.from(salt, 'hex'), 32, SCRYPT).toString('hex');
}
export const newSalt = () => crypto.randomBytes(16).toString('hex');
const eqHex = (a, b) => { const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
export function newCode() {   // 26 حرفًا من 32 ⇒ 130 بت، مقروء بمجموعات من 4 (بلا 0/O/1/I)
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 26; i++) s += A[crypto.randomInt(32)];
  return s.match(/.{1,4}/g).join('-');
}
export const codeHash = (code, K) => crypto.createHmac('sha256', K.pepper).update('code:' + String(code).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
export const sealOf = (canon, K) => K.kid + ':' + crypto.createHmac('sha256', K.seal).update(canon).digest('hex');
export function ticketMake(p, K, now) {
  const body = Buffer.from(JSON.stringify({ ...p, exp: now + TICKET_MS })).toString('base64url');
  return body + '.' + crypto.createHmac('sha256', K.ticket).update(body).digest('base64url');
}
export function ticketRead(t, K, now) {
  const [body, mac] = String(t || '').split('.'); if (!body || !mac) return null;
  const want = crypto.createHmac('sha256', K.ticket).update(body).digest('base64url');
  if (want.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(mac))) return null;
  let p; try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
  return p && Number(p.exp) > now ? p : null;
}
const DUMMY_SALT = '00'.repeat(16);
/** هل يطابق الرقم بصمة رقم الحضور المخزّنة؟ الصيغتان: الحديثة 'p2$<ملح>$<PBKDF2-SHA256 600000>' (v56.255 HR-07) والقديمة sha256(pin+'::rms8') */
export function attPinMatch(pin, stored) {
  const st = String(stored || ''); if (!st) return false;
  if (st.startsWith('p2$')) { const [, salt, h] = st.split('$'); if (!salt || !h) return false;
    return crypto.pbkdf2Sync(String(pin), Buffer.from(salt, 'utf8'), 600000, 32, 'sha256').toString('hex') === h; }
  return crypto.createHash('sha256').update(String(pin) + '::rms8').digest('hex') === st;
}
const empKey = (branchId, employeeId) => crypto.createHash('sha256').update(branchId + '|' + employeeId).digest('hex').slice(0, 40);
/** v56.341 ش4: هل الرقم = رقم التوقيع المخزّن لهذا الموظف؟ (لتفرّد رقم الحضور الخادمي عن رقم التوقيع) — S أي مخزن يقرأ hr_sign_pins، K مفاتيح التوقيع */
export async function signPinMatchStore(S, K, branchId, employeeId, pin) {
  if (!S || !K || !/^[0-9]{6}$/.test(String(pin || ''))) return false;
  const d = await S.get('hr_sign_pins/' + empKey(branchId, employeeId)); if (!d || d.kid !== K.kid || !d.salt) return false;
  return eqHex(pinHash(pin, d.salt, K), d.h);
}
/** v56.341 J1ب (الجولة 3): حارس تفرّد رقم الحضور عن رقم التوقيع **بلا كشف**: رقم التوقيع المقفل ⇒ 'locked' بلا مقارنة؛
 *  والتطابق ⇒ 'match' ويُحتسب محاولة خاطئة على رقم التوقيع (tryReserve: 5 ⇒ 15 دقيقة، 10 يوميًا ⇒ قفل يفكه صاحب صلاحية الرواتب) مع سطر attmatch في hr_slip_log.
 *  بلا مقارنة ممكنة (لا مخزن أو مفتاح) ⇒ '' */
export async function signPinGuardStore(S, K, branchId, employeeId, pin, by, t) {
  if (!S || !K || !/^[0-9]{6}$/.test(String(pin || ''))) return '';
  const k = empKey(branchId, employeeId);
  if (!tryAllowed(await S.get('hr_pin_tries/' + k), t).ok) return 'locked';
  if (!(await signPinMatchStore(S, K, branchId, employeeId, pin))) return '';
  await S.tx(async (X) => { const st = await X.get('hr_pin_tries/' + k); X.set('hr_pin_tries/' + k, tryReserve(st, t));
    X.add('hr_slip_log', { kind: 'attmatch', emp: employeeId, br: branchId, by: String(by || ''), at: t }); });
  return 'match';
}
const actKey = (s) => 'a_' + crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 40);

/** هل يملك العضو صلاحية الرواتب؟ (مطابق لـ hrpGranted في القواعد: مركزي والدور ممنوح sal، أو مسؤول المنصة) */
export function salGranted(m, admin, perm) {
  if (admin) return true; if (!m || m.active !== true || m.scope !== 'all') return false;
  const l = perm && perm.roles && perm.roles[m.role]; return Array.isArray(l) && l.includes('sal');
}
export function kioskMember(m, branchId, admin) {
  if (admin) return true; if (!m || m.active !== true || m.role === 'accountant_view') return false;
  return m.scope === 'all' || m.branchId === branchId || (Array.isArray(m.branchIds) && m.branchIds.includes(branchId));
}

/**
 * store: واجهة تخزين قابلة للحقن (Firestore REST في الإنتاج، ذاكرة في الاختبارات):
 *   get(path) ⇒ object|null · tx(async ({get,set,add}) => result) — set(path,obj,{create}) · add(col,obj) (سجل إضافي)
 *   pending(employeeId, branchId) ⇒ [hr_slips معلّقة] · hrmode() ⇒ platform/hrmode أو null · org() ⇒ مستند المنشأة · member(email) ⇒ {m, admin} · perm() ⇒ platform/hrperm
 *   attHashes(branchId, employeeId, org) ⇒ [بصمات رقم الحضور] (من مستند الأرقام للفرع المنقول)
 */
export function mountHrSign(app, { express, requireMember, rateLimit, storeFor, secretFor, attPinCheck = null, now = Date.now, log = console }) {
  const json = express.json({ limit: '64kb' });
  const lim = rateLimit({ windowMs: 60 * 1000, max: 30, keyFn: (r) => 'hs:' + String((r.user && r.user.tenant) || 'default') + ':' + String((r.user && r.user.email) || '').toLowerCase() });
  const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
  const pre = async (req, res, keys) => {
    const b = req.body || {}; if (Object.keys(b).some(k => !keys.includes(k))) { res.status(400).json({ error: 'حقول غير متوقعة' }); return null; }
    const K = keysOf(secretFor(req)); if (!K) { res.status(409).json({ error: 'توقيع القسائم عبر الخادم غير مضبوط (HR_SIGN_KEY)' }); return null; }
    const S = storeFor(req); if (!S) { res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' }); return null; }
    const [org, hm] = await Promise.all([S.org(), S.hrmode()]);
    // v56.308 (H4 المرحلة الثانية): التفعيل من مستند الوضع platform/hrmode (تفرضه القواعد) لا من org.hrPii المخزّن نصًا
    if (!(org && hm && (hm.mode === 'dual' || hm.mode === 'split'))) { res.status(409).json({ error: 'توقيع القسائم عبر الخادم غير مفعّل للمنشأة' }); return null; }
    const email = String((req.user && req.user.email) || '').toLowerCase(); const M = await S.member(email);
    return { b, K, S, org, email, M, mfa: !!(req.user && req.user.mfa) };
  };
  const fail = (res, e, where) => { log.error('hr/sign ' + where, e && e.message); return res.status(502).json({ error: 'تعذّر إكمال العملية' }); };
  const empOf = (org, branchId, employeeId) => (org.employees || []).find(e => e && e.id === employeeId && (e.branchId || '') === branchId && e.isActive !== false);

  // v56.263 (H4): جاهزية الخادم لمسؤول النظام — هل المفتاح وحساب الخدمة مضبوطان، ومتى نُقلت المستندات القائمة (لا يكشف قيمة المفتاح)
  //   يعمل قبل تفعيل الحجب (لفحص الجاهزية)، فلا يمر بـ pre
  app.post('/api/hr/sign/ready', requireMember, lim, noStore, json, async (req, res) => {
    try { if (Object.keys(req.body || {}).length) return res.status(400).json({ error: 'حقول غير متوقعة' });
      const S = storeFor(req); const email = String((req.user && req.user.email) || '').toLowerCase();
      const M = S ? await S.member(email) : null;
      if (!S) return res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' });   // مدقق الأمن H4-7: لا حالة المفتاح لغير المسؤول
      if (!(M && M.admin && req.user && req.user.mfa)) return res.status(403).json({ error: 'لمسؤول النظام بدخول التحقق بخطوتين' });
      const mig = await S.get('hr_slip_log/migrate_last').catch(() => null);
      const dry = await S.get('hr_slip_log/dryrun_last').catch(() => null);   // v56.325: آخر تشغيل جاف (أعداد وفروق بالمعرّفات والسبب — بلا مبالغ)
      return res.json({ ok: true, key: !!keysOf(secretFor(req)), store: true, migrated: !!(mig && mig.n >= 0), migAt: (mig && mig.at) || 0, migN: (mig && mig.n) || 0, migMis: (mig && mig.mismatches) || 0,
        dry: dry && dry.kind === 'dryrun' ? { at: dry.at || 0, total: dry.total || 0, existing: dry.existing || 0, toMove: dry.toMove || 0, summary: dry.summary || {}, mismatches: Array.isArray(dry.mismatches) ? dry.mismatches : [], more: dry.more || 0 } : null });
    } catch (e) { return fail(res, e, 'ready'); }
  });

  // رمز مؤقت — صاحب صلاحية الرواتب بالخطوتين؛ يُلغي أي رمز سابق؛ يُعرض مرة ولا يُخزَّن إلا بصمته
  app.post('/api/hr/sign/code', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['employeeId']); if (!P) return;
      if (!P.mfa || !salGranted(P.M.m, P.M.admin, await P.S.perm())) return res.status(403).json({ error: 'لصاحب صلاحية الرواتب بدخول التحقق بخطوتين' });
      const emp = (P.org.employees || []).find(e => e && e.id === P.b.employeeId && e.isActive !== false);
      if (!ID.test(String(P.b.employeeId || '')) || !emp) return res.status(404).json({ error: 'الموظف غير موجود' });
      const code = newCode(), t = now(), k = empKey(emp.branchId || '', emp.id);
      await P.S.tx(async (X) => { X.set('hr_sign_codes/' + k, { ch: codeHash(code, P.K), exp: t + CODE_MS, by: P.email, at: t, used: false, emp: emp.id, br: emp.branchId || '' });
        X.add('hr_slip_log', { kind: 'code', emp: emp.id, br: emp.branchId || '', by: P.email, at: t }); });
      return res.json({ ok: true, code, expiresAt: new Date(t + CODE_MS).toISOString() });
    } catch (e) { return fail(res, e, 'code'); }
  });

  // التسجيل في الكشك بالرمز — مرة واحدة، والرمز يُستهلك في المعاملة نفسها؛ يُسجَّل للتنبيه (مدقق الأمن: مدير الفرع الواقف مع الموظف)
  app.post('/api/hr/sign/enroll', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId', 'code', 'pin']); if (!P) return;
      const { branchId, employeeId, code, pin } = P.b;
      if (!ID.test(String(branchId || '')) || !ID.test(String(employeeId || ''))) return res.status(400).json({ error: 'طلب غير صالح' });
      if (!kioskMember(P.M.m, branchId, P.M.admin)) return res.status(403).json({ error: 'لا صلاحية على هذا الفرع' });
      // الصيغة والرقم البديهي لا يكشفان سرًا — قبل الرمز
      const pe0 = signPinErr(pin); if (pe0) return res.status(422).json({ error: pe0 });
      if (!empOf(P.org, branchId, employeeId)) return res.status(403).json({ error: DENY });
      const k = empKey(branchId, employeeId), t = now(), salt = newSalt(), h = pinHash(pin, salt, P.K);
      // v56.341 J1أ (الجولة 3): الرمز يُتحقق منه **ويُستهلك قبل** مقارنة الرقم برقم الحضور — رمز خاطئ ⇒ 403 دائمًا (لا 422 يكشف رقم الحضور)،
      //   ورقم يطابق رقم الحضور يستهلك الرمز أيضًا (كل تجربة تكلّف رمزًا جديدًا من المركز) مع سطر في السجل.
      const r = await P.S.tx(async (X) => { const c = await X.get('hr_sign_codes/' + k);
        if (!c || c.used || !(Number(c.exp) > t) || !eqHex(c.ch, codeHash(code, P.K))) return { ok: false };
        X.set('hr_sign_codes/' + k, { ...c, used: true, usedAt: t, usedBy: P.email });
        // v56.341 ش4: والفرع المفعّل للحضور عبر الخادم — الرقم في att_pins بمفاتيح الحضور (الحقل القديم محذوف شرطًا للتفعيل)
        const att = await P.S.attHashes(branchId, employeeId, P.org);
        const attMatch = (att || []).some(x => attPinMatch(pin, x)) || !!(attPinCheck && await attPinCheck(req, branchId, employeeId, pin));
        if (attMatch) { X.add('hr_slip_log', { kind: 'enroll-attmatch', emp: employeeId, br: branchId, by: P.email, issuer: c.by, at: t }); return { ok: false, attMatch: true }; }
        X.set('hr_sign_pins/' + k, { h, salt, kid: P.K.kid, at: t, emp: employeeId, br: branchId });
        X.set('hr_pin_tries/' + k, { streak: 0, lockUntil: 0, day: '', dayFails: 0, hard: false });
        X.add('hr_slip_log', { kind: 'enroll', emp: employeeId, br: branchId, by: P.email, issuer: c.by, at: t });
        return { ok: true }; });
      if (r.attMatch) return res.status(422).json({ error: signPinErr(pin, { attMatch: true }) + ' — اطلب رمزًا جديدًا من المركز', newCode: true });
      return r.ok ? res.json({ ok: true }) : res.status(403).json({ error: 'الرمز غير صالح أو منتهٍ أو مستعمل — اطلب رمزًا جديدًا من المركز' });
    } catch (e) { return fail(res, e, 'enroll'); }
  });

  // فتح مستندات الموظف — حجز المحاولة قبل التحقق، ثم إلغاؤها عند النجاح
  app.post('/api/hr/sign/open', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId', 'pin']); if (!P) return;
      const { branchId, employeeId, pin } = P.b;
      if (!ID.test(String(branchId || '')) || !ID.test(String(employeeId || '')) || !/^[0-9]{1,12}$/.test(String(pin || ''))) return res.status(400).json({ error: 'طلب غير صالح' });
      if (!kioskMember(P.M.m, branchId, P.M.admin)) return res.status(403).json({ error: 'لا صلاحية على هذا الفرع' });
      const k = empKey(branchId, employeeId), t = now(), ak = actKey(P.email), tk = 'tenant';
      // حجز محاولة الموظف قبل التحقق (لا سباق)؛ والحد العام (لكل حساب) يُفحص هنا ويُحتسب على الخاطئة وحدها (مدقق الأمن 1)
      const g = await P.S.tx(async (X) => {
        const [st, ac, pinDoc] = await Promise.all([X.get('hr_pin_tries/' + k), X.get('hr_pin_caps/' + ak), X.get('hr_sign_pins/' + k)]);
        if (!capAllowed(ac, t)) return { ok: false, code: 429 };
        const al = tryAllowed(st, t); if (!al.ok) return { ok: false, code: 423, why: al.why, until: al.until };
        X.set('hr_pin_tries/' + k, tryReserve(st, t));
        return { ok: true, pinDoc }; });
      if (!g.ok) { const msg = g.code === 429 ? 'محاولات خاطئة كثيرة من هذا الحساب — انتظر ساعة أو راجع المركز' : g.why === 'hard' ? 'رقم التوقيع مقفل لبلوغ الحد اليومي — يفكه المركز' : 'رقم التوقيع مقفل مؤقتًا — أعد المحاولة بعد 15 دقيقة';
        return res.status(g.code).json({ error: msg }); }
      // scrypt يُشغَّل دائمًا (بملح وهمي إن لم يُسجَّل الموظف) — لا فرق زمني يكشف حالة التسجيل (مدقق الأمن 2)
      const hx = pinHash(pin, g.pinDoc ? g.pinDoc.salt : DUMMY_SALT, P.K);
      const okPin = !!(g.pinDoc && empOf(P.org, branchId, employeeId) && eqHex(hx, g.pinDoc.h));
      if (!okPin) { await P.S.tx(async (X) => { const [ac, tc] = await Promise.all([X.get('hr_pin_caps/' + ak), X.get('hr_pin_caps/' + tk)]);
          const a = capFail(ac, t, ACTOR_HOUR, ACTOR_BLOCK_MS), n = capFail(tc, t, TENANT_HOUR, 0);   // المنشأة: تنبيه فقط بلا حجب (لا يعطّل عضو واحد التوقيع للجميع)
          X.set('hr_pin_caps/' + ak, a.s); X.set('hr_pin_caps/' + tk, { ...n.s, blockUntil: 0 });
          X.add('hr_slip_log', { kind: 'fail', emp: employeeId, br: branchId, by: P.email, at: t });
          if (a.alert || n.alert) X.add('hr_slip_log', { kind: 'cap', scope: a.alert ? 'actor' : 'tenant', by: P.email, br: branchId, at: t }); });
        return res.status(403).json({ error: DENY }); }
      // مدقق صحة العمليات المحاسبية 6: لا يُعرض للتوقيع ما أُلغي أو حُذف أو وُقّع في نسخة الفرع (الإلغاء والتراجع يجريان هناك أيضًا)
      const live = await P.S.branchPending(branchId);
      const docs = (await P.S.pending(employeeId, branchId)).filter(d => live.has(d.id));
      await P.S.tx(async (X) => { const cur = await X.get('hr_pin_tries/' + k); X.set('hr_pin_tries/' + k, trySuccess(cur));
        X.add('hr_slip_log', { kind: 'open', emp: employeeId, br: branchId, by: P.email, at: t, n: docs.length }); });
      const ticket = ticketMake({ e: P.email, emp: employeeId, br: branchId, d: docs.map(d => d.id) }, P.K, t);
      return res.json({ ok: true, ticket, docs: docs.map(d => ({ id: d.id, docType: d.docType, month: d.month || '', title: d.title || '', amount: d.amount, lines: d.lines || null, reason: d.reason || '' })) });
    } catch (e) { return fail(res, e, 'open'); }
  });

  // ختم التوقيع — بوقت الخادم وبصمة HMAC بمفتاحه على المحتوى ونص الإقرار ومسار التوقيع؛ سجل إضافي بالبصمة
  app.post('/api/hr/sign/commit', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['ticket', 'docId', 'sig']); if (!P) return;
      const T = ticketRead(P.b.ticket, P.K, now()); const docId = String(P.b.docId || '');
      if (!T || T.e !== P.email || !Array.isArray(T.d) || !T.d.includes(docId)) return res.status(403).json({ error: 'انتهت الجلسة — أعد إدخال رقم التوقيع' });
      const sig = P.b.sig; if (!sig || typeof sig !== 'object' || JSON.stringify(sig).length > 48000) return res.status(400).json({ error: 'توقيع غير صالح' });
      const t = now(), signedAt = new Date(t).toISOString(), nonce = crypto.randomBytes(16).toString('hex');
      const r = await P.S.tx(async (X) => { const d = await X.get('hr_slips/' + docId);
        if (!d || d.status !== 'pending' || d.employeeId !== T.emp || d.branchId !== T.br) return { ok: false };
        const decl = declOf(d.docType); if (!decl) return { ok: false };   // نص الإقرار المعتمد من الخادم برقم إصداره (مدقق الأمن 3)
        const seal = sealOf(slipCanon(d, { decl, sig, signedAt, nonce }), P.K);
        // حقول التوقيع وحدها (مدقق الأمن 4: لا يُعاد كتابة المستند فيتغير نوع issuedAt)؛ مسار التوقيع نصًا (Firestore لا يقبل مصفوفة داخل مصفوفة)
        X.update('hr_slips/' + docId, { status: 'signed', sig: JSON.stringify(sig), decl, signedAt, nonce, seal, signedVia: 'branch_kiosk', signedOnBy: P.email });
        X.add('hr_slip_log', { kind: 'sign', doc: docId, emp: T.emp, br: T.br, by: P.email, at: t, seal });
        return { ok: true, seal }; });
      return r.ok ? res.json({ ok: true, signedAt, seal: r.seal.slice(0, 20) }) : res.status(409).json({ error: 'المستند غير متاح للتوقيع (موقّع أو ملغى)' });
    } catch (e) { return fail(res, e, 'commit'); }
  });

  // قائمة الشاهد (مدقق الأمن 3): المستندات المعلّقة للموظف ومبالغها من السجل المحمي نفسه الذي يُختم — صاحب صلاحية الرواتب بالخطوتين
  app.post('/api/hr/sign/wlist', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['employeeId']); if (!P) return;
      if (!P.mfa || !salGranted(P.M.m, P.M.admin, await P.S.perm())) return res.status(403).json({ error: 'لصاحب صلاحية الرواتب بدخول التحقق بخطوتين' });
      const emp = (P.org.employees || []).find(e => e && e.id === P.b.employeeId); if (!ID.test(String(P.b.employeeId || '')) || !emp) return res.status(404).json({ error: 'الموظف غير موجود' });
      const live = await P.S.branchPending(emp.branchId || '');
      const docs = (await P.S.pending(emp.id, emp.branchId || '')).filter(d => live.has(d.id));
      return res.json({ ok: true, docs: docs.map(d => ({ id: d.id, docType: d.docType, month: d.month || '', title: d.title || '', amount: d.amount, lines: d.lines || null, reason: d.reason || '', issuedBy: d.issuedBy || '' })) });
    } catch (e) { return fail(res, e, 'wlist'); }
  });

  // التوقيع بالشهادة في المكتب (قرار المالك 4): صاحب صلاحية الرواتب بالخطوتين، واسم الشاهد إلزامي، ولا يكون الشاهد مُصدِر المستند
  app.post('/api/hr/sign/witness', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['docId', 'witnessName', 'sig']); if (!P) return;
      if (!P.mfa || !salGranted(P.M.m, P.M.admin, await P.S.perm())) return res.status(403).json({ error: 'لصاحب صلاحية الرواتب بدخول التحقق بخطوتين' });
      const docId = String(P.b.docId || ''), wn = String(P.b.witnessName || '').trim();
      if (!ID.test(docId)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (wn.length < 3 || wn.length > 80) return res.status(400).json({ error: 'اسم الشاهد مطلوب' });
      const sig = P.b.sig; if (!sig || typeof sig !== 'object' || JSON.stringify(sig).length > 48000) return res.status(400).json({ error: 'توقيع غير صالح' });
      const t = now(), signedAt = new Date(t).toISOString(), nonce = crypto.randomBytes(16).toString('hex');
      const pre0 = await P.S.get('hr_slips/' + docId); const live = pre0 ? await P.S.branchPending(pre0.branchId || '') : new Set();
      if (!pre0 || !live.has(docId)) return res.status(409).json({ error: 'المستند غير متاح للتوقيع (موقّع أو ملغى في الفرع)' });   // مدقق الأمن 3
      const r = await P.S.tx(async (X) => { const d = await X.get('hr_slips/' + docId);
        if (!d || d.status !== 'pending') return { ok: false, code: 409 };
        if (String(d.issuedBy || '').toLowerCase() === P.email) return { ok: false, code: 403, why: 'لا يشهد مُصدِر المستند على توقيعه — يشهد شخص آخر' };
        const decl = declOf(d.docType); if (!decl) return { ok: false, code: 409 };
        const seal = sealOf(slipCanon(d, { decl, sig, signedAt, nonce }), P.K);
        X.update('hr_slips/' + docId, { status: 'signed', sig: JSON.stringify(sig), decl, signedAt, nonce, seal, signedVia: 'central_witness', signedOnBy: P.email, witnessName: wn });
        X.add('hr_slip_log', { kind: 'witness', doc: docId, emp: d.employeeId, br: d.branchId, by: P.email, witness: wn, at: t, seal });
        return { ok: true, seal }; });
      return r.ok ? res.json({ ok: true, signedAt }) : res.status(r.code).json({ error: r.why || 'المستند غير متاح للتوقيع (موقّع أو ملغى)' });
    } catch (e) { return fail(res, e, 'witness'); }
  });

  // الإلغاء (قرار المالك 5): صاحب صلاحية الرواتب بالخطوتين وبسبب إلزامي — لا حذف: يبقى ملغى ظاهرًا، ويُصدر جديد عند الحاجة
  app.post('/api/hr/sign/void', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['docId', 'reason']); if (!P) return;
      if (!P.mfa || !salGranted(P.M.m, P.M.admin, await P.S.perm())) return res.status(403).json({ error: 'لصاحب صلاحية الرواتب بدخول التحقق بخطوتين' });
      const docId = String(P.b.docId || ''), why = String(P.b.reason || '').trim();
      if (!ID.test(docId)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (why.length < 3 || why.length > 300) return res.status(400).json({ error: 'سبب الإلغاء مطلوب' });
      const t = now();
      const r = await P.S.tx(async (X) => { const d = await X.get('hr_slips/' + docId);
        if (!d || d.status === 'void') return { ok: false };
        X.update('hr_slips/' + docId, { status: 'void', voidPrev: d.status, voidReason: why, voidBy: P.email, voidAt: new Date(t).toISOString() });
        X.add('hr_slip_log', { kind: 'void', doc: docId, emp: d.employeeId, br: d.branchId, prev: d.status, by: P.email, why, at: t });
        return { ok: true, prev: d.status }; });
      return r.ok ? res.json({ ok: true, prev: r.prev }) : res.status(409).json({ error: 'المستند غير موجود أو ملغى سابقًا' });
    } catch (e) { return fail(res, e, 'void'); }
  });

  // فك قفل الحد اليومي — صاحب صلاحية الرواتب بالخطوتين
  app.post('/api/hr/sign/unlock', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['employeeId']); if (!P) return;
      if (!P.mfa || !salGranted(P.M.m, P.M.admin, await P.S.perm())) return res.status(403).json({ error: 'لصاحب صلاحية الرواتب بدخول التحقق بخطوتين' });
      const emp = (P.org.employees || []).find(e => e && e.id === P.b.employeeId); if (!emp) return res.status(404).json({ error: 'الموظف غير موجود' });
      const k = empKey(emp.branchId || '', emp.id), t = now();
      await P.S.tx(async (X) => { X.set('hr_pin_tries/' + k, { streak: 0, lockUntil: 0, day: '', dayFails: 0, hard: false });
        X.add('hr_slip_log', { kind: 'unlock', emp: emp.id, br: emp.branchId || '', by: P.email, at: t }); });
      return res.json({ ok: true });
    } catch (e) { return fail(res, e, 'unlock'); }
  });
}

/** مخزن في الذاكرة للاختبارات (يحاكي المعاملات بقفل تسلسلي) */
export function memoryHrStore(init = {}) {
  const D = new Map(Object.entries(init.docs || {})); const L = []; let q = Promise.resolve();
  const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
  return {
    D, L,
    org: async () => clone(init.org || {}), perm: async () => clone(init.perm || null),
    member: async (email) => clone((init.members || {})[email] || { m: null, admin: false }),
    // للاختبارات: init.hrmode صراحةً، وإلا يُشتق من org.hrPii (توافق الاختبارات القائمة)
    hrmode: async () => init.hrmode !== undefined ? clone(init.hrmode) : (init.org && init.org.hrPii && init.org.hrPii.on === true && init.org.hrPii.slipSrv === true ? { mode: init.org.hrPii.mode === 'split' ? 'split' : 'dual' } : null),
    attHashes: async (b, e) => (init.att || {})[b + '|' + e] || [],
    branchPending: async (b) => new Set(init.branchPending ? (init.branchPending[b] || []) : [...D.values()].filter(v => v && v.branchId === b && v.status === 'pending').map(v => v.id)),
    get: async (p) => clone(D.get(p)),
    pending: async (emp, br) => [...D.entries()].filter(([k, v]) => k.startsWith('hr_slips/') && v.employeeId === emp && v.branchId === br && v.status === 'pending').map(([, v]) => clone(v)),
    tx: (fn) => { const run = q.then(async () => { const W = [], A = []; const r = await fn({ get: async (p) => clone(D.get(p)), set: (p, o) => W.push([p, clone(o)]), update: (p, o) => W.push([p, { ...(D.get(p) || {}), ...clone(o) }]), add: (c, o) => A.push([c, clone(o)]) });
      W.forEach(([p, o]) => D.set(p, o)); A.forEach(([c, o]) => L.push({ c, ...o })); return r; }); q = run.catch(() => {}); return run; }
  };
}

/* ===== مخزن Firestore REST بحساب خدمة المنشأة (الإنتاج) =====
   المجموعات الخادمية تُحفظ نصًا JSON في حقل واحد v (كنمط pos_credit)؛ hr_slips بحقول أصلية (تقرؤها القواعد وواجهة المركز). */
const FV = (v) => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(FV) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FV(x)])) } };
const VF = (f) => !f ? undefined : 'nullValue' in f ? null : 'booleanValue' in f ? f.booleanValue : 'integerValue' in f ? Number(f.integerValue) : 'doubleValue' in f ? Number(f.doubleValue)
  : 'stringValue' in f ? f.stringValue : 'timestampValue' in f ? f.timestampValue : 'arrayValue' in f ? (f.arrayValue.values || []).map(VF) : 'mapValue' in f ? Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, x]) => [k, VF(x)])) : undefined;
const native = (p) => p.startsWith('hr_slips/');
const enc = (p, o) => native(p) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, FV(v)])) : { v: { stringValue: JSON.stringify(o) } };
const dec = (p, d) => { if (!d || !d.fields) return null; if (native(p)) return VF({ mapValue: { fields: d.fields } }); try { return JSON.parse(d.fields.v.stringValue); } catch { return null; } };

export function firestoreHrStore({ api, root, token, fetchImpl = fetch, timeoutMs = 10000 }) {
  const call = async (path, body, method = 'POST') => { const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), timeoutMs);
    try { const r = await fetchImpl(api + path, { method, signal: ac.signal, headers: { authorization: 'Bearer ' + await token(), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const j = await r.json().catch(() => ({})); if (r.status === 404 && method === 'GET') return null;
      if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; e.code = j.error && j.error.status; throw e; } return j; }
    finally { clearTimeout(tm); } };
  const getRaw = (path, tx) => call('/documents/' + path + (tx ? '?transaction=' + encodeURIComponent(tx) : ''), null, 'GET');
  const chunked = async (id) => { const h = await getRaw('platform/' + id); if (!h) return null; const f = VF({ mapValue: { fields: h.fields || {} } }); const parts = Number(f.parts) || 1; let text = f.value;
    if (parts > 1) { if (parts > 500) throw new Error('parts'); const ch = []; for (let i = 0; i < parts; i++) { const c = await getRaw('platform/' + id + '__' + (f.ver ? f.ver + '_' : '') + i); ch.push((VF({ mapValue: { fields: (c || {}).fields || {} } }) || {}).chunk || ''); } text = ch.join(''); }
    return text ? JSON.parse(text) : {}; };
  return {
    org: () => chunked('rms8_org'),
    perm: async () => { const d = await getRaw('platform/hrperm'); return d ? VF({ mapValue: { fields: d.fields || {} } }) : null; },
    hrmode: async () => { const d = await getRaw('platform/hrmode'); return d ? VF({ mapValue: { fields: d.fields || {} } }) : null; },
    member: async (email) => { const [md, ad] = await Promise.all([getRaw('members/' + encodeURIComponent(email)), getRaw('platform/admins')]);
      const m = md ? VF({ mapValue: { fields: md.fields || {} } }) : null; const em = ad ? (VF({ mapValue: { fields: ad.fields || {} } }).emails || []) : [];
      return { m, admin: em.some(e => String(e || '').toLowerCase() === email) && (!m || (m.active === true && m.role !== 'kiosk')) }; },   // v56.341 ش11: الكشك ليس مديرًا
    branchPending: async (branchId) => { const b = await chunked('rms8_br_' + branchId); return new Set(((b && b.hrSignDocs) || []).filter(x => x && x.status === 'pending').map(x => x.id)); },
    // v56.288: الفرع المنقول إلى مستند الأرقام (v56.274 HR-07، org.hrPinDoc.branches) ⇒ الأرقام من rms8_pin_<b> وحده؛ وإلا الحقل القديم بمستند الفرع
    attHashes: async (branchId, employeeId, org) => { const moved = !!(org && org.hrPinDoc && Array.isArray(org.hrPinDoc.branches) && org.hrPinDoc.branches.includes(branchId));
      const b = await chunked((moved ? 'rms8_pin_' : 'rms8_br_') + branchId); return ((b && b.hrPins) || []).filter(p => p && p.employeeId === employeeId && p.pinHash).map(p => p.pinHash); },
    get: async (p) => dec(p, await getRaw(p)),
    pending: async (emp, br) => { const eq = (f, v) => ({ fieldFilter: { field: { fieldPath: f }, op: 'EQUAL', value: { stringValue: v } } });
      const r = await call('/documents:runQuery', { structuredQuery: { from: [{ collectionId: 'hr_slips' }], where: { compositeFilter: { op: 'AND', filters: [eq('employeeId', emp), eq('branchId', br), eq('status', 'pending')] } }, limit: 50 } });
      return (Array.isArray(r) ? r : []).filter(x => x && x.document).map(x => dec('hr_slips/x', x.document)); },
    tx: async (fn) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const { transaction: tx } = await call('/documents:beginTransaction', { options: { readWrite: {} } }); const W = [];
        const X = { get: async (p) => { const r = await call('/documents:batchGet', { documents: [root + '/documents/' + p], transaction: tx }); const f = (Array.isArray(r) ? r : []).find(x => x && x.found); return dec(p, f ? f.found : null); }, set: (p, o) => W.push({ update: { name: root + '/documents/' + p, fields: enc(p, o) } }),
          update: (p, o) => W.push({ update: { name: root + '/documents/' + p, fields: enc(p, o) }, updateMask: { fieldPaths: Object.keys(o) }, currentDocument: { exists: true } }),
          add: (c, o) => W.push({ update: { name: root + '/documents/' + c + '/' + crypto.randomBytes(12).toString('hex'), fields: enc(c + '/', o) }, currentDocument: { exists: false } }) };
        const res = await fn(X);
        try { await call('/documents:commit', { writes: W, transaction: tx }); return res; }
        catch (e) { if (e.code === 'ABORTED' || e.status === 409) continue; throw e; }
      }
      throw new Error('تزاحم');
    }
  };
}
