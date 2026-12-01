/* v56.85 (قرار المالك 2026-11-30 بعد مراجعتَي IBM B0): حقل نسبة ضريبة القيمة المضافة.
   • لا حفظ أثناء الكتابة — كان الحفظ مع كل ضغطة: مسح «15» يمر بـ «1» فتُحفظ 1%، والتفريغ يحفظ 0، و«-5» تُحفظ 5.
   • الحفظ بزر «حفظ» صريح: الفارغ وغير الصالح لا يُحفظ برسالة، والسالب مرفوض، و15 تُحفظ مباشرة، وأي نسبة غيرها (ومنها 0) بتأكيد داخل التطبيق.
   • «تراجع» يعيد الحقل إلى المحفوظ. لا تغيير في أي منطق ترحيل. */
import React, { useState, useRef } from 'react';
import { AlertTriangle, Check, RotateCcw } from 'lucide-react';
import { Field, Modal } from '../../App.jsx';
import { vatRateInput, VAT_RATE_MAX, VAT_RATE_STD } from '../../ibm-core.js';

export function VatRateField({ taxCfg, taxRate, saveTax }) {
  const [draft, setDraft] = useState(null);   // نص الحقل أثناء التعديل (محلي)؛ null = النسبة المحفوظة
  const [msg, setMsg] = useState('');         // empty | neg | bad — بعد ضغط «حفظ»
  const [ask, setAsk] = useState(null);       // النسبة التي تنتظر التأكيد
  const stored0 = !!taxCfg && taxCfg.rate !== undefined && taxCfg.rate !== null && taxCfg.rate !== '' && Number(taxCfg.rate) === 0;
  const dirty = draft != null && draft !== String(taxRate);
  const canSave = dirty || stored0;   // المحفوظ 0 يُعرض 15 — حفظ 15 صراحةً متاح
  const inpRef = useRef(null);
  // v56.90 (ملاحظة التصميم 3): «تراجع» يختفي بعد الضغط ⇒ يعود التركيز إلى حقل النسبة بدل أن يضيع
  const revert = () => { setDraft(null); setMsg(''); setAsk(null); setTimeout(() => { try { inpRef.current && inpRef.current.focus(); } catch { } }, 0); };
  const commit = async (v, extra) => { setAsk(null); await saveTax({ ...taxCfg, rate: v }, 'عدّل نسبة ضريبة القيمة المضافة', v + '%' + (extra || '')); setDraft(null); setMsg(''); };
  const onSave = () => { if (!canSave) return; const c = vatRateInput(draft == null ? String(taxRate) : draft);
    if (c.kind === 'empty' || c.kind === 'neg' || c.kind === 'bad') return setMsg(c.kind);
    setMsg(''); if (c.kind === 'std') return commit(c.v);
    setAsk(c.v); };
  return (<>
    {/* v56.90 (ملاحظة التصميم 3): الحقل وزرّاه في مجموعة واحدة — على الجوال كانت قاعدة الصف العامة (الزر الأساسي أولًا، styles.js) ترفع «حفظ النسبة» فوق الحقل */}
    <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }} data-vat-grp>
    <Field label="نسبة الضريبة %" style={{ width: 120 }}>
      <input ref={inpRef} className="inp n" inputMode="decimal" aria-label="نسبة الضريبة %" value={draft == null ? String(taxRate) : draft} onChange={e => { setDraft(e.target.value); setMsg(''); }}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSave(); } }} data-vat-rate />
    </Field>
    <button className="btn pri" style={{ minHeight: 44 }} disabled={!canSave} onClick={onSave} data-vat-save><Check size={14} />حفظ النسبة</button>
    {/* على الجوال إن التفّ «تراجع» لسطر ثانٍ يُدفع لطرف السطر بعيدًا عن تلميح التفقيط الذي يظهر تحت الحقل */}
    {dirty && <button className="btn gh" style={{ minHeight: 44, marginInlineStart: 'auto' }} onClick={revert} data-vat-revert><RotateCcw size={14} />تراجع</button>}
    </div>
    {msg === 'empty' && <div className="note" role="alert" style={{ borderColor: 'var(--rose)', fontSize: 12 }} data-vat-rate-msg="empty">{'أدخل نسبة الضريبة — الحقل الفارغ لا يُحفظ، وتبقى ' + taxRate + '%'}</div>}
    {msg === 'neg' && <div className="note" role="alert" style={{ borderColor: 'var(--rose)', fontSize: 12 }} data-vat-rate-msg="neg">النسبة لا تكون سالبة — لم يُحفظ شيء</div>}
    {msg === 'bad' && <div className="note" role="alert" style={{ borderColor: 'var(--rose)', fontSize: 12 }} data-vat-rate-msg="bad">{'النسبة بين 0 و' + VAT_RATE_MAX + ' — لم يُحفظ شيء'}</div>}
    {stored0 && draft == null && <div className="note" style={{ borderColor: 'var(--amber)', fontSize: 12 }} data-vat-rate-msg="stored0">النسبة المحفوظة 0% — والمنصة تحتسب 15% في كل مواضعها.</div>}
    {ask != null && <Modal title={'تأكيد حفظ نسبة ' + ask + '%'} icon={AlertTriangle} onClose={() => setAsk(null)}
      foot={<><button className="btn gh" style={{ minHeight: 44 }} autoFocus onClick={() => setAsk(null)} data-vat-ask-cancel>إلغاء</button>
        <button className="btn no" style={{ minHeight: 44 }} onClick={() => commit(ask, ' — بتأكيد صريح (ليست النسبة النظامية ' + VAT_RATE_STD + '%)')} data-vat-ask-ok><Check size={14} />{'حفظ ' + ask + '% رغم ذلك'}</button></>}>
      <div className="note" role="alert" style={{ borderColor: 'var(--amber)', lineHeight: 1.9 }} data-vat-ask-dlg>
        {ask === 0
          ? 'النسبة النظامية لضريبة القيمة المضافة 15%، و0% ليست حالة معتمدة في المنصة: نقطة البيع والفواتير والتقارير تحتسب 15% عند الصفر. احفظها فقط إن كنت متأكدًا، ويُسجَّل الحفظ في سجل التدقيق.'
          : 'النسبة النظامية لضريبة القيمة المضافة 15%، و' + ask + '% ليست النسبة النظامية. تُعاد قسمة المبالغ الخاضعة في الفترات المفتوحة بالنسبة الجديدة فورًا. احفظها فقط إن كنت متأكدًا، ويُسجَّل الحفظ في سجل التدقيق.'}
      </div>
    </Modal>}
  </>);
}
