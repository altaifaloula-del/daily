/* اقتراح قيم مؤشرات الأداء من بيانات المنصة — منطق نقي. معطّل افتراضيًا: org.kpiAuto.on
   • اقتراح فقط: لا يُحفظ شيء حتى يضغط المستخدم «استخدام» ثم «حفظ القياسات».
   • المعادلتان قائمتان في المنصة ولا معادلة جديدة: رضا العملاء = نسبة التقييمات التي متوسطها 4 فأكثر (تقرير تقييم العملاء)،
     ونسبة الهدر = قيمة الهدر ÷ مبيعات الإغلاقات (شاشة ضبط الهدر).
   • غياب البيانات ليس صفرًا: بلا تقييمات أو بلا هدر مسجّل أو بلا مبيعات ⇒ لا اقتراح. */
export const kpiAutoOn = (org) => !!(org && org.kpiAuto && org.kpiAuto.on);
export const KPI_AUTO_LIMIT = 1000;   // حد القراءة من التقييمات في الطلب الواحد
export const kpiAutoKind = (k) => (k && k.unit === '%' && (k.id === 'csat' || k.id === 'waste') ? k.id : '');

/* حدود الشهر بتوقيت الرياض (+03:00 ثابت) بالمللي ثانية: [من، إلى) */
export function kpiMonthRange(ym) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(ym || ''); if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, off = 3 * 3600e3;
  return [Date.UTC(y, mo, 1) - off, Date.UTC(y, mo + 1, 1) - off];
}

/* list: متوسطات التقييمات (1–5) للفرع والشهر؛ بلوغ حد القراءة ⇒ العينة ناقصة فلا اقتراح */
export function kpiCsat(list) {
  if ((list || []).length >= KPI_AUTO_LIMIT) return { err: 'عدد التقييمات تجاوز حد القراءة — أدخل القيمة يدويًا' };
  const v = (list || []).map(Number).filter(n => n > 0);
  if (!v.length) return { err: 'لا تقييمات لهذا الفرع في هذا الشهر' };
  return { value: Math.round(v.filter(n => n >= 4).length / v.length * 100), n: v.length };
}

/* rows: الهدر المرحّل [{ branchId, date, val }]، closings: الإغلاقات المعتبرة [{ branchId, date, totalRevenue }] */
export function kpiWaste(rows, closings, branchId, ym) {
  if (!branchId || !kpiMonthRange(ym)) return { err: 'الفرع أو الشهر غير صالح' };
  const inM = (x) => x.branchId === branchId && String(x.date || '').slice(0, 7) === ym;
  const w = (rows || []).filter(inM), c = (closings || []).filter(inM);
  const waste = Math.round(w.reduce((t, x) => t + (Number(x.val) || 0), 0) * 100) / 100;
  const sales = Math.round(c.reduce((t, x) => t + (Number(x.totalRevenue) || 0), 0) * 100) / 100;
  if (!w.length) return { err: 'لا هدر مسجّل لهذا الفرع في هذا الشهر' };
  if (!(sales > 0)) return { err: 'لا مبيعات مسجّلة لهذا الفرع في هذا الشهر' };
  return { value: Math.round(waste / sales * 1000) / 10, waste, sales, n: w.length };
}
