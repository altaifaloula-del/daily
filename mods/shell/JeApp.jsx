/* v56.92 «واجهة العمل v2» الدفعة 2 (spec §7): القيود اليدوية داخل «المحاسبة».
   عرض فقط فوق ops.journalManual القائمة — كل إجراء يفتح نافذة/مسار الشاشة القائمة نفسه في mods/acct/Accounting.jsx
   (acts(j) تُبنى هناك بشروط «القيود اليومية» ونافذة «قيود بانتظار الاعتماد» حرفيًا: decideJe/editJm/delPendJe/reverseJe/copyJm،
   و«جديد» = نافذة القيد اليدوي القائمة). لا كتابة ولا حقل ولا حالة جديدة. معطّل افتراضيًا (org.uiShell.v2). */
import React, { useMemo } from 'react';
import { RotateCcw, ClipboardCheck, Lock, Plus } from 'lucide-react';
import { money, today } from '../../App.jsx';
import { TX, isEn, trWord } from '../../i18n.js';
import { FIN_ST, FIN_ORDER, finState, jeStepsOf, JE_KIND, jeKind, jeTotals, jeReversalOf, withinDays, inMonth, applySearch, recChatter, finApprBy } from '../../ui-shell.js';
import { L, Ltr, ListWorkspace, RecordForm, RecPager, StatusBar, FieldGrid, Chatter, KpiStrip, InfoTip, StBadge, useShellWs, kpiFlt } from './ShellV2.jsx';

const ym = (d) => String(d || '').slice(0, 7);
/** رقم القيد في الواجهة الإنجليزية بقاعدة الترجمة القائمة (EN_RX: «ق-0019» ⇐ «JV-0019») */
const noL = (n) => (n && isEn() ? (trWord(String(n)) || n) : n);

/** list = ops.journalManual · noOf(j) رقم القيد في دفتر اليومية (المرحّل فقط) · accName(code) · brName(id) · locked(date) ⇒ فترة مقفلة
    wfOf(j) ⇒ wfState القائم أو null · acts(j) ⇒ [{ k, ar, en, pri, on }] · onNew: نافذة القيد القائمة · more: [{ ar, en, onClick }] (القيود الدورية والمعلّقة) */
/* v56.98 (§11.2): jm = jeMemoOf(org) — on: البحث يشمل بيانات السطور وعمود «البيان» في أطراف القيد؛ on أو lineCc: عمود «المركز» إن اختلف مركز سطر عن فرع القيد.
   بلا jm أو والمفتاح مطفأ: كما كان حرفيًا. التجميع بالفرع يبقى بفرع القيد. */
/* v56.99 (§11.2): eff(jid) ⇒ القيد الفعّال من المحرك (بعد تعديل البيان/المركز بعد الترحيل) — يُستعمل للقيد المعدَّل وحده (e.annot):
   «العنوان — البيان» والبيان والمركز لكل سطر وشارة «عُدّل بعد الترحيل ×n». jaPend: Set معرّفات القيود اليدوية التي عليها طلب مركز حي
   (مرشح «طلبات مراكز معلّقة» وشارتها). بلا eff/jaPend (المفتاح postEdit مطفأ): كما كان حرفيًا. */
