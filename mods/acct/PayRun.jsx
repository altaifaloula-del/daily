/* v56.107 — جولة سداد الموردين (معطّلة افتراضيًا org.payRun.on): اقتراح بالمستحق حتى تاريخ، وسندات صرف **بانتظار الاعتماد** بالمسار القائم؛ تصدير Excel بقائمة السداد. المنطق في App.jsx (payRunPropose/payRunMake). */
import React, { useMemo, useState } from 'react';
import { Wallet, Download, Check } from 'lucide-react';
import { Modal, Field, money, makeXlsx, nowISO, today, uid, branchBanks, payRunOn, payRunPropose, payRunMake, applyCashVoucher, cvNextNo, cvLegacyBlock, payRunStale } from '../../App.jsx';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
export function PayRun({ org, ops, me, commit, say }) {
  const [open, setOpen] = useState(false); const [upto, setUpto] = useState(today()); const [date, setDate] = useState(today()); const [pm, setPm] = useState('bank_transfer'); const [fund, setFund] = useState('1201'); const [note, setNote] = useState('');
  const [off, setOff] = useState({}); const [busy, setBusy] = useState(false);
  const prop = useMemo(() => open ? payRunPropose(org, ops, upto) : { rows: [], skipped: [], total: 0 }, [open, org, ops, upto]);
  const funds = [{ code: '1201', name: 'البنك التجميعي' }, ...branchBanks(org).map(b => ({ code: b.code, name: b.name }))];
  if (!payRunOn(org)) return null;
  const picked = prop.rows.filter(r => !off[r.key]); const total = r2(picked.reduce((s, r) => s + r.total, 0));
  const xl = () => { try { const head = ['المورد', 'رقم الفاتورة', 'تاريخ الفاتورة', 'الاستحقاق', 'المتبقي', 'المقترح'];
      const rows = [...prop.rows, ...prop.skipped].flatMap(r => r.docs.map(d => [r.name + (r.why ? ' (يدوي)' : ''), d.no, d.date, d.due, d.rem, r.why ? 0 : d.amt]));
      const blob = makeXlsx([{ name: 'جولة السداد ' + upto, rows: [head, ...rows] }]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'جولة_سداد_' + upto + '.xlsx'; a.click(); } catch { say('تعذّر التصدير', 'no'); } };
  const make = async () => {
    if (busy || !picked.length) return; const runId = uid('pr'), at = nowISO();
    const R = payRunMake(org, ops, me, picked, { date, pm, fund, note, runId, at }); if (R.errs.length && !R.vouchers.length) return say(R.errs[0], 'no');
    const direct = R.vouchers.length > 0 && R.vouchers[0].status !== 'pending', ttl = r2(R.vouchers.reduce((s, v) => s + v.amount, 0));   // v56.111: الحالة من قاعدة السند اليدوي القائمة
    if (!window.confirm((direct ? 'سيُرحَّل مباشرة في الدفاتر (خروج ' + (pm === 'cash' ? 'نقد' : 'من البنك') + ')' : 'سيُنشأ بانتظار الاعتماد') + ' ' + R.vouchers.length + ' سند صرف بإجمالي ' + money(ttl) + ' ر.س بتاريخ ' + date + ':\n\n' + R.vouchers.map(v => '• ' + v.party.name + ' · ' + money(v.amount) + ' ر.س').join('\n') + '\n\nمتابعة؟')) return;
    setBusy(true); let made = 0, skipped = [];
    const ok = await commit(d => { let x = d; made = 0; skipped = [];
      R.vouchers.forEach(v => { const lb = cvLegacyBlock(x, v) || payRunStale(x, v); if (lb) { skipped.push(v.party.name); return; } x = applyCashVoucher(x, { ...v, no: cvNextNo(x, 'pv', org, v.date) }, me); made++; }); return x; },
      { actionType: 'create', targetType: 'cash_voucher', targetId: runId, need: 'post', title: 'أنشأ جولة سداد موردين (' + (direct ? 'سندات صرف رُحِّلت مباشرة' : 'سندات صرف بانتظار الاعتماد') + ')', details: 'المخطط: ' + R.vouchers.length + ' سند · ' + money(ttl) + ' ر.س · حتى استحقاق ' + upto + ' (يُعاد فحص المتبقي على أحدث نسخة قبل كل سند)' });
    setBusy(false);
    if (ok === false) return;
    setOpen(false); say('أُنشئ ' + made + ' سند صرف ' + (direct ? 'ورُحِّل مباشرة ✓' : 'بانتظار الاعتماد ✓ — لا أثر لها قبل اعتماد غير المنشئ') + (R.errs.length || skipped.length ? ' · تعذّر ' + (R.errs.length + skipped.length) + ' مورد (راجع المتبقي)' : ''));
  };
  return (<>
    <button className="btn sm" data-payrun-open onClick={() => { setOff({}); setOpen(true); }}><Wallet size={14} />جولة سداد الموردين</button>
    {open && <Modal title="جولة سداد الموردين" icon={Wallet} onClose={() => setOpen(false)} wide>
      <div data-payrun>
        <div className="hint" style={{ marginBottom: 8 }}>تقترح فواتير الموردين المستحقة حتى التاريخ المختار. السندات تتبع قاعدة سند الصرف اليدوي: حيث يلزم الاعتماد <b>يُرحَّل سند المالك مباشرة وغيره بانتظار الاعتماد</b>، وحيث لا يلزم تُرحَّل كالسند اليدوي. تظهر نافذة تأكيد قبل الإنشاء. لا ملف بنكي.</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginBottom: 8 }}>
          <Field label="المستحق حتى"><input className="inp" type="date" aria-label="المستحق حتى" value={upto} onChange={e => { setUpto(e.target.value); setOff({}); }} /></Field>
          <Field label="تاريخ السندات"><input className="inp" type="date" aria-label="تاريخ السندات" value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="طريقة الدفع"><select className="sel" aria-label="طريقة الدفع" value={pm} onChange={e => setPm(e.target.value)}><option value="bank_transfer">تحويل بنكي</option><option value="cash">نقدًا</option></select></Field>
          {pm === 'bank_transfer' && <Field label="الحساب البنكي"><select className="sel" aria-label="الحساب البنكي" value={fund} onChange={e => setFund(e.target.value)}>{funds.map(f => <option key={f.code} value={f.code}>{f.name}</option>)}</select></Field>}
          <Field label="ملاحظة"><input className="inp" aria-label="ملاحظة" value={note} onChange={e => setNote(e.target.value)} /></Field>
        </div>
        <div className="tw"><table className="tb"><thead><tr><th /><th>المورد</th><th>فواتير</th><th style={{ textAlign: 'end' }}>المقترح</th></tr></thead>
          <tbody>{prop.rows.map(r => <tr key={r.key} data-payrun-row={r.key}><td><input type="checkbox" aria-label={'اختيار ' + r.name} checked={!off[r.key]} onChange={e => setOff(o => ({ ...o, [r.key]: !e.target.checked }))} /></td><td>{r.name}</td><td>{r.docs.map(d => d.no).join('، ')}</td><td className="n" style={{ textAlign: 'end' }}>{money(r.total)}</td></tr>)}
            {!prop.rows.length && <tr><td colSpan={4}><div className="empty">لا فواتير مستحقة حتى هذا التاريخ.</div></td></tr>}</tbody></table></div>
        {prop.skipped.length > 0 && <div className="hint" data-payrun-skipped style={{ marginTop: 8 }}>مستثنون (يُسدَّدون يدويًا): {prop.skipped.map(r => r.name + ' — ' + r.why).join(' · ')}</div>}
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 10, flexWrap: 'wrap', gap: 6 }}>
          <b>المحدَّد: {picked.length} مورد · {money(total)} ر.س</b>
          <span className="row" style={{ gap: 6 }}><button className="btn sm gh" onClick={xl}><Download size={13} />Excel</button>
            <button className="btn sm pri" data-payrun-make disabled={busy || !picked.length} onClick={make}><Check size={13} />إنشاء سندات الصرف ({picked.length})</button></span></div>
      </div></Modal>}
  </>);
}
