/* v56.138 — بطاقة سياسة الفوائد المدفوعة (org.cfPolicy، معطّلة افتراضيًا؛ تحتاج الدليل المتقدم). يحفظها مسؤول النظام، وكل تغيير في سجل التدقيق. */
import React, { useState } from 'react';
import { ROLES, Field, money, uid, nowISO, today, lockedThru, coaV2On, cfParts } from '../../App.jsx';
import { CF_FW, CF_ACT, CF_STD, CF_CLS, CF_DEF, IFRS18_FROM, cfPolicyOn, cfResolve, cfRule, cfPolicyErr, cfSummary, cfPrior, cfInterestRecon, fyStartOf } from '../../cf-policy.js';

const fmt = (n) => n < 0 ? '(' + money(-n) + ')' : money(n);
const Td = ({ n, b }) => <td className="num" style={{ textAlign: 'end', fontWeight: b ? 800 : 400 }}>{fmt(n)}</td>;

/** أرقام المقارنة: الحالية، والسابقة معاد عرضها بسياسة الحالية، والسابقة كما عُرضت */
export function cfCompare(org, A, byBranch, from, to) {
  if (!cfPolicyOn(org) || !from || !to) return null;
  const acc = {}; A.accounts.forEach(a => { acc[a.code] = a; }); const isCash = (c) => !!(acc[c] || {}).cash;
  const ents = (f, t) => A.entries.filter(e => (e.date || '') >= f && (e.date || '') <= t && byBranch(e));
  const pr = cfPrior(from, to), cur = cfResolve(org.cfPolicy, to), old = cfResolve(org.cfPolicy, pr.to);
  const S = (f, t, p) => cfSummary(ents(f, t), acc, isCash, cfParts, p);
  return { pr, cur, old, now: S(from, to, cur), rest: S(pr.from, pr.to, cur), was: S(pr.from, pr.to, old), changed: cur.cls !== old.cls || cur.cap !== old.cap };
}

