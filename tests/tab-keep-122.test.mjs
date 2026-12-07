/* v56.122 — «البقاء في التطبيق بعد تحديث الصفحة» (org.uiCfg.keepTab، معطّل افتراضيًا): الدوال النقية + حراسة ربط المصدر. بيانات اصطناعية. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as K from '../tab-keep.js';
import { uiCfgDir, infoTipsSet } from '../infotips.js';

const store = () => { const d = {}; return { d, getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: k => { delete d[k]; } }; };
const ON = { uiCfg: { keepTab: true } };

test('المفتاح معطّل افتراضيًا ولا يُفعَّل إلا بـ true صريحة', () => {
  for (const o of [null, undefined, {}, { uiCfg: null }, { uiCfg: {} }, { uiCfg: { keepTab: 'true' } }, { uiCfg: { keepTab: 1 } }, { uiCfg: [true] }]) assert.equal(K.keepTabOn(o), false);
  assert.equal(K.keepTabOn(ON), true);
});
test('الكتابة تحفظ باقي uiCfg (ومنها infoTips) ولا تعدّل الأصل', () => {
  const o = { company: { name: 'x' }, uiCfg: { infoTips: true, other: 5 } };
  assert.deepEqual(K.keepTabSet(o, true), { company: { name: 'x' }, uiCfg: { infoTips: true, other: 5, keepTab: true } });
  assert.deepEqual(o.uiCfg, { infoTips: true, other: 5 });
  assert.deepEqual(K.keepTabSet({ uiCfg: 'bad' }, 1).uiCfg, { keepTab: true });
  assert.deepEqual(infoTipsSet(K.keepTabSet({}, true), true).uiCfg, { keepTab: true, infoTips: true }, 'مفتاح الشرح لا يمحو مفتاح التبويب');
});
test('uiCfgDir: الشكل القديم حرفيًا حين المفتاح مطفأ، ويحمل keepTab حين يُفعَّل فقط', () => {
  assert.deepEqual(uiCfgDir({ uiCfg: { infoTips: true, secret: 'x' } }), { infoTips: true });
  assert.deepEqual(uiCfgDir({}), { infoTips: false }); assert.deepEqual(uiCfgDir(null), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { keepTab: false } }), { infoTips: false });
  assert.deepEqual(uiCfgDir({ uiCfg: { keepTab: true, secret: 'x' } }), { infoTips: false, keepTab: true });
});
test('حفظ وقراءة: لكل مستخدم، و«الرئيسية» لا تُحفظ وتمسح، والقيم غير الصالحة تُرفض', () => {
  const s = store();
  assert.equal(K.saveTab(s, 'u1', 'acct'), true); assert.equal(K.readTab(s, 'u1'), 'acct'); assert.equal(K.readTab(s, 'u2'), '', 'مستخدم آخر لا يرى تبويب غيره');
  assert.equal(K.saveTab(s, 'u1', 'home'), true); assert.equal(K.readTab(s, 'u1'), '');
  for (const bad of ['', '<script>', 'a b', 'x'.repeat(80), null, 5, '../x']) assert.equal(K.saveTab(s, 'u1', bad), false);
  assert.equal(K.saveTab(s, '', 'acct'), false); assert.equal(K.saveTab(s, null, 'acct'), false); assert.equal(K.saveTab(null, 'u1', 'acct'), false);
  s.d['mq:tab:u1'] = '<img src=x onerror=1>'; assert.equal(K.readTab(s, 'u1'), '', 'قيمة تالفة في التخزين تُتجاهل');
});
test('وصول storage يرمي (وضع خاص/حظر): لا استثناء ولا حفظ', () => {
  const t = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(K.saveTab(t, 'u1', 'acct'), false); assert.equal(K.readTab(t, 'u1'), ''); assert.equal(K.clearTab(t, 'u1'), false);
  assert.equal(K.bootTab({ org: ON, storage: t, userId: 'u1', allowed: ['acct'] }), 'home');
});
test('bootTab: يستعيد المحفوظ فقط مع المفتاح وضمن المسموح، وإلا «home»', () => {
  const s = store(); K.saveTab(s, 'u1', 'acct');
  assert.equal(K.bootTab({ org: ON, storage: s, userId: 'u1', allowed: ['home', 'acct'] }), 'acct');
  assert.equal(K.bootTab({ org: {}, storage: s, userId: 'u1', allowed: ['home', 'acct'] }), 'home', 'مطفأ ⇒ السلوك الحالي');
  assert.equal(K.bootTab({ org: ON, storage: s, userId: 'u1', allowed: ['home'] }), 'home', 'صلاحية سُحبت');
  assert.equal(K.bootTab({ org: ON, storage: s, userId: 'u2', allowed: ['acct'] }), 'home');
  assert.equal(K.bootTab({ org: ON, storage: s, userId: 'u1', allowed: null }), 'home');
});
test('حراسة المصدر: الإقلاع يستعيد، الدخول اليدوي يبقى home، الحفظ والمسح والمفتاح وأجهزة الفروع', () => {
  const A = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(A, /import \{ keepTabOn, saveTab, readTab, clearTab \} from '\.\/tab-keep\.js'/);
  assert.match(A, /if \(keepTabOn\(o2\)\) t0 = readTab\(window\.sessionStorage, uu\.id\) \|\| 'home'[\s\S]{0,40}setMe\(uu\); setTab\(t0\)/, 'الإقلاع بجلسة قائمة يقرأ التبويب المحفوظ');
  assert.match(A, /if \(u\) \{\s*setMe\(u\); setTab\('home'\);/, 'الدخول اليدوي (finishFb) يبقى من الرئيسية');
  assert.match(A, /if \(!me \|\| !org\) return; if \(keepTabOn\(org\)\) saveTab\(window\.sessionStorage, me\.id, tab\); else clearTab\(window\.sessionStorage, me\.id\)/, 'الحفظ مع المفتاح فقط ومسح الأثر بدونه، ولا مسح قبل تحميل المنشأة (!org)');
  assert.match(A, /if \(me\) clearTab\(window\.sessionStorage, me\.id\)/, 'الخروج الصريح يمسح');
  assert.match(A, /uiCfg: uiCfgDir\(org\)/, 'المفتاح يصل أجهزة الفروع بالطريقة نفسها');
  const S = fs.readFileSync(new URL('../mods/admin/AppSettings.jsx', import.meta.url), 'utf8');
  assert.match(S, /<KeepTabSwitch org=\{org\} commitOrg=\{commitOrg\} say=\{say\} isAdm=\{canEdit\}/, 'المفتاح لمسؤول النظام وحده (canEdit)');
  const M = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(M, /<KeepTabSwitch card org=\{org\} commitOrg=\{commitOrg\} say=\{say\} isAdm=\{isAdm\} \/>/, 'v56.123: بطاقة في صيانة النظام (isAdm)');
});
