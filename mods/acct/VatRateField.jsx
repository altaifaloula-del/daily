/* v56.85 (قرار المالك 2026-11-30 بعد مراجعة IBM B0): حقل نسبة ضريبة القيمة المضافة.
   النسبة النظامية 15% والصفر ليس حالة مشروعة: تفريغ الحقل لا يحفظ شيئًا (تبقى النسبة السابقة)، والصفر الصريح لا يُحفظ إلا بتأكيد داخل التطبيق.
   النسب غير الصفرية (حتى 50) تُحفظ أثناء الكتابة كما كانت. لا تغيير في أي منطق ترحيل. */
import React, { useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { Field, Modal } from '../../App.jsx';
import { vatRateInput, VAT_RATE_MAX } from '../../ibm-core.js';

export function VatRateField({ taxCfg, taxRate, saveTax }) {
  const [draft, setDraft] = useState(null);   // نص الحقل أثناء التعديل؛ null = النسبة المحفوظة
  const [ask, setAsk] = useState(false);      // نافذة تأكيد الصفر
  const st = draft == null ? null : vatRateInput(draft);
  const onChange = (e) => { const t = e.target.value; setDraft(t); const c = vatRateInput(t);
    if (c.kind === 'ok') saveTax({ ...taxCfg, rate: c.v }, 'عدّل نسبة ضريبة القيمة المضافة', c.v + '%'); };
  const onBlur = () => { if (st && (st.kind === 'empty' || st.kind === 'bad' || st.kind === 'ok')) setDraft(null); };
  const saveZero = async () => { setAsk(false); await saveTax({ ...taxCfg, rate: 0 }, 'عدّل نسبة ضريبة القيمة المضافة', '0% — بتأكيد صريح (ليست النسبة النظامية)'); setDraft(null); };
  const stored0 = taxCfg && taxCfg.rate !== undefined && taxCfg.rate !== null && taxCfg.rate !== '' && Number(taxCfg.rate) === 0;
  return (<>
    <Field label="نسبة الضريبة %" style={{ width: 120 }}>
      <input className="inp n" inputMode="decimal" aria-label="نسبة الضريبة %" value={draft == null ? String(taxRate) : draft} onChange={onChange} onBlur={onBlur} data-vat-rate />
    </Field>
    {st && st.kind === 'empty' && <div className="note" role="alert" style={{ borderColor: 'var(--rose)', fontSize: 12 }} data-vat-rate-msg="empty">{'أدخل نسبة الضريبة — الحقل الفارغ لا يُحفظ، وتبقى ' + taxRate + '%'}</div>}
    {st && st.kind === 'bad' && <div className="note" role="alert" style={{ borderColor: 'var(--rose)', fontSize: 12 }} data-vat-rate-msg="bad">{'النسبة بين 0 و' + VAT_RATE_MAX + ' — لم يُحفظ شيء'}</div>}
    {st && st.kind === 'zero' && <div className="note" role="alert" style={{ borderColor: 'var(--amber)', fontSize: 12 }} data-vat-rate-msg="zero">
      <div>النسبة 0% ليست النسبة النظامية (15%) — لا تُحفظ إلا بتأكيد.</div>
      <div className="row" style={{ gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        <button className="btn sm gh" style={{ minHeight: 44 }} onClick={() => setDraft(null)} data-vat-zero-undo>تراجع</button>
        <button className="btn sm" style={{ minHeight: 44 }} onClick={() => setAsk(true)} data-vat-zero-ask>حفظ 0%…</button>
      </div></div>}
    {stored0 && draft == null && <div className="note" style={{ borderColor: 'var(--amber)', fontSize: 12 }} data-vat-rate-msg="stored0">النسبة المحفوظة 0% — والمنصة تحتسب 15% في كل مواضعها.</div>}
    {ask && <Modal title="تأكيد حفظ نسبة 0%" icon={AlertTriangle} onClose={() => setAsk(false)}
      foot={<><button className="btn gh" style={{ minHeight: 44 }} autoFocus onClick={() => setAsk(false)} data-vat-zero-cancel>إلغاء</button>
        <button className="btn no" style={{ minHeight: 44 }} onClick={saveZero} data-vat-zero-ok><Check size={14} />حفظ 0% رغم ذلك</button></>}>
      <div className="note" role="alert" style={{ borderColor: 'var(--amber)', lineHeight: 1.9 }} data-vat-zero-dlg>
        النسبة النظامية لضريبة القيمة المضافة 15%، و0% ليست حالة معتمدة في المنصة: نقطة البيع والفواتير والتقارير تحتسب 15% عند الصفر. احفظها فقط إن كنت متأكدًا، ويُسجَّل الحفظ في سجل التدقيق.
      </div>
    </Modal>}
  </>);
}
