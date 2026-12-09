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
