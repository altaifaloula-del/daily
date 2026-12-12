/* v56.217 — سطر «رصيد الطرف» داخل نماذج تسجيل الفاتورة والدفعة (عرض فقط، معطّل افتراضيًا مع org.purchaseCfg.supBal).
   الرقم هو رصيد كشف الجهة نفسه (buildPartners.balance) كما في «كشف الحساب»: يشمل الفواتير والدفعات والسندات والقيود اليدوية. لا كتابة ولا معادلة جديدة. */
import React, { useMemo } from 'react';
import { buildPartners, money, supBalOn } from '../../App.jsx';
import { L, Ltr } from '../shell/ShellV2.jsx';

/** kind: 'sup' | 'cust' · partnerKey: مفتاح الجهة (sup:ID / cust:ID أو key العميل) */
export function PartyBalNote({ org, ops, kind, partnerKey }) {
  const on = supBalOn(org) && !!partnerKey;
  const p = useMemo(() => on ? buildPartners(org, ops).find(x => x.key === partnerKey) : null, [on, org, ops, partnerKey]);
  if (!on || !p) return null;
  const sup = kind === 'sup', v = sup ? p.balance : -p.balance;   // موجب = مستحق للمورد / مستحق لنا على العميل
  const txt = Math.abs(v) < 0.005 ? L('الحساب مسوّى', 'Settled')
    : v > 0 ? (sup ? L('مستحق للمورد', 'Owed to the supplier') : L('مستحق لنا على العميل', 'Owed to us by the customer'))
      : (sup ? L('دفعة مقدمة لصالحك', 'Advance in your favour') : L('دفعة مقدمة من العميل', 'Advance from the customer'));
  return <div className="hint" data-partybal={partnerKey} data-v={v} role="status" style={{ fontSize: 12, marginTop: 4 }}>
    {sup ? L('رصيد المورد في الدفاتر: ', 'Supplier balance in the books: ') : L('رصيد العميل في الدفاتر: ', 'Customer balance in the books: ')}
    <b className="num"><Ltr>{money(Math.abs(v))}</Ltr></b> · {txt}</div>;
}
