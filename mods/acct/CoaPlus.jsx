/* v56.136 — «الدليل المتقدم» (org.coaV2.on، معطّل افتراضيًا): شجرة الحسابات بالنوع الفرعي، والإيقاف، ومراجعة التبويب بمعاينة أثره قبل الحفظ.
   لا يُكتب org.coaV2 إلا بحفظ صريح من مسؤول النظام. المحرك في App.jsx (coaV2On، COA_SUBS، coaApply). */
import React, { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { ROLES, buildAccounting, money, coaV2On, COA_SUBS, coaDefSub, coaSubsOf, isLayout, bsLayout, acctRefs, ACC_KIND } from '../../App.jsx';

const KINDS = ['asset', 'liab', 'equity', 'rev', 'exp'];
const fmt = (n) => n < 0 ? '(' + money(-n) + ')' : money(n);
const moved = (a) => (a.debit || 0) !== 0 || (a.credit || 0) !== 0;
const HINT = [[/قرض|قروض|تمويل بنكي/, 'liab', 'loanL'], [/فوائد|تكلفة تمويل|تكاليف تمويل|مرابحة/, 'exp', 'fin'], [/زكاة|ضريبة دخل/, 'exp', 'zakat'], [/معدات|أجهزة|أثاث|سيارات|مباني/, 'asset', 'fa']];
const hintOf = (a) => { const h = HINT.find(([rx, k]) => a.kind === k && rx.test(a.name || '')); return h ? h[2] : ''; };

/** أرقام القوائم التي يغيّرها التبويب */
function figures(org, ops) {
  const A = buildAccounting(org, ops), bal = (a) => a.balance;
  const I = isLayout(A.accounts, bal), B = bsLayout(A.accounts, bal, 0);
  return [['مجمل الربح', I.gross], ['الربح التشغيلي', I.oper], ['صافي الربح', I.net], ['الأصول المتداولة', B.caT], ['الأصول غير المتداولة', B.ncaT], ['الخصوم المتداولة', B.clT], ['الخصوم غير المتداولة', B.nclT]];
}

export function CoaReview({ org, ops, A, me, commitOrg, say }) {
  const on = coaV2On(org), meta0 = (org.coaV2 || {}).meta || {};
  const [open, setOpen] = useState(false), [draft, setDraft] = useState({}), [busy, setBusy] = useState(false);
  const rows = A.accounts.filter(a => a.custom);
  const meta = useMemo(() => { const m = { ...meta0 }; Object.entries(draft).forEach(([c, sub]) => { m[c] = { ...(m[c] || {}), sub }; if (!sub) delete m[c].sub; }); return m; }, [org.coaV2, draft]);
  const prev = useMemo(() => { if (!open) return null; const a = figures(org, ops), b = figures({ ...org, coaV2: { on: true, meta } }, ops); return a.map(([k, v], i) => [k, v, b[i][1]]); }, [open, org, ops, meta]);
  if (!(ROLES[me?.role] || {}).admin) return null;
  const save = async (nextOn) => {
    if (busy) return; setBusy(true);
    try {
      const ch = Object.entries(draft).map(([c, s]) => c + ': ' + ((COA_SUBS[(meta0[c] || {}).sub] || {}).ar || 'تلقائي') + ' ← ' + ((COA_SUBS[s] || {}).ar || 'تلقائي'));
      const ok = await commitOrg(d => { const m = { ...((d.coaV2 || {}).meta || {}) }; Object.entries(draft).forEach(([c, s]) => { m[c] = { ...(m[c] || {}), sub: s }; if (!s) delete m[c].sub; }); return { ...d, coaV2: { ...(d.coaV2 || {}), on: nextOn, meta: m } }; },
        { actionType: 'update', targetType: 'account', targetId: 'coaV2', need: 'edit', title: nextOn !== on ? (nextOn ? 'فعّل الدليل المتقدم' : 'أوقف الدليل المتقدم') : 'حفظ تبويب الحسابات', details: ch.join('، ').slice(0, 400) });
      if (ok === false) return;
      setDraft({}); say(nextOn !== on ? (nextOn ? 'فُعّل الدليل المتقدم ✓' : 'أُوقف الدليل المتقدم ✓') : 'حُفظ التبويب ✓');
    } finally { setBusy(false); }
  };
  return (
    <div className="card" data-coareview style={{ marginBottom: 10 }}>
      <div className="card-h"><div className="card-t">الدليل المتقدم — {on ? 'مفعّل' : 'متوقف'}</div>
        <button className="btn sm" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'إخفاء المراجعة' : 'مراجعة التبويب'}</button></div>
      {open && <>
        <p style={{ fontSize: 13, margin: '0 0 10px' }}>حدّد موضع كل حساب مخصّص في القوائم، وراجع الأثر في الجدول الثاني، ثم فعّل. الحسابات النظامية مبوّبة تلقائيًا.</p>
        {!rows.length && <p style={{ fontSize: 13 }}>لا حسابات مخصّصة تحتاج تبويبًا.</p>}
        {rows.length > 0 && <div className="tw"><table className="tb"><thead><tr><th>الرمز</th><th>الحساب</th><th>النوع</th><th>التبويب</th></tr></thead><tbody>
          {rows.map(a => { const cur = a.code in draft ? draft[a.code] : ((meta0[a.code] || {}).sub || ''), lock = on && !!(meta0[a.code] || {}).sub && moved(a), h = hintOf(a), d = coaDefSub(a);
            return <tr key={a.code}><td className="num">{a.code}</td><td>{a.name}{h && h !== (cur || d) && <div style={{ fontSize: 12, color: 'var(--amber)' }}>الاسم يوحي بأنه: {COA_SUBS[h].ar}</div>}</td><td>{ACC_KIND[a.kind].ar}</td>
              <td><select className="inp sel" aria-label={'تبويب ' + a.code} disabled={lock} title={lock ? 'عليه حركة وتبويبه محفوظ — صحّحه بحساب جديد وقيد نقل' : ''} value={cur} onChange={e => setDraft(x => ({ ...x, [a.code]: e.target.value }))}>
                <option value="">تلقائي ({COA_SUBS[d].ar})</option>{coaSubsOf(a.kind).map(s => <option key={s} value={s}>{COA_SUBS[s].ar}</option>)}</select></td></tr>; })}
        </tbody></table></div>}
        {prev && <div className="tw" style={{ marginTop: 12 }}><table className="tb" data-coaprev><thead><tr><th>الأثر على القوائم (كل الفترات)</th><th style={{ textAlign: 'end' }}>الآن</th><th style={{ textAlign: 'end' }}>بعد التفعيل</th></tr></thead><tbody>
          {prev.map(([k, x, y]) => <tr key={k} style={Math.abs(x - y) > 0.004 ? { fontWeight: 700 } : {}}><td>{k}</td><td className="num" style={{ textAlign: 'end' }}>{fmt(x)}</td><td className="num" style={{ textAlign: 'end' }}>{fmt(y)}</td></tr>)}</tbody></table></div>}
        <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          {on ? <><button className="btn pri" disabled={busy || !Object.keys(draft).length} onClick={() => save(true)}><Check size={14} />حفظ التبويب</button><button className="btn gh" disabled={busy} onClick={() => save(false)}>إيقاف الدليل المتقدم</button></>
            : <><button className="btn pri" disabled={busy} onClick={() => save(true)}><Check size={14} />حفظ وتفعيل</button><button className="btn" disabled={busy || !Object.keys(draft).length} onClick={() => save(false)}>حفظ التبويب فقط</button></>}
        </div></>}
    </div>);
}

