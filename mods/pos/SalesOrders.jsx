/* v56.300 — أوامر البيع وأذونات التسليم (org.soFlow.on — مُطفأ افتراضيًا). التصميم: docs/design/SALES_ORDER_DELIVERY_SPEC.md
   الشاشة للمركز فقط (داخل «فواتير المبيعات» — siTabOk). كل المنطق في دوال المحرك النقية في App.jsx (soProgress/dnPlan/soEnd/soAwaiting)
   وتُعاد على أحدث نسخة داخل الحفظ؛ هنا العرض والنماذج فقط. */
import React, { useMemo, useState, useRef } from 'react';
import { ClipboardList, Truck, Printer, Undo2, FileText, Check, XCircle } from 'lucide-react';
import { uid, Modal, Field, money, today, nowISO, printA4, whOf, whOn, whName, siNegCheck, siNegAudit } from '../../App.jsx';
import { SO_ST_AR, SQ_APPR_AR, soProgress, dnPlan, soEnd, soAwaiting, dnHtml, dnReturnable } from '../../App.jsx';

const ST_CLS = { open: 'b-sky', partial: 'b-amber', delivered: 'b-brass', done: 'b-mint', closed: 'b-dim', cancelled: 'b-rose' };
const q3 = (n) => Math.round((Number(n) || 0) * 10000) / 10000;
// v56.300 (مراجعة التصميم 7): العمود الرقمي في هذه الجداول — العنوان والخلية بمحاذاة واحدة (نهاية السطر باتجاه الصفحة) دون تغيير .num العام
const TH_N = { textAlign: 'end' }, TD_N = { textAlign: 'end', direction: 'inherit' };
// (مراجعة التصميم 1): أزرار تذييل النافذة تلتف على الجوال بدل التداخل
const FOOT = { display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%' }, FB = { flex: '1 1 auto', minWidth: 'fit-content' };
const keyAct = (fn) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };

