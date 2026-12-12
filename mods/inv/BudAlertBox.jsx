/* v56.211 — BU-05 (قرار المالك 2026-12-12): تنبيه لا يمنع في نموذج فاتورة المورد بالمتبقي من موازنة حسابات المصروف
   للشهر ومن أول السنة قبل الفاتورة وبعدها. يظهر لمن له شاشة الموازنات فقط، ومع المفتاح org.budAlert. */
import React, { useMemo } from 'react';
import { budAlertOn, budSeeOk, budInvAlert, buildAccounting, money } from '../../App.jsx';

export function BudAlertBox({ org, ops, me, rec, exclId }) {
  const show = budAlertOn(org) && budSeeOk(me);
  const A = useMemo(() => show ? buildAccounting(org, ops) : null, [show, org, ops]);
  const key = rec ? JSON.stringify(rec) : '';
  const rows = useMemo(() => (show && A && rec) ? budInvAlert(org, ops, A, rec, exclId) : [], [show, A, key, exclId]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!show || !rows.length) return null;
  const over = rows.some(r => !r.none && (r.mon.after < -0.004 || r.ytd.after < -0.004));
  const cell = (v) => <td className="num" style={{ textAlign: 'end', color: v < -0.004 ? 'var(--rose)' : undefined }}>{money(v)}</td>;
  return (<div className="note" data-bud-alert style={{ marginTop: 8, borderColor: over ? 'var(--rose)' : 'var(--amber)' }}>
    <b>{over ? 'تنبيه: الفاتورة تتجاوز الموازنة' : 'الموازنة المتبقية'}</b>
    <span style={{ fontSize: 11.5, color: 'var(--dim)', marginInlineStart: 6 }}>(تنبيه لا يمنع الحفظ)</span>
    <div className="tw"><table className="tb" style={{ marginTop: 6, fontSize: 12 }}><thead><tr><th>الحساب</th><th>الموازنة</th><th style={{ textAlign: 'end' }}>الفاتورة</th>
      <th style={{ textAlign: 'end' }}>متبقي الشهر قبل</th><th style={{ textAlign: 'end' }}>بعد</th><th style={{ textAlign: 'end' }}>متبقي من أول السنة قبل</th><th style={{ textAlign: 'end' }}>بعد</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.code} data-bud-row={r.code}><td>{r.code} · {r.name}</td>
        {r.none ? <td colSpan={6} style={{ color: 'var(--dim)' }}>لا موازنة لهذا الحساب حتى هذا الشهر</td>
          : <><td>{r.scope === 'branch' ? 'الفرع' : 'الشركة'}</td><td className="num" style={{ textAlign: 'end' }}>{money(r.amt)}</td>{cell(r.mon.before)}{cell(r.mon.after)}{cell(r.ytd.before)}{cell(r.ytd.after)}</>}
      </tr>)}</tbody></table></div>
  </div>);
}
