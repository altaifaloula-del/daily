/* v56.154 — إيضاح مكافأة نهاية الخدمة (IFRS للمنشآت الصغيرة والمتوسطة 28.41 b, c, e) — يظهر مع المحرك المصحَّح (prov81). قراءة فقط. */
import React, { useMemo, useState } from 'react';
import { Printer, Download, FileText } from 'lucide-react';
import { buildAccounting, money, printA4, makeXlsx, _xe, today } from '../../App.jsx';
import { eosbNote, EOSB_NOTE_DEF } from '../../eosb-note.js';

export function EosNote({ org, ops }) {
  const y = today().slice(0, 4); const [f, setF] = useState({ from: y + '-01-01', to: today() });
  const A = useMemo(() => buildAccounting(org, ops), [org, ops]);
  const R = useMemo(() => eosbNote(A.entries, f.from, f.to), [A, f]);
  const rows = [['المخصص أول الفترة', R.open], ['يضاف: المحمّل على الربح والخسارة (تكلفة الخدمة وإعادة القياس)', R.charge], ['يطرح: المدفوع للموظفين', -R.paid], ...(Math.abs(R.other) > 0.004 ? [['حركات أخرى (رصيد افتتاحي عند التفعيل، أو عكس، أو تسوية على الأرباح المبقاة)', R.other]] : []), ['المخصص آخر الفترة', R.close]];
  const tot = [['إجمالي التكلفة في الربح والخسارة — 28.41(g)', R.charge]];
  const txt = [['وصف الخطة', EOSB_NOTE_DEF.plan], ['طريقة القياس وأساس مبلغ الإنهاء — 28.41(c)', EOSB_NOTE_DEF.method], ['سبب عدم استخدام الطريقة الاكتوارية', EOSB_NOTE_DEF.why], ['السياسة — 28.41(b)', EOSB_NOTE_DEF.gains], ['أساس الاحتساب', EOSB_NOTE_DEF.basis]];
  const pr = () => printA4(org, 'إيضاح: مكافأة نهاية الخدمة', f.from + ' ← ' + f.to, `${txt.map(([h, t]) => `<p><b>${_xe(h)}:</b> ${_xe(t)}</p>`).join('')}<h3 style="font-size:13px">حركة المخصص — 28.41(e)</h3><table><tbody>${rows.map(([a, v], i) => `<tr${i === rows.length - 1 ? ' class="tot"' : ''}><td>${_xe(a)}</td><td class="n">${money(v)}</td></tr>`).join('')}</tbody></table><p>${_xe(tot[0][0])}: ${money(tot[0][1])}</p>`);
  const xl = () => { try { const u = URL.createObjectURL(makeXlsx([{ name: 'إيضاح نهاية الخدمة', rows: [['البند', 'المبلغ'], ...rows, ...tot, [], ...txt] }])), a = document.createElement('a'); a.href = u; a.download = 'ايضاح_نهاية_الخدمة_' + f.to + '.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); } catch { } };
  return (<div className="card" data-eos-note style={{ marginTop: 10 }}>
    <div className="card-h"><div className="card-t"><FileText size={15} color="var(--brass)" />إيضاح مكافأة نهاية الخدمة (28.41)</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><input className="inp" type="date" aria-label="بداية فترة الإيضاح" value={f.from} onChange={e => setF(x => ({ ...x, from: e.target.value }))} /><input className="inp" type="date" aria-label="نهاية فترة الإيضاح" value={f.to} onChange={e => setF(x => ({ ...x, to: e.target.value }))} />
        <button className="btn sm" onClick={pr}><Printer size={13} />طباعة</button><button className="btn sm" onClick={xl}><Download size={13} />Excel</button></div></div>
    {txt.map(([h, t]) => <div key={h} className="note" style={{ marginBottom: 4 }}><b>{h}:</b> {t}</div>)}
    <div className="tw"><table className="tb"><tbody>{rows.map(([a, v], i) => <tr key={a} style={i === rows.length - 1 ? { fontWeight: 800 } : undefined}><td>{a}</td><td className="num" style={{ textAlign: 'end' }}>{money(v)}</td></tr>)}</tbody></table></div>
    <div className="note" data-eos-g>{tot[0][0]}: <b className="num">{money(tot[0][1])}</b></div>
    {!R.ok && <div className="note" style={{ color: 'var(--rose)' }}>الحركة لا تطابق الرصيد — راجع القيود على 2203.</div>}
  </div>);
}
