/* v56.162 — الأصول الثابتة الدفعة أ (FA-01، قرار المالك 2026-12-10؛ IFRS for SMEs 10.16–10.17 و17.19–17.23):
   مراجعة تقدير العمر الإنتاجي أو القيمة المتبقية أو طريقة الإهلاك «بأثر لاحق»: الأشهر قبل شهر السريان لا تتغير،
   والقيمة الدفترية في السريان تُوزَّع على الأشهر المتبقية بالطريقة الجديدة. العمر المُدخل هو العمر الكلي من بداية الإهلاك. */
import React, { useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import { faRevCheck, faStateAt, assetDepPlan, periodLocked, DEP_METHODS, depMethod, Field, Modal, money, uid, nowISO, today } from '../../App.jsx';

export function FaRevModal({ org, ops, asset, me, commitOrg, say, onClose, canEdit }) {
  const nowYm = today().slice(0, 7);
  const [f, setF] = useState({ eff: nowYm, lifeYears: String(asset.lifeYears || ''), salvage: String(asset.salvage || ''), depMethod: depMethod(asset), reason: '' });
  const revs = asset.revs || [];
  const r = { eff: f.eff, lifeYears: Number(f.lifeYears) || 0, salvage: Math.round((Number(f.salvage) || 0) * 100) / 100, depMethod: f.depMethod, reason: f.reason };
  const S = /^\d{4}-\d\d$/.test(f.eff) ? faStateAt(asset, ops, f.eff) : null;
  const err = faRevCheck(org, ops, asset, r, nowYm);
  const P = !err && S ? assetDepPlan({ ...asset, revs: [...revs, r] }, []).filter(p => p.ym >= f.eff) : [];
  const save = async () => {
    const e = faRevCheck(org, ops, asset, { ...r, reason: r.reason.trim() }, nowYm); if (e) return say(e, 'no');
    const rec = { id: uid('rv'), eff: r.eff, lifeYears: r.lifeYears, ...(r.salvage > 0 ? { salvage: r.salvage } : {}), ...(r.depMethod !== 'sl' ? { depMethod: r.depMethod } : {}),
      reason: r.reason.trim(), prev: { lifeYears: Number(asset.lifeYears) || 0, salvage: Number(asset.salvage) || 0, depMethod: depMethod(asset) }, by: me.name, byId: me.id || '', at: nowISO() };
    const ok = await commitOrg(d => ({ ...d, assets: (d.assets || []).map(x => x.id === asset.id ? { ...x, revs: [...(x.revs || []), rec] } : x) }),
      { actionType: 'update', targetType: 'fixed_asset', targetId: asset.id, need: 'edit', title: 'مراجعة تقدير أصل ثابت بأثر لاحق — ' + asset.name, details: 'من ' + r.eff + ' · ' + r.lifeYears + ' سنة كليًا · ' + rec.reason });
    if (ok) { say('حُفظت المراجعة — الإهلاك يتغير من ' + r.eff + ' فقط ✓'); onClose(); } };
  const del = async (x) => {
    if (String(x.eff) < nowYm || periodLocked(org, x.eff + '-01')) return say('لا تُحذف مراجعة بدأ سريانها — أضف مراجعة جديدة', 'no');
    const ok = await commitOrg(d => ({ ...d, assets: (d.assets || []).map(a => a.id === asset.id ? { ...a, revs: (a.revs || []).filter(y => y.id !== x.id) } : a) }),
      { actionType: 'update', targetType: 'fixed_asset', targetId: asset.id, need: 'edit', title: 'حذف مراجعة تقدير لم يبدأ سريانها — ' + asset.name, details: x.eff });
    if (ok) say('حُذفت المراجعة ✓'); };
  return (<Modal title={'مراجعة التقدير — ' + asset.name} icon={History} onClose={onClose}
    foot={<><button className="btn gh" onClick={onClose}>إلغاء</button>{canEdit && <button className="btn pri" data-farev-save disabled={!!err} onClick={save}>حفظ المراجعة</button>}</>}>
    <div data-farev>
      <div className="note" style={{ marginBottom: 10 }}>تغيير العمر أو القيمة المتبقية أو الطريقة «تغيير في تقدير محاسبي» يُطبَّق بأثر لاحق (IFRS for SMEs 10.16): لا تتغير الأشهر الماضية، والقيمة الدفترية في شهر السريان تُوزَّع على الأشهر المتبقية. يُفصح عن طبيعة التغيير وأثره.</div>
      <div className="grid g2">
        <Field label="شهر السريان"><input type="month" className="inp" value={f.eff} min={nowYm} onChange={e => setF(v => ({ ...v, eff: e.target.value }))} /></Field>
        <Field label="العمر الإنتاجي الكلي من بداية الإهلاك (سنوات)"><input className="inp n" inputMode="decimal" value={f.lifeYears} onChange={e => setF(v => ({ ...v, lifeYears: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
        <Field label="القيمة المتبقية الجديدة"><input className="inp n" inputMode="decimal" placeholder="0" value={f.salvage} onChange={e => setF(v => ({ ...v, salvage: e.target.value.replace(/[^\d.]/g, '') }))} /></Field>
        <Field label="الطريقة"><select className="sel" value={f.depMethod} onChange={e => setF(v => ({ ...v, depMethod: e.target.value }))}>{Object.entries(DEP_METHODS).map(([k, m]) => <option key={k} value={k}>{m.ar}</option>)}</select></Field>
      </div>
      <Field label="السبب والمستند (إلزامي)"><input className="inp" value={f.reason} placeholder="تقرير فني، تغيّر نمط الاستخدام، مراجعة نهاية السنة…" onChange={e => setF(v => ({ ...v, reason: e.target.value }))} /></Field>
      {S && <div className="note" data-farev-prev style={{ marginTop: 8 }}>
        قبل السريان: انقضى {S.done} شهرًا · المجمّع {money(S.accum)}{S.impBal ? ' · الهبوط ' + money(S.impBal) : ''} · الدفترية <b>{money(S.book)}</b>
        {P.length > 0 && <> · المتبقي {P.length} شهرًا · قسط {f.eff}: <b data-farev-amt>{money(P[0].amt)}</b></>}
      </div>}
      {err && f.reason.trim() && <div className="note" style={{ marginTop: 8, borderColor: 'var(--rose)' }} data-farev-err>{err}</div>}
      {revs.length > 0 && <div style={{ marginTop: 12 }}>
        <div className="lbl">المراجعات السابقة</div>
        <table className="tb"><thead><tr><th>السريان</th><th>العمر</th><th style={{ textAlign: 'end' }}>المتبقية</th><th>الطريقة</th><th>السبب</th><th>بواسطة</th><th /></tr></thead>
          <tbody>{revs.map(x => <tr key={x.id}><td className="num">{x.eff}</td><td className="num">{x.lifeYears}</td><td className="num" style={{ textAlign: 'end' }}>{money(x.salvage || 0)}</td><td>{(DEP_METHODS[x.depMethod || 'sl'] || {}).ar}</td><td style={{ fontSize: 11.5 }}>{x.reason}</td><td style={{ fontSize: 11 }}>{x.by}</td>
            <td>{canEdit && String(x.eff) >= nowYm && <button className="btn sm gh" aria-label="حذف المراجعة" onClick={() => del(x)}><Trash2 size={12} /></button>}</td></tr>)}</tbody></table>
      </div>}
    </div>
  </Modal>);
}
