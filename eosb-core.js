/* v56.81 — محرك مكافأة نهاية الخدمة (EOSB) وفق نظام العمل السعودي — دوال نقية بلا React ولا تخزين ولا اعتماد على App.jsx.
   مصدر واحد للمخصص الشهري (eos_open / eos_accrual) وللتسوية (eos_pay) كي يتطابقا.

   المرجع: نظام العمل الصادر بالمرسوم الملكي م/51 بتاريخ 23/8/1426هـ وتعديلاته.
   ⚠ «يحتاج تحقق نظامي»: لم يتح الوصول إلى النص الرسمي (هيئة الخبراء / وزارة الموارد البشرية) من بيئة التطوير وقت كتابة هذا الإصدار؛
     النصوص أدناه منقولة من المعرفة العامة بالنظام ويجب مطابقتها بالنص الرسمي النافذ (ومنه تعديلات 2025) قبل اعتمادها نهائيًا.
     كل قاعدة غير محسومة تظهر في تفصيل الحساب ضمن «flags» ولا تُفترض بصمت.

   القواعد (مجموعة قواعد مؤرَّخة — تُختار بتاريخ انتهاء الخدمة، فتبقى الحسابات التاريخية على قاعدتها):
   • م84: نصف أجر شهر عن كل سنة من السنوات الخمس الأولى، وأجر شهر عن كل سنة بعدها، والأجر الأخير أساس الحساب، وأجزاء السنة بنسبتها.
   • م85: الاستقالة — لا شيء لأقل من سنتين، والثلث من سنتين إلى خمس («لا تزيد على خمس»)، والثلثان لما زاد على خمس ولم يبلغ عشرًا، وكاملة لعشر فأكثر.
   • م87: كاملة رغم الاستقالة — القوة القاهرة، والعاملة خلال 6 أشهر من عقد زواجها أو 3 أشهر من وضعها.
   • م80: الفصل لأحد أسبابها — بلا مكافأة.  • م81: ترك العامل العمل لإخلال صاحب العمل — كاملة مع كل الحقوق.
   • م54: الإنهاء خلال فترة التجربة — بلا مكافأة (طوبق بالنص الرسمي لنظام العمل — موقع وزارة الموارد البشرية، v56.228).
   • م116: الإجازة بلا أجر — العقد موقوف فيما زاد على عشرين يومًا (ما لم يُتفق على غيره) ⇒ تُستبعد من مدة الخدمة.
   • م2: «الأجر الفعلي» = الأساسي + الزيادات المستحقة (البدلات…) — المكوّنات قابلة للضبط، والعمولات/المتغير يُدخل يدويًا ويُوسَم للتحقق. */

const DAY = 86400000;
export const EOSB_VER = '56.81';
const r2 = (n) => Math.round((Number(n) || 0) * 100 + (n >= 0 ? 1e-9 : -1e-9)) / 100;
const okD = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(Date.parse(s + 'T00:00:00Z'));
const ms = (s) => Date.parse(s + 'T00:00:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const eosbAddDays = (s, n) => iso(ms(s) + n * DAY);
/** الفرق بالأيام b − a (تاريخان بصيغة YYYY-MM-DD، بلا أثر للمنطقة الزمنية) */
export const eosbDiffDays = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
/** إضافة سنوات: ذكرى 29 فبراير في سنة غير كبيسة = 1 مارس (السنة تكتمل في 28 فبراير) */
const addYears = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(Date.UTC(y + n, m - 1, d)); };
/** إضافة أشهر بالقاعدة نفسها: اليوم غير الموجود يُرحَّل للشهر التالي (31 يناير + شهر = 3 مارس) فلا يُعد 28 يومًا شهرًا كاملًا.
 *  الأشهر للعرض ولمهلة م87 فقط — نسبة جزء السنة تُحسب بالأيام */
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const addMonths = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(Date.UTC(y, m - 1 + n, d)); };

