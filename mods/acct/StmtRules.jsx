/* v56.108 (ت6) — قواعد اقتراح الحساب المقابل لسطر كشف البنك (معطّلة افتراضيًا org.stmtRulesV.on). تقترح ولا ترحّل. المنطق في App.jsx (stmtRuleMatch/stmtRuleCheck). */
import React, { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { stmtRuleCheck, uid } from '../../App.jsx';

const DIR = { any: 'أي اتجاه', in: 'إيداع (وارد)', out: 'سحب (صادر)' };
export function StmtRules({ org, accs, commitOrg, say }) {
  const rules = org.stmtRules || []; const [f, setF] = useState({ text: '', dir: 'any', acc: '', kind: '' }); const [open, setOpen] = useState(false);
  const name = (c) => (accs.find(a => String(a.code) === String(c)) || {}).name || c;
  const save = (fn, title, details) => commitOrg(o => ({ ...o, stmtRules: fn(o.stmtRules || []) }), { actionType: 'settings', targetType: 'system_settings', targetId: 'stmtRules', need: 'post', title, details });
  const add = async () => { const er = stmtRuleCheck(f, accs.map(a => a.code), rules); if (er) return say(er, 'no');
    const r = { id: uid('sr'), text: f.text.trim(), dir: f.dir, acc: String(f.acc), ...(f.kind.trim() ? { kind: f.kind.trim() } : {}) };
    const ok = await save(l => [...l, r], 'أضاف قاعدة اقتراح لسطر الكشف', r.text + ' ← ' + r.acc); if (ok) { setF({ text: '', dir: 'any', acc: '', kind: '' }); say('أُضيفت القاعدة ✓'); } };
  const del = (r) => save(l => l.filter(x => x.id !== r.id), 'حذف قاعدة اقتراح لسطر الكشف', r.text);
  const mv = (i, d) => { const j = i + d; if (j < 0 || j >= rules.length) return; save(l => { const a = l.slice(); [a[i], a[j]] = [a[j], a[i]]; return a; }, 'أعاد ترتيب قواعد اقتراح الكشف', ''); };
  return (<div className="card" data-stmtrules>
    <div className="card-h"><div className="card-t">قواعد اقتراح الحساب المقابل ({rules.length})</div><button className="btn sm gh" onClick={() => setOpen(o => !o)}>{open ? 'إخفاء' : 'عرض وتعديل'}</button></div>
    <div className="hint">أول قاعدة مطابقة تقترح الحساب لسطر الكشف غير المقيَّد؛ <b>تقترح ولا ترحّل</b> — القيد بضغطك ويمر بالاعتماد. بلا مطابقة: الاقتراح القديم.</div>
    {open && <>
      {rules.map((r, i) => <div key={r.id} className="row" style={{ gap: 6, fontSize: 12, marginTop: 4, alignItems: 'center' }} data-stmtrule={r.text}>
        <span className="badge b-dim">{i + 1}</span><span style={{ flex: 1 }}>«{r.text}» · {DIR[r.dir]} ← {r.acc} {name(r.acc)}{r.kind ? ' · نوع: ' + r.kind : ''}</span>
        <button className="btn sm gh" aria-label="أعلى" onClick={() => mv(i, -1)}><ArrowUp size={12} /></button><button className="btn sm gh" aria-label="أسفل" onClick={() => mv(i, 1)}><ArrowDown size={12} /></button>
        <button className="btn sm gh" aria-label="حذف" onClick={() => del(r)}><Trash2 size={12} /></button></div>)}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        <input className="inp" style={{ flex: 1, minWidth: 160 }} placeholder="نص في بيان الكشف (مثل: عمولة)" aria-label="نص القاعدة" value={f.text} onChange={e => setF({ ...f, text: e.target.value })} />
        <select className="sel" aria-label="الاتجاه" value={f.dir} onChange={e => setF({ ...f, dir: e.target.value })}>{Object.entries(DIR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select className="sel" style={{ minWidth: 170 }} aria-label="الحساب المقابل" value={f.acc} onChange={e => setF({ ...f, acc: e.target.value })}><option value="">— الحساب المقابل —</option>{accs.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select>
        <input className="inp" style={{ width: 150 }} maxLength={40} placeholder="نوع الحركة (اختياري)" aria-label="نوع الحركة" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })} data-stmtrule-kind />
        <button className="btn sm pri" data-stmtrule-add onClick={add}><Plus size={13} />إضافة</button></div></>}
  </div>);
}
