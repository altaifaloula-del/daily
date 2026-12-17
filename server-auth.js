/**
 * v51.2 — المرحلة 07 / S3: التحقق من هوية العضو لكل المنشآت (خادم واحد، مشروع Firebase لكل منشأة).
 * 1) يُقرأ مشروع الرمز (aud) ⇒ تُختار المنشأة من السجل. مشروع غير مسجَّل ⇒ رفض دائمًا (v56.102: أُلغي السلوك القديم الذي كان يجرّبه بمفتاح الطيف).
 * 2) Google تتحقق من الرمز **بمفتاح تلك المنشأة نفسها** — رمز مشروع آخر يُرفض.
 * 3) يجب أن يطابق مشروع الرمز مشروع المنشأة، ثم تُقرأ العضوية النشطة من قاعدة **تلك المنشأة** برمز المستخدم نفسه.
 * لا يُقبل معرّف منشأة من ترويسة أو جسم الطلب أبدًا.
 */
import crypto from 'node:crypto';

export function tokenProject(idToken) {
  try {
    const p = JSON.parse(Buffer.from(String(idToken).split('.')[1], 'base64url').toString('utf8'));
    return typeof p.aud === 'string' && /^[a-z0-9-]{4,40}$/.test(p.aud) ? p.aud : '';
  } catch { return ''; }
}

/** هل اجتازت الجلسة الخطوة الثانية؟ (مطالبة firebase.sign_in_second_factor — تُقرأ بعد أن تتحقق Google من الرمز) */
export function secondFactor(idToken) {
  try {
    const p = JSON.parse(Buffer.from(String(idToken).split('.')[1], 'base64url').toString('utf8'));
    return !!(p.firebase && typeof p.firebase === 'object' && p.firebase.sign_in_second_factor);
  } catch { return false; }
}

/** المنشأة المسؤولة عن رمز ما — قبل التحقق منه (التحقق يتم بمفتاحها بعد ذلك).
 *  v56.102 (D2-02) Fail-Closed: لا رجوع إلى المنشأة الرئيسية أبدًا. مشروع غير مسجَّل ⇒ null. aud هنا مجرد مفتاح بحث بين المنشآت المسجَّلة؛ لا يُثبت هوية ولا يُستعمل في أي رابط. */
/** v56.130 (S-01): أسباب الرفض الحتمية التي تُحفظ مؤقتًا — رمز مزوّر/منتهٍ أو حساب موقوف أو بلا عضوية نشطة.
 *  أخطاء القراءة العابرة (lookup، member-read-5xx ...) لا تُحفظ كي لا يُرفض مستخدم شرعي بسبب عطل مؤقت لدى Google. */
export const NEG_CACHE_WHY = new Set(['session', 'disabled', 'project', 'no-member', 'inactive']);

export function tenantForToken(T, idToken) {
  const aud = tokenProject(idToken);
  if (!aud) return null;
  return T.byProject(aud) || null;
}

