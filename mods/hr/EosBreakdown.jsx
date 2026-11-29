/* v56.81 — تفصيل مكافأة نهاية الخدمة الشفاف (للشاشة والطباعة من مصدر واحد: eosbCalc في eosb-core.js) */
import React from 'react';
import { money } from '../../App.jsx';
import { isEn } from '../../i18n';

const n4 = (x) => (Number(x) || 0).toFixed(4);
const fr = (f) => f === 1 ? '1' : f === 0 ? '0' : Math.abs(f - 1 / 3) < 1e-9 ? '1/3' : Math.abs(f - 2 / 3) < 1e-9 ? '2/3' : String(f);

/** صفوف التفصيل — k مفتاح ثابت للاختبار، kind: h عنوان قسم | r صف | tot إجمالي، f معادلة بالأرقام فقط */
export function eosbRows(c, legacy) {
  if (!c || !c.ok) return [];
  const S = c.service, R = [];
  const h = (k, ar, en) => R.push({ k, kind: 'h', ar, en });
  const r = (k, ar, en, v, f, kind) => R.push({ k, kind: kind || 'r', ar, en, v, f: f || '' });
  h('svc', 'مدة الخدمة', 'Service period');
  r('hire', 'تاريخ التعيين', 'Hire date', c.hireDate);
  r('end', 'آخر يوم خدمة (يُحتسب)', 'Last day of service (counted)', c.endDate);
  r('gross', 'أيام الخدمة الإجمالية', 'Total service days', String(S.grossDays));
  if (S.excludedDays > 0) r('excl', 'أيام مستبعدة — إجازة بلا أجر فيما زاد على المسموح (م116)', 'Excluded days — unpaid leave beyond the allowed (Art. 116)', '− ' + S.excludedDays);
  r('days', 'صافي أيام الخدمة', 'Net service days', String(S.days));
  r('ymd', 'المدة', 'Duration', (S.yDisp != null ? S.yDisp : S.y) + ' / ' + S.m + ' / ' + S.d, 'Y / M / D');
  r('years', 'السنوات المحتسبة', 'Years counted', n4(S.years), c.method === 'days365' ? S.days + ' ÷ 365' : S.y + ' + ' + S.remDays + ' ÷ ' + S.yearLen);
  h('wage', 'الأجر الأخير (م84 — الأجر الفعلي م2)', 'Last wage (Art. 84 — actual wage, Art. 2)');
  c.wageParts.forEach(p => r('w-' + p.k, p.ar, p.en, money(p.amt)));
  r('wage', 'الأجر الشهري المعتمد للحساب', 'Monthly wage used', money(c.wage), '', 'tot');
  h('award', 'المكافأة الكاملة (م84)', 'Full award (Art. 84)');
  r('first5', 'السنوات الخمس الأولى: نصف أجر شهر عن كل سنة', 'First five years: half a month per year', money(c.first5), n4(c.tiers[0].years) + ' × 0.5 × ' + money(c.wage));
  r('after5', 'ما بعد الخمس: أجر شهر عن كل سنة', 'After five years: one month per year', money(c.after5), n4(c.tiers[1] ? c.tiers[1].years : 0) + ' × 1 × ' + money(c.wage));
  r('full', 'المكافأة الكاملة', 'Full award', money(c.full), '', 'tot');
  h('reason', 'سبب انتهاء الخدمة', 'Reason for end of service');
  r('reason', c.reason.ar, c.reason.en, 'م' + c.reason.art);
  r('frac', 'نسبة الاستحقاق', 'Entitlement fraction', c.fracTxt, fr(c.frac));
  if (c.agreed) { r('computed', 'المكافأة المحسوبة نظامًا (للمقارنة)', 'Statutory award as calculated (comparison)', money(c.computed), money(c.full) + ' × ' + fr(c.frac));
    r('agreed', 'المبلغ المتفق عليه في اتفاق الإنهاء — مرجع: ' + c.agreed.ref, 'Amount agreed in the termination agreement — ref: ' + c.agreed.ref, money(c.agreed.amt), '', 'tot'); }
  else r('statutory', 'المكافأة النظامية المستحقة', 'Statutory award due', money(c.statutory), money(c.full) + ' × ' + fr(c.frac), 'tot');
  h('dues', 'المستحقات والخصومات', 'Other dues and deductions');
  c.otherDues.forEach(d => r('due-' + d.k, d.ar, d.en, money(d.amt), d.days + ' × ' + money(d.daily)));
  c.deductions.forEach((d, i) => r('ded-' + i, d.ar, d.ar, '− ' + money(d.amt)));
  r('net', 'صافي المخالصة النهائية', 'Net final settlement', money(c.net), '', 'tot');
  if (legacy) r('legacy', 'الحساب السابق قبل التصحيح (للمقارنة فقط)', 'Previous calculation before the fix (comparison only)', money(legacy.entitled), 'Δ ' + money(c.statutory - legacy.entitled));
  return R;
}

