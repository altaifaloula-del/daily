/* v56.171 — الإقفال الدفعة د (CL-02، قرار المالك 2026-12-10): حزمة إيضاحات القوائم المالية.
   السياسات «مسودة» من الإعدادات يعدّلها المحاسب ويعتمدها نصًا بنص؛ الأرقام من الدفاتر وتُطابَق بالميزان؛ طباعة A4 + Excel. */
import React, { useMemo, useState } from 'react';
import { BookOpen, Printer, Download, Check } from 'lucide-react';
import { notesPack, printA4, makeXlsx, money, nowISO, _xe, rpOn, buildPartners } from '../../App.jsx';
import { PartyPick } from '../ui/PartyPick.jsx';   // v56.286 البحث بالاسم في قوائم الموردين والعملاء (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)

const n2 = (v) => (v < 0 ? '(' + money(-v) + ')' : money(v));

export function NotesPack({ org, ops, A, me, commitOrg, say, canEdit, from, to }) {
  const R = useMemo(() => notesPack(org, ops, A, from || '', to || ''), [org, ops, A, from, to]);
  const [ed, setEd] = useState(null);
  const per = (from || 'البداية') + ' ← ' + (to || '');
  const nPol = R.policies.length;
  const approve = async (p, text) => { const t = String(text || '').trim(); if (!t) return say('النص فارغ', 'no'); if (/\[للمحاسب/.test(t)) return say('أكمل الأجزاء بين القوسين [للمحاسب…] قبل الاعتماد', 'no');
    const ok = await commitOrg(d => ({ ...d, fsNotes: { ...(d.fsNotes || {}), texts: { ...(((d.fsNotes || {}).texts) || {}), [p.key]: { text: t, ok: true, by: me.name, at: nowISO() } } } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'fsNotes', need: 'edit', title: 'اعتماد نص إيضاح «' + p.title + '»' });
    if (ok) { setEd(null); say('اعتُمد النص ✓'); } };
  const body = () => { let h = '';
    R.policies.forEach((p, i) => { h += '<h3>' + (i + 1) + '. ' + _xe(p.title) + (p.ok ? '' : ' <small style="color:#b45309">(مسودة)</small>') + '</h3><p>' + _xe(p.text) + '</p>'; });
    R.notes.forEach((x, j) => { h += '<h3>' + (nPol + j + 1) + '. ' + _xe(x.title) + '</h3>';
      if (x.kind === 'bal' || x.kind === 'list') h += '<table><thead><tr><th>البند</th>' + (x.kind === 'bal' ? '<th>أول الفترة</th>' : '') + '<th>' + _xe(x.kind === 'bal' ? 'آخر الفترة' : (x.col || 'الأثر على الأرباح المبقاة')) + '</th></tr></thead><tbody>' + x.rows.map(r => '<tr><td>' + _xe(r.label) + '</td>' + (x.kind === 'bal' ? '<td class="n">' + n2(r.open) + '</td>' : '') + '<td class="n">' + n2(r.close) + '</td></tr>').join('') + (x.total ? '<tr style="font-weight:800"><td>الإجمالي</td><td class="n">' + n2(x.total.open) + '</td><td class="n">' + n2(x.total.close) + '</td></tr>' : '') + '</tbody></table>';
      if (x.warn) h += '<p>' + _xe(x.warn) + '</p>';
      if (x.kind === 'aging') h += '<table><thead><tr><th>الفئة</th><th>الإجمالي</th><th>مخصص الخسائر الائتمانية</th><th>الصافي</th></tr></thead><tbody>' + [...x.ag.rows, { label: 'الإجمالي', ...x.ag.tot }].map(r => '<tr><td>' + _xe(r.label) + '</td><td class="n">' + n2(r.gross) + '</td><td class="n">' + n2(r.allow) + '</td><td class="n">' + n2(r.net) + '</td></tr>').join('') + '</tbody></table>';
      if (x.text) h += '<p>' + _xe(x.text) + '</p>';
      if (x.kind === 'rp') h += '<table><thead><tr><th>الطرف</th><th>العلاقة</th><th>مدين الفترة</th><th>دائن الفترة</th><th>الرصيد آخر الفترة (مدين + / دائن −)</th></tr></thead><tbody>' + x.rp.rows.map(r => '<tr><td>' + _xe(r.label) + '</td><td>' + _xe(r.rel) + '</td><td class="n">' + n2(r.dr) + '</td><td class="n">' + n2(r.cr) + '</td><td class="n">' + n2(r.bal) + '</td></tr>').join('') + (x.rp.kmpN ? '<tr style="font-weight:800"><td colspan="4">' + _xe('مكافآت كبار موظفي الإدارة قصيرة الأجل (' + x.rp.kmpN + ' موظف) — 33.7') + '</td><td class="n">' + n2(x.rp.kmpComp) + '</td></tr>' : '') + '</tbody></table>';
      if (x.kind === 'roll') h += '<table><thead><tr><th>الفئة</th><th>التكلفة أول</th><th>إضافات</th><th>استبعادات</th><th>التكلفة آخر</th><th>المجمّع آخر</th><th>الصافي</th></tr></thead><tbody>' + [...x.roll.rows, { ar: 'الإجمالي', ...x.roll.tot }].map(r => '<tr><td>' + _xe(r.ar) + '</td><td class="n">' + n2(r.cO) + '</td><td class="n">' + n2(r.add) + '</td><td class="n">' + n2(r.dsp) + '</td><td class="n">' + n2(r.cC) + '</td><td class="n">' + n2(r.aC) + '</td><td class="n">' + n2(r.nbC) + '</td></tr>').join('') + '</tbody></table>';
      if (x.kind === 'mv') h += '<table><tbody>' + [['أول الفترة', x.mv.open], ['المحمّل', x.mv.charge], ['المدفوع', -x.mv.paid], ['أخرى', x.mv.other], ['آخر الفترة', x.mv.close]].map(r => '<tr><td>' + _xe(r[0]) + '</td><td class="n">' + n2(r[1]) + '</td></tr>').join('') + '</tbody></table>';
      if (x.kind === 'eq') h += '<table><thead><tr><th>البند</th><th>الرصيد آخر الفترة</th></tr></thead><tbody>' + x.eq.cols.map(c => '<tr><td>' + _xe(c.name) + '</td><td class="n">' + n2(x.eq.rows.close[c.code]) + '</td></tr>').join('') + '</tbody></table>'; });
    return h; };
  const pr = () => printA4(org, 'إيضاحات القوائم المالية', per, body());
  const xl = () => { try { const rows = [['إيضاحات القوائم المالية — ' + per], []];
    R.policies.forEach((p, i) => { rows.push([(i + 1) + '. ' + p.title + (p.ok ? '' : ' (مسودة)')]); rows.push([p.text]); rows.push([]); });
    R.notes.forEach((x, j) => { rows.push([(nPol + j + 1) + '. ' + x.title]);
      if (x.kind === 'bal' || x.kind === 'list') { x.rows.forEach(r => rows.push([r.label, ...(x.kind === 'bal' ? [r.open] : []), r.close])); if (x.total) rows.push(['الإجمالي', x.total.open, x.total.close]); }
      if (x.kind === 'rp') { rows.push(['الطرف', 'العلاقة', 'مدين الفترة', 'دائن الفترة', 'الرصيد آخر الفترة']); x.rp.rows.forEach(r => rows.push([r.label, r.rel, r.dr, r.cr, r.bal])); if (x.rp.kmpN) rows.push(['مكافآت كبار موظفي الإدارة قصيرة الأجل (' + x.rp.kmpN + ')', '', '', '', x.rp.kmpComp]); }
      if (x.kind === 'roll') { rows.push(['الفئة', 'التكلفة أول', 'إضافات', 'استبعادات', 'التكلفة آخر', 'المجمّع آخر', 'الصافي']); [...x.roll.rows, { ar: 'الإجمالي', ...x.roll.tot }].forEach(r => rows.push([r.ar, r.cO, r.add, r.dsp, r.cC, r.aC, r.nbC])); }
      if (x.kind === 'mv') [['أول الفترة', x.mv.open], ['المحمّل', x.mv.charge], ['المدفوع', -x.mv.paid], ['أخرى', x.mv.other], ['آخر الفترة', x.mv.close]].forEach(r => rows.push(r));
      if (x.kind === 'eq') x.eq.cols.forEach(c => rows.push([c.name, x.eq.rows.close[c.code]]));
      if (x.kind === 'aging') { rows.push(['الفئة', 'الإجمالي', 'مخصص الخسائر الائتمانية', 'الصافي']); [...x.ag.rows, { label: 'الإجمالي', ...x.ag.tot }].forEach(r => rows.push([r.label, r.gross, r.allow, r.net])); }
      if (x.text) rows.push([x.text]);
      rows.push([]); });
    const u = URL.createObjectURL(makeXlsx([{ name: 'الإيضاحات', rows }])), a = document.createElement('a'); a.href = u; a.download = 'إيضاحات_القوائم_' + (to || '') + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } catch { say('تعذّر التصدير', 'no'); } };
  const drafts = R.policies.filter(p => !p.ok).length, bad = R.notes.filter(x => !x.ok);
  return (<div className="card" data-fsnotes style={{ marginTop: 12 }}>
    <div className="card-h"><div className="card-t"><BookOpen size={15} color="var(--brass)" />إيضاحات القوائم المالية</div>
      <div className="row" style={{ gap: 6 }}><button className="btn sm" data-fsn-print onClick={pr}><Printer size={13} />طباعة</button><button className="btn sm" onClick={xl}><Download size={13} />Excel</button></div></div>
    <div className="note" data-fsn-state style={{ marginBottom: 8, borderColor: drafts || bad.length ? 'var(--amber)' : undefined }}>
      {drafts ? drafts + ' من ' + nPol + ' نصوص سياسات مسودة — راجعها واعتمدها. ' : 'نصوص السياسات معتمدة. '}{bad.length ? 'إيضاحات لا تطابق الدفتر: ' + bad.map(x => x.title).join('، ') + '.' : 'الإيضاحات الرقمية تطابق الدفاتر.'}</div>
    {R.policies.map((p, i) => <div key={p.key} data-fsn-pol={p.key} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}><b>{i + 1}. {p.title}</b><span className={'badge ' + (p.ok ? 'b-mint' : 'b-amber')}>{p.ok ? 'معتمد' + (p.by ? ' · ' + p.by : '') : 'مسودة'}</span></div>
      {ed && ed.key === p.key ? <><textarea className="inp" rows={4} aria-label={'نص ' + p.title} value={ed.text} onChange={e => setEd(v => ({ ...v, text: e.target.value }))} style={{ width: '100%', marginTop: 6 }} />
        <div className="row" style={{ gap: 6, marginTop: 6 }}><button className="btn sm gh" onClick={() => setEd(null)}>إلغاء</button><button className="btn sm pri" data-fsn-ok onClick={() => approve(p, ed.text)}><Check size={12} />اعتماد النص</button></div></>
        : <div style={{ fontSize: 12.5, color: 'var(--dim)', marginTop: 4, lineHeight: 1.8 }}>{p.text}{canEdit && <button className="btn sm gh" data-fsn-edit style={{ marginInlineStart: 8 }} onClick={() => setEd({ key: p.key, text: p.text })}>تعديل</button>}</div>}
    </div>)}
    {R.notes.map((x, j) => <div key={x.key} data-fsn-note={x.key} style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><b>{nPol + j + 1}. {x.title}</b><span className={'badge ' + (x.ok ? 'b-mint' : 'b-rose')}>{x.ok ? 'يطابق الدفتر' : 'لا يطابق'}</span></div>
      {x.warn && <div className="note" style={{ marginTop: 6 }} data-note-warn>{x.warn}</div>}
      {(x.kind === 'bal' || x.kind === 'list') && <table className="tb" style={{ marginTop: 6 }}><thead><tr><th>البند</th>{x.kind === 'bal' && <th style={{ textAlign: 'end' }}>أول الفترة</th>}<th style={{ textAlign: 'end' }}>{x.kind === 'bal' ? 'آخر الفترة' : (x.col || 'الأثر على الأرباح المبقاة')}</th></tr></thead><tbody>{x.rows.map((r, i) => <tr key={i}><td>{r.label}</td>{x.kind === 'bal' && <td className="num" style={{ textAlign: 'end' }}>{n2(r.open)}</td>}<td className="num" style={{ textAlign: 'end' }}>{n2(r.close)}</td></tr>)}
        {x.total && <tr style={{ fontWeight: 800 }}><td>الإجمالي</td><td className="num" style={{ textAlign: 'end' }}>{n2(x.total.open)}</td><td className="num" style={{ textAlign: 'end' }}>{n2(x.total.close)}</td></tr>}</tbody></table>}
      {x.kind === 'rp' && <table className="tb" style={{ marginTop: 6 }} data-rp-table><thead><tr><th>الطرف</th><th>العلاقة</th><th style={{ textAlign: 'end' }}>مدين الفترة</th><th style={{ textAlign: 'end' }}>دائن الفترة</th><th style={{ textAlign: 'end' }}>الرصيد (مدين + / دائن −)</th></tr></thead><tbody>
        {x.rp.rows.map(r => <tr key={r.key}><td>{r.label}</td><td>{r.rel}</td><td className="num" style={{ textAlign: 'end' }}>{n2(r.dr)}</td><td className="num" style={{ textAlign: 'end' }}>{n2(r.cr)}</td><td className="num" style={{ textAlign: 'end' }}>{n2(r.bal)}</td></tr>)}
        {x.rp.kmpN > 0 && <tr style={{ fontWeight: 800 }}><td colSpan={4}>مكافآت كبار موظفي الإدارة قصيرة الأجل ({x.rp.kmpN} موظف) — 33.7</td><td className="num" style={{ textAlign: 'end' }}>{n2(x.rp.kmpComp)}</td></tr>}</tbody></table>}
      {x.kind === 'roll' && <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }}>التكلفة آخر الفترة {n2(x.roll.tot.cC)} · المجمّع {n2(x.roll.tot.aC)} · الصافي <b>{n2(x.roll.tot.nbC)}</b> (التفصيل بالفئة في الطباعة وExcel)</div>}
      {x.kind === 'mv' && <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }}>أول الفترة {n2(x.mv.open)} + المحمّل {n2(x.mv.charge)} − المدفوع {n2(x.mv.paid)}{x.mv.other ? ' + أخرى ' + n2(x.mv.other) : ''} = <b>{n2(x.mv.close)}</b></div>}
      {x.kind === 'eq' && <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 4 }}>{x.eq.cols.map(c => c.name + ' ' + n2(x.eq.rows.close[c.code])).join(' · ')}</div>}
      {x.kind === 'aging' && <table className="tb" style={{ marginTop: 6 }} data-nd-aging><thead><tr><th>الفئة</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th style={{ textAlign: 'end' }}>المخصص</th><th style={{ textAlign: 'end' }}>الصافي</th></tr></thead><tbody>
        {[...x.ag.rows, { label: 'الإجمالي', ...x.ag.tot }].map((r, i) => <tr key={i} style={i === x.ag.rows.length ? { fontWeight: 800 } : undefined}><td>{r.label}</td><td className="num" style={{ textAlign: 'end' }}>{n2(r.gross)}</td><td className="num" style={{ textAlign: 'end' }}>{n2(r.allow)}</td><td className="num" style={{ textAlign: 'end' }}>{n2(r.net)}</td></tr>)}</tbody></table>}
      {x.text && <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 6, lineHeight: 1.8 }} data-nd-text>{x.text}</div>}
    </div>)}
    {rpOn(org) && canEdit && <RelPartyCfg org={org} ops={ops} me={me} commitOrg={commitOrg} say={say} />}
  </div>);
}

