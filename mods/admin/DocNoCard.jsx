/* v56.144 — سياسة ترقيم المستندات (قرار المالك 2026-12-09)، معطّلة افتراضيًا. التغيير يسري على الجديد فقط ويُسجَّل في سجل التدقيق. */
import React from 'react';
import { Hash } from 'lucide-react';
import { ROLES } from '../../App.jsx';
import { docNoOn, docNoPer, docCodesOn, brPosCode } from '../../je-core.js';
import { brCodesFill } from '../../je-core.js';
const EX = [['القيد اليدوي', 'JV'], ['سند القبض / الصرف', 'RV / PV'], ['قيد فاتورة المورد', 'BILL'], ['أمر الشراء', 'PO']];
const EX_CD = [['مرتجع المشتريات', 'RBILL'], ['التحويل المخزني', 'TRF']];   // v56.338
export function DocNoCard({ org, me, commitOrg, say }) {
  if (!(ROLES[(me || {}).role] || {}).admin) return null;
  const on = docNoOn(org), cd = docCodesOn(org), per = docNoPer(org), y = new Date().getFullYear(), k = per === 'm' ? y + '-' + String(new Date().getMonth() + 1).padStart(2, '0') : String(y), n = per === 'm' ? '0001' : '000001';
  const set = async (x, title, fill) => { if (await commitOrg(d => ({ ...d, docNo: { ...(d.docNo || {}), ...x }, ...(fill ? { branches: brCodesFill(d.branches) } : {}) }),   /* v56.344: التفعيل يعطي كل فرع بلا رمز رمزه */ { actionType: 'update', targetType: 'system_settings', targetId: 'docNo', title, details: JSON.stringify(x) }) !== false) say(title + ' ✓ — الأرقام السابقة لا تتغير'); };
  return (<div className="card" data-docno-card style={{ marginTop: 12, background: 'var(--ink)' }}>
    <div className="card-t" style={{ marginBottom: 8 }}><Hash size={15} color="var(--brass)" />ترقيم المستندات</div>
    <div className="note" style={{ marginBottom: 8 }}>رمز ثم السنة ثم تسلسل يبدأ من 1 كل {per === 'm' ? 'شهر' : 'سنة'}. يُعطى الرقم للمستند الجديد فقط ولا يُعاد ترقيم القديم. فاتورة نقطة البيع: رقم متسلسل مستمر لكل جهاز، ويبقى رقم الطلب اليومي.</div>
    <label className="row" style={{ gap: 7, fontSize: 12.5, minHeight: 44 }}><input type="checkbox" data-docno checked={on} disabled={cd} title={cd ? 'مشمولة بالرموز الموحّدة' : undefined} onChange={() => set({ on: !on }, on ? 'أُوقفت سياسة الترقيم' : 'فُعّلت سياسة الترقيم')} /><b>تفعيل سياسة الترقيم</b></label>
    <label className="row" style={{ gap: 7, fontSize: 12.5, minHeight: 44 }}>الدورة:<select className="inp sel" aria-label="دورة الترقيم" value={per} onChange={e => set({ per: e.target.value }, 'دورة الترقيم: ' + (e.target.value === 'm' ? 'شهرية' : 'سنوية'))}><option value="y">سنوية (موصى بها)</option><option value="m">شهرية</option></select></label>
    {/* v56.338 — الرموز الموحّدة (طلب المالك): MISC للقيود، BILL للمشتريات، INV لفواتير المبيعات. للجديد فقط، معطّلة افتراضيًا */}
    <label className="row" style={{ gap: 7, fontSize: 12.5, minHeight: 44 }}><input type="checkbox" data-doccodes checked={cd} onChange={() => set({ codes: !cd }, cd ? 'أُوقفت الرموز الموحّدة MISC / BILL / INV' : 'فُعّلت الرموز الموحّدة MISC / BILL / INV', !cd)} /><b>الرموز الموحّدة: MISC للقيود، BILL للمشتريات، INV للمبيعات</b></label>
    {cd && <div className="note" data-doccodes-note style={{ marginBottom: 8 }}>تسري على المستندات الجديدة فقط. القيد اليدوي يكمل العدّ بعد آخر رقم JV في الدورة نفسها، وفاتورة المبيعات تكمل عدّاد الفواتير نفسه (فلا يتكرر رقم ولا تنكسر سلسلة فاتورة)، والبحث يجد الرقم القديم والجديد. القيود الآلية من الخادم تبقى JV. الدورة شهرية لغير المبيعات (قرار المالك)، والمبيعات سنوية.</div>}
    <div className="tw"><table className="tb"><tbody>{[...EX, ...(cd ? EX_CD : [])].map(([l, p0]) => { const p = cd && p0 === 'JV' ? 'MISC' : p0; return <tr key={l}><td>{l}</td><td className="num" dir="ltr">{p.split(' / ').map(x => x + '-' + k + '-' + n).join(' / ')}</td></tr>; })}
      {cd && <tr data-doccodes-inv><td>فاتورة المبيعات / مرتجعها / الإشعار المدين (سنوي)</td><td className="num" dir="ltr">INV-{y}-00001 / RINV-{y}-00001 / DINV-{y}-00001</td></tr>}
      <tr data-docno-pos><td>فاتورة نقطة البيع / المرتجع{cd ? ' (رمز كل فرع)' : ''}</td><td className="num" dir="ltr">{cd ? ((org.branches || []).slice(0, 4).map(b => 'INV-' + brPosCode(org, b) + '-D1-00000001').join(' · ') || 'INV-B01-D1-00000001') + ' / RINV-…' : 'INV-1-D1-00000001 / CRN-1-D1-00000002'}</td></tr></tbody></table></div>
  </div>);
}
