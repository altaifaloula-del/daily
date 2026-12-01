/* v56.91 دفعة الترجمة b55 (P59) — حذف فاتورة مورد مربوطة باستلام أمر شراء يفك الربط فيعود الاستلام «مستلم لم يُفوتر» (قرار المالك 2026-12-01).
   أرقام أوامر الشراء والاستلامات والفواتير بيانات مستخدم لا تُترجم. */
const EN_ = {
"مربوطة بأمر شراء — يُفك ربطها فتعود استلاماتها «مستلم لم يُفوتر»:": "Linked to a purchase order — it will be unlinked and its receipts return to \"Received, not billed\":",
"وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»:": "and unlinked from the receipt, which returned to \"Received, not billed\":",
"فُكّ الربط:": "Unlinked:",
};
export default EN_;
export const RX = [
  // رسالة الحذف: «حُذفت الفاتورة X وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: PO-1 (GRN-1) ✓»
  [/^حُذفت الفاتورة (.*?) وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: (.+) ✓$/s, 'Invoice $1 deleted and unlinked from the receipt, which returned to "Received, not billed": $2 ✓'],
];
