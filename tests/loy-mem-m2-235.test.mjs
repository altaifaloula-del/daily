/* v56.235 — حماية جوالات الولاء م2: حراسة الكود (الدالة نفسها مختبرة على المحاكي في tests/loy-mem-m2.rules.test.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('مطفأ ⇒ الترحيل كما كان حرفيًا (النسخ الموازي القديم)، ومفعّل ⇒ المعاملة المزدوجة بدلًا منه', () => {
  const a = rd('App.jsx');
  assert.match(a, /if \(_lmFlag\) lmQueue\(add\.map\(t => \(\{ \.\.\.t, _nm: /);
  assert.match(a, /else if \(_grrFlag\) grrQueue\('lyt', add\.filter\(t => t && t\.id && grrPhone\(t\.phone\)\)\);/);
  assert.match(a, /const lmOn = \(org\) => !!\(org && org\.loyMem && typeof org\.loyMem === 'object' && org\.loyMem\.on === true\);/);
  assert.match(a, /grrSetOn\(org\); lmSetOn\(org\); lypSetOn\(org\);/);
});
test('المعاملة: لا قراءة لـ loy_tx، والرصيد السالب يُرفض قبل الكتابة، والجوال الكامل في loy_pii عند أول ظهور فقط', () => {
  const a = rd('App.jsx'); const i = a.indexOf('async function lmPutOne'); const body = a.slice(i, a.indexOf('async function lmFlush', i));
  assert.ok(!/T\.get\(txRef\)/.test(body), 'لا قراءة لحركة قد لا تكون موجودة (القاعدة ترفضها للفرع)');
  assert.match(body, /if \(bal < -0\.004\) \{ const e = new Error\('negative'\)/);
  assert.match(body, /if \(!old\) T\.set\(piiRef, \{ phone: ph,/);
  assert.match(body, /T\.set\(memRef, \{ l4: ph\.slice\(-4\),/); assert.ok(!/memRef, \{[^}]*phone:/.test(body), 'لا جوال كامل في loy_mem');
});
test('المفتاح في الإعدادات', () => { assert.match(rd('mods/admin/AppSettings.jsx'), /<LoyMemSwitch org=\{org\} commitOrg=\{commitOrg\}/); });
