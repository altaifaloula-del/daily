/**
 * v56.371 — استعراض المنتجات (طلب المالك 2026-12-19: «اضافة استعراض المنتجات في نقطة البيع والمشتريات بالاضافة الى المخزون»
 * + «وايضا في المبيعات عند استعراض تقارير مبيعات المنتجات» + «وايضا تقرير عن كل صنف مباع من نقطة البيع»).
 * نافذة كتالوج للقراءة فقط: بحث، تصفية بالفئة والتوفر، صورة، سعر البيع، الرصيد، والرصيد بالمستودع.
 * مفتاح للمنشأة: org.uiCfg.prodBrowse === true، مُطفأ افتراضيًا. مُطفأ ⇒ لا زر ولا قسم ولا تغيير في دليل الفروع.
 * لا كتابة ولا تخزين ولا شبكة. الأرصدة والتكاليف تُحقن من دوال App.jsx نفسها (stockByWh / itemAvgCosts / recipeCost)
 * فيطابق الرقم شاشة «الأصناف والأرصدة» في المخزون حرفيًا.
 */

export const PB_TITLE = 'استعراض المنتجات';
export const PB_HELP = 'نافذة للاطلاع فقط في نقطة البيع والمشتريات والمبيعات والمخزون: صورة المنتج وسعره ورصيده، مع بحث وتصفية بالفئة، وتقرير «مبيعات الأصناف» من نقطة البيع.';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export const prodBrowseOn = (org) => !!(isObj(org) && isObj(org.uiCfg) && org.uiCfg.prodBrowse === true);
export const prodBrowseSet = (org, on) => ({ ...(org || {}), uiCfg: { ...(isObj(org && org.uiCfg) ? org.uiCfg : {}), prodBrowse: !!on } });

const q3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const s = (v) => String(v == null ? '' : v).trim();

/** ربط المنتج بصنفه المخزني الوحيد (منتج التجزئة = صنف واحد بكمية): { itemId, q } أو null.
 *  نسخة أجهزة الفروع لا تحمل الوصفات، فتحمل الربط وحده في pbItem (مع المفتاح فقط). */
export function pbLink(p) {
  if (!p) return null;
  if (isObj(p.pbItem) && p.pbItem.itemId && Number(p.pbItem.q) > 0) return { itemId: p.pbItem.itemId, q: Number(p.pbItem.q) };
  const ps = (p.parts || []).filter(x => x && (x.itemId || x.prepId));
  if (ps.length !== 1 || !ps[0].itemId || ps[0].prepId) return null;
  const q = Number(ps[0].qty) || 0; return q > 0 ? { itemId: ps[0].itemId, q } : null;
}
/** ما يُضاف لمنتج دليل الفروع (dirOf): الربط وحده بلا تكلفة ولا وصفة، ومع المفتاح فقط ⇒ مطفأ = الدليل كما كان حرفيًا */
export const pbDirLink = (org, p) => { if (!prodBrowseOn(org)) return {}; const L = pbLink(p); return L ? { pbItem: L } : {}; };

/** تطبيع البحث العربي: الهمزات والتاء المربوطة والألف المقصورة والتشكيل والأرقام الهندية */
export const pbNorm = (v) => s(v).toLowerCase()
  .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0)).replace(/\s+/g, ' ');

const stOf = (bal, minQty) => bal == null ? 'na' : bal <= 0 ? 'out' : (minQty > 0 && bal <= minQty) ? 'low' : 'in';
export const PB_ST = Object.freeze({ in: { ar: 'متوفر', c: 'b-mint' }, low: { ar: 'منخفض', c: 'b-amber' }, out: { ar: 'نفد', c: 'b-rose' }, na: { ar: 'بلا رصيد', c: 'b-dim' } });

/**
 * صفوف الكتالوج.
 * @param org المنشأة كما يراها الجهاز (قد تكون نسخة الفروع بلا وصفات ولا تكلفة)
 * @param o { bal: { itemId: qty } رصيد النطاق, avg: { itemId: cost }, costOf(p)→number|null, showCost, isStocked(it)→bool, domOk(p)→bool }
 * @returns { prods: [...], items: [...] } — كل صف: { key, kind, id, name, cat, img, code, unit, price, cost, bal, minQty, st, itemId, q }
 */