export function CoaTree({ org, ops, A, canEdit, commitOrg, say, onEdit, onDelete }) {
  const [q, setQ] = useState(''), [shut, setShut] = useState({});
  const t = q.trim(), hit = (a) => !t || (a.code + ' ' + a.name).includes(t);
  const stop = async (a) => {
    if (!a.off) { const rf = acctRefs(org, ops, a.code); if (rf.length) return say('لا يوقف الحساب — مستعمل في: ' + rf.join('، ') + '. غيّر الربط أولًا', 'no'); }
    const ok = await commitOrg(d => { const m = { ...((d.coaV2 || {}).meta || {}) }; m[a.code] = { ...(m[a.code] || {}), off: !a.off }; if (a.off) delete m[a.code].off; return { ...d, coaV2: { ...(d.coaV2 || {}), meta: m } }; },
      { actionType: 'update', targetType: 'account', targetId: a.code, need: 'edit', title: a.off ? 'أعاد تنشيط حساب' : 'أوقف حسابًا', details: a.code + ' · ' + a.name });
    if (ok !== false) say(a.off ? 'نُشّط الحساب ✓' : 'أُوقف الحساب ✓ — يبقى تاريخه ولا يقبل قيودًا يدوية جديدة');
  };
  const shown = A.accounts.filter(hit);
  return (<div data-coatree>
    <label className="row" style={{ gap: 8, marginBottom: 10 }}><Search size={15} aria-hidden="true" /><input className="inp" aria-label="بحث في الحسابات" placeholder="بحث بالرمز أو الاسم" value={q} onChange={e => setQ(e.target.value)} /></label>
    {!shown.length && <p>لا حساب بهذا الرمز أو الاسم.</p>}
    {shown.length > 0 && <div className="tw"><table className="tb"><thead><tr><th>الرمز</th><th>الحساب</th><th style={{ textAlign: 'end' }}>الرصيد</th></tr></thead><tbody>
      {KINDS.map(k => { const L = shown.filter(a => a.kind === k); if (!L.length) return null;
        return <React.Fragment key={k}><tr><td colSpan={2} style={{ background: 'var(--acc-soft)', fontWeight: 800 }}>{ACC_KIND[k].ar}</td><td className="num" style={{ background: 'var(--acc-soft)', fontWeight: 800, textAlign: 'end' }}>{fmt(L.reduce((s, a) => s + a.balance, 0))}</td></tr>
          {coaSubsOf(k).map(s => { const G = L.filter(a => (a.sub || coaDefSub(a)) === s); if (!G.length) return null; const cl = !t && shut[s];
            return <React.Fragment key={s}><tr data-sub={s}><td colSpan={2}><button className="btn sm gh" style={{ minHeight: 44 }} aria-expanded={!cl} onClick={() => setShut(x => ({ ...x, [s]: !x[s] }))}>{cl ? '◂' : '▾'} {COA_SUBS[s].ar} ({G.length})</button></td><td className="num" style={{ textAlign: 'end', fontWeight: 700 }}>{fmt(G.reduce((x, a) => x + a.balance, 0))}</td></tr>
              {!cl && G.map(a => <tr key={a.code} data-acc={a.code} style={{ opacity: a.off ? .6 : 1 }}><td className="num" style={{ paddingInlineStart: 28 }}>{a.code}</td><td>{a.name}{a.off && <span className="badge b-dim" style={{ marginInlineStart: 6 }}>موقوف</span>}{a.custom && <span className="badge b-brass" style={{ marginInlineStart: 6 }}>مخصّص</span>}
                {a.custom && canEdit && <div className="row" style={{ gap: 6, marginTop: 4 }}><button className="btn sm" onClick={() => onEdit(a)}>تعديل</button><button className="btn sm gh" onClick={() => stop(a)}>{a.off ? 'تنشيط' : 'إيقاف'}</button>{!moved(a) && <button className="btn sm gh" style={{ color: 'var(--rose)' }} onClick={() => onDelete(a)}>حذف</button>}</div>}</td>
                <td className="num" style={{ textAlign: 'end' }}>{fmt(a.balance)}</td></tr>)}</React.Fragment>; })}</React.Fragment>; })}
    </tbody></table></div>}
  </div>);
}
