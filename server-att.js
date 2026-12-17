/**
 * v56.341 — R1 المرحلة 2 (الخيار «أ»، قرارات المالك 2026-12-16/17 — docs/design/ATT_WRITE_GUARD_DESIGN.md §8):
 * تسجيل الحضور المتحقق منه في الخادم. **مطفأ**: البصمة ترد 409 ما لم يكن الفرع مفعّلًا في platform/attmode (يكتبه هذا الخادم وحده)
 * ويُضبط ATT_SRV_KEY (أو HR_SIGN_KEY كاحتياط للقراءة والتشغيل فقط — مفتاح مشتق بعنوان مستقل؛ **التفعيل يشترط ATT_SRV_KEY نفسه** ش8).
 * الجولة 2 (مراجعات الأمن والمحاسبة والتصميم): البصمة وقائمة الموظفين لحساب الكشك المخصص وحده (ش3)، وكل مسار آخر يرفض الكشك (server-auth kioskPathOk)،
 * بذرة ما قبل التفعيل (م1)، تجميد الأشهر الممسوسة كلها (م2)، إعادة التفعيل لا تعيد اللقطة (ش7)، att_last ذري (ش10).
 * الجولة 3: قرارات المالك 2026-12-17 (DECISION_LOG) — لا أحد يصحّح حضوره أو يفك قفل رقمه بنفسه (J3)، فك القفل لمدير الفرع والإدارة مدقَّقًا،
 * التفعيل والإطفاء في أول الشهر فقط، البصمة من حساب الكشك المخصص وحده، وQR لا يكفي وحده.
 * الجولة 4: ضبط رقم الحضور لا يقرأ رقم التوقيع إطلاقًا (M1 — التفرّد يُفحص في تسجيل رقم التوقيع وحده بعد استهلاك الرمز)،
 *   والربط بسجل الموظف يُفرض وقت التشغيل في التصحيح والإلغاء وفك القفل (M2)، وأشهر التصحيح تحسب تاريخ اللقطة (ACC-2)،
 * والتفعيل يشترط ربط كل من يصحّح بسجل موظف أو إعلانه «بلا سجل وظيفي» (J2)، وأي تغيير في org.attSrv يُكشف ويُدقَّق (att_cfg)،
 * والإطفاء يشترط تجميد كل شهر فيه أحداث خادم (ACC-4)، والإدخال اليدوي من بداية يوم التفعيل (ACC-4b).
 *
 *   POST /api/att/ready     {}                                   — مسؤول النظام بالخطوتين: جاهزية المفتاح والمخزن (لا يكشف قيمة)
 *   POST /api/att/roster    { branchId }                         — الكشك: موظفو الفرع النشطون + حالة آخر حدث (بلا أرقام ولا تجزئات)
 *   POST /api/att/punch     { branchId, employeeId, pin, badge?, idem, choice? } — الكشك: تحقق الرقم ⇒ حدث بوقت الخادم في att_ev
 *   POST /api/att/pin       { branchId, employeeId, pin }        — HR_PIN_WRITERS للفرع: ضبط/إعادة تعيين الرقم (6 أرقام) في التخزين الخادمي — لا يقرأ مخزن التوقيع (M1)
 *   POST /api/att/pins      { branchId }                         — HR_PIN_WRITERS: حالة الأرقام (مضبوط/غير مضبوط/بطاقة) — بلا قيم
 *   POST /api/att/badge     { branchId, employeeId }             — HR_PIN_WRITERS: سر بطاقة QR بـ crypto يُعرض مرة (يُستعمل مع الرقم لا وحده)
 *   POST /api/att/unlock    { branchId, employeeId }             — فك القفل اليومي: org.attSrv.unlockRoles وإلا مدير الفرع والإدارة (قرار المالك) — لا لنفسه، مدقَّق مع تنبيه للمركز
 *   POST /api/att/fix       { branchId, employeeId, type, at, reason, idem } — إضافة يدوية: مدير الفرع والإدارة (vo) بسبب إلزامي، تحترم تجميد الشهر
 *   POST /api/att/void      { id, reason }                       — إلغاء ظاهر بسبب (لا حذف): أدوار vo، يحترم تجميد الشهر
 *   POST /api/att/alerts    { branchId }                         — تنبيهات المحاولات الخاطئة والقفل لمدير الفرع والمركز (آخر 7 أيام)
 *   POST /api/att/mode      { branchId, on, ack? }               — مسؤول النظام بالخطوتين: تفعيل/إطفاء فرع (شروط التفعيل أدناه)
 *
 * • الرقم: scrypt بملح لكل موظف + سر الخادم (HMAC pepper) — نمط أرقام توقيع القسائم. لا يُعاد في أي رد، ولا يقرؤه أي عميل (المجموعات خادمية).
 * • الحد لكل حساب يُفحص **قبل** scrypt (حماية معالج Render)، ومحاولة الموظف تُحجز في معاملة قبل التحقق؛ 3 خاطئة ⇒ 15 دقيقة، 6 في اليوم ⇒ قفل.
 *   كل قفل أو بلوغ حد الحساب ⇒ تنبيه في att_log (يقرؤه مدير الفرع والمركز عبر /alerts) وسجل التدقيق audit_log.
 * • الخادم يحدد حضور/انصراف من آخر حدث نشط (att_last) داخل المعاملة نفسها، ودقيقتان على الأقل بين بصمتين، ومفتاح منع تكرار (att_idem).
 * • التخزين: att_ev (حقول أصلية يقرؤها الفرع والمركز، لا يكتبها عميل)، att_pre (لقطة بصمات ما قبل التفعيل)، platform/attmode؛
 *   وخادمية فقط (القاعدة العامة تمنع العملاء): att_pins، att_tries، att_caps، att_idem، att_last، att_seed، att_log، att_cfg (آخر إعدادات org.attSrv رآها الخادم).
 */
import crypto from 'crypto';
import { capAllowed, capFail } from './hr-sign.js';
import { pinHash, newSalt } from './server-hrsign.js';
import { attIdOk, attIdemOk, attPinErr, attTryAllowed, attTryReserve, attTrySuccess, ATT_TRY_RESET, attSrvPlan, attLastOf, attKioskOk, attFixOk, attPinWriterOk,
  attUnlockOk, attModeMap, attPreSnap, attPreFp, attFpMerge, attSeedMap, attSrvMonths, attSrvFrozen, ATT_FROZEN_AR, attEvCanon, attSrvDay, attSrvMs, attMonthStartOnly, attIsMonthStart, attMonthStartMs,
  attSelfFixBlocked, attIsSelf, attDayStartMs, attCfgOf, attLinkGaps, attOffBlockMonths, attActorLinked, attHistFor, attFpSet, ATT_ACTOR_HOUR, ATT_ACTOR_BLOCK_MS, ATT_TENANT_HOUR, ATT_MIN_CV, ATT_PRE_MAX, ATT_ROLE_KIOSK } from './att-srv.js';

export const ATT_DENY = 'تعذّر التحقق — تأكد من الرقم، أو راجع المدير';
const DUMMY_SALT = '00'.repeat(16);
/** مفاتيح الحضور: مشتقة بعنوان مستقل عن مفاتيح التوقيع (مدقق الأمن: لا يختلط الختمان).
 *  ش8: معرّف المفتاح kid = HMAC(السر، 'kid') — لا sha256 خام للسر (لا يُستعمل السر نفسه مدخلًا لدالة تجزئة مكشوفة الناتج) */
