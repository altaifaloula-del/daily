/* v56.86 — مفتاح «شرح الأقسام خلف زر i» (org.uiCfg.infoTips) — قرار المالك 2026-11-30: على كل التطبيقات، ومعطّل افتراضيًا.
   مفتاح واحد للمنصة كلها: يظهر في «إعدادات التطبيق» (لوحة الترس) لكل تطبيق، وفي «صيانة النظام» بجوار مفتاح زر الإعدادات.
   التعديل لمسؤول النظام وحده (isAdm)، والحفظ بـ commitOrg بسجل تدقيق «قبل ← بعد». يصل أجهزة الفروع عبر dirOf (uiCfg). */
import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { infoTipsOn, infoTipsSet } from '../../infotips.js';
import { keepTabOn, keepTabSet } from '../../tab-keep.js';   // v56.122
import { motionOn, motionSet, MOTION_AR, MOTION_HELP } from '../../ui-motion.js';
import { acctPickOn, acctPickSet, ACCT_PICK_AR, ACCT_PICK_HELP } from '../../acct-pick.js';   // v56.223
import { partyPickOn, partyPickSet, PARTY_PICK_AR, PARTY_PICK_HELP } from '../../party-pick.js';   // v56.286
import { actLogOn, actLogSet, ACT_LOG_AR, ACT_LOG_HELP } from '../../act-log.js';   // v56.316
import { attGeoOn, attGeoSet, ATT_GEO_AR, ATT_GEO_HELP, bdayConsentOn, bdayConsentSet, BDAY_AR, BDAY_HELP } from '../../att-geo-consent.js';   // v56.230   // v56.132
import { InfoTip } from '../ui/InfoTip.jsx';
import { brandV2On, uiV3On, UI3_KEY } from '../../brand-v2.js';   // v56.212 + v56.213
import { lmOn, lmState, lmQ } from '../../App.jsx';   // v56.235 حماية جوالات الولاء م2
import { curSymOn, curSymSet, CUR_SYM_AR, CUR_SYM_HELP, SAR_SIGN } from '../../cur-sym.js';   // v56.342
import { prodBrowseOn, prodBrowseSet, PB_TITLE, PB_HELP } from '../../prod-browse.js';   // v56.371

/* v56.356 — بلاغ المالك «زر التفعيل لم يستجب ولا رسالة»: أي استثناء أثناء الحفظ كان يضيع بصمت (try/finally بلا catch) — الآن رسالة بالسبب */
/* مهلة: حفظ معلّق (شبكة الجوال) لا يترك المفتاح بلا استجابة — بعد 25 ثانية رسالة؛ الحفظ قد يكتمل لاحقًا فيظهر المفتاح مُفعّلًا */
export const apsTimed = (p, ms = 25000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('انتهت مهلة الحفظ (الاتصال بطيء) — قد يكتمل الحفظ خلال لحظات')), ms))]);
export const apsSaveErr = (e) => 'لم يُحفظ: ' + String((e && (e.message || e.code)) || e || 'خطأ غير معروف').slice(0, 160) + ' — أعد تحميل الصفحة وحاول مرة أخرى';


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
  const flip = async () => { if (!isAdm || busy) return; setBusy(true); try { await infoTipsFlip({ commitOrg, say, isAdm, audit }, on); } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); } };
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

