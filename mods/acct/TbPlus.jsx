/* v56.147 — العرض الموسّع لميزان المراجعة (اختياري من الشاشة، والافتراضي العرض السابق): ستة أعمدة، ومجاميع المجموعات، ومقارنة بالفترة نفسها من السنة السابقة. */
import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { money, makeXlsx, COA_SUBS, coaDefSub, ACC_KIND } from '../../App.jsx';
import { tbMatrix, tbGroups, tbNet, TB_COLS } from '../../gl-core.js';
import { cfPrior } from '../../cf-policy.js';

const H = { oD: 'أول المدة مدين', oC: 'أول المدة دائن', mD: 'حركة مدين', mC: 'حركة دائن', cD: 'آخر المدة مدين', cC: 'آخر المدة دائن' };
const n = (x) => x ? money(x) : '—';
export function TbPlus({ A, LE, from, to, lnOk, plFromOf }) {
  const [grp, setGrp] = useState(false), [cmp, setCmp] = useState(false);
  const cur = useMemo(() => tbMatrix(LE, A.accounts, { from, to, plFrom: from ? plFromOf(from) : '', lnOk }), [LE, A, from, to, lnOk, plFromOf]);
  const pr = from && to ? cfPrior(from, to) : null;
  const prev = useMemo(() => cmp && pr ? tbMatrix(LE, A.accounts, { from: pr.from, to: pr.to, plFrom: plFromOf(pr.from), lnOk }) : null, [cmp, LE, A, pr && pr.from, pr && pr.to, lnOk, plFromOf]);
  const pv = useMemo(() => { const m = {}; ((prev && prev.rows) || []).forEach(r => { m[r.code || '_upl'] = tbNet(r); }); return m; }, [prev]);
  const acc = {}; A.accounts.forEach(a => { acc[a.code] = a; });
  const subOf = (r) => r.upl ? 'eq' : (r.sub || coaDefSub(acc[r.code] || r));
  const ok = (t) => Math.abs(t.oD - t.oC) < 0.011 && Math.abs(t.mD - t.mC) < 0.011 && Math.abs(t.cD - t.cC) < 0.011;
  const cols = [...TB_COLS, ...(prev ? ['pv'] : [])];
  const Row = ({ r, b, label }) => <tr style={b ? { fontWeight: 800 } : undefined}><td className="num">{label ? '' : r.code}</td><td>{label || r.name}</td>
    {TB_COLS.map(k => <td key={k} className="num" style={{ textAlign: 'end' }}>{n(r[k])}</td>)}{prev && <td className="num" style={{ textAlign: 'end' }}>{label ? '' : n(pv[r.code || '_upl'])}</td>}</tr>;
  const xl = () => { try { const rows = [['الرمز', 'الحساب', ...TB_COLS.map(k => H[k]), ...(prev ? ['السنة السابقة (صافي)'] : [])], ...cur.rows.map(r => [r.code, r.name, ...TB_COLS.map(k => r[k]), ...(prev ? [pv[r.code || '_upl'] || 0] : [])]), ['', 'الإجمالي', ...TB_COLS.map(k => cur.tot[k])]];
    const u = URL.createObjectURL(makeXlsx([{ name: 'ميزان المراجعة', rows }])), a = document.createElement('a'); a.href = u; a.download = 'ميزان_المراجعة_' + (to || '') + '.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); } catch { } };
  return (<div data-tbplus>
    <div className="row" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'center', margin: '6px 0 8px' }}>
      <label className="row" style={{ gap: 6, minHeight: 44 }}><input type="checkbox" checked={grp} onChange={e => setGrp(e.target.checked)} aria-label="مجاميع المجموعات" />مجاميع المجموعات</label>
      <label className="row" style={{ gap: 6, minHeight: 44 }}><input type="checkbox" checked={cmp} disabled={!pr} onChange={e => setCmp(e.target.checked)} aria-label="مقارنة بالسنة السابقة" />مقارنة بالفترة نفسها من السنة السابقة{!pr && ' (حدّد الفترة)'}</label>
      <button className="btn sm" onClick={xl}><Download size={13} />Excel</button>
      <span className={'badge ' + (ok(cur.tot) ? 'b-mint' : 'b-amber')} data-tbplus-ok>{ok(cur.tot) ? 'الأعمدة الستة متوازنة ✓' : 'غير متوازن (راجع فرق توزيع المراكز)'}</span>
    </div>
    <div className="tw"><table className="tb"><thead><tr><th>الرمز</th><th>الحساب</th>{TB_COLS.map(k => <th key={k} style={{ textAlign: 'end' }}>{H[k]}</th>)}{prev && <th style={{ textAlign: 'end' }}>{pr.from.slice(0, 4)} صافي</th>}</tr></thead><tbody>
      {grp ? tbGroups(cur.rows, subOf).map(K => <React.Fragment key={K.kind}>
        {K.groups.map(G => <React.Fragment key={G.sub}>{G.rows.map(r => <Row key={r.code || 'upl'} r={r} />)}{K.groups.length > 1 && <Row r={G.tot} b label={'مجموع ' + ((COA_SUBS[G.sub] || {}).ar || G.sub)} />}</React.Fragment>)}
        <Row r={K.tot} b label={'مجموع ' + ((ACC_KIND[K.kind] || {}).ar || K.kind)} /></React.Fragment>)
        : cur.rows.map(r => <Row key={r.code || 'upl'} r={r} />)}
      <Row r={cur.tot} b label="الإجمالي" /></tbody></table></div>
  </div>);
}
