/* v56.132 — «حركات الواجهة» (org.uiCfg.motion، معطّل افتراضيًا): الدوال النقية + حراسة ربط المصدر (المفتاح مطفأ ⇒ المسارات القديمة حرفيًا). بيانات اصطناعية. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../ui-motion.js';
import { uiCfgDir } from '../infotips.js';

const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('المفتاح معطّل افتراضيًا ولا يُفعَّل إلا بـ true صريحة', () => {
  for (const o of [null, undefined, {}, { uiCfg: null }, { uiCfg: {} }, { uiCfg: { motion: 'true' } }, { uiCfg: { motion: 1 } }, { uiCfg: [true] }]) assert.equal(M.motionOn(o), false);
  assert.equal(M.motionOn({ uiCfg: { motion: true } }), true);
});

test('motionSet يحفظ باقي uiCfg ولا يمس باقي المنشأة', () => {
  const o = { name: 'x', uiCfg: { infoTips: true, keepTab: true } };
  const n = M.motionSet(o, true);
  assert.deepEqual(n.uiCfg, { infoTips: true, keepTab: true, motion: true });
  assert.equal(n.name, 'x'); assert.equal(o.uiCfg.motion, undefined);
  assert.equal(M.motionSet(null, false).uiCfg.motion, false);
});

test('uiCfgDir: الشكل القديم حرفيًا حين المفتاح مطفأ، ويحمل motion حين يُفعَّل فقط', () => {
  assert.deepEqual(uiCfgDir({ uiCfg: { motion: false } }), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { motion: true, secret: 'x' } }), { infoTips: false, motion: true });
});

test('مكان الحفظ: السحابة لـ firestore/server فقط، وغير ذلك «على هذا الجهاز فقط»', () => {
  assert.equal(M.saveWhere('firestore'), 'cloud'); assert.equal(M.saveWhere('server'), 'cloud');
  assert.equal(M.saveWhere('local'), 'local'); assert.equal(M.saveWhere(undefined), 'local');
});

test('لا نجاح قبل تأكيد الحفظ: أي قيمة غير true ⇒ فشل', () => {
  for (const ok of [false, undefined, null, 'ok', 1]) assert.equal(M.saveToastState({ ok, ms: 'posted' }), 'fail');
  assert.equal(M.saveToastState({ ok: true, ms: 'draft' }), 'draft');
  assert.equal(M.saveToastState({ ok: true, ms: 'pending' }), 'pending');
  assert.equal(M.saveToastState({ ok: true, ms: 'posted' }), 'posted');
  assert.equal(M.saveToastState({ ok: true, ms: 'غريب' }), 'saved');
  for (const k of M.SAVE_STATES) assert.ok(M.SAVE_STATE_AR[k]);
});

test('stripMs: ms لا يصل سجل التدقيق، وبقية السجل كما هي', () => {
  const l = { a: 1, ms: 'posted' }; const r = M.stripMs(l);
  assert.deepEqual(r, { a: 1 }); assert.equal(l.ms, 'posted');
  const l2 = { a: 1 }; assert.equal(M.stripMs(l2), l2);
});

test('motionSayPlan: لا رسالة نجاح بعد حفظ فشل، والفشل يبقى حتى الإغلاق، والحالة تنتهي بعد النافذة', () => {
  const now = 10000;
  assert.deepEqual(M.motionSayPlan({ fail: true, at: now - 10 }, 'ok', now), { show: false });
  const f = M.motionSayPlan({ fail: true, at: now - 10 }, 'no', now);
  assert.equal(f.state, 'fail'); assert.equal(f.sticky, true); assert.equal(f.where, null);
  const p = M.motionSayPlan({ fail: false, state: 'posted', where: 'cloud', at: now - 10 }, 'ok', now);
  assert.deepEqual(p, { show: true, state: 'posted', where: 'cloud', sticky: false });
  const old = M.motionSayPlan({ fail: true, at: now - M.SAVE_CTX_MS - 1 }, 'ok', now);
  assert.deepEqual(old, { show: true, state: null, where: null, sticky: false });
  const v = M.motionSayPlan(null, 'no', now); assert.equal(v.sticky, true); assert.equal(v.state, null, 'تحذير بلا محاولة حفظ لا يُوسم «فشل الحفظ»');
});

test('ربط المصدر: المسار القديم للرسالة والخطوات والجداول باقٍ حرفيًا خلف المفتاح', () => {
  const app = src('App.jsx');
  assert.match(app, /setToast\(\{ msg, kind: kind \|\| 'ok' \}\);\n    \/\/ v37\.1/);   // الفرع القديم بلا تغيير
  assert.match(app, /if \(motionOn\(orgNow\.current\)\) \{/);
  assert.match(app, /const msOn = !!msTag && motionOn\(orgNow\.current\);/);
  assert.match(app, /if \(msTag\) log = stripMs\(log\);/);   // ms لا يُكتب في audit_log حتى والمفتاح مطفأ
  assert.match(app, /role=\{fail \? 'alert' : 'status'\}/);
  assert.match(app, /\(motionOn\(org\) \? ' mz-motion' : ''\)/);
  const cf = src('mods/closing/ClosingForm.jsx');
  // الترتيب والشروط حرفيًا كما كانت
  assert.match(cf, /\['sales', 'المبيعات', \['sales', 'network', 'delivery'\], totalRevenue > 0\],\n\s+\['exp', 'المصروفات والموردون', \['expenses', 'supplierPay'\], f\.expenses\.length > 0 \|\| supPays\.length > 0, true\],\n\s+\['cash', 'النقد والترحيل', \['inventory', 'transfer'\], counted && \(variance === 0 \|\| !!String\(f\.varianceReason \|\| ''\)\.trim\(\)\)\],\n\s+\['doc', 'التوثيق والترحيل', \['notes'\], me\.role === 'cashier' \|\| sPhotos\.length > 0\]\]/);
  assert.match(cf, /ms: status === 'submitted' \? 'posted' : 'draft'/);
  const ac = src('mods/acct/Accounting.jsx');
  assert.match(ac, /const flWait = !!\(mOn && flRead && flRecs == null && from && from >= FL_START\);/);
  assert.match(ac, /\{view === 'tb' && !flWait && \(/);
  assert.match(ac, /\{view === 'fs' && !flWait && \(/);
  const sk = src('mods/ui/AcctSkel.jsx');
  assert.doesNotMatch(sk.replace(/\/\*[\s\S]*?\*\//g, '').replace(/['"][^'"]*['"]/g, ''), /\b0\.00\b|ر\.س/);   // لا أرقام مؤقتة في الهيكل
  const css = src('styles.js');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\{\.mz-toast\.mz-ms\{animation:none\}/);
  assert.match(css, /@media print\{\.mz-toast,\.mz-skel-wrap,\.mz-flerr\{display:none!important\}/);
});

test('الإصدار v56.132 في App.jsx وpackage.json معًا', () => {
  const vm = src('App.jsx').match(/const APP_VER = 'v56\.(\d+)';/); assert.ok(vm && +vm[1] >= 132);   // v56.132 (كان v56.125): يقبل اللاحق
  assert.equal(JSON.parse(src('package.json')).version, '56.' + vm[1] + '.0');
});

test('مكان الحفظ الفعلي: storage.js يسجّل lastWhere عند كل نجاح، والسقوط المحلي يُسجَّل «local» لا «server»', () => {
  const st = src('storage.js');
  assert.match(st, /if \(r\.ok\) \{ local\.set\(key, val\); cloud\.lastWhere = 'server'; return true; \}/);
  assert.match(st, /const lok = local\.set\(key, val\); if \(lok\) cloud\.lastWhere = 'local'; return lok;/);
  assert.match(st, /await fsWriteIf\(f, key, val, loadedStamp\.get\(key\) \|\| null\); local\.set\(key, val\); cloud\.lastWhere = 'firestore'; return 'ok';/);
  assert.match(src('App.jsx'), /where: saveWhere\(cloud\.lastWhere\)/);
});

test('دفعة الترجمة b64 لا تستبدل أي ترجمة موجودة (القاموس الأساسي والدفعات السابقة)', async () => {
  const mine = (await import('../i18n-en/b66-ui-motion.js')).default;
  const base = src('i18n.js'); const idx = src('i18n-en/index.js');
  const prev = {}; for (const f of [...idx.matchAll(/from '\.\/(b[^']+)'/g)].map(m => m[1]).filter(f => f !== 'b66-ui-motion.js')) Object.assign(prev, (await import('../i18n-en/' + f)).default || {});
  for (const k of Object.keys(mine)) { assert.ok(!(k in prev), 'مكرر في دفعة سابقة: ' + k); assert.ok(!base.includes(JSON.stringify(k) + ':'), 'مكرر في القاموس الأساسي: ' + k); }
  assert.ok(idx.indexOf("from './b66-ui-motion.js'") < idx.indexOf('const D = {}'), 'تُستورد قبل الدمج');
});
