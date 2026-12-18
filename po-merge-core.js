/* v56.328 (طلب المالك 2026-12-16) — دمج عدة أوامر شراء لنفس المورد في فاتورة مورد واحدة، وتنبيه الفاتورة اليدوية بلا أمر شراء مستلم.
   منطق نقي بلا React ولا Firebase (يُختبر في tests/po-merge-328.test.mjs)، تستعمله mods/inv/Suppliers.jsx.

   قرارات المالك:
   • الفاتورة المدمجة تُسجَّل بالكميات المستلمة فقط (بطاقة 2026-12-16 «تُسجَّل المستلمة فقط»): المصدر هو الاستلامات المفحوصة غير المفوترة
     نفسها التي يحوّلها «تحويل لفاتورة» لأمر واحد (grnsToBill)، فلا يُفوتر ما لم يُستلم، والباقي يبقى مطلوبًا من المورد.
   • توصية معلنة بانتظار اعتراض المالك: الدمج لأوامر المورد نفسه والفرع نفسه فقط (قيد الفاتورة يُحمَّل على فرع واحد)،
     وتسامح فرق السعر على إجمالي الفاتورة المدمجة كما هو للفاتورة الواحدة.
   • معطّل افتراضيًا: org.purchaseCfg.mergeInv === true يفعّل الدمج، وorg.purchaseCfg.noPoWarn === true يفعّل التنبيه.

   المحاسبة لا تتغير: قيد الفاتورة في buildAccounting يقفل 2105 من inv.grnRefs (الاستلامات) لا من poId، فالفاتورة المدمجة
   تحمل grnRefs من كل الأوامر، وكل سطر grnRef الخاص به. وحذف الفاتورة (invDelUnlink) يمسح الربط من كل أمر يحمل رقمها أصلًا. */

const arr = (x) => (Array.isArray(x) ? x : []);

export const pmOn = (org) => !!(org && org.purchaseCfg && typeof org.purchaseCfg === 'object' && org.purchaseCfg.mergeInv === true);
export const pmWarnOn = (org) => !!(org && org.purchaseCfg && typeof org.purchaseCfg === 'object' && org.purchaseCfg.noPoWarn === true);

/** الاستلامات القابلة للتحويل لفاتورة — نسخة مطابقة لـ grnsToBill في Suppliers.jsx (فحص نصي في الاختبار يضمن التطابق) */
export const pmGrnsToBill = (p2) => (p2.grns || []).filter(g => g.status === 'done' && !g.invoiceId && !(p2.pinv && (p2.pinv.grnRefs || []).includes(g.id)) && g.lines.some((l, k) => ((g.qc.lines[k] || {}).acc || 0) > 0));

/** فرع الاستلام (للمطابقة بين الأوامر): فرع مستودع الاستلام، وإلا فرع الأمر، وإلا المركز '' */
export const pmBranchOf = (p2, g) => String((g && g.branchId) || (p2 && p2.branchId) || '');
/** فروع الاستلامات القابلة للتحويل في أمر */
export const pmBranches = (p2) => [...new Set(pmGrnsToBill(p2).map(g => pmBranchOf(p2, g)))];

const currencyOf = p => String(p.currency || p.currencyCode || '').trim().toUpperCase();
const LIVE = (p) => p && !['pending', 'rejected', 'cancelled', 'canceled'].includes(p.status);

/** أوامر المورد نفسه (غير الأمر الأساسي) التي يمكن ضمّها إلى فاتورته: فيها استلام غير مفوتر، بلا فاتورة فرق معلّقة، وفي فرع الأساسي نفسه.
 *  تعيد { ok: [أوامر قابلة للضم], other: [{ po, why }] } — other للعرض فقط (لماذا لا يُضم). */
export function pmCandidates(pos, base) {
  const out = { ok: [], other: [] };
  if (!base) return out;
  const br = pmBranches(base); const br0 = br.length === 1 ? br[0] : null;
  arr(pos).forEach(p => {
    if (!p || p.id === base.id || p.supplierId !== base.supplierId || !LIVE(p)) return;
    if (!pmGrnsToBill(p).length) return;
    if (p.pinv) { out.other.push({ po: p, why: 'فاتورة فرق سعر بانتظار الاعتماد' }); return; }
    if (currencyOf(p) !== currencyOf(base)) { out.other.push({ po: p, why: 'عملة الطلب مختلفة أو غير محددة' }); return; }
    const b = pmBranches(p);
    if (br0 === null || b.length !== 1 || b[0] !== br0) { out.other.push({ po: p, why: 'استُلم في فرع آخر' }); return; }
    out.ok.push(p);
  });
  out.ok.sort((a, b) => String(a.poNo || '').localeCompare(String(b.poNo || '')));
  return out;
}

