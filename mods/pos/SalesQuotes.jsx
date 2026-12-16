/* v56.205 — عروض الأسعار للعملاء (قرار المالك 2026-12-12) تحت org.docPlus (مُطفأ افتراضيًا).
   مستند غير محاسبي: لا قيد ولا أثر ضريبي. يُطبع (بالقالب المختار في الهوية)، ويتحوّل إلى فاتورة مبيعات بالبنود نفسها عبر نموذج الفاتورة المعتاد. */
import React, { useState } from 'react';
import { FileSignature, Plus, Printer, Trash2, ArrowLeftRight } from 'lucide-react';
import { ActLogButton } from '../ui/ActLog.jsx';   // v56.316 سجل النشاط (org.actLog.sales، مُفعّل افتراضيًا منذ v56.322)
import { money, today, uid, nowISO, printA4, sqStatus, SQ_ST_AR, sqNext, sqCalc, sqErr, sqHtml } from '../../App.jsx';
import { siItemsOn, siItemFill, ItemPick, isStocked } from '../../App.jsx';   // v56.269 ربط البنود بالأصناف (org.siItems، مُطفأ افتراضيًا)
import { PartyPick } from '../ui/PartyPick.jsx';
import { Modal, Field, whOf, whOn, siDefWh, soOn, SQ_APPR_METHODS, SQ_APPR_AR, sqApproveCheck, sqApprove, soCreateCheck, soCreate } from '../../App.jsx';   // v56.300 موافقة العميل وأمر البيع (org.soFlow، مُطفأ افتراضيًا)
import { partyPickOn } from '../../party-pick.js';   // v56.286 البحث بالاسم في قوائم الموردين والعملاء (org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15، يُطفأ بـ false)

const ST_CLS = { draft: 'b-dim', sent: 'b-sky', accepted: 'b-mint', rejected: 'b-rose', expired: 'b-amber', converted: 'b-mint', ordered: 'b-mint' };

