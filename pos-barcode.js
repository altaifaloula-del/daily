/* v56.270 — نقطة البيع للمعارض، المرحلة 1: قراءة الباركود في شاشة البيع (قرار المالك 2026-12-15: بناء نقطة بيع مُكتسَب الخاصة).
   منطق نقي بلا React ولا تخزين. معطّل افتراضيًا: org.posCfg.barcode
   • باركود المنتج يُقرأ من حقل المنتج نفسه (product.barcode) إن وُجد،
     وإلا من صنف المخزون إن كان المنتج مكوّنًا من صنف واحد فقط (منتج التجزئة = قطعة واحدة من صنف المخزون).
   • لا قيود ولا تغيير في التسعير أو المخزون: المطابقة تُضيف المنتج للسلة كما يضيفه الضغط على زره تمامًا.
   • تطابق أكثر من منتج ⇒ لا إضافة تلقائية (يختار الكاشير)، ولا تطابق ⇒ رسالة فقط. */

export const posBarcodeOn = (org) => !!(org && org.posCfg && org.posCfg.barcode);

/** توحيد الرمز: الأرقام العربية والفارسية ⇒ الإنجليزية، بلا مسافات، أحرف كبيرة. (الشاشة تمرّر normScan للوحة المفاتيح العربية) */
export const posBcNorm = (v) => String(v == null ? '' : v)
  .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0))
  .replace(/\s+/g, '').toUpperCase();

/** باركودات المنتج: حقله الخاص، أو باركود صنفه الوحيد بكمية 1 */
export function posBarcodesOf(p, itemsById, norm = posBcNorm) {
  const out = [];
  const own = norm(p && p.barcode); if (own) out.push(own);
  ((p && p.bcs) || []).forEach(b => { const n = norm(b); if (n && !out.includes(n)) out.push(n); });   // نسخة أجهزة الفروع (dirOf) بلا وصفات
  const parts = ((p && p.parts) || []).filter(pt => pt && (pt.itemId || pt.prepId));
  if (parts.length === 1 && parts[0].itemId && Number(parts[0].qty) === 1) {
    const it = itemsById[parts[0].itemId]; const b = it && it.isActive !== false ? norm(it.barcode) : '';
    if (b && !out.includes(b)) out.push(b);
  }
  return out;
}

/** نسخة أجهزة الفروع (dirOf، بلا وصفات): { bcs } للمنتج مع التفعيل فقط، وإلا {} فتبقى النسخة كما كانت حرفيًا */
const _byIdCache = new WeakMap();
export function posDirBcs(org, p) {
  if (!posBarcodeOn(org)) return {};
  const its = org.items || []; let byId = _byIdCache.get(its);
  if (!byId) { byId = {}; its.forEach(it => { if (it && it.id) byId[it.id] = it; }); _byIdCache.set(its, byId); }
  const bcs = posBarcodesOf(p, byId); return bcs.length ? { bcs } : {};
}

/** البحث بالباركود بين منتجات نقطة البيع المعروضة (products = ما تعرضه الشاشة للفرع، بعد استبعاد المخفي).
 *  ⇒ { kind: 'hit', product } | { kind: 'many', products } | { kind: 'none' } | { kind: 'empty' } */
export function posBarcodeFind(products, items, raw, norm = posBcNorm) {
  const code = norm(raw);
  if (!code) return { kind: 'empty' };
  const byId = {}; (items || []).forEach(it => { if (it && it.id) byId[it.id] = it; });
  const hits = (products || []).filter(p => p && !p.posOff && posBarcodesOf(p, byId, norm).includes(code));
  if (hits.length === 1) return { kind: 'hit', product: hits[0], code };
  if (hits.length > 1) return { kind: 'many', products: hits, code };
  return { kind: 'none', code };
}

/** هل النص يشبه باركود ممسوحًا؟ (أرقام وحروف إنجليزية و«-» فقط، 4 خانات فأكثر) — لا يُعامل البحث بالاسم كباركود */
export const posBcLike = (raw, norm = posBcNorm) => /^[A-Z0-9-]{4,}$/.test(norm(raw));

/** تحقق باركود المنتج عند الحفظ: لا يتكرر بين المنتجات، ولا يطابق باركود صنف مخزون لمنتج آخر */
export function posBarcodeErr(products, items, id, raw, norm = posBcNorm) {
  const code = norm(raw);
  if (!code) return '';
  if (!/^[A-Z0-9-]{4,40}$/.test(code)) return 'الباركود أرقام أو حروف إنجليزية من 4 إلى 40 خانة';
  const byId = {}; (items || []).forEach(it => { if (it && it.id) byId[it.id] = it; });
  const dup = (products || []).find(p => p && p.id !== id && posBarcodesOf(p, byId, norm).includes(code));
  return dup ? 'الباركود ' + code + ' مستخدم للمنتج «' + dup.name + '»' : '';
}
