/* v56.139 (COA-08) — طلبات الحسابات: المحاسب يقترح (ops.coaReqs) ومسؤول النظام يعتمد بإضافة الحساب إلى الدليل. مع الدليل المتقدم.
   قواعد Firestore تحصر كتابة الدليل في مسؤول النظام، فلا يصير الطلب حسابًا إلا بيده. */
import React, { useState } from 'react';
import { ROLES, ACC_KIND, Modal, Field, nowISO, braAssignedCodes } from '../../App.jsx';
import { Check, X } from 'lucide-react';
import { coaReqState, coaNewErr } from '../../coa-core.js';
const ST = { pending: ['بانتظار الاعتماد', 'b-amber'], ok: ['معتمد', 'b-mint'], no: ['مرفوض', 'b-rose'] };

export function CoaReqs({ org, ops, A, me, commit, commitOrg, say }) {
  const [rej, setRej] = useState(null), [busy, setBusy] = useState(false), adm = (ROLES[me?.role] || {}).admin;
  const L = (ops.coaReqs || []).map(r => ({ ...r, s: coaReqState(org, r) })), rows = adm ? L.filter(r => r.s === 'pending') : L.slice(0, 10);
  if (!rows.length) return null;
  const run = (fn) => async () => { if (busy) return; setBusy(true); try { await fn(); } catch (e) { say((e && e.message) || 'تعذّر الحفظ', 'no'); } finally { setBusy(false); } };
  const mark = (r, st, note) => commit(d => ({ ...d, coaReqs: (d.coaReqs || []).map(x => x.id === r.id ? { ...x, st, note: note || '', decBy: me.name, decAt: nowISO() } : x) }),
    { actionType: st === 'ok' ? 'approve' : 'reject', targetType: 'account', targetId: r.code, need: 'post', title: (st === 'ok' ? 'اعتمد' : 'رفض') + ' طلب حساب', details: r.code + ' · ' + r.name + ' · طلبه ' + r.by + (note ? ' · السبب: ' + note : '') });
  const ok = (r) => run(async () => {
    const er = coaNewErr(r, A.accounts, [], false); if (er) return say(er, 'no');
    const done = await commitOrg(d => { if ((d.customAccounts || []).some(a => a.code === r.code)) throw new Error('الرمز مستعمل في الدليل'); const h = braAssignedCodes(d).get(r.code); if (h) throw new Error('الرمز مخصّص لـ ' + h);
      return { ...d, customAccounts: [...(d.customAccounts || []), { code: r.code, name: r.name, kind: r.kind, req: r.id }] }; },
      { actionType: 'create', targetType: 'account', targetId: r.code, need: 'edit', title: 'إضافة حساب في الدليل (باعتماد طلب)', details: r.code + ' · ' + r.name + ' · ' + ACC_KIND[r.kind].ar + ' · طلبه ' + r.by });
    if (done === false) return; await mark(r, 'ok'); say('اعتُمد الطلب وأُضيف الحساب ✓'); });
  const no = run(async () => { const n = String(rej.note || '').trim(); if (n.length < 3) return say('اكتب سبب الرفض', 'no'); if (await mark(rej, 'no', n) !== false) { setRej(null); say('رُفض الطلب'); } });
  return (<div className="card" data-coareqs style={{ marginBottom: 10 }}><div className="card-t" style={{ marginBottom: 8 }}>{adm ? 'طلبات حسابات بانتظار اعتمادك (' + rows.length + ')' : 'طلبات الحسابات'}</div>
    <div className="tw"><table className="tb"><thead><tr><th>الرمز</th><th>الحساب</th><th>السبب</th><th>طلبه</th><th>الحالة</th></tr></thead><tbody>
      {rows.map(r => <tr key={r.id} data-req={r.code}><td className="num">{r.code}</td><td>{r.name}<div style={{ fontSize: 12 }}>{(ACC_KIND[r.kind] || {}).ar}</div></td><td>{r.reason}</td><td>{r.by}</td>
        <td>{adm ? <div className="row" style={{ gap: 6 }}><button className="btn sm pri" disabled={busy} onClick={ok(r)}><Check size={13} />اعتماد</button><button className="btn sm gh" disabled={busy} onClick={() => setRej({ ...r, note: '' })}><X size={13} />رفض</button></div>
          : <><span className={'badge ' + ST[r.s][1]}>{ST[r.s][0]}</span>{r.s === 'no' && r.note && <div style={{ fontSize: 12 }}>{r.note}</div>}</>}</td></tr>)}</tbody></table></div>
    {rej && <Modal title={'رفض طلب الحساب ' + rej.code} icon={X} onClose={() => setRej(null)} foot={<><button className="btn pri" disabled={busy} onClick={no}>تأكيد الرفض</button><button className="btn gh" onClick={() => setRej(null)}>إلغاء</button></>}><Field label="سبب الرفض"><input className="inp" aria-label="سبب الرفض" value={rej.note} onChange={e => setRej(s => ({ ...s, note: e.target.value }))} /></Field></Modal>}
  </div>);
}
