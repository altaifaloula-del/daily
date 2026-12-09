/* v56.138 — سياسة تصنيف الفوائد المدفوعة في قائمة التدفقات النقدية. دوال نقية.
   IFRS for SMEs القسم 7 وIAS 7.33: اختيار تشغيلي أو تمويلي. IFRS 18 (IAS 7.34A–34D المعدلة): تمويلي إلزامًا لمن ليس له نشاط رئيس محدد؛
   ومن نشاطه تقديم التمويل للعملاء يتبع فئة مصروف الفائدة في قائمة الدخل (فئة واحدة، وعند التعدد سياسة). السريان للسنوات التي تبدأ من 2027/1/1، وللنسخة الكاملة وحدها.
   org.cfPolicy = { on, versions: [{ id, from, fw, act, choice, plCat, early, fy, reason, by, at }] } — إلحاق فقط: الأحدث تسجيلًا يغلب عند تساوي from. */
export const IFRS18_FROM = '2027-01-01';
export const CF_FW = { sme: 'المعيار الدولي للمنشآت الصغيرة والمتوسطة (IFRS for SMEs)', full: 'المعايير الدولية الكاملة (Full IFRS)' };
export const CF_ACT = { general: 'تجاري أو صناعي أو خدمي', financing: 'تقديم التمويل للعملاء (بنوك وشركات تمويل)', investing: 'الاستثمار في أصول (استثماري وعقاري)' };
export const CF_STD = { sme7: 'IFRS for SMEs — القسم 7', ias7: 'IAS 7 قبل IFRS 18', ifrs18: 'IFRS 18 وIAS 7 المعدل' };
export const CF_CLS = { op: 'تشغيلية', fin: 'تمويلية', inv: 'استثمارية' };
export const CF_DEF = { from: '', fw: 'sme', act: 'general', choice: 'op', plCat: 'op', early: false, fy: '01-01' };
const MD = /^(0[1-9]|1[0-2])-(0[1-9]|1\d|2[0-8])$/, DT = /^\d{4}-\d{2}-\d{2}$/;
/** أول السنة المالية التي يقع فيها التاريخ */
export function fyStartOf(date, fy) { const m = MD.test(fy || '') ? fy : '01-01', y = Number(String(date).slice(0, 4)); return String(date).slice(5) >= m ? y + '-' + m : (y - 1) + '-' + m; }
const sorted = (P) => ((P && P.versions) || []).map((v, i) => ({ ...CF_DEF, ...v, i })).sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : a.i - b.i);
export const cfPolicyOn = (org) => !!(org && org.cfPolicy && org.cfPolicy.on === true && (org.cfPolicy.versions || []).length);
/** السياسة المعروفة لسنة مالية تبدأ في fyS بالنسخة v */
export function cfRule(v, fyS) {
  const std = v.fw === 'full' ? (fyS >= IFRS18_FROM || (v.early && fyS >= v.from) ? 'ifrs18' : 'ias7') : 'sme7';
  let cls = v.choice === 'fin' ? 'fin' : 'op', forced = false, why = 'اختيار السياسة المحاسبية';
  if (std === 'ifrs18') {
    if (v.act === 'financing') { forced = v.plCat !== 'mixed'; cls = v.plCat === 'fin' ? 'fin' : v.plCat === 'mixed' ? cls : 'op'; why = v.plCat === 'mixed' ? 'مصروف الفائدة في أكثر من فئة: اختيار سياسة لفئة واحدة (IAS 7.34D)' : 'يتبع فئة مصروف الفائدة في قائمة الدخل (IAS 7.34C)'; }
    else { cls = 'fin'; forced = true; why = v.act === 'investing' ? 'فائدة الاقتراض في فئة التمويل بقائمة الدخل، فتتبعها (IAS 7.34B–34C)' : 'إلزامي لمن ليس له نشاط رئيس محدد (IAS 7.34A)'; }
  }
  return { cls, cap: std === 'ifrs18' ? cls : 'inv', std, forced, why, fyS };
}
/** سياسة قائمة تنتهي فترتها في to. تُطبَّق على أرقام المقارنة أيضًا (تطبيق بأثر رجعي) */
export function cfResolve(P, to) {
  const V = sorted(P); if (!V.length) return null;
  let v = null; V.forEach(x => { if (x.from <= fyStartOf(to, x.fy)) v = x; });
  const pre = !v; v = v || V[0];   // فترة أقدم من أول سياسة: أول سياسة معروفة بلا تطبيق مبكر
  return { ...cfRule(pre ? { ...v, early: false } : v, fyStartOf(to, v.fy)), v, pre };
}
/** خطأ النسخة الجديدة أو '' */
export function cfPolicyErr(P, n, lockedTo) {
  const v = { ...CF_DEF, ...n };
  if (!CF_FW[v.fw] || !CF_ACT[v.act] || !['op', 'fin'].includes(v.choice) || !['op', 'fin', 'mixed'].includes(v.plCat)) return 'خيار غير معروف في السياسة';
  if (!MD.test(v.fy)) return 'بداية السنة المالية: شهر-يوم مثل 01-01';
  if (!DT.test(v.from) || fyStartOf(v.from, v.fy) !== v.from) return 'تاريخ السريان يجب أن يكون أول يوم في سنة مالية';
  if (String(v.reason || '').trim().length < 10) return 'اكتب سبب السياسة أو التغيير (10 أحرف على الأقل)';
  if (v.early && v.fw !== 'full') return 'التطبيق المبكر لـ IFRS 18 لمن يطبّق المعايير الكاملة فقط';
  if (v.early && v.from >= IFRS18_FROM) return 'IFRS 18 إلزامي لهذه السنة، فلا تطبيق مبكر';
  if (v.early && v.from < '2024-01-01') return 'لا تطبيق مبكر قبل سنة إصدار المعيار 2024';
  const V = sorted(P);
  if (V.length && lockedTo && v.from.slice(0, 7) <= lockedTo) return 'تاريخ السريان في فترة مقفلة: السياسة الجديدة تبدأ بعدها';
  if (V.length && V[0].from > v.from) return 'لا تُسجَّل سياسة قبل أول سياسة (' + V[0].from + ')';
  const p = cfResolve(P, v.from); if (p && p.std === 'ifrs18' && cfRule(v, v.from).std === 'ias7') return 'طُبّق IFRS 18 لهذه الفترة، فلا عودة إلى IAS 7 السابق';
  if (p && p.v && ['fw', 'act', 'choice', 'plCat', 'early', 'fy'].every(k => p.v[k] === v[k])) return 'لا تغيير عن السياسة السارية';
  const later = V.filter(x => x.from > v.from); if (later.length) return 'توجد سياسة لاحقة تبدأ ' + later[0].from + ': سجّل التغيير من تاريخها أو بعده';
  return '';
}
/** ملخص القائمة لفترة بسياسة معيّنة. parts = cfParts من المحرك */
export function cfSummary(entries, acc, isCash, parts, pol) {
  const r2 = (n) => Math.round(n * 100) / 100, t = { op: 0, inv: 0, fin: 0, int: 0, cap: 0 };
  entries.forEach(e => parts(e, acc, isCash, pol).forEach(p => { t[p.cls] += p.amt; if (p.int) t[p.int] += p.amt; }));
  Object.keys(t).forEach(k => { t[k] = r2(t[k]); }); t.net = r2(t.op + t.inv + t.fin); t.paid = r2(t.int + t.cap); return t;
}
/** الفترة نفسها من السنة السابقة */
export function cfPrior(from, to) {
  const back = (d) => { const x = (Number(d.slice(0, 4)) - 1) + d.slice(4); return x.slice(5) === '02-29' ? x.slice(0, 5) + '02-28' : x; };
  const eom = (d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate() === +d.slice(8);
  let t = back(to); if (eom(to)) t = t.slice(0, 8) + String(new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate()).padStart(2, '0');
  return { from: back(from), to: t };
}
/** مطابقة الفوائد: مستحق أول + مصروف ومرسمل − مدفوع ± غير نقدي = مستحق آخر */
export function cfInterestRecon(entries, acc, isCash, parts, from, to) {
  const r2 = (n) => Math.round(n * 100) / 100, o = { open: 0, exp: 0, paid: 0, other: 0, close: 0 };
  entries.forEach(e => { const d = String(e.date || ''); if (to && d > to) return; let pay = 0, chg = 0;
    e.lines.forEach(l => { const s = (acc[l.code] || {}).sub; if (s === 'intp') pay += l.credit - l.debit; else if ((s === 'fin' || s === 'capInt') && !e.closing) chg += l.debit - l.credit; });
    o.close += pay; if (from && d < from) { o.open += pay; return; }
    o.exp += chg; o.paid += parts(e, acc, isCash, { cls: 'op', cap: 'inv' }).filter(p => p.int).reduce((t, p) => t + p.amt, 0); });
  o.other = o.close - o.open - o.exp - o.paid; Object.keys(o).forEach(k => { o[k] = r2(o[k]); }); return o;
}