export function CfPolicy({ org, A, me, commitOrg, say, byBranch, from, to }) {
  const P = org.cfPolicy || {}, on = cfPolicyOn(org), adm = (ROLES[me?.role] || {}).admin, end = to || today();
  const R = on ? cfResolve(P, end) : null, V = P.versions || [], last = V.length ? { ...CF_DEF, ...V[V.length - 1] } : { ...CF_DEF };
  const [f, setF] = useState(null), [busy, setBusy] = useState(false);
  if (!coaV2On(org)) return adm ? <div className="note" data-cfpolicy>تصنيف الفوائد المدفوعة يحتاج الدليل المتقدم: فعّله من الدفاتر ← دليل الحسابات ← مراجعة التبويب.</div> : null;
  const set = (k) => (e) => setF(s => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const open = () => setF({ ...last, id: undefined, by: undefined, at: undefined, reason: '', from: V.length ? (last.from < fyStartOf(today(), last.fy) ? fyStartOf(today(), last.fy) : last.from) : fyStartOf(end, last.fy) });
  const clean = (x) => ({ from: x.from, fw: x.fw, act: x.act, choice: x.choice, plCat: x.plCat, early: !!x.early && x.fw === 'full' && x.from < IFRS18_FROM, fy: x.fy, reason: String(x.reason || '').trim().slice(0, 300) });
  const put = async (mut, title, details) => { if (busy) return false; setBusy(true); try { return await commitOrg(mut, { actionType: 'update', targetType: 'accounting_policy', targetId: 'cfPolicy', need: 'edit', title, details }); } catch (e) { say((e && e.message) || 'تعذّر الحفظ', 'no'); return false; } finally { setBusy(false); } };
  const desc = (v) => v ? CF_FW[v.fw] + ' · ' + CF_ACT[v.act] + ' · ' + CF_CLS[cfRule(v, v.from).cls] + (v.early ? ' · تطبيق مبكر' : '') : 'بلا سياسة';
  const save = async () => {
    const n = clean(f), er = cfPolicyErr(P, n, lockedThru(org)); if (er) return say(er, 'no');
    const ok = await put(d => { const p = d.cfPolicy || {}, e2 = cfPolicyErr(p, n, lockedThru(d)); if (e2) throw new Error(e2); return { ...d, cfPolicy: { ...p, on: true, versions: [...(p.versions || []), { ...n, id: uid('cfp'), by: me.name, at: nowISO() }] } }; },
      V.length ? 'غيّر سياسة الفوائد المدفوعة' : 'اعتمد سياسة الفوائد المدفوعة', desc(V.length ? last : null) + ' ← ' + desc(n) + ' · من ' + n.from + ' · السبب: ' + n.reason);
    if (ok !== false) { setF(null); say('حُفظت السياسة ✓ وسُجّلت في سجل التدقيق'); }
  };
  const flip = async () => { if (await put(d => ({ ...d, cfPolicy: { ...(d.cfPolicy || {}), on: !on } }), on ? 'أوقف سياسة الفوائد المدفوعة' : 'أعاد تفعيل سياسة الفوائد المدفوعة', desc(last)) !== false) say(on ? 'أُوقفت السياسة' : 'فُعّلت السياسة ✓'); };
  const acc = {}; A.accounts.forEach(a => { acc[a.code] = a; }); const isCash = (c) => !!(acc[c] || {}).cash;
  const sus = on ? A.accounts.filter(a => a.kind === 'exp' && a.sub !== 'fin' && /فوائد|فائدة|مرابحة|تكلفة تمويل|تكاليف تمويل/.test(a.name || '')) : [];
  const C = cfCompare(org, A, byBranch, from, to), I = on ? cfInterestRecon(A.entries.filter(byBranch), acc, isCash, cfParts, from, end) : null;
  const span = on && from && fyStartOf(from, R.v.fy) !== fyStartOf(end, R.v.fy);
  const yrs = f ? [0, 1, 2].map(k => { const s = /^\d{4}/.test(f.from) ? (Number(f.from.slice(0, 4)) + k) + f.from.slice(4) : ''; return s && cfRule(clean(f), s); }).filter(Boolean) : [];
  const ch = f && cfRule(clean(f), f.from || '0000');
  return (<div className="card" data-cfpolicy>
    <div className="card-h"><div className="card-t">سياسة الفوائد المدفوعة — {on ? CF_CLS[R.cls] : 'متوقفة'}</div>
      {adm && !f && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}><button className="btn sm" onClick={open}>{V.length ? 'تغيير السياسة' : 'اعتماد سياسة'}</button>{V.length > 0 && <button className="btn sm gh" disabled={busy} onClick={flip}>{on ? 'إيقاف' : 'تفعيل'}</button>}</div>}</div>
    {!on && !f && <p style={{ fontSize: 13, margin: 0 }}>الفوائد المدفوعة تظهر ضمن الأنشطة التشغيلية دون بند مستقل.</p>}
    {on && <p style={{ fontSize: 13, margin: '0 0 8px' }}>{CF_STD[R.std]} · السنة المالية من {R.fyS} · {R.why}{R.forced ? '' : ' (قابلة للتغيير)'}{R.v.early && R.std === 'ifrs18' && R.fyS < IFRS18_FROM ? ' · تطبيق مبكر يلزم الإفصاح عنه' : ''}.</p>}
    {on && R.std === 'ias7' && R.v.act === 'financing' && R.cls === 'fin' && <div className="note warn">المعتاد للمنشأة المالية تصنيفها تشغيلية (IAS 7.33).</div>}
    {on && R.pre && <div className="note warn">الفترة أقدم من أول سياسة مسجلة، فعُرضت بها.</div>}
    {span && <div className="note warn">الفترة تمتد على أكثر من سنة مالية؛ طُبّقت سياسة سنة النهاية.</div>}
    {sus.length > 0 && <div className="note warn">حسابات اسمها يوحي بفائدة وليست مبوّبة «تكاليف التمويل»، فلا تدخل هنا: {sus.map(a => a.code + ' ' + a.name).join('، ')}</div>}
    {f && <div style={{ marginTop: 8 }}>
      <div className="grid g3" style={{ gap: 9 }}>
        <Field label="الإطار المحاسبي"><select className="inp sel" aria-label="الإطار المحاسبي" value={f.fw} onChange={set('fw')}>{Object.entries(CF_FW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="نشاط المنشأة الرئيس"><select className="inp sel" aria-label="نشاط المنشأة" value={f.act} onChange={set('act')}>{Object.entries(CF_ACT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="بداية السنة المالية (شهر-يوم)"><input className="inp n" aria-label="بداية السنة المالية" value={f.fy} onChange={set('fy')} /></Field>
        <Field label="تسري من (أول سنة مالية)"><input type="date" className="inp" aria-label="تسري من" value={f.from} onChange={set('from')} /></Field>
        {ch.std === 'ifrs18' && f.act === 'financing' && <Field label="مصروف الفائدة في قائمة الدخل"><select className="inp sel" aria-label="فئة مصروف الفائدة" value={f.plCat} onChange={set('plCat')}><option value="op">فئة التشغيل</option><option value="fin">فئة التمويل</option><option value="mixed">أكثر من فئة</option></select></Field>}
        <Field label={ch.forced ? 'التصنيف (يحدده المعيار)' : 'التصنيف'}><select className="inp sel" aria-label="التصنيف" disabled={ch.forced} value={ch.cls} onChange={set('choice')}><option value="op">تشغيلية</option><option value="fin">تمويلية</option></select></Field>
      </div>
      {f.fw === 'full' && f.from < IFRS18_FROM && <label className="row" style={{ gap: 8, minHeight: 44 }}><input type="checkbox" checked={!!f.early} onChange={set('early')} />تطبيق مبكر لـ IFRS 18</label>}
      <Field label="السبب"><input className="inp" aria-label="سبب السياسة" value={f.reason} onChange={set('reason')} /></Field>
      <div className="tw"><table className="tb" data-cfyears><thead><tr><th>سنة مالية تبدأ</th><th>المعيار</th><th>الفوائد المدفوعة</th></tr></thead><tbody>{yrs.map(y => <tr key={y.fyS}><td className="num">{y.fyS}</td><td>{CF_STD[y.std]}</td><td>{CF_CLS[y.cls]}</td></tr>)}</tbody></table></div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}><button className="btn pri" disabled={busy} onClick={save}>حفظ السياسة</button><button className="btn gh" onClick={() => setF(null)}>إلغاء</button></div></div>}
    {on && !f && !C && <p style={{ fontSize: 13 }}>حدّد بداية الفترة ونهايتها لعرض أرقام المقارنة.</p>}
    {C && <div className="tw" style={{ marginTop: 8 }}><table className="tb" data-cfcompare><thead><tr><th>أرقام المقارنة</th><th style={{ textAlign: 'end' }}>{from} — {to}</th><th style={{ textAlign: 'end' }}>{C.pr.from} — {C.pr.to}{C.changed ? ' (معاد عرضها)' : ''}</th>{C.changed && <><th style={{ textAlign: 'end' }}>كما عُرضت</th><th style={{ textAlign: 'end' }}>أثر إعادة العرض</th></>}</tr></thead><tbody>
      {[['فوائد مدفوعة (شاملة المرسملة)', 'paid'], ['صافي التشغيلية', 'op'], ['صافي الاستثمارية', 'inv'], ['صافي التمويلية', 'fin'], ['صافي التغير في النقد', 'net']].map(([l, k]) => <tr key={k}><td>{l}</td><Td n={C.now[k]} b={k === 'net'} /><Td n={C.rest[k]} b={k === 'net'} />{C.changed && <><Td n={C.was[k]} /><Td n={Math.round((C.rest[k] - C.was[k]) * 100) / 100} /></>}</tr>)}</tbody></table></div>}
    {I && (I.exp !== 0 || I.paid !== 0 || I.close !== 0) && <div className="tw" style={{ marginTop: 8 }}><table className="tb" data-cfint><thead><tr><th colSpan={2}>مطابقة الفوائد</th></tr></thead><tbody>{[['مستحق أول الفترة', I.open], ['مصروف ومرسمل خلال الفترة', I.exp], ['مدفوع نقدًا', I.paid], ['غير نقدي (كإضافته إلى أصل القرض)', I.other], ['مستحق آخر الفترة', I.close]].map(([l, n]) => <tr key={l}><td>{l}</td><Td n={n} /></tr>)}</tbody></table></div>}
    {V.length > 0 && <details style={{ marginTop: 8 }}><summary style={{ minHeight: 44 }}>سجل السياسات ({V.length})</summary><div className="tw"><table className="tb" data-cflog><thead><tr><th>تسري من</th><th>السياسة</th><th>السبب</th><th>بواسطة</th></tr></thead><tbody>{V.slice().reverse().map(v => <tr key={v.id}><td className="num">{v.from}</td><td>{desc({ ...CF_DEF, ...v })}</td><td>{v.reason}</td><td>{v.by} · {String(v.at || '').slice(0, 10)}</td></tr>)}</tbody></table></div></details>}
  </div>);
}