export function attKeysOf(secret) {
  const s0 = String(secret || ''); if (s0.length < 32) return null;
  const s = 'att-srv:1|' + s0, k = (label) => crypto.createHmac('sha256', s).update(label).digest();
  return { pepper: k('pepper'), seal: k('seal'), ticket: k('ticket'), kid: k('kid').toString('hex').slice(0, 8) };
}
/** ش4: هل الرقم = رقم الحضور المخزّن في الخادم لهذا الموظف؟ (لتفرّد رقم التوقيع عن رقم الحضور) — S مخزن الحضور، K مفاتيحه */
export async function attPinMatchStore(S, K, b, e, pin) {
  if (!S || !K || !/^[0-9]{6}$/.test(String(pin || ''))) return false;
  const d = await S.get('att_pins/' + attEmpKey(b, e)); if (!d || d.kid !== K.kid || !d.salt) return false;
  return eqHex(pinHash(pin, d.salt, K), d.h);
}
const eqHex = (a, b) => { const x = Buffer.from(String(a || ''), 'hex'), y = Buffer.from(String(b || ''), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
export const attEmpKey = (b, e) => crypto.createHash('sha256').update('att|' + b + '|' + e).digest('hex').slice(0, 40);
const actKey = (s) => 'a_' + crypto.createHash('sha256').update('att|' + String(s)).digest('hex').slice(0, 40);
export const badgeHash = (secret, K) => crypto.createHmac('sha256', K.pepper).update('badge:' + String(secret)).digest('hex');
export const attSeal = (ev, K) => K.kid + ':' + crypto.createHmac('sha256', K.seal).update(attEvCanon(ev)).digest('hex');
/** بصمة حدث قبل التفعيل بـ crypto (تطابق attPreFp النقية — اختبار) */
export const attPreFpNode = (x) => crypto.createHash('sha256').update(JSON.stringify(['attpre:1', String((x || {}).id || ''), String((x || {}).branchId || ''), String((x || {}).employeeId || ''), String((x || {}).type || ''), String((x || {}).at || '')])).digest('hex').slice(0, 16);

/**
 * store: واجهة تخزين قابلة للحقن (Firestore REST في الإنتاج، ذاكرة في الاختبارات):
 *   org() · core() · branch(b) (ملف الفرع مجمّعًا) · pinDoc(b) (مستند الأرقام القديم) · release() · member(email) ⇒ {m, admin}
 *   mode() ⇒ platform/attmode · get(path) · evs(b, e) ⇒ أحداث att_ev للموظف · since(b, ms) ⇒ أحداث الفرع منذ لحظة
 *   logs(b, days[]) ⇒ att_log للفرع في الأيام · tx(async X => …) — X.get/set/add
 */
/* M1 (الجولة 4، مدقق الأمن): لا مقارنة برقم التوقيع من هذا المسار — أي مقارنة يجريها من يضبط الأرقام تكشف رقم التوقيع (ولو احتُسبت محاولة خاطئة)،
 *   فأُزيلت كليًا (ومعها مسار 423). تفرّد الرقمين يُفحص في /api/hr/sign/enroll وحده بعد التحقق من رمز التسجيل واستهلاكه (attPinMatchStore). */
export function mountAtt(app, { express, requireMember, rateLimit, storeFor, secretFor, keySrcFor = (req) => (secretFor(req) ? 'ATT_SRV_KEY' : ''), now = Date.now, log = console }) {
  const json = express.json({ limit: '16kb' });
  const lim = rateLimit({ windowMs: 60 * 1000, max: 40, keyFn: (r) => 'att:' + String((r.user && r.user.tenant) || 'default') + ':' + String((r.user && r.user.email) || '').toLowerCase() });
  const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
  const pre = async (req, res, keys) => {
    const b = req.body || {}; if (typeof b !== 'object' || Array.isArray(b) || Object.keys(b).some(k => !keys.includes(k))) { res.status(400).json({ error: 'حقول غير متوقعة' }); return null; }
    const K = attKeysOf(secretFor(req)); if (!K) { res.status(409).json({ error: 'الحضور عبر الخادم غير مضبوط (ATT_SRV_KEY)' }); return null; }
    const S = storeFor(req); if (!S) { res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' }); return null; }
    const email = String((req.user && req.user.email) || '').toLowerCase();
    const [M, md, org0] = await Promise.all([S.member(email), S.mode(), S.org()]);
    const P = { b, K, S, email, M: M || { m: null, admin: false }, mode: attModeMap(md), modeDoc: md || null, org: org0 || {}, mfa: !!(req.user && req.user.mfa), role: (M && M.m && M.m.role) || '' };
    await cfgAudit(P); return P;
  };
  // J2 (الجولة 3): org.attSrv يكتبه العميل (مستند المنشأة) — الخادم يحفظ آخر صيغة رآها في att_cfg، وأي تغيير يُسجَّل تنبيهًا لكل فرع مفعّل وفي سجل التدقيق
  //   (كشف لا منع: من غيّر الإعداد يظهر في سجل حفظ مستند المنشأة؛ هنا: متى رآه الخادم والقيمة قبل وبعد)
  const cfgAudit = async (P) => { const cfg = attCfgOf(P.org), cur = await P.S.get('att_cfg/cur'); const prev = cur ? cur.cfg : attCfgOf({});
    if (cur && cur.cfg === cfg) return; const t = now();
    await P.S.tx(async (X) => { const c2 = await X.get('att_cfg/cur'); if (c2 && c2.cfg === cfg) return; const pv = c2 ? c2.cfg : prev;
      X.set('att_cfg/cur', { cfg, prev: pv, at: t, seenBy: P.email }); if (pv === cfg) return;
      [...P.mode.keys()].forEach(br => X.add('att_log', { kind: 'cfg', br, by: P.email, at: t, alert: true, from: pv, to: cfg, bd: br + '|' + attSrvDay(t) }));
      X.add('audit_log', { email: P.email, role: P.role || (P.M.admin ? 'system_admin' : ''), actionType: 'update', targetType: 'attendance', targetId: 'org.attSrv', title: 'تغيّرت إعدادات الحضور عبر الخادم (org.attSrv)', details: 'قبل: ' + pv + ' · بعد: ' + cfg + ' · كشفه الخادم عند طلب ' + P.email, at: t, _ts: true }); }); };
  const fail = (res, e, where) => { log.error('att ' + where, e && e.message); return res.status(502).json({ error: 'تعذّر إكمال العملية' }); };
  const empOf = (org, b, e) => (org.employees || []).find(x => x && x.id === e && (x.branchId || '') === b && x.isActive !== false);
  // M2 (الجولة 4): منع التصحيح الذاتي مفعّل ⇒ الفاعل مربوط بسجل موظف موجود أو مُعلَن «بلا سجل وظيفي» — وإلا 409 (المسؤول أيضًا: يلزمه مستند عضوية)
  const linkOk = (P, res) => { if (!attSelfFixBlocked(P.org) || attActorLinked(P.M.m, P.org)) return true;
    res.status(409).json({ unlinked: true, error: !P.M.m ? 'حسابك بلا عضوية في المنشأة — أنشئ له عضوية من «المستخدمون» مربوطة بسجل موظف أو معلَّمة «بلا سجل وظيفي» قبل التصحيح أو الإلغاء أو فك القفل'
      : 'حسابك غير مربوط بسجل موظف ولا معلَّم «بلا سجل وظيفي» — اربطه من «المستخدمون» أولًا (منع التصحيح الذاتي يعتمد على الربط)' }); return false; };
  const notKiosk = (P, res) => { if (P.role === ATT_ROLE_KIOSK) { res.status(403).json({ error: 'حساب الكشك لا يملك هذه العملية' }); return false; } return true; };
  const alert = (X, P, t, o) => { X.add('att_log', { ...o, by: P.email, at: t, bd: o.br + '|' + attSrvDay(t), alert: true });
    X.add('audit_log', { email: P.email, role: P.role || (P.M.admin ? 'system_admin' : ''), actionType: 'update', targetType: 'attendance', targetId: String(o.emp || o.br || ''), title: 'تنبيه حضور عبر الخادم: ' + ({ lock: 'قفل مؤقت لرقم موظف', hard: 'قفل يومي لرقم موظف', cap: 'محاولات خاطئة كثيرة من حساب' })[o.kind], details: 'الفرع ' + o.br + ' · الحساب ' + P.email, at: t, _ts: true }); };
  // آخر حدث نشط للموظف — يُعاد حسابه بعد الإضافة اليدوية والإلغاء (أحداث الموظف كلها، لا يعتمد على الترتيب)
  // ش10: يُعاد حسابه داخل معاملة الإضافة/الإلغاء نفسها (أحداث الموظف + بذرة ما قبل التفعيل att_seed — م1)
  const evsTx = async (X, S, b, e) => (X.evs ? X.evs(b, e) : S.evs(b, e));
  const live = (L) => (L || []).filter(x => x && x.status !== 'void');
  const seedL = (sd) => (sd && sd.atMs ? [{ id: sd.id, employeeId: sd.emp, type: sd.type, at: sd.at || new Date(Number(sd.atMs)).toISOString(), atMs: Number(sd.atMs), status: 'active' }] : []);
  const lastDocOf = (L) => attLastOf(L) || { type: '', atMs: 0, id: '' };
  // م2: الأشهر الممسوسة كلها (شهر الوردية + الشهر المحلي + أي حدث تغيّر يوم ورديته) — أيّها مجمّد ⇒ رفض
  const frozenAny = async (S, b, months) => { if (!months.length) return ''; const [org, core, br] = await Promise.all([S.org(), S.core(), S.branch(b)]);
    for (const ym of months) { const f = attSrvFrozen(org || {}, core || {}, br || {}, ym); if (f) return f; } return ''; };
  // ACC-2 (الجولة 4): تاريخ ملف الفرع المقبول في لقطة التفعيل (قبل لحظة آخر تفعيل وفي att_pre) لهذا الموظف — كما يراه مفصل القراءة attSrvJoin.
  //   يدخل حساب الأشهر الممسوسة: إدخال يوم التفعيل قبل لحظته قد يغيّر وردية حدث تاريخي (انصراف بعد منتصف الليل لدخول الشهر السابق)
  const histOf = async (P, b, e) => { const cut = Number((((P.modeDoc || {}).br || {})[b] || {}).at) || 0; if (!cut) return [];
    const [brD, pre] = await Promise.all([P.S.branch(b), P.S.get('att_pre/' + b)]); if (!pre) return [];
    return attHistFor((brD || {}).attendanceEvents, attFpSet(pre.fp), b, e, cut); };
  // مجموعة حساب الأشهر = أحداث الخادم النشطة + التاريخ المقبول H؛ والبذرة إن كانت حدث خادم غير مكرر. بذرة التاريخ (pre:) تُستبدل بـ H متى قُرئ
  const monthsSet = (L, sd, H) => { const ids = new Set(L.map(x => String(x.id))), S0 = seedL(sd), isPre = (x) => String(x.id).startsWith('pre:');
    return [...L, ...S0.filter(x => !isPre(x) && !ids.has(String(x.id))), ...(H.length ? H : S0.filter(isPre))]; };

  app.post('/api/att/ready', requireMember, lim, noStore, json, async (req, res) => {
    try { if (Object.keys(req.body || {}).length) return res.status(400).json({ error: 'حقول غير متوقعة' });
      const S = storeFor(req); if (!S) return res.status(409).json({ error: 'لم يُضبط حساب الخدمة على الخادم (FIREBASE_SERVICE_ACCOUNT)' });
      const M = await S.member(String((req.user && req.user.email) || '').toLowerCase());
      if (!(M && M.admin && req.user && req.user.mfa)) return res.status(403).json({ error: 'لمسؤول النظام بدخول التحقق بخطوتين' });
      const rel = await S.release(); const md = attModeMap(await S.mode());
      const K = attKeysOf(secretFor(req));
      return res.json({ ok: true, key: !!K, keySrc: K ? (keySrcFor(req) || '') : '', kid: K ? K.kid : '', store: true, minCv: (rel && Number(rel.minCv)) || 0, needCv: ATT_MIN_CV, on: [...md.keys()] });
    } catch (e) { return fail(res, e, 'ready'); }
  });

  app.post('/api/att/roster', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId']); if (!P) return; const b = String(P.b.branchId || '');
      if (!attIdOk(b)) return res.status(400).json({ error: 'طلب غير صالح' });
      const org = P.org;
      if (!attKioskOk(P.M.m, b, P.M.admin, org, P.mfa)) return res.status(403).json({ error: 'البصمة من حساب كشك الحضور المخصص لهذا الفرع فقط' });
      if (!P.mode.has(b)) return res.status(409).json({ error: 'الحضور عبر الخادم غير مفعّل لهذا الفرع', off: true });
      const t = now();
      const recent = await P.S.since(b, t - 16 * 3600e3); const last = new Map();
      for (const e of recent) { if (!e || e.status === 'void') continue; const l = last.get(e.employeeId); if (!l || Number(e.atMs) > Number(l.atMs)) last.set(e.employeeId, e); }
      const brName = ((org.branches || []).find(x => x && x.id === b) || {}).name || '';
      const emps = (org.employees || []).filter(x => x && x.isActive !== false && (x.branchId || '') === b).map(x => { const l = last.get(x.id);
        return { id: x.id, name: String(x.name || ''), last: l ? { type: l.type, at: l.at } : null }; });
      return res.json({ ok: true, branchName: brName, now: new Date(t).toISOString(), emps });
    } catch (e) { return fail(res, e, 'roster'); }
  });

  app.post('/api/att/punch', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId', 'pin', 'badge', 'idem', 'choice']); if (!P) return;
      const { branchId: b, employeeId: e, pin, badge, idem, choice } = P.b;
      if (!attIdOk(b) || !attIdOk(e) || !/^[0-9]{6}$/.test(String(pin || '')) || !attIdemOk(idem) || (badge != null && !/^[A-Za-z0-9_-]{16,64}$/.test(String(badge))) || (choice != null && !['close', 'new'].includes(choice)))
        return res.status(400).json({ error: 'طلب غير صالح' });
      const org = P.org;
      if (!attKioskOk(P.M.m, b, P.M.admin, org, P.mfa)) return res.status(403).json({ error: 'البصمة من حساب كشك الحضور المخصص لهذا الفرع فقط' });
      const md = P.mode.get(b); if (!md) return res.status(409).json({ error: 'الحضور عبر الخادم غير مفعّل لهذا الفرع', off: true });
      const k = attEmpKey(b, e), t = now(), ak = actKey(P.email), ik = 'i_' + crypto.createHash('sha256').update(P.email + '|' + idem).digest('hex').slice(0, 40);
      // (1) منع التكرار ثم حد الحساب ثم محاولة الموظف — كلها قبل scrypt (ش4)
      const g = await P.S.tx(async (X) => {
        const [done, ac, st, pinDoc] = await Promise.all([X.get('att_idem/' + ik), X.get('att_caps/' + ak), X.get('att_tries/' + k), X.get('att_pins/' + k)]);
        if (done) return { ok: false, dup: done };
        if (!capAllowed(ac, t)) return { ok: false, code: 429 };
        const al = attTryAllowed(st, t); if (!al.ok) return { ok: false, code: 423, why: al.why };
        const r = attTryReserve(st, t); X.set('att_tries/' + k, r.s);
        if (r.locked) alert(X, P, t, { kind: r.locked, emp: e, br: b });
        return { ok: true, pinDoc }; });
      if (g.dup) return res.json({ ok: true, dup: true, ev: g.dup.ev || null });
      if (!g.ok) return res.status(g.code).json({ error: g.code === 429 ? 'محاولات خاطئة كثيرة من هذا الجهاز — انتظر ساعة أو راجع المدير' : g.why === 'hard' ? 'الرقم مقفل لكثرة المحاولات الخاطئة اليوم — راجع المدير (يُدخل البصمة يدويًا مع ذكر السبب)' : 'الرقم مقفل مؤقتًا — أعد المحاولة بعد 15 دقيقة أو راجع المدير', lock: g.code === 429 ? 'cap' : g.why });
      // (2) scrypt دائمًا (بملح وهمي لغير المسجّل) — لا فرق زمني يكشف التسجيل
      const emp = empOf(org, b, e);
      const hx = pinHash(pin, g.pinDoc ? g.pinDoc.salt : DUMMY_SALT, P.K);
      let okPin = !!(g.pinDoc && emp && eqHex(hx, g.pinDoc.h) && g.pinDoc.kid === P.K.kid);
      if (okPin && badge != null) okPin = !!(g.pinDoc.bh && eqHex(badgeHash(badge, P.K), g.pinDoc.bh));
      if (!okPin) { await P.S.tx(async (X) => { const [ac, tc] = await Promise.all([X.get('att_caps/' + ak), X.get('att_caps/tenant')]);
          const a = capFail(ac, t, ATT_ACTOR_HOUR, ATT_ACTOR_BLOCK_MS), n = capFail(tc, t, ATT_TENANT_HOUR, 0);
          X.set('att_caps/' + ak, a.s); X.set('att_caps/tenant', { ...n.s, blockUntil: 0 });
          X.add('att_log', { kind: 'fail', emp: e, br: b, by: P.email, at: t, bd: b + '|' + attSrvDay(t) });
          if (a.alert || n.alert) alert(X, P, t, { kind: 'cap', br: b, scope: a.alert ? 'actor' : 'tenant' }); });
        return res.status(403).json({ error: ATT_DENY }); }
      // (3) القرار والكتابة في معاملة واحدة على att_last (لا سباق بين جهازين)
      const r = await P.S.tx(async (X) => {
        const [cur, done, lastDoc] = await Promise.all([X.get('att_tries/' + k), X.get('att_idem/' + ik), X.get('att_last/' + k)]);
        X.set('att_tries/' + k, attTrySuccess(cur));
        if (done) return { dup: done };
        const pl = attSrvPlan(lastDoc, t, choice); if (!pl.ok) return { plan: pl };
        const id = 'av_' + crypto.randomBytes(10).toString('hex');
        const ev = { id, branchId: b, employeeId: e, employeeName: String(emp.name || ''), type: pl.type, at: new Date(t).toISOString(), atMs: t, via: badge != null ? 'badge' : 'pin', by: P.email, status: 'active', reason: '', fixOf: '', kid: P.K.kid };
        ev.seal = attSeal(ev, P.K);
        X.set('att_ev/' + id, ev); X.set('att_last/' + k, { type: ev.type, atMs: t, id });
        const out = { id, type: ev.type, at: ev.at, name: ev.employeeName };
        X.set('att_idem/' + ik, { at: t, ev: out }); X.add('att_log', { kind: 'punch', emp: e, br: b, by: P.email, at: t, id, bd: b + '|' + attSrvDay(t) });
        return { ev: out }; });
      if (r.dup) return res.json({ ok: true, dup: true, ev: r.dup.ev || null });
      if (r.plan) return r.plan.why === 'gap' ? res.status(409).json({ error: 'بصمتك مسجّلة قبل قليل — لا حاجة للإعادة', gap: true, waitS: r.plan.waitS })
        : res.json({ ok: false, ask: true, ageH: r.plan.ageH });
      return res.json({ ok: true, ev: r.ev });
    } catch (e) { return fail(res, e, 'punch'); }
  });

  app.post('/api/att/pin', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId', 'pin']); if (!P) return; if (!notKiosk(P, res)) return;
      const { branchId: b, employeeId: e, pin } = P.b;
      if (!attIdOk(b) || !attIdOk(e)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (!attPinWriterOk(P.M.m, b, P.M.admin)) return res.status(403).json({ error: 'ضبط أرقام الحضور لمدير الفرع والمركز' });
      const pe = attPinErr(pin); if (pe) return res.status(422).json({ error: pe });
      const org = P.org; if (!empOf(org, b, e)) return res.status(404).json({ error: 'الموظف غير موجود في هذا الفرع' });
      // M1 (الجولة 4): لا قراءة لمخزن التوقيع هنا — تفرّد الرقمين يُفحص عند تسجيل رقم التوقيع وحده (بعد استهلاك الرمز)
      const k = attEmpKey(b, e), t = now(), salt = newSalt(), h = pinHash(pin, salt, P.K);
      await P.S.tx(async (X) => { const cur = await X.get('att_pins/' + k);
        X.set('att_pins/' + k, { h, salt, kid: P.K.kid, at: t, by: P.email, emp: e, br: b, ...(cur && cur.bh && cur.kid === P.K.kid ? { bh: cur.bh, bAt: cur.bAt } : {}) });
        X.set('att_tries/' + k, { ...ATT_TRY_RESET }); X.add('att_log', { kind: 'pin', emp: e, br: b, by: P.email, at: t, bd: b + '|' + attSrvDay(t) }); });
      return res.json({ ok: true, at: new Date(t).toISOString() });
    } catch (e) { return fail(res, e, 'pin'); }
  });

  app.post('/api/att/pins', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId']); if (!P) return; if (!notKiosk(P, res)) return; const b = String(P.b.branchId || '');
      if (!attIdOk(b)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (!attPinWriterOk(P.M.m, b, P.M.admin)) return res.status(403).json({ error: 'لمدير الفرع والمركز' });
      const org = P.org; const emps = (org.employees || []).filter(x => x && x.isActive !== false && (x.branchId || '') === b);
      const rows = await Promise.all(emps.map(async x => { const k = attEmpKey(b, x.id); const [d, st] = await Promise.all([P.S.get('att_pins/' + k), P.S.get('att_tries/' + k)]);
        const ok = !!(d && d.kid === P.K.kid); return { employeeId: x.id, name: String(x.name || ''), pin: ok, badge: !!(ok && d.bh), at: ok ? new Date(Number(d.at)).toISOString() : '', locked: !!(st && (st.hard || Number(st.lockUntil) > now())) }; }));
      return res.json({ ok: true, rows, on: P.mode.has(b) });
    } catch (e) { return fail(res, e, 'pins'); }
  });

  app.post('/api/att/badge', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId']); if (!P) return; if (!notKiosk(P, res)) return;
      const { branchId: b, employeeId: e } = P.b;
      if (!attIdOk(b) || !attIdOk(e)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (!attPinWriterOk(P.M.m, b, P.M.admin)) return res.status(403).json({ error: 'إصدار البطاقات لمدير الفرع والمركز' });
      const org = P.org; if (!empOf(org, b, e)) return res.status(404).json({ error: 'الموظف غير موجود في هذا الفرع' });
      const k = attEmpKey(b, e), t = now(), secret = crypto.randomBytes(24).toString('base64url');
      const r = await P.S.tx(async (X) => { const cur = await X.get('att_pins/' + k); if (!cur || cur.kid !== P.K.kid) return { ok: false };
        X.set('att_pins/' + k, { ...cur, bh: badgeHash(secret, P.K), bAt: t }); X.add('att_log', { kind: 'badge', emp: e, br: b, by: P.email, at: t, bd: b + '|' + attSrvDay(t) }); return { ok: true }; });
      if (!r.ok) return res.status(409).json({ error: 'اضبط رقم الحضور للموظف أولًا — البطاقة تعمل مع الرقم لا وحدها' });
      return res.json({ ok: true, payload: 'ATT2:' + e + ':' + secret });
    } catch (e) { return fail(res, e, 'badge'); }
  });

  app.post('/api/att/unlock', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId']); if (!P) return; if (!notKiosk(P, res)) return;
      const { branchId: b, employeeId: e } = P.b; if (!attIdOk(b) || !attIdOk(e)) return res.status(400).json({ error: 'طلب غير صالح' });
      const org = P.org;
      if (!attUnlockOk(P.M.m, b, P.M.admin, org)) return res.status(403).json({ error: 'لا صلاحية لفك القفل' });
      // J3 (قرار المالك 2026-12-17): لا يفك أحد قفل رقمه بنفسه — يفكه غيره (مدير الفرع أو الإدارة)
      const emp0 = (org.employees || []).find(x => x && x.id === e) || null;
      if (!attUnlockOk(P.M.m, b, P.M.admin, org, P.email, emp0)) return res.status(403).json({ error: 'لا يفك أحد قفل رقمه بنفسه — يفكه المركز أو مدير آخر' });
      if (!linkOk(P, res)) return;
      const k = attEmpKey(b, e), t = now();
      // قرار المالك 2026-12-17: الفك مدقَّق، وتنبيه للمركز في /alerts (alert:true) وسجل التدقيق
      await P.S.tx(async (X) => { X.set('att_tries/' + k, { ...ATT_TRY_RESET }); X.add('att_log', { kind: 'unlock', emp: e, br: b, by: P.email, at: t, alert: true, bd: b + '|' + attSrvDay(t) });
        X.add('audit_log', { email: P.email, role: P.role || 'system_admin', actionType: 'update', targetType: 'attendance', targetId: e, title: 'فك قفل رقم حضور موظف', details: 'الفرع ' + b + ' · الموظف ' + e + ' · بواسطة ' + P.email, at: t, _ts: true }); });
      return res.json({ ok: true });
    } catch (e) { return fail(res, e, 'unlock'); }
  });

  app.post('/api/att/fix', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'employeeId', 'type', 'at', 'reason', 'idem']); if (!P) return; if (!notKiosk(P, res)) return;
      const { branchId: b, employeeId: e, type, at, idem } = P.b; const why = String(P.b.reason || '').trim();
      if (!attIdOk(b) || !attIdOk(e) || !['in', 'out'].includes(type) || !attIdemOk(idem) || typeof at !== 'string' || at.length > 40) return res.status(400).json({ error: 'طلب غير صالح' });
      if (why.length < 3 || why.length > 300) return res.status(400).json({ error: 'السبب إلزامي (3 أحرف على الأقل)' });
      if (!attFixOk(P.M.m, b, P.M.admin)) return res.status(403).json({ error: 'التصحيح لمدير الفرع والإدارة فقط' });
      if (!linkOk(P, res)) return;
      const md = P.mode.get(b); if (!md) return res.status(409).json({ error: 'الحضور عبر الخادم غير مفعّل لهذا الفرع', off: true });
      const t = now(), ms = attSrvMs(at);
      if (!Number.isFinite(ms) || ms > t + 60000) return res.status(400).json({ error: 'وقت غير صالح أو في المستقبل' });
      // ACC-4b (الجولة 3): من بداية يوم التفعيل بتوقيت الرياض (00:00) — لا قبله
      if (ms < attDayStartMs(md.at)) return res.status(409).json({ error: 'قبل يوم تفعيل التحقق للفرع — السجل التاريخي للقراءة فقط' });
      const org = P.org; const emp = empOf(org, b, e); if (!emp) return res.status(404).json({ error: 'الموظف غير موجود في هذا الفرع' });
      if (attSelfFixBlocked(org) && attIsSelf(P.M.m, P.email, emp)) return res.status(403).json({ error: 'لا يصحّح أحد حضوره بنفسه — يصحّحه المركز' });
      const ik = 'i_' + crypto.createHash('sha256').update(P.email + '|' + idem).digest('hex').slice(0, 40), k = attEmpKey(b, e);
      const id = 'av_' + crypto.randomBytes(10).toString('hex'), iso = new Date(ms).toISOString();
      const ev = { id, branchId: b, employeeId: e, employeeName: String(emp.name || ''), type, at: iso, atMs: ms, via: 'manual', by: P.email, status: 'active', reason: why, fixOf: '', kid: P.K.kid, recAt: t };
      ev.seal = attSeal(ev, P.K);
      const H = await histOf(P, b, e);
      const r = await P.S.tx(async (X) => { const done = await X.get('att_idem/' + ik); if (done) return { dup: done };
        const [L0, sd] = await Promise.all([evsTx(X, P.S, b, e), X.get('att_seed/' + k), X.get('att_last/' + k)]);
        const before = [...live(L0), ...seedL(sd)], after = [...before, ev];
        const fz = await frozenAny(P.S, b, attSrvMonths(monthsSet(live(L0), sd, H), monthsSet([...live(L0), ev], sd, H), id)); if (fz) return { frozen: fz };
        X.set('att_ev/' + id, ev); X.set('att_last/' + k, lastDocOf(after)); X.set('att_idem/' + ik, { at: t, ev: { id, type, at: iso } });
        X.add('att_log', { kind: 'fix', emp: e, br: b, by: P.email, at: t, id, why, bd: b + '|' + attSrvDay(t) });
        X.add('audit_log', { email: P.email, role: P.role || 'system_admin', actionType: 'create', targetType: 'attendance', targetId: id, title: 'إدخال حضور يدوي عبر الخادم', details: (type === 'in' ? 'حضور' : 'انصراف') + ' · ' + iso + ' · السبب: ' + why, at: t, _ts: true });
        return { ok: true }; });
      if (r.dup) return res.json({ ok: true, dup: true, ev: r.dup.ev });
      if (r.frozen) return res.status(423).json({ error: ATT_FROZEN_AR[r.frozen] + ' — لا تصحيح في هذا الشهر' });
      return res.json({ ok: true, ev: { id, type, at: iso } });
    } catch (e) { return fail(res, e, 'fix'); }
  });

  app.post('/api/att/void', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['id', 'reason']); if (!P) return; if (!notKiosk(P, res)) return;
      const id = String(P.b.id || ''), why = String(P.b.reason || '').trim();
      if (!/^av_[0-9a-f]{20}$/.test(id)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (why.length < 3 || why.length > 300) return res.status(400).json({ error: 'السبب إلزامي (3 أحرف على الأقل)' });
      const ev0 = await P.S.get('att_ev/' + id); if (!ev0) return res.status(404).json({ error: 'الحدث غير موجود' });
      if (!attFixOk(P.M.m, ev0.branchId, P.M.admin)) return res.status(403).json({ error: 'الإلغاء لمدير الفرع والإدارة فقط' });
      if (!linkOk(P, res)) return;
      const org = P.org;
      const emp0 = (org.employees || []).find(x => x && x.id === ev0.employeeId) || null;
      if (attSelfFixBlocked(org) && attIsSelf(P.M.m, P.email, emp0)) return res.status(403).json({ error: 'لا يلغي أحد حدث حضوره بنفسه — يلغيه المركز' });
      const t = now(), k = attEmpKey(ev0.branchId, ev0.employeeId), H = await histOf(P, ev0.branchId, ev0.employeeId);
      const r = await P.S.tx(async (X) => { const d = await X.get('att_ev/' + id); if (!d || d.status === 'void') return { ok: false };
        const [L0, sd] = await Promise.all([evsTx(X, P.S, d.branchId, d.employeeId), X.get('att_seed/' + k), X.get('att_last/' + k)]);
        const before = [...live(L0).filter(x => x.id !== id), d, ...seedL(sd)], after = before.filter(x => x.id !== id);
        const L1 = [...live(L0).filter(x => x.id !== id), d];
        const fz = await frozenAny(P.S, d.branchId, attSrvMonths(monthsSet(L1, sd, H), monthsSet(L1.filter(x => x.id !== id), sd, H), id)); if (fz) return { ok: false, frozen: fz };
        X.update('att_ev/' + id, { status: 'void', voidReason: why, voidBy: P.email, voidAt: new Date(t).toISOString() });
        X.set('att_last/' + k, lastDocOf(after));
        X.add('att_log', { kind: 'void', emp: d.employeeId, br: d.branchId, by: P.email, at: t, id, why, bd: d.branchId + '|' + attSrvDay(t) });
        X.add('audit_log', { email: P.email, role: P.role || 'system_admin', actionType: 'delete', targetType: 'attendance', targetId: id, title: 'إلغاء حدث حضور عبر الخادم', details: (d.type === 'in' ? 'حضور' : 'انصراف') + ' · ' + d.at + ' · السبب: ' + why, at: t, _ts: true });
        return { ok: true }; });
      if (r.frozen) return res.status(423).json({ error: ATT_FROZEN_AR[r.frozen] + ' — لا إلغاء في هذا الشهر' });
      if (!r.ok) return res.status(409).json({ error: 'الحدث ملغى سابقًا' });
      return res.json({ ok: true });
    } catch (e) { return fail(res, e, 'void'); }
  });

  app.post('/api/att/alerts', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId']); if (!P) return; if (!notKiosk(P, res)) return; const b = String(P.b.branchId || '');
      if (!attIdOk(b)) return res.status(400).json({ error: 'طلب غير صالح' });
      if (!attFixOk(P.M.m, b, P.M.admin)) return res.status(403).json({ error: 'لمدير الفرع والمركز' });
      const t = now(), days = Array.from({ length: 7 }, (_, i) => attSrvDay(t - i * 86400e3));
      const L = (await P.S.logs(b, days)).filter(x => x && (x.alert || x.kind === 'fail')).sort((a, c) => Number(c.at) - Number(a.at)).slice(0, 100)
        .map(x => ({ kind: x.kind, emp: x.emp || '', at: new Date(Number(x.at)).toISOString(), by: x.by || '', alert: !!x.alert }));
      return res.json({ ok: true, rows: L });
    } catch (e) { return fail(res, e, 'alerts'); }
  });

  // التفعيل/الإطفاء — مسؤول النظام بالخطوتين. شروط التفعيل (قرارات المالك وش1): الإصدار الإلزامي ≥ ATT_MIN_CV؛ رقم خادمي لكل موظف نشط في الفرع
  // (إعادة تعيين إلزامية — لا يُنقل أي رقم قديم)؛ لا تجزئة رقم أو بطاقة قديمة للفرع في أي مستند يقرؤه العميل؛ ثم لقطة بصمات التاريخ.
  app.post('/api/att/mode', requireMember, lim, noStore, json, async (req, res) => {
    try { const P = await pre(req, res, ['branchId', 'on', 'ack']); if (!P) return;
      if (!(P.M.admin && P.mfa)) return res.status(403).json({ error: 'لمسؤول النظام بدخول التحقق بخطوتين' });
      const b = String(P.b.branchId || ''); if (!attIdOk(b) || typeof P.b.on !== 'boolean') return res.status(400).json({ error: 'طلب غير صالح' });
      const t = now(), org = P.org, cur0 = P.modeDoc || {};
      // قرار المالك 2026-12-17: التفعيل والإطفاء في أول يوم من الشهر بتوقيت الرياض فقط (org.attSrv.monthStartOnly، الافتراضي true)
      const mStart = attIsMonthStart(t);
      if (attMonthStartOnly(org) && !mStart) return res.status(409).json({ error: 'التفعيل والإطفاء في أول يوم من الشهر فقط (بتوقيت الرياض) — كي لا ينقسم شهر الرواتب بين مصدرين', monthStart: true });
      // tx: يُقرأ platform/attmode داخل المعاملة (ش7) — لا ضياع لتحديث متزامن لفرع آخر
      const write = async (fn) => P.S.tx(async (X) => { const fresh = (await X.get('platform/attmode')) || {}; const on = new Set(Array.isArray(fresh.on) ? fresh.on : []), br = { ...(fresh.br || {}) }; return fn(X, on, br, fresh); });
      if (!P.b.on) {
        if (!new Set(Array.isArray(cur0.on) ? cur0.on : []).has(b)) return res.json({ ok: true, already: true });
        if (P.b.ack !== true) return res.status(409).json({ error: 'الإطفاء يعيد تسجيل الحضور إلى ملف الفرع — أحداث الخادم لفترة التفعيل تبقى ظاهرة في الرواتب للقراءة فقط، وما كُتب في ملف الفرع أثناء التفعيل خارج لقطته لا يُحسب. أكّد بـ ack', needAck: true });
        // الإطفاء ممنوع إن كان للشهر المفتوح أحداث خادم — إلا في أول الشهر (لا ينقسم شهر الرواتب)
        if (!mStart) { const evs = (await P.S.since(b, attMonthStartMs(t))).filter(x => x && x.status !== 'void');
          if (evs.length) return res.status(409).json({ error: 'للشهر الجاري أحداث حضور في الخادم — الإطفاء في أول الشهر فقط', openMonth: evs.length }); }
        // ACC-4 (الجولة 3): كل شهر فيه أحداث خادم نشطة (منذ أول تفعيل) يجب أن يكون مجمّدًا (استحقاق أو صرف مرحّل، أو مقفلًا) — وإلا تختفي أحداثه من الرواتب بعد الإطفاء
        { const mdb = P.mode.get(b); const all = mdb ? await P.S.since(b, attDayStartMs(mdb.since)) : [];
          const [core, brD] = await Promise.all([P.S.core(), P.S.branch(b)]);
          const open = attOffBlockMonths(org, core || {}, brD || {}, all);
          if (open.length) return res.status(409).json({ error: 'أشهر فيها حضور مسجّل عبر الخادم لم يُرحَّل استحقاق رواتبها ولم تُقفل: ' + open.join('، ') + ' — رحّل الاستحقاق أو اقفل الشهر قبل الإطفاء', unfrozen: open }); }
        const r = await write(async (X, on, br) => { if (!on.has(b)) return { already: true };
          on.delete(b); br[b] = { ...(br[b] || {}), offAt: t, offBy: P.email };
          X.set('platform/attmode', { on: [...on].sort(), br, at: t, by: P.email }); X.add('att_log', { kind: 'mode-off', br: b, by: P.email, at: t, bd: b + '|' + attSrvDay(t) }); return { ok: true }; });
        return res.json(r.already ? { ok: true, already: true } : { ok: true, on: false });
      }
      // ش8: التفعيل يشترط ATT_SRV_KEY نفسه — لا احتياط بمفتاح التوقيع (تدويره لأجل التوقيع يُبطل أرقام الحضور كلها)
      if (keySrcFor(req) !== 'ATT_SRV_KEY') return res.status(409).json({ error: 'اضبط ATT_SRV_KEY على الخادم أولًا — لا يُفعَّل الحضور بمفتاح التوقيع الاحتياطي', keySrc: keySrcFor(req) || '' });
      if (new Set(Array.isArray(cur0.on) ? cur0.on : []).has(b)) return res.json({ ok: true, already: true });
      // J2 (الجولة 3): منع التصحيح الذاتي يعتمد على ربط العضوية بالموظف — كل من يصحّح أو يلغي أو يفك القفل لهذا الفرع مربوط بسجل موظف أو مُعلَن «بلا سجل وظيفي»
      //   M2 (الجولة 4): فشل مغلق — مخزن بلا قراءة العضويات، أو قراءة بلغت حدها (قد تكون ناقصة) ⇒ لا تفعيل
      { if (typeof P.S.members !== 'function') return res.status(409).json({ error: 'تعذّر التحقق من ربط العضويات بسجلات الموظفين على هذا الخادم — لا تفعيل' });
        const ML = await P.S.members(); if (!ML || !Array.isArray(ML.rows) || ML.capped) return res.status(409).json({ error: 'عدد العضويات النشطة بلغ حد القراءة — تعذّر التحقق من ربطها كلها، فلا تفعيل (يحتاج قرار المالك)', capped: true });
        const gaps = attLinkGaps(ML.rows, b, org);
        if (gaps.length) return res.status(409).json({ error: 'اربط كل مستخدم يصحّح الحضور أو يفك القفل لهذا الفرع بسجل الموظف، أو علّمه «بلا سجل وظيفي» من «المستخدمون» أولًا (' + gaps.length + ')', unlinked: gaps }); }
      const rel = await P.S.release(); if (!(rel && Number(rel.minCv) >= ATT_MIN_CV)) return res.status(409).json({ error: 'ارفع الإصدار الإلزامي أولًا (الأجهزة الأقدم تكتب الحضور في ملف الفرع)', needCv: ATT_MIN_CV });
      const emps = (org.employees || []).filter(x => x && x.isActive !== false && (x.branchId || '') === b);
      const pins = await Promise.all(emps.map(x => P.S.get('att_pins/' + attEmpKey(b, x.id))));
      const missing = emps.filter((x, i) => !(pins[i] && pins[i].kid === P.K.kid)).map(x => x.id);
      if (missing.length) return res.status(409).json({ error: 'أعد تعيين أرقام كل موظفي الفرع عبر الخادم أولًا (' + missing.length + ' بلا رقم)', missing });
      const [brDoc, pinDoc, prev] = await Promise.all([P.S.branch(b), P.S.pinDoc(b), P.S.get('att_pre/' + b)]);
      const old = [...(((brDoc || {}).hrPins) || []), ...(((pinDoc || {}).hrPins) || [])].filter(p => p && (p.pinHash || p.badgeHash));
      if (old.length) return res.status(409).json({ error: 'احذف الأرقام والبطاقات القديمة المقروءة من الأجهزة لهذا الفرع أولًا (' + old.length + ')', legacy: old.length });
      const hist = (brDoc || {}).attendanceEvents || [];
      // ش7: إعادة التفعيل — اللقطة الأولى تبقى كما هي، وتُضاف أحداث فترة الإطفاء وحدها [offAt, الآن)
      const offAt = Number(((cur0.br || {})[b] || {}).offAt) || 0;
      const add = prev ? attPreSnap(hist, b, t, offAt || t) : attPreSnap(hist, b, t);
      const fp = prev ? attFpMerge(prev.fp, add.fp) : add.fp, n = (prev ? Number(prev.n) || 0 : 0) + add.n, first = prev ? Number(prev.at) || t : t;
      if (n > ATT_PRE_MAX) return res.status(409).json({ error: 'سجل الحضور التاريخي للفرع أكبر من حد اللقطة — يحتاج قرار المالك (أرشفة)', n });
      // م1: بذرة آخر حدث لكل موظف قبل التفعيل (تاريخ مقبول باللقطة + أحداث الخادم السابقة) ⇒ att_seed و att_last — الوردية العابرة للتفعيل تُغلق
      const fpSet = new Set(fp.split(',').filter(Boolean));
      const okHist = hist.filter(x => x && x.branchId === b && attSrvMs(x.at) < t && fpSet.has(attPreFp(x)));
      const srvOld = prev ? (await Promise.all(emps.map(x => P.S.evs(b, x.id)))).flat() : [];
      const seeds = attSeedMap(okHist, srvOld, b, t);
      const r = await write(async (X, on, br) => {
        if (on.has(b)) return { already: true };
        const p2 = await X.get('att_pre/' + b); if ((p2 && p2.fp) !== (prev && prev.fp)) return { race: true };
        on.add(b); br[b] = { at: t, by: P.email, first };
        X.set('att_pre/' + b, { b, n, fp, at: first, by: (prev && prev.by) || P.email, ...(prev ? { reAt: t, reBy: P.email, addN: add.n } : {}) });
        X.set('platform/attmode', { on: [...on].sort(), br, at: t, by: P.email });
        emps.forEach(x => { const k = attEmpKey(b, x.id), sd = seeds.get(x.id);
          if (sd) { X.set('att_seed/' + k, { id: sd.id, emp: x.id, type: sd.type, at: sd.at, atMs: sd.atMs, pre: sd.pre, setAt: t }); X.set('att_last/' + k, { type: sd.type, atMs: sd.atMs, id: sd.id }); }
          else { X.set('att_seed/' + k, { id: '', emp: x.id, type: '', at: '', atMs: 0, setAt: t }); X.set('att_last/' + k, { type: '', atMs: 0, id: '' }); } });
        X.add('att_log', { kind: 'mode-on', br: b, by: P.email, at: t, n, re: !!prev, bd: b + '|' + attSrvDay(t) }); return { ok: true }; });
      if (r.already) return res.json({ ok: true, already: true });
      if (r.race) return res.status(409).json({ error: 'تغيّرت لقطة الفرع أثناء التفعيل — أعد المحاولة' });
      return res.json({ ok: true, on: true, at: new Date(t).toISOString(), preN: n, re: !!prev, addN: add.n });
    } catch (e) { return fail(res, e, 'mode'); }
  });
}

