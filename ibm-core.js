/* v56.85 — تحسينات الإدارة المتكاملة (IBM) الدفعة 0 (قرار المالك 2026-11-30 على docs/enhancement/IBM_PHASE1_AUDIT.md).
   دوال نقية بلا React ولا تخزين — تُختبر في Node (tests/ibm-b0-85.test.mjs):
   (1) تطبيع الجوال السعودي الموحّد. الصيغة القانونية = 9 أرقام تبدأ بـ 5 («5XXXXXXXX») — هي مفتاح أعضاء الولاء في rms8_loy اليوم
       (loyPost: members[t.phone] حيث t.phone = normPhone(...) في نقطة البيع) فتبقى المفاتيح القائمة مطابقة بلا ترحيل.
   (2) الجنسية غير المحدّدة في الرواتب: تنبيه دائم + منع ترحيل الاستحقاق بمفتاح يفعّله مسؤول النظام (org.payrollCfg.blockUnknownNat، مطفأ افتراضيًا).
       لا تغيير في حساب التأمينات نفسه (النسب بانتظار التحقق الرسمي).
   (3) نسبة الضريبة: `|| 15` كما في بقية المنصة (قرار المالك: الصفر ليس حالة مشروعة)، وحقل الإعداد لا يحفظ صفرًا بالتفريغ، والصفر الصريح بتأكيد.
   (4) استيراد الأصناف: الأصناف الموجودة التي سيُضاف لها رصيد افتتاحي ⇒ الرصيد الحالي والمستورد وما بعده، قبل أي كتابة. */

/* ===== (1) الجوال السعودي ===== */
export const PHONE_KSA_RE = /^5\d{8}$/;
const AR_IND = '٠١٢٣٤٥٦٧٨٩';
/** التطبيع المتساهل — مطابق حرفيًا لـ normPhone حتى v56.84 لكل مدخل (اختبار مقارنة): الأرقام العربية-الهندية (٠-٩) تُحوَّل،
 *  ثم يُحذف كل ما ليس رقمًا (المسافات والشرطات و«+» والأقواس)، ثم تُحذف بادئة 00966 أو 966 مرة واحدة، ثم صفر بادئ واحد.
 *  لا يرفض شيئًا: «12345» تبقى «12345» — المستدعي يقرّر الصلاحية (نقطة البيع: 9 أرقام فأكثر كما كانت). */
export function phoneKSALoose(x) {
  let d = String(x || '').replace(/[٠-٩]/g, c => String(AR_IND.indexOf(c))).replace(/\D/g, '');
  d = d.replace(/^(00966|966)/, '').replace(/^0/, '');
  return d;
}
/** التطبيع الصارم (الدالة الموحّدة): 05XXXXXXXX · 5XXXXXXXX · 9665XXXXXXXX · +9665XXXXXXXX · 009665XXXXXXXX
 *  بأي أرقام (عربية-هندية ٠-٩ أو فارسية ۰-۹) وبمسافات وشرطات وأقواس ⇒ «5XXXXXXXX»؛ وغير الجوال السعودي ⇒ ''. */
export function phoneKSA(x) {
  const d = phoneKSALoose(String(x == null ? '' : x).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x06F0)));
  return PHONE_KSA_RE.test(d) ? d : '';
}
export const phoneKSAOk = (x) => phoneKSA(x) !== '';
/** هل القيمة نفسها مفتاح قانوني (بلا تطبيع)؟ — لما خُزّن بعد التطبيع (مثل جمهور الرسائل) */
export const isPhoneKSAKey = (x) => PHONE_KSA_RE.test(String(x == null ? '' : x));
/** الرقم الدولي بلا «+» (9665XXXXXXXX) للعرض والروابط، أو '' */
export const phoneKSAIntl = (x) => { const k = phoneKSA(x); return k ? '966' + k : ''; };
/** رقمان لجوال سعودي واحد؟ (صيغتان مختلفتان للرقم نفسه) — '' لا يطابق شيئًا */
export const phoneKSASame = (a, b) => { const k = phoneKSA(a); return k !== '' && k === phoneKSA(b); };

/* ===== (2) الجنسية في الرواتب ===== */
export const NAT_KNOWN = Object.freeze(['saudi', 'nonSaudi']);
/** جنسية يعرفها حساب التأمينات (gosiRatesFor) — غيرها يُعامَل اليوم بنِسَب السعودي وبلا سقف */
export const natKnown = (e) => !!e && NAT_KNOWN.includes(e.nationality);
/** مفتاح المنع (مطفأ افتراضيًا — غياب الإعداد أو أي قيمة غير true ⇒ مطفأ) */
export const payNatBlockOn = (org) => !!(org && org.payrollCfg && org.payrollCfg.blockUnknownNat === true);
/** موظفو كشف الشهر بلا جنسية معروفة — rows من payrollRowsOf ({ e, gross }).
 *  opt.included ⇒ من يُرحَّل له استحقاق فقط (gross > 0)، opt.gosiOn ⇒ وسم المشمول بالتأمينات (أثر في الأرقام اليوم) */