export function JeApp({ me, pulse, list, noOf, accName, brName, locked, wfOf, acts, onNew, more, canAudit, jm, eff, jaPend }) {
  const jmOn = !!(jm && jm.on), jmCc = !!(jm && (jm.on || jm.lineCc));
  const lnBr = (r, l) => (l.branchId === 'central' ? '' : String(l.branchId || r.branchId || ''));   // = lnCc في المحرك
  const ccNm = (id) => (!id ? L('المركز الرئيسي', 'Head office') : <bdi>{brName(id) || L('فرع غير معرّف', 'Undefined branch')}</bdi>);
  const td = today();
  const efOf = (j) => { const f = eff ? eff(j.id) : null; return f && f.annot && (f.lines || []).length === (j.lines || []).length ? f : null; };
  const rows = useMemo(() => (list || []).map(j => ({ ...j, _st: finState(j), _k: jeKind(j), _t: jeTotals(j), _no: noL(noOf(j)) || '', _no0: noOf(j) || '', _rev: jeReversalOf(list, j), _ef: efOf(j) }))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))), [list, noOf, eff]);   // eslint-disable-line react-hooks/exhaustive-deps
  const linesOf = (r) => (r._ef ? r._ef.lines : (r.lines || []));   // السطور الفعّالة للقيد المعدَّل بعد الترحيل (المبالغ والرموز نفسها)
  const kL = (k) => L(JE_KIND[k].ar, JE_KIND[k].en);
  const titleOf = (r) => (r.title || (r.opening ? L('قيد افتتاحي', 'Opening entry') : L('قيد يدوي', 'Manual entry'))) + (jmOn && r._ef && r._ef.memo ? ' — ' + r._ef.memo : '');
  const defs = useMemo(() => ({
    fields: { title: r => [r.title, ...(jmOn ? [(r._ef && r._ef.memo) || '', ...linesOf(r).map(l => l.memo || '')] : [])].filter(Boolean).join(' '), no: r => [r._no, r._no0].join(' '), acc: r => (r.lines || []).map(l => l.code + ' ' + (accName(l.code) || '') + ' ' + TX(accName(l.code) || '')).join(' '), by: r => [r.by, r.approvedBy].filter(Boolean).join(' ') },
    fieldsMeta: { title: { ar: 'البيان', en: 'Description' }, no: { ar: 'رقم القيد', en: 'Entry no.' }, acc: { ar: 'الحساب', en: 'Account' }, by: { ar: 'المُدخل أو المعتمد', en: 'Entered or approved by' } },
    filters: [
      { id: 'recent', grp: 'dt', ar: 'آخر 30 يومًا', en: 'Last 30 days', test: r => withinDays(r.date, td, 30) },
      { id: 'thism', grp: 'dt', ar: 'هذا الشهر', en: 'This month', test: r => inMonth(r.date, td) },
      { id: 'pending', grp: 'st', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', test: r => r._st === 'pending' },
      { id: 'posted', grp: 'st', ar: 'مرحّلة', en: 'Posted', test: r => r._st === 'posted' },
      { id: 'rejected', grp: 'st', ar: 'مرفوضة', en: 'Rejected', test: r => r._st === 'rejected' },
      { id: 'postm', grp: 'km', ar: 'مرحّلة بتاريخ هذا الشهر', en: 'Posted, dated this month', test: r => r._st === 'posted' && inMonth(r.date, td) },
      ...Object.keys(JE_KIND).map(k => ({ id: 'k_' + k, grp: 'kd', ar: JE_KIND[k].ar, en: JE_KIND[k].en, test: r => r._k === k })),
      // قرار المالك 3: المؤشر والمرشح للقيود العكسية المرحّلة وحدها (المعلّق والمرفوض لم يصحّحا شيئًا في الدفاتر)
      { id: 'rev', grp: 'fl', ar: 'قيود عكسية مرحّلة', en: 'Posted reversing entries', test: r => r._st === 'posted' && !!r.reverses },
      { id: 'recur', grp: 'fl', ar: 'من قيد دوري', en: 'From a recurring entry', test: r => !!r.recurId },
      { id: 'unbal', grp: 'fl', ar: 'غير متوازنة', en: 'Unbalanced', test: r => !r._t.ok },
      ...(jaPend ? [{ id: 'japend', grp: 'fl', ar: 'طلبات مراكز معلّقة', en: 'Pending cost-center requests', test: r => jaPend.has(r.id) }] : []),
    ],
    groups: [{ id: 'kd', ar: 'النوع', en: 'Type' }, { id: 'st', ar: 'الحالة', en: 'Status' }, { id: 'br', ar: 'مركز التكلفة (الفرع)', en: 'Cost center (branch)' }, { id: 'mo', ar: 'الشهر', en: 'Month' }],
  }), [td, accName, jmOn, jaPend && [...jaPend].join(',')]);   // eslint-disable-line react-hooks/exhaustive-deps
  const groupBy = {
    kd: r => ({ k: r._k, ...JE_KIND[r._k] }),
    st: r => ({ k: r._st, ...FIN_ST[r._st] }),
    br: r => (r.branchId ? { k: r.branchId, ar: brName(r.branchId) || r.branchId, en: brName(r.branchId) || r.branchId } : { k: '_', ar: 'المركز الرئيسي', en: 'Head office' }),
    mo: r => ({ k: ym(r.date), ar: ym(r.date) || '—', en: ym(r.date) || '—' }),
  };
  // س4: الافتراضي «آخر 30 يومًا» (لا شاشة قائمة للقيود اليدوية وحدها؛ «القيود اليومية» تعرض كل القيود بكل الشهور) — والمفضلة الافتراضية تغلبه (س5)
  const ws = useShellWs({ uid: me && (me.id || me.email), app: 'je', defs, initSt: { facets: [], flt: ['recent'], gb: '' } });
  const { st, setSt, recId, setRecId, wsRef } = ws;
  const found = useMemo(() => applySearch(rows, st, defs), [rows, st, defs]);
  const rec = recId ? (rows.find(r => r.id === recId) || null) : null;
  const nameOf = (r) => L('قيد ', 'Entry ') + (r._no || '') + ' — ' + titleOf(r);
  const kB = (r) => <span className={'badge ' + JE_KIND[r._k].badge} data-shv-jekind={r._k}>{kL(r._k)}</span>;
  const stB = (r) => <StBadge m={FIN_ST} k={r._st} />;
  /** وسوم ظاهرة دائمًا (تمس القيد والدفاتر) */
  const flags = (r, full) => <>
    {!r._t.ok ? <span className="badge b-rose" data-shv-flag="unbal">{L('غير متوازن!', 'Unbalanced!')}{full ? <> · <Ltr>{money(Math.abs(r._t.d - r._t.c))}</Ltr></> : null}</span> : null}
    {r.reverses ? <span className="badge b-dim" data-shv-flag="reverses">{L('قيد عكسي', 'Reversing entry')}</span> : null}
    {r._rev ? <span className="badge b-dim" data-shv-flag="reversed">{r._rev.status === 'pending' ? L('عكسه بانتظار الاعتماد', 'Its reversal awaits approval') : L('معكوس', 'Reversed')}</span> : null}
    {r.replaces ? <span className="badge b-sky" data-shv-flag="replaces">{L('يحل محل قيد عُدّل', 'Replaces an edited entry')}</span> : null}
    {r.recurId ? <span className="badge b-sky" data-shv-flag="recur">{L('من قيد دوري', 'From a recurring entry')}</span> : null}
    {locked && locked(r.date) ? <span className="badge b-dim" data-shv-flag="locked"><Lock size={11} aria-hidden="true" /> {L('فترة مقفلة', 'Locked period')}</span> : null}
    {jmOn && r._ef && r._ef.annot.n ? <span className="badge b-brass" data-shv-flag="jaedit">{L('عُدّل بعد الترحيل ×', 'Edited after posting ×')}<Ltr>{r._ef.annot.n}</Ltr></span> : null}
    {jaPend && jaPend.has(r.id) ? <span className="badge b-amber" data-shv-flag="japend">{L('طلب مركز معلّق', 'Cost-center request pending')}</span> : null}
  </>;
  const hasFlags = (r) => !r._t.ok || r.reverses || r._rev || r.replaces || r.recurId || (locked && locked(r.date)) || (jmOn && r._ef && r._ef.annot.n) || (jaPend && jaPend.has(r.id));
  const cols = [
    { k: 'no', ar: 'رقم القيد', en: 'Entry no.', render: r => <span className="shv-no"><span className="shv-code"><Ltr>{r._no || '—'}</Ltr></span><small className="shv-code"><Ltr data-shv-date>{r.date || '—'}</Ltr></small></span> },
    { k: 'title', ar: 'البيان', en: 'Description', render: r => <span><bdi>{titleOf(r)}</bdi><small className="shv-dim shv-sub">{kL(r._k)}{!r._t.ok ? <> · <span className="shv-late">{L('غير متوازن!', 'Unbalanced!')}</span></> : null}</small></span> },
    { k: 'st', ar: 'الحالة', en: 'Status', render: r => <span className="shv-stc">{stB(r)}</span> },
    { k: 'by', ar: 'أدخله', en: 'Entered by', hideM: true, render: r => <span className="shv-dim"><bdi>{r.by || '—'}</bdi></span> },
    // لا مجموع للعمود: القائمة تخلط المعلّق والمرفوض بالمرحّل
    { k: 'amt', ar: 'مجموع المدين', en: 'Total debit', num: true, render: r => <span className="shv-strong">{money(r._t.d)}</span> },
  ];
  const card = (r) => (<>
    <span className="shv-cardh"><span className="num shv-strong"><Ltr>{r._no || r.date || '—'}</Ltr></span>{stB(r)}</span>
    <span className="shv-cards"><bdi>{titleOf(r)}</bdi></span>
    <span className="shv-cardm"><span className="num shv-strong"><Ltr>{money(r._t.d)}</Ltr></span>{kB(r)}</span>
    {hasFlags(r) ? <span className="shv-cardf">{flags(r, false)}</span> : null}
    <span className="shv-cardf"><span className="num shv-dim"><Ltr data-shv-due>{r.date || '—'}</Ltr></span><span className="shv-dim"><bdi>{r.by || ''}</bdi></span></span>
  </>);
  const title = L('القيود اليدوية', 'Manual entries');
  const info = <InfoTip title={title}><p>{L('القيود اليدوية والافتتاحية وقيود الضريبة والبنك المسجّلة من المحاسبة. قيد المالك يُرحَّل مباشرة، وقيد غيره ينتظر اعتماد المحاسب أو المالك، ولا يعتمد أحد قيدًا أدخله. المرحّل وحده يدخل الدفاتر، والتصحيح بقيد عكسي لا بالحذف.',
    'Manual, opening, VAT and bank entries recorded from Accounting. The owner’s entry is posted directly; anyone else’s waits for an accountant’s or the owner’s approval, and nobody approves an entry they entered. Only posted entries reach the books; corrections are made with a reversing entry, not by deleting.')}</p></InfoTip>;
  const moreIt = (more || []).filter(Boolean);
  const newEl = onNew ? <button type="button" className="btn pri shv-44" onClick={onNew} data-shv-new><Plus size={16} />{L('قيد يدوي / افتتاحي', 'Manual / opening entry')}</button> : null;

  /* ---------- النموذج ---------- */
  if (rec) {
    const S = jeStepsOf(rec, wfOf ? wfOf(rec) : null);
    const orig = (list || []).find(j => j.id === rec.id) || rec;   // الإجراءات على السجل الأصلي (بلا حقول العرض _*)
    const A = (acts(orig) || []).filter(Boolean);
    const log = recChatter('je', rec, canAudit ? ((pulse || {}).audit || []) : [], { ids: [rec.id] });
    const extra = <>
      {S.exc === 'rejected' && <span className="badge b-rose" data-shv-exc="rejected">{L('مرفوض', 'Rejected')}{rec.rejectReason ? <> — <bdi>{rec.rejectReason}</bdi></> : null}</span>}
      {S.exc === 'withdrawn' && <span className="badge b-dim" data-shv-exc="withdrawn">{L('مسحوب', 'Withdrawn')}</span>}
      {S.tier && <span className="badge b-amber" data-shv-tier>{L('المستوى ', 'Level ')}<Ltr>{S.tier.n + '/' + S.tier.of}</Ltr>{S.tier.label ? <>: <bdi>{S.tier.label}</bdi></> : null}</span>}
      {finApprBy(rec) ? <span className="shv-dim" data-shv-apprby>{L('اعتمده: ', 'Approved by: ')}<bdi>{finApprBy(rec)}</bdi></span> : null}
    </>;
    const status = S.steps ? <StatusBar steps={S.steps} extra={extra} /> : <span className="shv-sbw" data-shv-nostatus>{rec._st === 'other' ? <span className="badge b-dim" data-shv-st="other">{L('غير مرحّل', 'Not posted')} · <bdi>{String(rec.status)}</bdi></span> : <span className="badge b-mint" data-shv-st="posted">{L('مسجّل ومرحّل', 'Recorded & posted')}</span>}{extra}</span>;
    return (
      <RecordForm wsRef={wsRef} crumbs={[{ ar: 'القيود اليدوية', en: 'Manual entries', onClick: () => setRecId(null) }, { ar: rec._no || titleOf(rec), en: rec._no || titleOf(rec) }]}
        primary={newEl} pager={<RecPager found={found.length ? found : [rec]} rec={rec} setRecId={setRecId} />}
        acts={A} status={status} chatter={<Chatter entries={log} attachments={[]} canAudit={canAudit} />}>
        <div className="shv-sh">
          <div><div className="shv-kind">{kB(rec)}{rec._no ? <> · <span className="num"><Ltr>{rec._no}</Ltr></span></> : null}</div><h2 id="shv-rec-title" tabIndex={-1}><bdi>{titleOf(rec)}</bdi></h2>
            <div className="shv-sup num"><Ltr>{rec.date || ''}</Ltr></div></div>
          <div className="shv-big"><span>{L('مجموع المدين', 'Total debit')}</span><b className="num"><Ltr>{money(rec._t.d)}</Ltr></b></div>
        </div>
        {hasFlags(rec) ? <div className="shv-flags" data-shv-flags>{flags(rec, true)}</div> : null}
        <div className="shv-cols">
          <FieldGrid fields={[
            { ar: 'التاريخ', en: 'Date', v: <span className="num"><Ltr data-shv-date>{rec.date || '—'}</Ltr></span> },
            { ar: 'مركز التكلفة (الفرع)', en: 'Cost center (branch)', v: rec.branchId ? <bdi>{brName(rec.branchId) || rec.branchId}</bdi> : L('المركز الرئيسي', 'Head office') },
            { ar: 'النوع', en: 'Type', v: kB(rec) },
          ]} />
          <FieldGrid fields={[
            { ar: 'أدخله', en: 'Entered by', v: rec.by ? <bdi>{rec.by}</bdi> : null },
            { ar: 'الحالة', en: 'Status', v: stB(rec) },
          ]} />
        </div>
        {/* v56.98 (مراجعة التصميم): البيان والمركز تحت اسم الحساب (كما في الاستعراض) — لا أعمدة إضافية، فيبقى المدين والدائن كاملين على الجوال بلا تمرير ولا قص */}
        <div className="shv-lines"><h3>{L('أطراف القيد', 'Entry lines')}</h3><div className="tw"><table className="shv-tb sm">
          <thead><tr><th scope="col">{L('الحساب', 'Account')}</th><th scope="col" className="num">{L('مدين', 'Debit')}</th><th scope="col" className="num">{L('دائن', 'Credit')}</th></tr></thead>
          <tbody>{linesOf(rec).map((l, k) => { const cc = jmCc && lnBr(rec, l) !== String(rec.branchId || '');
            return <tr key={k} data-shv-line><td><span className="num"><Ltr>{l.code}</Ltr></span> <bdi>{TX(accName(l.code) || '')}</bdi>
              {jmOn && l.memo ? <small className="shv-dim shv-sub" data-shv-lmemo data-noi18n><bdi>{l.memo}</bdi></small> : null}
              {cc ? <small className="shv-dim shv-sub" data-shv-lcc>{L('المركز: ', 'Cost center: ')}{ccNm(lnBr(rec, l))}</small> : null}</td>
            <td className="num">{l.debit ? money(l.debit) : '—'}</td><td className="num">{l.credit ? money(l.credit) : '—'}</td></tr>; })}</tbody></table></div></div>
        <dl className="shv-tot">
          <div><dt>{L('مجموع المدين', 'Total debit')}</dt><dd className="num">{money(rec._t.d)}</dd></div>
          <div><dt>{L('مجموع الدائن', 'Total credit')}</dt><dd className="num">{money(rec._t.c)}</dd></div>
          <div className="r"><dt>{L('التوازن', 'Balance')}</dt><dd>{rec._t.ok ? <span className="badge b-mint" data-shv-bal="ok">{L('متوازن ✓', 'Balanced ✓')}</span> : <span className="badge b-rose" data-shv-bal="no">{L('فرق ', 'Difference ')}<Ltr>{money(Math.abs(rec._t.d - rec._t.c))}</Ltr></span>}</dd></div></dl>
      </RecordForm>);
  }

  /* ---------- المؤشرات (س2) ---------- */
  const P = rows.filter(r => r._st === 'pending'), M = rows.filter(r => r._st === 'posted' && inMonth(r.date, td)), R = rows.filter(r => r._st === 'rejected'), V = rows.filter(r => r._st === 'posted' && !!r.reverses);
  const tot = (A0) => money(A0.reduce((t, r) => t + r._t.d, 0));
  const kpis = <KpiStrip label={L('مؤشرات القيود اليدوية', 'Manual entry indicators')} items={[
    { id: 'pending', ar: 'بانتظار الاعتماد', en: 'Awaiting approval', value: String(P.length), tone: 'amber', sub: { n: tot(P), ar: 'ر.س · مجموع المدين، لا يدخل الدفاتر قبل الاعتماد', en: 'SAR · total debit, not in the books before approval' }, ...kpiFlt(st, setSt, 'pending') },
    { id: 'postm', ar: 'مرحّلة بتاريخ هذا الشهر', en: 'Posted, dated this month', value: String(M.length), tone: 'brass', sub: { n: tot(M), ar: 'ر.س · مجموع المدين', en: 'SAR · total debit' }, ...kpiFlt(st, setSt, 'postm') },
    { id: 'rejected', ar: 'مرفوضة', en: 'Rejected', value: String(R.length), tone: 'rose', sub: { ar: 'قيد لا يدخل الدفاتر', en: 'entries kept out of the books' }, ...kpiFlt(st, setSt, 'rejected') },
    { id: 'rev', ar: 'قيود عكسية', en: 'Reversing entries', value: String(V.length), tone: 'sky', sub: { ar: 'مرحّلة', en: 'posted' }, ...kpiFlt(st, setSt, 'rev') },
  ]} />;
  const emptyAll = <><b>{L('لا قيود يدوية بعد.', 'No manual entries yet.')}</b><p>{L('القيود تتولّد تلقائيًا من عملياتك؛ القيد اليدوي للتسويات والأرصدة الافتتاحية.', 'Entries are generated automatically from your operations; manual entries are for adjustments and opening balances.')}</p></>;
  return <ListWorkspace ws={ws} crumb={{ ar: 'القيود اليدوية', en: 'Manual entries' }} info={info} onNew={onNew} newLabel={L('قيد يدوي / افتتاحي', 'Manual / opening entry')} defs={defs} kpis={kpis}
    more={moreIt.map((x, i) => ({ ...x, icon: x.icon || (i ? ClipboardCheck : RotateCcw) }))}
    cols={cols} card={card} found={found} rowsN={rows.length} groupBy={groupBy} kbBy="st" stOrder={FIN_ORDER} stMeta={{ ...FIN_ST, withdrawn: { ...FIN_ST.withdrawn, opt: true }, rejected: { ...FIN_ST.rejected, opt: true }, other: { ...FIN_ST.other, opt: true } }}
    nameOf={nameOf} headSum={null} emptyAll={emptyAll} />;
}
