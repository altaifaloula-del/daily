// تشغيل حقيقي لنافذة «+ شريك جديد» ببيانات وهمية — يُشغَّل بـ capture-harness.mjs
import React, { useState } from 'react'; import { createRoot } from 'react-dom/client';
(async () => {
const { QuickAddPartner } = await import('../../../../mods/inv/QuickAddPartner.jsx');
const css = await import('../../../../styles.js'); const st = document.createElement('style'); st.textContent = css.CSS; document.head.appendChild(st);
document.body.className = 'rms mode-light thm-mizan thm-restpro'; document.body.dir = 'rtl'; const log = (window.__log = []);
function App() {
  const [org, setOrg] = useState({ purchaseCfg: { supBal: true }, suppliers: [{ id: 'S1', name: 'مورد قائم' }], partners: [] });
  const [sel, setSel] = useState('');
  const commitOrg = async (mut, meta) => { setOrg(o => mut(o)); log.push(meta.title); return true; };
  return <div className="rms mode-light thm-mizan thm-restpro" dir="rtl" style={{ padding: 16, width: 390, background: '#F4F6F8' }}>
    <div data-sel>{sel}</div><div data-n>{org.suppliers.length}</div><pre data-rec>{JSON.stringify(org.suppliers[org.suppliers.length - 1])}</pre>
    <QuickAddPartner org={org} ops={{}} me={{ role: 'system_admin' }} commit={async () => true} commitOrg={commitOrg} say={(m) => log.push('say:' + m)} kind="sup" onCreated={(k, id) => setSel(k)} />
  </div>;
}
createRoot(document.getElementById('r')).render(<App />);
})();
