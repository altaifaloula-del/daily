/* دفعة الترجمة b145 (P155) — v56.338 «الرموز الموحّدة MISC / BILL / INV» (org.docNo.codes، معطّلة افتراضيًا) */
const EN_ = {
  "الرموز الموحّدة: MISC للقيود، BILL للمشتريات، INV للمبيعات": "Unified codes: MISC for journal entries, BILL for purchases, INV for sales",
  "أُوقفت الرموز الموحّدة MISC / BILL / INV": "Unified codes MISC / BILL / INV turned off",
  "فُعّلت الرموز الموحّدة MISC / BILL / INV": "Unified codes MISC / BILL / INV turned on",
  "تسري على المستندات الجديدة فقط. القيد اليدوي يكمل العدّ بعد آخر رقم JV في الدورة نفسها، وفاتورة المبيعات تكمل عدّاد الفواتير نفسه (فلا يتكرر رقم ولا تنكسر سلسلة فاتورة)، والبحث يجد الرقم القديم والجديد. القيود الآلية من الخادم تبقى JV. الدورة شهرية لغير المبيعات (قرار المالك)، والمبيعات سنوية.": "Applies to new documents only. Manual entries continue counting after the last JV number of the same period, and sales invoices continue the same invoice counter (no repeated numbers and the FATOORA chain stays intact). Search finds both old and new numbers. Automatic server entries stay JV. Non-sales documents are numbered monthly (owner decision); sales stay yearly.",
  "فاتورة المبيعات / مرتجعها / الإشعار المدين (سنوي)": "Sales invoice / its return / debit note (yearly)",
  "مرتجع المشتريات": "Purchase return",
  "التحويل المخزني": "Stock transfer",
  "مشمولة بالرموز الموحّدة": "Included in unified codes",
  "ترقيم المستندات": "Document numbering",
  "ترقيم المستندات يضبطه المدير العام أو مدير النظام.": "Document numbering is set by the general manager or system admin.",
  "رمز الفرع في فواتير نقاط البيع": "Branch code on POS invoices",
  "رمز الفرع في فواتير نقاط البيع:": "Branch code on POS invoices:",
  "يتولد تلقائيًا (B01، B02…)": "Generated automatically (B01, B02…)",
  "مثل B01": "e.g. B01",
  "رمز الفرع: من 2 إلى 6 حروف لاتينية كبيرة أو أرقام (مثل B01 أو RYD)": "Branch code: 2 to 6 capital Latin letters or digits (e.g. B01 or RYD)",
  " (رمز كل فرع)": " (each branch's code)",
};
export default EN_;
export const RX = [
  [/^رمز الفرع «(.+)» مستعمل لفرع آخر$/, 'Branch code “$1” is used by another branch'],
];