/** مخزن في الذاكرة للاختبارات (يحاكي المعاملات بقفل تسلسلي) */
export function memoryAttStore(init = {}) {
  const D = new Map(Object.entries(init.docs || {})); const L = []; let q = Promise.resolve();
  const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
  const S = {
    D, L,
    org: async () => clone(init.org || {}), core: async () => clone(init.core || {}), branch: async (b) => clone((init.branches || {})[b] || {}),
    pinDoc: async (b) => clone((init.pinDocs || {})[b] || null), release: async () => clone(init.release || null),
    member: async (email) => clone((init.members || {})[email] || { m: null, admin: false }),
    members: async () => ({ rows: Object.entries(init.members || {}).filter(([, v]) => v && v.m).map(([email, v]) => ({ email, m: clone(v.m) })), capped: false }),
    mode: async () => clone(D.get('platform/attmode') || null),
    get: async (p) => clone(D.get(p)),
    evs: async (b, e) => [...D.entries()].filter(([k, v]) => k.startsWith('att_ev/') && v.branchId === b && v.employeeId === e).map(([, v]) => clone(v)),
    since: async (b, ms) => [...D.entries()].filter(([k, v]) => k.startsWith('att_ev/') && v.branchId === b && Number(v.atMs) >= ms).map(([, v]) => clone(v)),
    logs: async (b, days) => L.filter(x => x.c === 'att_log' && days.some(d => x.bd === b + '|' + d)).map(clone),
    tx: (fn) => { const run = q.then(async () => { const W = [], A = []; const r = await fn({ get: async (p) => clone(D.get(p)), evs: async (b, e) => S.evs(b, e), set: (p, o) => W.push([p, clone(o)]), update: (p, o) => W.push([p, { ...(D.get(p) || {}), ...clone(o) }]), add: (c, o) => A.push([c, clone(o)]) });
      W.forEach(([p, o]) => D.set(p, o)); A.forEach(([c, o]) => L.push({ c, ...o })); return r; }); q = run.catch(() => {}); return run; }
  };
  return S;
}

