/* v56.95 (قرار المالك 2026-12-02) — بطاقة رصيد المورد عند عرض فواتيره، في شاشة فواتير الموردين القديمة وفي «واجهة العمل v2».
   معطّلة افتراضيًا (org.purchaseCfg.supBal). عرض فقط: الأرقام من supBalOf (App.jsx) — رصيد كشف الجهة (buildPartners) وتفصيل المتبقي الموحّد (invOpenRem)؛
   والأزرار تفتح النوافذ القائمة نفسها (سداد الفاتورة، سند الصرف، طباعة كشف الحساب). لا كتابة ولا معادلة هنا. */
import React, { useId, useState } from 'react';
import { Banknote, Receipt, Printer, Info } from 'lucide-react';
import { money, moneyP } from '../../App.jsx';
import { L, Ltr } from '../shell/ShellV2.jsx';

const NUM = (v) => <b className="num"><Ltr>{v}</Ltr></b>;
// v56.95 (مراجعة التصميم): نص الخيار بعزل اتجاه Unicode (LRI/FSI … PDI) — المبلغ قبل التاريخ فلا يُقصّ على الجوال ولا ينعكس داخل العربية
const LRI = '\u2066', FSI = '\u2068', PDI = '\u2069';
const optText = (r) => FSI + (r.invoiceNo || '—') + PDI + ' · ' + LRI + money(r.rem) + PDI + ' · ' + LRI + (r.dueDate || '—') + PDI;   // «رقم · مبلغ · استحقاق» — التسمية «الفاتورة (المبلغ · الاستحقاق)» فوق القائمة

