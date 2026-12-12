// لقطات الهوية الجديدة: BrandLockup على فاتح وداكن (ar/en/bi) + GateCover — يُشغَّل بـ capture-harness.mjs
import React from 'react'; import { createRoot } from 'react-dom/client';
localStorage.setItem('mq:brand', 'v2');
(async () => {
const { BrandLockup, BrandSymbol, GateCover } = await import('../../../../App.jsx');
const css = await import('../../../../styles.js'); const st = document.createElement('style'); st.textContent = css.CSS; document.head.appendChild(st);
const Box = ({ bg, children, w = 420 }) => <div style={{ background: bg, padding: 24, borderRadius: 12, width: w }}>{children}</div>;
createRoot(document.getElementById('r')).render(<div style={{ display: 'grid', gap: 16, padding: 20, fontFamily: 'sans-serif' }}>
  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
    <Box bg="#F4F6F8"><BrandLockup lang="bi" height={70} /></Box>
    <Box bg="#0B192C"><BrandLockup lang="bi" onDark height={70} /></Box>
  </div>
  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
    <Box bg="#F4F6F8" w={200}><BrandLockup lang="ar" height={56} /></Box><Box bg="#F4F6F8" w={200}><BrandLockup lang="en" height={56} /></Box>
    <Box bg="#0B192C" w={200}><BrandLockup lang="ar" onDark height={56} /></Box><Box bg="#0B192C" w={200}><BrandLockup lang="en" onDark height={56} /></Box>
    <Box bg="#0B192C" w={90}><div style={{ width: 40, height: 40 }}><BrandSymbol variant="dark" /></div></Box>
  </div>
  <div style={{ width: 780, height: 520 }}><GateCover /></div>
</div>);
})();