/* ===== مخزن Firestore REST بحساب خدمة المنشأة (الإنتاج) =====
   حقول أصلية (تقرؤها القواعد والواجهة، أو يُستعلم عنها): att_ev، att_pre، att_log، platform/attmode، audit_log (at طابع خادم). والخادمية الأخرى نصًا JSON في حقل v (كنمط hr_pin_tries). */
const FV = (v) => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(FV) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FV(x)])) } };
const VF = (f) => !f ? undefined : 'nullValue' in f ? null : 'booleanValue' in f ? f.booleanValue : 'integerValue' in f ? Number(f.integerValue) : 'doubleValue' in f ? Number(f.doubleValue)
  : 'stringValue' in f ? f.stringValue : 'timestampValue' in f ? Date.parse(f.timestampValue) : 'arrayValue' in f ? (f.arrayValue.values || []).map(VF) : 'mapValue' in f ? Object.fromEntries(Object.entries(f.mapValue.fields || {}).map(([k, x]) => [k, VF(x)])) : undefined;
const NATIVE = /^(att_ev|att_pre|att_log|audit_log)\/|^platform\/attmode$/;
const native = (p) => NATIVE.test(p);
const enc = (p, o) => { if (!native(p)) return { v: { stringValue: JSON.stringify(o) } };
  const { _ts, ...rest } = o; const F = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, FV(v)]));
  if (_ts) F.at = { timestampValue: new Date(Number(o.at)).toISOString() }; return F; };
