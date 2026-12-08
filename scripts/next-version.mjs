#!/usr/bin/env node
// الرقم التالي المتاح للإصدار: أعلى رقم في origin/main (APP_VER) وفي الفرع الحالي وفي docs/VERSION_LEDGER.md، زائد واحد.
// قراءة فقط — لا يكتب شيئًا. شغّل `git fetch origin main` قبله.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const nums = [];
const grab = (txt) => { for (const m of String(txt || '').matchAll(/v56\.(\d+)/g)) nums.push(+m[1]); };
try { const s = execSync('git show origin/main:App.jsx', { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).toString(); const m = s.match(/const APP_VER = 'v56\.(\d+)'/); if (m) nums.push(+m[1]); } catch { console.error('تنبيه: تعذّر قراءة origin/main — شغّل git fetch origin main'); }
try { const m = fs.readFileSync('App.jsx', 'utf8').match(/const APP_VER = 'v56\.(\d+)'/); if (m) nums.push(+m[1]); } catch { }
try { fs.readFileSync('docs/VERSION_LEDGER.md', 'utf8').split('\n').filter(l => /^\| v56\.\d+ \|/.test(l)).forEach(grab); } catch { }
const next = Math.max(0, ...nums) + 1;
console.log('v56.' + next);
