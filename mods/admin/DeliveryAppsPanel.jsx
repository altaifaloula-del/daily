/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState } from 'react';
import { Plus, Truck, Trash2 } from 'lucide-react';
import { APPS, Field, uid, ACV_DEF_RATE, appVatRate } from '../../App.jsx';   // v56.222 RC-07
import { appsFrozen, freezeAppCodes, nextAppCode, appAccCode } from '../../delivery-core.js';   // v56.120 أكواد ذمم ثابتة (اختياري بزر)
import { TX } from '../../i18n';   // ترجمة رسالة التأكيد (خارج الصفحة فلا تلتقطها ترجمة الواجهة)
import { InfoNote } from '../ui/InfoTip.jsx';   // v56.86 شرح الأقسام خلف «i» (org.uiCfg.infoTips، معطّل افتراضيًا)

export function DeliveryAppsPanel({ org, ops = {}, commitOrg, say }) {
  const apps = org.deliveryApps || APPS;
  const [nm, setNm] = useState('');
  const [comm, setComm] = useState('');

  const addApp = async () => {
    const name = nm.trim();
    if (!name) return say('أدخل اسم التطبيق', 'no');
    const c = Number(comm) || 0;
    if (c < 0 || c > 100) return say('نسبة العمولة يجب أن تكون بين 0 و 100', 'no');
    if (apps.some(a => a.n === name)) return say('هذا التطبيق مضاف مسبقاً', 'no');
    const frozen = appsFrozen(apps);   // وضع الأكواد الثابتة: التطبيق الجديد يأخذ أول كود حر ولا يتغير بعد ذلك
    const acc = frozen ? nextAppCode(apps, (org.customAccounts || []).map(a => a.code)) : '';
    if (frozen && !acc) return say('لا كود ذمة حر متاح (1301–1379)', 'no');
    const app = { id: uid('app'), n: name, c, ...(frozen ? { acc } : {}) };
    if (await commitOrg(d => ({ ...d, deliveryApps: [...(d.deliveryApps || APPS), app] }), {
      actionType: 'create', targetType: 'delivery_app', targetId: app.id, title: 'أضاف تطبيق توصيل', details: `${name} — عمولة ${c}%`
    }) === false) return;
    setNm(''); setComm(''); say('تمت إضافة التطبيق — سيظهر في الإغلاقات الجديدة');
  };

  const updateComm = async (id, c) => {
    if (await commitOrg(d => ({ ...d, deliveryApps: (d.deliveryApps || APPS).map(a => a.id === id ? { ...a, c: Number(c) || 0 } : a) }), {
      actionType: 'update', targetType: 'delivery_app', targetId: id, title: 'عدّل عمولة تطبيق توصيل', details: `عمولة ${c}%`
    }) === false) return;
  };

  // v56.222 (RC-07، قرار المالك 2026-12-13): ضريبة مدخلات العمولة — تاريخ البدء على مستوى المنشأة، والنسبة والرقم الضريبي لكل تطبيق
  const cvFrom = String((org.appCommVat || {}).from || '');
  const cvOn = /^\d{4}-\d{2}-\d{2}$/.test(cvFrom);
  const [cvD, setCvD] = useState(cvFrom);
  const saveCvFrom = async (v) => {
    const f = String(v || '').trim();
    if (f && !/^\d{4}-\d{2}-\d{2}$/.test(f)) return say('أدخل تاريخًا صحيحًا', 'no');
    if (await commitOrg(d => { const n = { ...d }; if (f) n.appCommVat = { ...(d.appCommVat || {}), from: f }; else delete n.appCommVat; return n; }, {
      actionType: 'update', targetType: 'delivery_app', targetId: 'comm-vat', title: f ? 'فعّل ضريبة مدخلات عمولة التطبيقات' : 'أوقف ضريبة مدخلات عمولة التطبيقات', details: f ? 'من ' + f : 'التسويات المسجّلة لا تتغير'
    }) === false) return;
    say(f ? 'من ' + f + ' تظهر حقول فاتورة التطبيق في تسوية الكشف' : 'أُوقفت — التسويات المسجّلة بضريبة تبقى كما هي');
  };
  const updateApp = async (id, patch, title, details) => {
    if (await commitOrg(d => ({ ...d, deliveryApps: (d.deliveryApps || APPS).map(a => a.id === id ? { ...a, ...patch } : a) }), {
      actionType: 'update', targetType: 'delivery_app', targetId: id, title, details
    }) === false) return;
  };
  const updateVr = (a, raw) => {
    const t = String(raw).replace(/[^\d.]/g, '');
    const n = t === '' ? null : Number(t);
    if (n != null && !(n >= 0 && n <= 100)) return say('النسبة بين 0 و 100', 'no');
    if ((n == null ? null : n) === (a.vr == null || a.vr === '' ? null : Number(a.vr))) return;
    updateApp(a.id, { vr: n == null ? '' : n }, 'عدّل نسبة ضريبة عمولة تطبيق', a.n + ' — ' + (n == null ? 'افتراضي ' + ACV_DEF_RATE : n) + '%');
  };
  const updateVatNo = (a, raw) => {
    const v = String(raw).trim();
    if (v === String(a.vatNo || '')) return;
    if (v && !/^\d{15}$/.test(v)) return say('الرقم الضريبي 15 رقمًا', 'no');
    updateApp(a.id, { vatNo: v }, 'عدّل الرقم الضريبي لتطبيق توصيل', a.n);
  };

  const freezeCodes = async () => {
    // v56.121 (مراجعة التصميم، قرار المالك 2026-12-07): التثبيت نهائي من الواجهة — تأكيد صريح قبل الحفظ
    if (!window.confirm(TX('تثبيت أكواد الذمم؟\nسيُحفظ كود كل تطبيق كما هو الآن، ولا يتغير أي رقم أو رصيد. لا يمكن إلغاء التثبيت من هذه الشاشة.'))) return;
    if (await commitOrg(d => ({ ...d, deliveryApps: freezeAppCodes(d.deliveryApps || APPS) }), {
      actionType: 'update', targetType: 'delivery_app', targetId: 'codes', title: 'ثبّت أكواد ذمم تطبيقات التوصيل', details: 'لا تغيير في أي كود فعّال حاليًا'
    }) === false) return;
    say('ثُبّتت أكواد الذمم — لا يتغير أي كود حاليًا، ولن يتحرك بعد حذف تطبيق');
  };

  const removeApp = async (app) => {
    // v29.4: حذف تطبيق له مبيعات أو تسويات يغيّر رموز حسابات التطبيقات التالية في الدليل وينقل ذمته للحساب العام
    const used = (ops.closings || []).some(c => (c.deliverySales || []).some(s => s.appId === app.id && (s.amount || 0) > 0))
      || (ops.appSettlements || []).some(s => s.appId === app.id);
    if (used) return say('لا يُحذف تطبيق عليه مبيعات أو تسويات مسجّلة — اضبط عمولته أو اتركه دون استخدام', 'no');
    if (await commitOrg(d => ({ ...d, deliveryApps: (d.deliveryApps || APPS).filter(a => a.id !== app.id) }), {
      actionType: 'delete', targetType: 'delivery_app', targetId: app.id, title: 'حذف تطبيق توصيل', details: app.n
    }) === false) return;
    say('تم حذف التطبيق');
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card" style={{ borderColor: 'rgba(200,162,74,.3)' }}>
        <div className="card-h"><div className="card-t"><Plus size={15} />إضافة تطبيق توصيل جديد</div></div>
        <InfoNote t="إضافة تطبيق توصيل جديد" style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 12 }}>
          عند ظهور تطبيق توصيل جديد في السوق، أضِفه هنا فيظهر تلقائياً في نموذج الإغلاق اليومي لكل الفروع.
        </InfoNote>
        <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="اسم التطبيق" style={{ flex: 1, minWidth: 160 }}>
            <input className="inp" placeholder="مثال: مرسول، ذا شيف..." value={nm} onChange={e => setNm(e.target.value)} />
          </Field>
          <Field label="نسبة العمولة %" style={{ width: 130 }}>
            <input className="inp n" inputMode="decimal" placeholder="0" value={comm} onChange={e => setComm(e.target.value.replace(/[^\d.]/g, ''))} />
          </Field>
          <button className="btn pri" onClick={addApp}><Plus size={15} />إضافة</button>
        </div>
      </div>

      <div className="card" data-acv-cfg>
        <div className="card-h"><div className="card-t"><Truck size={15} />ضريبة المدخلات على عمولة التطبيقات</div></div>
        <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 10 }}>
          عند تسوية كشف التطبيق تُدخل ضريبة فاتورته، فتُفصل من الخصومات إلى حساب ضريبة المدخلات (1501) وتدخل سجل المشتريات في الإقرار.
          اترك التاريخ فارغًا لإبقاء الطريقة الحالية. التسويات السابقة لتاريخ البدء لا تتغير.
        </div>
        <div className="row" style={{ gap: 9, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="تاريخ البدء" style={{ width: 180 }}>
            <input type="date" className="inp" data-acv-from value={cvD} onChange={e => setCvD(e.target.value)} />
          </Field>
          <button className="btn pri" onClick={() => saveCvFrom(cvD)} disabled={cvD === cvFrom}>حفظ</button>
          {cvOn && <button className="btn gh" onClick={() => { setCvD(''); saveCvFrom(''); }}>إيقاف</button>}
          <span className={'badge ' + (cvOn ? 'b-mint' : 'b-dim')}>{cvOn ? 'مفعّلة من ' + '\u2066' + cvFrom + '\u2069' : 'غير مفعّلة'}</span>
        </div>
      </div>

      <div className="card">
        <div className="card-h"><div className="card-t"><Truck size={15} />التطبيقات المفعّلة ({apps.length})</div></div>
        <div className="row" style={{ gap: 9, alignItems: 'center', marginBottom: 10 }}>
          {appsFrozen(apps)
            ? <span style={{ fontSize: 12, color: 'var(--dim)' }}>أكواد الذمم ثابتة — لا تتحرك بحذف تطبيق.</span>
            : <><button className="btn sm" onClick={freezeCodes} disabled={apps.length === 0}>تثبيت أكواد الذمم</button>
              <span style={{ fontSize: 12, color: 'var(--dim)' }}>يحفظ كود كل تطبيق كما هو الآن (لا يغيّر شيئًا) ويمنع انتقال الأرصدة بين التطبيقات إذا حُذف تطبيق.</span></>}
        </div>
        <div className="tw">
          <table className="tb">
            <thead><tr><th>التطبيق</th><th>نسبة العمولة %</th>{cvOn && <><th>ضريبة العمولة %</th><th>الرقم الضريبي للتطبيق</th></>}<th></th></tr></thead>
            <tbody>
              {apps.map(a => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 600 }}>{a.n}
                    <div style={{ fontSize: 11, fontWeight: 400, color: 'var(--dim)', marginTop: 2 }}><span>كود الذمة</span> <span className="num">{appAccCode(a, apps.indexOf(a))}</span></div></td>
                  <td>
                    <input className="inp n" style={{ width: 90 }} inputMode="decimal" defaultValue={a.c}
                      onBlur={e => updateComm(a.id, e.target.value.replace(/[^\d.]/g, ''))} />
                  </td>
                  {cvOn && <><td>
                    <input className="inp n" data-acv-vr style={{ width: 80 }} inputMode="decimal" placeholder={String(ACV_DEF_RATE)} defaultValue={a.vr == null ? '' : a.vr}
                      onBlur={e => updateVr(a, e.target.value)} />
                    <div style={{ fontSize: 10, color: 'var(--dim)', marginTop: 2 }}>{appVatRate(a) === 0 ? 'بلا فاتورة ضريبية' : 'المطبّق ' + appVatRate(a) + '%'}</div>
                  </td><td>
                    <input className="inp n" data-acv-vatno style={{ width: 190 }} inputMode="numeric" defaultValue={a.vatNo || ''} onBlur={e => updateVatNo(a, e.target.value)} />
                  </td></>}
                  <td>
                    <button className="btn sm gh" onClick={() => removeApp(a)}><Trash2 size={12} color="#D9544D" />حذف</button>
                  </td>
                </tr>
              ))}
              {apps.length === 0 && <tr><td colSpan={cvOn ? 5 : 3}><div className="empty">لا توجد تطبيقات. أضف تطبيقاً من الأعلى.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
