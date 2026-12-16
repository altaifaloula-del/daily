/* v56.226 — أيقونات تطبيقات «مُتوازن» الملوّنة (قرار المالك 2026-12-13: «أيقونات وترتيب التطبيقات» على نمط شبكة تطبيقات ملوّنة).
   رسم أصلي لهذا المشروع: أشكال هندسية مسطحة بلوحة مُتوازن (كحلي، بترولي، تركواز، ذهبي) ودرجتين فاتحتين منها.
   لا نسخ لأيقونات أي منتج آخر. تُستعمل في واجهة v3 وحدها (html[data-ui="v3"]) — الواجهة السابقة تبقى بأيقوناتها الخطية.
   الشبكة 48×48، ألوان صريحة (لا currentColor) لأن المربع فاتح دائمًا. */
/* v56.229 (المالك: «امزج الألوان المناسبة»): أُلغي المرجاني — ألوان الهوية الخمسة مع درجتين فاتحتين منها (تركواز فاتح وذهبي فاتح) للعمق */
export const UI3_PAL = Object.freeze({ N: '#0B192C', P: '#166977', T: '#18A2B0', G: '#C69C4E', LT: '#BFE6EA', LG: '#F3DFB4', W: '#FFFFFF' });
const { N, P, T, G, LT, LG, W } = UI3_PAL;

