/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useEffect } from 'react';
import { ClipboardCheck, Printer, Lock } from 'lucide-react';
import { posDocView, Field, Modal, Num, _xe, businessDay, money, nowISO, posOrdersStats, posPrint, posR2, posShiftHtml, posZHtml, printA4, dtLocal, posOffOn, posChainGaps, posConflicts, posConflictResolve, posConflictBulkKeep, tabConflictMark, POS_CONFLICT_ROLES, posConflictOn, pcrWrite, pcrLoad, pcfLoad, pcfMissing, pcfWrite } from '../../App.jsx';
import { BrArView } from './BrArView.jsx';
import { discCtlOn, posDiscReport } from '../../pos-disc.js';   // v56.374 تقرير الخصومات اليدوية (مع صلاحيات الخصم فقط)
import { makeXlsx } from '../../App.jsx';   // v56.65
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)

export function PosShifts({ org, ops, me, brs, commit, say }) {
  const [bid, setBid] = useState('all'); const [d, setD] = useState(businessDay()); const [rc, setRc] = useState(null);
  const ids = brs.map(b => b.id); const bOf = (id) => brs.find(b => b.id === id) || { id, name: id };
  const shifts = (ops.posShifts || []).filter(x => ids.includes(x.branchId) && (bid === 'all' || x.branchId === bid) && (x.date === d || (x.status === 'open' && x.date <= d)))
    .sort((a, b) => String(b.openedAt).localeCompare(String(a.openedAt)));
  const ordersOf = (sh) => (ops.posOrders || []).filter(o => o.shiftId === sh.id);
  const dayOrders = (ops.posOrders || []).filter(o => ids.includes(o.branchId) && (bid === 'all' || o.branchId === bid) && o.date === d);
  const st = posOrdersStats(dayOrders);
  const expOf = (sh) => posR2((sh.openingCash || 0) + posOrdersStats(ordersOf(sh)).cash);
  const remoteClose = async () => {
    const sh = rc.sh; const counted = posR2(String(rc.counted).replace(/[^\d.]/g, ''));
    if (rc.counted === '' || rc.counted == null) return say('أدخل النقد المعدود', 'no'); if (!rc.note.trim()) return say('اكتب سبب الإنهاء من هنا', 'no');
    const os = ordersOf(sh); const okOs = os.filter(o => o.status !== 'void'); const expected = expOf(sh);
    const rec = { ...sh, status: 'closed', closedAt: nowISO(), closedBy: me.name + ' (إنهاء إداري)', remote: true, closeNote: rc.note.trim(), expected, counted, diff: posR2(counted - expected), n: okOs.length, total: posR2(okOs.reduce((a, o) => a + o.total, 0)) };
    const ok = await commit(dd => ({ ...dd, posShifts: (dd.posShifts || []).map(x => x.id === sh.id ? rec : x) }), { actionType: 'update', targetType: 'pos_shift', targetId: sh.id, branchName: bOf(sh.branchId).name, title: 'إنهاء وردية نقطة بيع إداريًا', details: (sh.devName || '') + ' · ' + rc.note.trim() + ' · فرق ' + money(rec.diff) });
    if (ok) { setRc(null); say('أُنهيت الوردية — الفرق ' + money(rec.diff)); posDocView(posZHtml(org, rec, os, bOf(sh.branchId))); }
  };
  const printDay = () => {
    const m = (n) => money(n); const rowsB = (bid === 'all' ? brs : brs.filter(b => b.id === bid)).map(b => { const os = dayOrders.filter(o => o.branchId === b.id); const s2 = posOrdersStats(os);
      const shs = (ops.posShifts || []).filter(x => x.branchId === b.id && x.date === d); const diff = posR2(shs.filter(x => x.status === 'closed').reduce((a, x) => a + (x.diff || 0), 0));
      return { b, s2, shs, diff }; });
    const tr = rowsB.map(({ b, s2, shs, diff }) => `<tr><td>${_xe(b.name)}</td><td class="n">${_xe(s2.n)}</td><td class="n">${m(s2.total)}</td><td class="n">${m(s2.cash)}</td><td class="n">${m(s2.card)}</td><td class="n">${m(Object.values(s2.apps).reduce((a, x) => a + x.amount, 0) + s2.transfer)}</td><td class="n">${m(s2.ldisc + s2.odisc + s2.mdisc + s2.loyAmt)}</td><td class="n">${_xe(s2.voidN)}</td><td class="n">${shs.filter(x => x.status === 'closed').length}/${shs.length}</td><td class="n ${diff < 0 ? 'neg' : ''}">${m(diff)}</td></tr>`).join('');
    const promoRows = Object.entries(st.promo).map(([k, v]) => `<tr><td>${_xe(k)}</td><td class="n">${m(v)}</td></tr>`).join('');
    printA4(org, 'تقرير مبيعات نقاط البيع اليومي', (bid === 'all' ? 'كل الفروع' : bOf(bid).name) + ' — ' + d,
      `<div class="box">الفواتير: <b>${_xe(st.n)}</b> · المبيعات: <b>${m(st.total)}</b> · منها ضريبة: <b>${m(st.vat)}</b> · قبل الخصومات: <b>${m(st.gross)}</b></div>
      <table><tr><th>الفرع</th><th>الفواتير</th><th>المبيعات</th><th>نقدي</th><th>شبكة</th><th>تطبيقات/تحويل</th><th>الخصومات</th><th>ملغاة</th><th>الورديات (مغلقة/الكل)</th><th>فروقات الدرج</th></tr>${tr}
      <tr class="tot"><td>الإجمالي</td><td class="n">${_xe(st.n)}</td><td class="n">${m(st.total)}</td><td class="n">${m(st.cash)}</td><td class="n">${m(st.card)}</td><td class="n">${m(Object.values(st.apps).reduce((a, x) => a + x.amount, 0) + st.transfer)}</td><td class="n">${m(st.ldisc + st.odisc + st.mdisc + st.loyAmt)}</td><td class="n">${_xe(st.voidN)}</td><td></td><td class="n">${m(rowsB.reduce((a, x) => a + x.diff, 0))}</td></tr></table>
      ${promoRows || st.mdisc || st.loyAmt ? `<h3 style="font-size:13px">الخصومات حسب العرض</h3><table><tr><th>العرض</th><th>الخصم الممنوح</th></tr>${promoRows}${st.mdisc ? `<tr><td>خصم يدوي</td><td class="n">${m(st.mdisc)}</td></tr>` : ''}${st.loyAmt ? `<tr><td>استبدال نقاط ولاء (${_xe(st.loyPts)} نقطة)</td><td class="n">${m(st.loyAmt)}</td></tr>` : ''}</table>` : ''}
      ${(() => { const gd = gaps.filter(g => g.date === d); return gd.length ? `<div class="box">تنبيه: ${gd.length} خلل في سلسلة فواتير نقطة البيع لهذا اليوم — ${gd.slice(0, 10).map(g => _xe(bOf(g.branchId).name + ' · ' + g.dev + ' · ' + KIND[g.kind] + ': ' + g.prevNo + ' ← ' + g.no)).join('، ')}</div>` : ''; })()}
      <div class="sign"><div>أمين الصندوق</div><div>مدير الفرع</div><div>المحاسب</div></div>`);   // v56.56: خلل السلسلة في تقرير اليوم (تنبيه)
  };
  // v56.53 (المراجعة الأمنية): فحص كاشف لفجوات سلسلة الفوترة لكل جهاز (icv متتالٍ وpih = بصمة السابقة) — تنبيه لا منع
  // v56.56 (قرار المالك): يعمل دائمًا لكل الفروع (لا مع العمل دون اتصال فقط) — ما زال تنبيهًا لا يمنع شيئًا
  const KIND = { gap: 'فجوة في الترقيم', dup: 'رقم تسلسل مكرر', pih: 'بصمة سابقة لا تطابق' };
  const gaps = posChainGaps(ops.posOrders, null).filter(g => ids.includes(g.branchId) && (bid === 'all' || g.branchId === bid));
  // v56.56 (قرار المالك): تعارضات الفواتير بعد عودة الاتصال (مع العمل دون اتصال) — يحسمها مدير الفرع قبل الإغلاق اليومي: «إبقاء» أو «إلغاء بمرتجع»
  // v56.56 (قرار المجلس E/F): الحسم في سجل محمي للإضافة فقط (pos_conflict_res) يُقرأ منه وحده؛ التعارض المسجّل دون اتصال يبقى ظاهرًا ولو أُطفئ المفتاح
  const [resList, setResList] = useState(null); const [resVer, setResVer] = useState(0);
  // m1: قائمة التعارضات من السجل المحمي pos_conflicts (مع تعارضات الحساب) — وما لم يُكتب بعد يُكتب هنا (مصالحة)؛ تعذّر القراءة ⇒ تنبيه
  const offOn = posOffOn(org); const [pcf, setPcf] = useState(undefined);   // undefined = لم يُحمَّل بعد، null = تعذّرت القراءة
  const anyConf = offOn || (ops.posTabs || []).some(t => (t.conflicts || []).length);   // v56.58: التحميل دائمًا (تعارض محمي يظهر ولو أُطفئ المفتاح وحُذفت tab.conflicts)؛ anyConf لتنبيه تعذّر القراءة فقط كما كان
  useEffect(() => { let on = true; const cen = brs.length > 1 && (me || {}).role === 'system_admin';
    pcrLoad(ids, cen).then(L => { if (on) setResList(L); });
    pcfLoad(ids, cen).then(async L => { if (!on) return; setPcf(L); if (L) { const miss = pcfMissing(ops, L, ids); if (miss.length) { for (const r of miss) await pcfWrite(r); const L2 = await pcfLoad(ids, cen); if (on && L2) setPcf(L2); } } }); return () => { on = false; }; }, [anyConf, resVer, ids.join(',')]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pcfErr = pcf === null || (anyConf && pcf === false);   // v56.58 (المجلس): تعذّر القراءة بهوية Firestore ينبَّه دائمًا؛ والمحلي كما كان
  const confl = posConflicts(ops, null, null, resList, pcf || []).filter(c => posConflictOn(org, c) && ids.includes(c.branchId) && (bid === 'all' || c.branchId === bid) && (!c.res || c.date === d));
  const canRes = POS_CONFLICT_ROLES.includes((me || {}).role);
  const resolve = async (c, act) => {
    const pre = posConflictResolve(ops, c.tabId, c.orderId, act, me, resList || []); if (pre.err) return say(pre.err, 'no');
    if (!window.confirm((act === 'keep' ? 'إبقاء الفاتورة ' + c.orderNo + ' صحيحة مع فاتورة الحساب الأخرى؟' : 'تسجيل حسم الفاتورة ' + c.orderNo + ' «إلغاء بمرتجع» (' + (pre.rec.doc || '') + ')؟') + '\nيُسجَّل بريدك والوقت في سجل محمي لا يُعدَّل.')) return;
    const W = await pcrWrite(pre.rec); if (W.err) return say(W.err, 'no');
    // مرآة للتقليم فقط + سطر في سجل التدقيق (الحسم نفسه في السجل المحمي)
    await commit(dd => ({ ...dd, posTabs: (dd.posTabs || []).map(t => t.id === c.tabId ? tabConflictMark(t, c.orderId) : t) }),
      { actionType: 'update', targetType: 'pos_tab', targetId: c.tabId, branchName: bOf(c.branchId).name, title: 'حسم تعارض فاتورة نقطة البيع ' + c.orderNo + ': ' + (act === 'keep' ? 'إبقاء' : 'إلغاء بمرتجع'), details: 'الطاولة ' + c.table + ' · ' + money(c.total) + (pre.rec.doc ? ' · ' + pre.rec.doc : '') });
    setResVer(v => v + 1); say('حُسم التعارض ✓'); };
  // v56.59 (قرار المالك: «حسم جماعي للمدير») — «إبقاء الكل»: حسم «إبقاء» مستقل لكل تعارض بالفحوص نفسها، وما لا يحق للمدير حسمه (كفاتورته) يُتخطّى ويُذكر
  const [bulkBusy, setBulkBusy] = useState(false);
  const keepAll = async () => {
    const P = posConflictBulkKeep(ops, confl.filter(c => !c.res), me, resList || []);
    const skipTxt = (L) => L.map(x => (x.c.orderNo || x.c.orderId) + ': ' + x.err).join('\n');
    if (!P.ok.length) return say('لا تعارض يمكنك حسمه جماعيًا' + (P.skipped.length ? ' — ' + skipTxt(P.skipped) : ''), 'no');
    if (!window.confirm('إبقاء ' + P.ok.length + ' فاتورة صحيحة مع فواتير حساباتها الأخرى؟' + (P.skipped.length ? '\n\nتُتخطّى ' + P.skipped.length + ' (لا يحق لك حسمها):\n' + skipTxt(P.skipped) : '') + '\n\nيُسجَّل لكل فاتورة حسم مستقل ببريدك والوقت في سجل محمي لا يُعدَّل.')) return;
    setBulkBusy(true); const done = [], failed = [...P.skipped];
    try {
      for (const x of P.ok) { const W = await pcrWrite(x.rec); if (W.err) failed.push({ c: x.c, err: W.err }); else done.push(x.c); }
      if (done.length) { const byTab = new Map(); done.forEach(c => byTab.set(c.tabId, [...(byTab.get(c.tabId) || []), c.orderId]));
        await commit(dd => ({ ...dd, posTabs: (dd.posTabs || []).map(t => byTab.has(t.id) ? byTab.get(t.id).reduce((tt, oid) => tabConflictMark(tt, oid), t) : t) }),
          { actionType: 'update', targetType: 'pos_tab', targetId: done[0].tabId, branchName: bOf(done[0].branchId).name, title: 'حسم جماعي لتعارضات نقطة البيع: إبقاء ' + done.length, details: done.map(c => c.orderNo + ' · ' + money(c.total)).join('، ').slice(0, 900) }); }
    } finally { setBulkBusy(false); setResVer(v => v + 1); }
    say('أُبقيت ' + done.length + (failed.length ? ' — لم تُحسم ' + failed.length + ': ' + skipTxt(failed) : ' ✓'), failed.length ? 'no' : undefined);
  };
  return (
    <div className="grid" style={{ gap: 12 }}>
      {gaps.length > 0 && <div className="note" role="alert" data-chaingaps style={{ borderColor: 'var(--rose)' }}><b>تنبيه: {gaps.length} خلل في سلسلة فواتير نقطة البيع</b> — قد يدل على فاتورة لم تصل أو مسح لبيانات جهاز. راجعه قبل اعتماد الإغلاق.
        {gaps.slice(0, 20).map((g, i) => <div key={i} style={{ fontSize: 12, marginTop: 4 }} data-chaingap={g.kind}>{bOf(g.branchId).name} · جهاز {g.dev} · {KIND[g.kind]}: <span className="num">{g.prevNo} (#{g.prevIcv}) ← {g.no} (#{g.icv})</span></div>)}</div>}
      {pcfErr && <div className="note" data-pcferr style={{ borderColor: 'var(--rose)' }}>تعذّر قراءة سجل تعارضات نقطة البيع المحمي — لا يُرحَّل الإغلاق اليومي حتى تُقرأ (تحقق من الاتصال ثم أعد المحاولة).</div>}
      {confl.length > 0 && <div className="note" data-conflictlist style={{ borderColor: 'var(--rose)' }}><b>تعارضات فواتير بعد عودة الاتصال — يحسمها مدير الفرع قبل الإغلاق اليومي</b>
        {canRes && confl.filter(c => !c.res).length > 1 && <div className="row" style={{ marginTop: 6 }}><button className="btn sm" data-conflictkeepall disabled={bulkBusy} onClick={keepAll}>إبقاء الكل ({confl.filter(c => !c.res).length})</button></div>}
        <div className="hint">فاتورة صدرت لحساب طاولة لم تُختم عليه (دُفع الحساب أو الجزء من جهاز آخر، أو أُعيد التقسيم). «إبقاء»: الفاتورتان صحيحتان. «إلغاء بمرتجع»: بعد إصدار مرتجع كامل للفاتورة (أو إلغائها بإشعار دائن) من «المبيعات» — لا تُحذف فاتورة. لا يحسمه من أصدر الفاتورة.</div>
        {confl.map(c => <div key={c.tabId + c.orderId} className="row" data-conflict={c.orderNo} style={{ gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5, marginTop: 6 }}>
          <span>{bOf(c.branchId).name} · الطاولة <b className="num">{c.table}</b> · <span className="num">{c.orderNo}</span> · {money(c.total)} · {c.why}{c.by ? ' · أصدرها ' + c.by : ''}</span>
          {c.res ? <span className="badge b-mint" data-conflictres={c.res.act}>{c.res.act === 'keep' ? 'أُبقيت' : 'أُلغيت بمرتجع' + (c.res.doc ? ' ' + c.res.doc : '')} — {c.res.byName || c.res.by} · <span className="num">{dtLocal(c.res.at)}</span></span>
            : canRes ? <><button className="btn sm" data-conflictkeep onClick={() => resolve(c, 'keep')}>إبقاء</button><button className="btn sm gh" data-conflictvoid onClick={() => resolve(c, 'void')}>إلغاء بمرتجع</button></> : <span className="badge b-amber">بانتظار مدير الفرع</span>}</div>)}</div>}
      <div className="card">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'end', marginBottom: 8 }}>
          <div className="card-t" style={{ marginInlineEnd: 'auto' }}><ClipboardCheck size={15} color="var(--brass)" />الورديات والتقارير</div>
          {brs.length > 1 && <Field label="الفرع" style={{ marginBottom: 0 }}><select className="sel" value={bid} onChange={e => setBid(e.target.value)}><option value="all">كل الفروع</option>{brs.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
          <Field label="يوم العمل" style={{ marginBottom: 0 }}><input type="date" className="inp" value={d} onChange={e => setD(e.target.value)} /></Field>
          <button className="btn pri" onClick={printDay}><Printer size={14} />تقرير اليوم المجمّع</button>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="badge b-brass">{st.n} فاتورة · {money(st.total)}</span><span className="badge b-dim">نقد {money(st.cash)}</span><span className="badge b-dim">شبكة {money(st.card)}</span>
          {st.ldisc + st.odisc + st.mdisc + st.loyAmt > 0 && <span className="badge b-amber">خصومات {money(st.ldisc + st.odisc + st.mdisc + st.loyAmt)}</span>}{st.voidN > 0 && <span className="badge b-rose">ملغاة {st.voidN}</span>}
          <span className="badge b-dim">ورديات مفتوحة {shifts.filter(x => x.status === 'open').length}</span></div>
      </div>
      <div className="card"><div className="tw"><table className="tb"><thead><tr><th>الفرع</th><th>الجهاز</th><th>فتحها</th><th>الحالة</th><th style={{ textAlign: 'end' }}>الفواتير</th><th style={{ textAlign: 'end' }}>المبيعات</th><th style={{ textAlign: 'end' }}>النقد المتوقع</th><th style={{ textAlign: 'end' }}>الفرق</th><th></th></tr></thead><tbody>
        {shifts.map(sh => { const os = ordersOf(sh); const s2 = posOrdersStats(os); const b = bOf(sh.branchId); return (
          <tr key={sh.id}><td style={{ fontSize: 12 }}>{b.name}</td><td style={{ fontSize: 12 }}>{sh.devName} <span className="num" style={{ color: 'var(--faint)' }}>({sh.dev})</span></td>
            <td style={{ fontSize: 11.5 }}>{sh.openedBy}<div className="num" style={{ color: 'var(--faint)' }}>{dtLocal(sh.openedAt)}</div></td>
            <td>{sh.status === 'open' ? <span className="badge b-mint">مفتوحة</span> : <span className="badge b-dim">مغلقة {String(sh.closedAt || '').slice(11, 16)}</span>}{sh.remote && <div><span className="badge b-amber" title={sh.closeNote}>إنهاء إداري</span></div>}</td>
            <td className="num" style={{ textAlign: 'end' }}>{s2.n}</td><td className="num" style={{ textAlign: 'end' }}>{money(s2.total)}</td>
            <td className="num" style={{ textAlign: 'end' }}>{money(sh.status === 'closed' ? sh.expected : expOf(sh))}</td>
            <td className="num" style={{ textAlign: 'end', color: (sh.diff || 0) < -0.004 ? 'var(--rose)' : undefined }}>{sh.status === 'closed' ? money(sh.diff) : '—'}</td>
            <td><div className="row" style={{ gap: 4 }}>{sh.status === 'open' ? <>
              <button className="btn sm gh" onClick={() => posDocView(posShiftHtml(org, sh, os, b, 'X'))}><Printer size={12} />X</button>
              <button className="btn sm" onClick={() => setRc({ sh, counted: '', note: '' })}><Lock size={12} />إنهاء</button></>
              : <button className="btn sm gh" onClick={() => posDocView(posZHtml(org, sh, os, b))}><Printer size={12} />Z</button>}</div></td></tr>); })}
        {!shifts.length && <tr><td colSpan={9}><div className="empty">لا ورديات في هذا اليوم.</div></td></tr>}
      </tbody></table></div>
        <InfoNote t="الورديات والتقارير" className="note" style={{ marginTop: 8 }}>«إنهاء» يغلق وردية جهاز آخر من هنا (نسي الكاشير الإغلاق أو تعطل الجهاز) بعد عدّ النقد، ويطبع تقرير Z. فواتير لم يرسلها ذلك الجهاز بعد تُضاف عند اتصاله وتظهر في تقرير اليوم.</InfoNote></div>
      {discCtlOn(org) && (() => { const DR = posDiscReport(dayOrders); const tb = (t, L) => <div style={{ flex: '1 1 220px', minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 12.5, margin: '4px 0' }}>{t}</div>
          <div className="tw"><table className="tb"><tbody>{L.map(x => <tr key={x.k}><td style={{ fontSize: 12 }}>{x.k}</td><td className="num" style={{ textAlign: 'end' }}>{x.n}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.amt)}</td></tr>)}{!L.length && <tr><td colSpan={3}><div className="empty">—</div></td></tr>}</tbody></table></div></div>;
        const xl = () => { const rows = dayOrders.filter(o => o.status !== 'void' && o.kind !== 'return' && Number(o.manualDisc) > 0).map(o => [o.no, bOf(o.branchId).name, o.by || '', Number(o.manualDisc) || 0, o.discReason || '', (o.dctl || {}).apprBy || '', (o.dctl || {}).pct != null ? o.dctl.pct : '', Number(o.total) || 0]);
          const blob = makeXlsx([{ name: 'الخصومات ' + d, rows: [['الفاتورة', 'الفرع', 'الكاشير', 'الخصم اليدوي', 'السبب', 'المعتمِد', 'الخصم الكلي %', 'الإجمالي'], ...rows] }]); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'الخصومات_' + d + '.xlsx'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 1000); };
        return <div className="card" data-discreport><div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 6 }}><div className="card-t" style={{ marginInlineEnd: 'auto' }}>الخصومات اليدوية — {d}</div>
          <span className="badge b-amber">{DR.n} فاتورة · {money(DR.amt)}</span><span className="badge b-dim">برمز الإدارة {DR.nAppr}</span>{DR.n > 0 && <button className="btn sm gh" onClick={xl}>Excel</button>}</div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'start' }}>{tb('حسب الكاشير', DR.byCashier)}{tb('حسب السبب', DR.byReason)}{tb('حسب المعتمِد', DR.byApprover)}</div></div>; })()}
      <BrArView org={org} me={me} brs={brs} />   {/* v56.65 قرار المالك: ذمم الكاشير لمدير الفرع (اطلاع فقط، مفتاح معطّل افتراضيًا) */}
      {rc && <Modal title={'إنهاء وردية — ' + bOf(rc.sh.branchId).name + ' · ' + (rc.sh.devName || '')} icon={Lock} onClose={() => setRc(null)} foot={<><button className="btn gh" onClick={() => setRc(null)}>إلغاء</button><button className="btn pri" onClick={remoteClose}><Lock size={14} />إنهاء وطباعة Z</button></>}>
        <div className="mono-b" style={{ marginBottom: 8 }}><span>النقد المتوقع في الدرج</span><span className="num">{money(expOf(rc.sh))}</span></div>
        <div className="grid g2"><Num label="النقد المعدود فعلًا" value={rc.counted} onChange={v => setRc(x => ({ ...x, counted: v }))} />
          <Field label="سبب الإنهاء من هنا"><input className="inp" value={rc.note} placeholder="نسي الكاشير الإغلاق / تعطل الجهاز…" onChange={e => setRc(x => ({ ...x, note: e.target.value }))} /></Field></div>
        {rc.counted !== '' && <div className="note">الفرق: <b className="num">{money(posR2(posR2(String(rc.counted).replace(/[^\d.]/g, '')) - expOf(rc.sh)))}</b></div>}
      </Modal>}
    </div>);
}
