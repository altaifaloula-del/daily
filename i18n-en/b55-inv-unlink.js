/* v56.91 دفعة الترجمة b55 (P59) — حذف فاتورة مورد مربوطة باستلام أمر شراء يفك الربط فيعود الاستلام «مستلم لم يُفوتر»، ومنع حذف فاتورة ترتبط بها حركات مخزون (قرار المالك 2026-12-01).
   أرقام أوامر الشراء والاستلامات والفواتير بيانات مستخدم لا تُترجم. */
const EN_ = {
"مربوطة بأمر شراء — يُفك ربطها فتعود استلاماتها «مستلم لم يُفوتر»:": "Linked to a purchase order — it will be unlinked and its receipts return to \"Received, not invoiced\":",
"وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»:": "and unlinked from the receipt, which returned to \"Received, not invoiced\":",
"فُكّ الربط:": "Unlinked:",
"(لا ينتقل ربط الاستلام إلى الفاتورة المطابقة)": "(the receipt link does not move to the matching invoice)",
"السدادات الموزّعة إلى الفاتورة المطابقة:": "Allocated payments moved to the matching invoice:",
"الإشعار الدائن مرتبط بحركات مخزون — لا يُحذف. صحّحه بإشعار مدين": "The credit note is linked to stock movements — it can't be deleted. Correct it with a debit note",
"للتسوية بعد الحذف: قيد يدوي مدين 2105 (بضاعة مستلمة لم تُفوتر) / دائن حساب الفاتورة المطابقة — توجيه فقط، لا قيد آلي": "To settle after deleting: a manual entry debit 2105 (goods received not invoiced) / credit the matching invoice's account — guidance only, no automatic entry",
"الفاتورة مرتبطة بحركات مخزون — لا تُحذف. صحّحها بإشعار دائن": "The invoice is linked to stock movements — it can't be deleted. Correct it with a credit note",
};
export default EN_;
export const RX = [
  // رسالة الحذف: «حُذفت الفاتورة X وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: PO-1 (GRN-1) ✓»
  // مع الفاتورة المطابقة (التوأم): يسبق النمط العام حتى لا تُلتقط عبارتها العربية كرقم فاتورة (مراجعة التصميم v56.91)
  [/^حُذفت الفاتورة (\S*) ونُقلت سداداتها الموزّعة إلى (\S*) وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: (.+) \(لا ينتقل ربط الاستلام إلى الفاتورة المطابقة\) ✓$/s, 'Invoice $1 deleted, its allocated payments moved to $2, and unlinked from the receipt, which returned to "Received, not invoiced": $3 (the receipt link does not move to the matching invoice) ✓'],
  [/^حُذفت الفاتورة (.*?) وفُكّ ربطها بالاستلام فعاد «مستلم لم يُفوتر»: (.+) ✓$/s, 'Invoice $1 deleted and unlinked from the receipt, which returned to "Received, not invoiced": $2 ✓'],
];
