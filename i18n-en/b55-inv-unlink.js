/* v56.91 دفعة الترجمة b55 (P59) — حذف فاتورة مورد مربوطة باستلام أمر شراء يفك الربط فيعود الاستلام «مستلم لم يُفوتر»، ومنع حذف فاتورة ترتبط بها حركات مخزون (قرار المالك 2026-12-01).
   أرقام أوامر الشراء والاستلامات والفواتير بيانات مستخدم لا تُترجم. */
const EN_ = {
"مربوطة بأمر شراء — يُفك ربطها فتعود استلاماتها «مستلم لم يُفوتر»:": "Linked to a purchase order — it will be unlinked and its receipts return to \"Received, not billed\":",
"وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»:": "and unlinked from the receipt, which returned to \"Received, not billed\":",
"فُكّ الربط:": "Unlinked:",
"(لا ينتقل ربط الاستلام إلى التوأم)": "(the receipt link does not move to the twin)",
"السدادات الموزّعة إلى التوأم:": "Allocated payments moved to the twin:",
"الفاتورة مرتبطة بحركات مخزون — لا تُحذف. صحّحها بإشعار دائن": "The invoice is linked to stock movements — it can't be deleted. Correct it with a credit note",
};
export default EN_;
export const RX = [
  // رسالة الحذف: «حُذفت الفاتورة X وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: PO-1 (GRN-1) ✓»
  [/^حُذفت الفاتورة (.*?) وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: (.+) ✓$/s, 'Invoice $1 deleted and unlinked from the receipt, which returned to "Received, not billed": $2 ✓'],
];
