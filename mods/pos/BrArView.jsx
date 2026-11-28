/* v56.65 — قرار المالك (2026-11-28): «نعم، اجعلها تظهر لمدير الفرع، اجعله خيار».
   ذمم الكاشير لفرع مدير الفرع — للاطلاع فقط (بلا تحصيل ولا شطب ولا فحص تفويض؛ تلك تبقى للمركز).
   تظهر فقط إن فعّل مسؤول النظام «إظهار ذمم الكاشير لمدير الفرع» (posCfg.brArView) مع البيع الآجل.
   المتبقي يحسبه الخادم بالمحرك نفسه (posArBranchRows): التحصيل والشطب في المستند المركزي الذي لا تقرؤه أجهزة الفروع. */
import React, { useEffect, useState } from 'react';
import { Wallet, RefreshCw } from 'lucide-react';
import { money, posArBrViewOn, posBranchArApi } from '../../App.jsx';

export function BrArView({ org, me, brs }) {
  const on = posArBrViewOn(org, me && me.role);
  const list = (brs || []).filter(b => b && b.id);
  const [bid, setBid] = useState(() => (me && me.branchId && list.some(b => b.id === me.branchId)) ? me.branchId : ((list[0] || {}).id || ''));
  const [st, setSt] = useState({ busy: false, res: null });
  const load = async (b) => { if (!b) return; setSt({ busy: true, res: null }); const r = await posBranchArApi(b); setSt({ busy: false, res: r }); };
  useEffect(() => { if (on && bid) load(bid); }, [on, bid]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!on || !bid) return null;
  const res = st.res; const rows = (res && !res.err && Array.isArray(res.rows)) ? res.rows : [];
  // الإجماليات من الخادم على كل الصفوف (قبل قطع العرض إلى 500 — الأشد تأخرًا أولًا)
  const r2 = (n) => Math.round(n * 100) / 100; const lateRows = rows.filter(r => (Number(r.late) || 0) > 0);
  const S = (res && res.sums) || { count: rows.length, totalRem: r2(rows.reduce((a, r) => a + (Number(r.rem) || 0), 0)), lateCount: lateRows.length, lateRem: r2(lateRows.reduce((a, r) => a + (Number(r.rem) || 0), 0)) };
  const nm = (id) => ((list.find(b => b.id === id)) || {}).name || id;
  return (
    <div className="card" data-brar>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
        <div className="card-t" style={{ marginInlineEnd: 'auto' }}><Wallet size={15} color="var(--brass)" />ذمم الكاشير — {nm(bid)} <span className="badge b-dim" style={{ marginInlineStart: 6 }}>اطلاع فقط</span></div>
        {list.length > 1 && <select className="sel" aria-label="فرع ذمم الكاشير" value={bid} onChange={e => setBid(e.target.value)}>{list.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        <button className="btn sm gh" data-brar-refresh disabled={st.busy} onClick={() => load(bid)}><RefreshCw size={13} />{st.busy ? 'جارٍ التحميل…' : 'تحديث'}</button>
      </div>
      <div className="hint" style={{ marginBottom: 6 }}>فواتير الكاشير ذات الجزء الآجل لهذا الفرع بعد ترحيل إغلاق يومها، والمتبقي بعد التحصيل والمرتجع إلى الحساب والشطب كما يحسبه المركز{res && res.asOf ? <> (حتى <span className="num">{res.asOf}</span>)</> : null}. التحصيل والشطب ومتابعة التفويض من المركز (المالية).</div>
      {res && res.err && <div className="note" data-brar-err style={{ borderColor: 'var(--rose)' }}>تعذّر عرض ذمم الكاشير: {res.err}</div>}
      {res && !res.err && <>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
          <span className="badge b-brass" data-brar-total>{S.count} فاتورة مفتوحة · المتبقي {money(S.totalRem)}</span>
          {S.lateCount > 0 && <span className="badge b-rose" data-brar-late>متأخرة {S.lateCount} · {money(S.lateRem)}</span>}
        </div>
        {res.truncated && <div className="note" data-brar-trunc style={{ marginBottom: 6 }}>يُعرض {rows.length} من {res.total} — الإجماليات تشمل الكل (المعروض الأشد تأخرًا أولًا).</div>}
        <div className="tw"><table className="tb"><thead><tr><th>فاتورة الكاشير</th><th>العميل</th><th>التاريخ</th><th>الاستحقاق</th><th>الآجل</th><th>المتبقي</th><th>عمر الفاتورة (يوم)</th><th>التأخر (يوم)</th></tr></thead><tbody>
          {rows.map(r => <tr key={r.no + r.date} data-brar-row={r.no}><td className="num">{r.no}</td><td>{r.customer}</td><td className="num">{r.date}</td><td className="num">{r.dueDate}</td><td className="num">{money(r.total)}</td><td className="num">{money(r.rem)}</td><td className="num">{r.age}</td><td className="num">{r.late > 0 ? <span className="badge b-rose">{r.late}</span> : '—'}</td></tr>)}
          {!rows.length && <tr><td colSpan={8}><div className="empty">لا ذمم كاشير مفتوحة لهذا الفرع.</div></td></tr>}
        </tbody></table></div>
      </>}
    </div>);
}