/** bal = supBalOf(...) · rows = صفوف الفواتير الظاهرة في الشاشة (بها rem) · canPay/onPay(row) · canPv/onPv() · canStmt/onStmt() */
export function SupBalCard({ bal, rows, canPay, onPay, canPv, onPv, canStmt, onStmt }) {
  const byId = new Map((rows || []).map(r => [r.id, r]));
  const opts = (bal.docs || []).map(d => byId.get(d.id)).filter(r => r && (Number(r.rem) || 0) > 0.004);   // الأقدم استحقاقًا أولًا (ترتيب supBalOf)
  const [pick, setPick] = useState('');
  const uid = useId(), tid = 'sbal-title-' + uid, pid = 'sbal-pick-' + uid;
  const sel = opts.find(r => r.id === pick) || opts[0] || null;
  const owe = bal.ledger > 0.004, adv = bal.ledger < -0.004;
  const tiles = [
    { k: 'overdue', ar: 'متأخرة', en: 'Overdue', v: bal.overdue, n: bal.n.overdue, t: 't-rose' },
    { k: 'dueNow', ar: 'مستحقة الآن (خلال 7 أيام)', en: 'Due now (within 7 days)', v: bal.dueNow, n: bal.n.dueNow, t: 't-amber' },
    { k: 'later', ar: 'لم تستحق بعد', en: 'Not yet due', v: bal.later, n: bal.n.later, t: 't-mint' },
    bal.n.noDue > 0 && { k: 'noDue', ar: 'بلا تاريخ استحقاق', en: 'No due date', v: bal.noDue, n: bal.n.noDue, t: 't-dim' },
  ].filter(Boolean);
  const diffLines = [
    Math.abs(bal.opening) > 0.004 && { k: 'opening', ar: 'رصيد افتتاحي', en: 'Opening balance', v: bal.opening },
    Math.abs(bal.unalloc) > 0.004 && { k: 'unalloc', ar: 'دفعات غير مخصّصة لفاتورة (سندات صرف ومقاصّة)', en: 'Payments not allocated to a bill (payment & offset vouchers)', v: -bal.unalloc },
    Math.abs(bal.cnFree) > 0.004 && { k: 'cnFree', ar: 'إشعارات غير مطبّقة على فاتورة', en: 'Credit/debit notes not applied to a bill', v: -bal.cnFree },   // دائنة من المورد أو مدينة صادرة له — بلا appliesTo
    Math.abs(bal.other) > 0.004 && { k: 'other', ar: 'حركات أخرى في الكشف (سداد غير مربوط بفاتورة، قيود يدوية…)', en: 'Other statement movements (payments not linked to a bill, manual entries…)', v: bal.other },
  ].filter(Boolean);
  const hasDiff = Math.abs(bal.diff) > 0.004;
  return (
    <section className="sbal" data-sbal={bal.id} aria-labelledby={tid}>
      <div className="sbal-h">
        <div className="sbal-id">
          <span className="sbal-k">{L('رصيد المورد في الدفاتر', 'Supplier balance in the books')}</span>
          <h3 id={tid}><bdi>{bal.name}</bdi></h3>
        </div>
        <div className={'sbal-big' + (owe ? ' owe' : adv ? ' adv' : '')}>
          <b className="num" data-sbal-ledger={bal.ledger}><Ltr>{money(Math.abs(bal.ledger))}</Ltr></b>
          <span>{owe ? L('مستحق للمورد', 'Owed to the supplier') : adv ? L('دفعة مقدمة لصالحك', 'Advance in your favour') : L('مسوّى', 'Settled')}</span>
        </div>
      </div>
      <div className="sbal-g" role="list" aria-label={L('تفصيل الفواتير المفتوحة', 'Open bills breakdown')}>
        {tiles.map(x => <div key={x.k} role="listitem" className={'sbal-t ' + x.t} data-sbal-t={x.k} data-v={x.v}>
          <span className="sbal-tl"><i className="sbal-dot" aria-hidden="true" />{L(x.ar, x.en)}</span>{NUM(money(x.v))}
          <small><Ltr>{x.n}</Ltr> {L('فاتورة', x.n === 1 ? 'bill' : 'bills')}</small></div>)}
      </div>
      <dl className="sbal-dl" data-sbal-sum>
        <div><dt>{L('مجموع الفواتير المفتوحة', 'Total open bills')}</dt><dd>{NUM(money(bal.openTot))}</dd></div>
        {hasDiff && <div className="sbal-dk" data-sbal-diff={bal.diff}><dt>{L('فرق بين الرصيد والفواتير المفتوحة', 'Difference between balance and open bills')}</dt><dd>{NUM(moneyP(bal.diff))}</dd></div>}
        {hasDiff && diffLines.map(x => <div key={x.k} className="sbal-dx" data-sbal-dx={x.k} data-v={x.v}><dt>{L(x.ar, x.en)}</dt><dd>{NUM(moneyP(x.v))}</dd></div>)}
        <div className="sbal-tot"><dt>{L('رصيد المورد في الدفاتر', 'Supplier balance in the books')}</dt><dd>{NUM(moneyP(bal.ledger))}</dd></div>
      </dl>
      {(canPay || canPv || canStmt) && <div className="sbal-acts">
        {canPay && opts.length > 0 && <div className="sbal-pay">
          <label className="sbal-lbl" htmlFor={pid}>{L('الفاتورة (المبلغ · الاستحقاق)', 'Bill (amount · due date)')}</label>
          <select id={pid} className="sel sbal-sel" style={{ minHeight: 44 }} data-sbal-pick value={sel ? sel.id : ''} onChange={e => setPick(e.target.value)}>
            {opts.map(r => <option key={r.id} value={r.id}>{optText(r)}</option>)}
          </select>
          <button type="button" className="btn sm pri sbal-44" data-sbal-pay onClick={() => sel && onPay(sel)}><Banknote size={15} aria-hidden="true" />{L('سداد فاتورة', 'Pay bill')}</button>
        </div>}
        {canPv && <button type="button" className="btn sm sbal-44" data-sbal-pv onClick={onPv}><Receipt size={15} aria-hidden="true" />{L('سند صرف (دفعة)', 'Payment voucher')}</button>}
        {canStmt && <button type="button" className="btn sm gh sbal-44" data-sbal-stmt onClick={onStmt}><Printer size={15} aria-hidden="true" />{L('كشف الحساب', 'Statement')}</button>}
      </div>}
      {canPv && <p className="sbal-note"><Info size={13} aria-hidden="true" />{L('في سند الصرف: «توزيع تلقائي (الأقدم أولًا)» على الفواتير المفتوحة، والباقي يبقى على الحساب.', 'In the payment voucher: «Auto-allocate (oldest first)» to open bills; the rest stays on account.')}</p>}
    </section>);
}
