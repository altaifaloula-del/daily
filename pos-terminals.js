/**
 * v56.279 — نقطة البيع للمعارض، المرحلة 3 (قرار المالك 2026-12-15: «تزويد الشبكة اجعل اكثر من خيار متاح للتسجيل»).
 * سجل أجهزة الشبكة (مدى/بطاقات) لكل فرع من أكثر من مزوّد. معطّل افتراضيًا (org.posCfg.terminals).
 * المصدر الواحد: org.cardTerminals [{ tid, branchId, prov?, provName?, label?, active? }] — هو نفسه الذي تستعمله تسوية الشبكة
 * (CardRecon) لإسناد رقم الجهاز إلى الفرع، فالحقول الجديدة إضافة فقط ولا تغيّر التسوية.
 * هذه المرحلة تسجّل الجهاز والمزوّد على كل دفعة شبكة؛ إرسال المبلغ آليًا إلى الجهاز يحتاج وثائق كل مزوّد ومفاتيحه (مرحلة لاحقة).
 * لا أسرار هنا: رقم الجهاز (TID) مطبوع على إيصال الجهاز نفسه.
 */

/** قائمة المزوّدين القابلة للتوسعة — «مزوّد آخر» يأخذ اسمًا حرًّا. الترتيب: شركات الأجهزة ثم البنوك ثم بوابات الدفع */
export const POS_TERM_PROVIDERS = [
  { k: 'geidea', n: 'جيديا (Geidea)' },
  { k: 'neoleap', n: 'نيوليب (NeoLeap)' },
  { k: 'nearpay', n: 'نيرباي (NearPay)' },
  { k: 'surepay', n: 'شورباي (Surepay)' },
  { k: 'rajhi', n: 'مصرف الراجحي' },
  { k: 'snb', n: 'البنك الأهلي السعودي' },
  { k: 'riyad', n: 'بنك الرياض' },
  { k: 'sab', n: 'البنك السعودي الأول (ساب)' },
  { k: 'alinma', n: 'مصرف الإنماء' },
  { k: 'albilad', n: 'بنك البلاد' },
  { k: 'aljazira', n: 'بنك الجزيرة' },
  { k: 'anb', n: 'البنك العربي الوطني' },
  { k: 'bsf', n: 'البنك السعودي الفرنسي' },
  { k: 'saib', n: 'البنك السعودي للاستثمار' },
  { k: 'hyperpay', n: 'هايبرباي (HyperPay)' },
  { k: 'moyasar', n: 'ميسر (Moyasar)' },
  { k: 'tap', n: 'تاب (Tap)' },
  { k: 'other', n: 'مزوّد آخر' },
];

export const posTermOn = (org) => !!((org || {}).posCfg || {}).terminals;

/** اسم المزوّد للعرض والطباعة */
export const posTermProvName = (t) => {
  if (!t) return '';
  if (t.prov === 'other') return String(t.provName || '').trim() || 'مزوّد آخر';
  const p = POS_TERM_PROVIDERS.find(x => x.k === t.prov);
  return p ? p.n : '';
};

/** أجهزة الفرع الفعّالة (المسجّل لها مزوّد أو لا) */
export const posBranchTerms = (org, branchId) =>
  ((org || {}).cardTerminals || []).filter(t => t && t.tid && t.branchId === branchId && t.active !== false);

const tidNorm = (v) => String(v == null ? '' : v).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0)).replace(/\s+/g, '').toUpperCase();
export const posTermTid = tidNorm;

/** فحص سجل الأجهزة قبل الحفظ ⇒ '' أو سبب الرفض */
export function posTermsErr(list) {
  const seen = new Set();
  for (const t of list || []) {
    const tid = tidNorm(t && t.tid);
    if (!tid) return 'اكتب رقم الجهاز (TID) كما يظهر على إيصال الجهاز';
    if (!/^[A-Z0-9-]{4,24}$/.test(tid)) return 'رقم الجهاز «' + tid + '» من 4 إلى 24 حرفًا أو رقمًا';
    if (seen.has(tid)) return 'رقم الجهاز «' + tid + '» مكرر';
    seen.add(tid);
    if (!t.branchId) return 'اختر فرع الجهاز ' + tid;
    if (!t.prov || !POS_TERM_PROVIDERS.some(p => p.k === t.prov)) return 'اختر مزوّد الجهاز ' + tid;
    if (t.prov === 'other' && !String(t.provName || '').trim()) return 'اكتب اسم المزوّد للجهاز ' + tid;
  }
  return '';
}

/** حقول الدفعة: رقم الجهاز والمزوّد واسمه (تُحفظ على الدفعة وتدخل بصمة الفاتورة) */
export const posTermPayFields = (t) => (t && t.tid ? { tid: String(t.tid), ...(t.prov ? { prov: t.prov, provName: posTermProvName(t) } : {}) } : {});

/** هل الدفعة دفعة شبكة؟ (الشبكة العامة أو طريقة دفع مخصّصة نوعها شبكة) */
export const posIsCardPart = (x) => !!x && x.m === 'card';

/** يعبّئ الجهاز تلقائيًا إن كان للفرع جهاز واحد، ويرفض دفعة شبكة بلا جهاز إن كان للفرع أكثر من جهاز ⇒ { parts, err } */
export function posTermApply(org, branchId, parts) {
  if (!posTermOn(org)) return { parts, err: '' };
  const terms = posBranchTerms(org, branchId);
  if (!terms.length) return { parts, err: '' };
  let err = '';
  const out = (parts || []).map(x => {
    if (!posIsCardPart(x)) return x;
    const t = terms.find(z => String(z.tid) === String(x.tid || '')) || (terms.length === 1 ? terms[0] : null);
    if (!t) { err = err || 'اختر جهاز الشبكة الذي دُفع عليه'; return x; }
    return { ...x, ...posTermPayFields(t) };
  });
  return { parts: out, err };
}

/** ما يصل أجهزة الفروع: الأجهزة الفعّالة بلا ملاحظات — فقط عند التفعيل */
export const posDirTerms = (org) => posTermOn(org)
  ? { cardTerminals: ((org || {}).cardTerminals || []).filter(t => t && t.tid && t.active !== false).map(t => ({ tid: String(t.tid), branchId: t.branchId || '', ...(t.prov ? { prov: t.prov } : {}), ...(t.prov === 'other' && t.provName ? { provName: String(t.provName) } : {}), ...(t.label ? { label: String(t.label) } : {}) })) }
  : {};

/** مجاميع الشبكة لكل جهاز (للمطابقة مع تقرير المزوّد) — الفواتير المدفوعة والمرتجعات بالسالب */
export function posTermTotals(orders) {
  const T = {};
  (orders || []).forEach(o => {
    if (!o || o.status === 'void') return;
    (o.payments || []).forEach(p => {
      if (!posIsCardPart(p)) return;
      const k = p.tid ? String(p.tid) : '';
      const r = T[k] || (T[k] = { tid: k, provName: p.provName || '', n: 0, amount: 0 });
      r.n += 1; r.amount = Math.round((r.amount + (Number(p.amount) || 0)) * 100) / 100;
      if (!r.provName && p.provName) r.provName = p.provName;
    });
  });
  return Object.values(T).sort((a, b) => (a.tid === '' ? 1 : 0) - (b.tid === '' ? 1 : 0) || a.tid.localeCompare(b.tid));
}
