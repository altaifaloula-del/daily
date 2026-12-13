// تشغيل حقيقي لخانة البحث في الحسابات ببيانات وهمية — يُشغَّل بـ capture-harness.mjs
import React, { useState } from 'react'; import { createRoot } from 'react-dom/client';
document.body.className = 'rms mode-light thm-mizan thm-restpro'; document.body.dir = 'rtl';
(async () => {
const { AcctPick } = await import('../../../../mods/ui/AcctPick.jsx');
const css = await import('../../../../styles.js'); const st = document.createElement('style'); st.textContent = css.CSS; document.head.appendChild(st);
const accs = [['1101','الصندوق'],['1201','البنك — الراجحي'],['2101','ذمم الموردين'],['5310','مصروف الكهرباء'],['5311','مصروف المياه'],['1380','ذمم العملاء — مبيعات آجلة'],['4102','مبيعات آجلة'],['5101','مشتريات مواد خام']].map(([code, name]) => ({ code, name }));
function App() {
  const [v, setV] = useState(''); const [v2, setV2] = useState('2101');
  const on = { uiCfg: { acctPick: true } }, off = {};
  return <div className="rms mode-light thm-mizan thm-restpro" dir="rtl" style={{ padding: 16, display: 'grid', gap: 14, maxWidth: 520 }}>
    <div data-val>{v}</div>
    <label>الحساب (مفعّل)<AcctPick org={on} accounts={accs} value={v} onChange={setV} ariaLabel="حساب السطر 1" emptyLabel="— الحساب —"><select /></AcctPick></label>
    <label>الحساب (مطفأ)<AcctPick org={off} accounts={accs} value={v2} onChange={setV2}><select className="sel" data-old value={v2} onChange={e => setV2(e.target.value)}>{accs.map(a => <option key={a.code} value={a.code}>{a.code} · {a.name}</option>)}</select></AcctPick></label>
  </div>;
}
createRoot(document.getElementById('r')).render(<App />);
})();
