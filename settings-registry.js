/* v56.70 — «إعدادات التطبيق»: سجلّ موحّد لإعدادات كل تطبيق (دوال نقية بلا React — تُختبر في tests/app-settings-70.test.mjs)
   • لا نقل بيانات: كل بند يقرأ ويكتب مفتاح المنشأة نفسه الذي تستعمله شاشته القائمة اليوم، والشاشات القائمة تبقى في مكانها.
   • معطّل افتراضيًا: الزر لا يظهر إلا بتفعيل org.appSettingsUi.on من «صيانة النظام».
   • التعديل لمسؤول النظام وحده (ROLES[role].admin)، والبقية يرون اللوحة للاطلاع فقط.
   • v56.72: ومن يفوّضه مسؤول النظام لتطبيق بعينه يعدّل مفاتيح التشغيل المسموحة عبر الخادم (انظر آخر الملف). */

/** التطبيقات المشمولة (الدفعة الأولى v56.70 والثانية v56.74) — الاسم يطابق ما يظهر في رأس التطبيق */
export const APS_APPS = {
  pos: { ar: 'نقطة البيع', en: 'Point of Sale' },
  closing: { ar: 'الإغلاق اليومي', en: 'Daily Closing' },
  acct: { ar: 'المالية والمحاسبة', en: 'Finance & Accounting' },
  // v56.74 — الدفعة الثانية (المفاتيح نفسها والمكوّنات القائمة نفسها — لا نقل بيانات ولا قاعدة جديدة)
  purchases: { ar: 'المشتريات', en: 'Purchasing' },
  inventory: { ar: 'المخزون والمنتجات', en: 'Inventory & Products' },
  treasury: { ar: 'الخزينة والترحيل', en: 'Treasury' },
  hr: { ar: 'الموارد البشرية', en: 'Human Resources' },
  mkt: { ar: 'التسويق والنمو الذكي', en: 'Smart Marketing & Growth' },
};
/** المراكز التي تحمل الزر في رأسها ← التطبيق */
export const APS_HUB_APP = { closehub: 'closing', finhub: 'acct', purchasing: 'purchases', hr: 'hr' };
/** v56.74 — قسم داخل مركز له تطبيق إعدادات خاص (الخزينة داخل «المالية والمحاسبة»): الزر في رأس المركز يتبع القسم المفتوح */
export const APS_VIEW_APP = { finhub: { treasury: 'treasury' } };
/** تطبيق الإعدادات لرأس المركز: القسم المفتوح أولًا ثم المركز، أو '' (فحص بخصائص الكائن نفسه) */
export const apsHubApp = (hubId, view) => {
  const own0 = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  if (own0(APS_VIEW_APP, hubId) && own0(APS_VIEW_APP[hubId], view)) return APS_VIEW_APP[hubId][view];
  return own0(APS_HUB_APP, hubId) ? APS_HUB_APP[hubId] : '';
};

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

/* ===== v56.72 — تفويض تعديل إعدادات التطبيق (قرار المالك: «مسؤول النظام مع إمكانية أن يضع مسؤول النظام صلاحية لمن أراد») =====
   • مسؤول النظام يختار لكل تطبيق من يعدّل إعداداته: org.appSettingsUi.editors = { <التطبيق>: ['<بريد بأحرف صغيرة>', …] }.
   • مستند المنشأة لا يكتبه إلا المدير في القواعد (وفيه الأدوار والمستخدمون) — فحفظ المفوَّض يمر بالخادم وحده (server-appsettings.js)
     ولمفاتيح بعينها فقط (APS_SERVER_KEYS أدناه — القائمة نفسها في الواجهة والخادم).
   • معطّل افتراضيًا: بلا appSettingsUi.on === true أو بلا مفوَّضين لا يتغير شيء عن v56.70. */

const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
/** المفاتيح التي يعدّلها المفوَّض عبر الخادم: مفاتيح تشغيل/إيقاف بسيطة من نوع toggle فقط ← عنوانها العربي (للتدقيق).
 *  الشكل الناتج مطابق لـ batch6Flip في صيانة النظام: org[key] = { ...القديم, on, at }. البطاقات والروابط لمسؤول النظام وحده. */
