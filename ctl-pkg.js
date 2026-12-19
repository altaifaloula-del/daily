/* v56.369 — قرار المجلس 1: «حزمة الضوابط الموصى بها» بتاريخ سريان (org.ctlPkg، مطفأة افتراضيًا).
   لا تضيف ضابطًا جديدًا: تجمع ضوابط مبنية ومختبرة ومطفأة في بطاقة واحدة، وتكتب كل مفتاح بالشكل نفسه الذي تكتبه بطاقته اليوم.
   • الجدولة: org.ctlPkg = { from, keys, at, by } — لا يتغير أي سلوك بها. قبل التاريخ لا يُطبَّق شيء.
   • التطبيق: من تاريخ السريان فما بعده، بضغطة مسؤول النظام وتأكيده. لا يُطبَّق تلقائيًا ولا يُطفئ ضابطًا مفعّلًا.
   • المستبعد عمدًا: ما يغيّر أرقامًا سابقة (finStrict، coaV2)، وما يحتاج ترحيل بيانات أو الخادم (loyPii، loyMem، finRecords) —
     تُعرض حالتها فقط ولها خطواتها في بطاقاتها. */

const ymd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '';
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
const nextDay = (d) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
const openRange = (o, k) => ((obj(o[k]).ranges) || []).find(r => r && !r.to);

/** بنود الحزمة بالترتيب. on(org) ⇒ مفعّل اليوم. apply(org, ctx) ⇒ المنشأة بعد التفعيل (لا يمس غيره). */
export const CTL_PKG = [
  { k: 'cvAppr', need2: true, t: 'اعتماد سندات الصرف', what: 'سند الصرف الجديد ينتظر اعتماد غير منشئه قبل أن يُقيَّد أو يسدد.', dated: true,
    on: (o) => !!openRange(o, 'cvAppr'),
    apply: (o, c) => { const R = (obj(o.cvAppr).ranges) || []; const lastTo = R.reduce((a, r) => (r && r.to && r.to > a ? r.to : a), '');
      return { ...o, cvAppr: { ...obj(o.cvAppr), ranges: [...R, { from: lastTo && lastTo >= c.from ? nextDay(lastTo) : c.from, at: c.at, pkg: true }] } }; } },
  { k: 'sodSupPay', need2: true, t: 'فصل المهام: سداد الموردين', what: 'من سجّل فاتورة المورد لا يسددها، ولا سداد عند إنشاء الفاتورة.',
    on: (o) => obj(o.sodCtl).supPay === true, apply: (o, c) => ({ ...o, sodCtl: { ...obj(o.sodCtl), supPay: true, at: c.at, by: c.by } }) },
  { k: 'sodPayroll', need2: true, t: 'فصل المهام: الرواتب', what: 'من رحّل استحقاق الرواتب لا يسجل دفعها.',
    on: (o) => obj(o.sodCtl).payroll === true, apply: (o, c) => ({ ...o, sodCtl: { ...obj(o.sodCtl), payroll: true, at: c.at, by: c.by } }) },
  { k: 'sodJeFuture', t: 'منع القيود بتاريخ مستقبلي', what: 'لا قيد يدوي بتاريخ بعد نهاية الشهر الحالي.',
    on: (o) => obj(o.sodCtl).jeFuture === true, apply: (o, c) => ({ ...o, sodCtl: { ...obj(o.sodCtl), jeFuture: true, at: c.at, by: c.by } }) },
  { k: 'icCtl', need2: true, t: 'قيود مسؤول النظام تمر بالاعتماد', what: 'مسؤول النظام لا يرحّل قيدًا أو سندًا مباشرة، مع تنبيه منح الأدوار الحساسة ومراجعة الصلاحيات.',
    on: (o) => obj(o.icCtl).on === true, apply: (o, c) => ({ ...o, icCtl: { ...obj(o.icCtl), on: true, at: c.at } }) },
  { k: 'jeCtl', t: 'ضوابط القيود اليدوية', what: 'رقم ثابت لكل قيد جديد، وبيان إلزامي، وسبب وتاريخ للعكس.',
    on: (o) => obj(o.jeCtl).on === true, apply: (o) => ({ ...o, jeCtl: { ...obj(o.jeCtl), on: true } }) },
  { k: 'closeList', t: 'قائمة مهام الإقفال الشهري', what: 'من شهر التطبيق: لا يُقفل شهر حتى تنجح الفحوص الآلية ويعتمد المهام غير منفذها. الأشهر السابقة لا تُفحص.', dated: true,
    on: (o) => obj(o.closeList).on === true, apply: (o, c) => ({ ...o, closeList: { ...obj(o.closeList), on: true, from: obj(o.closeList).from || c.from.slice(0, 7) } }) },
];
export const CTL_PKG_KEYS = CTL_PKG.map(x => x.k);

