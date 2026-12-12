/* v56.219 — نافذة «بطاقة شريك كاملة» (مورد/عميل/موظف) تُفتح من داخل نماذج الفاتورة والسند. الحقول والتحقق والكتابة نسخة مطابقة لمسار «إضافة» في Partners.jsx
   (الاسم، الرقم الضريبي، السجل التجاري، العنوان الوطني، الآيبان، حد الائتمان، المهلة، الاستقطاع، الرصيد الافتتاحي، وللموظف الفرع والمسمى) — فتُنشأ البطاقة كاملة وتبقى مرتبطة بجهات الاتصال.
   لا مسار جديد للبيانات. لمسؤول النظام فقط (يُتحقق في QuickAddPartner). */
import React, { useState } from 'react';
import { Check, Users } from 'lucide-react';
import { Field, Modal, MoneyField, NationalAddressFields, buildPartners, nextPartnerCode, uid, today, naErr, naHas, contactFields, ibanNorm, requestIban, whtOn, rcmOn, whtTypes, ROLES, PT_TYPE } from '../../App.jsx';
import { InfoNote } from '../ui/InfoTip.jsx';

const whtPatch = (c) => (c.nonResident ? { nonResident: true, ...(String(c.country || '').trim() ? { country: String(c.country).trim().slice(0, 60) } : {}), ...(c.whtType ? { whtType: c.whtType } : {}) } : {});