export const APS_SERVER_KEYS = Object.freeze({
  acct: Object.freeze({ budgetV: 'الموازنات بالإصدارات', prepaid: 'المصروفات المدفوعة مقدمًا' }),
});
/** العنوان العربي لمفتاح مسموح للمفوَّض، أو '' (فحص بخصائص الكائن نفسه — لا constructor ولا __proto__) */
export const apsServerKey = (appId, key) => (own(APS_APPS, appId) && own(APS_SERVER_KEYS, appId) && own(APS_SERVER_KEYS[appId], key)) ? APS_SERVER_KEYS[appId][key] : '';

export const APS_MAX_EDITORS = 50;
const EMAIL_RX = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,120}$/;
/** تطبيع بريد: أحرف صغيرة بلا فراغات، و'' إن لم يكن بريدًا صالحًا */
export const apsEmail = (e) => { const s = String(e == null ? '' : e).trim().toLowerCase(); return s.length <= 160 && EMAIL_RX.test(s) ? s : ''; };
/** مفوَّضو تطبيق (بريد بأحرف صغيرة، بلا تكرار، بحد أعلى) — تطبيق غير معروف أو قيمة غير قائمة ⇒ [] */
export function apsEditorsOf(org, appId) {
  if (!own(APS_APPS, appId)) return [];
  const ed = org && org.appSettingsUi && org.appSettingsUi.editors;
  const L = own(ed, appId) && Array.isArray(ed[appId]) ? ed[appId] : [];
  return [...new Set(L.map(apsEmail).filter(Boolean))].slice(0, APS_MAX_EDITORS);
}
/** الأدوار التي يجوز تفويضها (المراجعة الأمنية v56.72 — أكّده المالك 2026-11-29): الأدوار المركزية (scope 'all' في ROLES)
 *  عدا العرض فقط (readOnly) وعدا مسؤول النظام (يعدّل كل شيء أصلًا). أدوار الفروع لا تقرأ مستند المنشأة في القواعد أصلًا.
 *  قائمة ثابتة لأن الخادم لا يستورد App.jsx — واختبار انجراف يطابقها مع ROLES (tests/aps-delegate-72.test.mjs). */
export const APS_DELEGATE_ROLES = Object.freeze(['head_office', 'cost_controller', 'general_management', 'finance_department', 'accountant']);
/** مستخدم المنشأة بالبريد (org.users) أو null */
export const apsUserOf = (org, email) => { const e = apsEmail(email); if (!e) return null; const L = Array.isArray(org && org.users) ? org.users : [];
  return L.find(u => u && typeof u === 'object' && apsEmail(u.email) === e) || null; };