/** مجموعات القواعد المؤرَّخة — الأحدث أولًا عند الإضافة؛ تُختار بتاريخ انتهاء الخدمة */
export const EOSB_RULESETS = [
  { id: 'KSA-LL-1426', from: '1900-01-01', ar: 'نظام العمل السعودي (م/51 لعام 1426هـ) وتعديلاته', en: 'Saudi Labor Law (M/51, 1426H) as amended',
    verified: false,   // يحتاج تحقق نظامي من النص الرسمي النافذ
    tiers: [{ upTo: 5, months: 0.5, art: '84' }, { upTo: null, months: 1, art: '84' }],
    // م85: [حد أدنى، حد أعلى، النسبة] — «لا تزيد على خمس» تشمل الخمس، و«زادت على خمس ولم تبلغ عشرًا» تبدأ بعدها
    resign: [{ lt: 2, f: 0 }, { lte: 5, f: 1 / 3 }, { lt: 10, f: 2 / 3 }, { f: 1 }],
    unpaidGrace: 20,                 // م116
    art87: { marriageMonths: 6, childbirthMonths: 3 },
    leaveDayDiv: 30 },               // أجر اليوم لبدل الإجازة = الأجر الشهري ÷ 30 (كما في مخصص الإجازات القائم)
];
export const eosbRuleset = (endDate) => EOSB_RULESETS.filter(r => !endDate || r.from <= endDate).sort((a, b) => b.from.localeCompare(a.from))[0] || EOSB_RULESETS[0];

/** أسباب انتهاء الخدمة: basis = full كاملة | resign نسبة م85 | none لا شيء | art87 كاملة بشرط المدة.
 *  legal = نص التحفظ الذي يظهر في التفصيل (يحتاج قرار المالك / مراجعة نظامية). */
export const EOSB_REASONS = [
  { key: 'termination', ar: 'إنهاء من صاحب العمل (لغير أسباب المادة 80)', en: 'Termination by employer (not under Art. 80)', art: '84', basis: 'full',
    legal: 'التعويض عن الإنهاء لسبب غير مشروع (م77) حق مستقل لا يدخل في المكافأة — يُحسب خارج هذا النموذج' },
  { key: 'expiry', ar: 'انتهاء مدة العقد المحدد المدة', en: 'Fixed-term contract expiry', art: '84 · 74', basis: 'full', legal: '' },
  { key: 'mutual', ar: 'اتفاق الطرفين على الإنهاء', en: 'Mutual agreement', art: '84 · 74', basis: 'full',
    legal: 'قرار المالك (2026-11-29): كاملة ما لم ينص اتفاق الإنهاء على مبلغ آخر — يُدخل المبلغ المتفق عليه مع مرجع المستند فيحل محل المحسوب', agreed: true },
  { key: 'retirement', ar: 'بلوغ سن التقاعد', en: 'Retirement age', art: '84 · 74', basis: 'full', legal: '' },
  { key: 'death', ar: 'وفاة العامل أو عجزه الكلي', en: 'Death or total disability', art: '84 · 79', basis: 'full', legal: 'يحتاج تأكيد نظامي' },
  { key: 'resignation', ar: 'استقالة العامل', en: 'Resignation', art: '85', basis: 'resign', legal: '' },
  { key: 'art81', ar: 'ترك العامل العمل لإخلال صاحب العمل (المادة 81)', en: 'Worker leaves due to employer breach (Art. 81)', art: '81', basis: 'full', legal: '' },
  { key: 'force', ar: 'ترك العمل لقوة قاهرة خارجة عن إرادة العامل (المادة 87)', en: 'Leaving due to force majeure (Art. 87)', art: '87', basis: 'full', legal: '' },
  { key: 'marriage', ar: 'العاملة خلال 6 أشهر من عقد زواجها (المادة 87)', en: 'Female worker within 6 months of marriage (Art. 87)', art: '87', basis: 'art87', ev: 'marriageMonths', legal: '' },
  { key: 'childbirth', ar: 'العاملة خلال 3 أشهر من وضعها (المادة 87)', en: 'Female worker within 3 months of childbirth (Art. 87)', art: '87', basis: 'art87', ev: 'childbirthMonths', legal: '' },
  { key: 'art80', ar: 'فصل لأحد أسباب المادة 80', en: 'Dismissal under Art. 80', art: '80', basis: 'none', legal: 'يشترط ثبوت السبب وإتاحة فرصة الاعتراض للعامل — يحتاج مراجعة نظامية للقرار' },
  { key: 'probation', ar: 'إنهاء خلال فترة التجربة', en: 'Termination during probation', art: '54', basis: 'none', legal: 'م54: «لا يستحق العامل مكافأة نهاية الخدمة عن ذلك» (الإنهاء خلال فترة التجربة) — مطابقة النص الرسمي v56.228' },
];
const REASON_IX = Object.fromEntries(EOSB_REASONS.map(r => [r.key, r]));
export const eosbReason = (k) => REASON_IX[k] || REASON_IX.termination;

