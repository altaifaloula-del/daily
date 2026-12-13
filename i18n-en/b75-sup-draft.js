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
};
export const RX = [
  [/^مسودات فواتير الموردين \((\d+)\)$/, 'Supplier bill drafts ($1)'],
];
export default EN_;
