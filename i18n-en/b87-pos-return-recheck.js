/* دفعة الترجمة b87 (P91) — v56.253 (OP-2): المرتجع في نقطة البيع يُعاد فحصه على أحدث نسخة داخل الحفظ. النصوص المركّبة برقم الفاتورة تُترجم بأجزائها الثابتة. */
const EN_ = {
"الفاتورة غير موجودة — حدّث الشاشة وأعد المحاولة": "Invoice not found — refresh the screen and try again",
};
export default EN_;
export const RX = [
  [/^أُلغيت الفاتورة (\S*) في هذه الأثناء — لا مرتجع عليها$/, 'Invoice $1 was voided in the meantime — no return can be made on it'],
  [/^سُجّل مرتجع آخر على الفاتورة (\S*) في هذه الأثناء — الكمية أكبر من المتبقي الآن؛ أعد فتح المرتجع$/, 'Another return was recorded on invoice $1 in the meantime — the quantity now exceeds what remains; reopen the return'],
  [/^سُجّل في هذه الأثناء ما خفّض ذمة العميل على هذه الفاتورة — المرتجع إلى حسابه لا يتجاوز (.+) الآن$/, 'Something reduced the customer\'s receivable on this invoice in the meantime — the return to their account cannot exceed $1 now'],
];