/* ——— v56.122: «البقاء في التطبيق بعد تحديث الصفحة» (org.uiCfg.keepTab، معطّل افتراضيًا) — طلب المالك 2026-12-07 ——— */
export const KEEPTAB_AR = 'البقاء في التطبيق بعد تحديث الصفحة';
export const KEEPTAB_HELP = 'عند تحديث الصفحة تبقى في التطبيق المفتوح بدل العودة إلى «الرئيسية». يُحفظ التطبيق في متصفحك أنت فقط (لكل مستخدم ولكل تبويب)، ولا يُكتب شيء في قاعدة البيانات. الدخول الجديد والتبويب الجديد يبدآن من «الرئيسية»، ولا يُفتح تطبيق ليست لك صلاحيته. التطبيق نفسه فقط، لا القسم الداخلي.';
export async function keepTabFlip({ commitOrg, say, isAdm, audit }, on) {
  if (!isAdm) { if (say) say('لا تملك صلاحية التعديل', 'no'); return false; }
  const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.keepTab', title: KEEPTAB_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
  const ok = await commitOrg(o => keepTabSet(o, !on), audit ? audit(log) : log);
  if (ok && say) say(on ? 'عاد التحديث إلى «الرئيسية» كما كان' : 'فُعّل — تبقى في تطبيقك بعد تحديث الصفحة ✓');
  return ok;
}
export function KeepTabSwitch({ org, commitOrg, say, isAdm, audit, card }) {
  const on = keepTabOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => { if (!isAdm || busy) return; setBusy(true); try { await keepTabFlip({ commitOrg, say, isAdm, audit }, on); } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); } };
  const row = (<div className="aps-row" data-keeptab-row>
    <div className="aps-tx"><b id={'keeptab-set-t' + (card ? '-c' : '')}>{KEEPTAB_AR}</b><small>{KEEPTAB_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ</span></div>
    <label className="aps-sw" title={KEEPTAB_AR}><input type="checkbox" role="switch" aria-labelledby={'keeptab-set-t' + (card ? '-c' : '')} checked={on} disabled={!isAdm || busy} onChange={flip} data-keeptab-toggle /></label>
  </div>);
  if (!card) return <div className="aps-it" data-keeptab-item>{row}</div>;
  // v56.123: بطاقة في «صيانة النظام» بجوار بطاقة «شرح الأقسام خلف i» — الوصول من دون إظهار زر الترس أولًا
  return (<div className="card" data-keeptab-card>
    <div className="card-h"><div className="card-t"><Info size={15} color="var(--brass)" />{KEEPTAB_AR}</div>
      <span className={'badge ' + (on ? 'b-sky' : 'b-dim')}>{on ? 'مفعّل' : 'غير مفعّل'}</span></div>
    {row}
  </div>);
}

/* ——— v56.132: «حركات الواجهة» (org.uiCfg.motion، معطّل افتراضيًا) — طلب المالك 2026-12-08. حركات توضح الحالة فقط ولا تمس أي رقم ——— */
export async function motionFlip({ commitOrg, say, isAdm, audit }, on) {
  if (!isAdm) { if (say) say('لا تملك صلاحية التعديل', 'no'); return false; }
  const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.motion', title: MOTION_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
  const ok = await commitOrg(o => motionSet(o, !on), audit ? audit(log) : log);
  if (ok && say) say(on ? 'أُطفئت حركات الواجهة — المنصة كما كانت' : 'فُعّلت حركات الواجهة ✓');
  return ok;
}
export function MotionSwitch({ org, commitOrg, say, isAdm, audit, card }) {
  const on = motionOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => { if (!isAdm || busy) return; setBusy(true); try { await motionFlip({ commitOrg, say, isAdm, audit }, on); } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); } };
  const tid = 'motion-set-t' + (card ? '-c' : '');
  const row = (<div className="aps-row" data-motion-row>
    <div className="aps-tx"><b id={tid}>{MOTION_AR}</b><small>{MOTION_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مفتاح واحد لكل التطبيقات</span></div>
    <label className="aps-sw" title={MOTION_AR}><input type="checkbox" role="switch" aria-labelledby={tid} checked={on} disabled={!isAdm || busy} onChange={flip} data-motion-toggle /></label>
  </div>);
  if (!card) return <div className="aps-it" data-motion-item>{row}</div>;
  return (<div className="card" data-motion-card>
    <div className="card-h"><div className="card-t"><Info size={15} color="var(--brass)" />{MOTION_AR}</div>
      <span className={'badge ' + (on ? 'b-sky' : 'b-dim')}>{on ? 'مفعّل' : 'غير مفعّل'}</span></div>
    {row}
  </div>);
}