export function pbRows(org, o = {}) {
  const O = org || {}, noBal = o.bal === null, bal = o.bal || {}, avg = o.avg || {}, show = !!o.showCost;   // bal: null ⇒ الرصيد غير متاح على هذا الجهاز
  const stocked = typeof o.isStocked === 'function' ? o.isStocked : (it) => !['service', 'consumable'].includes(s(it && it.type) || 'stock');
  const okP = typeof o.domOk === 'function' ? o.domOk : () => true;
  const items = (O.items || []).filter(it => it && it.id), byId = {}; items.forEach(it => { byId[it.id] = it; });
  const firstProd = {};
  const prods = (O.products || []).filter(p => p && p.id && okP(p)).map(p => {
    const L = pbLink(p), it = L ? byId[L.itemId] : null;
    if (L && !firstProd[L.itemId]) firstProd[L.itemId] = p;
    const hasBal = !noBal && !!(L && it && stocked(it));
    const b = hasBal ? q3((Number(bal[L.itemId]) || 0) / L.q) : null;
    let cost = null; if (show && typeof o.costOf === 'function') { try { const c = o.costOf(p); cost = c == null || !isFinite(c) ? null : Math.round(c * 100) / 100; } catch { cost = null; } }
    const code = [s(p.barcode), ...((p.bcs || []).map(s)), it ? s(it.barcode) : '', it ? s(it.code) : ''].filter(Boolean);
    const minQty = hasBal && Number(it.minQty) > 0 ? q3(Number(it.minQty) / L.q) : 0;
    return { key: 'p:' + p.id, kind: 'prod', id: p.id, name: s(p.name), cat: s(p.cat), img: s(p.img), code: [...new Set(code)], unit: L && L.q === 1 && it ? s(it.unit) : '',
      price: Number(p.sellPrice) || 0, cost, bal: b, minQty, st: stOf(b, minQty), itemId: L ? L.itemId : '', q: L ? L.q : 0, off: !!p.posOff };
  });
  // السعر على صف الصنف بوحدته فقط (منتج بكمية 1)، والتكلفة غير المعروفة null لا صفر
  const itemRows = items.filter(it => it.isActive !== false).map(it => {
    const st0 = stocked(it), b = st0 && !noBal ? q3(bal[it.id]) : null, P = firstProd[it.id], PL = P ? pbLink(P) : null;
    const c = show ? (Number(avg[it.id]) || Number(it.cost) || null) : null;   // تكلفة غير معروفة ⇒ null لا صفر
    return { key: 'i:' + it.id, kind: 'item', id: it.id, name: s(it.name), cat: s(it.cat), img: P ? s(P.img) : '', code: [s(it.code), s(it.barcode)].filter(Boolean), unit: s(it.unit),
      price: P && PL && PL.q === 1 ? (Number(P.sellPrice) || 0) : null, cost: c == null ? null : Math.round(c * 100) / 100, bal: b, minQty: Number(it.minQty) || 0, st: stOf(b, Number(it.minQty) || 0), itemId: it.id, q: 1, prodId: P ? P.id : '' };
  });
  return { prods, items: itemRows };
}

/** الفئات مع عددها (بلا فئة = '-') مرتبة بالاسم */
export function pbCats(rows) {
  const m = new Map(); (rows || []).forEach(r => { const k = r.cat || '-'; m.set(k, (m.get(k) || 0) + 1); });
  return [...m.entries()].map(([cat, n]) => ({ cat, n })).sort((a, b) => (a.cat === '-') - (b.cat === '-') || a.cat.localeCompare(b.cat, 'ar'));
}

/** التصفية: f = { q, cat ('' الكل، '-' بلا فئة), st ('' | 'in' | 'low' | 'out'), hideOff } — 'in' تشمل المنخفض (ما زال متوفرًا) */
export function pbFilter(rows, f = {}) {
  const q = pbNorm(f.q), words = q ? q.split(' ') : [];
  return (rows || []).filter(r => {
    if (f.hideOff && r.off) return false;
    if (f.cat && (r.cat || '-') !== f.cat) return false;
    if (f.st === 'in' && !(r.st === 'in' || r.st === 'low')) return false;
    if (f.st && f.st !== 'in' && r.st !== f.st) return false;
    if (!words.length) return true;
    const hay = pbNorm(r.name + ' ' + (r.cat || '') + ' ' + (r.code || []).join(' '));
    return words.every(w => hay.includes(w));
  });
}

/** الرصيد بالمستودع لصنف (بوحدة المنتج إن مُرّر q): [{ id, name, qty }] غير الصفري فقط، الأكبر أولًا */
export function pbByWh(byWh, whs, itemId, q = 1, nameOf) {
  const div = Number(q) > 0 ? Number(q) : 1;
  return Object.keys(byWh || {}).map(id => ({ id, name: (typeof nameOf === 'function' ? nameOf(id) : '') || ((whs || []).find(w => w.id === id) || {}).name || id, qty: q3((Number((byWh[id] || {})[itemId]) || 0) / div) }))
    .filter(x => Math.abs(x.qty) > 0.0005).sort((a, b) => b.qty - a.qty);
}

/** نطاق الرصيد: مستودع الفرع إن وُجد لفرع نقطة البيع، وإلا إجمالي المنشأة (كل المستودعات والطريق) — كما في شاشة الأصناف */
export function pbScope(SB, whs, branchId, central = true) {
  const w = branchId ? (whs || []).find(x => x && x.kind === 'branch' && x.branchId === branchId && x.active !== false) : null;
  if (w) return { bal: (SB.byWh || {})[w.id] || {}, label: 'رصيد مستودع الفرع', whId: w.id };
  // جهاز الفرع (نسخة الدليل) لا يحمل حركات المستودع الرئيسي ⇒ «الإجمالي» عليه ناقص — لا يُعرض رقم مضلل
  if (!central) return { bal: null, label: 'الرصيد غير متاح على هذا الجهاز', whId: '', na: true };
  return { bal: SB.total || {}, label: 'رصيد المنشأة (كل المستودعات)', whId: '' };
}
