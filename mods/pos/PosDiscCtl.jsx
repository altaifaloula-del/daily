/* v56.374 — ضوابط الخصم في نقطة البيع (قرار المالك 2026-12-19: «الخصم صلاحية الإدارة والمالك فقط، ومن الإعداد يُحدَّد ما يخصمه الكاشير»).
   تعديل هذه البطاقة للإدارة وحدها (أدوار admin: مسؤول النظام والإدارة العليا)؛ غيرهم يراها للقراءة. معطّلة افتراضيًا. */
import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Field, ROLES } from '../../App.jsx';
import { discCtlOf, discCtlErr, DISC_REASONS_DEF } from '../../pos-disc.js';

export function PosDiscCtl({ org, commitOrg, say, me }) {
  const c = discCtlOf(org); const canEdit = !!(me && (ROLES[me.role] || {}).admin);
  const [f, setF] = useState(() => ({ on: c.on, amt: c.amt ? String(c.amt) : '', pct: c.pct ? String(c.pct) : '', cap: String(c.cap), floor: String(c.floor), reasons: c.reasons.join('\n') }));
  const num = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value.replace(/[^\d.]/g, '') }));
  const save = async () => {
    if (!canEdit) return say('تعديل ضوابط الخصم للإدارة وحدها', 'no');
    const v = { on: !!f.on, amt: Number(f.amt) || 0, pct: Number(f.pct) || 0, cap: Number(f.cap) || 0, floor: Number(f.floor) || 0,
      reasons: f.reasons.split(/\n|،|,/).map(x => x.trim()).filter(Boolean).slice(0, 12) };
    const er = discCtlErr(v); if (er) return say(er, 'no');
    if (v.on && !(v.amt > 0) && !(v.pct > 0) && !window.confirm('لم تحدد مبلغًا ولا نسبة جاهزة للكاشير — كل خصم يدوي سيحتاج رمز الإدارة. متابعة؟')) return;
    const ok = await commitOrg(d => ({ ...d, posCfg: { ...(d.posCfg || {}), discCtl: v } }), { actionType: 'settings', targetType: 'settings', targetId: 'posCfg.discCtl', need: 'edit',
      title: v.on ? 'ضبط صلاحيات الخصم في نقطة البيع' : 'أوقف ضوابط الخصم في نقطة البيع',
      details: [v.on ? 'مفعّل' : 'موقوف', 'حد الكاشير ' + (v.amt || 0) + ' ر.س', 'النسبة الجاهزة ' + (v.pct || 0) + '%', 'السقف الكلي ' + v.cap + '%', 'الحد الأدنى التكلفة + ' + v.floor + '%'].join(' · ') });
    if (ok) say('حُفظت ضوابط الخصم ✓');
  };
  return (
    <div className="card" data-discctl>
      <div className="card-t" style={{ marginBottom: 6 }}><ShieldCheck size={15} color="var(--brass)" />صلاحيات الخصم (للإدارة والمالك)</div>
      <div className="note" style={{ marginBottom: 8 }}>الكاشير يخصم يدويًا حتى المبلغ المحدد للفاتورة، أو يطبّق النسبة الجاهزة بضغطة. ما فوق ذلك، أو بيع صنف تحت التكلفة + الهامش، يحتاج رمز أحد الإدارة على جهاز الكاشير، ويُختم اسمه على الفاتورة. تجاوز السقف الكلي للمالك (مسؤول النظام) وحده. السبب يُختار من القائمة. {canEdit ? '' : 'أنت ترى الإعداد للاطلاع — تعديله للإدارة.'}</div>
      <label className="row" style={{ gap: 6, marginBottom: 8, fontSize: 13 }}><input type="checkbox" aria-label="تفعيل ضوابط الخصم" data-discctl-on disabled={!canEdit} checked={f.on} onChange={e => setF(x => ({ ...x, on: e.target.checked }))} />تفعيل ضوابط الخصم (بلا تفعيل يبقى الحد القديم كما هو)</label>
      <div className="grid g4">
        <Field label="أقصى خصم يدوي للكاشير في الفاتورة (ر.س) — فارغ = لا مبلغ حر"><input className="inp n" inputMode="decimal" aria-label="أقصى خصم للكاشير" data-discctl-amt disabled={!canEdit} value={f.amt} onChange={num('amt')} /></Field>
        <Field label="النسبة الجاهزة للكاشير % — فارغ = بلا"><input className="inp n" inputMode="decimal" aria-label="النسبة الجاهزة" data-discctl-pct disabled={!canEdit} value={f.pct} onChange={num('pct')} /></Field>
        <Field label="السقف الكلي لخصم الفاتورة %"><input className="inp n" inputMode="decimal" aria-label="السقف الكلي" disabled={!canEdit} value={f.cap} onChange={num('cap')} /></Field>
        <Field label="الحد الأدنى للسعر: التكلفة + %"><input className="inp n" inputMode="decimal" aria-label="هامش الحد الأدنى" disabled={!canEdit} value={f.floor} onChange={num('floor')} /></Field>
      </div>
      <Field label={'أسباب الخصم (سطر لكل سبب، و«أخرى» تُضاف دائمًا وتطلب شرحًا) — الافتراضي: ' + DISC_REASONS_DEF.join('، ')}><textarea className="inp" rows={3} aria-label="أسباب الخصم" disabled={!canEdit} value={f.reasons} onChange={e => setF(x => ({ ...x, reasons: e.target.value }))} /></Field>
      {canEdit && <button className="btn pri sm" data-discctl-save onClick={save}>حفظ صلاحيات الخصم</button>}
    </div>);
}