/* ——— v56.212: «معاينة هوية مُتوازن» — مبدّل على هذا الجهاز فقط (localStorage mq:brand)، لا يمس بيانات المنشأة ولا غيره من المستخدمين.
   يبدّل الاسم والشعار وشاشة الدخول وعنوان التبويب والأيقونات إلى هوية «مُتوازن MUTAWAZIN» (دُمجت مُطفأة افتراضيًا في #433). */
export const BRAND_PREVIEW_AR = 'هوية «مُتوازن» على هذا الجهاز';
export const BRAND_PREVIEW_HELP = 'يبدّل اسم المنصة وشعارها وشاشة الدخول إلى هوية «مُتوازن MUTAWAZIN» على هذا الجهاز وحده للمعاينة؛ لا يمس بيانات المنشأة ولا غيرك من المستخدمين. تُعاد الصفحة تلقائيًا، وإيقافه يرجع الهوية الحالية.';
export function BrandPreviewSwitch({ isAdm = true, say }) {
  const [on, setOn] = useState(() => { try { return brandV2On(); } catch { return false; } });
  const flip = () => {
    if (!isAdm) return;
    try { localStorage.setItem('mq:brand', on ? 'v1' : 'v2'); } catch { if (say) say('تعذّر الحفظ على هذا الجهاز (التخزين المحلي غير متاح أو في وضع خاص)', 'no'); return; }
    setOn(!on); setTimeout(() => { try { const u = new URL(location.href); u.searchParams.delete('brand'); location.replace(u.toString()); } catch { location.reload(); } }, 200);
  };
  return (<div className="aps-it" data-brandprev-item><div className="aps-row" data-brandprev-row>
    <div className="aps-tx"><b id="brandprev-t">{BRAND_PREVIEW_AR}</b><small>{BRAND_PREVIEW_HELP}</small>
      <span className="aps-def">الافتراضي: مُشغَّل · الإطفاء على هذا الجهاز فقط</span></div>
    <label className="aps-sw" title={BRAND_PREVIEW_AR}><input type="checkbox" role="switch" aria-labelledby="brandprev-t" checked={on} disabled={!isAdm} onChange={flip} data-brandprev-toggle /></label>
  </div></div>);
}

/* ——— v56.213: «واجهة مُتوازن الجديدة» — مبدّل على هذا الجهاز فقط (localStorage mq:ui3). تشغيله يفعّل هوية مُتوازن معه
   (رموزها وألوانها منها)، وإطفاؤه يعيد الواجهة السابقة ويُبقي معاينة الهوية كما هي. مظهر فقط: لا يمس بيانات المنشأة ولا غيرك. */
export const UI3_AR = 'واجهة «مُتوازن» الجديدة على هذا الجهاز';
export const UI3_HELP = 'بوابة دخول جديدة، وخط Readex Pro، وقائمة جانبية كحلية، وبطاقات تتحرك وتلمع عند المرور — على هذا الجهاز وحده. تشغيلها يفعّل هوية «مُتوازن» معها.';
export function UiV3Switch({ isAdm = true, say }) {
  const [on, setOn] = useState(() => { try { return uiV3On(); } catch { return false; } });
  const flip = () => {
    if (!isAdm) return;
    try { if (on) localStorage.setItem(UI3_KEY, 'off'); else { localStorage.setItem(UI3_KEY, 'on'); localStorage.setItem('mq:brand', 'v2'); } }
    catch { if (say) say('تعذّر الحفظ على هذا الجهاز (التخزين المحلي غير متاح أو في وضع خاص)', 'no'); return; }
    setOn(!on); setTimeout(() => { try { const u = new URL(location.href); u.searchParams.delete('ui'); u.searchParams.delete('brand'); location.replace(u.toString()); } catch { location.reload(); } }, 200);
  };
  return (<div className="aps-it" data-ui3-item><div className="aps-row" data-ui3-row>
    <div className="aps-tx"><b id="ui3-t">{UI3_AR}</b><small>{UI3_HELP}</small>
      <span className="aps-def">الافتراضي: مُشغَّل · الإطفاء على هذا الجهاز فقط</span></div>
    <label className="aps-sw" title={UI3_AR}><input type="checkbox" role="switch" aria-labelledby="ui3-t" checked={on} disabled={!isAdm} onChange={flip} data-ui3-toggle /></label>
  </div></div>);
}

