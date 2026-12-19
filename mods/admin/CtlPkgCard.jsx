/* v56.369 — قرار المجلس 1: «حزمة الضوابط الموصى بها» بتاريخ سريان (org.ctlPkg، مطفأة افتراضيًا).
   الجدولة لا تغيّر شيئًا. من تاريخ السريان يطبّقها مسؤول النظام بضغطة وتأكيد، فتُكتب مفاتيح الضوابط بالشكل الذي تكتبه بطاقاتها. */
import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { CTL_PKG, CTL_PKG_SEPARATE, ctlPkgCfg, ctlPkgRows, ctlPkgDefaultFrom, ctlPkgScheduleErr, ctlPkgDue, ctlPkgApply } from '../../ctl-pkg.js';
import { nowISO, today } from '../../App.jsx';
import { fpLockedTo, canApproveJe } from '../../App.jsx';

export function ctlPkgBadge(org) {
  const c = ctlPkgCfg(org);
  if (c.appliedAt) return { k: 'on', t: 'طُبّقت' };
  if (ctlPkgDue(org, today())) return { k: 'warn', t: 'حان موعدها' };
  if (c.on) return { k: 'info', t: 'مجدولة من ' + c.from };
  return { k: 'off', t: 'غير مجدولة' };
}

export default function CtlPkgCard({ org, commitOrg, say, isAdm, me }) {
  const c = ctlPkgCfg(org); const rows = ctlPkgRows(org); const due = ctlPkgDue(org, today());
  const [from, setFrom] = useState(c.from || ctlPkgDefaultFrom(today()));
  const [keys, setKeys] = useState(c.keys);
  const tgl = (k) => setKeys(ks => ks.includes(k) ? ks.filter(x => x !== k) : [...ks, k]);
  const byName = (me && (me.name || me.email)) || '';
  // معتمدون آخرون: بلا معتمد ثانٍ تُؤجَّل ضوابط «الشخص الثاني» حتى لا يتوقف الترحيل والسداد
  const approvers = ((org && org.users) || []).filter(u => u && u.active !== false && !u.disabled && !(me && ((u.id && u.id === me.id) || (u.email && u.email === me.email))) && canApproveJe(u)).length;
  const schedule = async () => {
    if (!isAdm) return;
    const e = ctlPkgScheduleErr(from, keys, today(), fpLockedTo(org) || ''); if (e) return say(e, 'no');
    const ok = await commitOrg(o => ({ ...o, ctlPkg: { from, keys: CTL_PKG.map(x => x.k).filter(k => keys.includes(k)), at: nowISO(), by: byName } }),
      { actionType: 'settings', targetType: 'system_settings', targetId: 'ctlPkg', title: 'جدولة حزمة الضوابط الموصى بها', details: 'من ' + from + ' · ' + keys.length + ' ضابطًا' });
    if (ok) say('جُدولت الحزمة من ' + from + ' — لا يتغير شيء قبل هذا التاريخ ✓');
  };
  const cancel = async () => {
    if (!isAdm || !window.confirm('إلغاء جدولة الحزمة؟ لا يتغير أي ضابط.')) return;
    const ok = await commitOrg(o => { const n = { ...o }; delete n.ctlPkg; return n; }, { actionType: 'settings', targetType: 'system_settings', targetId: 'ctlPkg', title: 'ألغى جدولة حزمة الضوابط', details: 'كانت من ' + c.from });
    if (ok) say('أُلغيت الجدولة ✓');
  };
  const apply = async () => {
    if (!isAdm || !due) return;
    const T = (k) => (CTL_PKG.find(x => x.k === k) || {}).t;
    const ctx = { today: today(), at: nowISO(), by: byName, approvers };
    const pre = ctlPkgApply(org, ctx); if (pre.err) return say(pre.err, 'no');
    if (!window.confirm('تطبيق حزمة الضوابط الآن؟ سيُفعَّل:\n• ' + pre.add.map(T).join('\n• ') + (pre.already.length ? '\n\nمفعّل أصلًا: ' + pre.already.map(T).join('، ') : '')
      + (pre.held.length ? '\n\nلن يُفعَّل لعدم وجود معتمد ثانٍ (يتوقف الترحيل والسداد بلا معتمد): ' + pre.held.map(T).join('، ') : '') + '\n\nالعمليات السابقة لا تتغير. يمكن إيقاف كل ضابط من بطاقته.')) return;
    let res = null;
    const ok = await commitOrg(o => { res = ctlPkgApply(o, ctx); return res.err ? o : res.org; },
      { actionType: 'settings', targetType: 'system_settings', targetId: 'ctlPkg', title: 'طبّق حزمة الضوابط الموصى بها', details: pre.add.map(T).join('، ') + (pre.held.length ? ' · مؤجل لعدم وجود معتمد ثانٍ: ' + pre.held.map(T).join('، ') : '') });
    if (res && res.err) return say(res.err, 'no');
    if (ok) say('طُبّقت الحزمة: ' + res.add.length + ' ضابطًا ✓');
  };
  return (<div className="card" data-ctlpkg>
    <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />حزمة الضوابط الموصى بها</div>
      <span className={'badge ' + (c.appliedAt ? 'b-sky' : c.on ? 'b-amber' : 'b-dim')}>{ctlPkgBadge(org).t}</span></div>
    <div style={{ fontSize: 12, color: 'var(--dim)', lineHeight: 1.9, marginBottom: 8 }}>
      بقرار المجلس: ضوابط مبنية ومختبرة لكنها مطفأة. تُجدول الحزمة بتاريخ سريان ولا يتغير شيء قبله. من ذلك التاريخ يطبّقها مسؤول النظام بضغطة، والعمليات السابقة لا تتغير، ويُوقف كل ضابط من بطاقته عند الحاجة.</div>
    <div className="tw"><table className="tb" data-ctlpkg-rows><thead><tr><th></th><th>الضابط</th><th>ماذا يفعل</th><th>الآن</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.k} data-ctlpkg-row={r.k}>
        <td><input type="checkbox" aria-label={'ضمن الحزمة: ' + r.t} checked={keys.includes(r.k)} disabled={!isAdm || !!c.appliedAt || r.on} onChange={() => tgl(r.k)} /></td>
        <td>{r.t}</td><td style={{ fontSize: 12 }}>{r.what}</td>
        <td><span className={'badge ' + (r.on ? 'b-sky' : 'b-dim')}>{r.on ? 'مفعّل' : 'مطفأ'}</span></td></tr>)}
    </tbody></table></div>
    <div style={{ fontSize: 11.5, color: 'var(--dim)', margin: '8px 0', lineHeight: 1.8 }} data-ctlpkg-sep>
      خارج الحزمة لأنها تحتاج خطوات خاصة: {CTL_PKG_SEPARATE.map(x => x.t + ' (' + (x.on(org || {}) ? 'مفعّل' : x.why) + ')').join('، ')}.</div>
    {c.appliedAt && <div className="note" data-ctlpkg-done>طُبّقت في {String(c.appliedAt).slice(0, 10)}.{((org.ctlPkg || {}).held || []).length > 0 && <> لم يُفعَّل لعدم وجود معتمد ثانٍ: {(org.ctlPkg.held || []).map(k => (CTL_PKG.find(x => x.k === k) || {}).t).join('، ')}. فعّله من بطاقته بعد إضافة محاسب أو مسؤول ثانٍ.</>}</div>}
    {!c.appliedAt && approvers === 0 && <div className="note" style={{ color: 'var(--amber)' }} data-ctlpkg-solo>لا يوجد مستخدم آخر يعتمد (محاسب أو إدارة مالية أو مسؤول). اعتماد السندات وفصل المهام وقيود مسؤول النظام تحتاج شخصًا ثانيًا، فلن تُفعَّل حتى يُضاف.</div>}
    {isAdm && !c.appliedAt && <div className="row" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <label style={{ fontSize: 12 }}>يسري من <input className="inp" type="date" aria-label="تاريخ سريان حزمة الضوابط" value={from} min={today()} onChange={e => setFrom(e.target.value)} /></label>
      <button className="btn sm" onClick={schedule} data-ctlpkg-schedule>{c.on ? 'تحديث الجدولة' : 'جدولة'}</button>
      {c.on && <button className="btn sm gh" onClick={cancel} data-ctlpkg-cancel>إلغاء الجدولة</button>}
      {c.on && <button className={'btn sm ' + (due ? 'pri' : 'gh')} disabled={!due} onClick={apply} data-ctlpkg-apply title={due ? '' : 'يُتاح من ' + c.from}>{due ? 'تطبيق الحزمة الآن' : 'التطبيق من ' + c.from}</button>}
    </div>}
  </div>);
}
