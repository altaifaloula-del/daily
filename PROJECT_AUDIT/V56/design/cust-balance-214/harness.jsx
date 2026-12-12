// لقطات بطاقة رصيد العميل (بيانات وهمية) — يُشغَّل بـ capture-harness.mjs
import React from 'react'; import { createRoot } from 'react-dom/client';
const q = new URLSearchParams(location.search); const dark = q.get('t') === 'dark', en = q.get('l') === 'en';
document.documentElement.lang = en ? 'en' : 'ar'; document.documentElement.dir = en ? 'ltr' : 'rtl';
try { localStorage.setItem('rms8:lang', en ? 'en' : 'ar'); } catch {}
(async () => {
const { setLangGlobal } = await import('../../../../i18n.js'); try { setLangGlobal(en ? 'en' : 'ar'); } catch {}
const { CustBalCard } = await import('../../../../mods/inv/CustBalCard.jsx');
const css = await import('../../../../styles.js'); const st = document.createElement('style'); st.textContent = css.CSS; document.head.appendChild(st);
const w = Number(q.get('w') || 1000);
const owes = { id: 'C1', name: 'شركة النخبة للتموين', owed: 4300.5, openTot: 4000.5, diff: 300, b0: 1500, b30: 1200.5, b60: 800, b90: 500, limit: 10000 };
const adv = { id: 'C2', name: 'عميل دفع مقدمًا', owed: -250, openTot: 0, diff: -250, b0: 0, b30: 0, b60: 0, b90: 0, limit: 0 };
createRoot(document.getElementById('r')).render(<div className={'rms mode-' + (dark ? 'dark' : 'light')} dir={en ? 'ltr' : 'rtl'} style={{ display: 'grid', gap: 16, padding: 16, width: w, background: dark ? '#0B192C' : '#F4F6F8' }}><CustBalCard bal={owes} /><CustBalCard bal={adv} /></div>);
})();
