/**
 * v56.374 — خصومات نقطة البيع: الموجة 0 (إصلاح محاسبي) والموجة 1 (الضوابط).
 * قرارات المالك 2026-12-19 (دراسة «عروض وخصومات نقطة البيع»):
 *  • «الخصم صلاحية الإدارة والمالك فقط»: من الإعدادات — ولا يغيّرها إلا الإدارة — يُحدَّد للكاشير مبلغ أقصى بالريال للفاتورة،
 *    أو نسبة جاهزة يطبّقها بضغطة. ما فوق ذلك برمز الإدارة أو المالك على جهاز الكاشير، ويُختم المعتمِد على الفاتورة.
 *  • «موافق» على التوصيات: حد الكاشير يقيس خصمه اليدوي وحده (عروض الإدارة معتمدة مسبقًا)؛ لا تراكب إلا لعرض مُعلَّم؛
 *    سقف كلي للفاتورة 30% لا يتجاوزه إلا المالك؛ لا بيع تحت التكلفة + 10% إلا برمز الإدارة.
 * كل ذلك معطّل افتراضيًا (org.posCfg.discCtl.on) — بلا تفعيل يبقى السلوك القديم حرفيًا.
 * الموجة 0: (أ) المرتجع يعكس حصته من الخصم في 4104 من تاريخ يختاره المالك (org.posGl.retDiscRanges) — الماضي لا يتغيّر؛
 *           (ب) توزيع خصم الفاتورة واليدوي واستبدال النقاط والضريبة على الأسطر بالهللة وحفظه مع الفاتورة (للفوترة والتقارير).
 * دوال نقية بلا React ولا Firebase — مختبرة في tests/pos-disc-374.test.mjs.
 */

const hal = (x) => Math.round((Number(x) || 0) * 100);
const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;

/* ===== الموجة 0 (أ): حصة المرتجع من الخصم ===== */
/** نطاقات التفعيل [{from, to?, at}] — الإيقاف يغلق النطاق المفتوح فلا يُعاد كتابة ما قبله */
export const posRetDiscRanges = (org) => { const g = (org && org.posGl) || {}; return Array.isArray(g.retDiscRanges) ? g.retDiscRanges : []; };
export const posRetDiscFrom = (org) => (posRetDiscRanges(org).find(r => !r.to) || {}).from || '';
export const posRetDiscAt = (org, d) => posRetDiscRanges(org).some(r => String(d || '') >= r.from && (!r.to || String(d || '') <= r.to));

/**
 * الخصم (غير الولاء) الذي يخص المرتجع، شاملًا الضريبة، بإشارة موجبة.
 * = خصم كل سطر مرتجع بنسبة كميته + حصة الخصم على مستوى الفاتورة (عرض الفاتورة واليدوي) بنسبة المبلغ المردود إلى إجمالي الفاتورة —
 * وهي النسبة نفسها التي يوزّع بها posReturnCalc إجمالي الفاتورة على أسطرها، فيتطابق القيد مع المبلغ المردود.
 * الفاتورة المقسّمة بالتساوي (eqItems/tabEq) أو مرتجع بلا retLines: بنسبة المبلغ وحدها.
 */
export function posRetDiscShare(ret, ref) { return r2(posRetDiscRaw(ret, ref)); }
function posRetDiscRaw(ret, ref) {
  if (!ret || !ref) return 0;
  const T = Number(ref.total) || 0, refund = -(Number(ret.total) || 0);
  if (!(T > 0) || !(refund > 0)) return 0;
  const R = Number(((ref.loyalty || {}).redeemAmt)) || 0;
  const eq = Array.isArray(ref.eqItems) && ref.tabEq;
  const D = eq ? (ref.eqItems.reduce((a, l) => a + (Number(l.disc) || 0), 0) + (Number(ref.tabEq.od) || 0)) : (Number(ref.disc) || 0);
  const nonLoy = Math.max(0, D - R); if (!(nonLoy > 0)) return 0;
  const k = Math.min(1, refund / T);
  if (eq || !Array.isArray(ret.retLines) || !ret.retLines.length) return r2(nonLoy * k);
  const L = ref.lines || [];
  const lineAll = L.reduce((a, l) => a + (Number(l.disc) || 0), 0);
  const lineRet = ret.retLines.reduce((a, rl) => { const l = L[rl.i]; const n = l ? Number(l.qty) || 0 : 0; return a + (n > 0 ? (Number(l.disc) || 0) * Math.min(1, (Number(rl.qty) || 0) / n) : 0); }, 0);
  const orderLvl = Math.max(0, nonLoy - lineAll);
  return Math.min(nonLoy, lineRet + orderLvl * k);
}
/** الخصم غير الولائي للفاتورة الأصلية (شامل الضريبة) — كما يُقيَّد في البيع */
const nonLoyOf = (ref) => { const R = Number(((ref || {}).loyalty || {}).redeemAmt) || 0; const eq = Array.isArray(ref.eqItems) && ref.tabEq;
  const D = eq ? (ref.eqItems.reduce((a, l) => a + (Number(l.disc) || 0), 0) + (Number(ref.tabEq.od) || 0)) : (Number(ref.disc) || 0); return Math.max(0, D - R); };
