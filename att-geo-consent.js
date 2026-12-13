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