export function payNatGaps(rows, opt) {
  const o = opt || {}; const out = [];
  (rows || []).forEach(r => { const e = r && r.e; if (!e || natKnown(e)) return; if (o.included && !((Number(r.gross) || 0) > 0)) return;
    out.push({ id: e.id, name: String(e.name || e.id || ''), raw: String(e.nationality == null ? '' : e.nationality).trim(), gosi: !!(o.gosiOn && e.gosiSubject) }); });
  return out;
}
/** أسماء مختصرة للرسالة: أول n ثم «(+k أخرى)» */
export const payNatNames = (gaps, n) => { const L = (gaps || []).map(g => g.name); const k = n || 5; return L.slice(0, k).join('، ') + (L.length > k ? ' (+' + (L.length - k) + ' أخرى)' : ''); };
/** المنع: [] إن لم يُفعَّل المفتاح أو لا نقص؛ وإلا قائمة الموظفين المشمولين في الترحيل بلا جنسية */
export const payNatBlock = (org, rows, gosiOn) => payNatBlockOn(org) ? payNatGaps(rows, { included: true, gosiOn }) : [];
export const payNatBlockMsg = (gaps) => 'لم يُرحَّل الاستحقاق — ' + gaps.length + ' موظف بلا جنسية محدّدة: ' + payNatNames(gaps) + '. حدّد الجنسية من «تعديل الراتب» ثم أعد الترحيل.';
/** إشعار الأتمتة حين يمنع المفتاح استحقاق الشهر (res = ناتج payrollAccrualApply): '' إن لم يُمنع. المنع للشهر كله — لا ترحيل جزئي */
export const autoAccrualNotice = (res, month) => (res && res.natBlock && res.natBlock.length) ? 'استحقاق رواتب ' + month + ' (تلقائي): ' + (res.msg || payNatBlockMsg(res.natBlock)) : '';

/* ===== (3) نسبة ضريبة القيمة المضافة ===== */
/* قرار المالك (2026-11-30، بعد المراجعة): النسبة دائمًا 15% والصفر ليس حالة مشروعة. لذلك:
   • vatRateOf = السلوك نفسه في كل مواضع المنصة (`Number(rate) || 15`) — صافي السعر في المخزون يطابق هندسة القائمة ونقطة البيع.
   • الخلل الحقيقي كان في حقل الإعداد: يحفظ مع كل ضغطة (التفريغ = 0، ومسح «15» يمر بـ 1%). صار الحفظ بزر صريح، و15 مباشرة، وغيرها بتأكيد. */
export const vatRateOf = (taxCfg) => Number((taxCfg || {}).rate) || 15;
/** صافي السعر قبل الضريبة (للعرض) — مطابق لـ menuEngineering (السعر ÷ (1 + النسبة)) مقرّبًا لهللتين */
export const netOfPrice = (taxCfg, p) => (taxCfg && taxCfg.enabled) ? Math.round(p / (1 + vatRateOf(taxCfg) / 100) * 100) / 100 : p;
export const VAT_RATE_MAX = 50;
export const VAT_RATE_STD = 15;
/** تصنيف نص حقل النسبة عند الضغط على «حفظ» (قرار المالك 2026-11-30: لا حفظ أثناء الكتابة):
 *  empty (لا يُحفظ) · neg (سالب — مرفوض، لا تُحذف الإشارة) · bad (غير رقمي أو فوق 50) · std (15 — يُحفظ مباشرة) · other {v} (أي نسبة غيرها ومنها 0 — بتأكيد)
 *  الأرقام العربية-الهندية والفارسية والفاصلة العشرية العربية مقبولة، و«%» والمسافات تُتجاهل. */
export function vatRateInput(text) {
  let t = String(text == null ? '' : text).replace(/[٠-٩]/g, c => String(AR_IND.indexOf(c))).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x06F0)).replace(/[٫,]/g, '.').replace(/[\s%٪‎‏]/g, '').replace(/[−‐-―]/g, '-');
  if (t === '') return { kind: 'empty' };
  if (/^-/.test(t)) return { kind: 'neg' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { kind: 'bad' };
  const v = Number(t); if (!Number.isFinite(v) || v > VAT_RATE_MAX) return { kind: 'bad' };
  return v === VAT_RATE_STD ? { kind: 'std', v } : { kind: 'other', v };
}

/* ===== (4) استيراد الأصناف ===== */
/** كمية بصيغة المنصة: أرقام إنجليزية وفواصل آلاف وحتى 3 منازل */
export const fmtQty = (n) => (Math.round((Number(n) || 0) * 1000) / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 });
/** الأصناف الموجودة التي سيُضاف لها رصيد افتتاحي: rows = صفوف الكمية (لكل صف r.ex = الصنف الموجود، r.qty)، curOf(id) = الرصيد الحالي.
 *  الاستيراد يضيف فوق الرصيد (لا يستبدله) ⇒ after = cur + add. */
export function impQtyClash(rows, curOf) {
  const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000; const f = typeof curOf === 'function' ? curOf : () => 0;
  return (rows || []).filter(r => r && r.ex && r.ex.id && (Number(r.qty) || 0) > 0).map(r => { const cur = r3(f(r.ex.id)), add = r3(r.qty);
    return { itemId: r.ex.id, name: String(r.ex.name || r.name || ''), unit: String(r.ex.unit || r.unit || ''), cur, add, after: r3(cur + add) }; });
}
