/* دفعة الترجمة b131 (P141) — v56.328 دمج عدة أوامر شراء لنفس المورد في فاتورة واحدة، وتنبيه الفاتورة اليدوية بلا أمر شراء مستلم (org.purchaseCfg.mergeInv / noPoWarn، معطّلان افتراضيًا). */
const EN_ = {
"دمج عدة أوامر شراء للمورد نفسه في فاتورة واحدة": "Combine several purchase orders from the same supplier into one bill",
"عند «تحويل لفاتورة» تظهر أوامر المورد الأخرى التي فيها استلام غير مفوتر في الفرع نفسه، فتختار ما تشمله فاتورته. تُفوتر الكميات المستلمة فقط.": "In «Convert to bill», the supplier's other orders with unbilled receipts in the same branch are listed so you can pick the ones the bill covers. Only received quantities are billed.",
"تنبيه عند تسجيل فاتورة مورد يدويًا بلا أمر شراء مستلم": "Warn when a supplier bill is entered manually without a received purchase order",
"ينبّه إن لم يوجد أمر شراء مستلم للمورد، أو إن وُجدت له استلامات غير مفوترة يجب تحويلها بدل فاتورة جديدة. تنبيه لا منع.": "Warns if the supplier has no received purchase order, or has unbilled receipts that should be converted instead of entering a new bill. A warning, not a block.",
"دمج أوامر شراء المورد في فاتورة واحدة": "Combine the supplier's purchase orders into one bill",
"تنبيه الفاتورة اليدوية بلا أمر شراء مستلم": "Manual bill warning without a received purchase order",
"· دمج أوامر الشراء في فاتورة واحدة:": "· Combine purchase orders into one bill:",
"· تنبيه الفاتورة بلا أمر شراء مستلم:": "· Warning for bills without a received purchase order:",
"فاتورة المورد تشمل أوامر شراء أخرى؟": "Does the supplier's bill cover other purchase orders?",
"اختر الأوامر التي تغطيها هذه الفاتورة — تُضاف كمياتها المستلمة فقط، والباقي غير المستلم يبقى مطلوبًا من المورد.": "Pick the orders this bill covers — only their received quantities are added; anything not yet received stays due from the supplier.",
"لا تُضم:": "Cannot be combined:",
"استُلم في فرع آخر": "Received in another branch",
"فاتورة فرق سعر بانتظار الاعتماد": "Price-variance bill awaiting approval",
"دمج أوامر الشراء غير مفعّل": "Combining purchase orders is not enabled",
"الدمج لأوامر المورد نفسه فقط": "Only orders from the same supplier can be combined",
"الدمج لأوامر الفرع نفسه فقط": "Only orders from the same branch can be combined",
"أحد أوامر الشراء لم يعد موجودًا — حدّث الشاشة": "One of the purchase orders no longer exists — refresh the screen",
"أحد أوامر الشراء غير معتمد": "One of the purchase orders is not approved",
"أحد أوامر الشراء عليه فاتورة فرق سعر بانتظار الاعتماد": "One of the purchase orders has a price-variance bill awaiting approval",
"أحد أوامر الشراء لم يعد فيه استلام غير مفوتر — حدّث الشاشة": "One of the purchase orders no longer has an unbilled receipt — refresh the screen",
"لم تُسجَّل — أحد الاستلامات فُوتر من شاشة أخرى. حدّث الشاشة": "Not saved — one of the receipts was billed from another screen. Refresh the screen",
"لم تُرسل — أحد الأوامر عليه فاتورة معلّقة من شاشة أخرى. حدّث الشاشة": "Not sent — one of the orders has a pending bill from another screen. Refresh the screen",
"دمج أوامر شراء في فاتورة مورد واحدة": "Combined purchase orders into one supplier bill",
"فاتورة مورد مدمجة بفرق سعر يتجاوز التسامح — بانتظار الاعتماد": "Combined supplier bill with a price variance above tolerance — awaiting approval",
"رفض فاتورة مورد مدمجة بفرق سعر": "Rejected a combined supplier bill with a price variance",
"لا يوجد أمر شراء مستلم لهذا المورد — تأكد أن البضاعة استُلمت فعلًا قبل تسجيل الفاتورة.": "There is no received purchase order for this supplier — make sure the goods were actually received before recording the bill.",
};
export default EN_;
export const RX = [
  [/^للمورد «(.*)» استلامات غير مفوترة في أوامر الشراء: (.+) — حوّلها لفاتورة من «مستلم لم يُفوتر» بدل فاتورة جديدة حتى لا يُسجَّل الشراء مرتين\.$/, 'Supplier “$1” has unbilled receipts on purchase orders: $2 — convert them from «Received, not billed» instead of a new bill so the purchase is not recorded twice.'],
  [/^تحويل لفاتورة — (.+) · (.+)$/, 'Convert to bill — $1 · $2'],
];
