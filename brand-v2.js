/**
 * v56.203 — هوية «مُتوازن MUTAWAZIN» (المرحلة الأولى: المظهر فقط، النموذج 06) — معطّلة افتراضيًا.
 * قرار المالك 2026-12-12: تغيير اسم المنصة وشعارها بسبب تكرار الاسم السابق «مُكتسَب»؛ النطاق: المظهر فقط (لا مساس بالمفاتيح التقنية
 * ولا الدومينات ولا Firebase)، والنموذج 06 (الابتكار الحر). الدليل: «دليل الهوية البصرية الشامل — مُتوازن MUTAWAZIN».
 * التشغيل للمعاينة: افتح الرابط بـ ?brand=v2 (يُحفظ على الجهاز)، وللإيقاف ?brand=v1. الافتراضي = الهوية الحالية بلا أي أثر.
 * الأصول الجديدة في public/brand-v2/ — ولا يُعدَّل brand/ ولا public/brand/ في هذه المرحلة؛ التبديل النهائي قرار مستقل للمالك.
 * الكلمة العربية نص حيّ بخط IBM Plex Sans Arabic (أقرب بديل معتمد في الدليل) مؤقتًا حتى يصل الشعار المفرّغ بالمسارات.
 */
export const BRAND2 = Object.freeze({
  nameAr: 'مُتوازن', nameEn: 'MUTAWAZIN', full: 'مُتوازن — MUTAWAZIN',
  tagAr: 'توازن المال. قوة الأعمال.', tagEn: 'Financial Balance. Business Strength.',
  // الألوان المعتمدة (الدليل: النظام اللوني) — كحلي عميق، بترولي مؤسسي، تركواز تقني، ذهبي شامباني، أبيض ثلجي
  color: Object.freeze({ navy: '#0B192C', petrol: '#166977', teal: '#18A2B0', gold: '#C69C4E', paper: '#F4F6F8' }),
  // هندسة الرمز (من SVG الدليل، شبكة 200×200؛ الحدود x 38..162 و y 34..162)
  viewBox: '36 32 128 132',
  shapes: Object.freeze({
    petrol: ['38,162 58,42 98,82 84,96 58,70 58,162'],
    tealPaths: ['M70 132 L140 62 V102 L162 124 V42 H140 L56 126 V132 H70 Z', 'M124 96 L158 130 V162 H60 V142 H104 V116 L124 96 Z M122 122 V142 H138 V136 L124 122 H122 Z'],
    gold: ['88,34 99,45 88,56 77,45', '114,34 125,45 114,56 103,45'],
  }),
});
const KEY = 'mq:brand';
/** هل الهوية الجديدة مفعّلة على هذا الجهاز؟ (?brand=v2 يفعّلها ويحفظها، ?brand=v1 يوقفها). آمن عند غياب التخزين. */
export function brandV2On(win) {
  const w = win || (typeof window !== 'undefined' ? window : null);
  if (!w) return false;
  try {
    const q = new URLSearchParams((w.location && w.location.search) || '').get('brand');
    if (q === 'v2' || q === 'v1') { try { q === 'v2' ? w.localStorage.setItem(KEY, 'v2') : w.localStorage.removeItem(KEY); } catch { /* التخزين غير متاح */ } return q === 'v2'; }
    return w.localStorage.getItem(KEY) === 'v2';
  } catch { return false; }
}
/** عند التفعيل: عنوان التبويب والأيقونات ولون الثيم وmanifest الجديد (وإلا لا يفعل شيئًا). */
export function applyBrandV2Head(doc, on) {
  if (!on || !doc || !doc.head) return false;
  try {
    doc.title = BRAND2.nameAr + ' — ' + BRAND2.nameEn + ' | ' + BRAND2.tagAr;
    const set = (sel, make, attrs) => { let el = doc.head.querySelector(sel); if (!el) { el = doc.createElement(make); doc.head.appendChild(el); } Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); };
    set('meta[name="theme-color"]', 'meta', { name: 'theme-color', content: BRAND2.color.navy });
    doc.head.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"],link[rel="manifest"]').forEach(n => n.remove());
    set('link[data-brand2="icon-svg"]', 'link', { rel: 'icon', type: 'image/svg+xml', href: 'brand-v2/mutawazin-app-icon.svg', 'data-brand2': 'icon-svg' });
    set('link[data-brand2="icon-192"]', 'link', { rel: 'icon', type: 'image/png', sizes: '192x192', href: 'brand-v2/mutawazin-192.png', 'data-brand2': 'icon-192' });
    set('link[data-brand2="apple"]', 'link', { rel: 'apple-touch-icon', sizes: '180x180', href: 'brand-v2/mutawazin-apple-180.png', 'data-brand2': 'apple' });
    set('link[data-brand2="manifest"]', 'link', { rel: 'manifest', href: 'brand-v2/manifest.webmanifest', 'data-brand2': 'manifest' });
    return true;
  } catch { return false; }
}
