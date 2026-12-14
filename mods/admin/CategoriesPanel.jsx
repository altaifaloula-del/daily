/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState, useMemo } from 'react';
import { Plus, Receipt, Check } from 'lucide-react';
import { EXP_CATS, Field, Modal, Num, money, sum, today, uid, buildAccounting, braHistCodes, flRecsMem, cogsUnconfirmed } from '../../App.jsx';   // v56.249 (AC-1)
import { catAccCode, catsFrozen, freezeCats, nextCatCode, catIsAdv } from '../../coa-core.js';   // v56.139 (COA-06)

export function CategoriesPanel({ org, ops, commitOrg, say }) {
  const [edit, setEdit] = useState(null);
  const month = today().slice(0, 7);
  const cats = org.expenseCats || EXP_CATS;

  const spent = useMemo(() => {
    const m = {};
    (ops.closings || []).filter(c => c.date.slice(0, 7) === month)
      .forEach(c => (c.expenses || []).forEach(e => { m[e.categoryId] = (m[e.categoryId] || 0) + e.amount; }));
    return m;
  }, [ops, month]);

  const own = (org.expenseCats || []).length > 0, frozen = catsFrozen(org.expenseCats);
  /* v56.249 (AC-1، قرار المجلس واعتماد المالك 2026-12-14): موضع البند في قائمة الدخل صريح لا بتخمين الاسم.
     الاقتراح من الاسم يبقى رقم العرض نفسه حتى يُعتمد — فلا يتغير أي رقم؛ والبند الجديد يلزمه الاختيار. */
  const CLS_AR = { pur: 'تكلفة مبيعات', exp: 'مصروف تشغيل' };
  const unconf = useMemo(() => cogsUnconfirmed(buildAccounting(org, {}), org), [org]);
  const unconfIx = useMemo(() => Object.fromEntries(unconf.map(u => [u.code, u])), [unconf]);
  const clsOf = (code) => ((org.accCls || {})[code] === 'pur' || (org.accCls || {})[code] === 'exp') ? (org.accCls || {})[code] : '';
  const setCls = async (rows, title) => {   // rows: [{ code, name, cls }]
    // الموضع مربوط برمز الحساب: تُثبَّت رموز البنود في الحفظ نفسه (التثبيت لا يغيّر أي رمز حالي) فلا ينتقل الموضع إلى بند آخر بإعادة الترتيب
    const ok = await commitOrg(d => ({ ...d, ...((d.expenseCats || []).length && !catsFrozen(d.expenseCats) ? { expenseCats: freezeCats(d.expenseCats) } : {}), accCls: { ...(d.accCls || {}), ...Object.fromEntries(rows.map(r => [r.code, r.cls])) } }), {
      actionType: 'update', targetType: 'account', targetId: 'accCls', need: 'edit', title,
      details: (rows.map(r => r.code + ' ' + r.name + ' ⇐ ' + CLS_AR[r.cls]).join('، ') + ' · وثُبّتت رموز البنود إن لم تكن مثبّتة').slice(0, 900) });
    if (ok !== false) say('اعتُمد موضع ' + rows.length + ' حساب في قائمة الدخل ✓');
    return ok;
  };
  const usedOf = (d) => [...buildAccounting(d, {}).accounts.map(a => a.code), ...(d.customAccounts || []).map(a => a.code), ...braHistCodes(d, ops, flRecsMem())];
  const freeze = async () => { const ok = await commitOrg(d => ({ ...d, expenseCats: freezeCats(d.expenseCats) }), { actionType: 'update', targetType: 'account', targetId: 'expenseCats', need: 'edit', title: 'ثبّت رموز حسابات بنود المصروفات', details: freezeCats(org.expenseCats).map(c => c.acc + ' ' + c.n).join('، ').slice(0, 900) });
    if (ok !== false) say('ثُبّتت رموز البنود ✓'); };

  const save = async (c) => {
    const isNew = !cats.some(x => x.id === c.id);
    const withAcc = (d) => isNew && catsFrozen(d.expenseCats) ? { ...c, acc: catIsAdv(c) ? '1401' : nextCatCode(d.expenseCats, usedOf(d)) } : c;
    if ((frozen && withAcc(org).acc === '') || (isNew && own && !frozen && c.cls && !catIsAdv(c) && nextCatCode(freezeCats(org.expenseCats), usedOf(org)) === '')) return say('لا رمز حر بين 5101 و5197', 'no');
    const needCls = !catIsAdv(c);   // v56.249 (AC-1): السلف 1401 ليست مصروفًا
    if (isNew && needCls && !c.cls) return say('اختر موضع البند في قائمة الدخل: تكلفة مبيعات أم مصروف تشغيل', 'no');
    const { cls, ...cc } = c; c = cc;
    const mut = (d) => {
      // v56.249: الموضع مربوط برمز الحساب ⇒ يُثبَّت الدليل مع الموضع (التثبيت لا يغيّر رمزًا حاليًا). القائمة الافتراضية تُثبَّت كما تُعرض
      //   (وإلا أخذ البند الجديد 5101 فأعاد تصنيف تاريخ «مشتريات مواد خام»)
      const own0 = (d.expenseCats || []).length > 0, cur0 = own0 ? d.expenseCats : (needCls && cls ? EXP_CATS.map(x => ({ ...x })) : []);
      const fz = needCls && cls && cur0.length && !catsFrozen(cur0);
      const base = fz ? freezeCats(cur0) : cur0;
      const nc = isNew ? (fz ? { ...c, acc: catIsAdv(c) ? '1401' : nextCatCode(base, usedOf(d)) } : withAcc(d)) : null;
      const list = isNew ? [...base, nc] : base.map(x => x.id === c.id ? (fz ? { ...c, acc: x.acc } : c) : x);
      const L2 = list.length ? list : EXP_CATS, i = L2.findIndex(x => x.id === c.id), code = i >= 0 ? catAccCode(L2[i], i) : '';
      return { ...d, expenseCats: list, ...(needCls && cls && /^51\d{2,3}$/.test(code) ? { accCls: { ...(d.accCls || {}), [code]: cls } } : {}) };
    };
    const ok = await commitOrg(mut, {
      actionType: isNew ? 'create' : 'update', targetType: 'system_settings', targetId: c.id,
      title: isNew ? 'أضاف بند مصروف' : 'عدّل بند مصروف وميزانيته',
      details: `${c.n} · حد شهري ${money(c.budgetLimitMonthly || 0)} ر.س` + (cls ? ' · ' + CLS_AR[cls] + ' (وثُبّتت رموز البنود إن لم تكن مثبّتة)' : '')
    });
    if (ok === false) return;   // رُفض الحفظ (شهر مقفل/صلاحية/تعذّر سحابي): رسالة الرفض ظاهرة والنافذة تبقى — لا رسالة نجاح
    say('تم حفظ البند'); setEdit(null);
  };

  const totalBudget = sum(cats, c => c.budgetLimitMonthly || 0);
  const totalSpent = sum(cats, c => spent[c.id] || 0);

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row">
          <span className="badge b-dim">شهر <span className="num">{month}</span></span>
          <span className="badge b-brass">المنصرف <span className="num">{money(totalSpent)}</span> من <span className="num">{money(totalBudget)}</span></span>
        </div>
        <button className="btn pri" onClick={() => setEdit({ id: uid('ec'), n: '', taxable: true, budgetLimitMonthly: 5000 })}>
          <Plus size={15} />بند جديد
        </button>
      </div>

      {own && !frozen && <div className="note" data-catfreeze>رمز حساب كل بند يتبع ترتيبه واسمه. تثبيته يمنع انتقال الرصيد إلى حساب آخر، ولا يغيّر أي رمز حالي. <button className="btn sm" onClick={freeze}>تثبيت الرموز</button></div>}
      {unconf.length > 0 && <div className="card" data-cogscls style={{ borderColor: 'rgba(224,164,88,.45)' }}>   {/* v56.249 (AC-1) */}
        <div className="card-t">مواضع البنود في قائمة الدخل — {unconf.length} حساب غير مؤكد</div>
        <div className="note" style={{ margin: '8px 0 10px' }}>موضع هذه الحسابات (تكلفة مبيعات أم مصروف تشغيل) مقترح اليوم من اسمها، وهو ما تعرضه القوائم الآن — يحدد مجمل الربح ونسبة تكلفة الطعام. اعتمد المقترح أو اختر غيره: الاعتماد لا يغيّر أي رقم، والاختيار المخالف لحساب له حركة في شهر مقفل يُرفض حتى يُفتح الشهر.</div>
        {unconf.map(u => <div key={u.code} className="row" data-cogscls-row={u.code} style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '6px 0', borderTop: '1px solid var(--line)' }}>
          <span><b className="num">{u.code}</b> {u.name} — المقترح: <b>{CLS_AR[u.sugg]}</b></span>
          <span className="row" style={{ gap: 6 }}>
            {['pur', 'exp'].map(k => <button key={k} className={'btn sm ' + (k === u.sugg ? 'pri' : 'gh')} onClick={() => setCls([{ ...u, cls: k }], k === u.sugg ? 'اعتمد موضع حساب في قائمة الدخل (المقترح)' : 'اختار موضع حساب في قائمة الدخل (خلاف المقترح)')}>{CLS_AR[k]}{k === u.sugg ? ' (المقترح)' : ''}</button>)}
          </span>
        </div>)}
        <div className="row" style={{ marginTop: 10 }}><button className="btn pri" data-cogscls-all onClick={() => setCls(unconf.map(u => ({ ...u, cls: u.sugg })), 'اعتمد المقترح لمواضع الحسابات في قائمة الدخل')}><Check size={14} />اعتماد كل المقترحات ({unconf.length})</button></div>
      </div>}
      <div className="grid g2">
        {cats.map((c, ci) => {
          const sp = spent[c.id] || 0, bd = c.budgetLimitMonthly || 0;
          const pct = bd ? Math.min(100, (sp / bd) * 100) : 0;
          const over = bd && sp > bd;
          return (
            <div key={c.id} className="card" style={{ borderColor: over ? 'rgba(217,84,77,.4)' : 'var(--line)' }}>
              <div className="card-h" style={{ marginBottom: 10 }}>
                <div className="card-t" style={{ fontSize: 13 }}>{c.n}{own && <span className="num" style={{ fontSize: 12, marginInlineStart: 8, color: 'var(--dim)' }}>{catAccCode(c, ci)}{c.acc ? ' ثابت' : ''}</span>}</div>
                <div className="row">
                  <span className={'badge ' + (c.taxable ? 'b-sky' : 'b-dim')}>{c.taxable ? 'خاضع لض.ق.م' : 'معفى'}</span>
                  {(() => { const code = catAccCode(c, ci), u = unconfIx[code], k = clsOf(code); if (catIsAdv(c)) return null;   /* v56.249 (AC-1) */
                    return u ? <span className="badge b-amber" data-catcls-sugg title="مقترح من اسم البند — اعتمده من «مواضع البنود في قائمة الدخل»">مقترح: {CLS_AR[u.sugg]}</span>
                      : k ? <span className="badge b-mint" data-catcls-ok>{CLS_AR[k]} ✓</span> : null; })()}
                  <button className="btn sm gh" onClick={() => setEdit({ ...c, cls: clsOf(catAccCode(c, ci)) })}>تعديل</button>
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ color: 'var(--dim)' }}>المنصرف هذا الشهر</span>
                <span className="num" style={{ color: over ? 'var(--rose)' : 'var(--txt)' }}>
                  {money(sp)} / {money(bd)}
                </span>
              </div>
              <div style={{ height: 7, background: 'var(--ink)', borderRadius: 7, overflow: 'hidden' }}>
                <div style={{ width: pct + '%', height: '100%', borderRadius: 7, transition: '.5s', background: over ? 'var(--rose)' : pct > 80 ? 'var(--amber)' : 'var(--mint)' }} />
              </div>
              <div style={{ fontSize: 10.5, color: over ? 'var(--rose)' : 'var(--faint)', marginTop: 6 }}>
                {over ? `تجاوز الميزانية بمقدار ${money(sp - bd)} ر.س` : `المتبقي ${money(Math.max(0, bd - sp))} ر.س`}
              </div>
            </div>
          );
        })}
      </div>

      {edit && (
        <Modal title={edit.n ? 'تعديل بند مصروف' : 'بند مصروف جديد'} icon={Receipt} onClose={() => setEdit(null)}
          foot={<><button className="btn pri" disabled={!edit.n} onClick={() => save(edit)}><Check size={14} />حفظ البند</button>
            <button className="btn gh" onClick={() => setEdit(null)}>إلغاء</button></>}>
          <Field label="اسم البند">
            <input className="inp" value={edit.n} onChange={e => setEdit({ ...edit, n: e.target.value })} placeholder="مثال: مصاريف تسويق" />
          </Field>
          {!catIsAdv(edit) && <Field label={'موضعه في قائمة الدخل' + (cats.some(x => x.id === edit.id) ? '' : ' (إلزامي)')}>
            <select className="inp" data-catcls value={edit.cls || ''} onChange={e => setEdit({ ...edit, cls: e.target.value })}>
              <option value="">— اختر —</option>
              <option value="pur">تكلفة مبيعات (يدخل مجمل الربح وتكلفة الطعام)</option>
              <option value="exp">مصروف تشغيل</option>
            </select>
          </Field>}
          <Num label="حد الميزانية الشهري" value={edit.budgetLimitMonthly || 0}
            onChange={v => setEdit({ ...edit, budgetLimitMonthly: v })} hint="ينبّه النظام عند تجاوزه" />
          <label className="row" style={{ fontSize: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={!!edit.taxable} onChange={e => setEdit({ ...edit, taxable: e.target.checked })} />
            خاضع لضريبة القيمة المضافة 15%
          </label>
        </Modal>
      )}
    </div>
  );
}