/* v56.187 (RP-01/02): تعليم الأطراف ذات العلاقة وكبار موظفي الإدارة — إعداد في org.relParty، بلا قيود */
function RelPartyCfg({ org, ops, me, commitOrg, say }) {
  const c = org.relParty || {}; const parties = c.parties || [], kmp = (c.kmp || []).map(String);
  const all = useMemo(() => buildPartners(org, ops).map(p => ({ key: String(p.key || p.id), name: p.name || String(p.key || p.id) })).sort((a, b) => a.name.localeCompare(b.name, 'ar')), [org, ops]);
  const emps = (org.employees || []).filter(e => e && e.id);
  const [pk, setPk] = useState(''), [rel, setRel] = useState(''), [ek, setEk] = useState('');
  const save = (next, title) => commitOrg(d => ({ ...d, relParty: { ...(d.relParty || {}), ...next(d.relParty || {}) } }), { actionType: 'settings', targetType: 'system_settings', targetId: 'relParty', need: 'edit', title });
  const addP = async () => { if (!pk) return say('اختر الطرف', 'no'); if (!rel.trim()) return say('اكتب طبيعة العلاقة (مثال: شركة يملكها أحد الشركاء)', 'no');
    if (parties.some(x => x.key === pk)) return say('الطرف معلَّم من قبل', 'no'); const nm = (all.find(a => a.key === pk) || {}).name || pk;
    if (await save(r => ({ parties: [...(r.parties || []), { key: pk, name: nm, relation: rel.trim(), by: me.name, at: nowISO() }] }), 'تعليم طرف ذي علاقة: ' + nm)) { setPk(''); setRel(''); say('أُضيف ✓'); } };
  const delP = (k) => save(r => ({ parties: (r.parties || []).filter(x => x.key !== k) }), 'إزالة طرف ذي علاقة');
  const addE = async () => { if (!ek) return say('اختر الموظف', 'no'); if (kmp.includes(ek)) return say('معلَّم من قبل', 'no');
    if (await save(r => ({ kmp: [...((r.kmp || []).map(String)), ek] }), 'تعليم موظف من كبار الإدارة')) { setEk(''); say('أُضيف ✓'); } };
  const delE = (k) => save(r => ({ kmp: (r.kmp || []).map(String).filter(x => x !== k) }), 'إزالة موظف من كبار الإدارة');
  return (<div data-rp-cfg style={{ borderTop: '1px solid var(--line)', paddingTop: 10, marginTop: 6 }}>
    <b>الأطراف ذات العلاقة (القسم 33)</b>
    <div style={{ fontSize: 12, color: 'var(--dim)', margin: '4px 0 8px', lineHeight: 1.8 }}>عَلِّم كل جهة في دفتر الشركاء لها علاقة بالمنشأة (الشركاء، أقاربهم، شركات يملكونها أو يديرونها)، وكبار موظفي الإدارة. الإيضاح يجمع الأرقام من الدفاتر؛ لا قيود.</div>
    {parties.map(x => <div key={x.key} className="me-row" data-rp-party={x.key}><span className="me-a"><b>{(all.find(a => a.key === x.key) || {}).name || x.name}</b><small>{x.relation}</small></span><button className="btn sm gh" onClick={() => delP(x.key)}>إزالة</button></div>)}
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
      <PartyPick org={org} parties={all.filter(a => !parties.some(x => x.key === a.key))} value={pk} onChange={_k => setPk(_k)} ariaLabel="الطرف ذو العلاقة" emptyLabel="— الطرف —" dataTag="relparty" style={{ minWidth: 220, flex: '1 1 220px' }}><select className="sel" aria-label="الطرف ذو العلاقة" value={pk} onChange={e => setPk(e.target.value)} style={{ minWidth: 200 }}><option value="">— الطرف —</option>{all.filter(a => !parties.some(x => x.key === a.key)).map(a => <option key={a.key} value={a.key}>{a.name}</option>)}</select></PartyPick>
      <input className="inp" aria-label="طبيعة العلاقة" value={rel} onChange={e => setRel(e.target.value)} placeholder="طبيعة العلاقة" style={{ minWidth: 200 }} />
      <button className="btn sm pri" onClick={addP} data-rp-add>إضافة طرف</button></div>
    <div style={{ marginTop: 10 }}><b style={{ fontSize: 13 }}>كبار موظفي الإدارة (33.7)</b></div>
    {kmp.map(k => <div key={k} className="me-row" data-rp-kmp={k}><span className="me-a"><b>{(emps.find(e => String(e.id) === k) || {}).name || k}</b></span><button className="btn sm gh" onClick={() => delE(k)}>إزالة</button></div>)}
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
      <select className="sel" aria-label="موظف من كبار الإدارة" value={ek} onChange={e => setEk(e.target.value)} style={{ minWidth: 200 }}><option value="">— الموظف —</option>{emps.filter(e => !kmp.includes(String(e.id))).map(e => <option key={e.id} value={String(e.id)}>{e.name}</option>)}</select>
      <button className="btn sm pri" onClick={addE} data-rp-kmp-add>إضافة موظف</button></div>
  </div>);
}