/**
 * (المراجعة المحاسبية) حصة المرتجع من 4104 بعد الضريبة — تراكميًا مثل posReturnCalc: الفرق بين المتراكم المقرّب بعد هذا المرتجع وقبله،
 * بسقف ما قُيِّد في البيع (r2(الخصم × نسبة الصافي في الفاتورة الأصلية)). prior = مرتجعات الفاتورة نفسها السابقة (غير الملغاة).
 * فمجموع مرتجعات فاتورة كاملة = ما قُيِّد في البيع بالهللة، ولا رصيد دائن متبقٍّ في 4104.
 */
export function posRetDiscEx(ret, ref, prior, k) {
  if (!ret || !ref) return 0; const cap = nonLoyOf(ref); if (!(cap > 0)) return 0;
  const before = Math.min(cap, (prior || []).reduce((a, x) => a + posRetDiscRaw(x, ref), 0));
  const after = Math.min(cap, before + posRetDiscRaw(ret, ref));
  return r2(r2(after * k) - r2(before * k));
}

/* ===== الموجة 0 (ب): توزيع خصومات الفاتورة والضريبة على الأسطر ===== */
/** توزيع مبلغ (بالهللة) على أوزان بأكبر باقٍ — المجموع مطابق حرفيًا، ولا قيمة سالبة */
export function halSplit(totalHal, weights) {
  const W = weights.map(w => Math.max(0, Number(w) || 0)); const S = W.reduce((a, x) => a + x, 0);
  const t = Math.max(0, Math.round(Number(totalHal) || 0));
  if (!(S > 0) || !t) return W.map(() => 0);
  const raw = W.map(w => w * t / S); const al = raw.map(x => Math.floor(x + 1e-9)); let rest = t - al.reduce((a, x) => a + x, 0);
  raw.map((x, i) => [x - al[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(([, i]) => { if (rest > 0 && W[i] > 0) { al[i]++; rest--; } });
  return al;
}
/**
 * لكل سطر: od = حصته من خصم الفاتورة (عرض الفاتورة + اليدوي)، rd = حصته من استبدال النقاط، amt = صافيه النهائي الشامل، vat = ضريبته.
 * الأوزان = صافي السطر بعد خصمه الخاص. مجموع amt = إجمالي الفاتورة، ومجموع vat = ضريبة الفاتورة، بالهللة.
 */
export function posLineAlloc(lines, orderLevel, redeem, total, vat) {
  const nets = (lines || []).map(l => Math.max(0, hal((Number(l.qty) || 0) * (Number(l.price) || 0)) - hal(l.disc)));
  const od = halSplit(hal(orderLevel), nets);
  const left = nets.map((n, i) => Math.max(0, n - od[i]));
  const rd = halSplit(hal(redeem), left);
  const amt0 = left.map((n, i) => Math.max(0, n - rd[i]));
  // تسوية الهللة على إجمالي الفاتورة المحفوظ (posTotals يقرّب كل خطوة) — الفرق على أكبر سطر
  const T = hal(total); let diff = T - amt0.reduce((a, x) => a + x, 0);
  if (diff && amt0.length) { const big = amt0.reduce((m, x, i) => x > amt0[m] ? i : m, 0); amt0[big] = Math.max(0, amt0[big] + diff); diff = 0; }
  const vt = halSplit(hal(vat), amt0);
  return { v: 1, od: od.map(x => x / 100), rd: rd.map(x => x / 100), amt: amt0.map(x => x / 100), vat: vt.map(x => x / 100) };
}

/* ===== الموجة 1: الضوابط ===== */
export const DISC_REASONS_DEF = ['تفاوض مع العميل', 'عميل مميز', 'عيب أو تلف في القطعة', 'تعويض شكوى', 'قطعة عرض', 'أخرى'];
export const DISC_CTL_DEF = { on: false, amt: 0, pct: 0, cap: 30, floor: 10, reasons: DISC_REASONS_DEF };
/** الإعداد بقيم آمنة: amt = أقصى مبلغ يدوي للكاشير في الفاتورة (0 = لا مبلغ حر)، pct = النسبة الجاهزة (0 = بلا)، cap = السقف الكلي %، floor = هامش الحد الأدنى فوق التكلفة % */
export function discCtlOf(org) {
  const c = (((org && org.posCfg) || {}).discCtl) || {};
  const num = (v, d, mx) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(mx, n) : d; };
  const reasons = Array.isArray(c.reasons) ? c.reasons.map(x => String(x || '').trim().slice(0, 40)).filter(Boolean).slice(0, 12) : [];
  return { on: c.on === true, amt: num(c.amt, 0, 1e7), pct: num(c.pct, 0, 100), cap: c.cap == null ? 30 : num(c.cap, 30, 100), floor: c.floor == null ? 10 : num(c.floor, 10, 1000),
    reasons: reasons.length ? (reasons.includes('أخرى') ? reasons : [...reasons, 'أخرى']) : DISC_REASONS_DEF };
}
export const discCtlOn = (org) => discCtlOf(org).on;
/** أخطاء إعداد الإدارة قبل الحفظ */
export function discCtlErr(f) {
  if (!f) return 'إعداد غير صالح';
  const amt = Number(f.amt), pct = Number(f.pct), cap = Number(f.cap), floor = Number(f.floor);
  if (![amt, pct, cap, floor].every(x => Number.isFinite(x) && x >= 0)) return 'أدخل أرقامًا صحيحة غير سالبة';
  if (pct > 100) return 'النسبة الجاهزة لا تتجاوز 100%';
  if (cap <= 0 || cap > 100) return 'السقف الكلي بين 1% و100%';
  if (pct > cap) return 'النسبة الجاهزة أكبر من السقف الكلي';
  return '';
}

/**
 * تقييم خصم الفاتورة مقابل الضوابط.
 * in: { gross (قبل كل الخصومات)، manual (اليدوي بالريال)، preset (true = طُبّقت النسبة الجاهزة كما هي)، nonLoyDisc (كل الخصومات عدا الولاء)، low[] (أسطر تحت الحد الأدنى) }
 * out: { reasons: ['amt'|'pct'|'floor'|'cap'], needAdmin (رمز الإدارة)، needOwner (تجاوز السقف الكلي)، pct }
 */
export function discCheck(cfg, x) {
  const gross = Number(x.gross) || 0, manual = r2(x.manual), nl = r2(x.nonLoyDisc);
  const pct = gross > 0 ? nl / gross * 100 : 0; const why = [];
  if (manual > 0.004) {
    if (x.preset && cfg.pct > 0) { /* النسبة الجاهزة كما ضبطتها الإدارة — مسموحة */ }
    else if (!(cfg.amt > 0)) why.push(cfg.pct > 0 ? 'pct' : 'amt');
    else if (manual > cfg.amt + 0.004) why.push('amt');
  }
  if ((x.low || []).length) why.push('floor');
  const needOwner = pct > cfg.cap + 0.001;
  if (needOwner) why.push('cap');
  return { why, needAdmin: why.length > 0, needOwner, pct: Math.round(pct * 10) / 10 };
}
export const DISC_WHY_AR = { amt: 'الخصم اليدوي فوق المبلغ المسموح للكاشير', pct: 'الكاشير مسموح له بالنسبة الجاهزة فقط', floor: 'سعر صنف تحت الحد الأدنى (التكلفة + الهامش)', cap: 'الخصم الكلي فوق السقف الكلي للفاتورة' };

/**
 * الأسطر تحت الحد الأدنى للسعر: صافي الوحدة بعد خصمها وحصتها من خصم الفاتورة (بلا الولاء)، قبل الضريبة، مقابل التكلفة × (1 + floor%).
 * costOf(productId) ⇒ تكلفة الوحدة أو null (غير معروفة ⇒ لا فحص لها، وتُعدّ في unknown).
 */
export function floorRows(lines, odShares, rate, costOf, floorPct) {
  const out = [], unknown = [];
  (lines || []).forEach((l, i) => { const q = Number(l.qty) || 0; if (!(q > 0)) return;
    const cost = costOf(l.productId); if (cost == null || !(cost > 0)) { unknown.push(l.productId); return; }
    const after = (q * (Number(l.price) || 0) - (Number(l.disc) || 0) - (Number((odShares || [])[i]) || 0)) / q;
    const net = after / (1 + (Number(rate) || 0) / 100), min = cost * (1 + (Number(floorPct) || 0) / 100);
    if (net < min - 0.005) out.push({ i, productId: l.productId, name: l.name, net: r2(net), min: r2(min), minIncl: r2(min * (1 + (Number(rate) || 0) / 100)) }); });
  return { low: out, unknown };
}

/** تقرير الخصومات اليدوية: حسب الكاشير والسبب والمعتمِد — من الفواتير غير الملغاة */
export function posDiscReport(orders) {
  const by = {}, why = {}, appr = {}; let n = 0, amt = 0, nAppr = 0;
  (orders || []).forEach(o => { if (!o || o.status === 'void' || o.kind === 'return') return; const m = Number(o.manualDisc) || 0; if (!(m > 0)) return;
    n++; amt += m; const add = (M, k) => { const x = M[k] || (M[k] = { k, n: 0, amt: 0 }); x.n++; x.amt = r2(x.amt + m); };
    add(by, o.by || '—'); add(why, o.discReason || '—');
    if (o.dctl && o.dctl.apprBy) { nAppr++; add(appr, o.dctl.apprBy); } });
  const L = (M) => Object.values(M).sort((a, b) => b.amt - a.amt);
  return { n, amt: r2(amt), nAppr, byCashier: L(by), byReason: L(why), byApprover: L(appr) };
}
