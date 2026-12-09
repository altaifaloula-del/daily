/* v56.140 — فحص سطور القيد اليدوي (JE-01). دالة نقية: يُفحص ما سيُحفظ فعلًا، فلا يدخل في التوازن سطر يُسقطه الحفظ. */
const num = (v) => Number(v) || 0;
const hal = (v) => Math.round(num(v) * 100);
const amt = (l) => num(l && l.debit) + num(l && l.credit);
export const jeKept = (lines) => (lines || []).filter(l => l && l.code && amt(l) > 0);
/** سبب عدم صلاحية السطور أو '' */
export function jeLinesErr(lines) {
  const L = lines || [];
  for (let i = 0; i < L.length; i++) { const l = L[i] || {}, at = 'السطر ' + (i + 1) + ': ';
    if ([l.debit, l.credit].some(v => { const s = String(v ?? '').trim(); return s !== '' && !(Number.isFinite(Number(s)) && Number(s) >= 0); })) return at + 'مبلغ غير صالح';
    if ([l.debit, l.credit].some(v => Math.abs(num(v) * 100 - hal(v)) > 1e-6)) return at + 'المبلغ بأكثر من هللتين';   // v56.141 (JE-10)
    if (amt(l) > 0 && !l.code) return at + 'مبلغ بلا حساب';
    if (num(l.debit) && num(l.credit)) return at + 'مدين ودائن معًا'; }
  const K = jeKept(L), d = K.reduce((t, l) => t + hal(l.debit), 0), c = K.reduce((t, l) => t + hal(l.credit), 0);
  if (K.length < 2 || !(d > 0)) return 'أكمل البيانات';
  return d === c ? '' : 'فرق ' + (Math.abs(d - c) / 100).toFixed(2);
}
/** v56.141 (JE-08): سبب رفض تصحيح القيد على أحدث نسخة محفوظة، أو ''. was: حالته حين فُتح النموذج */
export function jeEditRace(list, id, was) {
  const j = (list || []).find(x => x && x.id === id); if (!j) return 'حُذف القيد الأصلي — أعد فتح السجل';
  if ((j.status || 'posted') !== (was || 'posted')) return 'تغيّرت حالة القيد أثناء التعديل — أعد فتح السجل';
  return (list || []).some(x => x && x.reverses === id && x.status !== 'rejected') ? 'عُكس القيد أثناء التعديل — أعد فتح السجل' : '';
}
/* v56.142 — دفعة الرقابة. org.jeCtl.on (معطّل افتراضيًا): رقم ثابت للقيد اليدوي (JE-03)، وبيان إلزامي، وسبب العكس وتاريخه (JE-09). */
export const jeCtlOn = (org) => !!(org && org.jeCtl && org.jeCtl.on === true);
/* v56.143 — سياسة الترقيم المعتمدة (قرار المالك 2026-12-09): رمز-سنة المستند-تسلسل من 6 خانات، يبدأ من 1 كل سنة،
   ويُعطى عند الترحيل لا عند الإنشاء (فالمعلّق المحذوف لا يترك فجوة)، ولا يُعاد ترقيم القديم ولا استعمال رقم.
   الدورة سنوية (y، الافتراض) أو شهرية (m): JV-2026-000123 أو JV-2026-03-0001. الصيغتان لا تتصادمان عند التحويل بينهما. */