/** (طلب المالك 2026-12-16) البحث في قائمة الضم: برقم أمر الشراء في المنصة، أو رقم فاتورة المورد المسجّل على الاستلام، أو رقم الاستلام،
 *  أو أي رقم مرجعي على الأمر أو استلاماته (كل حقل ينتهي اسمه بـ No أو Ref، كرقم طلب الفرع)، أو ملاحظة الأمر.
 *  المطابقة تتجاهل الأحرف الكبيرة والمسافات والشرطات، والأرقام العربية الهندية تُقرأ كأرقام لاتينية. */
const pmNorm = (s) => String(s == null ? '' : s).replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
  .toLowerCase().replace(/[\s\-_/\\.#]+/g, '');
const refVals = (o) => Object.keys(o || {}).filter(k => /(No|Ref)$/.test(k) && (typeof o[k] === 'string' || typeof o[k] === 'number')).map(k => o[k]);
export function pmRefs(p) {
  if (!p) return [];
  const g = arr(p.grns);
  return [...new Set([p.poNo, p.note, ...refVals(p), ...g.flatMap(x => [x && x.grn, ...refVals(x)])].filter(v => v != null && String(v).trim() !== '').map(String))];
}
export function pmMatch(p, q) {
  const n = pmNorm(q); if (!n) return true;
  return pmRefs(p).some(v => pmNorm(v).includes(n));
}

/** فحص الاختيار قبل الحفظ (على البيانات الحية): يعيد '' أو سبب الرفض بالعربية */
export function pmCheck(pos, ids) {
  const P = arr(ids).map(id => arr(pos).find(p => p && p.id === id));
  if (P.length < 2) return '';
  if (P.some(p => !p)) return 'أحد أوامر الشراء لم يعد موجودًا — حدّث الشاشة';
  if (new Set(P.map(p => p.supplierId)).size > 1) return 'الدمج لأوامر المورد نفسه فقط';
  if (new Set(P.map(currencyOf)).size > 1) return 'عملة الطلب مختلفة أو غير محددة';
  if (P.some(p => !LIVE(p))) return 'أحد أوامر الشراء غير معتمد';
  if (P.some(p => p.pinv)) return 'أحد أوامر الشراء عليه فاتورة فرق سعر بانتظار الاعتماد';
  if (P.some(p => !pmGrnsToBill(p).length)) return 'أحد أوامر الشراء لم يعد فيه استلام غير مفوتر — حدّث الشاشة';
  const br = new Set(P.flatMap(pmBranches));
  if (br.size > 1) return 'الدمج لأوامر الفرع نفسه فقط';
  return '';
}

/** حقول الربط على الفاتورة المدمجة: poId الأمر الأساسي (توافق رجعي)، poIds كلها، poNo أرقامها مفصولة */
export function pmInvLink(base, others) {
  const P = [base, ...arr(others)].filter(Boolean);
  return { poId: base.id, poIds: P.map(p => p.id), poNo: P.map(p => p.poNo || p.id).join('، ') };
}

/** أوامر الفاتورة (poIds، وإلا poId) */
export const pmPoIds = (inv) => { const a = arr(inv && inv.poIds).filter(Boolean); return a.length ? a : (inv && inv.poId ? [inv.poId] : []); };

/** هل فُوتر أي استلام في الفاتورة من شاشة أخرى؟ (الحارس نفسه في postInv لكن عبر كل الأوامر) */
export function pmBilledElsewhere(d, inv) {
  const refs = new Set(arr(inv && inv.grnRefs)); if (!refs.size) return false;
  const ids = new Set(pmPoIds(inv));
  // (مراجعة مستقلة 1) فاتورة فرق معلّقة أخرى على أحد الأوامر لا تُمحى بصمت، واعتماد فاتورة معلّقة يشترط بقاءها على كل أوامرها (لم تُرفض من شاشة أخرى)
  const P = arr(d && d.purchaseOrders).filter(x => x && ids.has(x.id));
  if (P.length !== ids.size || P.some(p => !LIVE(p) || p.supplierId !== inv.supplierId) || new Set(P.map(currencyOf)).size > 1) return true;
  if (P.some(x => x.pinv && x.pinv.id !== inv.id)) return true;
  if (inv.varApprovedBy && (P.length !== ids.size || P.some(x => !x.pinv || x.pinv.id !== inv.id))) return true;
  if (arr(d && d.purchaseOrders).some(P => P && ids.has(P.id) && arr(P.grns).some(g => g && refs.has(g.id) && g.invoiceId && g.invoiceId !== inv.id))) return true;
  return arr(d && d.invoices).some(x => x && x.id !== inv.id && arr(x.grnRefs).some(r => refs.has(r)));
}

/** ترحيل الفاتورة: تُضاف إلى الفواتير، وكل أمر في poIds يأخذ رقمها على استلاماته وفي invoiceIds، وتُزال فاتورة الفرق المعلّقة عنه.
 *  يعيد { next, billed } — billed=true ⇒ next === d بلا تغيير. */
export function pmApply(d, inv) {
  if (pmBilledElsewhere(d, inv)) return { next: d, billed: true };
  const ids = new Set(pmPoIds(inv)), refs = new Set(arr(inv.grnRefs));
  const purchaseOrders = arr(d.purchaseOrders).map(x => !x || !ids.has(x.id) ? x : { ...x, pinv: undefined, invoiceId: x.invoiceId || inv.id, invoiceIds: [...new Set([...(x.invoiceIds || []), inv.id])],
    grns: (x.grns || []).map(g => refs.has(g.id) ? { ...g, invoiceId: inv.id } : g) });
  return { billed: false, next: { ...d, invoices: arr(d.invoices).some(x => x && x.id === inv.id) ? arr(d.invoices) : [inv, ...arr(d.invoices)], purchaseOrders } };
}

/** (مراجعة مستقلة 2) فرق السعر لكل أمر على حدة: { [poId]: { poNet, net, pct } } — صفوف الأمر الأساسي بلا r.po تُنسب إليه.
 *  في الفاتورة المدمجة يُعلَّق الاعتماد إن تجاوز أي أمر التسامح وحده، فلا يُخفي فرقٌ سالب في أمر فرقًا موجبًا في آخر. */
export function pmPoVar(rows, baseId) {
  const r2 = (n) => Math.round(n * 100) / 100, out = {};
  arr(rows).forEach(r => { const k = r.po || baseId; const o = out[k] || (out[k] = { poNet: 0, net: 0, pct: 0 });
    o.poNet += (Number(r.qty) || 0) * (Number(r.poPrice) || 0); o.net += (Number(r.qty) || 0) * (Number(r.price) || 0); });
  Object.values(out).forEach(o => { o.poNet = r2(o.poNet); o.net = r2(o.net); o.pct = o.poNet > 0 ? Math.round((o.net - o.poNet) / o.poNet * 10000) / 100 : 0; });
  return out;
}

/** فاتورة بفرق سعر فوق التسامح: تُعلَّق على كل أوامرها (فلا تُحوَّل استلاماتها مرتين) — لا تُعلَّق إن كان على أحدها فاتورة معلّقة أخرى */
export function pmHold(d, pv) {
  const ids = new Set(pmPoIds(pv));
  const P = arr(d.purchaseOrders).filter(x => x && ids.has(x.id));
  const available = new Set(P.flatMap(pmGrnsToBill).map(g => g.id));
  if (!pv.grnRefs?.length || pv.grnRefs.some(id => !available.has(id)) || pmBilledElsewhere(d, pv) ||
      P.length !== ids.size || P.some(x => x.pinv)) return { next: d, held: false };
  return { held: true, next: { ...d, purchaseOrders: arr(d.purchaseOrders).map(x => x && ids.has(x.id) ? { ...x, pinv: pv } : x) } };
}

/** رفض فاتورة الفرق المعلّقة: تُزال من كل أوامرها ويُسجَّل الرفض على كل منها */
export function pmReject(d, pv, rec) {
  const ids = new Set(pmPoIds(pv));
  if (!ids.size || ![...ids].every(id => arr(d.purchaseOrders).some(p => p.id === id && p.pinv?.id === pv.id))) return d;
  return { ...d, purchaseOrders: arr(d.purchaseOrders).map(x => x && ids.has(x.id) && x.pinv && x.pinv.id === pv.id ? { ...x, pinv: undefined, pinvRejected: [...(x.pinvRejected || []), rec] } : x) };
}

/** تنبيه الفاتورة اليدوية (ليست من أمر شراء): حالة المورد
 *  • unbilled: أوامر فيها استلام غير مفوتر ⇒ يُحوَّل منها بدل فاتورة جديدة (خطر تكرار الشراء)
 *  • none: لا أمر شراء مستلم غير مفوتر لهذا المورد ⇒ تأكد أن البضاعة استُلمت فعلًا
 *  يعيد { kind: 'unbilled'|'none'|'', pos: [أرقام الأوامر] } */
export function pmNoPoState(pos, supplierId) {
  if (!supplierId) return { kind: '', pos: [] };
  const P = arr(pos).filter(p => p && p.supplierId === supplierId && LIVE(p) && pmGrnsToBill(p).length > 0);
  if (P.length) return { kind: 'unbilled', pos: [...new Set(P.map(p => p.poNo || p.id))] };
  // (مراجعة مستقلة 4) استلامات عليها فاتورة فرق سعر بانتظار الاعتماد — ليست «لا أمر مستلم»
  const H = arr(pos).filter(p => p && p.supplierId === supplierId && LIVE(p) && p.pinv && p.pinv.id);
  if (H.length) return { kind: 'held', pos: [...new Set(H.map(p => p.poNo || p.id))] };
  return { kind: 'none', pos: [] };
}

export function pmNoPoMsg(st, supplierName) {
  if (!st || !st.kind) return '';
  if (st.kind === 'unbilled') return 'للمورد «' + (supplierName || '') + '» استلامات غير مفوترة في أوامر الشراء: ' + st.pos.join('، ') + ' — حوّلها لفاتورة من «مستلم لم يُفوتر» بدل فاتورة جديدة حتى لا يُسجَّل الشراء مرتين.';
  if (st.kind === 'held') return 'استلامات المورد «' + (supplierName || '') + '» في أوامر الشراء: ' + st.pos.join('، ') + ' عليها فاتورة بانتظار اعتماد فرق السعر — اعتمدها أو ارفضها بدل فاتورة جديدة حتى لا يُسجَّل الشراء مرتين.';
  return 'لا يوجد أمر شراء مستلم لهذا المورد — تأكد أن البضاعة استُلمت فعلًا قبل تسجيل الفاتورة.';
}

/* v56.333 (طلب المالك 2026-12-16): التحديد المتعدد في قائمة أوامر الشراء.
   الأرشفة = إخفاء من القائمة فقط (قرار المالك على البطاقة «إخفاؤها من القائمة فقط»): لا أثر محاسبي ولا مخزني، وتُلغى بـ«إلغاء الأرشفة».
   لا يُؤرشف إلا أمر انتهى: مستلم كاملًا أو مُقفل أو مرفوض، بلا استلام غير مفوتر ولا فاتورة فرق سعر معلّقة ولا كمية تحت الفحص. */
export const pmArchived = (p) => !!(p && p.archived && p.archived.at);
export function pmArchWhy(p) {
  if (!p) return 'أمر الشراء لم يعد موجودًا — حدّث الشاشة';
  if (!['received', 'closed', 'rejected'].includes(p.status)) return 'تُؤرشف الأوامر المنتهية فقط (مستلمة كاملًا أو مقفلة أو مرفوضة): ' + (p.poNo || '');
  if (p.pinv) return 'عليه فاتورة فرق سعر بانتظار الاعتماد: ' + (p.poNo || '');
  if (pmGrnsToBill(p).length) return 'فيه استلام لم يُفوتر بعد: ' + (p.poNo || '');
  if (arr(p.lines).some(l => (Number(l && l.inQc) || 0) > 0)) return 'فيه كمية تحت الفحص: ' + (p.poNo || '');
  return '';
}
/** أرشفة أو إلغاء أرشفة: on=true يضع archived {at, by} على المؤهَّل فقط، وon=false يحذفه. يعيد { next, done:[poNo] } */
export function pmArchApply(d, ids, on, by, at) {
  const S = new Set(arr(ids)); const done = [];
  const purchaseOrders = arr(d && d.purchaseOrders).map(x => {
    if (!x || !S.has(x.id)) return x;
    if (on) { if (pmArchived(x) || pmArchWhy(x)) return x; done.push(x.poNo); return { ...x, archived: { at, by } }; }
    if (!pmArchived(x)) return x; done.push(x.poNo); const { archived, ...rest } = x; return rest;
  });
  return { next: { ...d, purchaseOrders }, done };
}
/** فاتورة واحدة من المحدد: '' إن صلح، وإلا سبب الرفض. أمر واحد يكفي أن فيه استلامًا غير مفوتر بلا فرق سعر معلّق */
export function pmBulkInvWhy(pos, ids) {
  const P = arr(ids).map(id => arr(pos).find(p => p && p.id === id));
  if (!P.length) return 'حدد أمرًا واحدًا على الأقل';
  if (P.some(p => !p)) return 'أحد أوامر الشراء لم يعد موجودًا — حدّث الشاشة';
  const none = P.filter(p => !pmGrnsToBill(p).length);
  if (none.length) return 'لا استلام غير مفوتر في: ' + none.map(p => p.poNo).join('، ');
  if (P.length === 1) return P[0].pinv ? 'عليه فاتورة فرق سعر بانتظار الاعتماد' : '';
  return pmCheck(pos, ids);
}
