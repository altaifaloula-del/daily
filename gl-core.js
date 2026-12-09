/* v56.147 — مصفوفة ميزان المراجعة: أول المدة والحركة وآخر المدة بعمودي مدين ودائن (GL-03)، ومجاميع المجموعات (GL-04)، ومقارنة (GL-05). دالة نقية. */
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const side = (raw) => ({ d: raw > 0 ? r2(raw) : 0, c: raw < 0 ? r2(-raw) : 0 });
/** entries: قيود المحرك؛ lnOk(e, l, kind) فلتر الفرع؛ plFrom أول السنة المالية (الإيراد والمصروف قبله ← سطر «غير مقفلة») */
export function tbMatrix(entries, accounts, { from = '', to = '', plFrom = '', lnOk = () => true } = {}) {
  const kd = {}, M = {}; (accounts || []).forEach(a => { kd[a.code] = a.kind; });
  const at = (c) => M[c] || (M[c] = { o: 0, md: 0, mc: 0 }); let upl = 0;
  (entries || []).forEach(e => { const d = String(e.date || ''); if (to && d > to) return;
    (e.lines || []).forEach(l => { const k = kd[l.code]; if (!lnOk(e, l, k)) return; const raw = (Number(l.debit) || 0) - (Number(l.credit) || 0);
      if (from && d < from) { if (plFrom && d < plFrom && (k === 'rev' || k === 'exp')) upl += raw; else at(l.code).o += raw; return; }
      at(l.code).md += Number(l.debit) || 0; at(l.code).mc += Number(l.credit) || 0; }); });
  const rows = (accounts || []).filter(a => M[a.code] && (Math.abs(M[a.code].o) > 0.004 || M[a.code].md || M[a.code].mc)).map(a => { const x = M[a.code], o = side(x.o), c = side(x.o + x.md - x.mc);
    return { code: a.code, name: a.name, kind: a.kind, sub: a.sub || '', oD: o.d, oC: o.c, mD: r2(x.md), mC: r2(x.mc), cD: c.d, cC: c.c }; });
  if (Math.abs(upl) > 0.004) { const s = side(upl); rows.push({ code: '', name: 'نتيجة سنوات سابقة غير مقفلة', kind: 'equity', sub: 'eq', upl: true, oD: s.d, oC: s.c, mD: 0, mC: 0, cD: s.d, cC: s.c }); }
  return { rows, tot: tbSum(rows) };
}
export const TB_COLS = ['oD', 'oC', 'mD', 'mC', 'cD', 'cC'];
export const tbSum = (rows) => Object.fromEntries(TB_COLS.map(k => [k, r2((rows || []).reduce((t, r) => t + (r[k] || 0), 0))]));
/** صافي آخر المدة بطبيعة الحساب (للمقارنة) */
export const tbNet = (r) => r ? r2((r.kind === 'asset' || r.kind === 'exp') ? r.cD - r.cC : r.cC - r.cD) : 0;
const KORD = ['asset', 'liab', 'equity', 'rev', 'exp'];
/** مجموعات بالنوع ثم التبويب: [{ kind, groups: [{ sub, rows, tot }], tot }] */
export function tbGroups(rows, subOf) {
  return KORD.map(kind => { const R = rows.filter(r => r.kind === kind); if (!R.length) return null; const g = {};
    R.forEach(r => { const s = subOf(r); (g[s] = g[s] || []).push(r); });
    return { kind, tot: tbSum(R), groups: Object.entries(g).map(([sub, rs]) => ({ sub, rows: rs, tot: tbSum(rs) })) }; }).filter(Boolean);
}
