/**
 * v56.364 — مجموعة المنشآت (طلب المالك 2026-12-18: «كيانات مستقلة لها تطبيقات ورواتب وأجور مستقلة»،
 * واختياره «نسخة مستقلة لكل منشأة»).
 * كل منشأة نسخة مستقلة (مشروع Firebase خاص بها، tenant.js / tenant-boot.js منذ v51). هذا الملف يضيف أمرين فقط،
 * وكلاهما مطفأ افتراضيًا ولا يغيّر أي رقم أو قيد أو صلاحية خادم:
 *   1) org.grpCfg = { on, list:[{id,name}] } — «منشآت المجموعة»: المنشآت الشقيقة تظهر في محدد المنشأة أعلى الشاشة
 *      على أي جهاز (اليوم لا يظهر إلا ما فُتح سابقًا على الجهاز نفسه). الانتقال كما هو: ?t=<id> ويتحقق منه السجل.
 *      المعرّف فقط يُحفظ هنا؛ إعداد Firebase لا يُقبل إلا من سجل المنشآت المنشور (public/tenants/<id>.json).
 *   2) org.appsOff = [appId] — «تطبيقات هذه المنشأة»: تطبيق مُطفأ يختفي من الرئيسية ومركز التطبيقات لكل المستخدمين
 *      في هذه النسخة فقط. فارغ = لا تغيير. «الإعدادات والمستخدمون» لا يُطفأ أبدًا حتى لا يُقفل المدير خارج المنصة.
 *      إخفاء عرض وليس حدًّا أمنيًا (العزل الحقيقي بين المنشآت هو انفصال المشاريع نفسه).
 */
export const GRP_TITLE = 'منشآت المجموعة';
export const APPS_TITLE = 'تطبيقات هذه المنشأة';
export const GRP_MAX = 20;
export const APPS_LOCKED = Object.freeze(['brmgmt']);   // الإعدادات والمستخدمون
const okId = (v) => typeof v === 'string' && /^[a-z0-9][a-z0-9-]{1,39}$/.test(v);
const cleanName = (v) => String(v == null ? '' : v).replace(/[<>]/g, '').trim().slice(0, 80);

/** إعداد المجموعة بعد التنظيف: معرّفات صالحة فقط، بلا تكرار، بحد أقصى */
export function grpOf(org) {
  const c = (org && org.grpCfg) || {}; const seen = new Set(); const list = [];
  (Array.isArray(c.list) ? c.list : []).forEach(x => { const id = String((x && x.id) || '').trim().toLowerCase();
    if (!okId(id) || seen.has(id) || list.length >= GRP_MAX) return; seen.add(id); list.push({ id, name: cleanName(x.name) }); });
  return { on: c.on === true, list };
}
export const grpOn = (org) => grpOf(org).on;

/** يقرأ نص الإدخال (سطر لكل منشأة: «المعرّف اسم المنشأة») ويعيد { list, errors } — دالة نقية */
export function grpParse(text, selfId) {
  const list = [], errors = [], seen = new Set(); const self = String(selfId || '').toLowerCase();
  String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach((ln, i) => {
    const m = /^(\S+)\s*(.*)$/.exec(ln); const id = (m ? m[1] : '').toLowerCase(); const name = cleanName(m ? m[2] : '');
    if (!okId(id)) { errors.push('السطر ' + (i + 1) + ': المعرّف «' + cleanName(id).slice(0, 40) + '» غير صالح (حروف إنجليزية صغيرة وأرقام وشرطة)'); return; }
    if (id === self) { errors.push('السطر ' + (i + 1) + ': هذه المنشأة نفسها'); return; }
    if (seen.has(id)) { errors.push('السطر ' + (i + 1) + ': المعرّف مكرر'); return; }
    if (list.length >= GRP_MAX) { errors.push('الحد الأقصى ' + GRP_MAX + ' منشأة'); return; }
    seen.add(id); list.push({ id, name });
  });
  return { list, errors };
}
export const grpText = (list) => (list || []).map(x => x.id + (x.name ? ' ' + x.name : '')).join('\n');

/** قائمة المحدد: منشآت المجموعة (إن كانت مفعّلة) ثم منشآت الجهاز غير المكررة — دالة نقية */
export function grpMenu(org, deviceList, curId) {
  const g = grpOf(org); const cur = String(curId || '');
  const group = g.on ? g.list.filter(x => x.id !== cur) : [];
  const ids = new Set(group.map(x => x.id));
  const device = (Array.isArray(deviceList) ? deviceList : []).filter(x => x && okId(x.id) && x.id !== cur && !ids.has(x.id));
  return { group, device };
}

/** التطبيقات المطفأة في هذه المنشأة (بلا المقفلة) */
export function appsOffOf(org) {
  const a = org && Array.isArray(org.appsOff) ? org.appsOff : [];
  return [...new Set(a.filter(x => typeof x === 'string' && /^[a-z][a-z0-9_]{1,30}$/.test(x) && !APPS_LOCKED.includes(x)))];
}
/** هل التطبيق مسموح في هذه المنشأة؟ التطبيق الفرعي (hideOnHome) يتبع سلسلة آبائه (ix: معرّف ⇐ تطبيق) */
export function appEntOk(off, a, ix) {
  if (!a || !off || !off.length) return true;
  let x = a;
  for (let i = 0; x && i < 5; i++) {
    if (APPS_LOCKED.includes(x.id)) return true;
    if (off.includes(x.id)) return false;
    x = x.hideOnHome ? (ix && ix[x.hideOnHome]) || { id: x.hideOnHome } : null;
  }
  return true;
}