/** لوحة التفصيل على الشاشة */
export function EosBreakdown({ c, legacy }) {
  if (!c) return null;
  if (!c.ok) return <div className="note" data-eosb-err>{c.err}</div>;
  const rows = eosbRows(c, legacy);
  return (<div className="card" data-eosb-breakdown style={{ background: 'rgba(200,162,74,.05)', marginTop: 10, padding: 10 }}>
    <div style={{ fontSize: 11.5, color: 'var(--dim)', marginBottom: 6 }}><span>{c.rule.ar}</span> · <span>المحرك</span> <span className="num">v{c.ver}</span></div>
    <table className="tb" style={{ fontSize: 12, width: '100%', minWidth: 0, tableLayout: 'auto' }}><tbody>
      {rows.map(x => x.kind === 'h'
        ? <tr key={x.k + '-h'}><td colSpan={2} style={{ fontWeight: 800, paddingTop: 8, color: 'var(--brass-t)' }}>{x.ar}</td></tr>
        : <tr key={x.k} data-eosb-row={x.k} style={x.kind === 'tot' ? { fontWeight: 800 } : x.k === 'legacy' ? { color: 'var(--dim)' } : undefined}>
          <td style={{ whiteSpace: 'normal' }}><div>{x.ar}</div>{x.f ? <div className="num" style={{ color: 'var(--dim)', fontSize: 10.5, fontWeight: 400, direction: 'ltr', textAlign: 'end' }}>{x.f}</div> : null}</td>
          <td className={/[\u0600-\u06FF]/.test(String(x.v)) ? '' : 'num'} style={{ textAlign: 'end', whiteSpace: 'nowrap', verticalAlign: 'top' }}>{x.v}</td></tr>)}
    </tbody></table>
    {c.basisNote ? <div className="note" style={{ color: 'var(--amber)' }}>{c.basisNote}</div> : null}
    {c.flags.length > 0 && <div data-eosb-flags style={{ marginTop: 8, fontSize: 11.5, lineHeight: 1.8 }}>
      <b>يحتاج قرار المالك / مراجعة نظامية:</b>
      <ul style={{ margin: '4px 0', paddingInlineStart: 18 }}>{c.flags.map((f, i) => <li key={i}>{f}</li>)}</ul></div>}
  </div>);
}

/** جسم المخالصة المطبوعة (HTML) — الصفوف نفسها، بالعربية أو الإنجليزية حسب لغة الواجهة */
export function eosbSlipHtml(c) {
  const en = isEn(); const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const rows = eosbRows(c, null).map(x => x.kind === 'h' ? `<tr><td colspan="3" style="font-weight:800;padding-top:8px">${esc(en ? x.en : x.ar)}</td></tr>`
    : `<tr${x.kind === 'tot' ? ' class="tot"' : ''}><td>${esc(en ? x.en : x.ar)}</td><td class="n" style="color:#777;font-size:10px;direction:ltr">${esc(x.f)}</td><td class="n">${esc(x.v)}</td></tr>`).join('');
  const fl = c.flags.length ? `<div class="box" style="margin-top:10px;font-size:10px;color:#777"><b>${en ? 'Needs owner decision / legal review:' : 'يحتاج قرار المالك / مراجعة نظامية:'}</b><ul>${c.flags.map(f => '<li>' + esc(f) + '</li>').join('')}</ul></div>` : '';
  return `<table><tbody>${rows}</tbody></table>${fl}
    <div class="box" style="margin-top:8px;font-size:10px;color:#777">${en ? 'Calculated under the Saudi Labor Law (Arts. 84, 85, 87, 80, 81) — engine v' : 'محسوبة وفق نظام العمل السعودي (م84 و85 و87 و80 و81) — المحرك v'}${esc(c.ver)} · ${esc(c.rule.ar)}</div>`;
}
