/* v56.70 — «إعدادات التطبيق»: سجلّ موحّد لإعدادات كل تطبيق (دوال نقية بلا React — تُختبر في tests/app-settings-70.test.mjs)
   • لا نقل بيانات: كل بند يقرأ ويكتب مفتاح المنشأة نفسه الذي تستعمله شاشته القائمة اليوم، والشاشات القائمة تبقى في مكانها.
   • معطّل افتراضيًا: الزر لا يظهر إلا بتفعيل org.appSettingsUi.on من «صيانة النظام».
   • التعديل لمسؤول النظام وحده (ROLES[role].admin)، والبقية يرون اللوحة للاطلاع فقط. */

/** التطبيقات المشمولة (الدفعة الأولى) — الاسم يطابق ما يظهر في رأس التطبيق */
export const APS_APPS = {
  pos: { ar: 'نقطة البيع', en: 'Point of Sale' },
  closing: { ar: 'الإغلاق اليومي', en: 'Daily Closing' },
  acct: { ar: 'المالية والمحاسبة', en: 'Finance & Accounting' },
};
/** المراكز التي تحمل الزر في رأسها ← التطبيق */
export const APS_HUB_APP = { closehub: 'closing', finhub: 'acct' };

/** ترتيب الأقسام الثابت (قرار مجلس التصميم) */
export const APS_SECTIONS = [
  { id: 'general', ar: 'عام', en: 'General' },
  { id: 'numbering', ar: 'الترقيم', en: 'Numbering' },
  { id: 'accounts', ar: 'الحسابات الافتراضية', en: 'Default accounts' },
  { id: 'approvals', ar: 'الاعتمادات', en: 'Approvals' },
  { id: 'print', ar: 'الطباعة', en: 'Printing' },
  { id: 'alerts', ar: 'التنبيهات', en: 'Alerts' },
  { id: 'advanced', ar: 'متقدم', en: 'Advanced' },
];
const SEC_IX = Object.fromEntries(APS_SECTIONS.map((s, i) => [s.id, i]));
export const APS_TYPES = ['toggle', 'card', 'link'];

/** مفتاح التفعيل — مطفأ افتراضيًا (غياب المفتاح = لا زر) */
export const apsOn = (org) => !!(org && org.appSettingsUi && org.appSettingsUi.on === true);

/** صلاحية التعديل: مسؤول النظام وحده (قرار المالك v56.70: الدور system_admin حرفيًا — لا «الإدارة العليا»؛ التفويض لاحقًا) */
export const apsCanEdit = (me, roles) => !!(me && roles && me.role === 'system_admin' && roles.system_admin);

const REG = {};
/** خطأ البند أو '' — مفتاح ونوع وقسم معروف ونص عربي وإنجليزي وجملة شرح، والتعديل لمسؤول النظام (editAdminOnly لا يُطفأ) */
export function apsItemErr(it) {
  if (!it || typeof it !== 'object') return 'بند غير صالح';
  if (!/^[A-Za-z][\w.:-]{0,60}$/.test(String(it.key || ''))) return 'مفتاح البند غير صالح';
  if (!APS_TYPES.includes(it.type)) return 'نوع البند غير معروف: ' + it.type;
  if (!(it.section in SEC_IX)) return 'قسم غير معروف: ' + it.section;
  if (!String(it.ar || '').trim() || !String(it.en || '').trim() || !String(it.help || '').trim()) return 'العنوان والشرح مطلوبان: ' + it.key;
  if (it.editAdminOnly === false) return 'التعديل لمسؤول النظام وحده: ' + it.key;
  if (it.type === 'toggle' && (typeof it.get !== 'function' || typeof it.flip !== 'function')) return 'المفتاح يحتاج قراءة وكتابة: ' + it.key;
  if (it.type === 'card' && typeof it.render !== 'function') return 'البطاقة تحتاج مكوّنًا قائمًا: ' + it.key;
  if (it.type === 'link' && typeof it.go !== 'function') return 'الرابط يحتاج وجهة: ' + it.key;
  return '';
}
/** تسجيل بنود تطبيق (يستبدل تسجيلًا سابقًا للتطبيق نفسه) — بند غير صالح يُرفض برمي خطأ واضح، والمفتاح المكرر كذلك */
export function registerAppSettings(appId, items) {
  if (!/^[a-z][a-z0-9_-]{0,30}$/.test(String(appId || ''))) throw new Error('معرّف تطبيق غير صالح');
  const L = (items || []).map(x => ({ editAdminOnly: true, ...x })); const seen = new Set();
  for (const it of L) { const e = apsItemErr(it); if (e) throw new Error(appId + ': ' + e); if (seen.has(it.key)) throw new Error(appId + ': مفتاح مكرر ' + it.key); seen.add(it.key); }
  REG[appId] = L; return L.length;
}
export const appSettingsOf = (appId) => REG[appId] || [];
export const apsClear = () => { Object.keys(REG).forEach(k => delete REG[k]); };

/** تجميع البنود بالأقسام بالترتيب الثابت — القسم بلا بنود لا يُعرض؛ ترتيب البنود داخل القسم كما سُجّلت */
export function apsGroup(items) {
  const by = {}; (items || []).forEach(it => { if (it && it.section in SEC_IX) (by[it.section] = by[it.section] || []).push(it); });
  return APS_SECTIONS.filter(s => (by[s.id] || []).length).map(s => ({ ...s, items: by[s.id] }));
}

/** نص الافتراضي للعرض: المفتاح «مُطفأ/مُفعّل»، وغيره نصه المسجّل */
export const apsDefaultAr = (it) => it && it.type === 'toggle' ? (it.def === true ? 'مُفعّل' : 'مُطفأ') : String((it && it.defAr) || '');

/** وسم التدقيق: كل حفظ من اللوحة يمر بـ commitOrg نفسه ويُوسم بـ app_settings:<التطبيق>، والمعرّف = المفتاح (يبقى معرّف الشاشة الأصلية إن وُجد) */
export function apsAudit(appId, key, log) {
  if (!log) return log;
  const det = String(log.details || '');
  return { ...log, actionType: log.actionType || 'settings', targetType: 'app_settings:' + appId, targetId: log.targetId || key,
    details: (det ? det + ' · ' : '') + 'من إعدادات التطبيق' };
}

/** عنوان التدقيق لمفتاح: «البند: قبل ← بعد» */
export const apsToggleTitle = (ar, wasOn) => ar + ': ' + (wasOn ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل');