const dec = (p, d) => { if (!d || !d.fields) return null; if (native(p)) return VF({ mapValue: { fields: d.fields } }); try { return JSON.parse(d.fields.v.stringValue); } catch { return null; } };

export function firestoreAttStore({ api, root, token, fetchImpl = fetch, timeoutMs = 10000 }) {
  const call = async (path, body, method = 'POST') => { const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), timeoutMs);
    try { const r = await fetchImpl(api + path, { method, signal: ac.signal, headers: { authorization: 'Bearer ' + await token(), 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const j = await r.json().catch(() => ({})); if (r.status === 404 && method === 'GET') return null;
      if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; e.code = j.error && j.error.status; throw e; } return j; }
    finally { clearTimeout(tm); } };
  const getRaw = (path) => call('/documents/' + path, null, 'GET');
  const plain = async (path) => { const d = await getRaw(path); return d ? VF({ mapValue: { fields: d.fields || {} } }) : null; };
  const chunked = async (id) => { const h = await getRaw('platform/' + id); if (!h) return null; const f = VF({ mapValue: { fields: h.fields || {} } }); const parts = Number(f.parts) || 1; let text = f.value;
    if (parts > 1) { if (parts > 500) throw new Error('parts'); const ch = []; for (let i = 0; i < parts; i++) { const c = await getRaw('platform/' + id + '__' + (f.ver ? f.ver + '_' : '') + i); ch.push((VF({ mapValue: { fields: (c || {}).fields || {} } }) || {}).chunk || ''); } text = ch.join(''); }
    return text ? JSON.parse(text) : {}; };
  const query = async (col, filters, limit = 2000, tx) => { const r = await call('/documents:runQuery', { structuredQuery: { from: [{ collectionId: col }], where: filters.length === 1 ? filters[0] : { compositeFilter: { op: 'AND', filters } }, limit }, ...(tx ? { transaction: tx } : {}) });
    return (Array.isArray(r) ? r : []).filter(x => x && x.document).map(x => dec(col + '/x', x.document)); };
  const eq = (f, v) => ({ fieldFilter: { field: { fieldPath: f }, op: 'EQUAL', value: FV(v) } });
  return {
    org: () => chunked('rms8_org'), core: () => chunked('rms8_core'), branch: (b) => chunked('rms8_br_' + b), pinDoc: (b) => chunked('rms8_pin_' + b),
    release: () => plain('platform/release'), mode: () => plain('platform/attmode'),
    member: async (email) => { const [m, ad] = await Promise.all([plain('members/' + encodeURIComponent(email)), plain('platform/admins')]);
      const em = (ad && ad.emails) || []; return { m, admin: em.some(e => String(e || '').toLowerCase() === email) && (!m || (m.active === true && m.role !== 'kiosk')) }; },   // ش11: الكشك ليس مديرًا ولو أُدرج بريده
    get: async (p) => dec(p, await getRaw(p)),
    // J2: العضويات النشطة (للتحقق من الربط بسجل الموظف عند التفعيل) ⇒ { rows, capped } — M2 (الجولة 4): بلوغ الحد = قراءة قد تكون ناقصة ⇒ capped (يرفض التفعيل)
    members: async () => { const LIM = 2000; const r = await call('/documents:runQuery', { structuredQuery: { from: [{ collectionId: 'members' }], where: eq('active', true), limit: LIM } });
      const rows = (Array.isArray(r) ? r : []).filter(x => x && x.document).map(x => ({ email: decodeURIComponent(String(x.document.name).split('/').pop()), m: VF({ mapValue: { fields: x.document.fields || {} } }) }));
      return { rows, capped: rows.length >= LIM }; },
    evs: (b, e) => query('att_ev', [eq('branchId', b), eq('employeeId', e)]),
    since: (b, ms) => query('att_ev', [eq('branchId', b), { fieldFilter: { field: { fieldPath: 'atMs' }, op: 'GREATER_THAN_OR_EQUAL', value: FV(ms) } }]),
    logs: (b, days) => query('att_log', [{ fieldFilter: { field: { fieldPath: 'bd' }, op: 'IN', value: FV(days.map(d => b + '|' + d)) } }], 500),
    tx: async (fn) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const { transaction: tx } = await call('/documents:beginTransaction', { options: { readWrite: {} } }); const W = [];
        const X = { get: async (p) => { const r = await call('/documents:batchGet', { documents: [root + '/documents/' + p], transaction: tx }); const f = (Array.isArray(r) ? r : []).find(x => x && x.found); return dec(p, f ? f.found : null); },
          // ش10: أحداث الموظف داخل المعاملة (runQuery بمعرّف المعاملة) — إعادة حساب att_last ذرية مع الإضافة/الإلغاء
          evs: (b, e) => query('att_ev', [eq('branchId', b), eq('employeeId', e)], 2000, tx),
          set: (p, o) => W.push({ update: { name: root + '/documents/' + p, fields: enc(p, o) } }),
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
