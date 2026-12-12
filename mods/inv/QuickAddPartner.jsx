/* v56.217+ — «+ شريك جديد» من داخل نموذج الفاتورة أو السند: ينشئ بطاقة جهة اتصال (مورد أو عميل) في دفتر الشركاء نفسه ويُحدّدها فورًا.
   لا مسار جديد للبيانات: يكتب org.suppliers أو org.partners بنفس شكل «اعتماد طلب شريك» في Partners.jsx، بالرمز التالي nextPartnerCode.
   يظهر فقط لمن يملك صلاحية تعديل جهات الاتصال (مدير) ومع توفّر commitOrg. معطّل افتراضيًا مع org.purchaseCfg.supBal. */
import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Modal, Field, buildPartners, nextPartnerCode, uid, supBalOn, ROLES } from '../../App.jsx';
import { L } from '../shell/ShellV2.jsx';

/** kind: 'sup' | 'cust' · onCreated(key, id) تُستدعى بعد الحفظ */
export function QuickAddPartner({ org, ops, me, commitOrg, say, kind, onCreated }) {
  const [open, setOpen] = useState(false); const [name, setName] = useState(''); const [tax, setTax] = useState(''); const [phone, setPhone] = useState(''); const [busy, setBusy] = useState(false);
  const allowed = supBalOn(org) && typeof commitOrg === 'function' && !!(me && ROLES[me.role] && ROLES[me.role].admin);
  if (!allowed) return null;
  const sup = kind === 'sup', t = sup ? 'supplier' : 'customer';
  const save = async () => {
    const nm = name.trim(); if (!nm) return say(L('اكتب اسم الشريك', 'Enter the partner name'), 'no');
    if (busy) return; setBusy(true);
    try {
      const all = buildPartners(org, ops);
      if (all.some(p => p.type === t && String(p.name || '').trim() === nm)) return say(L('يوجد شريك بهذا الاسم — اخترْه من القائمة', 'A partner with this name exists — pick it from the list'), 'no');
      const id = uid('pt'), code = nextPartnerCode(all, t), key = (sup ? 'sup:' : 'cust:') + id, vat = tax.trim(), ph = phone.trim();
      const mut = sup ? (d => ({ ...d, suppliers: [...(d.suppliers || []), { id, code, name: nm, category: '', phone: ph, vatNo: vat, address: '', taxable: false, terms: 0 }] }))
        : (d => ({ ...d, partners: [...(d.partners || []), { id, key, code, name: nm, type: t, cat: '', phone: ph, tax: vat, terms: 0 }] }));
      const ok = await commitOrg(mut, { actionType: 'create', targetType: 'user_account', targetId: id, title: 'أضاف شريكًا من نموذج الفاتورة أو السند', details: nm + ' · ' + code });
      if (ok === false) return;
      say(L('أُضيف الشريك ', 'Partner added ') + code, 'ok'); setOpen(false); setName(''); setTax(''); setPhone('');
      if (onCreated) onCreated(key, id);
    } finally { setBusy(false); }
  };
  return (<>
    <button type="button" className="btn sm gh" data-quickadd={kind} style={{ minHeight: 44, marginTop: 4 }} onClick={() => setOpen(true)}><UserPlus size={14} aria-hidden="true" />{sup ? L('+ مورد جديد', '+ New supplier') : L('+ عميل جديد', '+ New customer')}</button>
    {open && <Modal title={sup ? L('إضافة مورد جديد', 'Add new supplier') : L('إضافة عميل جديد', 'Add new customer')} onClose={() => setOpen(false)}
      foot={<><button type="button" className="btn gh" onClick={() => setOpen(false)}>{L('إلغاء', 'Cancel')}</button><button type="button" className="btn pri" disabled={busy} onClick={save}>{L('حفظ وتحديد', 'Save & select')}</button></>}>
      <Field label={L('الاسم *', 'Name *')}><input className="inp" aria-label={L('اسم الشريك', 'Partner name')} value={name} onChange={e => setName(e.target.value)} autoFocus /></Field>
      <Field label={L('الرقم الضريبي (اختياري)', 'VAT number (optional)')}><input className="inp" inputMode="numeric" value={tax} onChange={e => setTax(e.target.value)} /></Field>
      <Field label={L('الجوال (اختياري)', 'Mobile (optional)')}><input className="inp" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} /></Field>
      <div className="hint" style={{ fontSize: 11.5 }}>{L('تُنشأ بطاقة في «جهات الاتصال» وتُربط بهذا النموذج. أكمل بقية بياناتها من هناك.', 'A contact card is created and linked to this form. Complete the rest from Contacts.')}</div>
    </Modal>}
  </>);
}