export function SalesQuotes({ org, ops, me, pulse, commit, say, customers, vatRate, canIssue, onConvert, branches }) {
  const list = (ops.salesQuotes || []).slice().sort((a, b) => String(b.no).localeCompare(String(a.no)));
  const td = today(); const [f, setF] = useState(null); const [open, setOpen] = useState(false);
  const plus = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const blank = () => setF({ date: td, validUntil: plus(td, 14), customerKey: '', buyerName: '', buyerVat: '', phone: '', event: '', terms: '', lines: [{ desc: '', qty: '1', price: '', vatRate: String(vatRate) }] });
  const setL = (i, k, v) => setF(s => ({ ...s, lines: s.lines.map((l, j) => j === i ? { ...l, [k]: v } : l) }));
  const itOn = siItemsOn(org); const sItems = (org.items || []).filter(it => it && it.isActive !== false && isStocked(it));
  const itName = (id) => ((org.items || []).find(it => it.id === id) || {}).name || '';
  // اختيار الصنف يعبّئ البيان والسعر قبل الضريبة والنسبة من بيانات الصنف متى وُجدت (siItemFill) — والمستخدم يعدّل؛ السعر المكتوب يدويًا لا يُستبدل
  const pickItem = (i, id) => setF(s => ({ ...s, lines: s.lines.map((l, j) => { if (j !== i) return l; const F = id ? siItemFill(org, id) : null;
    const autoP = !String(l.price || '').trim() || (l._ap != null && String(l.price) === String(l._ap));
    return { ...l, itemId: id, desc: (!String(l.desc || '').trim() || l.desc === itName(l.itemId)) ? itName(id) : l.desc,
      ...(F && F.price != null && autoP ? { price: String(F.price), _ap: String(F.price), vatRate: String(F.vatRate) } : {}) }; }) }));
  const save = async () => {
    const c = customers.find(x => x.key === f.customerKey);
    const buyer = c ? { name: c.name, vat: c.tax || '', phone: c.phone || '' } : { name: String(f.buyerName || '').trim(), vat: String(f.buyerVat || '').trim(), phone: String(f.phone || '').trim() };
    const C = sqCalc(f.lines); const q0 = { date: f.date, validUntil: f.validUntil || '', buyer, lines: f.lines };
    const err = sqErr(q0, td); if (err) return say(err, 'no');
    const rec = { id: uid('sq'), no: '', date: f.date, validUntil: f.validUntil || '', customerKey: c ? c.key : '', buyer, event: String(f.event || '').trim(), terms: String(f.terms || '').trim(), lines: C.lines, net: C.net, vat: C.vat, total: C.total, status: 'draft', by: me.name, byId: me.id || '', at: nowISO() };
    let made = null;
    if (await commit(d => { const r = { ...rec, no: sqNext(d.salesQuotes, rec.date) }; made = r; return { ...d, salesQuotes: [...(d.salesQuotes || []), r] }; },
      { actionType: 'create', targetType: 'sales_quote', targetId: rec.id, title: 'أنشأ عرض سعر', details: buyer.name + ' · ' + money(C.total) })) { setF(null); say('أُنشئ ' + (made && made.no) + ' ✓'); }
  };
  const setSt = async (q, st) => { if (await commit(d => ({ ...d, salesQuotes: (d.salesQuotes || []).map(x => x.id === q.id ? { ...x, status: st, [st + 'At']: nowISO() } : x) }), { actionType: 'update', targetType: 'sales_quote', targetId: q.id, title: 'عرض سعر ' + q.no + ': ' + SQ_ST_AR[st] })) say('حُدّث ✓'); };
  // v56.300 (قرار المالك 2026-12-15): مع أوامر البيع — «قُبل» يسجّل موافقة العميل (التاريخ والطريقة والمرجع؛ من سجّلها آليًا)، ثم «تحويل إلى أمر بيع»
  const so = soOn(org); const [ap, setAp] = useState(null); const [od, setOd] = useState(null);
  const saveAp = async () => { const q = list.find(x => x.id === ap.id); const a = { date: ap.date, method: ap.method, ref: ap.ref, note: ap.note };
    const e0 = sqApproveCheck(q, a, td); if (e0) return say(e0, 'no'); let err = '';
    const ok = await commit(d => { const cur = (d.salesQuotes || []).find(x => x.id === ap.id); err = sqApproveCheck(cur, a, td); if (err) return d;
      return { ...d, salesQuotes: (d.salesQuotes || []).map(x => x.id === ap.id ? sqApprove(x, a, me, nowISO()) : x) }; },
      { skip: () => !!err, actionType: 'update', targetType: 'sales_quote', targetId: ap.id, title: 'سجّل موافقة العميل على عرض السعر ' + q.no, details: a.date + ' · ' + (SQ_APPR_AR[a.method] || '') + (a.ref ? ' · ' + a.ref : '') });
    if (ok && err) return say(err, 'no'); if (ok) { setAp(null); say('سُجّلت موافقة العميل ✓'); } };
  const saveOd = async () => { const q = list.find(x => x.id === od.id); const o = { date: od.date, branchId: od.branchId, whId: od.whId || siDefWh(org, od.branchId), td };
    const e0 = soCreateCheck(org, q, o, td); if (e0) return say(e0, 'no'); let err = '', made = null;
    const ok = await commit(d => { const r = soCreate(org, d, od.id, o, me); err = r.err || ''; if (r.err) return d; made = r.so; return r.next; },
      { skip: () => !!err, actionType: 'create', targetType: 'sales_order', targetId: od.id, need: 'post', title: 'أنشأ أمر بيع من عرض السعر ' + q.no, get details() { return (made ? made.no + ' · ' : '') + ((q.buyer || {}).name || '') + ' · ' + money(q.total); } });
    if (ok && err) return say(err, 'no'); if (ok && made) { setOd(null); say('أُنشئ ' + made.no + ' ✓'); } };
  const brs = branches || [];
  const del = async (q) => { if (!window.confirm('حذف عرض السعر ' + q.no + '؟')) return; if (await commit(d => ({ ...d, salesQuotes: (d.salesQuotes || []).filter(x => x.id !== q.id) }), { actionType: 'delete', targetType: 'sales_quote', targetId: q.id, title: 'حذف عرض سعر ' + q.no })) say('حُذف ✓'); };
  const print = (q) => printA4(org, 'عرض سعر ' + q.no, (q.buyer || {}).name || '', sqHtml(org, q), { proKind: 'quote', proNo: q.no }) || say('اسمح بالنوافذ المنبثقة للطباعة', 'no');
  const T = f ? sqCalc(f.lines) : null;
  const ppOn = partyPickOn(org); const unreg = ppOn && f && !f.customerKey && !!String(f.buyerName || '').trim();   // v56.286 خانة واحدة للعميل: الضريبي والجوال لغير المسجّل فقط
  return (<div className="card" data-sq style={{ marginBottom: 12 }}>
    <div className="card-h"><div className="card-t" role="button" style={{ cursor: 'pointer' }} onClick={() => setOpen(!open)}><FileSignature size={15} color="var(--brass)" />عروض الأسعار للعملاء <span className="badge b-dim">{list.length}</span></div>
      {canIssue && <button className="btn sm" data-sq-new onClick={() => { setOpen(true); blank(); }}><Plus size={13} />عرض سعر</button>}</div>
    {(open || f) && <>
      {f && <div className="card" data-sq-form style={{ background: 'var(--bg2)', marginBottom: 10 }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div data-sq-cust style={ppOn ? { display: 'grid', gap: 2, fontSize: 11.5, flex: '1 1 260px', maxWidth: 360 } : { display: 'contents' }}>{ppOn && <span aria-hidden="true">العميل</span>}{/* v56.286 مراجعة التصميم (5): عنوان ظاهر كخانتي الضريبي والجوال (ليس <label> كي لا يعيد النقر على خيار القائمة تركيز الخانة وفتحها) */}
          <PartyPick org={org} parties={customers} value={f.customerKey} freeText textValue={f.buyerName} onChange={_k => setF(s => ({ ...s, customerKey: _k, buyerName: '', buyerVat: '', phone: '' }))} onText={_t => setF(s => ({ ...s, customerKey: '', buyerName: _t }))} ariaLabel="العميل" placeholder="اسم العميل — ابحث في المسجّلين أو اكتب اسمًا جديدًا" dataTag="sq" style={{ fontSize: 13 }}><select className="sel" aria-label="العميل" value={f.customerKey} onChange={e => setF({ ...f, customerKey: e.target.value })} style={{ maxWidth: 240 }}><option value="">— عميل غير مسجّل —</option>{customers.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}</select></PartyPick></div>
          {!ppOn && !f.customerKey && <><input className="inp" data-sq-name aria-label="اسم العميل" placeholder="اسم العميل" value={f.buyerName} onChange={e => setF({ ...f, buyerName: e.target.value })} style={{ maxWidth: 220 }} />
            <input className="inp" aria-label="الرقم الضريبي" placeholder="الرقم الضريبي (اختياري)" value={f.buyerVat} onChange={e => setF({ ...f, buyerVat: e.target.value })} style={{ maxWidth: 180 }} />
            <input className="inp" aria-label="الجوال" placeholder="الجوال (اختياري)" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} style={{ maxWidth: 150 }} /></>}
          {unreg && <div role="group" aria-label="بيانات العميل غير المسجّل" data-sq-unreg className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', flex: '1 1 300px' }}>
            <span className="badge b-amber" style={{ marginBlockEnd: 12 }}>عميل غير مسجّل</span>
            <label style={{ fontSize: 11.5, display: 'grid', gap: 2, flex: '1 1 160px', maxWidth: 220 }}>الرقم الضريبي (اختياري)<input className="inp" aria-label="الرقم الضريبي" inputMode="numeric" value={f.buyerVat} onChange={e => setF({ ...f, buyerVat: e.target.value })} style={{ minHeight: 44 }} /></label>
            <label style={{ fontSize: 11.5, display: 'grid', gap: 2, flex: '1 1 140px', maxWidth: 190 }}>الجوال (اختياري)<input className="inp" aria-label="الجوال" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} style={{ minHeight: 44 }} /></label></div>}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <label style={{ fontSize: 11.5 }}>التاريخ <input type="date" className="inp" aria-label="تاريخ العرض" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} style={{ maxWidth: 160 }} /></label>
          <label style={{ fontSize: 11.5 }}>صالح حتى <input type="date" className="inp" aria-label="صالح حتى" value={f.validUntil} onChange={e => setF({ ...f, validUntil: e.target.value })} style={{ maxWidth: 160 }} /></label>
          <input className="inp" aria-label="المناسبة" placeholder="المناسبة أو الطلب (مثل: تموين حفل 200 شخص)" value={f.event} onChange={e => setF({ ...f, event: e.target.value })} style={{ flex: 1, minWidth: 220 }} />
        </div>
        <div className="tw" data-sq-lines style={{ marginTop: 8 }}><table className="tb" style={{ fontSize: 12, ...(itOn ? { minWidth: 760 } : {}) }}><thead><tr>{itOn && <th>الصنف</th>}<th>البيان</th><th>الكمية</th><th>سعر الوحدة قبل الضريبة</th><th>النسبة %</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th></th></tr></thead>
          <tbody>{f.lines.map((l, i) => { const c = sqCalc([l]).lines[0]; return (<tr key={i}>
            {itOn && <td data-sq-item><ItemPick items={sItems} value={l.itemId || ''} label={'صنف البند ' + (i + 1)} onChange={(id) => pickItem(i, id)} style={{ minWidth: 200 }} />
              {l.itemId && (() => { const F = siItemFill(org, l.itemId) || {}; return (F.unit || F.img) ? <div className="row" data-si-unit style={{ gap: 4, alignItems: 'center', fontSize: 11, color: 'var(--faint)', marginTop: 3 }}>
                {F.img ? <img src={F.img} alt="" width={24} height={24} data-si-thumb style={{ borderRadius: 6, objectFit: 'cover' }} /> : null}{F.unit ? <span>{F.unit}</span> : null}</div> : null; })()}</td>}
            <td><input className="inp" data-sq-desc aria-label="البيان" value={l.desc} onChange={e => setL(i, 'desc', e.target.value)} style={{ minWidth: 150 }} /></td>
            <td><input className="inp" data-sq-qty aria-label="الكمية" value={l.qty} onChange={e => setL(i, 'qty', e.target.value)} style={{ maxWidth: 80, minWidth: 60 }} /></td>
            <td><input className="inp" data-sq-price aria-label="السعر" value={l.price} onChange={e => setL(i, 'price', e.target.value)} style={{ maxWidth: 120, minWidth: 80 }} /></td>
            <td><input className="inp" aria-label="النسبة" value={l.vatRate} onChange={e => setL(i, 'vatRate', e.target.value)} style={{ maxWidth: 70, minWidth: 50 }} /></td>
            <td className="num" style={{ textAlign: 'end' }}>{c ? money(c.net + c.vat) : '—'}</td>
            <td>{f.lines.length > 1 && <button className="btn sm gh" aria-label="حذف البند" onClick={() => setF({ ...f, lines: f.lines.filter((_, j) => j !== i) })}><Trash2 size={12} /></button>}</td></tr>); })}</tbody></table></div>
        <div className="row" style={{ gap: 8, marginTop: 6, alignItems: 'center' }}>
          <button className="btn sm gh" data-sq-addline onClick={() => setF({ ...f, lines: [...f.lines, { desc: '', qty: '1', price: '', vatRate: String(vatRate) }] })}>+ بند</button>
          <span style={{ fontSize: 12, marginInlineStart: 'auto' }} data-sq-total>قبل الضريبة {money(T.net)} · الضريبة {money(T.vat)} · <b>الإجمالي {money(T.total)}</b></span></div>
        <textarea className="inp" aria-label="الشروط" placeholder="الشروط (الدفع، التسليم، ما يشمله العرض…)" value={f.terms} onChange={e => setF({ ...f, terms: e.target.value })} style={{ marginTop: 8, minHeight: 50 }} />
        <div className="row" style={{ gap: 8, marginTop: 8 }}><button className="btn sm pri" data-sq-save onClick={save}>حفظ العرض</button><button className="btn sm gh" onClick={() => setF(null)}>إلغاء</button></div>
      </div>}
      <div className="tw"><table className="tb" style={{ fontSize: 12 }}><thead><tr><th>الرقم</th><th>العميل</th><th>التاريخ</th><th>صالح حتى</th><th style={{ textAlign: 'end' }}>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
        <tbody>{list.map(q => { const st = sqStatus(q, td); return (<tr key={q.id} data-sq-row={q.no}>
          <td className="num" style={{ fontWeight: 700 }}>{q.no}</td><td>{(q.buyer || {}).name}{q.event ? <div style={{ fontSize: 10, color: 'var(--faint)' }}>{q.event}</div> : null}</td>
          <td className="num">{q.date}</td><td className="num">{q.validUntil || '—'}</td><td className="num" style={{ textAlign: 'end' }}>{money(q.total)}</td>
          <td><span className={'badge ' + (ST_CLS[st] || 'b-dim')} data-sq-st>{SQ_ST_AR[st]}{st === 'converted' && q.convertedNo ? ' ' + q.convertedNo : ''}{st === 'ordered' && q.soNo ? ' ' + q.soNo : ''}</span>
            {q.approval && <div style={{ fontSize: 10, color: 'var(--faint)' }} data-sq-apprinfo>موافقة العميل <bdi className="num">{q.approval.date}</bdi> · {SQ_APPR_AR[q.approval.method] || ''}</div>}</td>
          <td><div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
            <button className="btn sm gh" aria-label="طباعة" data-sq-print onClick={() => print(q)}><Printer size={12} /></button>
            <ActLogButton org={org} me={me} pulse={pulse} kind="sq" rec={q} ctx={{ invoices: ops.salesInvoices || [], quotes: ops.salesQuotes || [] }} title={q.no} />
            {canIssue && st === 'draft' && <button className="btn sm gh" onClick={() => setSt(q, 'sent')}>أُرسل</button>}
            {canIssue && (st === 'draft' || st === 'sent') && <><button className="btn sm gh" data-sq-accept onClick={() => so ? setAp({ id: q.id, no: q.no, date: td, method: '', ref: '', note: '' }) : setSt(q, 'accepted')}>{so ? 'تسجيل موافقة العميل' : 'قُبل'}</button><button className="btn sm gh" onClick={() => setSt(q, 'rejected')}>رُفض</button></>}
            {canIssue && so && st === 'accepted' && !q.approval && <button className="btn sm gh" data-sq-appr onClick={() => setAp({ id: q.id, no: q.no, date: td, method: '', ref: '', note: '' })}>تسجيل موافقة العميل</button>}
            {canIssue && so && st === 'accepted' && q.approval && <button className="btn sm pri" data-sq-order onClick={() => setOd({ id: q.id, no: q.no, date: td, branchId: '', whId: '' })}><ArrowLeftRight size={12} />تحويل إلى أمر بيع</button>}
            {canIssue && st === 'accepted' && <button className={'btn sm ' + (so ? 'gh' : 'pri')} data-sq-convert onClick={() => onConvert(q)}><ArrowLeftRight size={12} />{so ? 'فاتورة مباشرة' : 'فاتورة'}</button>}
            {canIssue && st !== 'converted' && <button className="btn sm gh" aria-label="حذف" onClick={() => del(q)}><Trash2 size={12} /></button>}</div></td></tr>); })}
          {list.length === 0 && <tr><td colSpan={7}><div className="empty">لا عروض أسعار.</div></td></tr>}</tbody></table></div>
    </>}
    {ap && <Modal title={'موافقة العميل — ' + ap.no} onClose={() => setAp(null)}
      foot={<><button className="btn gh" onClick={() => setAp(null)}>إلغاء</button><button className="btn pri" data-sq-apsave onClick={saveAp}>تسجيل الموافقة</button></>}>
      <div className="hint" style={{ marginBottom: 8 }}>العرض لا يصير أمر بيع إلا بعد تسجيل موافقة العميل. لا أثر على المخزون ولا القيود حتى التسليم.</div>
      <div className="grid g2">
        <Field label="تاريخ الموافقة"><input type="date" className="inp" aria-label="تاريخ الموافقة" value={ap.date} onChange={e => setAp(x => ({ ...x, date: e.target.value }))} /></Field>
        <Field label="طريقة الموافقة"><select className="sel" aria-label="طريقة الموافقة" data-sq-apmethod value={ap.method} onChange={e => setAp(x => ({ ...x, method: e.target.value }))}><option value="">— اختر —</option>{SQ_APPR_METHODS.map(m => <option key={m} value={m}>{SQ_APPR_AR[m]}</option>)}</select></Field>
        <Field label="المرجع أو الدليل (اختياري)"><input className="inp" aria-label="مرجع الموافقة" placeholder="رقم أمر شراء العميل أو الرسالة" value={ap.ref} onChange={e => setAp(x => ({ ...x, ref: e.target.value }))} /></Field>
        <Field label="ملاحظة (اختياري)"><input className="inp" aria-label="ملاحظة الموافقة" value={ap.note} onChange={e => setAp(x => ({ ...x, note: e.target.value }))} /></Field>
      </div>
      <div className="hint" style={{ marginTop: 6 }}>يُسجَّل اسمك ووقت التسجيل آليًا: {me.name}</div>
    </Modal>}
    {od && <Modal title={'أمر بيع من العرض ' + od.no} onClose={() => setOd(null)}
      foot={<><button className="btn gh" onClick={() => setOd(null)}>إلغاء</button><button className="btn pri" data-sq-odsave onClick={saveOd}>إنشاء أمر البيع</button></>}>
      <div className="grid g3">
        <Field label="تاريخ الأمر"><input type="date" className="inp" aria-label="تاريخ الأمر" value={od.date} onChange={e => setOd(x => ({ ...x, date: e.target.value }))} /></Field>
        <Field label="الفرع"><select className="sel" aria-label="فرع الأمر" value={od.branchId} onChange={e => setOd(x => ({ ...x, branchId: e.target.value, whId: '' }))}><option value="">المركز الرئيسي</option>{brs.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        {whOn(org) && <Field label="مستودع التسليم الافتراضي"><select className="sel" aria-label="مستودع أمر البيع" value={od.whId || siDefWh(org, od.branchId)} onChange={e => setOd(x => ({ ...x, whId: e.target.value }))}>{whOf(org).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>}
      </div>
      <div className="hint" style={{ marginTop: 6 }}>تكلفة المبيعات والإيراد على فرع الأمر. المخزون ينقص عند إذن التسليم فقط.</div>
    </Modal>}
  </div>);
}
