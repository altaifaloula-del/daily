/* نُقل من App.jsx (v38.3) — يُحمَّل عند فتح التطبيق فقط */
import React, { useState } from 'react';
import { Plus, Truck, Trash2 } from 'lucide-react';
import { APPS, Field, uid } from '../../App.jsx';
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
            <thead><tr><th>التطبيق</th><th>نسبة العمولة %</th><th></th></tr></thead>
            <tbody>
              {apps.map(a => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 600 }}>{a.n}
                    <div style={{ fontSize: 11, fontWeight: 400, color: 'var(--dim)', marginTop: 2 }}><span>كود الذمة</span> <span className="num">{appAccCode(a, apps.indexOf(a))}</span></div></td>
                  <td>
                    <input className="inp n" style={{ width: 90 }} inputMode="decimal" defaultValue={a.c}
                      onBlur={e => updateComm(a.id, e.target.value.replace(/[^\d.]/g, ''))} />
                  </td>
                  <td>
                    <button className="btn sm gh" onClick={() => removeApp(a)}><Trash2 size={12} color="#D9544D" />حذف</button>
                  </td>
                </tr>
              ))}
              {apps.length === 0 && <tr><td colSpan={3}><div className="empty">لا توجد تطبيقات. أضف تطبيقاً من الأعلى.</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
