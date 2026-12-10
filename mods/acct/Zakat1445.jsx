/* v56.137 — حاسبة الزكاة وفق لائحة 1445هـ (org.zakatV2.on، معطّلة افتراضيًا؛ يفعّلها مسؤول النظام). لا تُنشئ قيدًا. */
import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { ROLES, Field, Kpi, money, makeXlsx, roleEdit, coaV2On } from '../../App.jsx';
import { Landmark } from 'lucide-react';
import { zakat1445, zakatDays } from '../../zakat-core.js';

const num = (s) => Number(String(s ?? '').replace(/[^\d.-]/g, '')) || 0;
const fmt = (n) => n < 0 ? '(' + money(-n) + ')' : money(n);
const WHY = { raw: 'ناتج الوعاء', min: 'الحد الأدنى (م27)', max: 'الحد الأعلى (م28)', none: 'لا وعاء: الناتج سالب أو صفر بلا ربح معدل' };
const INP = [['adjP', 'مصروفات غير مقبولة تُضاف إلى الربح'], ['provEq', 'مخصصات وقروض شركاء تُعامل كحقوق ملكية (من الالتزامات غير المتداولة)'], ['keepNca', 'أصول غير متداولة لا تُحسم'], ['dedCa', 'أصول متداولة تُحسم']];

export function ZakatNotice({ org, me, commitOrg, say }) {
  const on = !!(org.zakatV2 && org.zakatV2.on), adm = (ROLES[me?.role] || {}).admin;
  const flip = async () => { const ok = await commitOrg(d => ({ ...d, zakatV2: { ...(d.zakatV2 || {}), on: !on } }), { actionType: 'update', targetType: 'tax_settings', targetId: 'zakatV2', need: 'edit', title: on ? 'أوقف حاسبة الزكاة 1445هـ' : 'فعّل حاسبة الزكاة 1445هـ' }); if (ok !== false) say(on ? 'عادت الحاسبة السابقة ✓' : 'فُعّلت حاسبة 1445هـ ✓'); };
  return <div className="note" data-zknotice style={{ marginBottom: 10 }}>{on ? 'الحساب وفق اللائحة التنفيذية لجباية الزكاة 1445هـ. تقدير استرشادي يراجعه المختص قبل الإقرار.' : 'تنبيه: هذه الحاسبة لا تطبّق لائحة 1445هـ (نسبة السنة الميلادية، والحدّان الأعلى والأدنى، وحدود إضافة الالتزامات).'}
    {adm && <button className="btn sm" style={{ marginInlineStart: 8 }} onClick={flip}>{on ? 'العودة إلى الحاسبة السابقة' : 'استخدام حاسبة 1445هـ'}</button>}</div>;
}

export function Zakat1445({ org, me, commitOrg, say, periodBar, from, to, fig, jeCard }) {
  const cfg = org.zakatV2 || {}; const [f, setF] = useState(() => Object.fromEntries(INP.map(([k]) => [k, cfg[k] ? String(cfg[k]) : ''])));
  const zc = org.zakatCfg || {}, share = zc.ownerType === 'foreign' ? 0 : zc.ownerType === 'mixed' ? num(zc.saudiPct) : 100;
  const ready = !!(from && to && from <= to), days = ready ? zakatDays(from, to) : 0;
  const v = Object.fromEntries(INP.map(([k]) => [k, Math.max(0, num(f[k]))])), prov = Math.min(v.provEq, Math.max(0, fig.ncl)), keep = Math.min(v.keepNca, Math.max(0, fig.nca)), dedCa = Math.min(v.dedCa, Math.max(0, fig.ca));
  const z = ready ? zakat1445({ equity: fig.equity + prov, book: fig.profit, adj: fig.profit + v.adjP, ncl: fig.ncl - prov, cl: fig.cl, ca: fig.ca, nca: fig.nca, dedNca: Math.max(0, fig.nca) - keep, dedCa, days, share }) : null;
  const rows = z ? [['حقوق الملكية آخر المدة (شاملة ربح غير مقفل)', fig.equity], ['مخصصات وقروض شركاء كحقوق ملكية', prov], ['الفرق بين الربح المعدل والدفتري', z.diff], ['الالتزامات المضافة بعد التنسيب وبحد الأصول المحسومة (م25، م29)', z.added], ['الأصول المحسومة', -z.ded], ['ناتج الوعاء', z.raw], ['الحد الأدنى (م27)', z.min], ['الحد الأعلى (م28)', z.max], ['وعاء الزكاة — ' + WHY[z.why], z.base]] : [];
  const save = async () => { if (await commitOrg(d => ({ ...d, zakatV2: { ...(d.zakatV2 || {}), ...v } }), { actionType: 'update', targetType: 'tax_settings', targetId: 'zakatV2', need: 'edit', title: 'حفظ مدخلات الزكاة' }) !== false) say('حُفظت المدخلات ✓'); };
  const xlsx = () => { try { const b = makeXlsx([{ name: 'الزكاة 1445', rows: [['البند', 'المبلغ'], ...rows, ['أيام الفترة', days], ['النسبة %', Math.round(z.rate * 1e4) / 1e4], ['حصة الزكاة %', share], ['الزكاة التقديرية', z.zakat]] }]); const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = 'الزكاة_1445_' + to + '.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); } catch { say('تعذّر توليد Excel', 'no'); } };
  return (<div className="grid" style={{ gap: 12 }} data-zk1445>
    <ZakatNotice org={org} me={me} commitOrg={commitOrg} say={say} />
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{periodBar}</div>
    {!ready && <div className="note warn">حدّد بداية السنة المالية ونهايتها لحساب الزكاة.</div>}
    {!coaV2On(org) && <div className="note warn">الدليل المتقدم غير مفعّل: قد يُعامل أصل ثابت أو قرض أضفته كمتداول، فيتغيّر الوعاء. راجع تبويب الحسابات أولًا.</div>}
    {z && <>
      {(days < 354 || days > 366) && <div className="note warn">الفترة {days} يومًا، وليست سنة مالية كاملة. النسبة محسوبة على هذه الأيام.</div>}
      {share < 100 && <div className="note warn">في المنشأة حصة أجنبية: المعروض زكاة حصة {share}% فقط، وضريبة الدخل يحسبها المختص.</div>}
      <Kpi label="الزكاة التقديرية" value={money(z.zakat)} sub={'وعاء ' + money(z.base) + ' × ' + (Math.round(z.rate * 1e4) / 1e4) + '% (' + days + ' يومًا)'} icon={Landmark} color="#4FB286" />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card"><div className="card-t">ورقة عمل الوعاء</div><div className="tw"><table className="tb"><tbody>{rows.map(([k, x], i) => <tr key={k} style={i === 5 || i === 8 ? { fontWeight: 800 } : {}}><td>{k}</td><td className="num" style={{ textAlign: 'end' }}>{fmt(x)}</td></tr>)}</tbody></table></div>
          <button className="btn sm" style={{ marginTop: 10 }} onClick={xlsx}><Download size={13} />Excel</button></div>
        <div className="card"><div className="card-t">مدخلات المحاسب</div>{INP.map(([k, l]) => <Field key={k} label={l}><input className="inp n" aria-label={l} inputMode="decimal" value={f[k]} onChange={e => setF(s => ({ ...s, [k]: e.target.value }))} placeholder="0" /></Field>)}
          {roleEdit(me?.role) && <button className="btn pri" style={{ marginTop: 8 }} onClick={save}>حفظ المدخلات</button>}</div>
      </div></>}
    {jeCard && jeCard(z ? z.zakat : null)}   {/* v56.166 (CL-01) */}
  </div>);
}
