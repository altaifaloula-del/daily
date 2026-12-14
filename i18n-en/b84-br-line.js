/* دفعة الترجمة b84 — v56.246: الفرع لكل سطر في فواتير الموردين */
const EN_ = {
"الفرع لكل سطر في فواتير الموردين": "Per-line branch on supplier bills",
"فرع لكل بند في فاتورة التوريد وفاتورة الخدمات: الصنف المخزني يدخل المستودع الافتراضي لفرعه، والمصروف يُحمَّل على فرعه في قائمة الدخل حسب الفرع. الفاتورة لفروع مجموعة بنكية واحدة (حساب بنك الفرع في الدليل) ومعها فرع رأسها، وتبقى فواتير الموردين للمركز، والإشعار عليها يختار المحاسب فرعه بحد نصيبه، وخصم تعجيل السداد بنسبة الفروع. الفواتير السابقة كما هي.": "A branch per line on supply and service bills: a stocked item enters its branch's default warehouse, and an expense is charged to its branch in the branch income statement. A bill and its header branch belong to one bank group (the branch bank account in the chart); supplier bills stay with head office; the accountant picks a note's branch within its share; and the early-payment discount is split by branch share. Earlier bills stay as they are.",
"بنود الفاتورة وفرع رأسها من مجموعات بنكية مختلفة — اجعل الفاتورة لفروع مجموعة واحدة": "The bill's lines and header branch are in different bank groups — keep one bill to one group",
"فرع الإشعار (من فروع الفاتورة)": "Note branch (from the bill's branches)",
"الإشعار أكبر من نصيب الفرع بعد إشعار آخر": "The note exceeds the branch's share after another note",
};
export const RX = [
  [/^الفرع «(.+)» بلا حساب بنكي في الدليل — لا يدخل فاتورة متعددة الفروع$/, 'Branch «$1» has no bank account in the chart — it cannot be on a multi-branch bill'],
  [/^لا بند للفرع في فئة «(.+)» بهذا المبلغ — المتاح (.+)$/, 'The branch has no line in «$1» for this amount — available $2'],
  [/^الفرع «(.+)» بلا مستودع — لا يدخل الصنف المخزني إليه$/, 'Branch «$1» has no warehouse — stocked items cannot enter it'],
  [/^الإشعار أكبر من نصيب الفرع بعد الإشعارات السابقة \((.+)\)$/, "The note exceeds the branch's share after earlier notes ($1)"],
  [/^(.+) — النصيب (.+)$/, '$1 — share $2'],
];
export default EN_;
