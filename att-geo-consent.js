/**
 * v56.230 — إشعار وموافقة الموظف على تسجيل موقعه في الحضور (قرار المالك 2026-12-13، من جرد البيانات الشخصية).
 * مفتاح للمنشأة org.uiCfg.attGeo === true، مطفأ افتراضيًا ⇒ الحضور كما كان حرفيًا (يُلتقط الموقع بلا سؤال).
 * مفعّل: قبل أول التقاط لموقع موظف يُعرض عليه الإشعار؛ اختياره يُحفظ على سجل الحضور نفسه (geoConsent: true|false) ويُقرأ من آخر سجل له.
 * الرفض ⇒ يُسجَّل الحضور بلا موقع. دوال نقية بلا React (tests/att-geo-230.test.mjs).
 */
export const attGeoOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.attGeo === true);
export const attGeoSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), attGeo: !!on } });
/** آخر اختيار مسجّل للموظف: true موافق، false رافض، undefined لم يُسأل بعد */
export function attGeoConsentOf(events, empId) {
  let best; (events || []).forEach(e => { if (!e || e.employeeId !== empId || typeof e.geoConsent !== 'boolean') return; if (!best || String(e.at || '') > String(best.at || '')) best = e; });
  return best ? best.geoConsent : undefined;
}
export const ATT_GEO_AR = 'إشعار وموافقة الموظف على تسجيل موقعه في الحضور';
export const ATT_GEO_HELP = 'قبل أول تسجيل حضور بالموقع يظهر للموظف إشعار يوضح الغرض ومن يطّلع، ويختار الموافقة أو التسجيل بلا موقع. يُحفظ اختياره مع سجل الحضور.';
export const ATT_GEO_NOTICE = 'يسجّل النظام موقع الجهاز لحظة الحضور والانصراف للتحقق من وجودك في الفرع. يطّلع عليه مدير الفرع والإدارة والموارد البشرية، ويُحفظ مع سجل الحضور. لك أن ترفض، فيُسجَّل حضورك بلا موقع ويظهر ذلك للمدير.';

/* v56.230 — تاريخ ميلاد عميل الولاء بموافقته (قرار المالك 2026-12-13). مفتاح org.uiCfg.bdayConsent === true، مطفأ افتراضيًا.
   مفعّل: لا يُحفظ تاريخ ميلاد بلا تأشير «العميل وافق»، ولا يُستعمل تاريخ ميلاد بلا موافقة في نقاط الميلاد ولا في جمهور رسائل «ميلاد اليوم». */
export const bdayConsentOn = (org) => !!(org && typeof org === 'object' && org.uiCfg && typeof org.uiCfg === 'object' && org.uiCfg.bdayConsent === true);
export const bdayConsentSet = (org, on) => ({ ...(org || {}), uiCfg: { ...((org && org.uiCfg && typeof org.uiCfg === 'object' && !Array.isArray(org.uiCfg)) ? org.uiCfg : {}), bdayConsent: !!on } });
/** هل يُستعمل تاريخ ميلاد هذا الملف؟ مطفأ ⇒ كما كان (أي تاريخ مسجّل)، مفعّل ⇒ بموافقة صريحة فقط */
export const bdayUsable = (org, prof) => !!(prof && prof.bday) && (!bdayConsentOn(org) || prof.bdayConsent === true);
export const BDAY_AR = 'تاريخ ميلاد عميل الولاء بموافقته';
export const BDAY_HELP = 'لا يُحفظ تاريخ ميلاد العميل إلا مع تأشير «العميل وافق على حفظه لهدية عيد الميلاد»، ولا تُمنح نقاط الميلاد ولا تُرسل رسائل «ميلاد اليوم» إلا لمن وافق.';
export const BDAY_CONSENT_LBL = 'العميل وافق على حفظ تاريخ ميلاده لهدية عيد الميلاد';
