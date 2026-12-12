/* v56.219 — «+ شريك جديد» من نموذج الفاتورة أو السند: يفتح «بطاقة الشريك الكاملة» (PartnerCardModal) نفسها التي في جهات الاتصال:
   الاسم والرقم الضريبي والسجل التجاري والعنوان الوطني والآيبان وحد الائتمان والمهلة والرصيد الافتتاحي (وللموظف الفرع والمسمى). فتُنشأ البطاقة كاملة وتُحدَّد فورًا في النموذج.
   يظهر لمسؤول النظام فقط ومع توفّر commitOrg، ومعطّل افتراضيًا مع org.purchaseCfg.supBal. */
import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { supBalOn, ROLES } from '../../App.jsx';
import { L } from '../shell/ShellV2.jsx';
import { PartnerCardModal } from './PartnerCardModal.jsx';

const TYPE = { sup: 'supplier', cust: 'customer', emp: 'employee' };

/** kind: 'sup' | 'cust' | 'emp' · onCreated(key, id) تُستدعى بعد الحفظ */
export function QuickAddPartner({ org, ops, me, commit, commitOrg, say, kind, onCreated }) {
  const [open, setOpen] = useState(false);
  const allowed = supBalOn(org) && typeof commitOrg === 'function' && typeof commit === 'function' && !!(me && ROLES[me.role] && ROLES[me.role].admin) && !!TYPE[kind];
  if (!allowed) return null;
  const label = kind === 'sup' ? L('+ مورد جديد', '+ New supplier') : kind === 'emp' ? L('+ موظف جديد', '+ New employee') : L('+ عميل جديد', '+ New customer');
  return (<>
    <button type="button" className="btn sm gh" data-quickadd={kind} style={{ minHeight: 44, marginTop: 4 }} onClick={() => setOpen(true)}><UserPlus size={14} aria-hidden="true" />{label}</button>
    {open && <PartnerCardModal org={org} ops={ops} me={me} commit={commit} commitOrg={commitOrg} say={say} type={TYPE[kind]} onClose={() => setOpen(false)}
      onSaved={(k, id) => { setOpen(false); if (onCreated) onCreated(k, id); }} />}
  </>);
}
