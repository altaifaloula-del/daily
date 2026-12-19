/* v56.376 — قرار المجلس 10 (QRF-07، طلب المالك «بالترتيب»): «تقييم ما بعد التسليم» بدل تقييم المطعم لفروع الأثاث والسجاد.
   مطفأ افتراضيًا (org.qrCfg.dlv). الفرع المنشور بنوع 'dlv' يحمل بنوده في qr_branches/{id}.items (1–8 بنود)، والتقييم يُحفظ
   بخانات ثابتة r1..rN مع نسخة من البنود (labels) — القواعد تشترط أن labels = بنود الفرع لحظة الإرسال، فلا يتغير معنى تقييم قديم
   إن عُدّلت البنود لاحقًا. تقييمات المطعم القديمة (ratings بمفاتيح الطعام) تبقى كما هي وتُحسب كما كانت. دوال نقية. */
export const QR_DLV_MAX = 8;
export const QR_DLV_TPL = ['الالتزام بموعد التسليم', 'حالة المنتج عند الوصول', 'فريق التوصيل والتركيب', 'خدمة المعرض والبائع', 'خدمة ما بعد البيع'];
export const qrDlvOn = (org) => !!(((org || {}).qrCfg) || {}).dlv;
export const qrIsDlv = (f) => !!f && f.kind === 'dlv' && Array.isArray(f.labels);
export const qrDlvKey = (i) => 'r' + (i + 1);
/** بنود الفرع بعد التنظيف: نصوص مقصوصة بلا تكرار، 1–8 */
export function qrDlvClean(list) {
  const out = []; (Array.isArray(list) ? list : String(list || '').split('\n')).forEach(x => { const t = String(x || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (t && !out.includes(t)) out.push(t); });
  return out.slice(0, QR_DLV_MAX);
}
export function qrDlvErr(list) {
  const raw = (Array.isArray(list) ? list : String(list || '').split('\n')).map(x => String(x || '').trim()).filter(Boolean);
  const c = qrDlvClean(list);
  if (!c.length) return 'أضف بندًا واحدًا على الأقل';
  if (raw.length > QR_DLV_MAX) return 'الحد ' + QR_DLV_MAX + ' بنود';
  if (c.some(x => x.length < 2)) return 'كل بند حرفان على الأقل';
  if (new Set(raw.map(x => x.replace(/\s+/g, ' ').slice(0, 40))).size !== raw.length) return 'بند مكرر';
  return '';
}
/** بنود تقييم واحد: ما بعد التسليم من labels، والمطعم من البنود الثابتة (foodItems = QR_ITEMS) */
export function qrItemsOf(f, foodItems) {
  if (qrIsDlv(f)) return f.labels.map((label, i) => ({ key: qrDlvKey(i), label, dlv: true }));
  return foodItems || [];
}
/** قيمة بند (من قائمة موحّدة) في تقييم: بنود التسليم تُطابق بالاسم، وبنود المطعم بالمفتاح */
export function qrRatingOf(f, item) {
  const R = (f && f.ratings) || {};
  if (item && item.dlv) { if (!qrIsDlv(f)) return 0; const i = f.labels.indexOf(item.label); return i >= 0 ? (Number(R[qrDlvKey(i)]) || 0) : 0; }
  if (qrIsDlv(f)) return 0;
  return Number(R[item && item.key]) || 0;
}
/** البنود الموحّدة لمجموعة تقييمات: بنود المطعم إن وُجد تقييم مطعم، ثم بنود التسليم بالاسم (بلا تكرار) */
export function qrItemsAll(fb, foodItems) {
  const L = fb || [], out = [];
  if (L.some(f => !qrIsDlv(f))) out.push(...(foodItems || []));
  const seen = new Set(); L.forEach(f => { if (qrIsDlv(f)) f.labels.forEach(l => { if (!seen.has(l)) { seen.add(l); out.push({ key: 'dlv:' + l, label: l, dlv: true }); } }); });
  return out;
}
/** المستند المرسَل من الصفحة العامة لفرع «ما بعد التسليم» — بالشكل الذي تقبله القواعد */
export function qrDlvDoc({ branchId, items, ratings, comment, orderNo }) {
  const r = {}; (items || []).forEach((_, i) => { r[qrDlvKey(i)] = Number(ratings && ratings[qrDlvKey(i)]) || 0; });
  const t = String(orderNo || '').trim().slice(0, 20);
  return { branchId, kind: 'dlv', labels: [...(items || [])], ratings: r, comment: String(comment || '').trim().slice(0, 1000), orderNo: t || null, source: 'qr' };
}
/** مستند الفرع العام: يحفظ النوع والبنود عند التفعيل/الإيقاف/تحديث الاسم (كان setDoc يمحو أي حقل غير الاسم والحالة) */
export function qrBranchDoc(b, company, active, prev, dlv) {
  const d = { name: String((b && b.name) || '').slice(0, 80), company: String(company || '').slice(0, 80), active: !!active };
  const mode = dlv !== undefined ? dlv : (prev && prev.mode === 'dlv' ? prev.items : null);
  if (mode && qrDlvClean(mode).length) { d.mode = 'dlv'; d.items = qrDlvClean(mode); }
  return d;
}
