/* دفعة الترجمة b80 — v56.238: ضريبة القيمة المضافة لكل سطر */
const EN_ = {
"خاضعة": "Standard",
"صفرية": "Zero-rated",
"معفاة": "Exempt",
"خارج النطاق": "Out of scope",
"الأسعار قبل الضريبة — فئة الضريبة لكل بند": "Prices before VAT — VAT category per line",
"ضريبة فاتورة المورد (اختياري):": "VAT on the supplier's bill (optional):",
"المشتريات الخاضعة للنسبة الصفرية": "Zero-rated purchases",
"المشتريات المعفاة": "Exempt purchases",
"مشتريات بلا ضريبة مدخلات غير مصنفة (فواتير قبل ضريبة السطر)": "Purchases without input VAT, unclassified (bills before per-line VAT)",
"ضريبة القيمة المضافة لكل سطر في فواتير الموردين": "Per-line VAT on supplier bills",
"فئة لكل بند في فاتورة التوريد وفاتورة الخدمات: خاضعة، أو صفرية (البند 10)، أو معفاة (البند 11)، أو خارج النطاق (لا تظهر في الإقرار). الضريبة تُحسب على مجموع البنود الخاضعة بتقريب واحد، ويُقبل مبلغ ضريبة المورد المطبوع ضمن ريال واحد ويُسجَّل الفرق. للفواتير بالريال وبلا احتساب عكسي؛ وما قبلها يبقى كما هو. يتطلب تفعيل الضريبة.": "A VAT category per line on supply and service bills: standard, zero-rated (box 10), exempt (box 11) or out of scope (not in the return). VAT is computed on the total of standard lines with one rounding, and the VAT printed on the supplier's bill is accepted within one riyal with the difference logged. For SAR bills without reverse charge; earlier bills stay as they are. Requires VAT to be enabled.",
"لا بند خاضعًا في الفاتورة، فلا ضريبة مدخلات": "No standard-rated line on the bill, so no input VAT",
};
export const RX = [
  [/^فرق تقريب (.+) يُسجَّل في التدقيق$/, 'Rounding difference $1 is logged in the audit trail'],
  [/^ضريبة فاتورة المورد \((.+)\) تختلف عن المحسوبة \((.+)\) بأكثر من ريال — راجع فئات البنود أو مبالغها$/, "The supplier's VAT ($1) differs from the computed VAT ($2) by more than one riyal — check line categories or amounts"],
  [/^يستبعد (.+) خارج نطاق الضريبة \(لا تظهر في الإقرار\)$/, 'Excludes $1 out of VAT scope (not in the return)'],
];
export default EN_;
