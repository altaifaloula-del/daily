/* v56.137 — وعاء الزكاة لمكلفي الحسابات وفق اللائحة التنفيذية لجباية الزكاة (القرار الوزاري 1007 — 19/8/1445هـ)، السنوات التي تبدأ من 1/1/2024.
   دالة نقية مختبرة بأمثلة الدليلين الإرشاديين للهيئة (العام، ومفاهيم الوعاء). تقدير استرشادي لا يغني عن مراجعة المختص. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const p0 = (n) => Math.max(0, Number(n) || 0);
export const ZAKAT_HIJRI_DAYS = 354;
/** م15: 2.5% للسنة الهجرية، وغيرها 2.5% ÷ 354 × أيام السنة المالية */
export const zakatRate = (days) => 2.5 / ZAKAT_HIJRI_DAYS * (Number(days) || ZAKAT_HIJRI_DAYS);
/** أيام الفترة شاملة الطرفين */
export const zakatDays = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1;
/** م25 (التنسيب) وم29 (لا يتجاوز المضاف الأصول المحسومة) */
export function zakatLiabilities({ ncl = 0, cl = 0, ca = 0, nca = 0, dedNca = 0, dedCa = 0 }) {
  const und = p0(nca - dedNca), exNcl = nca > 0 ? Math.min(und / nca * p0(ncl), und) : 0, addCl = ca > 0 ? Math.min(dedCa / ca * p0(cl), p0(dedCa)) : 0;
  const prorated = p0(ncl) - exNcl + addCl, ded = p0(dedNca) + p0(dedCa);
  return { exNcl: r2(exNcl), addCl: r2(addCl), prorated: r2(prorated), added: r2(Math.min(prorated, ded)) };
}
/** x: equity (آخر المدة وما في حكمها)، book/adj صافي الربح الدفتري/المعدل، ncl/cl الالتزامات، ca/nca الأصول، dedNca/dedCa المحسوم، days، share حصة الزكاة %
    added: الالتزامات المضافة الجاهزة (للتحقق بأمثلة الهيئة)؛ und: الأصول غير المحسومة */
export function zakat1445(x) {
  const equity = Number(x.equity) || 0, adj = Number(x.adj) || 0, diff = r2(adj - (Number(x.book) || 0)), ded = r2(p0(x.dedNca) + p0(x.dedCa));
  const L = x.added != null ? { exNcl: 0, addCl: 0, prorated: x.added, added: x.added } : zakatLiabilities(x);
  const und = x.und != null ? x.und : r2((Number(x.ca) || 0) + (Number(x.nca) || 0) - ded);
  const raw = r2(equity + diff + L.added - ded), max = r2(equity + diff), min = r2(Math.min(und + diff, adj));   // م28 وم27
  let base = raw, why = 'raw';
  if (adj > 0 && raw < adj && min > raw) { base = min; why = 'min'; }
  if (base > max) { base = max; why = 'max'; }
  if (base <= 0) { base = 0; why = 'none'; }
  const rate = zakatRate(x.days), share = x.share == null ? 100 : Math.min(100, p0(x.share));
  return { equity: r2(equity), diff, ...L, ded, und: r2(und), raw, max, min, base: r2(base), why, rate, zakat: r2(base * rate / 100 * share / 100) };
}
