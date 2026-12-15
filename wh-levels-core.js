/* v56.271 — حد أدنى وأعلى لكل مستودع فرع، وتجديد المخزون من الرئيسي (مقارنة: Odoo قاعدة لكل منتج وموقع، SAP B1 حدود لكل مستودع،
   Zoho مهام تجديد بمستودع مصدر — docs/design/INV_ODOO_COMPARE_265.md البندان 3 و4).
   دوال نقية بلا React — تُختبر في tests/wh-levels-271.test.mjs.
   • مطفأ افتراضيًا: org.whCfg.levels === true وحده يفعّله؛ مطفأ = حد الصنف العام (item.minQty/maxQty) كما كان تمامًا.
   • الحدود على المستودع نفسه: warehouses[i].lv = { [itemId]: [min, max] } (البنود غير الصفرية فقط).
   • شروط المجلس (2026-12-15): الرصيد المتوقع = الفعلي + الوارد في الطريق + الطلبات المفتوحة إليه − الصادر بانتظار الاعتماد؛
     الاقتراح حين المتوقع ≤ الأدنى، الكمية = الأعلى − المتوقع (بلا أعلى: الأدنى × 2 موسومًا «افتراضي» كما في المشتريات الذكية)،
     لا يتجاوز المتاح في الرئيسي؛ التجديد يُنشئ طلبًا «مطلوبًا» فقط ولا يصرف؛ والفرع في الجرد الأعمى لا يرى الكميات. */

const q3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const MAIN = 'wh-main';

export const whLevelsOn = (org) => !!(org && org.whCfg && org.whCfg.levels === true);

/** حدود الصنف في المستودع: حد المستودع إن وُجد والميزة مفعّلة، وإلا حد الصنف العام */
export function whLevelOf(org, wh, item) {
  const it = item || {};
  const own = whLevelsOn(org) && wh && wh.lv && Array.isArray(wh.lv[it.id]) ? wh.lv[it.id] : null;
  if (own) return { min: Math.max(0, Number(own[0]) || 0), max: Math.max(0, Number(own[1]) || 0), src: 'wh' };
  return { min: Math.max(0, Number(it.minQty) || 0), max: Math.max(0, Number(it.maxQty) || 0), src: 'item' };
}

/** يحوّل نموذج التعديل { itemId: {min, max} } إلى lv مضغوط — يرفض السالب والأعلى الأصغر من الأدنى */
export function whLvFromForm(form) {
  const lv = {}, errs = [];
  Object.entries(form || {}).forEach(([id, v]) => {
    const s = (x) => String(x ?? '').trim();
    if (s(v && v.min) === '' && s(v && v.max) === '') return;
    const mn = Number(s(v.min) || 0), mx = Number(s(v.max) || 0);
    if (!Number.isFinite(mn) || !Number.isFinite(mx) || mn < 0 || mx < 0) { errs.push({ id, why: 'neg' }); return; }
    if (mx > 0 && mx < mn) { errs.push({ id, why: 'max<min' }); return; }
    if (mn === 0 && mx === 0) return;
    if (mn === 0 && mx > 0) { errs.push({ id, why: 'nomin' }); return; }   // أعلى بلا أدنى يُسقط الحد العام ويوقف الاقتراح (مدقق صحة العمليات المحاسبية)
    lv[id] = [q3(mn), q3(mx)];
  });
  return { lv, errs };
}

/** الرصيد المتوقع لكل صنف في مستودع: الفعلي + الوارد في الطريق + الطلبات المفتوحة إليه − الصادر بانتظار الاعتماد */
export function whForecast(onHand, transfers, whId) {
  const f = {}; const add = (id, q) => { if (id && q) f[id] = q3((f[id] || 0) + q); };
  Object.entries(onHand || {}).forEach(([id, q]) => add(id, Number(q) || 0));
  (transfers || []).forEach(t => {
    if (!t) return;
    const L = t.lines || [];
    if (t.toWh === whId) {
      // الوارد في الطريق: النسخة الواردة لفرع←فرع والتحويل العادي؛ الصادرة b2b تُعدّ بنسختها الواردة فقط
      if (t.status === 'sent' && t.kind !== 'b2b') L.forEach(l => add(l.itemId, Number(l.qtySent) || 0));
      // الطلبات المفتوحة إليه: طلب من الرئيسي (ومنه المتبقي) أو فرع←فرع بانتظار الاعتماد
      if ((t.status === 'requested' && !t.kind) || (t.status === 'proposed' && t.kind === 'b2b')) L.forEach(l => add(l.itemId, Number(t.status === 'proposed' ? l.qtySent : l.qtyReq) || 0));
    }
    // الصادر منه بانتظار الاعتماد (لم يُخصم بعد)
    if (t.fromWh === whId && t.status === 'proposed' && t.kind === 'b2b') L.forEach(l => add(l.itemId, -(Number(l.qtySent) || 0)));
  });
  return f;
}

/** خطة التجديد لمستودع فرع من الرئيسي: الأصناف التي بلغ متوقعها الحد الأدنى أو دونه */
export function whReplenish(org, wh, items, forecast, mainAvail) {
  const rows = [];
  (items || []).forEach(it => {
    if (!it || it.isActive === false) return;
    const L = whLevelOf(org, wh, it); if (!(L.min > 0)) return;
    const fc = q3((forecast || {})[it.id] || 0);
    if (fc > L.min + 0.0005) return;
    const upDef = !(L.max > L.min);
    const upTo = upDef ? q3(L.min * 2) : L.max;
    const need = q3(Math.max(0, upTo - fc));
    const avail = mainAvail ? Math.max(0, q3(mainAvail[it.id] || 0)) : null;
    const qty = avail == null ? need : q3(Math.min(need, avail));
    rows.push({ itemId: it.id, min: L.min, max: L.max, src: L.src, upTo, upDef, forecast: fc, need, avail, qty, short: avail != null && avail + 0.0005 < need });
  });
  return rows;
}

/** المتاح للتجديد في المستودع المصدر = رصيده − ما عليه من طلبات «مطلوبة» مفتوحة لمستودعات أخرى (لا يُلتزم بالكمية نفسها مرتين) */
export function whSourceAvail(onHandSrc, transfers, srcId, exceptWh) {
  const a = {}; Object.entries(onHandSrc || {}).forEach(([id, q]) => { a[id] = Number(q) || 0; });
  (transfers || []).forEach(t => { if (!t || t.status !== 'requested' || t.kind || (t.fromWh || MAIN) !== srcId || t.toWh === exceptWh) return;
    (t.lines || []).forEach(l => { if (l.itemId) a[l.itemId] = (a[l.itemId] || 0) - (Number(l.qtyReq) || 0); }); });
  Object.keys(a).forEach(k => { a[k] = Math.max(0, q3(a[k])); });
  return a;
}

/** طلب تجديد «مطلوب» من الرئيسي (لا صرف) — أسطر الكمية الموجبة فقط، أو null */
export function whReplenishRequest(wh, rows, { id, no, by, at } = {}) {
  const lines = (rows || []).filter(r => r.qty > 0.0005).map(r => ({ itemId: r.itemId, qtyReq: q3(r.qty), qtySent: 0, qtyRecv: 0 }));
  if (!wh || !lines.length) return null;
  return { id, no, fromWh: wh.parentId || MAIN, toWh: wh.id, branchId: wh.branchId, lines, status: 'requested', auto: 'levels', requestedBy: by || '', at: at || new Date().toISOString() };
}
