/* v56.151 — الإقرار الضريبي المتقدم (مفتاح org.vatLockV2.on، معطّل افتراضيًا). دوال نقية.
   قرارات المالك 2026-12-09:
   TX-01: المعاملة المتأخرة بتاريخ فترة أُقفل إقرارها تبقى بتاريخها في الدفاتر، وأثرها الضريبي يدخل أول إقرار مفتوح (نهج «تاريخ قفل الإقرار»).
   TX-02: الرصيد الدائن من إقرار سابق يُرحَّل تلقائيًا إلى البند 15 ما لم يُسجَّل «طلب استرداد» له.
   TX-03: البند 14 = فروق الفترات المقفلة = أرقامها الآن − ما أُقرّ − ما صُحّح في إقرارات لاحقة. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const vatLockOn = (org) => !!(org && org.vatLockV2 && org.vatLockV2.on);
export const VAT_CORR_LIMIT = 5000;   // نص البند 14 في نموذج الإقرار: «بحد ±5,000 ر.س»
/** أرقام الضريبة لقيود فترة (بتاريخها) */
export function vatFig(entries, from, to) {
  const f = { out: 0, inn: 0, netSales: 0, netPurch: 0 };
  (entries || []).forEach(e => { const d = String(e.date || ''); if (!e.vat || (from && d < from) || (to && d > to)) return; f.out += Number(e.vat.out) || 0; f.inn += Number(e.vat.inn) || 0; f.netSales += Number(e.vat.netSales) || 0; f.netPurch += Number(e.vat.netPurch) || 0; });
  Object.keys(f).forEach(k => { f[k] = r2(f[k]); }); return f;
}
/** الإقفالات السارية مرتبة بالأقدم: [{ id, from, to, out, inn, net, corr, carryUsed }] — closes: سجلات journalManual التي تحمل vatClose */
export const vatCloseList = (closes) => (closes || []).filter(c => c && c.vatClose && c.vatClose.to).map(c => ({ id: c.id, status: c.status, ...c.vatClose })).sort((a, b) => String(a.to).localeCompare(String(b.to)));
/** TX-01/03: فروق الفترات المقفلة قبل from — لكل فترة: الآن − المُقرّ − المصحَّح لاحقًا */
export function vatCorrections(entries, closes, from) {
  const L = vatCloseList(closes), out = [];
  L.filter(c => !from || c.to < from).forEach(c => { const now = vatFig(entries, c.from, c.to); let o = r2(now.out - (Number(c.out) || 0)), i = r2(now.inn - (Number(c.inn) || 0));
    L.forEach(x => { const k = x.corr && x.corr[c.id]; if (k) { o = r2(o - (Number(k.out) || 0)); i = r2(i - (Number(k.inn) || 0)); } });
    if (Math.abs(o) > 0.004 || Math.abs(i) > 0.004) out.push({ id: c.id, from: c.from, to: c.to, out: o, inn: i, net: r2(o - i) }); });
  const tot = { out: r2(out.reduce((t, x) => t + x.out, 0)), inn: r2(out.reduce((t, x) => t + x.inn, 0)) }; tot.net = r2(tot.out - tot.inn);
  return { list: out, ...tot, over: Math.abs(tot.net) > VAT_CORR_LIMIT };
}
/** TX-02: الرصيد الدائن المتاح قبل from — إقفالات صافيها دائن، غير مطلوب استردادها، ولم يستهلكها إقرار لاحق */
export function vatCarry(closes, from, refunds = []) {
  const L = vatCloseList(closes), R = new Set(refunds || []), used = {};
  L.forEach(x => Object.entries(x.carryUsed || {}).forEach(([id, v]) => { used[id] = r2((used[id] || 0) + (Number(v) || 0)); }));
  const list = L.filter(c => (!from || c.to < from) && (Number(c.net) || 0) < -0.004 && !R.has(c.id)).map(c => ({ id: c.id, from: c.from, to: c.to, credit: r2(-(Number(c.net) || 0) - (used[c.id] || 0)) })).filter(x => x.credit > 0.004);
  return { list, total: r2(list.reduce((t, x) => t + x.credit, 0)) };
}
/** نموذج الإقرار: 13 للفترة، 14 التصحيحات، 15 المرحّل، 16 الصافي؛ وقيد الإقفال ومعلومات الحفظ */
export function vatReturn(entries, closes, from, to, refunds = []) {
  const p = vatFig(entries, from, to), C = vatCorrections(entries, closes, from), K = vatCarry(closes, from, refunds);
  const b13 = r2(p.out - p.inn), b14 = C.net, b15 = K.total, b16 = r2(b13 + b14 - b15);
  const out = r2(p.out + C.out), inn = r2(p.inn + C.inn), to2302 = r2(out - inn);   // الإقفال يصفّر 2301/1501 للفترة وللتصحيحات؛ المرحّل قائم في 2302 مدينًا أصلًا
  const lines = [...(out ? [{ code: '2301', debit: out > 0 ? out : 0, credit: out < 0 ? -out : 0 }] : []), ...(inn ? [{ code: '1501', debit: inn < 0 ? -inn : 0, credit: inn > 0 ? inn : 0 }] : []),
    ...(to2302 ? [{ code: '2302', debit: to2302 < 0 ? -to2302 : 0, credit: to2302 > 0 ? to2302 : 0 }] : [])];
  return { p, C, K, b13, b14, b15, b16, lines, save: { out: p.out, inn: p.inn, net: b16, b13, b14, b15, corr: Object.fromEntries(C.list.map(x => [x.id, { out: x.out, inn: x.inn }])), carryUsed: Object.fromEntries(K.list.map(x => [x.id, x.credit])), v: 2 } };
}
