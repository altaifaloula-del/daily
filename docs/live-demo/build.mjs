// يبني النموذج الحي في tests/.cache/live-demo (غير محفوظ في المستودع): node docs/live-demo/build.mjs
import { build } from 'vite'; import react from '@vitejs/plugin-react'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), out = path.join(root, 'tests/.cache/live-demo');
const no = Object.fromEntries(Object.keys(process.env).filter(k => k.startsWith('VITE_')).map(k => [k, delete process.env[k]]));
await build({ configFile: false, envDir: here, root, publicDir: false, logLevel: 'warn', plugins: [react()], define: { 'process.env.NODE_ENV': '"production"' },
  build: { outDir: out, emptyOutDir: true, cssCodeSplit: false, chunkSizeWarningLimit: 9000, rollupOptions: { input: path.join(here, 'main.jsx'), output: { format: 'iife', inlineDynamicImports: true, entryFileNames: 'app.js', assetFileNames: (a) => /\.css$/.test(a.names?.[0] || '') ? 'app.css' : '[name][extname]' } } } });
fs.copyFileSync(path.join(here, 'index.html'), path.join(out, 'index.html'));
for (const f of ['fonts', 'brand', 'cover.jpg', 'cover.webp', 'icon.svg']) { const p = path.join(root, 'public', f); if (fs.existsSync(p)) fs.cpSync(p, path.join(out, f), { recursive: true }); }