/** مكوّنات الأجر (م2 «الأجر الفعلي») — الأساسي إلزامي، والبقية قابلة للضبط (الافتراضي: كلها، كالحساب القائم) */
export const EOSB_WAGE_PARTS = [
  { k: 'baseSalary', ar: 'الأجر الأساسي', en: 'Basic salary', fixed: true },
  { k: 'housingAllowance', ar: 'بدل السكن', en: 'Housing allowance' },
  { k: 'transportAllowance', ar: 'بدل النقل', en: 'Transport allowance' },
  { k: 'otherAllowance', ar: 'بدلات أخرى', en: 'Other allowances' },
];
export const EOSB_METHODS = [
  { k: 'calendar', ar: 'تقويمي دقيق: سنوات كاملة بالذكرى السنوية + أيام السنة الجارية ÷ طولها (365 أو 366)', en: 'Exact calendar: full anniversary years + current-year days ÷ its length (365/366)' },
  { k: 'days365', ar: 'أيام الخدمة ÷ 365', en: 'Service days ÷ 365' },
];

/** إعداد المنشأة مطبَّعًا (org.eosCfg) — غياب الحقل = القيم الافتراضية والمخصص بالحساب القديم */
export function eosbCfg(org) {
  const c = (org && org.eosCfg) || {};
  const parts = Array.isArray(c.wageParts) ? EOSB_WAGE_PARTS.filter(p => p.fixed || c.wageParts.includes(p.k)).map(p => p.k) : EOSB_WAGE_PARTS.map(p => p.k);
  const g = Number(c.unpaidGrace);
  return { prov81: c.prov81 === true, method: c.method === 'days365' ? 'days365' : 'calendar', unpaidExclude: c.unpaidExclude !== false,
    unpaidGrace: c.unpaidGrace != null && c.unpaidGrace !== '' && isFinite(g) && g >= 0 ? Math.floor(g) : null, wageParts: parts };
}

/** الأجر الأخير ومكوّناته — variable: متوسط العمولات/الأجر المتغير المنتظم (يُدخل يدويًا) */
export function eosbWage(e, cfg, variable) {
  const C = cfg || eosbCfg(null);
  const parts = EOSB_WAGE_PARTS.filter(p => C.wageParts.includes(p.k)).map(p => ({ k: p.k, ar: p.ar, en: p.en, amt: r2(Number((e || {})[p.k]) || 0) }));
  const v = r2(Number(variable) || 0); if (v > 0) parts.push({ k: 'variable', ar: 'متوسط العمولات/الأجر المتغير المنتظم', en: 'Average commission/regular variable pay', amt: v });
  return { parts, total: r2(parts.reduce((a, p) => a + p.amt, 0)) };
}

/** أيام الإجازة بلا أجر المستبعدة من الخدمة (م116): ما زاد على أول grace يومًا من كل إجازة، داخل [hire, end].
 *  v56.81 (المجلس): الإجازات المتصلة أو المتلاصقة (تبدأ التالية في اليوم التالي لنهاية السابقة أو قبله) تُدمج إجازةً واحدة قبل تطبيق الحد،
 *  فلا يُتجاوز الحد بتقسيم الإجازة إلى طلبات (15 + 16 متصلة ⇒ 31 يومًا ⇒ يُستبعد 11). */
