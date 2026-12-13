/* دفعة الترجمة b75 — v56.232: مسودة فاتورة المورد ثم الترحيل */
const EN_ = {
"حفظ مسودة": "Save draft",
"حفظ وترحيل": "Save & post",
"فتح وترحيل": "Open & post",
"↺ مسودة": "↺ Draft",
"إعادة إلى مسودة": "Reset to draft",
"خدمات ومصروفات": "Services & expenses",
"توريد": "Supply",
"أعدّها": "Prepared by",
"رقم فاتورة المورد": "Supplier invoice no.",
"مسودة فاتورة المورد ثم الترحيل": "Supplier bill draft then post",
"لا أثر لها في الدفاتر ولا المخزون ولا رصيد المورد ولا الإقرار حتى الترحيل؛ ومسودة بتاريخ شهر تمنع قفله": "No effect on the books, stock, supplier balance or VAT return until posted; a draft dated in a month blocks closing it",
"حُفظت المسودة — لا تدخل الدفاتر ولا المخزون حتى ترحّلها": "Draft saved — it does not reach the books or stock until you post it",
"حُذفت المسودة": "Draft deleted",
"زران في فاتورة المورد (توريد أو خدمات): «حفظ مسودة» يحفظ النموذج بلا قيد ولا مخزون ولا رصيد مورد ولا ضريبة، و«حفظ وترحيل» يسجّلها بالمسار المعتاد ويمنحها رقمها. المسودة تُحذف بأثر في سجل التدقيق، والفاتورة غير المسددة في فترة مفتوحة تُعاد إلى مسودة، ومسودة بتاريخ شهر تمنع قفله. مع اعتماد الفاتورة المباشرة: ترحيل ما فوق الحد يذهب للاعتماد.": "Two buttons on the supplier bill (supply or services): «Save draft» keeps the form with no entry, stock, supplier balance or VAT, and «Save & post» records it through the usual path and gives it its number. A draft is deleted with a trace in the audit log; an unpaid, unlinked bill in an open period can be reset to draft; and a draft dated in a month blocks closing it. With direct bill approval, posting above the limit goes to approval.",
};
export const RX = [
  [/^مسودات فواتير الموردين \((\d+)\)$/, 'Supplier bill drafts ($1)'],
];
export default EN_;
