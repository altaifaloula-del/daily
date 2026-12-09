#!/usr/bin/env node
// الرقم التالي المتاح للإصدار: أعلى رقم في origin/main وفي كل فرع مجلوب من origin (APP_VER وسجل الحجز) وفي الفرع الحالي، زائد واحد.
// لا يكتب في المستودع (يجلب الفروع فقط). للحجز الفعلي: node scripts/reserve-version.mjs "موضوع العمل"
import { execSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
// قرار المالك 2026-12-10: الجلب جزء من الأداة — كان الاعتماد على تذكّر الجلب سبب تصادمات 2026-12-09 (جُلب main وحده)
try { execFileSync('git', ['fetch', '-q', 'origin', '+refs/heads/*:refs/remotes/origin/*'], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000 }); } catch (e) { console.error('تنبيه: تعذّر جلب الفروع — الرقم قد لا يرى حجوزات الجلسات الأخرى: ' + ((e && e.message) || e).split('\n')[0]); }
const nums = [];
const grab = (txt) => { for (const m of String(txt || '').matchAll(/v56\.(\d+)/g)) nums.push(+m[1]); };
try { const s = execSync('git show origin/main:App.jsx', { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).toString(); const m = s.match(/const APP_VER = 'v56\.(\d+)'/); if (m) nums.push(+m[1]); } catch { console.error('تنبيه: تعذّر قراءة origin/main — شغّل git fetch origin main'); }
try { const m = fs.readFileSync('App.jsx', 'utf8').match(/const APP_VER = 'v56\.(\d+)'/); if (m) nums.push(+m[1]); } catch { }
try { fs.readFileSync('docs/VERSION_LEDGER.md', 'utf8').split('\n').filter(l => /^\| v56\.\d+ \|/.test(l)).forEach(grab); } catch { }
// v56.134: الفروع المفتوحة على GitHub (جلسات متوازية لم تُدمج بعد) — رقمها في App.jsx وسجل الحجز فيها
try {
  // إصلاح: الأقواس في --format دون علامات اقتباس كانت خطأ صياغة في الصدفة فيُتخطّى فحص الفروع بصمت — execFileSync بلا صدفة
  const refs = execFileSync('git', ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').filter(Boolean);
  for (const r of refs) {
    try { const m = execSync('git show ' + r + ':App.jsx', { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).toString().match(/const APP_VER = 'v56\.(\d+)'/); if (m) nums.push(+m[1]); } catch { }
    try { execSync('git show ' + r + ':docs/VERSION_LEDGER.md', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').filter(l => /^\| v56\.\d+ \|/.test(l)).forEach(grab); } catch { }
  }
} catch (e) { console.error('تنبيه: تعذّر فحص الفروع المجلوبة — ' + (e && e.message || e)); }
const next = Math.max(0, ...nums) + 1;
console.log('v56.' + next);
