/**
 * v56.255 — HR-07 (مراجعة الموارد البشرية 2026-12-14): رقم PIN بتجزئة SHA-256 وملح ثابت يُكسر في ثوانٍ لمن يقرأ التجزئة.
 * الجديد: PBKDF2-SHA256 (600,000 دورة) بملح عشوائي لكل رقم، والتجزئة القديمة تبقى صالحة حتى يُعاد الضبط، وقفل بعد 5 محاولات خاطئة.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
before(async () => { E = await buildEngine(); });

test('HR-07: التجزئة الجديدة بملح لكل رقم — الرقم نفسه لا يعطي التجزئة نفسها مرتين، وليست SHA الثابت', async () => {
  const a = await E.pinMake('1234'), b = await E.pinMake('1234');
  assert.match(a, /^p2\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.notEqual(a, b, 'ملح عشوائي لكل ضبط');
  assert.notEqual(a.split('$')[2], await E.sha('1234'));
  assert.equal(E.PIN_KDF_ITER, 600000);
});
test('HR-07: التحقق — الصحيح يُقبل والخاطئ يُرفض، والتجزئة القديمة (قبل v56.255) ما زالت تعمل بالبادئة نفسها', async () => {
  const h = await E.pinMake('4321');
  assert.equal(await E.pinCheck('4321', h), true);
  assert.equal(await E.pinCheck('4322', h), false);
  assert.equal(await E.pinCheck('4321', ''), false, 'بلا تجزئة ⇒ مرفوض');
  assert.equal(await E.pinCheck('4321', 'p2$$'), false, 'صيغة تالفة ⇒ مرفوض');
  const oldEmp = await E.sha('5555'), oldLogin = await E.sha('pin:5555');
  assert.equal(await E.pinCheck('5555', oldEmp), true, 'رقم حضور قديم');
  assert.equal(await E.pinCheck('5555', oldLogin, 'pin:'), true, 'رقم دخول سريع قديم');
  assert.equal(await E.pinCheck('5555', oldLogin), false, 'البادئة جزء من التجزئة القديمة');
});
test('HR-07: كسر التجزئة الجديدة أبطأ بكثير — 600,000 دورة لكل تجربة بدل دورة واحدة', async () => {
  const t0 = performance.now(); for (let i = 0; i < 200; i++) await E.sha(String(i)); const tSha = (performance.now() - t0) / 200;
  const t1 = performance.now(); await E.pinKdf('1234', 'abcd'); const tKdf = performance.now() - t1;
  assert.ok(tKdf > tSha * 100, 'KDF ' + tKdf.toFixed(1) + 'ms مقابل SHA ' + tSha.toFixed(3) + 'ms');
});
test('HR-07: قفل بعد 5 محاولات خاطئة لمدة 15 دقيقة، والنجاح يصفّر العداد، والقفل ينتهي بانتهاء مدته', () => {
  const now = 1_000_000;
  for (let i = 1; i <= 4; i++) assert.equal(E.pinFail('emp:e1', now), 0, 'المحاولة ' + i);
  assert.equal(E.pinLockLeft('emp:e1', now), 0);
  assert.equal(E.pinFail('emp:e1', now), 15, 'الخامسة تقفل');
  assert.equal(E.pinLockLeft('emp:e1', now + 60_000), 14);
  assert.equal(E.pinLockLeft('emp:e1', now + 15 * 60_000 + 1), 0, 'انتهى القفل');
  assert.equal(E.pinFail('emp:e1', now + 15 * 60_000 + 1), 0, 'العداد بدأ من جديد');
  assert.equal(E.pinLockLeft('emp:e2', now), 0, 'لكل حساب عداده');
  E.pinFail('emp:e3', now); E.pinOk('emp:e3'); for (let i = 0; i < 4; i++) E.pinFail('emp:e3', now); assert.equal(E.pinLockLeft('emp:e3', now), 0, 'النجاح صفّر العداد');
});
test('HR-07: كل مواضع الضبط تستعمل pinMake وكل مواضع التحقق pinCheck مع القفل', () => {
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const att = rd('mods/hr/Attendance.jsx'), sign = rd('mods/hr/SignDocsModal.jsx'), pts = rd('mods/hr/PointsLedger.jsx'), adm = rd('mods/admin/Admin.jsx'), app = rd('App.jsx');
  assert.match(att, /const hash = await pinMake\(np1\);/);
  assert.match(adm, /rec\.pinHash = await pinMake\(u\.newPin\);/);
  for (const [n, s] of [['att', att], ['sign', sign], ['pts', pts]]) { assert.match(s, /pinCheck\(/, n); assert.match(s, /pinLockLeft\('emp:'/, n); assert.match(s, /pinFail\('emp:'/, n); }
  assert.equal((app.match(/pinCheck\(pin, (me|u)\.pinHash, 'pin:'\)/g) || []).length, 2, 'شاشتا القفل والدخول السريع');
  assert.doesNotMatch(att + sign + pts + adm + app, /sha\('pin:' \+|await sha\((pinVal|kPin|np1|pin)\)/, 'لا مقارنة SHA مباشرة متبقية');
});