/** شرط التفويض كاملًا (الواجهة والخادم): الزر مفعّل، والبريد ضمن مفوَّضي التطبيق، والمستخدم موجود ونشط في org.users، ودوره مركزي غير «عرض فقط» */
export function apsDelegateOk(org, appId, email, role) {
  if (!apsOn(org)) return false;
  const e = apsEmail(email); if (!e || !apsEditorsOf(org, appId).includes(e)) return false;
  if (!APS_DELEGATE_ROLES.includes(String(role || ''))) return false;
  const u = apsUserOf(org, e); return !!u && u.isActive !== false;
}
/** هل المستخدم مفوَّض لهذا التطبيق؟ (مطابقة البريد بلا اعتبار لحالة الأحرف — انظر apsDelegateOk) */
export function apsIsDelegate(me, org, appId) {
  return apsDelegateOk(org, appId, me && me.email, me && me.role);
}
/** مرشحو التفويض في الواجهة: مستخدمون نشطون ببريد صالح وبدور يجوز تفويضه */
export const apsCandidates = (org) => (Array.isArray(org && org.users) ? org.users : []).filter(u => u && typeof u === 'object' && u.isActive !== false && apsEmail(u.email) && APS_DELEGATE_ROLES.includes(u.role));
/** تعديل بند بعينه: مسؤول النظام ⇒ كل البنود (كما في v56.70)؛ المفوَّض ⇒ مفتاح toggle مسموح على الخادم فقط؛ غيرهما ⇒ لا */
export function apsCanEditItem(me, roles, org, appId, item) {
  if (apsCanEdit(me, roles)) return true;
  if (!item || item.type !== 'toggle' || !apsServerKey(appId, item.key)) return false;
  return apsIsDelegate(me, org, appId);
}
/** المنشأة بعد تعيين مفوَّضي تطبيق (لمسؤول النظام عبر commitOrg) — القائمة الفارغة تحذف مفتاح التطبيق؛ بقية appSettingsUi كما هي */
export function apsSetEditors(org, appId, emails) {
  if (!own(APS_APPS, appId)) throw new Error('تطبيق غير معروف');
  const L = [...new Set((emails || []).map(apsEmail).filter(Boolean))];
  if (L.length > APS_MAX_EDITORS) throw new Error('الحد الأعلى ' + APS_MAX_EDITORS + ' مفوَّضًا لكل تطبيق');
  const ui = { ...((org && org.appSettingsUi) || {}) };
  const ed = { ...(ui.editors && typeof ui.editors === 'object' && !Array.isArray(ui.editors) ? ui.editors : {}) };
  if (L.length) ed[appId] = L; else delete ed[appId];
  ui.editors = ed;
  return { ...(org || {}), appSettingsUi: ui };
}
/** سجل تدقيق تعيين المفوَّضين: العنوان بالأعداد فقط (قبل ← بعد)، والتفاصيل بأسماء العرض من org.users (لا بريد خام إطلاقًا) بحد القواعد 1000 حرف */
export function apsEditorsAudit(appId, before, after, org) {
  const b = [...new Set((before || []).map(apsEmail).filter(Boolean))], a = [...new Set((after || []).map(apsEmail).filter(Boolean))];
  const add = a.filter(x => !b.includes(x)), rem = b.filter(x => !a.includes(x));
  const nm = (APS_APPS[appId] || {}).ar || appId;
  const names = (L) => { const ns = L.map(e => { const u = apsUserOf(org, e); return String((u && u.name) || '').replace(/@/g, '').trim(); }); const known = ns.filter(Boolean);
    const unk = ns.length - known.length; return [...known, ...(unk ? [unk + ' بلا اسم'] : [])].join('، '); };
  const det = [add.length ? 'أُضيف: ' + names(add) : '', rem.length ? 'أُزيل: ' + names(rem) : ''].filter(Boolean).join(' · ');
  return { actionType: 'settings', targetType: 'app_settings:' + appId, targetId: 'editors',
    title: ('مفوَّضو تعديل إعدادات «' + nm + '»: ' + b.length + ' ← ' + a.length).slice(0, 200),
    details: ((det ? det + ' · ' : '') + 'من إعدادات التطبيق').slice(0, 1000) };
}
/** القيمة السابقة للمفتاح إن كانت كائنًا عاديًا، وإلا {} (نص أو مصفوفة أو رقم لا يُنشر في المفتاح) — تستعملها batch6Flip أيضًا */
export const apsPlain = (x) => (x && typeof x === 'object' && !Array.isArray(x)) ? x : {};
/** الكتابة على الخادم (نقية — تُختبر مقابل batch6Flip): on = الحالة المطلوبة. يعيد { org, was, changed } أو { err }.
 *  الشكل مطابق لما تكتبه الواجهة: org[key] = { ...(org[key] || {}), on, at } وبقية المنشأة كما هي حرفًا. */
export function apsServerFlip(org, appId, key, on, at) {
  if (!apsServerKey(appId, key)) return { err: 'هذا البند لا يُعدَّل بالتفويض' };
  if (typeof on !== 'boolean') return { err: 'قيمة غير صالحة' };
  const o = org && typeof org === 'object' && !Array.isArray(org) ? org : {};
  const was = !!(o[key] && o[key].on);
  if (was === on) return { org: o, was, changed: false };
  return { org: { ...o, [key]: { ...apsPlain(o[key]), on, at: String(at) } }, was, changed: true };
}
