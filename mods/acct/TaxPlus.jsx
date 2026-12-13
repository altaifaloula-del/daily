/* v56.152 — أدوات ضريبية جاهزة عند الحاجة (org.taxPlus.on، معطّل افتراضيًا): تصنيف ما بلا ضريبة (TX-04)، والاستيراد عبر الجمارك (TX-05)،
   ومطابقة الإقرار مع ملف «فاتورة» (TX-06)، وفحص سجل الاستقطاع (TX-07). المنطق في tax-plus.js (نقي ومختبَر). */
import React, { useMemo, useState } from 'react';
import { Download, Upload, ShieldCheck } from 'lucide-react';
import { money, makeXlsx, nowISO, uid, today, jeAutoSt, parseXlsxGrid, parseCsvGrid, whtRows, whtTypes, WHT_ACC, periodLocked, LOCK_MSG } from '../../App.jsx';
import { VAT_CATS, vatCatBoxes, vatImportErr, vatImportRec, vatImpBox, fatooraMap, fatooraRows, fatooraRecon, whtCheck } from '../../tax-plus.js';
import { AcctPick } from '../ui/AcctPick.jsx';   // v56.223 البحث برقم الحساب أو اسمه (org.uiCfg.acctPick، مطفأ افتراضيًا)

const dl = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); };
export function TaxPlus({ org, ops, A, me, commit, say, canPost, R, from, to, cashAccts }) {
  const [tab, setTab] = useState('cat');
  const C = useMemo(() => vatCatBoxes([...(R ? R.sales : []), ...(R ? R.purch : [])], ops.vatTags), [R, ops.vatTags]);
  const imp = useMemo(() => vatImpBox(R ? R.purch : []), [R]);
  const tagOf = (id) => ((ops.vatTags || []).find(t => t.id === id) || {}).cat || '';
  const setTag = async (r, cat) => { if (!canPost) return say('التصنيف للمحاسب أو الإدارة المالية', 'no'); if (periodLocked(org, r.date)) return say(LOCK_MSG(r.date), 'no');
    const ok = await commit(d => ({ ...d, vatTags: [...(d.vatTags || []).filter(t => t.id !== r.id), ...(cat ? [{ id: r.id, cat, by: me?.name || '', at: nowISO() }] : [])] }), { actionType: 'update', targetType: 'vat_tag', targetId: r.id, need: 'post', title: 'صنّف بندًا بلا ضريبة', details: (r.doc || '') + ' ' + (r.no || '') + ' · ' + r.date + ' · ' + money(r.net) + ' ← ' + (cat ? VAT_CATS[cat].ar : 'بلا تصنيف') });
    if (ok) say('صُنّف ✓'); };
  const [imF, setImF] = useState({ date: today(), decl: '', base: '', vat: '', acc: (cashAccts[0] || {}).code || '', party: '' });
  const saveImp = async () => { const er = vatImportErr({ ...imF, base: Number(imF.base), vat: Number(imF.vat) }); if (er) return say(er, 'no'); if (periodLocked(org, imF.date)) return say(LOCK_MSG(imF.date), 'no');
    const rec = { ...vatImportRec({ ...imF, base: Number(imF.base), vat: Number(imF.vat) }, me, uid('jm'), nowISO()), ...jeAutoSt(me) };
    const ok = await commit(d => ({ ...d, journalManual: [rec, ...(d.journalManual || [])] }), { actionType: 'create', targetType: 'journal_entry', targetId: rec.id, need: 'post', title: 'ضريبة استيراد مدفوعة في الجمارك', details: 'بيان ' + imF.decl + ' · وعاء ' + money(imF.base) + ' · ضريبة ' + money(imF.vat) });
    if (ok) { setImF(f => ({ ...f, decl: '', base: '', vat: '', party: '' })); say(rec.status === 'pending' ? 'أُرسل للاعتماد ✓' : 'سُجّل ✓ — يظهر في البند 8'); } };
  const [fz, setFz] = useState(null);
  const pickFz = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    try { const g = /\.xlsx$/i.test(f.name) ? await parseXlsxGrid(await f.arrayBuffer()) : parseCsvGrid(await f.text()); const m = fatooraMap(g); if (!m) return say('لم تُعرف أعمدة الملف — يلزم عمود تاريخ وعمود ضريبة وعمود رقم الفاتورة أو الإجمالي', 'no');
      setFz({ name: f.name, rows: fatooraRows(g, m) }); } catch { say('تعذّرت قراءة الملف — صدّره xlsx أو CSV', 'no'); } };
  const FR = useMemo(() => fz && R ? fatooraRecon(R.sales, fz.rows, from, to) : null, [fz, R, from, to]);
  const [ym, setYm] = useState(today().slice(0, 7));
  const W = useMemo(() => whtRows(org, ops, ym), [org, ops, ym]), WC = useMemo(() => whtCheck(W, A.entries, ym, WHT_ACC, whtTypes(org)), [W, A, ym, org]);
  const T = (k, ar) => <button key={k} className={'btn sm ' + (tab === k ? 'pri' : 'gh')} onClick={() => setTab(k)} data-tp-tab={k}>{ar}</button>;
  const per = from && to ? from + ' ← ' + to : 'حدّد فترة الإقرار';
  return (<div className="card" data-taxplus>
    <div className="card-h"><div className="card-t"><ShieldCheck size={15} color="var(--brass)" />أدوات ضريبية إضافية — {per}</div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{T('cat', 'الصفرية والمعفاة')}{T('imp', 'الاستيراد عبر الجمارك')}{T('fz', 'مطابقة «فاتورة»')}{T('wht', 'فحص الاستقطاع')}</div></div>
    {tab === 'cat' && (!R ? <div className="note">حدّد فترة الإقرار أولًا.</div> : <div data-tp-cat>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap', fontSize: 12.5 }}>{['3', '4', '5', '10', '11'].map(b => <span key={b}>البند {b}: <b className="num">{money(C.B[b])}</b></span>)}<span>خارج النطاق: <b className="num">{money(C.outS + C.outP)}</b></span></div>
      <div className="note" style={{ marginTop: 6 }}>بنود بلا ضريبة في الفترة. صنّف كل بند؛ غير المصنف يبقى في البند 1 أو 7 كما كان. «خارج النطاق» لا يدخل الإقرار. التصنيف يحتاج سندًا (فاتورة المورد أو مستند التصدير).</div>
      <div className="tw"><table className="tb"><thead><tr><th>التاريخ</th><th>المستند</th><th>الطرف</th><th style={{ textAlign: 'end' }}>الصافي</th><th>النوع</th><th>التصنيف</th></tr></thead><tbody>
        {[...C.un, ...[...(R.sales || []), ...(R.purch || [])].filter(r => !(Math.abs(r.vat) > 0.004) && !r.rc && tagOf(r.id))].slice(0, 200).map(r => <tr key={r.id}><td className="num">{r.date}</td><td>{r.doc} {r.no || ''}</td><td>{r.party}</td><td className="num" style={{ textAlign: 'end' }}>{money(r.net)}</td><td>{r.k === 's' ? 'مبيعات' : 'مشتريات'}{r.why ? <span className="badge b-amber" style={{ marginInlineStart: 6 }}>{r.why}</span> : null}</td>
          <td><select className="sel" aria-label={'تصنيف ' + r.id} value={tagOf(r.id)} onChange={e => setTag(r, e.target.value)}><option value="">— بلا تصنيف —</option>{Object.entries(VAT_CATS).filter(([k]) => r.k === 's' || k !== 'X').map(([k, v]) => <option key={k} value={k}>{v.ar}</option>)}</select></td></tr>)}
      </tbody></table></div></div>)}
    {tab === 'imp' && <div data-tp-imp>
      <div className="note">ضريبة القيمة المضافة المدفوعة للجمارك على الاستيراد (البند 8). قيمة البضاعة نفسها تُقيَّد بفاتورة المورد. القيد: مدين 1501 / دائن حساب السداد.</div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label>تاريخ البيان<input className="inp" type="date" value={imF.date} onChange={e => setImF(f => ({ ...f, date: e.target.value }))} /></label>
        <label>رقم البيان الجمركي<input className="inp" aria-label="رقم البيان الجمركي" value={imF.decl} onChange={e => setImF(f => ({ ...f, decl: e.target.value }))} /></label>
        <label>القيمة الخاضعة<input className="inp n" inputMode="decimal" aria-label="القيمة الخاضعة" value={imF.base} onChange={e => setImF(f => ({ ...f, base: e.target.value }))} /></label>
        <label>الضريبة المدفوعة<input className="inp n" inputMode="decimal" aria-label="الضريبة المدفوعة" value={imF.vat} onChange={e => setImF(f => ({ ...f, vat: e.target.value }))} /></label>
        <label>من حساب<AcctPick org={org} accounts={cashAccts} value={imF.acc} onChange={_acc => setImF(f => ({ ...f, acc: _acc }))}><select className="sel" value={imF.acc} onChange={e => setImF(f => ({ ...f, acc: e.target.value }))}>{cashAccts.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick></label>
        <label>المورد<input className="inp" value={imF.party} onChange={e => setImF(f => ({ ...f, party: e.target.value }))} /></label>
        {canPost && <button className="btn pri" style={{ minHeight: 44 }} onClick={saveImp} data-tp-impsave>تسجيل</button>}</div>
      {R && <div style={{ marginTop: 8 }}>البند 8 للفترة: <b className="num" data-tp-box8>{money(imp.net)}</b> · ضريبته <b className="num">{money(imp.vat)}</b> ({imp.n})</div>}</div>}
    {tab === 'fz' && <div data-tp-fz>
      <div className="note">ارفع تقرير الفواتير المُصدَّر من بوابة «فاتورة» (xlsx أو CSV) للفترة نفسها. يُطابق بالرقم حيث يوجد، وما بلا رقم (مبيعات الورديات) بمجموع اليوم.</div>
      <label className="btn sm" style={{ minHeight: 44 }}><Upload size={13} />رفع ملف «فاتورة»<input type="file" accept=".xlsx,.csv,.txt" hidden data-tp-fzfile onChange={pickFz} /></label>
      {FR && <div data-tp-fzres style={{ marginTop: 8 }}>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}><span>ضريبة الدفاتر: <b className="num">{money(FR.books)}</b> ({FR.nBooks})</span><span>ضريبة الملف: <b className="num">{money(FR.file)}</b> ({FR.nFile})</span>
          <span className={'badge ' + (FR.ok ? 'b-mint' : 'b-amber')}>{FR.ok ? 'متطابقان ✓' : 'الفرق ' + money(FR.diff)}</span>
          <button className="btn sm" onClick={() => dl(makeXlsx([{ name: 'فروق الرقم', rows: [['الرقم', 'التاريخ', 'الدفاتر', 'الملف', 'الفرق'], ...FR.noDiff.map(x => [x.no, x.date, x.books, x.file, x.diff])] }, { name: 'في الدفاتر فقط', rows: [['الرقم', 'التاريخ', 'الضريبة'], ...FR.onlyBooks.map(x => [x.no, x.date, x.vat])] }, { name: 'في الملف فقط', rows: [['الرقم', 'التاريخ', 'الضريبة'], ...FR.onlyFile.map(x => [x.no, x.date, x.vat])] }, { name: 'فروق الأيام', rows: [['اليوم', 'الدفاتر', 'الملف', 'الفرق'], ...FR.days.map(x => [x.date, x.books, x.file, x.diff])] }]), 'مطابقة_فاتورة_' + (to || '') + '.xlsx')}><Download size={13} />Excel</button></div>
        {[['فروق بالرقم', FR.noDiff.map(x => x.no + ' (' + x.date + '): ' + money(x.diff))], ['في الدفاتر وليست في الملف', FR.onlyBooks.map(x => x.no + ' ' + money(x.vat))], ['في الملف وليست في الدفاتر', FR.onlyFile.map(x => x.no + ' ' + money(x.vat))], ['فروق يومية', FR.days.map(x => x.date + ': ' + money(x.diff))]].filter(([, l]) => l.length).map(([h, l]) => <div key={h} className="note" style={{ marginTop: 6 }}><b>{h} ({l.length}):</b> {l.slice(0, 30).join('، ')}{l.length > 30 ? '…' : ''}</div>)}
      </div>}</div>}
    {tab === 'wht' && <div data-tp-wht>
      <label>الشهر<input className="inp" type="month" value={ym} onChange={e => setYm(e.target.value)} aria-label="شهر الاستقطاع" /></label>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginTop: 6 }}><span>السجل: <b className="num">{money(W.tot.wht)}</b> ({W.rows.length} سند)</span><span>المقيد في {WHT_ACC}: <b className="num">{money(WC.led)}</b></span>
        <span className={'badge ' + (WC.ok ? 'b-mint' : 'b-rose')} data-tp-whtok>{WC.ok ? (WC.issues.length ? 'سليم مع ملاحظات' : 'سليم ✓') : 'فيه أخطاء'}</span></div>
      {WC.issues.map((i, k) => <div key={k} className="note" style={{ color: i.sev === 'bad' ? 'var(--rose)' : 'var(--amber)' }}>{i.t}</div>)}
      <div className="note">يفحص الأرقام فقط. نسب الأنواع ومواعيد السداد يؤكدها المختص من تعليمات الهيئة.</div></div>}
  </div>);
}