/* ——— v56.223: «البحث في الحسابات برقمها أو اسمها» — مفتاح للمنشأة org.uiCfg.acctPick، مطفأ افتراضيًا. مطفأ ⇒ القوائم المنسدلة القديمة حرفيًا. */
export function AcctPickSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = acctPickOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.acctPick', title: ACCT_PICK_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => acctPickSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئ البحث في الحسابات — القوائم كما كانت' : 'فُعّل البحث في الحسابات ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-acctpick-item><div className="aps-row" data-acctpick-row>
    <div className="aps-tx"><b id="acctpick-t">{ACCT_PICK_AR}</b><small>{ACCT_PICK_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مفتاح واحد لكل قوائم اختيار الحساب</span></div>
    <label className="aps-sw" title={ACCT_PICK_AR}><input type="checkbox" role="switch" aria-labelledby="acctpick-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-acctpick-toggle /></label>
  </div></div>);
}

/* ——— v56.286: «البحث بالاسم في قوائم الموردين والعملاء والشركاء» — org.uiCfg.partyPick، مُفعّل افتراضيًا بقرار المالك 2026-12-15 (يُطفأ بـ false). مطفأ ⇒ القوائم المنسدلة القديمة حرفيًا. */
export function PartyPickSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = partyPickOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.partyPick', title: PARTY_PICK_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => partyPickSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئ البحث بالاسم — القوائم كما كانت' : 'فُعّل البحث بالاسم في قوائم الموردين والعملاء ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-partypick-item><div className="aps-row" data-partypick-row>
    <div className="aps-tx"><b id="partypick-t">{PARTY_PICK_AR}</b><small>{PARTY_PICK_HELP}</small>
      <span className="aps-def">الافتراضي: مُفعّل (قرار المالك) · مفتاح واحد لكل قوائم اختيار المورد والعميل والشريك</span></div>
    <label className="aps-sw" title={PARTY_PICK_AR}><input type="checkbox" role="switch" aria-labelledby="partypick-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-partypick-toggle /></label>
  </div></div>);
}

/* ——— v56.316: «سجل النشاط لمستندات المبيعات والعملاء» — org.actLog.sales، مُفعّل افتراضيًا منذ v56.322 (قرار التشغيل الافتراضي بانتظار المالك). مطفأ ⇒ لا زر ولا قراءة. */
export function ActLogSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = actLogOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'actLog.sales', title: ACT_LOG_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => actLogSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئ سجل النشاط — الشاشات كما كانت' : 'فُعّل سجل النشاط ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-actlog-item><div className="aps-row" data-actlog-setrow>
    <div className="aps-tx"><b id="actlog-t">{ACT_LOG_AR}</b><small>{ACT_LOG_HELP}</small>
      <span className="aps-def">الافتراضي: مُفعّل (قرار المالك) · أطفئه هنا لإخفاء الزر من كل الشاشات</span></div>
    <label className="aps-sw" title={ACT_LOG_AR}><input type="checkbox" role="switch" aria-labelledby="actlog-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-actlog-toggle /></label>
  </div></div>);
}

/* ——— v56.230: «إشعار وموافقة الموظف على تسجيل موقعه في الحضور» — org.uiCfg.attGeo، مطفأ افتراضيًا. مطفأ ⇒ الحضور كما كان. */
export function AttGeoSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = attGeoOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.attGeo', title: ATT_GEO_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => attGeoSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئ إشعار الموقع — الحضور كما كان' : 'فُعّل إشعار الموقع وموافقة الموظف ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-attgeo-item><div className="aps-row" data-attgeo-row>
    <div className="aps-tx"><b id="attgeo-t">{ATT_GEO_AR}</b><small>{ATT_GEO_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مفتاح واحد لكل الفروع</span></div>
    <label className="aps-sw" title={ATT_GEO_AR}><input type="checkbox" role="switch" aria-labelledby="attgeo-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-attgeo-toggle /></label>
  </div></div>);
}

