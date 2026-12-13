/* دفعة الترجمة b79 — v56.236: ثغرات مسار فواتير الموردين بعد المراجعة */
const EN_ = {
"منشئ فواتير الموردين القديمة": "Creator of older supplier bills",
"فصل المهام في السداد يقارن المسدِّد بمنشئ الفاتورة، والفواتير السابقة لـ v56.234 لا تحفظه. الأداة تقرأ سجل التدقيق وتعرض ما يُستكمل قبل الحفظ، ولا تغيّر أي مبلغ.": "Payment segregation of duties compares the payer with the bill's creator, and bills before v56.234 do not store it. The tool reads the audit log and shows what will be filled before saving, without changing any amount.",
"فحص": "Scan",
"جارٍ القراءة…": "Reading…",
"حفظ الاستكمال": "Save backfill",
};
export const RX = [
  [/^قُرئ (\d+) إدخال من السجل · يُستكمل (\d+) · لا يُستكمل (\d+)$/, 'Read $1 log entries · fill $2 · cannot fill $3'],
];
export default EN_;
