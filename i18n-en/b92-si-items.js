/* دفعة الترجمة b92 (P96) — v56.269: ربط بنود فواتير المبيعات وعروض الأسعار بالأصناف (org.siItems، مُطفأ افتراضيًا). */
const EN_ = {
  "ربط بنود المبيعات بالأصناف": "Item-linked sales lines",
  "في فاتورة المبيعات وعرض السعر: اختيار صنف من المخزون لكل بند (البند النصي الحر يبقى للخدمات) ومستودع للفاتورة (الافتراضي مستودع فرعها). الإصدار يخصم الكمية من المستودع، والإشعار الدائن يعيدها بتكلفة البيع الأصلية؛ في الجرد المستمر يقيّد المحرك القائم تكلفة المبيعات، وفي الدوري حركة كمية فقط. الرصيد السالب تنبيه لا يمنع. الفواتير السابقة كما هي.": "On sales invoices and quotations: pick an inventory item for each line (free-text lines remain for services) and a warehouse for the invoice (default: its branch warehouse). Issuing deducts the quantity from the warehouse and a credit note returns it at the original sale cost; under perpetual inventory the existing engine posts cost of sales, under periodic only the quantity moves. Negative stock warns but does not block. Earlier invoices are unchanged.",
  "المستودع (للبنود المربوطة بأصناف)": "Warehouse (for item-linked lines)",
  "مستودع الفاتورة": "Invoice warehouse",
  "اختر الصنف لبند يُخصم من المخزون؛ البند بلا صنف (خدمة أو نص حر) لا يمس المخزون.": "Pick an item for a line to deduct it from stock; a line without an item (service or free text) does not touch stock.",
  "البيع المسجّل في إغلاق الوردية لا يُخصم من المخزون هنا.": "A sale recorded in the shift closing is not deducted from stock here.",
  "تنبيه (لا يمنع الإصدار): الكمية أكبر من المتاح في": "Warning (does not block issuing): quantity exceeds what is available in",
  "سيصبح الرصيد سالبًا حتى تُسجَّل التوريدات أو الجرد.": "The balance will go negative until receipts or a stock count are recorded.",
  ": المطلوب": ": required",
  "والمتاح": "available",
  "— خُصمت": "— deducted",
  "بند من": "line(s) from",
  "· تنبيه: الرصيد صار سالبًا لـ": "· Warning: balance went negative for",
  "— أُعيدت": "— returned",
  "بند للمخزون": "line(s) to stock",
  "الكمية المرتجعة من البنود المربوطة بأصناف تعود إلى": "Returned quantities of item-linked lines go back to",
  "بتكلفة البيع الأصلية.": "at the original sale cost.",
};
export default EN_;
export const RX = [
  [/^صنف البند (\d+)$/, 'Line $1 item'],
  [/^تاريخ الإشعار قبل تاريخ الفاتورة (\S+)$/, 'Credit note date is before the invoice date $1'],
];