/* ——— v56.230: «تاريخ ميلاد عميل الولاء بموافقته» — org.uiCfg.bdayConsent، مطفأ افتراضيًا. مطفأ ⇒ كما كان. */
export function BdayConsentSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = bdayConsentOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.bdayConsent', title: BDAY_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => bdayConsentSet(o, !on), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئت موافقة تاريخ الميلاد — كما كان' : 'فُعّلت موافقة العميل على تاريخ الميلاد ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-bdayc-item><div className="aps-row" data-bdayc-row>
    <div className="aps-tx"><b id="bdayc-t">{BDAY_AR}</b><small>{BDAY_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مفتاح واحد للولاء والرسائل</span></div>
    <label className="aps-sw" title={BDAY_AR}><input type="checkbox" role="switch" aria-labelledby="bdayc-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-bdayc-toggle /></label>
  </div></div>);
}

/* ——— v56.231: «لا استبدال نقاط ولاء دون اتصال» — org.uiCfg.loyGuard، مطفأ افتراضيًا (قرار المالك بعد التحقق الأمني). */
export const LOY_GUARD_AR = 'منع استبدال نقاط الولاء دون اتصال';
export const LOY_GUARD_HELP = 'في نقطة البيع لا يُعرض خيار استبدال النقاط إذا انقطع الاتصال، لأن الرصيد على الجهاز قد يكون قديمًا فيصير رصيد العميل سالبًا. كسب النقاط يبقى ويُرسل عند عودة الاتصال.';
export function LoyGuardSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = !!(org && org.uiCfg && org.uiCfg.loyGuard === true); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.loyGuard', title: LOY_GUARD_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => ({ ...(o || {}), uiCfg: { ...((o && o.uiCfg && typeof o.uiCfg === 'object' && !Array.isArray(o.uiCfg)) ? o.uiCfg : {}), loyGuard: !on } }), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئ منع الاستبدال دون اتصال — كما كان' : 'فُعّل منع استبدال النقاط دون اتصال ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-loyguard-item><div className="aps-row" data-loyguard-row>
    <div className="aps-tx"><b id="loyguard-t">{LOY_GUARD_AR}</b><small>{LOY_GUARD_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · لكل أجهزة نقطة البيع</span></div>
    <label className="aps-sw" title={LOY_GUARD_AR}><input type="checkbox" role="switch" aria-labelledby="loyguard-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-loyguard-toggle /></label>
  </div></div>);
}

/* ——— v56.235: «حماية جوالات الولاء — كتابة مزدوجة (المرحلة 2)» — org.loyMem.on، مطفأ افتراضيًا. القراءة ما زالت من الدفتر القديم. */
export const LOY_MEM_AR = 'حماية جوالات الولاء — كتابة مزدوجة (المرحلة 2)';
export const LOY_MEM_HELP = 'كل حركة نقاط تُكتب أيضًا في مستند العميل المحمي (آخر 4 أرقام فقط، والرصيد لا يتغير إلا مع حركة محمية مطابقة، ولا رصيد سالب)، والجوال الكامل في مستند للمركز وحده. القراءة ما زالت من الدفتر الحالي. يتطلب تشغيل «سجلات فواتير نقطة البيع المحمية» حتى تُقبل نقاط الكسب.';
export function LoyMemSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = lmOn(org); const [busy, setBusy] = useState(false); const st = lmState(); const pend = lmQ().length;
  const posRecOff = !(org && org.posRecords && org.posRecords.on);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'loyMem.on', title: LOY_MEM_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await commitOrg(o => ({ ...(o || {}), loyMem: { ...((o && o.loyMem && typeof o.loyMem === 'object' && !Array.isArray(o.loyMem)) ? o.loyMem : {}), on: !on } }), audit ? audit(log) : log);
      if (ok && say) say(on ? 'أُطفئت الكتابة المزدوجة — الدفتر الحالي وحده كما كان' : 'فُعّلت الكتابة المزدوجة لمستندات العملاء المحمية ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-loymem-item><div className="aps-row" data-loymem-row>
    <div className="aps-tx"><b id="loymem-t">{LOY_MEM_AR}</b><small>{LOY_MEM_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مفتاح واحد للمنشأة</span>
      {(pend > 0 || st.lastErr) && <span className="aps-def" data-loymem-pend><span>بانتظار الإرسال على هذا الجهاز</span> <b className="num">{pend}</b>{st.lastErr ? <> · <bdi className="num">{st.lastErr}</bdi></> : null}</span>}
      {on && posRecOff && <span className="aps-def" data-loymem-warn style={{ color: 'var(--amber)' }}>سجلات فواتير نقطة البيع المحمية مطفأة — نقاط الكسب ستبقى في الطابور حتى تُشغَّل</span>}</div>
    <label className="aps-sw" title={LOY_MEM_AR}><input type="checkbox" role="switch" aria-labelledby="loymem-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-loymem-toggle /></label>
  </div></div>);
}

