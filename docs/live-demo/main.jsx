/* النموذج الحي: المنصة كاملة (App.jsx) على ذاكرة المتصفح وبيانات اصطناعية — لا Firebase ولا خادم ولا بيانات إنتاج.
   ملف مستقل لا يستورده main.jsx ولا يدخل بناء الإنتاج. يُبنى بـ: node docs/live-demo/build.mjs */
import React from 'react';
import { createRoot } from 'react-dom/client';
import '../../brand/mithqal-brand-tokens.css';
import '../../brand/enterprise-workspace.css';
import { cloud, authApi, KEYS, brKey } from '../../storage';
import { seed } from './seed.mjs';
import GUIDE from './guide.json';

for (const n of ['localStorage', 'sessionStorage']) { try { window[n].getItem('x'); } catch { const m = new Map(); Object.defineProperty(window, n, { value: { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } } }); } }
window.fetch = async () => new Response('{}', { status: 503, headers: { 'content-type': 'application/json' } });
const note = (t) => { const d = document.createElement('div'); d.textContent = t; d.setAttribute('role', 'status'); d.style.cssText = 'position:fixed;inset-inline:16px;bottom:76px;max-width:520px;margin:auto;background:#10294A;color:#fff;padding:12px 16px;border-radius:10px;z-index:99999;font:14px/1.6 "IBM Plex Sans Arabic",sans-serif;white-space:pre-line'; document.body.append(d); setTimeout(() => d.remove(), 4500); };
window.alert = (t) => note(String(t));
window.confirm = (t) => { note('تأكيد تلقائي في النموذج: ' + String(t)); return true; };
window.prompt = (t, v) => { const r = v || (/YYYY-MM-DD/.test(t) ? new Date(Date.now() + 864e5 * 30).toISOString().slice(0, 10) : 'نموذج تجريبي'); note('إدخال تلقائي في النموذج: ' + r); return r; };
window.print = () => note('الطباعة غير متاحة داخل النموذج');

const mem = new Map(), cp = (v) => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
Object.assign(cloud, {
  async tryGet(k) { return { ok: true, value: cp(mem.get(k)) }; }, async get(k, d) { return mem.has(k) ? cp(mem.get(k)) : d; },
  async set(k, v) { mem.set(k, cp(v)); cloud.lastWhere = 'local'; return true; }, async setIfUnchanged(k, v) { mem.set(k, cp(v)); return 'ok'; },
  subscribe: () => null, peek: () => null, readFailed: () => false, async inspect(k) { return { key: k, exists: mem.has(k), parts: 1, missing: [], json: true, kb: 1 }; } });
Object.defineProperty(authApi, 'enabled', { get: () => true });
Object.assign(authApi, { ready: async () => ({ email: 'demo@example.com' }), bootstrap: async () => true, myMembership: async () => ({ active: true, role: 'system_admin', scope: 'all' }), mfaInfo: async () => null, getPolicy: async () => null, accessMfaBlocked: async () => false, upsertMember: async () => true, signOutAll: async () => note('الخروج معطّل في النموذج — حدّث الصفحة للبدء من جديد') });

import('../../App').then((M) => {
  const { org, ops } = seed(M), s = M.splitOps(ops, org.branches.map(b => b.id));
  mem.set(KEYS.org, org); mem.set(KEYS.core, s.core); org.branches.forEach(b => mem.set(brKey(b.id), s.br[b.id])); mem.set(KEYS.pulse, { presence: {}, audit: [] });
  const g = document.createElement('details'); g.id = 'demo-guide';
  g.innerHTML = '<summary></summary><ol></ol>'; g.querySelector('summary').textContent = innerWidth < 700 ? 'نموذج حي' : 'نموذج حي · ' + GUIDE.version + ' · بيانات وهمية';
  GUIDE.steps.forEach(t => { const li = document.createElement('li'); li.textContent = t; g.querySelector('ol').append(li); });
  document.body.append(g);
  createRoot(document.getElementById('root')).render(<M.ErrorBoundary full where="المنصة"><M.default /></M.ErrorBoundary>);
});
