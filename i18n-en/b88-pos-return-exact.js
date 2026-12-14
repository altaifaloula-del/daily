/* دفعة الترجمة b88 (P92) — v56.254: حساب المرتجع تراكمي فيساوي مجموعها الفاتورة بالهللة، والمبلغ ونقاط الولاء تُقارن بأحدث نسخة عند الحفظ. */
const EN_ = {};
export default EN_;
export const RX = [
  [/^تغيّرت الفاتورة (\S*) في هذه الأثناء \(مرتجع آخر\) — أعد فتح المرتجع ليُحسب المبلغ ونقاط الولاء من جديد$/, 'Invoice $1 changed in the meantime (another return) — reopen the return so the amount and loyalty points are recalculated'],
];