/** type: 'supplier' | 'customer' | 'employee' · onSaved(key, id) */
export function PartnerCardModal({ org, ops, me, commit, commitOrg, say, type, onClose, onSaved }) {
  const [addP, setAddP] = useState({ type, name: '', openingSide: 'debit' }); const [busy, setBusy] = useState(false);
  const canPosCredit = !!(ROLES[me.role]?.admin || me.role === 'finance_department');
  const partners = buildPartners(org, ops);
  const saveCard = async () => {
    if (busy) return; const c = addP;
    if (!c.name?.trim()) return say('اكتب اسم الجهة', 'no');
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.email).trim())) return say('البريد الإلكتروني غير صحيح', 'no');
    if (c.iban && !/^SA\d{22}$/.test(String(c.iban).trim())) return say('الآيبان السعودي: SA متبوعًا بـ 22 رقمًا', 'no');
    if (naErr(c.na)) return say('العنوان الوطني: ' + naErr(c.na), 'no');
    // v27.5 (إصلاح §12/18): «موظف» لا يُنشأ من دفتر الشركاء — كان يكتب بطاقة وهمية في org.partners
    setBusy(true);
    try {
    if (c.type === 'employee') {
      const empPatch = { name: c.name.trim(), jobTitle: (c.cat || '').trim(), phone: c.phone || '', branchId: c.branchId, ...(c.email ? { email: String(c.email).trim() } : {}), ...(c.notes ? { notes: c.notes } : {}) };
      const dupE = (org.employees || []).find(e => (e.name || '').trim() === c.name.trim() && e.branchId === c.branchId);
      if (dupE && !window.confirm('يوجد موظف بنفس الاسم في هذا الفرع (' + (dupE.code || '') + '). إضافة موظف جديد رغم ذلك؟')) return;
      const idE = uid('em'); const codeE = nextPartnerCode(partners, 'employee');
      const okN = await commitOrg(d => ({ ...d, employees: [...(d.employees || []), { id: idE, code: codeE, ...empPatch, baseSalary: 0, housingAllowance: 0, transportAllowance: 0, isActive: true }] }),
        { actionType: 'create', targetType: 'user_account', targetId: idE, title: 'أضاف موظفًا من جهات الاتصال', details: c.name.trim() + ' · ' + ((org.branches || []).find(b => b.id === c.branchId) || {}).name });
      if (okN) { onSaved('emp:' + idE, idE); say('أُضيف الموظف «' + c.name.trim() + '» (' + codeE + ') ✓ — أكمل راتبه وبياناته من «شؤون الموظفين ← البيانات الرئيسية»'); }
      return;
    }
    const dupe = partners.find(p => p.type === (c.type || 'customer') && (p.name || '').trim() === c.name.trim());
    if (dupe && !window.confirm('توجد جهة بنفس الاسم (' + dupe.code + '). إضافة جهة جديدة رغم ذلك؟')) return;
    const isSupNew = c.type === 'supplier';
    // v30.6: المورد الجديد يُسجَّل في سجل الموردين نفسه الذي تقرأه المشتريات (كان يُحفظ كشريك عام فلا يظهر في أوامر الشراء)
    const id = uid(isSupNew ? 'sp' : 'pt'); const key = (isSupNew ? 'sup:' : 'cust:') + id;
    const code = nextPartnerCode(partners, c.type || 'customer');
    const rec = isSupNew
      ? { id, code, name: c.name.trim(), category: c.cat || '', phone: c.phone || '', vatNo: c.tax || '', address: c.address || '', taxable: !!c.taxable, terms: Number(c.terms) || 0, ...contactFields(c), iban: '', ...whtPatch(c) }   // v40.9: الآيبان بطلب اعتماد
      : { id, key, code, name: c.name.trim(), type: c.type || 'customer', cat: c.cat || '', phone: c.phone || '', tax: c.tax || '', vatNo: c.tax || '', address: c.address || '', taxable: !!c.taxable, terms: Number(c.terms) || 0, ...contactFields(c), ...(pcFlag(c, null) ? { posCredit: true } : {}) };
    if (await commitOrg(d => (isSupNew ? { ...d, suppliers: [...(d.suppliers || []), rec] } : { ...d, partners: [...(d.partners || []), rec] }),
      { actionType: 'create', targetType: 'user_account', targetId: id, title: 'أضاف جهة اتصال', details: rec.name + ' — ' + (PT_TYPE[c.type || 'customer']?.ar || '') }) === false) return;
    if (isSupNew && ibanNorm(c.iban)) { const r = await requestIban(me, commitOrg, { ent: 'sup:' + id, name: rec.name, iban: '' }, c.iban); if (!r.ok) say(r.msg || 'تعذّر طلب الآيبان', 'no'); }
    const openAmt = Number((c.opening || '').toString().replace(/,/g, '')) || 0;
    let okOp = true;   // v56.129: الجهة أُضيفت فعلًا — فشل رصيدها الافتتاحي تحذير لا إعادة (وإلا تكررت)
    if (openAmt > 0) {
      const side = c.openingSide === 'debit' ? { debit: openAmt, credit: 0 } : { credit: openAmt, debit: 0 };
      okOp = await commit(d => ({ ...d, ledgerEntries: [{ id: uid('le'), partnerKey: key, date: today(), desc: 'رصيد افتتاحي', src: 'open', ...side }, ...(d.ledgerEntries || [])] }),
        { actionType: 'create', targetType: 'daily_closing', targetId: key, title: 'رصيد افتتاحي لشريك', details: rec.name });
    }
    onSaved(key, id);
    say(okOp === false ? 'أُضيفت الجهة — ⚠ لكن تعذّر تسجيل رصيدها الافتتاحي؛ سجّله من كشف حسابها ولا تُضفها مرة أخرى' : 'تمت إضافة الشريك ✓', okOp === false ? 'no' : undefined); setAddP(null);
    } finally { setBusy(false); }
  };
  return (
      <Modal title={addP.edit ? 'تعديل بيانات الكرت' : (addP.type === 'supplier' ? 'مورد جديد' : addP.type === 'employee' ? 'موظف جديد' : 'عميل جديد')} icon={Users} onClose={onClose}
        foot={<><button className="btn pri" onClick={saveCard} disabled={busy}><Check size={14} />{addP.edit ? 'حفظ التعديلات' : 'حفظ الشريك'}</button>
          <button className="btn gh" onClick={onClose}>إلغاء</button></>}>
        <Field label="الاسم"><input className="inp" value={addP.name || ''} onChange={e => setAddP({ ...addP, name: e.target.value })} placeholder={addP.type === 'employee' ? 'اسم الموظف' : 'اسم الشريك أو الجهة'} /></Field>
        {addP.type === 'employee' ? (<>
          <div className="grid g2">
            <Field label="الفرع (إلزامي)"><select className="sel" value={addP.branchId || ''} onChange={e => setAddP({ ...addP, branchId: e.target.value })}><option value="">— اختر —</option>{(org.branches || []).filter(b => b.isActive !== false).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="المسمى الوظيفي"><input className="inp" value={addP.cat || ''} onChange={e => setAddP({ ...addP, cat: e.target.value })} placeholder="كاشير، طباخ، محاسب…" /></Field>
            <Field label="الجوال"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.phone || ''} onChange={e => setAddP({ ...addP, phone: e.target.value })} /></Field>
            <Field label="البريد الإلكتروني"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} type="email" value={addP.email || ''} onChange={e => setAddP({ ...addP, email: e.target.value })} /></Field>
          </div>
          <Field label="ملاحظات"><input className="inp" value={addP.notes || ''} onChange={e => setAddP({ ...addP, notes: e.target.value })} /></Field>
          <InfoNote t="إضافة الشركاء" className="note">يُسجَّل في سجل الموظفين نفسه (الحضور والرواتب والسلف). الراتب والهوية والعقد تُكمَّل من «شؤون الموظفين ← البيانات الرئيسية».</InfoNote>
        </>) : (<>
        <div className="grid g2">
          <Field label="التصنيف"><input className="inp" value={addP.cat || ''} onChange={e => setAddP({ ...addP, cat: e.target.value })} placeholder="مثال: عميل جملة" /></Field>
          <Field label="الجوال"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.phone || ''} onChange={e => setAddP({ ...addP, phone: e.target.value })} /></Field>
          <Field label="الرقم الضريبي (15 رقمًا للمسجّل)"><input className="inp n" value={addP.tax || ''} onChange={e => setAddP({ ...addP, tax: e.target.value })} placeholder="3XXXXXXXXXXXX03" /></Field>
          <Field label="مهلة السداد (يوم)"><input className="inp" inputMode="numeric" value={addP.terms || ''} onChange={e => setAddP({ ...addP, terms: e.target.value })} /></Field>
          <Field label="الشخص المسؤول"><input className="inp" value={addP.contactPerson || ''} onChange={e => setAddP({ ...addP, contactPerson: e.target.value })} placeholder="اسم المندوب أو المحاسب" /></Field>
          <Field label="جوال إضافي"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.mobile2 || ''} onChange={e => setAddP({ ...addP, mobile2: e.target.value })} /></Field>
          <Field label="البريد الإلكتروني"><input className="inp" style={{ direction: 'ltr', textAlign: 'right' }} type="email" value={addP.email || ''} onChange={e => setAddP({ ...addP, email: e.target.value })} /></Field>
          <Field label="السجل التجاري"><input className="inp n" value={addP.crNo || ''} onChange={e => setAddP({ ...addP, crNo: e.target.value })} /></Field>
          {(addP.type || 'customer') === 'customer'
            ? <Field label="حد الائتمان (ر.س)"><input className="inp n" inputMode="decimal" value={addP.creditLimit || ''} onChange={e => setAddP({ ...addP, creditLimit: e.target.value.replace(/[^\d.]/g, '') })} /></Field>
            : <Field label="البنك"><input className="inp" value={addP.bankName || ''} onChange={e => setAddP({ ...addP, bankName: e.target.value })} /></Field>}
        </div>
        {addP.type === 'supplier' && (whtOn(org) || rcmOn(org) || addP.nonResident) && <div className="note" style={{ margin: '4px 0 8px' }} data-sup-wht>
          <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer' }}><input type="checkbox" aria-label="مورد غير مقيم" checked={!!addP.nonResident} onChange={e => setAddP({ ...addP, nonResident: e.target.checked })} />مورد غير مقيم ({whtOn(org) ? 'ضريبة الاستقطاع — يُسدَّد بسند صرف فقط' : 'الاحتساب العكسي'}{whtOn(org) && rcmOn(org) ? '، والاحتساب العكسي' : ''})</label>
          {addP.nonResident && <div className="grid g2" style={{ marginTop: 6 }}>
            <Field label="الدولة"><input className="inp" aria-label="دولة المورد" value={addP.country || ''} onChange={e => setAddP({ ...addP, country: e.target.value })} /></Field>
            <Field label="نوع الاستقطاع الافتراضي (اختياري)"><select className="sel" aria-label="نوع الاستقطاع الافتراضي" value={addP.whtType || ''} onChange={e => setAddP({ ...addP, whtType: e.target.value })}><option value="">—</option>{whtTypes(org).map(t => <option key={t.id} value={t.id}>{t.name}{t.rate !== '' && t.rate != null ? ' — ' + t.rate + '%' : ''}{t.ok ? '' : ' (غير مؤكَّد)'}</option>)}</select></Field>
          </div>}</div>}
        {addP.type === 'supplier' && <Field label="الآيبان (للسداد بالتحويل)"><input className="inp n" style={{ direction: 'ltr', textAlign: 'right' }} value={addP.iban || ''} placeholder="SA…" onChange={e => setAddP({ ...addP, iban: e.target.value.toUpperCase().replace(/\s/g, '') })} /></Field>}
        <Field label="ملاحظات"><input className="inp" value={addP.notes || ''} onChange={e => setAddP({ ...addP, notes: e.target.value })} /></Field>
        <NationalAddressFields value={addP.na} legacy={addP.address} onChange={na => setAddP(a => ({ ...a, na }))} />
        <Field label="العنوان القديم (نص حر) — يُستبدل بالحقول أعلاه" style={{ display: naHas(addP.na) || !addP.edit || !addP.address ? 'none' : undefined }}><input className="inp" value={addP.address || ''} onChange={e => setAddP({ ...addP, address: e.target.value })} placeholder="المدينة، الحي، الشارع، الرمز البريدي" /></Field>
        <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: 'pointer', marginTop: 4 }}>
          <input type="checkbox" checked={!!addP.taxable} onChange={e => setAddP({ ...addP, taxable: e.target.checked })} />
          خاضع لضريبة القيمة المضافة (مسجّل ضريبيًا)
        </label>
        {canPosCredit && (addP.type || 'customer') === 'customer' && !addP.isSup && <label className="row" style={{ gap: 6, fontSize: 12.5, cursor: String(addP.tax || '').trim() ? 'not-allowed' : 'pointer', marginTop: 4, alignItems: 'flex-start' }}>
          <input type="checkbox" aria-label="مؤهل للبيع الآجل من الكاشير" disabled={!!String(addP.tax || '').trim()} checked={!!addP.posCredit && !String(addP.tax || '').trim()} onChange={e => setAddP({ ...addP, posCredit: e.target.checked })} />
          <span>مؤهل للبيع الآجل من الكاشير (نقطة البيع) — يلزم حد ائتمان أكبر من صفر.{String(addP.tax || '').trim() ? ' العميل المسجّل ضريبيًا لا يُباع له آجلًا من الكاشير — يُصدر له من «فواتير المبيعات».' : ' الفرع يرى اسم العميل فقط (لا الحد ولا الرصيد).'}</span>
        </label>}
        {!addP.edit && (
        <div className="card" style={{ background: 'var(--ink)', padding: 12, marginTop: 6 }}>
          <div className="lbl">رصيد افتتاحي (اختياري)</div>
          <div className="grid g2">
            <Field label="الجهة"><select className="sel" value={addP.openingSide} onChange={e => setAddP({ ...addP, openingSide: e.target.value })}>
              <option value="debit">مدين — الطرف مدين لنا</option>
              <option value="credit">دائن — نحن مدينون للطرف</option></select></Field>
            <Field label="المبلغ"><MoneyField value={addP.opening || ''} onChange={v => setAddP({ ...addP, opening: v })} /></Field>
          </div>
        </div>
        )}
        </>)}
      </Modal>
  );
}
