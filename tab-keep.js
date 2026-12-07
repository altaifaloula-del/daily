/**
 * v56.122 — «البقاء في التطبيق نفسه بعد تحديث الصفحة» (طلب المالك 2026-12-07). مفتاح معطّل افتراضيًا: org.uiCfg.keepTab === true.
 * • يُحفظ آخر تطبيق مفتوح في sessionStorage (لكل تبويب متصفح ولكل مستخدم) — لا شيء في قاعدة البيانات.
 * • الاستعادة عند الإقلاع بجلسة موثّقة قائمة فقط (تحديث الصفحة). الدخول اليدوي والتبويب الجديد يبدآن من «الرئيسية».
 * • الصلاحيات: App.jsx يتحقق من التبويب المستعاد بقائمة allowedTabs نفسها (safeTab) فلا يُفتح تطبيق سُحبت صلاحيته.
 * • التطبيق نفسه فقط (التبويب الأعلى)؛ القسم الداخلي (مثل المحاسبة ← ميزان المراجعة) إصدار لاحق بقرار المالك.
 * دوال نقية بلا React: تُختبر في Node (tests/tab-keep-122.test.mjs). كل وصول لـstorage داخل try لأنه قد يرمي (وضع خاص/حظر).
 */
const PREFIX = 'mq:tab:';
const VALID = /^[A-Za-z][A-Za-z0-9:_-]{0,60}$/;

/** المفتاح: مطفأ افتراضيًا — لا يُفعَّل إلا بـ true صريحة */
export const keepTabOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.keepTab === true);

/** كتابة المفتاح في المنشأة (بلا مساس بباقي uiCfg) — تُعيد نسخة جديدة */
export const keepTabSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), keepTab: !!on } });

const key = (userId) => (userId == null || userId === '' ? '' : PREFIX + String(userId));

/** حفظ التبويب الحالي (لا يحفظ «الرئيسية» ولا قيمة غير صالحة). يعيد true إن حُفظ */
export function saveTab(storage, userId, tab) {
  const k = key(userId); if (!k || !storage || typeof tab !== 'string' || !VALID.test(tab)) return false;
  try { if (tab === 'home') { storage.removeItem(k); return true; } storage.setItem(k, tab); return true; } catch { return false; }
}
/** قراءة التبويب المحفوظ: '' إن لا شيء أو غير صالح أو تعذّر الوصول */
export function readTab(storage, userId) {
  const k = key(userId); if (!k || !storage) return '';
  try { const v = storage.getItem(k); return typeof v === 'string' && VALID.test(v) ? v : ''; } catch { return ''; }
}
export function clearTab(storage, userId) { const k = key(userId); if (!k || !storage) return false; try { storage.removeItem(k); return true; } catch { return false; } }

/** التبويب عند الإقلاع بجلسة قائمة: المحفوظ إن كان المفتاح مفعّلًا وكان ضمن المسموح، وإلا «home» */
export function bootTab({ org, storage, userId, allowed }) {
  if (!keepTabOn(org)) return 'home';
  const t = readTab(storage, userId);
  return t && Array.isArray(allowed) && allowed.includes(t) ? t : 'home';
}