/* ——— v56.342: «رمز الريال السعودي ورموز العملات بجانب المبالغ» — org.uiCfg.curSym، مطفأ افتراضيًا (طلب المالك 2026-12-17). عرض فقط ——— */
export function CurSymSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = curSymOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.curSym', title: CUR_SYM_AR + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await apsTimed(commitOrg(o => curSymSet(o, !on), audit ? audit(log) : log));
      if (ok && say) say(on ? 'أُطفئ رمز الريال — عادت «ر.س» كما كانت' : 'فُعّل رمز الريال ورموز العملات ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-cursym-item><div className="aps-row" data-cursym-row>
    <div className="aps-tx"><b id="cursym-t">{CUR_SYM_AR}</b><small data-nocur>{CUR_SYM_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · مثال: <span data-nocur>1,250.00 ر.س</span> ← 1,250.00 {SAR_SIGN}</span>{busy && <span className="aps-def" role="status" data-cursym-busy>جارٍ الحفظ…</span>}</div>
    <label className="aps-sw" title={CUR_SYM_AR}><input type="checkbox" role="switch" aria-labelledby="cursym-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-cursym-toggle /></label>
  </div></div>);
}

/* ——— v56.371: «استعراض المنتجات» — org.uiCfg.prodBrowse، مطفأ افتراضيًا (طلب المالك 2026-12-19). عرض فقط ——— */
export function ProdBrowseSwitch({ org, commitOrg, say, isAdm, audit }) {
  const on = prodBrowseOn(org); const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!isAdm || busy) return; setBusy(true);
    try {
      const log = { actionType: 'settings', targetType: 'system_settings', targetId: 'uiCfg.prodBrowse', title: PB_TITLE + ': ' + (on ? 'مُفعّل ← مُطفأ' : 'مُطفأ ← مُفعّل') };
      const ok = await apsTimed(commitOrg(o => prodBrowseSet(o, !on), audit ? audit(log) : log));
      if (ok && say) say(on ? 'أُطفئ استعراض المنتجات' : 'فُعّل استعراض المنتجات ✓');
    } catch (e) { if (say) say(apsSaveErr(e), 'no'); } finally { setBusy(false); }
  };
  return (<div className="aps-it" data-pbsw-item><div className="aps-row">
    <div className="aps-tx"><b id="pbsw-t">{PB_TITLE}</b><small>{PB_HELP}</small>
      <span className="aps-def">الافتراضي: مُطفأ · للاطلاع فقط، لا يغيّر أي بيانات</span>{busy && <span className="aps-def" role="status">جارٍ الحفظ…</span>}</div>
    <label className="aps-sw" title={PB_TITLE}><input type="checkbox" role="switch" aria-labelledby="pbsw-t" checked={on} disabled={!isAdm || busy} onChange={flip} data-pbsw-toggle /></label>
  </div></div>);
}
