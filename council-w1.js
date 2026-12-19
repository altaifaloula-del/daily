/* v56.368 — قرارات المجلس (الموجة 1، مطفأة افتراضيًا):
   (أ) POS-01 / INV-07 — مرتجع نقطة البيع يعود للمخزون (org.posCfg.retStock).
       عند التفعيل يُسأل الكاشير عن حالة المرتجع، والافتراضي «يعود للمخزون»؛ «تالف» يبقى هدرًا كما كان.
       الحالة تُخزَّن على المرتجع نفسه (r.cond) فلا يتغير أثر مرتجع سابق إن أُطفئ المفتاح أو شُغّل لاحقًا:
       المرتجع القديم بلا cond يبقى هدرًا حرفيًا.
   (ب) INV-01 — سند التوريد اليدوي لا يُقيَّد دائنًا على رأس المال 3101 (org.purchaseCfg.manIn = { acc, from }).
       من تاريخ السريان فقط، وللحركات غير الافتتاحية فقط: الدائن حساب التسوية الذي يختاره المالك.
       الرصيد الافتتاحي يبقى على 3101، وما قبل تاريخ السريان لا يتغير. */

// 2105 «بضاعة مستلمة لم تُفوتر» استُبعد بعد المراجعة: الحركة اليدوية بلا grnRef فلا تُقفله فاتورة المورد (تكرار المخزون)
export const MANIN_ACCS = { '5503': 'فروقات جرد وتحويلات المخزون' };
export const MANIN_DEFAULT_ACC = '5503';

const ymd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '';

/** إعداد التوريد اليدوي — فارغ = مطفأ (السلوك القديم 3101 حرفيًا) */
export function manInCfg(org) {
  const c = ((org && org.purchaseCfg) || {}).manIn || {};
  const acc = MANIN_ACCS[c.acc] ? c.acc : '', from = ymd(c.from);
  return { on: !!(acc && from), acc, from };
}

/** حركة رصيد افتتاحي؟ السند الافتتاحي والاستيراد يحملان opening منذ هذا الإصدار.
    الملاحظة «رصيد افتتاحي» تُقبل للحركات المحفوظة قبله فقط (استيراد قديم)، فلا يكفي كتابتها في ملاحظة سند جديد */
export const MANIN_REL_AT = '2026-12-20';
export const isOpeningMove = (m) => !!(m && (m.opening === true || (/^رصيد افتتاحي/.test(String(m.note || '')) && String(m.at || '') < MANIN_REL_AT)));

/** الحساب الدائن لحركة «وارد» يدوية في الجرد المستمر */
export function manInCreditAcc(org, m, date) {
  const c = manInCfg(org); const d = ymd(String(date || '').slice(0, 10));
  if (!c.on || !d || d < c.from || isOpeningMove(m)) return '3101';
  return c.acc;
}

/** تاريخ السريان المقترح: أول الشهر الحالي، ولا يُقبل تاريخ داخل فترة مقفلة (يفحصه النموذج بـ periodLocked) */
export const manInFromDefault = (todayStr) => String(todayStr || '').slice(0, 7) + '-01';

export const posRetStockOn = (org) => (((org && org.posCfg) || {}).retStock) === true;
export const POS_RET_COND = { stock: 'يعود للمخزون (سليم)', damaged: 'تالف — يُسجَّل هدرًا' };

/** الحالة الافتراضية في نافذة المرتجع: «يعود للمخزون» (قرار المالك)، إلا فرعًا نشاطه «مطعم» صراحةً (org.actCfg مفعّل) فـ«تالف»:
    الطبق المطبوخ لا يعود مواد خام */
export const posRetCondDefault = (retail) => retail ? 'stock' : 'damaged';

/** هل يُسجَّل مرتجع نقطة البيع هدرًا؟ فقط ما عُلِّم صراحة «يعود للمخزون» يُستثنى */
export const posRetIsWaste = (r) => !(r && r.cond === 'stock');
