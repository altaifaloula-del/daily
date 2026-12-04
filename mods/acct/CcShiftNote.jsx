/* v56.103 — تنبيه «قيود موزّعة على أكثر من مركز» (§6.4 من docs/design/JE_MEMO_COSTCENTER_SPEC.md): نُقل كما هو من Accounting.jsx
   ليعرضه تبويب المحاسبة والتقارير المالية بالنص نفسه. shift = ناتج ccShiftOf (المفتاح '' = المركز الرئيسي).
   أجزاء نصية مستقلة (ترجمة بالقاموس) والمبلغ بإشارته معزول LTR. */
import React from 'react';
import { isEn } from '../../i18n';
import { money } from '../../App.jsx';

export function CcShiftNote({ shift, branches }) {
  const S = shift || {}, ks = Object.keys(S);
  const brNm = (id) => !id ? 'المركز الرئيسي' : (((branches || []).find(b => b.id === id) || {}).name || 'فرع غير معرّف');
  const has = (kd) => ks.filter(b => Math.abs(S[b][kd]) >= 0.005);
  if (!has('rev').length && !has('exp').length) return null;
  return <div className="card" data-ccshift style={{ padding: '8px 12px', fontSize: 12, borderInlineStart: '3px solid var(--amber)', color: 'var(--amber)' }}>
    <span>قيود موزّعة على أكثر من مركز —</span>{' '}
    {[['rev', 'الإيرادات'], ['exp', 'المصروفات']].filter(([kd]) => has(kd).length).map(([kd, lb], si) => { const xs = has(kd);
      return <span key={kd} data-ccshift-k={kd}>{si ? ' · ' : ''}<span>{lb}</span>{': '}{xs.map((b, i) => <React.Fragment key={b}>{i ? (isEn() ? ', ' : '، ') : ''}<bdi>{brNm(b)}</bdi>{' '}<bdi dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }} data-ccshift-v={b}>{(S[b][kd] < 0 ? '−' : '+') + money(Math.abs(S[b][kd]))}</bdi></React.Fragment>)}</span>; })}
    <span data-ccshift-sep>.</span>{' '}<span>الميزان بفرع القيد، وقائمة الدخل ومراكز التكلفة بفرع السطر.</span></div>;
}