export function createVerifier({ T, fetchImpl = fetch, headers = (x) => x || {}, ttlMs = 120000, negTtlMs = 30000, negMax = 5000, now = Date.now }) {
  const cache = new Map();
  // v56.130 (S-01): حفظ مؤقت سلبي (30 ثانية) لرموز رُفضت رفضًا حتميًا — مفتاحه بصمة SHA-256 للرمز لا الرمز نفسه، وحجمه محدود.
  // يمنع تكرار نداء accounts:lookup الخارجي لرمز مزوّر واحد مهما تكرر الطلب (الرموز المتغيرة يوقفها حد /api لكل عنوان IP في server.js).
  const neg = new Map();
  const negKey = (tok) => crypto.createHash('sha256').update(String(tok)).digest('hex');
  // v56.68 — info (اختياري): يُملأ info.why بسبب الرفض (رمز قصير بلا أسرار) كي تعرض رسالة الخادم السبب الحقيقي
  return async function verifyMember(idToken, info) {
    const setWhy = (why) => { if (info && typeof info === 'object') info.why = why; return null; };
    let nk = '';
    const no = (why) => {
      if (NEG_CACHE_WHY.has(why)) {
        neg.delete(nk || (nk = negKey(idToken))); neg.set(nk, { why, exp: now() + negTtlMs });
        while (neg.size > negMax) neg.delete(neg.keys().next().value);
      }
      return setWhy(why);
    };
    const hit = cache.get(idToken);
    if (hit && hit.exp > now()) return hit.user;
    nk = negKey(idToken);
    const nh = neg.get(nk);
    if (nh) { if (nh.exp > now()) return setWhy(nh.why); neg.delete(nk); }
    const t = tenantForToken(T, idToken);
    if (!t || !t.apiKey) return no('tenant');

    const r = await fetchImpl('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(t.apiKey), {
      method: 'POST', headers: headers({ 'content-type': 'application/json' }), body: JSON.stringify({ idToken })
    });
    if (!r.ok) {
      const why = ((await r.json().catch(() => ({}))).error || {}).message || r.status;
      if (why !== 'INVALID_ID_TOKEN') console.error('firebase lookup failed:', t.id, why);
      return no(why === 'INVALID_ID_TOKEN' || why === 'TOKEN_EXPIRED' ? 'session' : 'lookup');
    }
    const u = ((await r.json()).users || [])[0];
    const email = String((u && u.email) || '').toLowerCase();
    if (!email || u.disabled) return no('disabled');

    // v56.102: مشروع المصادقة يُؤخذ من إعداد المنشأة الموثوق لا من الرمز؛ والرمز يجب أن يطابقه (بعد أن تحقق Google من توقيعه وصلاحيته)
    const project = t.authProject;
    if (!project || tokenProject(idToken) !== project) return no('project');

    const docUrl = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(project)
      + '/databases/(default)/documents/members/' + encodeURIComponent(email);
    const m = await fetchImpl(docUrl, { headers: { authorization: 'Bearer ' + idToken } });
    if (!m.ok) return no(m.status === 404 ? 'no-member' : 'member-read-' + m.status);
    const fields = ((await m.json()) || {}).fields || {};
    if (!(fields.active && fields.active.booleanValue === true)) return no('inactive');

    const role = (fields.role && fields.role.stringValue) || '';

    // v53.8 — إلزام التحقق بخطوتين على الخادم بالسياسة نفسها التي تفرضها قواعد Firestore (mfaRequired/mfaOk):
    // كانت مسارات الخادم (رابط Claude، تعيين كلمات السر، الفوترة الإلكترونية...) تقبل جلسة بلا خطوة ثانية
    // حتى لو ألزمتها السياسة — فيُتجاوز الإلزام عبر الخادم. الآن: من تلزمه السياسة ولم يجتز الخطوة الثانية يُرفض.
    const second = secondFactor(idToken);
    const base = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(project) + '/databases/(default)/documents/platform/';
    const auth = { headers: { authorization: 'Bearer ' + idToken } };
    if (!second) {
      const sp = await fetchImpl(base + 'security', auth);
      if (sp.status !== 404) {
        if (!sp.ok) return no('policy-read-' + sp.status);   // تعذّرت قراءة السياسة ⇒ رفض (لا نفتح بابًا عند الشك)
        const pf = ((await sp.json()) || {}).fields || {};
        const roles = ((pf.roles && pf.roles.arrayValue && pf.roles.arrayValue.values) || []).map(v => v.stringValue);
        let need = roles.includes(role);
        // v56.341 ش1/ش11: حساب «كشك الحضور» ليس مديرًا أبدًا (القواعد isAdmin/admOf تستثنيه) — لا تُقرأ قائمة المدراء له (لا يقرؤها، ولا تُكشف له)
        if (!need && role !== 'kiosk' && pf.admins && pf.admins.booleanValue === true) {
          const ad = await fetchImpl(base + 'admins', auth);
          if (!ad.ok) return no('admins-read-' + ad.status);
          const emails = ((((await ad.json()) || {}).fields || {}).emails || {}).arrayValue || {};
          need = (emails.values || []).some(v => String(v.stringValue || '').toLowerCase() === email);
        }
        if (need) {
          const blocked = { blocked: 'mfa', email, tenant: t.id };
          cache.set(idToken, { user: blocked, exp: now() + ttlMs });
          return blocked;
        }
      }
    }

    const user = { email, role, tenant: t.id, mfa: second };
    cache.set(idToken, { user, exp: now() + ttlMs });
    if (cache.size > 1000) cache.delete(cache.keys().next().value);
    return user;
  };
}

