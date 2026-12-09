/* v56.140 — فحص سطور القيد اليدوي (JE-01). دالة نقية: يُفحص ما سيُحفظ فعلًا، فلا يدخل في التوازن سطر يُسقطه الحفظ. */
const num = (v) => Number(v) || 0;
const amt = (l) => num(l && l.debit) + num(l && l.credit);
export const jeKept = (lines) => (lines || []).filter(l => l && l.code && amt(l) > 0);
/** سبب عدم صلاحية السطور أو '' */
export function jeLinesErr(lines) {
  const L = lines || [];
  for (let i = 0; i < L.length; i++) { const l = L[i] || {}, at = 'السطر ' + (i + 1) + ': ';
    if ([l.debit, l.credit].some(v => { const s = String(v ?? '').trim(); return s !== '' && !(Number.isFinite(Number(s)) && Number(s) >= 0); })) return at + 'مبلغ غير صالح';
    if (amt(l) > 0 && !l.code) return at + 'مبلغ بلا حساب';
    if (num(l.debit) && num(l.credit)) return at + 'مدين ودائن معًا'; }
  const K = jeKept(L), d = K.reduce((t, l) => t + num(l.debit), 0), c = K.reduce((t, l) => t + num(l.credit), 0);
  if (K.length < 2 || !(d > 0)) return 'أكمل البيانات';
  return Math.abs(d - c) < 0.005 ? '' : 'فرق ' + Math.abs(d - c).toFixed(2);
}