/** ضوابط مرتبطة لا تطبّقها الحزمة (تُعرض حالتها مع سبب الاستبعاد) */
export const CTL_PKG_SEPARATE = [
  { k: 'loyPii', t: 'حماية بيانات عملاء الولاء', why: 'تحتاج نقل الأسماء على مراحل من بطاقتها في صيانة النظام', on: (o) => obj(o.loyPii).on === true },
  { k: 'loyMem', t: 'سجلات الولاء المحمية على الخادم', why: 'تحتاج سجلات نقطة البيع المحمية أولًا', on: (o) => obj(o.loyMem).on === true },
  { k: 'vatLockV2', t: 'حماية إقرارات الضريبة المقدَّمة', why: 'تنقل فروق كل الإقرارات السابقة ورصيدها الدائن إلى الإقرار القادم، فتحتاج مراجعة قبلها', on: (o) => obj(o.vatLockV2).on === true },
  { k: 'finRecords', t: 'القيود والفواتير في السجلات المحمية', why: 'قرار المجلس 2، له خطواته ومطابقته', on: (o) => obj(o.finRecords).on === true },
];

export const ctlPkgCfg = (org) => { const c = obj(org && org.ctlPkg); const from = ymd(c.from);
  return { on: !!from, from, keys: (Array.isArray(c.keys) ? c.keys : CTL_PKG_KEYS).filter(k => CTL_PKG_KEYS.includes(k)), appliedAt: c.appliedAt || '' }; };

/** الحالة لكل بند */
export const ctlPkgRows = (org) => CTL_PKG.map(x => ({ k: x.k, t: x.t, what: x.what, on: !!x.on(org || {}) }));

/** تاريخ السريان الافتراضي: أول الشهر القادم */
export function ctlPkgDefaultFrom(todayStr) {
  const [y, m] = String(todayStr).slice(0, 7).split('-').map(Number);
  return m === 12 ? (y + 1) + '-01-01' : y + '-' + String(m + 1).padStart(2, '0') + '-01';
}

/** فحص الجدولة: تاريخ صالح، لا يسبق اليوم، ولا يقع في فترة مقفلة، وبند واحد على الأقل */
export function ctlPkgScheduleErr(from, keys, todayStr, lockedTo) {
  if (!ymd(from)) return 'اختر تاريخ السريان';
  if (from < String(todayStr).slice(0, 10)) return 'تاريخ السريان لا يسبق اليوم';
  if (lockedTo && from.slice(0, lockedTo.length) <= lockedTo) return 'تاريخ السريان داخل فترة مقفلة (حتى ' + lockedTo + ')';
  if (!(keys || []).some(k => CTL_PKG_KEYS.includes(k))) return 'اختر ضابطًا واحدًا على الأقل';
  return '';
}

/** هل حان موعد التطبيق؟ */
export const ctlPkgDue = (org, todayStr) => { const c = ctlPkgCfg(org); return c.on && !c.appliedAt && String(todayStr).slice(0, 10) >= c.from; };

/** خطة التطبيق: ما سيُفعَّل وما هو مفعّل أصلًا وما يُؤجَّل. لا يُطفئ شيئًا.
   approvers = عدد المستخدمين الآخرين القادرين على الاعتماد. بلا معتمد ثانٍ تُستبعد ضوابط «الشخص الثاني» (need2):
   تفعيلها يوقف الترحيل والسداد كله (لا أحد يعتمد)، فتُذكر في held ولا تُكتب. */
export function ctlPkgPlan(org, approvers) {
  const c = ctlPkgCfg(org); const solo = !(Number(approvers) > 0);
  const pick = CTL_PKG.filter(x => c.keys.includes(x.k));
  const off = pick.filter(x => !x.on(org || {}));
  return { add: off.filter(x => !(solo && x.need2)).map(x => x.k), held: off.filter(x => solo && x.need2).map(x => x.k), already: pick.filter(x => x.on(org || {})).map(x => x.k) };
}

/** تطبيق الحزمة (دالة نقية): يرفض قبل التاريخ أو بعد التطبيق، ويعيد المنشأة الجديدة وما فُعِّل */
export function ctlPkgApply(org, ctx) {
  const c = ctlPkgCfg(org); const td = String(ctx.today).slice(0, 10);
  if (!c.on) return { err: 'لا حزمة مجدولة' };
  if (c.appliedAt) return { err: 'طُبّقت الحزمة من قبل' };
  if (td < c.from) return { err: 'لم يحن تاريخ السريان (' + c.from + ')' };
  const { add, already, held } = ctlPkgPlan(org, ctx.approvers);
  if (!add.length) return { err: held.length ? 'لا معتمد ثانٍ: ضوابط الحزمة المختارة تحتاج مستخدمًا آخر يعتمد (محاسب أو إدارة مالية أو مسؤول)' : 'كل ضوابط الحزمة مفعّلة أصلًا' };
  // البنود المؤرخة تسري من اليوم (لا تاريخ ماضٍ: اعتماد السندات يرفض البدء قبل اليوم)
  const cx = { from: td, at: ctx.at, by: ctx.by };
  let o = { ...org };
  CTL_PKG.filter(x => add.includes(x.k)).forEach(x => { o = x.apply(o, cx); });
  o.ctlPkg = { ...obj(org.ctlPkg), appliedAt: ctx.at, appliedBy: ctx.by, applied: add, ...(held.length ? { held } : {}) };
  return { org: o, add, already, held };
}
