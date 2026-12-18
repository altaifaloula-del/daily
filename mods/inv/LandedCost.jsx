import { freightMatches } from '../../freight-allocation.js';
/* v56.131 — التكاليف الإضافية للمشتريات (شحن، جمارك، تخليص) — قرار المالك 2026-12-08، معطّلة افتراضيًا (org.landedCfg.on)
   نافذة تحميل فاتورة شحن/خدمات على تكلفة بضاعة فواتير شراء مستلمة: الجرد المستمر فقط، الأثر بتاريخ فاتورة الشحن (يُرفض في فترة مقفلة)،
   التوزيع بالقيمة افتراضيًا والكمية أو الوزن اختيارًا. الحفظ يكتب الحقل i.landed على فاتورة الشحن فقط — والمحرك يبني القيد 'lnd:' منه. */
import React, { useMemo, useState } from 'react';
import { Check, Truck, Trash2 } from 'lucide-react';
import { Modal, Field, money, periodLocked, LOCK_MSG, whName, nowISO, arDate } from '../../App.jsx';
import { LANDED_BY, landedBy, lndDate, landedReceipts, landedSrcAccs, landedAlloc } from '../../App.jsx';

export function LandedModal({ org, ops, me, inv, commit, say, onClose }) {
  const d = lndDate(inv);
  const pf = String(((org.purchaseCfg || {}).perpetualFrom) || '').slice(0, 7);
  const srcs = useMemo(() => landedSrcAccs(org, inv), [org, inv]);
  const cur = inv.landed || null;
  const [acc, setAcc] = useState(() => (cur && cur.acc) || (srcs[0] || {}).acc || '');
  const srcNet = (srcs.find(x => x.acc === acc) || {}).net || 0;
  const [amt, setAmt] = useState(() => String(cur ? cur.amt : srcNet || ''));
  const [by, setBy] = useState(() => (cur && LANDED_BY[cur.by]) ? cur.by : landedBy(org));
  const [refs, setRefs] = useState(() => (cur && Array.isArray(cur.refs)) ? cur.refs : []);
  const [w, setW] = useState(() => { const o = {}; ((cur && cur.by === 'weight' && cur.rows) || []).forEach(r => { o[r.key] = String(r.base); }); return o; });
  const [q, setQ] = useState('');
  const itN = (id) => ((org.items || []).find(x => x.id === id) || {}).name || 'صنف';
  // فواتير الشراء المرشحة: غير ملغاة، لها استلام مخزني بتاريخ لا يتجاوز فاتورة الشحن
  const cands = useMemo(() => (ops.invoices || []).filter(x => x && x.id !== inv.id && x.status !== 'void' && (Number(x.amount) || 0) > 0)
    .map(x => ({ x, recs: landedReceipts(ops, x) })).filter(c => c.recs.length && c.recs.every(r => !r.date || r.date <= d)), [ops, inv, d]);
  const shown = cands.filter(c => refs.includes(c.x.id) || !q.trim() || (String(c.x.invoiceNo || '') + ' ' + String(c.x.supplierName || '')).includes(q.trim())).slice(0, 40);
  const recs = useMemo(() => cands.filter(c => refs.includes(c.x.id)).flatMap(c => c.recs), [cands, refs]);
  const A = useMemo(() => landedAlloc(recs, amt, by, w), [recs, amt, by, w]);
  const save = async () => {
    if (!pf || d.slice(0, 7) < pf) return say('التكاليف الإضافية تعمل في الجرد المستمر فقط — تاريخ الفاتورة ' + d + ' قبل بدايته', 'no');
    if (periodLocked(org, d)) return say(LOCK_MSG(d), 'no');
    if (!acc) return say('لا حساب مصروف في هذه الفاتورة يُنقل منه المبلغ', 'no');
    const a = Math.round((Number(amt) || 0) * 100) / 100;
    if (!(a > 0)) return say('أدخل مبلغًا موجبًا للتحميل', 'no');
    if (a > srcNet + 0.004) return say('المبلغ أكبر من صافي الحساب ' + acc + ' في الفاتورة (' + money(srcNet) + ')', 'no');
    if (!refs.length) return say('اختر فاتورة شراء واحدة على الأقل', 'no');
    if (recs.some(r => r.date > d)) return say('فاتورة الشحن بتاريخ قبل استلام البضاعة — لا تُحمَّل', 'no');
    if (A.err) return say(A.err, 'no');
    if (!freightMatches(A.rows, a)) return say('راجع حصص التحميل قبل الحفظ', 'no');
    const rec = { acc, amt: a, by, refs: [...refs], rows: A.rows, at: nowISO(), byName: me.name, byId: me.id || '' };
    const ok = await commit(dd => ({ ...dd, invoices: (dd.invoices || []).map(x => x.id === inv.id && x.status !== 'void' ? { ...x, landed: rec } : x) }),
      { actionType: 'update', targetType: 'invoice', targetId: inv.id, title: 'حمّل فاتورة على تكلفة المخزون (تكاليف إضافية)',
        details: (inv.supplierName || '') + ' · ' + (inv.invoiceNo || '') + ' · ' + money(a) + ' ' + LANDED_BY[by] + ' على ' + A.rows.length + ' سطر استلام من ' + refs.length + ' فاتورة شراء' + (cur ? ' (تعديل تحميل سابق ' + money(cur.amt) + ')' : '') });
    if (ok === false) return;
    say('حُمّلت ' + money(a) + ' على تكلفة المخزون بتاريخ ' + d + ' ✓'); onClose();
  };
  const remove = async () => {
    if (periodLocked(org, d)) return say(LOCK_MSG(d), 'no');
    if (!window.confirm('إزالة التحميل؟ يعود المبلغ مصروفًا على حسابه كما سُجّلت الفاتورة.')) return;
    const ok = await commit(dd => ({ ...dd, invoices: (dd.invoices || []).map(x => { if (x.id !== inv.id) return x; const { landed, ...rest } = x; return rest; }) }),
      { actionType: 'update', targetType: 'invoice', targetId: inv.id, title: 'أزال تحميل فاتورة على تكلفة المخزون', details: (inv.supplierName || '') + ' · ' + (inv.invoiceNo || '') + ' · ' + money((cur || {}).amt || 0) });
    if (ok === false) return;
    say('أُزيل التحميل ✓'); onClose();
  };
  return (
    <Modal title={'تكاليف إضافية على المخزون — ' + (inv.invoiceNo || '')} icon={Truck} onClose={onClose}
      foot={<>{cur && <button className="btn gh" data-landed-remove style={{ color: 'var(--rose)' }} onClick={remove}><Trash2 size={14} />إزالة التحميل</button>}
        <button className="btn gh" onClick={onClose}>إلغاء</button><button className="btn pri" data-landed-save onClick={save}><Check size={14} />حفظ التحميل</button></>}>
      <div data-landed-modal>
        {cur && !freightMatches(cur.rows, cur.amt) && <div role="alert" className="note">
          التوزيع المحفوظ يحتوي حصة غير صالحة أو لا يطابق مبلغ الشحن. راجع القيد قبل اعتماد أي تعديل. المعاينة تعرض التوزيع الجديد.
        </div>}
        <div className="note" style={{ fontSize: 12, marginBottom: 8 }}>
          {inv.supplierName} · فاتورة {inv.invoiceNo} بتاريخ {arDate(d)}. يُنقل المبلغ من حساب المصروف إلى تكلفة البضاعة المختارة بتاريخ هذه الفاتورة:
          نصيب الكمية الباقية يُضاف لحساب المستودع فيرفع تكلفة الصنف، ونصيب ما استُهلك قبلها يُقيَّد على تكلفة الاستهلاك ({'5501'}). قيد الفاتورة نفسه لا يتغير.
        </div>
        <div className="grid g2">
          <Field label="الحساب الذي يُنقل منه المبلغ">
            <select className="inp" aria-label="حساب المصدر" data-landed-acc value={acc} onChange={e => { setAcc(e.target.value); const n = (srcs.find(x => x.acc === e.target.value) || {}).net; if (n) setAmt(String(n)); }}>
              {srcs.map(x => <option key={x.acc} value={x.acc}>{x.acc} · صافي {money(x.net)}</option>)}
            </select>
          </Field>
          <Field label="المبلغ المحمَّل (بلا ضريبة)"><input className="inp num" dir="ltr" aria-label="المبلغ المحمَّل" data-landed-amt value={amt} onChange={e => setAmt(e.target.value)} /></Field>
        </div>
        <div className="lbl" style={{ margin: '8px 0 4px' }}>طريقة التوزيع</div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{Object.entries(LANDED_BY).map(([k, t]) =>
          <button key={k} type="button" data-landed-by={k} aria-pressed={by === k} className={'btn sm' + (by === k ? ' pri' : ' gh')} onClick={() => setBy(k)}>{t}{k === 'value' ? ' (الافتراضي)' : ''}</button>)}</div>
        <div className="lbl" style={{ margin: '10px 0 4px' }}>فواتير الشراء المستلمة (بتاريخ لا يتجاوز فاتورة الشحن)</div>
        <input className="inp" aria-label="بحث فواتير الشراء" placeholder="ابحث برقم الفاتورة أو المورد" value={q} onChange={e => setQ(e.target.value)} style={{ marginBottom: 6 }} />
        <div style={{ maxHeight: 160, overflow: 'auto', border: '1px solid var(--line, #2a3340)', borderRadius: 8, padding: 6 }}>
          {shown.map(c => <label key={c.x.id} className="row" style={{ gap: 7, fontSize: 12, cursor: 'pointer', padding: '2px 0' }}>
            <input type="checkbox" data-landed-ref={c.x.id} checked={refs.includes(c.x.id)} onChange={e => setRefs(r => e.target.checked ? [...r, c.x.id] : r.filter(y => y !== c.x.id))} />
            <span className="num">{c.x.invoiceNo}</span> · {c.x.supplierName} · {arDate(lndDate(c.x))} · {c.recs.length} سطر استلام</label>)}
          {!cands.length && <div className="empty" style={{ fontSize: 12 }}>لا فواتير شراء لها استلام مخزني بتاريخ لا يتجاوز {arDate(d)}</div>}
        </div>
        {recs.length > 0 && <div className="tw" style={{ marginTop: 10 }}>
          <table className="tb" data-landed-rows>
            <thead><tr><th>الصنف</th><th>المستودع</th><th>الكمية</th><th>{by === 'value' ? 'قيمة الاستلام' : by === 'qty' ? 'الكمية' : 'الوزن'}</th><th>المحمَّل</th></tr></thead>
            <tbody>{recs.map((r, j) => { const row = (A.rows || [])[j]; return (
              <tr key={r.key}><td>{itN(r.itemId)}</td><td style={{ fontSize: 11.5 }}>{r.whId ? whName(org, r.whId) : '—'}</td><td className="num">{r.qty}</td>
                <td className="num">{by === 'weight' ? <input className="inp num" dir="ltr" style={{ width: 90 }} aria-label={'وزن ' + itN(r.itemId)} data-landed-w={r.key} value={w[r.key] || ''} onChange={e => setW(o => ({ ...o, [r.key]: e.target.value }))} />
                  : by === 'qty' ? r.qty : money(Math.round(r.qty * r.unitCost * 100) / 100)}</td>
                <td className="num" data-landed-amtrow>{row ? money(row.amt) : '—'}</td></tr>); })}</tbody>
          </table>
          {A.err && <div className="hint" style={{ color: 'var(--rose)' }} role="alert">{A.err}</div>}
        </div>}
      </div>
    </Modal>
  );
}
