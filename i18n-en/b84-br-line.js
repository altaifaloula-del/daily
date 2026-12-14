/* دفعة الترجمة b84 — v56.246: الفرع لكل سطر في فواتير الموردين */
const EN_ = {
"الفرع لكل سطر في فواتير الموردين": "Per-line branch on supplier bills",
"فرع لكل بند في فاتورة التوريد وفاتورة الخدمات: الصنف المخزني يدخل المستودع الافتراضي لفرعه، والمصروف يُحمَّل على فرعه في قائمة الدخل حسب الفرع. الفاتورة لفروع مجموعة بنكية واحدة، ويراها مدير كل فرع مذكور فيها ولا يعدّلها إلا المركز، والإشعار عليها يختار المحاسب فرعه بحد نصيبه. الفواتير السابقة كما هي.": "A branch per line on supply and service bills: a stocked item enters its branch's default warehouse, and an expense is charged to its branch in the branch income statement. A bill covers branches of one bank group; every branch manager named on it can see it, only head office edits it, and the accountant picks the branch of a note on it within that branch's share. Earlier bills stay as they are.",
"بنود الفاتورة لفروع من مجموعات بنكية مختلفة — اجعل الفاتورة لفروع مجموعة واحدة": "The bill's lines are for branches in different bank groups — keep one bill to one group",
"فرع الإشعار (من فروع الفاتورة)": "Note branch (from the bill's branches)",
"الإشعار أكبر من نصيب الفرع بعد إشعار آخر": "The note exceeds the branch's share after another note",
};
export const RX = [
  [/^الفرع «(.+)» بلا مستودع — لا يدخل الصنف المخزني إليه$/, 'Branch «$1» has no warehouse — stocked items cannot enter it'],
  [/^الإشعار أكبر من نصيب الفرع بعد الإشعارات السابقة \((.+)\)$/, "The note exceeds the branch's share after earlier notes ($1)"],
  [/^(.+) — النصيب (.+)$/, '$1 — share $2'],
];
export default EN_;