export const UI3_ICONS = Object.freeze({
  // نقطة البيع: جهاز كاشير وإيصال
  pos: `<rect x="9" y="6" width="18" height="14" rx="2" fill="${LG}"/><path d="M13 11h10M13 15h7" stroke="${G}" stroke-width="2.4" stroke-linecap="round"/><rect x="5" y="20" width="38" height="20" rx="4" fill="${P}"/><rect x="10" y="25" width="5" height="4" rx="1" fill="${LT}"/><rect x="18" y="25" width="5" height="4" rx="1" fill="${LT}"/><rect x="26" y="25" width="5" height="4" rx="1" fill="${LT}"/><rect x="10" y="32" width="21" height="4" rx="1" fill="${LT}"/><rect x="34" y="25" width="5" height="11" rx="1.5" fill="${G}"/>`,
  // الإغلاق اليومي: لوح مشبك بعلامة صح
  closing: `<rect x="9" y="7" width="30" height="36" rx="4" fill="${P}"/><rect x="17" y="4" width="14" height="8" rx="2.5" fill="${G}"/><rect x="14" y="15" width="20" height="23" rx="2" fill="${W}"/><path d="M18.5 26.5l4 4 7.5-8" fill="none" stroke="${T}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  // الاعتماد: درع بعلامة صح
  approve: `<path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z" fill="${N}"/><path d="M24 9l11 4.2V22c0 7.4-4.6 13.4-11 16.4z" fill="${P}"/><path d="M17 23.5l5 5 9-10" fill="none" stroke="${G}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  // المبيعات: عملتان وسهم صاعد
  sales: `<ellipse cx="18" cy="35" rx="12" ry="5" fill="${G}"/><rect x="6" y="27" width="24" height="8" fill="${G}"/><ellipse cx="18" cy="27" rx="12" ry="5" fill="${LG}"/><ellipse cx="18" cy="25" rx="12" ry="5" fill="${G}"/><rect x="6" y="17" width="24" height="8" fill="${G}"/><ellipse cx="18" cy="17" rx="12" ry="5" fill="${LG}"/><path d="M30 19l6-7 6 6" fill="none" stroke="${T}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 12v24" stroke="${T}" stroke-width="4" stroke-linecap="round"/>`,
  // التحليل: دائرة مقسّمة
  analytics: `<circle cx="22" cy="26" r="16" fill="${P}"/><path d="M22 26h16a16 16 0 0 1-16 16z" fill="${T}"/><path d="M25 23V7a16 16 0 0 1 16 16z" fill="${G}"/><circle cx="22" cy="26" r="5.5" fill="${LT}"/>`,
  // لوحة البيانات (v56.312): شاشة بلوحات مؤشرات — بطاقة كبيرة بأعمدة ومؤشران صغيران
  datahub: `<rect x="4" y="6" width="40" height="36" rx="5" fill="${N}"/><rect x="8" y="10" width="20" height="28" rx="2.5" fill="${P}"/><rect x="11" y="27" width="4" height="8" rx="1" fill="${G}"/><rect x="16.5" y="20" width="4" height="15" rx="1" fill="${T}"/><rect x="22" y="15" width="4" height="20" rx="1" fill="${LT}"/><rect x="31" y="10" width="9" height="13" rx="2.5" fill="${G}"/><rect x="31" y="25" width="9" height="13" rx="2.5" fill="${T}"/><circle cx="35.5" cy="16.5" r="2.6" fill="${LG}"/><path d="M33.5 33l2-2.5 2 1.5" fill="none" stroke="${W}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  // التنبيهات: جرس
  alerts: `<path d="M12 33V22a12 12 0 0 1 24 0v11l4 4H8z" fill="${G}"/><path d="M12 33h24l4 4H8z" fill="${T}"/><circle cx="24" cy="41" r="4" fill="${N}"/><rect x="22" y="5" width="4" height="6" rx="2" fill="${N}"/>`,
  // مركز التقارير: ورقة بأعمدة
  reporting: `<path d="M10 6h20l9 9v27a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" fill="${N}"/><path d="M30 6l9 9h-7a2 2 0 0 1-2-2z" fill="${T}"/><rect x="14" y="29" width="5" height="9" rx="1.2" fill="${G}"/><rect x="21.5" y="22" width="5" height="16" rx="1.2" fill="${T}"/><rect x="29" y="26" width="5" height="12" rx="1.2" fill="${LT}"/>`,
  // المحاسبة: ميزان
  acct: `<rect x="22" y="9" width="4" height="30" rx="2" fill="${N}"/><rect x="14" y="38" width="20" height="5" rx="2.5" fill="${N}"/><rect x="7" y="11" width="34" height="4" rx="2" fill="${P}"/><path d="M5 27l7-12 7 12z" fill="${LT}"/><path d="M4 27h16a8 5 0 0 1-16 0z" fill="${T}"/><path d="M29 27l7-12 7 12z" fill="${LG}"/><path d="M28 27h16a8 5 0 0 1-16 0z" fill="${G}"/><circle cx="24" cy="8" r="3.5" fill="${G}"/>`,
  // الضريبة: إيصال بنسبة مئوية
  vat: `<path d="M10 5h28v38l-4.7-3-4.6 3-4.7-3-4.7 3-4.6-3-4.7 3z" fill="${P}"/><circle cx="18.5" cy="16.5" r="3.5" fill="${G}"/><circle cx="29.5" cy="28.5" r="3.5" fill="${G}"/><path d="M30 14L18 31" stroke="${W}" stroke-width="3.4" stroke-linecap="round"/>`,
  // المشتريات: شاحنة
  purchasing: `<rect x="3" y="12" width="26" height="20" rx="2.5" fill="${T}"/><path d="M29 18h8l7 8v6H29z" fill="${N}"/><path d="M32 21h4.5l4 4.5H32z" fill="${LT}"/><circle cx="12" cy="35" r="5" fill="${N}"/><circle cx="12" cy="35" r="2" fill="${LT}"/><circle cx="36" cy="35" r="5" fill="${N}"/><circle cx="36" cy="35" r="2" fill="${LT}"/><rect x="8" y="17" width="14" height="4" rx="2" fill="${LT}"/>`,
  // المخزون والمنتجات: صندوق مكعّب
  inv: `<path d="M24 4l18 9v22L24 44 6 35V13z" fill="${G}"/><path d="M24 24v20L6 35V13z" fill="${P}"/><path d="M24 24L6 13l18-9 18 9z" fill="${LG}"/><path d="M15 8.5l18 9v6" fill="none" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>`,
  // مستودع الفرع: مبنى مستودع
  whbranch: `<path d="M4 20L24 8l20 12v22H4z" fill="${P}"/><path d="M4 20L24 8l20 12-3 2-17-10L7 22z" fill="${N}"/><rect x="12" y="26" width="24" height="16" fill="${LT}"/><rect x="15" y="30" width="8" height="6" rx="1" fill="${G}"/><rect x="25" y="30" width="8" height="6" rx="1" fill="${G}"/><rect x="20" y="36" width="8" height="6" rx="1" fill="${T}"/>`,
  // الموارد البشرية: بطاقة موظف
  people: `<rect x="6" y="9" width="36" height="32" rx="5" fill="${N}"/><rect x="19" y="5" width="10" height="8" rx="2.5" fill="${G}"/><circle cx="18" cy="23" r="5.5" fill="${G}"/><path d="M9.5 36a8.5 7 0 0 1 17 0z" fill="${LG}"/><rect x="29" y="19" width="9" height="3.4" rx="1.7" fill="${T}"/><rect x="29" y="25.5" width="7" height="3.4" rx="1.7" fill="${LT}"/>`,
  // جهات الاتصال: شخصان
  partners: `<circle cx="31" cy="16" r="7" fill="${T}"/><path d="M19 40a12 11 0 0 1 24 0z" fill="${T}"/><circle cx="18" cy="18" r="8" fill="${G}"/><path d="M4 42a14 12 0 0 1 28 0z" fill="${P}"/>`,
  // المستندات: ورقتان متراكبتان
  docs: `<rect x="15" y="4" width="26" height="32" rx="3" fill="${LT}"/><path d="M8 11h19l7 7v24a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V13a2 2 0 0 1 2-2z" fill="${P}"/><path d="M27 11l7 7h-5a2 2 0 0 1-2-2z" fill="${G}"/><path d="M12 26h15M12 32h15M12 38h9" stroke="${W}" stroke-width="2.6" stroke-linecap="round"/>`,
  // الأرشيف: صندوق أرشفة
  archive: `<rect x="5" y="8" width="38" height="10" rx="2.5" fill="${N}"/><path d="M8 18h32v21a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="${G}"/><rect x="18" y="24" width="12" height="4.4" rx="2.2" fill="${N}"/>`,
  // الإعدادات والمستخدمون: ترس
  brmgmt: `<path d="M24 4l4 5 6-1.6 1.6 6L42 16l-2 6 2 6-6.4 2.6-1.6 6-6-1.6-4 5-4-5-6 1.6-1.6-6L6 28l2-6-2-6 6.4-2.6 1.6-6 6 1.6z" fill="${P}"/><circle cx="24" cy="22" r="9" fill="${LT}"/><circle cx="24" cy="22" r="4.5" fill="${G}"/>`,
  // الورديات: ساعة
  shifts: `<circle cx="24" cy="25" r="18" fill="${T}"/><circle cx="24" cy="25" r="13.5" fill="${W}"/><path d="M24 16v10l7 4" fill="none" stroke="${N}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="3" width="12" height="5" rx="2.5" fill="${G}"/>`,
  // سجل التدقيق: عدسة مكبرة على قائمة
  audit: `<rect x="5" y="6" width="26" height="34" rx="3" fill="${N}"/><path d="M10 14h16M10 20h16M10 26h10" stroke="${LT}" stroke-width="2.6" stroke-linecap="round"/><circle cx="31" cy="29" r="9" fill="${G}"/><circle cx="31" cy="29" r="5" fill="${LG}"/><path d="M37.5 35.5L44 42" stroke="${G}" stroke-width="5" stroke-linecap="round"/>`,
  // النسخ الاحتياطي: سحابة بسهم
  backup: `<path d="M13 36a9 9 0 0 1-1-18 12 12 0 0 1 23-2 8.5 8.5 0 0 1 1 20z" fill="${T}"/><path d="M24 19v14" stroke="${W}" stroke-width="3.6" stroke-linecap="round"/><path d="M18.5 28l5.5 5.5 5.5-5.5" fill="none" stroke="${W}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="12" y="39" width="24" height="5" rx="2.5" fill="${G}"/>`,
  // تقييم العملاء: رمز QR بنجمة
  qrfb: `<rect x="5" y="5" width="15" height="15" rx="3" fill="${N}"/><rect x="9.5" y="9.5" width="6" height="6" rx="1" fill="${LT}"/><rect x="28" y="5" width="15" height="15" rx="3" fill="${N}"/><rect x="32.5" y="9.5" width="6" height="6" rx="1" fill="${LT}"/><rect x="5" y="28" width="15" height="15" rx="3" fill="${N}"/><rect x="9.5" y="32.5" width="6" height="6" rx="1" fill="${LT}"/><path d="M35 25l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="${G}"/>`,
  // التسويق: مكبّر صوت
  mkt: `<path d="M8 19h8l18-10v30L16 29H8z" fill="${G}"/><rect x="5" y="18" width="11" height="12" rx="2.5" fill="${N}"/><path d="M15 30l3 10h6l-3-10z" fill="${N}"/><path d="M39 17a8 8 0 0 1 0 14" fill="none" stroke="${G}" stroke-width="3.4" stroke-linecap="round"/>`,
  // الخزينة: خزنة
  treasury: `<rect x="5" y="7" width="38" height="32" rx="4" fill="${N}"/><rect x="10" y="12" width="28" height="22" rx="2.5" fill="${P}"/><circle cx="24" cy="23" r="7" fill="${G}"/><circle cx="24" cy="23" r="2.6" fill="${N}"/><rect x="9" y="39" width="6" height="4" rx="1" fill="${N}"/><rect x="33" y="39" width="6" height="4" rx="1" fill="${N}"/>`,
  // المنشآت: مبنيان
  entities: `<rect x="5" y="14" width="18" height="29" rx="2" fill="${P}"/><rect x="25" y="5" width="18" height="38" rx="2" fill="${N}"/><path d="M9 20h4M15 20h4M9 26h4M15 26h4M9 32h4M15 32h4" stroke="${LT}" stroke-width="2.6"/><path d="M29 12h4M35 12h4M29 18h4M35 18h4M29 24h4M35 24h4M29 30h4M35 30h4" stroke="${G}" stroke-width="2.6"/><rect x="30" y="36" width="8" height="7" fill="${G}"/>`
});
// تطبيقات الموارد البشرية الثلاثة تظهر بطاقة واحدة في الرئيسية — أيقونة واحدة
export const ui3Icon = (id) => UI3_ICONS[id] || UI3_ICONS[{ hrops: 'people', hrperf: 'people' }[id]] || '';
/** الأيقونة عناصر [وسم، سمات] تُرسم بـ React.createElement — لا innerHTML (السمات بأسماء React: stroke-width ⇒ strokeWidth) */
const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
export function ui3Nodes(id) {
  const g = ui3Icon(id); if (!g) return null;
  return [...g.matchAll(/<(path|rect|circle|ellipse)\s([^>]*?)\/>/g)].map(m => { const a = Object.fromEntries([...m[2].matchAll(/([a-z-]+)="([^"]*)"/g)].map(x => [camel(x[1]), x[2]]));
    // v56.229 (المالك: «تحريك الأيقونات»): الخطوط المرسومة (صح، أسهم، عقارب) تُعاد كتابتها عند المرور — طول موحّد 1
    if (m[1] === 'path' && a.stroke && a.fill === 'none') a.pathLength = '1';
    return [m[1], a]; });
}
