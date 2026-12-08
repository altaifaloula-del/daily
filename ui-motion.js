/**
 * v56.125 — «حركات الواجهة» (طلب المالك 2026-12-08). مفتاح واحد للمنشأة: org.uiCfg.motion === true، معطّل افتراضيًا.
 * • المفتاح مطفأ ⇒ لا صنف `mz-motion` على الجذر ⇒ كل أنماط الحركة (مقيّدة بـ .mz-motion في styles.js) لا تعمل، والمنصة كما كانت حرفيًا.
 * • لا مساس بالمنطق المحاسبي أو الضريبي أو الصلاحيات أو القواعد أو مفاتيح rms8:* — المفتاح حقل داخل uiCfg القائم.
 * • الفكرة مستلهمة من معرض UI Moments (guanmo-ai/ui-moments، MIT) — لا كود منقول؛ كل ما هنا مكتوب للمشروع.
 * دوال نقية بلا React: تُختبر في Node (tests/ui-motion-125.test.mjs).
 */

/** المفتاح: مطفأ افتراضيًا — لا يُفعَّل إلا بـ true صريحة */
export const motionOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.motion === true);

/** كتابة المفتاح في المنشأة (بلا مساس بباقي uiCfg) — تُعيد نسخة جديدة */
export const motionSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), motion: !!on } });

export const MOTION_AR = 'حركات الواجهة';
export const MOTION_HELP = 'حركات هادئة توضّح الحالة فقط: هيكل بشكل الجدول أثناء تحميل الدفتر المخزّن، ورسالة حفظ بحالاتها (جارٍ الحفظ، مسودة، رُحِّل، فشل) تميّز الحفظ السحابي عن المحلي، والخطوة الحالية في الإغلاق اليومي. لا تظهر في الطباعة، وتتوقف عند تفعيل «تقليل الحركة» في الجهاز.';

/** أين حُفظ فعلًا: «سحابي» بعد تأكيد Firestore، أو «على هذا الجهاز فقط» (وضع محلي بلا سحابة). mode من cloud.mode */
export const saveWhere = (mode) => (mode === 'firestore' || mode === 'server' ? 'cloud' : 'local');
export const SAVE_WHERE_AR = { cloud: 'محفوظ في السحابة', local: 'محفوظ على هذا الجهاز فقط — لا سحابة' };

/** حالات رسالة الحفظ. «pending» للقيد الذي يحتاج اعتمادًا (ليس مسودة) — تُعرض كما هي لا تُدمج مع المسودة */
export const SAVE_STATES = ['busy', 'draft', 'pending', 'posted', 'saved', 'fail'];
export const SAVE_STATE_AR = { busy: 'جارٍ الحفظ…', draft: 'حُفظ كمسودة', pending: 'حُفظ — بانتظار الاعتماد', posted: 'رُحِّل', saved: 'حُفظ', fail: 'فشل الحفظ' };

/** الحالة بعد الحفظ: لا نجاح قبل تأكيد الحفظ (ok === true)؛ ms من موضع الحفظ نفسه (draft|pending|posted|saved) */
export function saveToastState({ ok, ms }) {
  if (ok !== true) return 'fail';
  return ['draft', 'pending', 'posted', 'saved'].includes(ms) ? ms : 'saved';
}

/** يُنزع حقل ms من سجل التدقيق — لا يُكتب في audit_log (إشارة عرض فقط) */
export function stripMs(log) {
  if (!log || typeof log !== 'object' || !('ms' in log)) return log;
  const o = { ...log }; delete o.ms; return o;
}

/** نافذة ربط رسالة الشاشة بنتيجة الحفظ (مللي ثانية): رسالة الشاشة بعد الحفظ مباشرةً تحمل حالته ومكانه */
export const SAVE_CTX_MS = 4000;

/** قرار عرض رسالة الشاشة وهي مفعّلة: ctx = نتيجة آخر حفظ موسوم ({fail, state, where, at}) */
export function motionSayPlan(ctx, kind, now) {
  const live = !!(ctx && typeof ctx.at === 'number' && now - ctx.at >= 0 && now - ctx.at < SAVE_CTX_MS);
  if (live && ctx.fail && kind !== 'no') return { show: false };   // لا رسالة نجاح بعد حفظ فشل
  // «فشل الحفظ» لا يُكتب إلا بعد حفظ فشل فعلًا؛ تحذير بلا محاولة حفظ (تحقق إدخال، صلاحية) يبقى بنصه وحده — ويبقى حتى الإغلاق
  const state = live ? (ctx.fail ? 'fail' : ctx.state) : null;
  return { show: true, state, where: live && !ctx.fail ? ctx.where : null, sticky: kind === 'no' };
}
