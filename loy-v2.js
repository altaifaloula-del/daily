/* v56.158 — نقاط الولاء بالتوزيع النسبي (مفتاح org.loyV2.on، معطّل افتراضيًا). قرارات المالك 2026-12-09 بعد رأي المجلس والمراجعة المستقلة:
   (1) النقاط الممنوحة مع الشراء تُقاس بالتوزيع النسبي (القسم 23، 23A.11؛ IFRS 15 B40–B42، المثال 52): حصة النقاط = صافي الفاتورة × ق ÷ (صافي الفاتورة + ق)،
       ق = النقاط × قيمة النقطة بعد الضريبة × نسبة الاستبدال المتوقعة (100% حتى توفر 12 شهرًا من البيانات).
   (2) الاستبدال والانتهاء يُطفئان الالتزام بالقيمة الدفترية للنقطة (لا الاسمية) — دفعات بالأقدم أولًا لكل عميل.
   (3) استبدال النقاط المجانية (يدوية وأعياد الميلاد) يعكس المصروف الترويجي ويخفض الإيراد؛ نقاط الإحالة مستثناة (خدمة مقابلة).
   التطبيق في التسوية الشهرية القائمة: القيود اليومية لا تتغير؛ يُضاف سطرا «تسوية القيمة الدفترية» و«إعادة تصنيف المجانية». الضريبة لا تتغير (رأي أخصائي الضريبة). */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const loyV2On = (org) => !!(org && org.loyV2 && org.loyV2.on);
const ms = (t) => { const v = Date.parse((t && t.at) || ''); return isNaN(v) ? 0 : v; };
const ymOf = (t) => { const v = ms(t); if (!v) return String((t && t.at) || '').slice(0, 7); const d = new Date(v); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
/** نوع الحركة من معرّفها */
export function loyKind(t) {
  const id = String((t && t.id) || ''), p = Number(t && t.pts) || 0;
  if (/:e$/.test(id)) return 'earn'; if (/:r$/.test(id)) return 'redeem'; if (/:ve$/.test(id) || /:rd$/.test(id)) return 'unearn';
  if (/^ex:/.test(id)) return 'expire'; if (/^rw:/.test(id) && !/:undo$/.test(id)) return 'prize'; if (/:undo$/.test(id)) return 'undo';
  if (/^bd:/.test(id)) return 'gift'; if (/^rf:/.test(id)) return 'referral'; if (/^la/.test(id)) return p >= 0 ? 'gift' : 'giftfix';
  return p >= 0 ? 'other+' : 'other-';
}
/** حصة النقاط من فاتورة (بعد الضريبة) بالتوزيع النسبي */
export function loyShare(order, pts, pv, rate, redeemRatio = 1) {
  const t = Number(order && order.total) || 0, v = Number(order && order.vat) || 0, net = t - v, kk = t ? net / t : 100 / (100 + (Number(rate) || 0));
  const pvO = order && order.loyalty && order.loyalty.pv != null ? Number(order.loyalty.pv) || 0 : Number(pv) || 0;
  const N = (Number(pts) || 0) * pvO * kk * (Number(redeemRatio) || 1);
  return r2(net > 0 ? net * N / (net + N) : N);
}
/** الدفعات حتى asOf (شامل): القيمة الدفترية القائمة، وما استُهلك لكل شهر بحسب النوع والمصدر. orders: فواتير نقطة البيع */
export function loyLedger(loyDoc, orders, { pv = 0, rate = 15, asOf = '', from = '' } = {}) {
  const k = 100 / (100 + (Number(rate) || 0)), nominal = (p) => p * (Number(pv) || 0) * k, byId = {};
  (orders || []).forEach(o => { if (o && o.id) byId[o.id] = o; });
  const cut = asOf ? Date.parse(asOf + 'T23:59:59.999') : Infinity, T = ((loyDoc && loyDoc.tx) || []).filter(t => ms(t) <= cut).slice().sort((a, b) => ms(a) - ms(b));
  const lots = {}, M = {}, bump = (m, key, v) => { const x = M[m] = M[m] || { freeRedeem: 0, redeem: 0, expire: 0, prize: 0 }; x[key] = r2(x[key] + v); };
  T.forEach(t => { const ph = t.phone || '', p = Number(t.pts) || 0, kd = loyKind(t), L = lots[ph] = lots[ph] || [], m = ymOf(t);
    if (p > 0) { let val = nominal(p);
      if (kd === 'earn') { const o = byId[String(t.id).replace(/:e$/, '')]; if (o) val = loyShare(o, p, pv, rate); }
      L.push({ oid: kd === 'earn' ? String(t.id).replace(/:e$/, '') : '', pts: p, val, free: kd === 'gift' }); return; }
    let need = -p, used = 0, usedFree = 0;
    const take = (lot) => { if (need <= 0 || lot.pts <= 0) return; const u = Math.min(lot.pts, need), v = lot.val * u / lot.pts; lot.val -= v; lot.pts -= u; need -= u; used += v; if (lot.free) usedFree += v; };
    if (kd === 'unearn') { const oid = String(t.id).replace(/:(ve|rd)$/, ''); L.filter(l => l.oid === oid).forEach(take); }
    if (kd === 'giftfix') L.filter(l => l.free).forEach(take);
    L.forEach(take);   // الأقدم أولًا
    if (kd === 'redeem' || kd === 'prize') { bump(m, kd, used); bump(m, 'freeRedeem', usedFree); } else if (kd === 'expire') bump(m, 'expire', used); });
  const target = r2(Object.values(lots).reduce((a, L) => a + L.reduce((b, l) => b + l.val, 0), 0));
  return { target, months: M, pts: Object.values(lots).reduce((a, L) => a + L.reduce((b, l) => b + l.pts, 0), 0) };
}
/** سطور التسوية الإضافية لشهر: قبل = رصيد 2106 في الدفاتر آخر الشهر بعد سطور التسوية القائمة. trueUp > 0 ⇒ الالتزام أعلى من الدفتري ⇒ مدين 2106 دائن 4101 */
export function loyV2Adj(L, month, bal2106After) {
  const trueUp = r2((Number(bal2106After) || 0) - L.target), free = r2(((L.months[month] || {}).freeRedeem) || 0);
  return { target: L.target, bal: r2(bal2106After), trueUp, freeRedeem: free };
}
