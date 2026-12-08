/* شكوى العميل ← مهمة موظف (org.qrTasks.on، معطّل افتراضيًا). المنطق في qr-task-core.js */
import React, { useState, useRef } from 'react';
import { Send, Check } from 'lucide-react';
import { Field, Modal, QR_ITEMS, ROLES, attToday, nowISO, qrStatusOf, uid } from '../../App.jsx';
import { qrTaskApply, qrTaskCan, qrTaskEmps, qrTaskLow, qrTaskNo, qrTaskOn, qrTasksOf } from '../../qr-task-core.js';

/** مفتاح التفعيل — لمسؤول النظام وحده */
export function QrTaskSwitch({ org, me, commitOrg, say }) {
  const [busy, setBusy] = useState(false);
  if (!me || me.role !== 'system_admin' || !commitOrg) return null;
  const on = qrTaskOn(org);
  const flip = async () => {
    if (busy) return; setBusy(true);
    try {
      const ok = await commitOrg(o => ({ ...o, qrTasks: { ...(o.qrTasks || {}), on: !on, at: nowISO() } }),
        { actionType: 'settings', targetType: 'system_settings', targetId: 'qrTasks', title: (on ? 'أوقف ' : 'فعّل ') + 'تحويل الشكوى إلى مهمة' });
      if (ok) say(on ? 'أُوقف — المهام القائمة تبقى كما هي' : 'فُعّل ✓');
    } finally { setBusy(false); }
  };
  return (
    <label className="row" style={{ gap: 6, fontSize: 12, minHeight: 36, cursor: 'pointer' }}>
      <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={flip} data-qrtask-switch />تحويل الشكوى إلى مهمة موظف
    </label>
  );
}

/** حالة المهام المرتبطة بالشكوى */
export function QrTaskBadges({ org, ops, c }) {
  if (!qrTaskOn(org)) return null;
  const list = qrTasksOf((ops || {}).taskAssignments, c.id);
  if (!list.length) return null;
  return (
    <div className="row" style={{ gap: 5, marginTop: 8, flexWrap: 'wrap' }} data-qrtask-list>
      {list.map(t => (
        <span key={t.id} className={'badge ' + (t.status === 'done' ? 'b-mint' : 'b-amber')}>
          <bdi>{t.employeeName}</bdi> · <span>{t.status === 'done' ? 'منجزة' : 'مفتوحة'}</span> · <span className="num">{t.dueDate}</span>
        </span>
      ))}
    </div>
  );
}

export function QrTaskButton({ org, ops, me, c, commit, upd, say }) {
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);   // الضغط المزدوج
  if (!qrTaskOn(org) || !qrTaskCan(me, ROLES) || !commit) return null;
  if (qrTasksOf((ops || {}).taskAssignments, c.id).some(t => t.status !== 'done')) return null;
  const emps = qrTaskEmps(org, c.branchId);
  const start = () => setF({ empId: '', title: 'معالجة شكوى عميل #' + qrTaskNo(c), dueDate: attToday(), priority: 'high', note: qrTaskLow(c, QR_ITEMS).join('، ') });
  const set = (k) => (e) => { const v = e.target.value; setF(p => ({ ...p, [k]: v })); };
  const save = async () => {
    if (lock.current) return; lock.current = true; setBusy(true);
    try {
      const x = { id: uid('task'), at: nowISO(), today: attToday() };
      const pre = qrTaskApply(org, ops || {}, c, f, me, ROLES, x);
      if (pre.err) return say(pre.err, 'no');
      let r = pre;
      // إعادة الفحص على أحدث نسخة داخل الحفظ؛ والمرفوض لا يُكتب في سجل التدقيق
      const ok = await commit(d => { r = qrTaskApply(org, d, c, f, me, ROLES, x); return r.err ? d : r.next; },
        () => (r.err ? null : { actionType: 'create', targetType: 'task_assignment', targetId: x.id, title: 'تكليف مهمة من شكوى عميل', details: r.rec.employeeName + ' — ' + r.rec.title }));
      if (!ok) return;                        // commit يعرض سبب الفشل بنفسه
      if (r.err) return say(r.err, 'no');
      setF(null);
      await upd(c, (fs) => ({
        ...(qrStatusOf(c) === 'new' ? { status: 'in_progress' } : {}),
        notes: fs.arrayUnion({ by: me.name || '', at: Date.now(), text: 'أُسندت مهمة إلى ' + r.rec.employeeName })
      }), 'أُسندت المهمة ✓');
    } finally { lock.current = false; setBusy(false); }
  };
  return (<>
    <button className="btn sm pri" onClick={start} data-qrtask-open><Send size={13} />إسناد مهمة</button>
    {f && (
      <Modal title="إسناد مهمة من شكوى عميل" icon={Send} onClose={() => setF(null)}
        foot={<><button className="btn gh" disabled={busy} onClick={() => setF(null)}>إلغاء</button>
          <button className="btn pri" disabled={busy || !emps.length} onClick={save} data-qrtask-save><Check size={14} />إسناد المهمة</button></>}>
        <div className="grid" style={{ gap: 10 }}>
          {!emps.length && <div className="empty">لا يوجد موظفون نشطون في فرع هذه الشكوى.</div>}
          <Field label="الموظف"><select className="inp sel" aria-label="الموظف" value={f.empId} onChange={set('empId')} data-qrtask-emp><option value="">اختر</option>{emps.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
          <Field label="عنوان المهمة"><input className="inp" aria-label="عنوان المهمة" maxLength={120} value={f.title} onChange={set('title')} /></Field>
          <div className="grid g2">
            <Field label="تاريخ الاستحقاق"><input type="date" className="inp" aria-label="تاريخ الاستحقاق" min={attToday()} value={f.dueDate} onChange={set('dueDate')} /></Field>
            <Field label="الأولوية"><select className="inp sel" aria-label="الأولوية" value={f.priority} onChange={set('priority')}><option value="normal">عادية</option><option value="high">عاجلة</option></select></Field>
          </div>
          <Field label="ملاحظة"><input className="inp" aria-label="ملاحظة" maxLength={300} value={f.note} onChange={set('note')} /></Field>
          <div className="hint">تظهر المهمة في «المهام» وتدخل في نسبة إنجاز الموظف كأي مهمة فردية.</div>
        </div>
      </Modal>
    )}
  </>);
}