export function eosbUnpaidExcluded(ops, empId, hire, end, grace) {
  const L = ((ops && ops.leaveRequests) || []).filter(r => r && r.employeeId === empId && r.status === 'approved' && r.type === 'unpaid' && okD(r.from) && okD(r.to) && r.to >= r.from)
    .map(r => ({ ids: [r.id || ''], from: r.from, to: r.to })).sort((a, b) => a.from.localeCompare(b.from));
  const M = []; L.forEach(r => { const p = M[M.length - 1]; if (p && r.from <= eosbAddDays(p.to, 1)) { if (r.to > p.to) p.to = r.to; p.ids.push(...r.ids); } else M.push({ ...r, ids: [...r.ids] }); });
  let n = 0; const out = [];
  M.forEach(r => { const s0 = eosbAddDays(r.from, grace); const a = s0 > hire ? s0 : hire, b = r.to < end ? r.to : end;
    if (b < a) return; const d = eosbDiffDays(a, b) + 1; n += d; out.push({ id: r.ids.join('+'), from: r.from, to: r.to, excluded: d }); });
  return { days: n, list: out };
}
/** مدة الخدمة من تاريخ التعيين حتى آخر يوم خدمة (شاملًا) بعد استبعاد excluded يومًا */
export function eosbService(hire, end, excluded, method) {
  if (!okD(hire) || !okD(end)) return { err: 'تاريخ التعيين أو انتهاء الخدمة غير صحيح' };
  if (end < hire) return { err: 'تاريخ انتهاء الخدمة قبل تاريخ التعيين' };
  const endX = eosbAddDays(end, 1); const gross = eosbDiffDays(hire, endX);
  const ex = Math.min(gross, Math.max(0, Math.floor(Number(excluded) || 0))); const days = gross - ex;
  const start = eosbAddDays(hire, ex);   // الاستبعاد يؤخّر بداية الاحتساب بقدره (يكافئ طرحه من المدة)
  let y = 0; while (addYears(start, y + 1) <= endX) y++;
  const anniv = addYears(start, y), next = addYears(start, y + 1);
  const remDays = eosbDiffDays(anniv, endX), yearLen = eosbDiffDays(anniv, next);
  // العرض (س/ش/ي): المرساة اليوم السابق لبداية الاحتساب؛ الشهر يكتمل في اليوم نفسه من الشهر التالي، وإن لم يوجد ففي آخر الشهر،
  // وإن كانت المرساة آخر شهرها فالاكتمال آخر كل شهر (1 فبراير ← 28 فبراير شهر؛ 31 يناير ← 2 مارس = شهر ويومان). السنوات والنسبة بالأيام لا تتأثر.
  const A = eosbAddDays(start, -1), Am = A.split('-').map(Number), eomA = Am[2] === lastDay(Am[0], Am[1]);
  const addM = (k) => { const y0 = Am[0], m0 = Am[1] - 1 + k; const yy = y0 + Math.floor(m0 / 12), mm = (m0 % 12 + 12) % 12 + 1; const ld = lastDay(yy, mm); return iso(Date.UTC(yy, mm - 1, eomA ? ld : Math.min(Am[2], ld))); };
  let M = 0; while (addM(M + 1) <= end) M++;
  const m = M % 12, d = eosbDiffDays(addM(M), end), yDisp = Math.floor(M / 12);
  const years = method === 'days365' ? days / 365 : y + remDays / yearLen;
  return { grossDays: gross, excludedDays: ex, days, y, m, d, yDisp, remDays, yearLen, years };
}
const fracOf = (rs, years) => { for (const t of rs.resign) { if (t.lt != null ? years < t.lt - 1e-9 : t.lte != null ? years <= t.lte + 1e-9 : true) return t.f; } return 1; };
/** المكافأة الكاملة (م84) لعدد سنوات بأجر شهري — كل جزء مقرَّب للهللة */
export function eosbFull(wage, years, rs) {
  const R = rs || EOSB_RULESETS[0]; let left = Math.max(0, years), prev = 0; const tiers = [];
  R.tiers.forEach(t => { const cap = t.upTo == null ? Infinity : t.upTo - prev; const yrs = Math.min(left, cap); left -= yrs; prev = t.upTo == null ? prev : t.upTo;
    tiers.push({ years: yrs, months: t.months, art: t.art, amt: r2(wage * t.months * yrs) }); });
  return { tiers, full: r2(tiers.reduce((a, t) => a + t.amt, 0)) };
}