/** v56.341 (R1 م2، ش2): حساب «كشك الحضور» (role 'kiosk') يُرفض في كل مسار /api إلا البصمة وقائمة موظفي فرعه.
 *  المسار يُطبَّع (أحرف صغيرة، بلا شرطة أخيرة، بلا استعلام) لأن Express يطابق المسارات بلا حساسية لحالة الأحرف وبشرطة أخيرة اختيارية. */
export const KIOSK_PATHS = Object.freeze(['/api/att/roster', '/api/att/punch']);
export function kioskPathOk(url) {
  const p = String(url || '').split('?')[0].split('#')[0].toLowerCase().replace(/\/+$/, '');
  return KIOSK_PATHS.includes(p);
}
/** بوابة العضوية (requireMember في server.js): التحقق من الرمز ثم رفض الكشك خارج مساريه. verify = createVerifier(...) */
export function memberGate({ verify, fbReady, isProd, log = console }) {
  return async function requireMember(req, res, next) {
    if (!fbReady) {
      // بلا Firebase لا توجد هوية للتحقق منها — يُسمح فقط في التطوير المحلي
      if (isProd) return res.status(503).json({ error: 'إعدادات Firebase غير مضبوطة على الخادم (FIREBASE_API_KEY)' });
      req.user = { email: 'local-dev', tenant: 'default' };
      return next();
    }
    const m = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));
    if (!m) return res.status(401).json({ error: 'يلزم تسجيل الدخول' });
    try {
      const info = {};
      const user = await verify(m[1].trim(), info);
      if (!user) return res.status(403).json({ error: denyText(info.why), code: 'deny-' + (info.why || 'unknown') });
      if (user.blocked === 'mfa') return res.status(403).json({ error: 'يلزم الدخول بخطوتين لهذا الحساب — سجّل الخروج ثم ادخل برمز تطبيق المصادقة', code: 'mfa-required' });
      if (user.role === 'kiosk' && !kioskPathOk(req.originalUrl || req.url)) return res.status(403).json({ error: 'حساب كشك الحضور لا يملك هذه العملية', code: 'kiosk-only' });
      req.user = user;
      next();
    } catch (e) {
      log.error('auth check failed', e);
      res.status(502).json({ error: 'تعذّر التحقق من الهوية' });
    }
  };
}

/** v56.68 — نص عربي لسبب الرفض (للمستخدم نفسه فقط — لا أسرار ولا بيانات منشأة) */
export const DENY_AR = {
  tenant: 'المنشأة غير مسجّلة على الخادم', session: 'الجلسة منتهية — سجّل الخروج ثم ادخل', lookup: 'تعذّر تحقق Google من الحساب',
  disabled: 'الحساب موقوف', project: 'الحساب من مشروع مختلف', 'no-member': 'لا عضوية لهذا البريد', inactive: 'العضوية غير نشطة'
};
export function denyText(why) {
  const w = String(why || '');
  const m = /^(member|policy|admins)-read-(\d{3})$/.exec(w);
  const base = DENY_AR[w] || (m ? ({ member: 'تعذّرت قراءة العضوية', policy: 'تعذّرت قراءة سياسة الدخول بخطوتين', admins: 'تعذّرت قراءة قائمة المدراء' })[m[1]] : 'العضوية غير نشطة أو الجلسة منتهية');
  return 'لا صلاحية — ' + base + (w ? ' (رمز: ' + w + ')' : '');
}
