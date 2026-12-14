/* دفعة الترجمة b86 (P90) — v56.251 (AC-1، قرار المالك «يمنع»): بند مصروف حرّك فترة غير مقفلة وموضعه في قائمة الدخل غير مؤكد يمنع قفل الفترات. النصوص المركّبة بأرقام ورموز تُترجم بأجزائها الثابتة. */
const EN_ = {
"⛔ يمنع القفل:": "⛔ Blocks the lock:",
};
export default EN_;
export const RX = [
  [/^(\d+) حساب مصروف حرّك الفترة وموضعه في قائمة الدخل غير مؤكد \((.+)\) — اعتمده من الإدارة ← بنود المصروفات؛ الاعتماد لا يغيّر أي رقم$/, '$1 expense account(s) moved in the period with an unconfirmed income-statement position ($2) — confirm it in Admin ← Expense items; confirming changes no figure'],
  [/^كل حساب مصروف حرّك الشهر موضعه في قائمة الدخل \(تكلفة مبيعات أم تشغيل\) مؤكد — اعتمده من الإدارة ← بنود المصروفات: (.+)$/, 'Every expense account that moved this month has a confirmed income-statement position (cost of sales or operating) — confirm it in Admin ← Expense items: $1'],
];
