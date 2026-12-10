/* v56.164 — الأصول الثابتة الدفعة ب (FA-02/FA-03، قرار المالك 2026-12-10؛ IFRS for SMEs 17.31):
   إيضاح حركة الأصول الثابتة بالفئة من السجل، مع مطابقة الإجمالي لأرصدة الدفتر، وإعداد العمر الافتراضي لكل فئة. */
import React, { useMemo, useState } from 'react';
import { Download, Layers } from 'lucide-react';
import { faRoll, faCats, money, makeXlsx, uid, today } from '../../App.jsx';

const COLS = [['cO', 'التكلفة أول الفترة'], ['add', 'إضافات'], ['dsp', 'استبعادات'], ['cC', 'التكلفة آخر الفترة'], ['aO', 'المجمّع أول الفترة'], ['dep', 'إهلاك الفترة'], ['imp', 'هبوط (صافي)'], ['aD', 'مجمّع المستبعد'], ['aC', 'المجمّع آخر الفترة'], ['nbC', 'الصافي آخر الفترة']];

export function FaRoll({ org, ops, A, commitOrg, say, canEdit }) {
  const [from, setFrom] = useState(today().slice(0, 4) + '-01-01'); const [to, setTo] = useState(today());
  const [cfg, setCfg] = useState(null);
  const R = useMemo(() => faRoll(org, ops, A.entries, from, to), [org, ops, A, from, to]);
  const xl = () => { try { const rows = [['الفئة', 'العدد', ...COLS.map(c => c[1])], ...R.rows.map(r => [r.ar, r.n, ...COLS.map(c => r[c[0]])]), ['الإجمالي', R.tot.n, ...COLS.map(c => R.tot[c[0]])], [], ['الدفتر: 1701', R.gl.cost], ['الدفتر: 1791 + الهبوط', R.gl.acc]];
    const u = URL.createObjectURL(makeXlsx([{ name: 'حركة الأصول الثابتة', rows }])), a = document.createElement('a'); a.href = u; a.download = 'حركة_الأصول_' + from + '_' + to + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } catch { say('تعذّر التصدير', 'no'); } };
  const saveCfg = async () => {
    const life = {}; cfg.cats.forEach(c => { const v = Number(c.life); if (v > 0) life[c.id] = v; });
    const extra = cfg.cats.filter(c => c.extra && String(c.ar).trim()).map(c => ({ id: c.id, ar: String(c.ar).trim() }));
    const ok = await commitOrg(d => ({ ...d, faCat: { ...(d.faCat || {}), life, extra } }), { actionType: 'settings', targetType: 'system_settings', targetId: 'faCat', need: 'edit', title: 'فئات الأصول الثابتة والعمر الافتراضي', details: Object.entries(life).map(([k, v]) => k + ':' + v).join(' · ') });
    if (ok) { setCfg(null); say('حُفظت الفئات ✓'); } };
  return (<div className="card" data-faroll style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t"><Layers size={15} color="var(--brass)" />حركة الأصول الثابتة بالفئة</div>
      <div className="row" style={{ gap: 6 }}>{canEdit && <button className="btn sm gh" data-facat-cfg onClick={() => setCfg({ cats: faCats(org).map(c => ({ ...c, life: c.life || '', extra: !!(org.faCat && (org.faCat.extra || []).some(x => x.id === c.id)) })) })}>الفئات والعمر</button>}
        <button className="btn sm" onClick={xl}><Download size={13} />Excel</button></div></div>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
      <input type="date" className="inp" aria-label="بداية الفترة" value={from} onChange={e => setFrom(e.target.value)} style={{ maxWidth: 170 }} />
      <input type="date" className="inp" aria-label="نهاية الفترة" value={to} onChange={e => setTo(e.target.value)} style={{ maxWidth: 170 }} /></div>
    <div className="tw"><table className="tb"><thead><tr><th>الفئة</th>{COLS.map(c => <th key={c[0]} style={{ textAlign: 'end' }}>{c[1]}</th>)}</tr></thead>
      <tbody>{R.rows.map(r => <tr key={r.id} data-faroll-row={r.id}><td style={{ fontWeight: 600 }}>{r.ar} <span style={{ color: 'var(--faint)', fontSize: 10.5 }}>({r.n})</span></td>{COLS.map(c => <td key={c[0]} className="num" style={{ textAlign: 'end' }}>{money(r[c[0]])}</td>)}</tr>)}
        {R.rows.length === 0 && <tr><td colSpan={COLS.length + 1}><div className="empty">لا أصول مموَّلة في الفترة.</div></td></tr>}
        {R.rows.length > 0 && <tr style={{ fontWeight: 800 }} data-faroll-tot><td>الإجمالي</td>{COLS.map(c => <td key={c[0]} className="num" style={{ textAlign: 'end' }}>{money(R.tot[c[0]])}</td>)}</tr>}</tbody></table></div>
    <div className="note" data-faroll-gl style={{ marginTop: 8, borderColor: R.gl.okCost && R.gl.okAcc ? undefined : 'var(--rose)' }}>
      المطابقة مع الدفتر في {to}: التكلفة 1701 = {money(R.gl.cost)} {R.gl.okCost ? '✓ تطابق' : '— فرق ' + money(R.gl.cost - R.tot.cC) + ' (قيد على 1701 خارج السجل؟)'} · المجمّع 1791 والهبوط = {money(R.gl.acc)} {R.gl.okAcc ? '✓ تطابق' : '— فرق ' + money(R.gl.acc - R.tot.aC)}
      {R.unc > 0 && <div style={{ color: 'var(--amber)', marginTop: 4 }} data-faroll-unc>{R.unc} أصل غير مصنّف — صنّفه من «تعديل» ليظهر في فئته.</div>}
      <div style={{ color: 'var(--faint)', marginTop: 4, fontSize: 11 }}>الأصول «بلا قيد شراء» خارج الدفتر فلا تدخل الإيضاح. الفئة في السجل فقط ولا تغيّر أي قيد.</div>
    </div>
    {cfg && <div className="card" data-facat-form style={{ marginTop: 10, background: 'rgba(200,162,74,.05)' }}>
      <div className="lbl">العمر الافتراضي لكل فئة (سنوات) — يُقترح عند تسجيل أصل جديد ويُعدَّل لكل أصل؛ فارغ = بلا اقتراح</div>
      {cfg.cats.map((c, i) => <div key={c.id} className="row" style={{ gap: 8, alignItems: 'center', marginTop: 6 }}>
        {c.extra ? <input className="inp" aria-label={'اسم الفئة ' + (i + 1)} value={c.ar} onChange={e => setCfg(v => ({ cats: v.cats.map((x, j) => j === i ? { ...x, ar: e.target.value } : x) }))} style={{ flex: 1 }} /> : <span style={{ flex: 1 }}>{c.ar}</span>}
        <input className="inp n" inputMode="decimal" aria-label={'عمر ' + c.ar} value={c.life} onChange={e => setCfg(v => ({ cats: v.cats.map((x, j) => j === i ? { ...x, life: e.target.value.replace(/[^\d.]/g, '') } : x) }))} style={{ maxWidth: 110 }} /></div>)}
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn sm gh" onClick={() => setCfg(v => ({ cats: [...v.cats, { id: uid('fc'), ar: '', life: '', extra: true }] }))}>+ فئة</button>
        <button className="btn sm gh" onClick={() => setCfg(null)}>إلغاء</button><button className="btn sm pri" data-facat-save onClick={saveCfg}>حفظ</button></div>
    </div>}
  </div>);
}
