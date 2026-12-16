/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useEffect } from 'react';
import { Plus, Search, X, Eye, Trash2, Download, Printer, BarChart3 } from 'lucide-react';
import { Badge, ClosingForm, ClosingView, Field, LOCK_MSG, ROLES, arDate, businessDay, money, periodLocked, today } from '../../App.jsx';
import { posConflictLate, pcrLoad, pcfLoad } from '../../App.jsx';
import { trDeleteBlock } from '../../App.jsx';
import { makeXlsx, rptXlsxRows, rptDownload, printA4 } from '../../App.jsx';
import { CLS_ST_AR, CLS_PERIOD_AR, CLS_SIGBAD_NOTE, CLS_PENDING_HINT, clsPeriodRange, clsPeriodLabel, clsFilter, clsStats, clsDetailSpec, clsStatsSpec, clsPdfBody, clsFileName } from '../../closing-report-core.js';   // v56.277 الفترة والإحصائية والتصدير (قراءة فقط)   // v56.78 (إصلاح — قرار المالك): لا حذف لإغلاق استُلم توريده   // v56.56 (F) تعارض وصل بعد ترحيل الإغلاق

export function Closing({ org, ops, me, myBranches, scoped, commit, commitOrg, say }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const canEdit = !!ROLES[me.role]?.create;
  const [q, setQ] = useState('');
  const [st, setSt] = useState('all');
  const [bid, setBid] = useState('all');
  const [fromD, setFromD] = useState('');
  const [toD, setToD] = useState('');
  // v56.277 (طلب المالك): الفترة = كل الفترات | يوم محدد | شهر | سنة | من-إلى — الافتراضي «كل الفترات» كما كانت الشاشة
  const [pm, setPm] = useState('all');
  const [pDay, setPDay] = useState(today());
  const [pMonth, setPMonth] = useState(today().slice(0, 7));
  const [pYear, setPYear] = useState(today().slice(0, 4));
  const [showBr, setShowBr] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(15);
  // v56.56 (قرار المجلس F): تعارض فواتير وصل بعد ترحيل إغلاق يومه يوسم ذلك الإغلاق للمدقق (الحسم من السجل المحمي)
  const [pcr, setPcr] = useState(null); const [pcf, setPcf] = useState(null); const hasConf = !!((org.posCfg || {}).offline) || (ops.posTabs || []).some(t => (t.conflicts || []).length);
  useEffect(() => { let on = true; const ids = (myBranches || []).map(b => b.id), cen = ids.length > 1 && !!ROLES[me.role]?.admin;
    pcrLoad(ids, cen).then(L => { if (on) setPcr(L); }); pcfLoad(ids, cen).then(L => { if (on) setPcf(L); }); return () => { on = false; }; }, [hasConf]);   // eslint-disable-line react-hooks/exhaustive-deps
  const late = posConflictLate(org, ops, pcr, pcf || []);   // v56.58: السجل المحمي يُحمَّل دائمًا (لا يتوقف على المفتاح أو tab.conflicts)

  const period = { mode: pm, day: pDay, month: pMonth, year: pYear, from: fromD, to: toD };
  const range = clsPeriodRange(period);
  const filtered = clsFilter(scoped.closings, { ...range, st, bid, q,
    // v15.26/v15.27: قيْد «اليوم فقط» (الكاشير) لا يحجب ما ينتظر عمله — المسودات غير المكتملة
    // والمرفوضات المعادة للتصحيح تظهر دائماً مهما كان تاريخها، بينما السجل المرحّل/المعتمد
    // يبقى لليوم الحالي فقط (منع تصفّح تاريخ المبيعات).
    keep: c => !ROLES[me.role]?.todayOnly || c.date === today() || c.date === businessDay() || c.status === 'draft' || c.status === 'rejected' });
  const list = filtered.slice(0, limit);
  // v56.277: إحصائية المعتمد وغير المعتمد للقائمة المصفّاة نفسها (لا للصفحة المعروضة فقط) — قراءة فقط
  const stats = clsStats(filtered);
  const years = [...new Set([today().slice(0, 4), ...(scoped.closings || []).map(c => String(c.date || '').slice(0, 4)).filter(y => /^\d{4}$/.test(y))])].sort().reverse();
  const xctx = { period, st, bid, q, branchName: (myBranches.find(b => b.id === bid) || {}).name || '', user: me.name || '', dateFmt: arDate };
  const periodOn = !!(range.from || range.to) || st !== 'all' || bid !== 'all';
  const exportXlsx = () => { try {
    const D = rptXlsxRows(org, clsDetailSpec(filtered, xctx)), S = rptXlsxRows(org, clsStatsSpec(stats, xctx));
    rptDownload(makeXlsx([{ name: 'الإحصائية', ...S }, { name: 'الإغلاقات', ...D }]), clsFileName(xctx, 'xlsx')); say('نُزّل تقرير الإغلاقات (Excel) ✓');
  } catch (e) { say('تعذّر توليد Excel', 'no'); } };
  const exportPdf = () => { const ok = printA4(org, 'تقرير الإغلاقات اليومية', clsPeriodLabel(period), clsPdfBody(filtered, stats, xctx), { orientation: 'landscape' });
    if (ok === false) say('تعذّر فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة ثم اختر «حفظ كـ PDF»', 'no'); };
  const clearAll = () => { setQ(''); setSt('all'); setBid('all'); setFromD(''); setToD(''); setPm('all'); };

  const remove = (c) => {
    if (periodLocked(org, c.date)) return say(LOCK_MSG(c.date), 'no');
    const blk = trDeleteBlock(ops.transfers, c.id); if (blk) return say(blk, 'no');   // v56.78: للجميع، مطفأً ومفعّلًا
    return commit(
    d => trDeleteBlock(d.transfers, c.id) ? d : ({ ...d, closings: d.closings.filter(x => x.id !== c.id), transfers: d.transfers.filter(t => t.closingId !== c.id) }),
    { actionType: 'delete', targetType: 'daily_closing', targetId: c.id, branchName: c.branchName, title: 'حذف إغلاق يومي', details: `${c.branchName} — ${arDate(c.date)}` }
  ).then(() => say('تم حذف الإغلاق'));
  };

  // v15.17 — حذف نهائي لإغلاق مُرحّل/معتمد (للإدارة فقط): تصفير إدخال تجريبي بعينه.
  // القيود المحاسبية مشتقّة حسابيًا من الإغلاقات نفسها (لا نسخة مخزّنة) — فحذف الإغلاق
  // يُصفّر أثره من كل الحسابات والتقارير فورًا وبأثر رجعي، دون أي مساس بغيره من البيانات.
  const removeFinal = (c) => {
    if (periodLocked(org, c.date)) return say(LOCK_MSG(c.date), 'no');
    const blk = trDeleteBlock(ops.transfers, c.id); if (blk) return say(blk, 'no');   // v56.78: ولو للإدارة
    if (!window.confirm('حذف نهائي لإغلاق «' + c.branchName + ' — ' + arDate(c.date) + '» (إيراد ' + money(c.totalRevenue) + ' ر.س)؟\n\nسيختفي من كل السجلات والتقارير والحسابات فورًا وبأثر رجعي، وتُحذف تحويلاته المرتبطة بالخزينة، ولا يمكن التراجع.\nبقية الإغلاقات وكل البيانات الأخرى لا تتأثر إطلاقًا، ويصبح هذا اليوم قابلًا لإغلاق جديد.')) return;
    return commit(
      d => trDeleteBlock(d.transfers, c.id) ? d : ({ ...d, closings: d.closings.filter(x => x.id !== c.id), transfers: (d.transfers || []).filter(t => t.closingId !== c.id) }),
      { actionType: 'delete', targetType: 'daily_closing', targetId: c.id, branchName: c.branchName, need: 'edit', title: 'حذف نهائي لإغلاق مُرحّل (تصفير)', details: `${c.branchName} — ${arDate(c.date)} · إيراد ${money(c.totalRevenue)} · كان بحالة ${c.status}` }
    ).then(ok => { if (ok) say('حُذف الإغلاق نهائيًا — وأثره أُزيل من كل الحسابات والتقارير ✓'); });
  };
  const isAdminMe = !!ROLES[me.role]?.admin;

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="pagehead">
        <div>
          <h2 className="pagehead-t">الإغلاق اليومي</h2>
          <div className="pagehead-s">مطابقة النقدية وترحيلها للخزينة الرئيسية</div>
        </div>
        {canEdit && (
          <button className="btn pri newclosing-btn" onClick={() => { setEdit(null); setOpen(true); }}>
            <Plus size={16} />إغلاق وردية جديد
          </button>
        )}
      </div>

      {/* زر عائم دائم الظهور على الجوال — لا يختفي بالتمرير */}
      {canEdit && (
        <button className="btn pri fab-new" onClick={() => { setEdit(null); setOpen(true); }} aria-label="فتح نموذج إغلاق وردية جديد">
          <Plus size={20} /><span className="fab-lbl">إغلاق وردية</span>
        </button>
      )}

      <div className="card">
        <div style={{ marginBottom: 14 }}>
          <div className="row" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 7, flex: 1, minWidth: 0 }}>
              <Search size={14} color="var(--faint)" style={{ flexShrink: 0 }} />
              <input className="inp" style={{ flex: 1, minWidth: 0 }} placeholder="بحث سريع..."
                value={q} onChange={e => setQ(e.target.value)} />
            </div>
            <button className={'btn sm' + (showFilters || periodOn ? ' pri' : ' gh')}
              onClick={() => setShowFilters(v => !v)} style={{ flexShrink: 0 }}>
              <Search size={13} />فلترة
              {periodOn && <span className="num" style={{ marginInlineStart: 3 }}>•</span>}
            </button>
            <span className="badge b-dim" style={{ flexShrink: 0 }}><span className="num">{filtered.length}</span></span>
          </div>
          {showFilters && (
            <div className="card" style={{ padding: 12, marginTop: 10, background: 'var(--ink)' }}>
              <div className="grid g2" style={{ gap: 10 }}>
                <Field label="الحالة">
                  <select className="sel" value={st} onChange={e => setSt(e.target.value)}>
                    <option value="all">كل الحالات</option>
                    <option value="draft">مسودة</option>
                    <option value="submitted">مرحّل للمراجعة</option>
                    <option value="approved">مدقّق ومعتمد</option>
                    <option value="rejected">مرفوض</option>
                  </select>
                </Field>
                {myBranches.length > 1 && (
                  <Field label="الفرع">
                    <select className="sel" value={bid} onChange={e => setBid(e.target.value)}>
                      <option value="all">كل الفروع</option>
                      {myBranches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </Field>
                )}
                <Field label="الفترة">
                  <select className="sel" value={pm} onChange={e => setPm(e.target.value)} data-cls-period>
                    <option value="all">{CLS_PERIOD_AR.all}</option>
                    <option value="day">{CLS_PERIOD_AR.day}</option>
                    <option value="month">{CLS_PERIOD_AR.month}</option>
                    <option value="year">{CLS_PERIOD_AR.year}</option>
                    <option value="range">{CLS_PERIOD_AR.range}</option>
                  </select>
                </Field>
                {pm === 'day' && <Field label="اليوم"><input type="date" className="inp" value={pDay} onChange={e => setPDay(e.target.value)} /></Field>}
                {pm === 'month' && <Field label="الشهر"><input type="month" className="inp" value={pMonth} onChange={e => setPMonth(e.target.value)} /></Field>}
                {pm === 'year' && <Field label="السنة"><select className="sel" value={pYear} onChange={e => setPYear(e.target.value)}>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></Field>}
                {pm === 'range' && <>
                  <Field label="من تاريخ">
                    <input type="date" className="inp" value={fromD} onChange={e => setFromD(e.target.value)} />
                  </Field>
                  <Field label="إلى تاريخ">
                    <input type="date" className="inp" value={toD} onChange={e => setToD(e.target.value)} />
                  </Field>
                </>}
              </div>
              {(q || periodOn) && (
                <button className="btn sm gh" style={{ marginTop: 10 }} onClick={clearAll}>
                  <X size={13} />مسح كل الفلاتر
                </button>
              )}
            </div>
          )}
        </div>
        {/* v56.277 — إحصائية المعتمد وغير المعتمد للفترة والفلاتر الحالية (قراءة فقط) */}
        <div data-cls-stats style={{ marginBottom: 14 }}>
          <div className="row" style={{ gap: 6, marginBottom: 8, fontSize: 12, color: 'var(--faint)', flexWrap: 'wrap' }}>
            <BarChart3 size={14} /><span>الإحصائية</span><span>·</span><span>{clsPeriodLabel(period)}</span>
            <span style={{ flex: 1 }} />
            <button className="btn sm gh" onClick={exportXlsx} data-cls-xlsx title="تصدير الإغلاقات المصفّاة والإحصائية إلى Excel" aria-label="تصدير الإغلاقات المصفّاة والإحصائية إلى Excel"><Download size={13} />Excel</button>
            <button className="btn sm gh" onClick={exportPdf} data-cls-pdf title="طباعة أو حفظ كـ PDF للإغلاقات المصفّاة والإحصائية" aria-label="طباعة أو حفظ كـ PDF للإغلاقات المصفّاة والإحصائية"><Printer size={13} />PDF</button>
          </div>
          <div className="grid g2" style={{ gap: 10 }}>
            {[['approved', 'معتمد', stats.approved, 'var(--mint)'], ['pending', 'غير معتمد', stats.pending, 'var(--brass)']].map(([k, t, b, col]) => (
              <div key={k} className="card" data-cls-box={k} style={{ padding: 12, borderInlineStart: '3px solid ' + col }}>
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <b style={{ fontSize: 13 }}>{t}</b><span className="badge b-dim" title="عدد الإغلاقات" data-cls-n><span className="num">{b.n}</span></span>
                </div>
                {k === 'pending' && <div style={{ fontSize: 11, color: 'var(--faint)', marginTop: -2, marginBottom: 6 }}>{CLS_PENDING_HINT}</div>}
                <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, fontSize: 12 }}>
                  <div><div style={{ color: 'var(--faint)' }}>الإيراد</div><div className="num" style={{ color: 'var(--brass)', fontWeight: 700 }}>{money(b.rev)}</div></div>
                  <div><div style={{ color: 'var(--faint)' }}>المصروف</div><div className="num" style={{ color: 'var(--rose)', fontWeight: 700 }}>{money(b.exp)}</div></div>
                  <div><div style={{ color: 'var(--faint)' }}>الفرق</div><div className="num" style={{ fontWeight: 700, color: b.var < 0 ? 'var(--rose)' : b.var > 0 ? 'var(--mint)' : 'var(--faint)' }}>{b.var > 0 ? '+' : ''}{money(b.var)}</div></div>
                </div>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap', fontSize: 12 }}>
            {Object.entries(stats.byStatus).map(([s, b]) => <span key={s} className="badge b-dim" data-cls-st={s}>{CLS_ST_AR[s] || 'أخرى'}: <span className="num">{b.n}</span></span>)}
            {stats.byBranch.length > 1 && <button className="btn sm gh" onClick={() => setShowBr(v => !v)} aria-expanded={showBr} data-cls-brtoggle>{showBr ? 'إخفاء التوزيع حسب الفرع' : 'عرض التوزيع حسب الفرع'}</button>}
          </div>
          {stats.sigBad > 0 && <div className="badge b-rose" data-cls-sigbad style={{ marginTop: 8, whiteSpace: 'normal' }}>{CLS_SIGBAD_NOTE(stats.sigBad)}</div>}
          {showBr && stats.byBranch.length > 1 && (
            <div className="tw" style={{ marginTop: 8 }}>
              <table className="tb" data-cls-branches>
                <thead><tr><th>الفرع</th><th>معتمد</th><th>إيراد المعتمد</th><th>فرق المعتمد</th><th>غير معتمد</th><th>إيراد غير المعتمد</th><th>فرق غير المعتمد</th></tr></thead>
                <tbody>{stats.byBranch.map(b => (
                  <tr key={b.id}><td style={{ fontSize: 12 }}>{b.name}</td><td className="num">{b.approved.n}</td><td className="num">{money(b.approved.rev)}</td><td className="num">{money(b.approved.var)}</td>
                    <td className="num">{b.pending.n}</td><td className="num">{money(b.pending.rev)}</td><td className="num">{money(b.pending.var)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="tw">
          <table className="tb cards">
            <thead><tr>
              <th>التاريخ</th><th>الفرع</th><th>الإيراد</th><th>المصروف</th>
              <th>المتوقع بالصندوق</th><th>الفعلي</th><th>الفرق</th><th>الحالة</th><th></th>
            </tr></thead>
            <tbody>
              {list.map(c => (
                <tr key={c.id}>
                  <td data-label="التاريخ" style={{ whiteSpace: 'nowrap', fontSize: 12, fontWeight: 600 }}>{arDate(c.date)}</td>
                  <td data-label="الفرع" style={{ fontSize: 12 }}>{c.branchName}</td>
                  <td className="num" data-label="الإيراد" style={{ color: 'var(--brass)' }}>{money(c.totalRevenue)}</td>
                  <td className="num" data-label="المصروف" style={{ color: 'var(--rose)' }}>{money(c.totalExpenses)}</td>
                  <td className="num" data-label="المتوقع بالصندوق">{money(c.expectedCashInSafe)}</td>
                  <td className="num" data-label="الفعلي">{money(c.actualCashCount)}</td>
                  <td className="num" data-label="الفرق" style={{ color: c.variance < 0 ? 'var(--rose)' : c.variance > 0 ? 'var(--mint)' : 'var(--faint)' }}>
                    {c.variance > 0 ? '+' : ''}{money(c.variance)}
                  </td>
                  <td data-label="الحالة"><Badge s={c.status} />
                    {/* v42.2: علامات القراءة من السجلات المحمية */}
                    {c._clrDemoted ? <span className="badge b-rose" style={{ marginInlineStart: 4 }} title="«معتمد» في مستند الفرع بلا سجل محمي — يُعرض مرحّلًا حتى يُعتمد بتوقيع">اعتماد غير محمي</span>
                      : c._clrUnrec ? <span className="badge b-amber" style={{ marginInlineStart: 4 }} title="لا سجل محمي لهذا الإغلاق بعد — شغّل «ترحيل الإغلاقات الحالية» من صيانة النظام">بلا سجل محمي</span> : null}
                    {c._clrDigestBad && <span className="badge b-rose" style={{ marginInlineStart: 4 }} title="أرقام السجل لا تطابق بصمة توقيع اعتماده">لا يطابق التوقيع</span>}
                    {(() => { const L = late.find(x => x.closingId === c.id); return L ? <span className="badge b-rose" data-lateconf style={{ marginInlineStart: 4 }} title="تعارض فواتير نقطة البيع وصل بعد ترحيل هذا الإغلاق ولم يحسمه مدير الفرع — نقطة البيع ← الورديات والتقارير">تعارض نقطة بيع بعد الترحيل ({L.n})</span> : null; })()}</td>
                  <td className="acts">
                    <div className="row" style={{ gap: 5, flexWrap: 'nowrap' }}>
                      <button className="btn sm gh" onClick={() => setView(c)}><Eye size={13} /></button>
                      {canEdit && (c.status === 'draft' || c.status === 'rejected') && (
                        <>
                          <button className="btn sm gh" onClick={() => { setEdit(c); setOpen(true); }}>{c.status === 'rejected' ? 'تصحيح' : 'تعديل'}</button>
                          {c.status === 'draft' && <button className="btn sm gh" onClick={() => remove(c)}><Trash2 size={13} color="#D9544D" /></button>}
                        </>
                      )}
                      {/* v16.9 — بطلب المالك: الإدارة تعدّل الإغلاق المرحّل/المعتمد وتعيده مسودة ليراجعها الكاشير */}
                      {isAdminMe && (c.status === 'submitted' || c.status === 'approved') && (
                        <button className="btn sm gh" title="تعديل الإغلاق وإعادته مسودة ليراجعها الكاشير ويرحّله من جديد (للإدارة)"
                          onClick={() => {
                            if (periodLocked(org, c.date)) return say(LOCK_MSG(c.date), 'no');
                            setEdit(c); setOpen(true);
                          }}>تعديل كمسودة</button>
                      )}
                      {isAdminMe && c.status !== 'draft' && (
                        <button className="btn sm gh" title="حذف نهائي — تصفير هذا الإغلاق من كل السجلات والحسابات (للإدارة)"
                          onClick={() => removeFinal(c)}><Trash2 size={13} color="#D9544D" /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={9}><div className="empty">
                {scoped.closings.length ? 'لا نتائج مطابقة لبحثك.' : 'لا توجد إغلاقات ضمن نطاقك بعد.'}
              </div></td></tr>}
            </tbody>
          </table>
        </div>
        {filtered.length > limit && (
          <button className="btn" style={{ marginTop: 12 }} onClick={() => setLimit(l => l + 15)}>
            عرض 15 إغلاقاً إضافياً ({filtered.length - limit} متبقٍ)
          </button>
        )}
      </div>

      {open && (
        <ClosingForm key={formKey} org={org} me={me} branches={myBranches} initial={edit} commit={commit} commitOrg={commitOrg} say={say}
          existing={ops.closings || []} invoices={ops.invoices || []} invPays={ops.closingInvPays || []} branchPartners={ops.branchPartners || []} posOrders={ops.posOrders || []} posImports={ops.posImports || []} posTabs={ops.posTabs || []} transfers={ops.transfers || []}
          onStartNew={() => { setEdit(null); setFormKey(k => k + 1); }}
          onClose={() => { setOpen(false); setEdit(null); }} />
      )}
      {view && <ClosingView c={view} org={org} onClose={() => setView(null)} />}
    </div>
  );
}