/** التفصيل الكامل للتسوية — مصدر واحد للعرض والطباعة والقيد.
 *  a = { emp, endDate, reason, eventDate, leaveDays, variablePay, deductions:[{ar, amt}], ops, cfg } */
export function eosbCalc(a) {
  const e = (a && a.emp) || {}; const C = a.cfg || eosbCfg(null); const flags = [];
  const R = eosbReason(a.reason); const rs = eosbRuleset(a.endDate);
  const base = { ok: false, ver: EOSB_VER, reason: { key: R.key, ar: R.ar, en: R.en, art: R.art, basis: R.basis }, rule: { id: rs.id, ar: rs.ar, verified: rs.verified }, method: C.method };
  if (!okD(e.hireDate)) return { ...base, err: 'أضف تاريخ التعيين للموظف أولًا' };
  const grace = C.unpaidGrace != null ? C.unpaidGrace : rs.unpaidGrace;
  const ux = C.unpaidExclude && okD(a.endDate) ? eosbUnpaidExcluded(a.ops, e.id, e.hireDate, a.endDate, grace) : { days: 0, list: [] };
  const S = eosbService(e.hireDate, a.endDate, ux.days, C.method); if (S.err) return { ...base, err: S.err };
  const W = eosbWage(e, C, a.variablePay);
  const F = eosbFull(W.total, S.years, rs);
  let frac = 1, basisNote = '';
  if (R.basis === 'none') frac = 0;
  else if (R.basis === 'resign') frac = fracOf(rs, S.years);
  else if (R.basis === 'art87') {
    const mo = rs.art87[R.ev]; const ok = okD(a.eventDate) && a.eventDate <= a.endDate && a.endDate <= addMonths(a.eventDate, mo);
    if (ok) frac = 1; else { frac = fracOf(rs, S.years); basisNote = 'لم يثبت الإنهاء خلال ' + mo + ' أشهر من التاريخ المذكور — حُسبت كاستقالة (م85)'; flags.push(basisNote); }
  }
  const computed = r2(F.full * frac);
  // v56.81 (قرار المالك): اتفاق الطرفين — المبلغ المتفق عليه مع مرجع مستند الاتفاق يحل محل المحسوب (والمحسوب يبقى ظاهرًا للمقارنة)
  const ag = a.agreed || {}; const agAmt = r2(Math.max(0, Number(ag.amt) || 0)), agRef = String(ag.ref || '').trim().slice(0, 80);
  const agreedOn = !!R.agreed && ag.amt != null && ag.amt !== '' && isFinite(Number(ag.amt)) && agRef.length > 0;
  if (R.agreed && ag.amt != null && ag.amt !== '' && !agRef) flags.push('المبلغ المتفق عليه لا يُعتمد بلا مرجع مستند الاتفاق — حُسبت المكافأة النظامية');
  if (agreedOn && agAmt < computed) flags.push('المبلغ المتفق عليه أقل من المكافأة النظامية المحسوبة — قد يخالف م8 (بطلان الشرط الأقل نفعًا للعامل)؛ يحتاج مراجعة نظامية');
  const statutory = agreedOn ? agAmt : computed;
  const leaveDays = Math.max(0, Number(a.leaveDays) || 0);
  const grossWage = r2(['baseSalary', 'housingAllowance', 'transportAllowance', 'otherAllowance'].reduce((s, k) => s + (Number(e[k]) || 0), 0));
  const leaveDaily = r2(grossWage / rs.leaveDayDiv), leavePay = r2(leaveDays * grossWage / rs.leaveDayDiv);
  const deductions = (a.deductions || []).map(x => ({ ar: String((x && x.ar) || 'خصم'), amt: r2(Math.max(0, Number(x && x.amt) || 0)) })).filter(x => x.amt > 0);
  const dedTot = r2(deductions.reduce((s, x) => s + x.amt, 0));
  const otherDues = leavePay > 0 ? [{ k: 'leave', ar: 'بدل رصيد الإجازة غير المستخدم (م111)', en: 'Unused leave balance (Art. 111)', days: leaveDays, daily: leaveDaily, amt: leavePay }] : [];
  const dues = r2(statutory + leavePay), net = r2(dues - dedTot);
  if (!rs.verified) flags.push('جدول القواعد يحتاج تحققًا نظاميًا من النص الرسمي النافذ لنظام العمل');
  if (R.legal) flags.push(R.legal);
  if (C.method !== 'calendar') flags.push('طريقة احتساب أجزاء السنة: أيام الخدمة ÷ 365 (اختيار المنشأة)');
  if (S.excludedDays > 0) flags.push('استُبعد ' + S.excludedDays + ' يومًا من الخدمة (إجازة بلا أجر فيما زاد على ' + grace + ' يومًا — م116) — يحتاج تأكيدًا ما لم يُتفق على غيره');
  if (W.parts.some(p => p.k === 'variable')) flags.push('العمولات/الأجر المتغير أُدخل يدويًا — أساس متوسطه يحتاج تأكيدًا نظاميًا');
  if (C.wageParts.length < EOSB_WAGE_PARTS.length) flags.push('بعض البدلات مستبعدة من أساس الأجر بإعداد المنشأة — يخالف الافتراضي (م2 الأجر الفعلي) ويحتاج تأكيدًا');
  if (dedTot > 0) flags.push('الخصومات من المستحقات (م92) تحتاج سندًا نظاميًا ومستندًا لكل بند');
  if (R.basis === 'resign' && frac > 0 && frac < 1) flags.push('م85 تشترط سنوات خدمة متتالية');
  return { ...base, ok: true, hireDate: e.hireDate, endDate: a.endDate, eventDate: a.eventDate || '', service: S, unpaid: ux,
    wage: W.total, wageParts: W.parts, tiers: F.tiers, first5: F.tiers[0] ? F.tiers[0].amt : 0, after5: r2(F.tiers.slice(1).reduce((s, t) => s + t.amt, 0)),
    full: F.full, frac, fracTxt: frac === 1 ? 'كاملة' : frac === 0 ? 'لا شيء' : Math.abs(frac - 1 / 3) < 1e-9 ? 'الثلث' : Math.abs(frac - 2 / 3) < 1e-9 ? 'الثلثان' : String(frac),
    basisNote, computed, agreed: agreedOn ? { amt: agAmt, ref: agRef } : null, statutory, otherDues, leaveDays, leavePay, deductions, dedTot, dues, net, flags };
}

/** المخصص المطلوب (أساس الاستحقاق الكامل — م84) لموظف في تاريخ D بالمحرك نفسه، والخدمة تتوقف عند تاريخ انتهائها */
export function eosbProvisionAt(e, D, cfg, ops) {
  if (!e || !okD(e.hireDate) || !okD(D) || e.hireDate > D) return 0;
  const end = (e.isActive === false && okD(e.endDate) && e.endDate < D) ? e.endDate : D;
  const c = eosbCalc({ emp: e, endDate: end, reason: 'termination', ops, cfg });
  return c.ok ? c.full : 0;
}

/** نص المدة للعرض: «س سنة و ش شهر و ي يوم» */
export const eosbYmdTxt = (S) => !S ? '—' : [(S.yDisp != null ? S.yDisp : S.y) + ' سنة', S.m ? S.m + ' شهر' : '', S.d ? S.d + ' يوم' : ''].filter(Boolean).join(' و');
