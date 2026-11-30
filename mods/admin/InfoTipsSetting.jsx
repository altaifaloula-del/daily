/* v56.86 — مفتاح «شرح الأقسام خلف زر i» (org.uiCfg.infoTips) — قرار المالك 2026-11-30: على كل التطبيقات، ومعطّل افتراضيًا.
   مفتاح واحد للمنصة كلها: يظهر في «إعدادات التطبيق» (لوحة الترس) لكل تطبيق، وفي «صيانة النظام» بجوار مفتاح زر الإعدادات.
   التعديل لمسؤول النظام وحده (isAdm)، والحفظ بـ commitOrg بسجل تدقيق «قبل ← بعد». يصل أجهزة الفروع عبر dirOf (uiCfg). */
import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { infoTipsOn, infoTipsSet } from '../../infotips.js';
import { InfoTip } from '../ui/InfoTip.jsx';

export const INFOTIPS_AR = 'شرح الأقسام خلف زر «i»';
export const INFOTIPS_HELP = 'فقرات الشرح الطويلة في كل التطبيقات تُطوى في زر «i» صغير يُظهر الشرح عند الضغط. التحذيرات وأخطاء التحقق والشارات وما يمس المال أو البيانات تبقى ظاهرة دائمًا، والمطبوعات وملفات Excel لا تتغير.';

/** الحفظ: مسؤول النظام وحده — يعيد نتيجة commitOrg أو false */
export async function infoTipsFlip({ commitOrg, say, isAdm, audit }, on) {
  if (!isAdm) { if (say) say('لا تملك صلاحية التعديل', 'no'); return false; }
  const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.infoTips', title: INFOTIPS_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
  const ok = await commitOrg(o => infoTipsSet(o, !on), audit ? audit(log) : log);
  if (ok && say) say(on ? 'عادت فقرات الشرح ظاهرة كما كانت' : 'فُعّل — الشرح خلف زر «i» ✓');
  return ok;
}

/** بند المفتاح (نمط بنود «إعدادات التطبيق»: العنوان والشرح والافتراضي ومفتاح role=switch بهدف لمس 44px) */
export function InfoTipsSwitch({ org, commitOrg, say, isAdm, audit, card }) {
  const on = infoTipsOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => { if (!isAdm || busy) return; setBusy(true); try { await infoTipsFlip({ commitOrg, say, isAdm, audit }, on); } finally { setBusy(false); } };
  const row = (<div className="aps-row" data-infotips-row>
    <div className="aps-tx"><b id="itip-set-t">{INFOTIPS_AR}</b><small>{INFOTIPS_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مفتاح واحد لكل التطبيقات <InfoTip title={INFOTIPS_AR}>مثال: هذا الشرح يظهر هكذا عند التفعيل — اضغط «i» أو Enter أو Space لفتحه، وEsc أو النقر خارجه لإغلاقه.</InfoTip></span></div>
    <label className="aps-sw" title={INFOTIPS_AR}><input type="checkbox" role="switch" aria-labelledby="itip-set-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-infotips-toggle /></label>
  </div>);
  if (!card) return <div className="aps-it" data-infotips-item>{row}</div>;
  return (<div className="card" data-infotips-card>
    <div className="card-h"><div className="card-t"><Info size={15} color="var(--brass)" />{INFOTIPS_AR}</div>
      <span className={'badge ' + (on ? 'b-sky' : 'b-dim')}>{on ? 'مفعّل' : 'غير مفعّل'}</span></div>
    {row}
  </div>);
}
