/* v56.144 — سياسة ترقيم المستندات (قرار المالك 2026-12-09)، معطّلة افتراضيًا. التغيير يسري على الجديد فقط ويُسجَّل في سجل التدقيق. */
import React from 'react';
import { Hash } from 'lucide-react';
import { ROLES } from '../../App.jsx';
import { docNoOn, docNoPer } from '../../je-core.js';
const EX = [['القيد اليدوي', 'JV'], ['سند القبض / الصرف', 'RV / PV'], ['قيد فاتورة المورد', 'BILL'], ['أمر الشراء', 'PO']];
export function DocNoCard({ org, me, commitOrg, say }) {
  if (!(ROLES[(me || {}).role] || {}).admin) return null;
  const on = docNoOn(org), per = docNoPer(org), y = new Date().getFullYear(), k = per === 'm' ? y + '-' + String(new Date().getMonth() + 1).padStart(2, '0') : String(y), n = per === 'm' ? '0001' : '000001';
  const set = async (x, title) => { if (await commitOrg(d => ({ ...d, docNo: { ...(d.docNo || {}), ...x } }), { actionType: 'update', targetType: 'system_settings', targetId: 'docNo', title, details: JSON.stringify(x) }) !== false) say(title + ' ✓ — الأرقام السابقة لا تتغير'); };
  return (<div className="card" data-docno-card style={{ marginTop: 12, background: 'var(--ink)' }}>
    <div className="card-t" style={{ marginBottom: 8 }}><Hash size={15} color="var(--brass)" />ترقيم المستندات</div>
    <div className="note" style={{ marginBottom: 8 }}>رمز ثم السنة ثم تسلسل يبدأ من 1 كل {per === 'm' ? 'شهر' : 'سنة'}. يُعطى الرقم للمستند الجديد فقط ولا يُعاد ترقيم القديم. فاتورة نقطة البيع: رقم متسلسل مستمر لكل جهاز، ويبقى رقم الطلب اليومي.</div>
    <label className="row" style={{ gap: 7, fontSize: 12.5, minHeight: 44 }}><input type="checkbox" data-docno checked={on} onChange={() => set({ on: !on }, on ? 'أُوقفت سياسة الترقيم' : 'فُعّلت سياسة الترقيم')} /><b>تفعيل سياسة الترقيم</b></label>
    <label className="row" style={{ gap: 7, fontSize: 12.5, minHeight: 44 }}>الدورة:<select className="inp sel" aria-label="دورة الترقيم" value={per} onChange={e => set({ per: e.target.value }, 'دورة الترقيم: ' + (e.target.value === 'm' ? 'شهرية' : 'سنوية'))}><option value="y">سنوية (موصى بها)</option><option value="m">شهرية</option></select></label>
    <div className="tw"><table className="tb"><tbody>{EX.map(([l, p]) => <tr key={l}><td>{l}</td><td className="num" dir="ltr">{p.split(' / ').map(x => x + '-' + k + '-' + n).join(' / ')}</td></tr>)}
      <tr><td>فاتورة نقطة البيع / المرتجع</td><td className="num" dir="ltr">INV-1-D1-00000001 / CRN-1-D1-00000002</td></tr></tbody></table></div>
  </div>);
}
