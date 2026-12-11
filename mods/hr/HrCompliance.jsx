/* v56.196 — الموارد البشرية الدفعة أ (HR-01، HR-02؛ قرار المالك 2026-12-11): بطاقة الامتثال
   الشهادات الصحية لمن يعمل في تداول الغذاء، وفترات التجربة التي تنتهي خلال 14 يومًا (نظام العمل م53 المعدّلة)،
   وأيام العيدين المستبعدة من التجربة (نطاقات يُدخلها المالك). عرض وتنبيه فقط. */
import React, { useMemo, useState } from 'react';
import { ShieldCheck, Plus, Trash2 } from 'lucide-react';
import { hlOn, prOn, hlStatus, prDue, hsOn, hhOn, hsRatio, attToday, nowISO } from '../../App.jsx';   // + v56.197

const ST = { none: ['لا شهادة', 'b-rose'], expired: ['منتهية', 'b-rose'], soon: ['تنتهي قريبًا', 'b-amber'], ok: ['سارية', 'b-mint'] };

export function HrCompliance({ org, ops, me, commitOrg, say }) {
  const td = attToday();
  const brN = (id) => ((org.branches || []).find(b => b.id === id) || {}).name || '—';
  const H = useMemo(() => hlStatus(org, td), [org, td]);
  const bad = H.filter(x => x.st !== 'ok');
  const P = useMemo(() => prDue(org, ops, td, 14), [org, ops, td]);
  const hol = ((org.hrProb || {}).holidays) || [];
  const [hf, setHf] = useState({ label: '', from: '', to: '' });
  const addHol = async () => { if (!hf.label.trim() || !hf.from || !hf.to || hf.to < hf.from) return say('أدخل اسم الإجازة وتاريخي البداية والنهاية', 'no');
    if (await commitOrg(o => ({ ...o, hrProb: { ...(o.hrProb || {}), holidays: [...(((o.hrProb || {}).holidays) || []), { label: hf.label.trim(), from: hf.from, to: hf.to, by: me.name, at: nowISO() }] } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'hrProb', need: 'edit', title: 'إضافة إجازة مستبعدة من التجربة: ' + hf.label.trim() })) { setHf({ label: '', from: '', to: '' }); say('أُضيفت ✓'); } };
  const delHol = (i) => commitOrg(o => ({ ...o, hrProb: { ...(o.hrProb || {}), holidays: (((o.hrProb || {}).holidays) || []).filter((_, j) => j !== i) } }),
    { actionType: 'settings', targetType: 'system_settings', targetId: 'hrProb', need: 'edit', title: 'حذف إجازة مستبعدة من التجربة' });
  const S = hsOn(org) ? hsRatio(org) : null;   // v56.197 (HR-03)
  const rm = ((org.hrHours || {}).ramadan) || {}; const [rf, setRf] = useState({ from: rm.from || '', to: rm.to || '' });   // v56.197 (HR-04)
  const saveRm = async () => { if ((rf.from || rf.to) && (!rf.from || !rf.to || rf.to < rf.from)) return say('أدخل بداية رمضان ونهايته', 'no');
    if (await commitOrg(o => ({ ...o, hrHours: { ...(o.hrHours || {}), ramadan: rf.from ? { from: rf.from, to: rf.to } : null } }), { actionType: 'settings', targetType: 'system_settings', targetId: 'hrHours', need: 'edit', title: 'نطاق رمضان لساعات العمل' })) say('حُفظ ✓'); };
  return (<div className="card" data-hr-comp>
    <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />امتثال الموارد البشرية</div></div>
    {hlOn(org) && <div data-hl style={{ marginBottom: 10 }}>
      <b>الشهادات الصحية</b> <span className={'badge ' + (bad.length ? 'b-rose' : 'b-mint')}>{bad.length ? bad.length + ' تحتاج إجراء' : 'كلها سارية'}</span>
      <div style={{ fontSize: 12, color: 'var(--dim)', margin: '4px 0 6px' }}>لمن عُلِّم في ملفه «يتطلب شهادة صحية» ({H.length} موظف). أضف الشهادة من «بيانات ومستندات الموظفين» بنوع «شهادة صحية» وتاريخ انتهائها.</div>
      {bad.map(x => <div key={x.e.id} className="me-row" data-hl-row={x.e.id}><span className="me-a"><b>{x.e.name}</b><small>{brN(x.e.branchId)}{x.doc ? ' · تنتهي ' + x.doc.expiryDate + (x.left < 0 ? ' (منذ ' + -x.left + ' يومًا)' : ' (بعد ' + x.left + ' يومًا)') : ''}</small></span><span className={'badge ' + ST[x.st][1]}>{ST[x.st][0]}</span></div>)}
    </div>}
    {S && <div data-hs style={{ marginBottom: 10 }}>
      <b>نسبة السعوديين</b> <span className="badge b-mint">{S.total.pct}% في المنشأة</span>
      <div style={{ fontSize: 12, color: 'var(--dim)', margin: '4px 0 6px' }}>من الموظفين النشطين حسب الجنسية في ملفاتهم. مؤشر داخلي، وليس حساب «نطاقات» الرسمي (الذي يزن الفئات والأجور ويُقرأ من منصة قوى).{S.total.unknown ? ' ' + S.total.unknown + ' موظف بلا جنسية مسجلة يُعدّ غير سعودي هنا.' : ''}</div>
      <div className="tw"><table className="tb" data-hs-table><thead><tr><th>الفرع</th><th style={{ textAlign: 'end' }}>الموظفون</th><th style={{ textAlign: 'end' }}>سعوديون</th><th style={{ textAlign: 'end' }}>غير سعوديين</th><th style={{ textAlign: 'end' }}>النسبة</th></tr></thead>
        <tbody>{S.rows.map(r => <tr key={r.branchId}><td>{r.name}</td><td className="num" style={{ textAlign: 'end' }}>{r.total}</td><td className="num" style={{ textAlign: 'end' }}>{r.saudi}</td><td className="num" style={{ textAlign: 'end' }}>{r.other}</td><td className="num" style={{ textAlign: 'end' }}>{r.pct}%</td></tr>)}
          <tr style={{ fontWeight: 800 }}><td>المنشأة</td><td className="num" style={{ textAlign: 'end' }}>{S.total.total}</td><td className="num" style={{ textAlign: 'end' }}>{S.total.saudi}</td><td className="num" style={{ textAlign: 'end' }}>{S.total.other}</td><td className="num" style={{ textAlign: 'end' }}>{S.total.pct}%</td></tr></tbody></table></div>
    </div>}
    {hhOn(org) && <div data-hh style={{ marginBottom: 10 }}>
      <b>ساعات العمل الأسبوعية (م98)</b>
      <div style={{ fontSize: 12, color: 'var(--dim)', margin: '4px 0 6px' }}>الحد 48 ساعة أسبوعيًا و36 في رمضان؛ يظهر التحذير في «تقويم التعيين الأسبوعي» للورديات. الزائد عمل إضافي يُدفع بالمادة 107.</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><span style={{ fontSize: 12.5 }}>رمضان هذه السنة:</span>
        <input type="date" className="inp" aria-label="بداية رمضان" style={{ width: 170, flex: '0 0 auto' }} value={rf.from} onChange={e => setRf(f => ({ ...f, from: e.target.value }))} />
        <input type="date" className="inp" aria-label="نهاية رمضان" style={{ width: 170, flex: '0 0 auto' }} value={rf.to} onChange={e => setRf(f => ({ ...f, to: e.target.value }))} />
        <button className="btn sm pri" onClick={saveRm} data-hh-save>حفظ</button></div>
    </div>}
    {prOn(org) && <div data-pr>
      <b>فترات التجربة التي تنتهي خلال 14 يومًا</b> <span className="badge b-amber">{P.length}</span>
      <div style={{ fontSize: 12, color: 'var(--dim)', margin: '4px 0 6px', lineHeight: 1.8 }}>نظام العمل م53 (المعدّلة، نافذة 19-2-2025): التجربة بنص في العقد ومدة لا تتجاوز 180 يومًا، ولا تُحسب منها إجازتا العيدين واليوم الوطني ويوم التأسيس والإجازة المرضية. القرار بالتثبيت أو الإنهاء قبل التاريخ.</div>
      {P.map(x => <div key={x.e.id} className="me-row" data-pr-row={x.e.id}><span className="me-a"><b>{x.e.name}</b><small>{brN(x.e.branchId)} · تنتهي {x.end} (بعد {x.left} يومًا){x.excluded ? ' · استُبعد ' + x.excluded + ' يومًا' : ''}</small></span></div>)}
      {!P.length && <div className="empty">لا تجربة تنتهي خلال 14 يومًا</div>}
      <div style={{ marginTop: 8 }}><b style={{ fontSize: 13 }}>إجازتا العيدين المستبعدتان من التجربة</b> <small style={{ color: 'var(--dim)' }}>(اليوم الوطني ويوم التأسيس مستبعدان آليًا)</small></div>
      {hol.map((h, i) => <div key={i} className="me-row" data-pr-hol={i}><span className="me-a"><b>{h.label}</b><small>{h.from} ← {h.to}</small></span><button className="btn sm gh" onClick={() => delHol(i)} aria-label={'حذف ' + h.label}><Trash2 size={13} /></button></div>)}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
        <input className="inp" aria-label="اسم الإجازة المستبعدة" placeholder="عيد الفطر 1448" value={hf.label} onChange={e => setHf(f => ({ ...f, label: e.target.value }))} style={{ width: 200, flex: '0 0 auto' }} />
        <input type="date" className="inp" aria-label="بداية الإجازة المستبعدة" style={{ width: 170, flex: '0 0 auto' }} value={hf.from} onChange={e => setHf(f => ({ ...f, from: e.target.value }))} />
        <input type="date" className="inp" aria-label="نهاية الإجازة المستبعدة" style={{ width: 170, flex: '0 0 auto' }} value={hf.to} onChange={e => setHf(f => ({ ...f, to: e.target.value }))} />
        <button className="btn sm pri" onClick={addHol} data-pr-hol-add><Plus size={13} />إضافة</button></div>
    </div>}
  </div>);
}
