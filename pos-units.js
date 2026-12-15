/* v56.275 — نقطة البيع للمعارض، المرحلة 2: البيع بكل وحدات القياس (قرار المالك 2026-12-15: «استخدم جميع الوحدات الموجودة متر او حبة او كرتون او غيره»).
   منطق نقي بلا React ولا تخزين. معطّل افتراضيًا: org.posCfg.units
   • كمية سطر الفاتورة (qty) تبقى دائمًا بوحدة البيع الأساسية للمنتج، وسعره (price) لكل وحدة أساسية — فالمحرك والمخزون والمرتجع والتقارير
     تعمل كما هي بلا أي تغيير: المنتج «سجاد بالمتر» مكوّناته لمتر واحد، وبيع 2.5 متر يخصم 2.5 متر.
   • الوحدة البديلة (كرتون = 12 حبة، لفة = 30 متر) للعرض والإدخال فقط: السطر يحمل un (اسمها) وuf (معاملها)، وqty = عددها × المعامل،
     وسعرها = المعامل × سعر الوحدة الأساسية (لا سعر خاص للكرتون في هذه المرحلة — سعر الكرتون المخفّض قرار تسعير لاحق).
   • الكسور مسموحة للوحدات القابلة للقسمة (الوزن والحجم والطول والمساحة) بثلاث خانات، والعدد والتغليف أعداد صحيحة. */

export const posUnitsOn = (org) => !!(org && org.posCfg && org.posCfg.units);
export const POS_FRAC_GROUPS = ['w', 'v', 'len', 'area'];

const r3 = (x) => Math.round(x * 1000) / 1000;

/** هل تقبل الوحدة كسورًا؟ uomOf من App.jsx (null للوحدة غير المعروفة ⇒ أعداد صحيحة) */
export const posUnitFrac = (name, uomOf) => { const u = name && uomOf ? uomOf(name) : null; return !!(u && POS_FRAC_GROUPS.includes(u.g)); };

/** وحدات المنتج في نقطة البيع: الأساسية (f = 1) ثم البدائل الصالحة */
export function posLineUnits(p) {
  const base = { n: String((p && p.sellUnit) || '').trim(), f: 1 };
  const alts = ((p && p.altUnits) || []).filter(a => a && String(a.n || '').trim() && Number(a.f) > 0 && Number(a.f) !== 1)
    .map(a => ({ n: String(a.n).trim(), f: r3(Number(a.f)) }));
  return [base, ...alts].filter((x, i, a) => a.findIndex(y => y.n === x.n) === i);
}

/** الكمية المدخلة بالوحدة المختارة ⇒ مقرّبة (3 خانات للكسور، وعدد صحيح لغيرها)؛ 0 إن لم تكن موجبة */
export const posUnitQty = (raw, frac) => { const v = Number(String(raw == null ? '' : raw).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.')); if (!(v > 0) || !isFinite(v)) return 0; return frac ? r3(v) : Math.floor(v); };

/** الكمية الأساسية (qty) من عدد الوحدة المختارة ومعاملها */
export const posBaseQty = (q, f) => r3((Number(q) || 0) * (Number(f) || 1));

/** عدد الوحدة المعروضة من الكمية الأساسية */
export const posShownQty = (qty, f) => r3((Number(qty) || 0) / (Number(f) || 1));

/** نص الكمية في الإيصال والسجل: «2 كرتون» أو «2.5 متر» أو الرقم وحده كما كان */
export function posQtyTxt(l) {
  if (!l) return '';
  const f = Number(l.uf) || 1, un = String(l.un || '').trim();
  return un ? posShownQty(l.qty, f) + ' ' + un : String(l.qty ?? '');
}

/** حقول السطر المحفوظة في الفاتورة — لا شيء بلا وحدة (فتبقى الفاتورة كما كانت حرفيًا) */
export const posLineUnitFields = (u) => (u && u.n ? { un: u.n, ...(Number(u.f) && Number(u.f) !== 1 ? { uf: Number(u.f) } : {}) } : {});

/** تحقق نموذج المنتج: وحدة البيع من قائمة الوحدات، والبدائل بأسماء فريدة ومعامل موجب ≠ 1 */
export function posUnitsErr(sellUnit, altUnits, uomOf) {
  const su = String(sellUnit || '').trim();
  if (su && uomOf && !uomOf(su)) return 'وحدة البيع «' + su + '» ليست في قائمة الوحدات';
  const seen = new Set(su ? [su] : []);
  for (const a of altUnits || []) {
    const n = String((a && a.n) || '').trim(); if (!n && !(a && a.f)) continue;
    if (!n) return 'اكتب اسم الوحدة البديلة';
    if (!su) return 'اختر وحدة البيع الأساسية قبل إضافة وحدة بديلة';
    const f = Number(a.f); if (!(f > 0) || f === 1 || !isFinite(f) || f > 100000) return 'معامل «' + n + '» رقم موجب غير 1 (كم ' + su + ' فيها)';
    if (!posUnitFrac(su, uomOf) && f !== Math.floor(f)) return 'معامل «' + n + '» عدد صحيح — «' + su + '» لا تتجزأ';   // v56.275 (مراجعة): لا كسر من وحدة عدّ
    if (seen.has(n)) return 'الوحدة «' + n + '» مكررة';
    seen.add(n);
  }
  return '';
}

/** نسخة أجهزة الفروع (dirOf): وحدة البيع والبدائل مع التفعيل فقط، وإلا {} فتبقى النسخة كما كانت حرفيًا */
export function posDirUnits(org, p) {
  if (!posUnitsOn(org) || !p) return {};
  const U = posLineUnits(p); const su = U[0].n, alts = U.slice(1);
  return { ...(su ? { sellUnit: su } : {}), ...(su && alts.length ? { altUnits: alts } : {}) };
}
