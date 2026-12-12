/* v56.214 — بطاقة رصيد العميل (نظير بطاقة المورد). عرض فقط: الأرقام من custBalOf (App.jsx). معطّلة افتراضيًا مع org.purchaseCfg.supBal. */
import React from 'react';
import { money, moneyP } from '../../App.jsx';
import { L, Ltr } from '../shell/ShellV2.jsx';

const NUM = (v) => <b className="num"><Ltr>{v}</Ltr></b>;

/** bal = custBalOf(...) */
export function CustBalCard({ bal }) {
  const owes = bal.owed > 0.004, adv = bal.owed < -0.004;
  const tiles = [
    { k: 'b0', ar: '٠–٣٠ يومًا', en: '0–30 days', v: bal.b0 }, { k: 'b30', ar: '٣١–٦٠ يومًا', en: '31–60 days', v: bal.b30 },
    { k: 'b60', ar: '٦١–٩٠ يومًا', en: '61–90 days', v: bal.b60 }, { k: 'b90', ar: 'أكثر من ٩٠ يومًا', en: 'Over 90 days', v: bal.b90 },
  ];
  const hasDiff = Math.abs(bal.diff) > 0.004;
  return (
    <section className="sbal" data-cbal={bal.id} aria-label={L('رصيد العميل في الدفاتر', 'Customer balance in the books')}>
      <div className="sbal-h">
        <div className="sbal-id"><span className="sbal-k">{L('رصيد العميل في الدفاتر', 'Customer balance in the books')}</span><h3><bdi>{bal.name}</bdi></h3></div>
        <div className={'sbal-big' + (owes ? ' owe' : adv ? ' adv' : '')}>
          <b className="num" data-cbal-owed={bal.owed}><Ltr>{money(Math.abs(bal.owed))}</Ltr></b>
          <span>{owes ? L('مستحق لنا على العميل', 'Owed to us by the customer') : adv ? L('دفعة مقدمة من العميل', 'Advance from the customer') : L('مسوّى', 'Settled')}</span>
        </div>
      </div>
      <div className="sbal-g" role="list" aria-label={L('أعمار الفواتير المفتوحة', 'Open invoices ageing')}>
        {tiles.map(x => <div key={x.k} role="listitem" className="sbal-t" data-cbal-t={x.k} data-v={x.v}><span className="sbal-tl">{L(x.ar, x.en)}</span>{NUM(money(x.v))}</div>)}
      </div>
      <dl className="sbal-dl">
        <div><dt>{L('مجموع الفواتير المفتوحة', 'Total open invoices')}</dt><dd>{NUM(money(bal.openTot))}</dd></div>
        {hasDiff && <div className="sbal-dk" data-cbal-diff={bal.diff}><dt>{L('فرق بين الرصيد والفواتير المفتوحة (مقبوضات أو قيود غير مربوطة بفاتورة)', 'Balance vs open invoices (receipts/entries not linked to an invoice)')}</dt><dd>{NUM(moneyP(bal.diff))}</dd></div>}
        {bal.limit > 0 && <div><dt>{L('حد الائتمان', 'Credit limit')}</dt><dd>{NUM(money(bal.limit))}</dd></div>}
        <div className="sbal-tot"><dt>{L('رصيد العميل في الدفاتر', 'Customer balance in the books')}</dt><dd>{NUM(moneyP(bal.owed))}</dd></div>
      </dl>
    </section>);
}
