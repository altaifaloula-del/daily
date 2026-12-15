/* دفعة الترجمة b91 (P103) — v56.270 نقطة البيع للمعارض م1: قراءة الباركود في شاشة البيع (org.posCfg.barcode، معطّل افتراضيًا). */
const EN_ = {
"بحث أو مسح باركود…": "Search or scan a barcode…",
"بحث أو مسح باركود": "Search or scan a barcode",
"الباركود في شاشة البيع": "Barcode on the sales screen",
"قراءة الباركود في شاشة البيع (معطّل افتراضيًا) — امسح الباركود في خانة البحث فيُضاف المنتج للسلة. يُقرأ من باركود المنتج، أو من باركود صنف المخزون إن كان المنتج قطعة واحدة منه": "Read barcodes on the sales screen (off by default) — scan into the search box and the product is added to the cart. Read from the product's barcode, or from the stock item's barcode when the product is a single piece of it",
"باركود المنتج": "Product barcode",
"امسحه بالماسح أو اكتبه — فارغ = باركود الصنف إن كان المنتج قطعة واحدة منه": "Scan or type it — empty = the item's barcode when the product is a single piece of it",
"الباركود أرقام أو حروف إنجليزية من 4 إلى 40 خانة": "A barcode is 4 to 40 digits or Latin letters",
};
export default EN_;
export const RX = [
  [/^أُضيف «(.+)» بالباركود$/, 'Added “$1” by barcode'],
  [/^الباركود (\S+) مسجّل لأكثر من منتج — اختر من النتائج$/, 'Barcode $1 is registered to more than one product — pick from the results'],
  [/^لا منتج بالباركود (\S+)$/, 'No product with barcode $1'],
  [/^الباركود (\S+) مستخدم للمنتج «(.+)»$/, 'Barcode $1 is already used by product “$2”'],
];
