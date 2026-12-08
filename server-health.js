/**
 * v56.59 — فحص الإعدادات /api/health/config (تدقيق المرحلة H، ملاحظة منخفضة):
 *  • ?deep=1 (طلب حقيقي صغير لمزوّد الذكاء الاصطناعي) لمدير المنصة الموثّق وحده — رمز دخول صالح لعضو نشط
 *    في المنشأة الرئيسية وبريده في platform/admins؛ أي طلب آخر يُتجاهل فيه deep.
 *  • المخرج العام لا يحمل معرّف مشروع حساب الخدمة (serviceAccount.project / projectIdEnv)؛ يبقى set وreadsData والحالة.
 */
const bearer = (req) => { const m = /^Bearer\s+(.+)$/i.exec(String((req && req.headers && req.headers.authorization) || '')); return m ? m[1].trim() : ''; };

/** هل الطالب مدير منصة موثّق للمنشأة الرئيسية؟ — أي خطأ ⇒ لا */
export async function healthAdmin(req, { verify, adminCheck }) {
  const tok = bearer(req); if (!tok || !verify || !adminCheck) return false;
  try {
    const u = await verify(tok);
    if (!u || u.blocked || u.tenant !== 'default' || !u.email) return false;
    return (await adminCheck({ headers: req.headers, user: u })) === true;
  } catch { return false; }
}

/** حذف معرّف المشروع من المخرج لغير مدير المنصة */
export function healthRedact(out, admin) {
  if (admin || !out || !out.serviceAccount) return out;
  const { project, projectIdEnv, ...sa } = out.serviceAccount;   // eslint-disable-line no-unused-vars
  return { ...out, serviceAccount: sa };
}

/** v56.128 (S-06): /api/health/config — المجهول (أو غير مدير المنصة) يتلقى { ok } وحده بحالة 200 كما كانت، ولا تُشغَّل له أي فحوص خارجية
 *  (ok هنا = المفتاحان مضبوطان على الخادم، بلا فحص صلاحيتهما). التفاصيل والفحوص (details) لمدير المنصة الموثّق وحده (isAdmin = healthAdmin).
 *  أي خطأ في التحقق ⇒ مخرج المجهول. */
export function mountHealthConfig(app, { rateLimit, isAdmin, configured, details }) {
  app.get('/api/health/config', rateLimit({ windowMs: 3600000, max: 20 }), async (req, res) => {
    let admin = false; try { admin = (await isAdmin(req)) === true; } catch { admin = false; }
    if (!admin) return res.json({ ok: !!configured() });
    try { res.json(await details(req, true)); } catch { res.status(500).json({ ok: false, error: 'تعذّر الفحص' }); }
  });
}