export function SalesOrders({ org, ops, me, commit, say, canIssue, branches, onInvoice }) {
  const list = useMemo(() => (ops.salesOrders || []).slice().sort((a, b) => String(b.no).localeCompare(String(a.no))), [ops.salesOrders]);
  const awaiting = useMemo(() => soAwaiting(org, ops), [org, ops]);
  const [open, setOpen] = useState(true); const [tab, setTab] = useState('orders');
  const [cur, setCur] = useState(null);   // معرّف الأمر المفتوح
  const [dn, setDn] = useState(null);     // نموذج إذن التسليم أو الإرجاع
  const [end, setEnd] = useState(null);   // { kind, reason }
  const so = cur ? list.find(x => x.id === cur) : null;
  const P = so ? soProgress(org, ops, so) : null;
  const itName = (id) => ((org.items || []).find(it => it.id === id) || {}).name || '';
  const brName = (id) => id ? ((branches || []).find(b => b.id === id) || (org.branches || []).find(b => b.id === id) || {}).name || id : 'المركز الرئيسي';
  const td = today();

  const printDn = (o, n) => printA4(org, (n.kind === 'return' ? 'إذن إرجاع ' : 'إذن تسليم ') + n.no, (o.buyer || {}).name || '', dnHtml(org, o, n)) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  const newDn = (o, P0) => setDn({ id: uid('dn'), soId: o.id, date: td, whId: o.whId || '', receiver: '', note: '', negOk: false, qtys: Object.fromEntries(P0.lines.filter(r => r.stock && r.toDeliver > 0).map(r => [r.i, String(r.toDeliver)])) });
  const newRet = (o, n) => setDn({ id: uid('dn'), soId: o.id, from: n.id, fromNo: n.no, date: td, note: '', qtys: Object.fromEntries((n.lines || []).map(z => [z.soLine, ''])) });
  const issuing = useRef(false);
  const [savingDn, setSavingDn] = useState(false);
  const saveDn = async () => {
    if (!dn || issuing.current) return;
    issuing.current = true;
    setSavingDn(true);
    try { await issueDn(); }
    finally { issuing.current = false; setSavingDn(false); }
  };
  const issueDn = async () => {
    const x = dn; const o = list.find(y => y.id === x.soId); const qtys = {}; Object.entries(x.qtys || {}).forEach(([k, v]) => { if (Number(v) > 0) qtys[k] = Number(v); });
    const opt = { id: x.id, date: x.date, whId: x.whId, qtys, receiver: x.receiver, note: x.note, negOk: !!x.negOk, from: x.from || undefined };
    const r0 = dnPlan(org, ops, o.id, opt, me); if (r0.err) return say(r0.err, 'no');
    let made = null, errLive = '', negLive = r0.neg || [];
    const ok = await commit(d => { made = null; const r = dnPlan(org, d, o.id, opt, me); errLive = r.err || ''; if (r.err) return d; made = r.dn; negLive = r.neg || []; return r.next; },
      { skip: () => !!errLive, actionType: 'create', targetType: 'delivery_note', targetId: o.id, need: 'post', title: x.from ? 'أصدر إذن إرجاع' : 'أصدر إذن تسليم',
        get details() { return (made ? made.no + ' · ' : '') + o.no + ' · ' + whName(org, made ? made.whId : x.whId) + (x.negOk && negLive.length ? ' · ' + siNegAudit(org, negLive) : ''); } });
    if (ok && errLive) return say(errLive, 'no');
    if (ok && made) { setDn(null); say(['صدر ' + made.no + ' ✓', ...(negLive.length ? [(x.negOk ? 'تجاوز الرصيد السالب للأصناف: ' : 'تنبيه: صار الرصيد سالبًا للأصناف: ') + negLive.length] : [])].join(' · ')); printDn(o, made); }
  };
  const saveEnd = async () => {
    const o = so; let errLive = '';
    if (!String(end.reason || '').trim()) return setEnd(x => ({ ...x, tried: true }));   // (مراجعة التصميم 10) خطأ تحت الحقل
    const r0 = soEnd(org, ops, o.id, end.kind, end.reason, me); if (r0.err) return say(r0.err, 'no');
    const ok = await commit(d => { const r = soEnd(org, d, o.id, end.kind, end.reason, me, nowISO()); errLive = r.err || ''; return r.err ? d : r.next; },
      { skip: () => !!errLive, actionType: 'update', targetType: 'sales_order', targetId: o.id, title: (end.kind === 'cancel' ? 'ألغى أمر البيع ' : 'أغلق باقي أمر البيع ') + o.no, details: end.reason });
    if (ok && errLive) return say(errLive, 'no');
    if (ok) { setEnd(null); say('حُدّث ✓'); }
  };
  const dnSo = dn ? list.find(y => y.id === dn.soId) : null;
  const dnP = dnSo ? soProgress(org, ops, dnSo) : null;
  const dnSrc = dn && dn.from ? (ops.deliveryNotes || []).find(n => n.id === dn.from) : null;
  const dnWh = dn ? (dnSrc ? dnSrc.whId : (dn.whId || (dnSo && dnSo.whId))) : '';
  const NC = dn && !dn.from ? siNegCheck(org, ops, dnWh, Object.entries(dn.qtys || {}).map(([k, v]) => { const r = dnP.lines.find(z => String(z.i) === String(k)); return r ? { itemId: r.itemId, qty: Number(v) || 0 } : null; }).filter(Boolean), me, !!dn.negOk) : null;

  return (<div className="card" data-so style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t" role="button" tabIndex={0} aria-expanded={open} style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)} onKeyDown={keyAct(() => setOpen(!open))}><ClipboardList size={15} color="var(--brass)" />أوامر البيع والتسليم <span className="badge b-dim">{list.length}</span>
      {awaiting.length > 0 && <span className="badge b-amber" data-so-await-n>{'بانتظار الفوترة ' + awaiting.length}</span>}</div></div>
    {open && <>
      <div className="row" role="tablist" style={{ gap: 6, marginBottom: 8 }}>
        <button role="tab" aria-selected={tab === 'orders'} className={'btn sm' + (tab === 'orders' ? ' pri' : ' gh')} data-so-tab="orders" onClick={() => setTab('orders')}>الأوامر</button>
        <button role="tab" aria-selected={tab === 'await'} className={'btn sm' + (tab === 'await' ? ' pri' : ' gh')} data-so-tab="await" onClick={() => setTab('await')}>بانتظار الفوترة</button>
      </div>
      {tab === 'orders' && (list.length === 0 ? <div className="empty" data-so-empty>لا أوامر بيع — تُنشأ من عرض سعر بعد تسجيل موافقة العميل.</div>
        : <div className="tw"><table className="tb" style={{ fontSize: 12 }}><thead><tr><th><span className="sr-only">إجراء</span></th><th>الرقم</th><th>العميل</th><th>التاريخ</th><th>الفرع</th><th style={TH_N}>الإجمالي</th><th>الحالة</th></tr></thead>
        <tbody>{list.map(o => { const st = soProgress(org, ops, o).status; return (<tr key={o.id} data-so-row={o.no}>
          <td><button className="btn sm gh" data-so-open onClick={() => setCur(o.id)}>تفاصيل</button></td>
          <td className="num" style={{ fontWeight: 700, direction: 'inherit' }}>{o.no}{o.quoteNo ? <div style={{ fontSize: 10, color: 'var(--faint)' }}>{o.quoteNo}</div> : null}</td>
          <td>{(o.buyer || {}).name}</td><td className="num" style={{ direction: 'inherit' }}>{o.date}</td><td>{brName(o.branchId)}</td><td className="num" style={TD_N}>{money(o.total)}</td>
          <td><span className={'badge ' + (ST_CLS[st] || 'b-dim')} data-so-st>{SO_ST_AR[st]}</span></td></tr>); })}</tbody></table></div>)}
      {tab === 'await' && (awaiting.length === 0 ? <div className="empty" data-so-await data-so-empty>لا بضاعة مسلَّمة بانتظار الفوترة.</div>
        : <div className="tw" data-so-await><table className="tb" style={{ fontSize: 12 }}><thead><tr>{canIssue && <th><span className="sr-only">إجراء</span></th>}<th>الأمر</th><th>العميل</th><th>التاريخ</th><th style={TH_N}>كمية مسلَّمة غير مفوترة</th><th style={TH_N}>القيمة قبل الضريبة</th></tr></thead>
        <tbody>{awaiting.map(a => (<tr key={a.so.id} data-so-await-row={a.so.no}>
          {canIssue && <td><button className="btn sm pri" data-so-inv onClick={() => onInvoice(a.so)}><FileText size={12} />فاتورة من الأمر</button></td>}
          <td className="num" style={{ fontWeight: 700, direction: 'inherit' }}>{a.so.no}</td><td>{(a.so.buyer || {}).name}</td><td className="num" style={{ direction: 'inherit' }}>{a.so.date}</td>
          <td className="num" style={TD_N}>{a.stockQty}</td><td className="num" style={TD_N}>{money(a.net)}</td></tr>))}</tbody></table></div>)}
    </>}

    {so && P && <Modal title={'أمر البيع ' + so.no} icon={ClipboardList} wide onClose={() => setCur(null)}
      foot={<div data-so-foot style={FOOT}>{canIssue && P.status !== 'cancelled' && P.status !== 'closed' && P.status !== 'done' && P.lines.some(r => r.toDeliver > 0) && <button className="btn pri" style={FB} data-so-dn onClick={() => newDn(so, P)}><Truck size={14} />إذن تسليم</button>}
        {canIssue && P.lines.some(r => r.toInvoice > 0) && <button className="btn" style={FB} data-so-inv2 onClick={() => { setCur(null); onInvoice(so); }}><FileText size={14} />فاتورة من الأمر</button>}
        {canIssue && so.status === 'open' && P.status !== 'done' && <button className="btn gh" style={FB} data-so-end onClick={() => setEnd({ kind: P.anyDelivered ? 'close' : 'cancel', reason: '' })}><XCircle size={14} />{P.anyDelivered ? 'إغلاق الباقي' : 'إلغاء الأمر'}</button>}
        <button className="btn gh" style={FB} onClick={() => setCur(null)}>إغلاق</button></div>}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        <span className={'badge ' + (ST_CLS[P.status] || 'b-dim')} data-so-dst>{SO_ST_AR[P.status]}</span>
        <span className="badge b-dim">{(so.buyer || {}).name}</span><span className="badge b-dim">{brName(so.branchId)}</span><span className="badge b-dim num">{so.date}</span>
        {so.quoteNo && <span className="badge b-dim">{'عرض السعر ' + so.quoteNo}</span>}
      </div>
      {so.approval && <div className="hint" data-so-appr style={{ marginBottom: 8 }}>موافقة العميل: <bdi className="num">{so.approval.date}</bdi> · {SQ_APPR_AR[so.approval.method] || so.approval.method}{so.approval.ref ? ' · ' + so.approval.ref : ''} · سجّلها {so.approval.by}</div>}
      {so.end && <div className="note" data-so-endnote style={{ marginBottom: 8 }}>{(so.end.kind === 'cancel' ? 'أُلغي: ' : 'أُغلق الباقي: ') + so.end.reason + (so.end.by ? ' — ' + so.end.by : '')}</div>}
      <div className="tw" data-so-lines><table className="tb" style={{ fontSize: 12, minWidth: 640 }}><thead><tr><th>البيان</th><th style={TH_N}>الكمية المطلوبة</th><th style={TH_N}>المسلَّم</th><th style={TH_N}>المفوتر</th><th style={TH_N}>المتبقي للتسليم</th><th style={TH_N}>بانتظار الفوترة</th></tr></thead>
        <tbody>{P.lines.map(r => (<tr key={r.i} data-so-line={r.i}>
          <td>{r.desc}{r.stock ? <div style={{ fontSize: 10, color: 'var(--faint)' }}>{itName(r.itemId)}</div> : <div style={{ fontSize: 10, color: 'var(--faint)' }}>خدمة — تُفوتر بلا تسليم</div>}</td>
          <td className="num" style={TD_N}>{r.ordered}</td><td className="num" style={TD_N} data-so-dl>{r.stock ? r.dNet : '—'}</td>
          <td className="num" style={TD_N} data-so-il>{r.iNet}</td><td className="num" style={TD_N} data-so-rem>{r.stock ? r.toDeliver : '—'}</td>
          <td className="num" style={TD_N} data-so-ti>{r.toInvoice}</td></tr>))}</tbody></table></div>
      <div className="lbl" style={{ margin: '10px 0 6px' }}>أذونات التسليم والإرجاع</div>
      {P.dns.length === 0 ? <div className="empty" data-so-dnempty>لا تسليم بعد — لا أثر على المخزون ولا القيود حتى أول إذن تسليم.</div>
        : <div className="tw"><table className="tb" style={{ fontSize: 12 }}><thead><tr><th><span className="sr-only">إجراء</span></th><th>الرقم</th><th>النوع</th><th>التاريخ</th><th>المستودع</th><th style={TH_N}>الكمية</th></tr></thead>
        <tbody>{P.dns.map(n => { const canRet = canIssue && n.kind !== 'return' && Object.keys(dnReturnable(org, ops, so, n)).length > 0;   // (المراجعة) لا «إرجاع» متى لم يبقَ ما يُرجع — المفوتر بإشعار دائن
          return (<tr key={n.id} data-so-dnrow={n.no}>
          <td><div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}><button className="btn sm gh" aria-label="طباعة" title="طباعة" data-so-dnprint style={{ flexShrink: 0, minWidth: 44, minHeight: 44, justifyContent: 'center' }} onClick={() => printDn(so, n)}><Printer size={14} style={{ flexShrink: 0 }} /></button>
            {canRet && <button className="btn sm gh" data-so-ret onClick={() => newRet(so, n)}><Undo2 size={12} />إرجاع</button>}</div></td>
          <td className="num" style={{ fontWeight: 700, direction: 'inherit' }}>{n.no}</td><td>{n.kind === 'return' ? (n.fromNo ? 'إرجاع عن ' + n.fromNo : 'إرجاع') : 'تسليم'}</td><td className="num" style={{ direction: 'inherit' }}>{n.date}</td><td>{whName(org, n.whId)}</td>
          <td className="num" style={TD_N}>{q3((n.lines || []).reduce((a, z) => a + (Number(z.qty) || 0), 0))}</td></tr>); })}</tbody></table></div>}
    </Modal>}

    {dn && dnSo && dnP && <Modal title={dn.from ? 'إذن إرجاع عن ' + dn.fromNo : 'إذن تسليم — ' + dnSo.no} icon={dn.from ? Undo2 : Truck} onClose={() => { if (!issuing.current) setDn(null); }}
      foot={<><button className="btn gh" disabled={savingDn} onClick={() => setDn(null)}>إلغاء</button><button className="btn pri" data-so-dnsave disabled={savingDn || !!(NC && NC.block)} onClick={saveDn}><Check size={14} />{dn.from ? 'إصدار الإرجاع وطباعته' : 'إصدار الإذن وطباعته'}</button></>}>
      <div className="grid g3">
        <Field label="التاريخ"><input type="date" className="inp" aria-label="تاريخ الإذن" value={dn.date} onChange={e => setDn(x => ({ ...x, date: e.target.value }))} /></Field>
        {!dn.from && whOn(org) && <Field label="المستودع"><select className="sel" aria-label="مستودع التسليم" data-so-wh value={dnWh} onChange={e => setDn(x => ({ ...x, whId: e.target.value }))}>{whOf(org).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>}
        {dn.from && <Field label="المستودع"><div className="inp" style={{ display: 'flex', alignItems: 'center' }}>{whName(org, dnWh)}</div></Field>}
        {!dn.from && <Field label="المستلم (اختياري)"><input className="inp" aria-label="اسم المستلم" value={dn.receiver} onChange={e => setDn(x => ({ ...x, receiver: e.target.value }))} /></Field>}
      </div>
      <div className="hint" style={{ margin: '4px 0 8px' }}>{dn.from ? 'الإرجاع قبل الفوترة يُعيد الكمية للمستودع بتكلفة التسليم الأصلية. ما فُوتر يُرجع بإشعار دائن من الفاتورة.' : 'التسليم يُنقص المستودع ويقيّد تكلفة المبيعات (في الجرد المستمر) بتاريخ الإذن. الكمية لا تتجاوز المتبقي للتسليم.'}</div>
      <div className="tw" data-so-dnlines><table className="tb" style={{ fontSize: 12, minWidth: 0, tableLayout: 'fixed' }}><colgroup><col /><col style={{ width: 84 }} /><col style={{ width: 96 }} /></colgroup><thead><tr><th>البيان</th><th style={{ ...TH_N, whiteSpace: 'normal' }}>{dn.from ? 'القابل للإرجاع' : 'المتبقي للتسليم'}</th><th style={{ whiteSpace: 'normal' }}>{dn.from ? 'الكمية المرتجعة' : 'الكمية المسلَّمة'}</th></tr></thead>
        <tbody>{(() => { const RT = dn.from && dnSrc ? dnReturnable(org, ops, dnSo, dnSrc) : {};
          return dnP.lines.filter(r => r.stock && (dn.from ? RT[r.i] > 0 : r.toDeliver > 0)).map(r => { const srcQ = dn.from ? RT[r.i] : r.toDeliver; return (<tr key={r.i}>
          <td style={{ overflowWrap: 'anywhere' }}>{r.desc}</td><td className="num" style={TD_N}>{srcQ}</td>
          <td><input className="inp n" inputMode="decimal" data-so-q={r.i} aria-label={'كمية ' + r.desc} value={(dn.qtys || {})[r.i] ?? ''} onChange={e => { const v = e.target.value.replace(/[^\d.]/g, ''); setDn(x => ({ ...x, qtys: { ...x.qtys, [r.i]: v } })); }} style={{ width: '100%', minWidth: 0, minHeight: 40 }} /></td></tr>); }); })()}</tbody></table></div>
      {NC && NC.neg.length > 0 && <div className="note" data-so-neg data-so-neg-mode={NC.mode} role={NC.mode === 'warn' ? undefined : 'alert'} style={{ marginTop: 8, borderColor: NC.mode === 'warn' ? 'var(--amber)' : 'var(--rose)' }}>
        <div><b>{NC.mode === 'warn' ? 'تنبيه (لا يمنع الإصدار): الكمية أكبر من المتاح في' : 'لا يُصدر: الكمية أكبر من المتاح في'}</b> <span>{whName(org, dnWh)}</span></div>
        <ul style={{ margin: '4px 0', paddingInlineStart: 18 }}>{NC.neg.map(w => <li key={w.itemId}><b>{itName(w.itemId)}</b><span>: المطلوب</span> <span className="num">{w.need}</span> <span>والمتاح</span> <span className="num">{w.avail}</span></li>)}</ul>
        {NC.canOverride && <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginTop: 6, fontSize: 12, cursor: 'pointer' }}><input type="checkbox" checked={!!dn.negOk} onChange={e => setDn(x => ({ ...x, negOk: e.target.checked }))} /><span>أؤكد الإصدار رغم نقص الرصيد (مسؤول النظام — يُسجَّل في سجل التدقيق)</span></label>}
      </div>}
      <textarea className="inp" aria-label="ملاحظة الإذن" placeholder="ملاحظة (اختياري)" value={dn.note} onChange={e => setDn(x => ({ ...x, note: e.target.value }))} style={{ marginTop: 8, minHeight: 44 }} />
    </Modal>}

    {end && so && <Modal title={(end.kind === 'cancel' ? 'إلغاء الأمر ' : 'إغلاق باقي الأمر ') + so.no} icon={XCircle} onClose={() => setEnd(null)}
      foot={<><button className="btn gh" onClick={() => setEnd(null)}>رجوع</button><button className={'btn ' + (end.kind === 'cancel' ? 'no' : 'pri')} data-so-endsave onClick={saveEnd}><Check size={14} />{end.kind === 'cancel' ? 'تأكيد الإلغاء' : 'تأكيد الإغلاق'}</button></>}>
      <div className="hint" style={{ marginBottom: 8 }}>{end.kind === 'cancel' ? 'لا مسلَّم صافٍ ولا فاتورة على الأمر — يُلغى بلا أثر.' : 'لا يُسلَّم الباقي، والمسلَّم يبقى بانتظار الفوترة.'}</div>
      <Field label="السبب (إلزامي)"><input className="inp" aria-label="السبب" aria-invalid={!!(end.tried && !end.reason.trim())} aria-describedby={end.tried && !end.reason.trim() ? 'so-reason-err' : undefined} data-so-reason value={end.reason} onChange={e => setEnd(x => ({ ...x, reason: e.target.value }))} style={end.tried && !end.reason.trim() ? { borderColor: 'var(--rose)' } : undefined} /></Field>
      {end.tried && !end.reason.trim() && <div id="so-reason-err" role="alert" data-so-reason-err style={{ color: 'var(--rose)', fontSize: 12, marginTop: 4 }}>اكتب السبب</div>}
    </Modal>}
  </div>);
}