export const docNoRe = (p) => new RegExp('^' + p + '-(\\d{4})(?:-(\\d{2}))?-(\\d{4,9})$');
export const docNoFmt = (p, key, n) => p + '-' + key + '-' + String(n).padStart(key.length > 4 ? 4 : 6, '0');
/** يرقّم ids المرحّلة بلا رقم في list، بترتيب التاريخ، بعد أعلى رقم لدورة كل منها. يُستدعى داخل الحفظ على أحدث نسخة */
export function docStamp(list, ids, p = 'JV', field = 'jeNo', per = 'y', any = false) {
  const re = docNoRe(p), top = {}, L = list || [], want = new Set(ids || []), m = per === 'm';
  L.forEach(j => { const x = re.exec(String((j && j[field]) || '')); if (x && !!x[2] === m) { const k = x[1] + (x[2] ? '-' + x[2] : ''); top[k] = Math.max(top[k] || 0, +x[3]); } });
  const go = L.filter(j => j && want.has(j.id) && (any || j.status === 'posted') && !j[field] && /^\d{4}-\d{2}-/.test(String(j.date || ''))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!go.length) return L;
  const no = {}; go.forEach(j => { const k = String(j.date).slice(0, m ? 7 : 4); top[k] = (top[k] || 0) + 1; no[j.id] = docNoFmt(p, k, top[k]); });
  return L.map(j => j && no[j.id] ? { ...j, [field]: no[j.id] } : j);
}
export const jeNoPer = (org) => org && org.jeCtl && org.jeCtl.per === 'm' ? 'm' : 'y';
/** يضيف recs إلى أول القائمة ويرقّم المرحّل منها */
export const jeStamp = (list, recs, per) => docStamp([...recs, ...(list || [])], recs.map(r => r.id), 'JV', 'jeNo', per).slice(0, recs.length);
/** JE-04: معرّفات القيود المعلّقة المرتبطة (تصحيح = عكس + مصحّح) تُعتمد أو تُرفض أو تُحذف معًا. يدعم القديم بلا حقل pair */
export function jePairIds(list, j) {
  const L = (list || []).filter(x => x && x.status === 'pending'), ids = new Set([j.id]);
  if (j.pair) L.forEach(x => { if (x.pair === j.pair) ids.add(x.id); });
  else if (j.replaces) L.forEach(x => { if (x.reverses === j.replaces && /^عكس للتصحيح/.test(x.title || '')) ids.add(x.id); });
  else if (j.reverses && /^عكس للتصحيح/.test(j.title || '')) L.forEach(x => { if (x.replaces === j.reverses) ids.add(x.id); });
  return ids;
}
/** JE-09: خطأ سبب العكس أو تاريخه، أو '' */
export function jeRevErr(reason, date, orig) {
  if (String(reason || '').trim().length < 5) return 'اكتب سبب العكس (5 أحرف على الأقل)';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || isNaN(Date.parse(date))) return 'تاريخ العكس غير صالح (سنة-شهر-يوم)';
  return orig && date < String(orig.date || '') ? 'تاريخ العكس قبل تاريخ القيد الأصلي' : '';
}
/* v56.144 — تعميم سياسة الترقيم (قرار المالك 2026-12-09): org.docNo = { on, per } معطّل افتراضيًا.
   السندات RV/PV/OV/TV، وقيد فاتورة المورد BILL، وأمر الشراء PO، والقيد اليدوي JV: رمز-السنة(-الشهر)-تسلسل.
   نقطة البيع: رقم فاتورة متسلسل مستمر لكل جهاز من عدّاد الفواتير (ICV) INV-فرع-جهاز-00000001، ويبقى رقم الطلب اليومي. */
export const docNoOn = (org) => !!(org && org.docNo && org.docNo.on === true);
export const docNoPer = (org) => org && org.docNo && org.docNo.per === 'm' ? 'm' : 'y';
/** الرقم التالي لمستند واحد بتاريخ date */
export function docNoNext(list, field, p, date, per) {
  const k = String(date || '').slice(0, per === 'm' ? 7 : 4), re = docNoRe(p); let top = 0;
  (list || []).forEach(x => { const g = re.exec(String((x && x[field]) || '')); if (g && g[1] + (g[2] ? '-' + g[2] : '') === k) top = Math.max(top, +g[3]); });
  return docNoFmt(p, k, top + 1);
}
export const posInvNo = (bi, dev, icv) => 'INV-' + bi + '-' + dev + '-' + String(icv).padStart(8, '0');
export const posCrnNo = (bi, dev, icv) => 'CRN-' + bi + '-' + dev + '-' + String(icv).padStart(8, '0');
