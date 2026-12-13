/* v56.108 (ت6) — قواعد اقتراح الحساب المقابل لسطر كشف البنك (معطّلة افتراضيًا org.stmtRulesV.on). تقترح ولا ترحّل. المنطق في App.jsx (stmtRuleMatch/stmtRuleCheck). */
import React, { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { stmtRuleCheck, uid, stmtBatchCfg, stmtBatchReport, makeXlsx } from '../../App.jsx';
import { AcctPick } from '../ui/AcctPick.jsx';   // v56.223 البحث برقم الحساب أو اسمه (org.uiCfg.acctPick، مطفأ افتراضيًا)

const DIR = { any: 'أي اتجاه', in: 'إيداع (وارد)', out: 'سحب (صادر)' };
export function StmtRules({ org, accs, commitOrg, say, isOwner, journal }) {
  const bc = stmtBatchCfg(org); const [bf, setBf] = useState({ maxAmount: bc.maxAmount ? String(bc.maxAmount) : '', maxCount: bc.maxCount ? String(bc.maxCount) : '' });
  const rules = org.stmtRules || []; const [f, setF] = useState({ text: '', dir: 'any', acc: '', kind: '' }); const [open, setOpen] = useState(false);
  const name = (c) => (accs.find(a => String(a.code) === String(c)) || {}).name || c;
  const save = (fn, title, details) => commitOrg(o => ({ ...o, stmtRules: fn(o.stmtRules || []) }), { actionType: 'settings', targetType: 'system_settings', targetId: 'stmtRules', need: 'post', title, details });
  const add = async () => { const er = stmtRuleCheck(f, accs.map(a => a.code), rules); if (er) return say(er, 'no');
    const r = { id: uid('sr'), text: f.text.trim(), dir: f.dir, acc: String(f.acc), ...(f.kind.trim() ? { kind: f.kind.trim() } : {}) };
    const ok = await save(l => [...l, r], 'أضاف قاعدة اقتراح لسطر الكشف', r.text + ' ← ' + r.acc); if (ok) { setF({ text: '', dir: 'any', acc: '', kind: '' }); say('أُضيفت القاعدة ✓'); } };
  const del = (r) => save(l => l.filter(x => x.id !== r.id), 'حذف قاعدة اقتراح لسطر الكشف', r.text);
  const mv = (i, d) => { const j = i + d; if (j < 0 || j >= rules.length) return; save(l => { const a = l.slice(); [a[i], a[j]] = [a[j], a[i]]; return a; }, 'أعاد ترتيب قواعد اقتراح الكشف', ''); };
  // v56.141 — ضوابط التجهيز الجماعي (مُطفأة افتراضيًا؛ للمالك فقط؛ مسجَّلة في سجل التدقيق)
  const saveBc = (patch, title) => commitOrg(o => ({ ...o, stmtBatchCfg: { ...stmtBatchCfg(o), ...patch } }), { actionType: 'settings', targetType: 'system_settings', targetId: 'stmtBatchCfg', need: 'post', title, details: JSON.stringify(patch) });
  const saveLimits = async () => { const ma = Number(bf.maxAmount) || 0, mc = Math.floor(Number(bf.maxCount) || 0); if (ma < 0 || mc < 0) return say('الحدّان رقمان موجبان أو فارغان', 'no');
    const ok = await saveBc({ maxAmount: ma, maxCount: mc }, 'عدّل حدود التجهيز الجماعي لقيود الكشف'); if (ok) say('حُفظت الحدود ✓'); };
  const exportBatches = () => { const R = stmtBatchReport(journal); if (!R.length) return say('لا دفعات جماعية مسجَّلة بعد (تظهر الدفعات من v56.133 فصاعدًا)', 'no');
    const rows = [['معرّف الدفعة', 'من', 'إلى', 'عدد القيود', 'المجموع', 'الحساب المقابل', 'المُنشئ', 'الحالات', 'رحّلها منشئها بنفسه (تحتاج مراجعة مستقلة)'], ...R.map(b => [b.batchId, b.from, b.to, b.n, b.total, b.acc, b.by, b.statuses, b.selfPosted ? 'نعم' : 'لا'])];
    const blob = makeXlsx([{ name: 'دفعات الكشف', rows }]); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'دفعات_قيود_الكشف.xlsx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); };
  return (<div className="card" data-stmtrules>
    <div className="card-h"><div className="card-t">قواعد اقتراح الحساب المقابل ({rules.length})</div><button className="btn sm gh" onClick={() => setOpen(o => !o)}>{open ? 'إخفاء' : 'عرض وتعديل'}</button></div>
    <div className="hint">أول قاعدة مطابقة تقترح الحساب لسطر الكشف غير المقيَّد؛ <b>تقترح ولا ترحّل</b> — القيد بضغطك ويمر بالاعتماد. بلا مطابقة: الاقتراح القديم.</div>
    {open && <>
      <div className="note" style={{ marginTop: 6 }} data-stmt-batchcfg>
        <b>ضوابط التجهيز الجماعي</b> (مُطفأة افتراضيًا — قرار المالك)
        <label className="row" style={{ gap: 8, marginTop: 6, alignItems: 'center', minHeight: 44 }}><input type="checkbox" disabled={!isOwner} checked={bc.pendingAlways} onChange={e => saveBc({ pendingAlways: e.target.checked }, e.target.checked ? 'فعّل: الدفعة الجماعية تُجهَّز معلّقة دائمًا' : 'أطفأ: الدفعة الجماعية معلّقة دائمًا')} data-bc-pending /> الدفعة الجماعية تُجهَّز <b>بانتظار اعتماد شخص آخر</b> ولو كان الضاغط مالكًا (يلزم معتمد آخر)</label>
        <label className="row" style={{ gap: 8, alignItems: 'center', minHeight: 44 }}><input type="checkbox" disabled={!isOwner} checked={bc.learnIndependent} onChange={e => saveBc({ learnIndependent: e.target.checked }, e.target.checked ? 'فعّل: التعلّم من القيود المعتمدة باعتماد مستقل فقط' : 'أطفأ: التعلّم من القيود المعتمدة باعتماد مستقل فقط')} data-bc-learn /> لا يتعلّم النظام من قيد رحّله منشئه بنفسه (اعتماد مستقل فقط)</label>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 6 }}>
          <label>حد مجموع الدفعة (ر.س) — فوقه تُجهَّز معلّقة<input className="inp n" inputMode="decimal" style={{ width: 130, display: 'block' }} disabled={!isOwner} value={bf.maxAmount} onChange={e => setBf({ ...bf, maxAmount: e.target.value.replace(/[^\d.]/g, '') })} data-bc-max-amount /></label>
          <label>سقف عدد القيود لغير المالك<input className="inp n" inputMode="numeric" style={{ width: 110, display: 'block' }} disabled={!isOwner} value={bf.maxCount} onChange={e => setBf({ ...bf, maxCount: e.target.value.replace(/[^\d]/g, '') })} data-bc-max-count /></label>
          <button className="btn sm pri" disabled={!isOwner} onClick={saveLimits} data-bc-save>حفظ الحدّين</button>
          <button className="btn sm" onClick={exportBatches} data-bc-report>تقرير الدفعات (Excel)</button></div>
        <div className="hint">فارغ أو صفر = بلا حد. التعديل للمالك فقط ويُسجَّل في سجل التدقيق. تقرير الدفعات يُظهر ما رحّله منشئه بنفسه ليراجعه محاسب مستقل.</div></div>
      {rules.map((r, i) => <div key={r.id} className="row" style={{ gap: 6, fontSize: 12, marginTop: 4, alignItems: 'center' }} data-stmtrule={r.text}>
        <span className="badge b-dim">{i + 1}</span><span style={{ flex: 1 }}>«{r.text}» · {DIR[r.dir]} ← {r.acc} {name(r.acc)}{r.kind ? ' · نوع: ' + r.kind : ''}</span>
        <button className="btn sm gh" aria-label="أعلى" onClick={() => mv(i, -1)}><ArrowUp size={12} /></button><button className="btn sm gh" aria-label="أسفل" onClick={() => mv(i, 1)}><ArrowDown size={12} /></button>
        <button className="btn sm gh" aria-label="حذف" onClick={() => del(r)}><Trash2 size={12} /></button></div>)}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        <input className="inp" style={{ flex: 1, minWidth: 160 }} placeholder="نص في بيان الكشف (مثل: عمولة)" aria-label="نص القاعدة" value={f.text} onChange={e => setF({ ...f, text: e.target.value })} />
        <select className="sel" aria-label="الاتجاه" value={f.dir} onChange={e => setF({ ...f, dir: e.target.value })}>{Object.entries(DIR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <AcctPick org={org} accounts={accs} value={f.acc} onChange={_acc => setF({ ...f, acc: _acc })} ariaLabel="الحساب المقابل" emptyLabel="— الحساب المقابل —"><select className="sel" style={{ minWidth: 170 }} aria-label="الحساب المقابل" value={f.acc} onChange={e => setF({ ...f, acc: e.target.value })}><option value="">— الحساب المقابل —</option>{accs.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick>
        <input className="inp" style={{ width: 150 }} maxLength={40} placeholder="نوع الحركة (اختياري)" aria-label="نوع الحركة" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })} data-stmtrule-kind />
        <button className="btn sm pri" data-stmtrule-add onClick={add}><Plus size={13} />إضافة</button></div></>}
  </div>);
}
