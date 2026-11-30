/* v56.80 — ترتيب تطبيقات الرئيسية محليًا (home-order.js): الدمج مع الجديد والمحذوف، النقل، الأسهم بالاتجاهين، والمفتاح والتخزين الآمن. بيانات وهمية. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeOrder, moveId, arrowDelta, homeOrderKey, hoHash, readOrder, writeOrder, clearOrder, HO_PREFIX } from '../home-order.js';

test('الدمج: المحفوظ أولًا بترتيبه، والمحذوف/غير المرئي يُتجاهل، والمكرر يُحذف', () => {
  assert.deepEqual(mergeOrder(['c', 'x', 'a', 'c', 'b'], ['a', 'b', 'c']), ['c', 'a', 'b']);
  assert.deepEqual(mergeOrder([], ['a', 'b']), ['a', 'b']);
  assert.deepEqual(mergeOrder(null, ['a', 'b']), ['a', 'b']);
  assert.deepEqual(mergeOrder('bad', ['a']), ['a']);
  assert.deepEqual(mergeOrder(['a', 'b'], []), []);
});

test('الدمج: التطبيق الجديد يدخل في موضعه الافتراضي (بعد سابقه في الترتيب الافتراضي)', () => {
  // الافتراضي a,b,n,c — المستخدم رتّب c,b,a ثم ظهر n جديدًا: يأتي بعد b
  assert.deepEqual(mergeOrder(['c', 'b', 'a'], ['a', 'b', 'n', 'c']), ['c', 'b', 'n', 'a']);
  // جديد في أول الترتيب الافتراضي ⇒ في البداية
  assert.deepEqual(mergeOrder(['b', 'a'], ['n', 'a', 'b']), ['n', 'b', 'a']);
  // جديدان متتاليان يحافظان على ترتيبهما الافتراضي
  assert.deepEqual(mergeOrder(['b', 'a'], ['a', 'n1', 'n2', 'b']), ['b', 'a', 'n1', 'n2']);
});

test('الترتيب لا يغيّر الصلاحيات: الناتج = المرئي نفسه تمامًا (لا إضافة ولا حذف)', () => {
  const vis = ['a', 'b', 'c', 'd'];
  const r = mergeOrder(['secret', 'd', 'a', 'hidden'], vis);
  assert.deepEqual([...r].sort(), [...vis].sort());
  assert.ok(!r.includes('secret') && !r.includes('hidden'));
});

test('النقل: خطوة للأمام/للخلف مع الحصر، وغير الموجود بلا أثر', () => {
  assert.deepEqual(moveId(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
  assert.deepEqual(moveId(['a', 'b', 'c'], 'a', 1), ['b', 'a', 'c']);
  assert.deepEqual(moveId(['a', 'b', 'c'], 'a', -5), ['a', 'b', 'c']);
  assert.deepEqual(moveId(['a', 'b', 'c'], 'b', 9), ['a', 'c', 'b']);
  assert.deepEqual(moveId(['a', 'b'], 'z', 1), ['a', 'b']);
});

test('الأسهم: في العربية (RTL) الأيسر = التالي، وفي الإنجليزية (LTR) الأيمن = التالي، والأعلى/الأسفل بعدد الأعمدة', () => {
  assert.equal(arrowDelta('ArrowLeft', true, 6), 1); assert.equal(arrowDelta('ArrowRight', true, 6), -1);
  assert.equal(arrowDelta('ArrowLeft', false, 6), -1); assert.equal(arrowDelta('ArrowRight', false, 6), 1);
  assert.equal(arrowDelta('ArrowUp', true, 6), -6); assert.equal(arrowDelta('ArrowDown', false, 4), 4);
  assert.equal(arrowDelta('ArrowDown', false, 0), 1); assert.equal(arrowDelta('Enter', true, 6), 0);
});

test('المفتاح: يضم المنشأة وبصمة البريد (لا البريد نفسه) ولا يتأثر بحالة الأحرف', () => {
  const k = homeOrderKey('t-demo', { id: 'u1', email: 'User@Example.test' });
  assert.ok(k.startsWith(HO_PREFIX + 't-demo:'));
  assert.ok(!k.includes('example') && !k.includes('@'));
  assert.equal(k, homeOrderKey('t-demo', { id: 'other', email: 'user@example.test' }));
  assert.notEqual(k, homeOrderKey('t-other', { email: 'user@example.test' }));
  assert.equal(homeOrderKey('', { id: 'u1' }), HO_PREFIX + 'default:' + hoHash('u1'));
  assert.match(hoHash('x'), /^[0-9a-f]{8}$/);
});

test('التخزين: المفتاح الجديد أولًا ثم القديم (v15.16) للتوافق، وأي عطل تخزين ⇒ الترتيب الافتراضي بلا انهيار', () => {
  const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  const s = mem();
  assert.deepEqual(readOrder(s, 'k', ['old1', 'old2']), ['old1', 'old2']);
  assert.ok(writeOrder(s, 'k', ['b', 'a']));
  assert.deepEqual(readOrder(s, 'k', ['old1']), ['b', 'a']);
  assert.ok(writeOrder(s, 'k', []));                               // إعادة الافتراضي: مصفوفة فارغة تتغلّب على القديم
  assert.deepEqual(readOrder(s, 'k', ['old1']), []);
  assert.ok(clearOrder(s, 'k')); assert.deepEqual(readOrder(s, 'k', null), []);
  s.setItem('k', '{bad json'); assert.deepEqual(readOrder(s, 'k', ['old1']), []);
  s.setItem('k', '{"a":1}'); assert.deepEqual(readOrder(s, 'k', ['old1']), ['old1']);
  const boom = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('x'); } };
  assert.deepEqual(readOrder(boom, 'k', ['old1']), []);
  assert.equal(writeOrder(boom, 'k', ['a']), false); assert.equal(clearOrder(boom, 'k'), false);
  assert.deepEqual(readOrder(null, 'k', null), []);
});

test('الرئيسية: الترتيب محلي فقط (لا Firestore) ووضع الترتيب مطفأ افتراضيًا', () => {
  const src = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const a = src.indexOf('function Launcher('), b = src.indexOf('\n}\n', a);
  const L = src.slice(a, b);
  assert.match(L, /useState\(false\);\s+\/\/ v56\.80 وضع «ترتيب التطبيقات» — مطفأ افتراضيًا/);
  assert.match(L, /mergeOrder\(tileOrder, mine0\.map/);
  assert.doesNotMatch(L, /commitOrg|setDoc|updateDoc|writeOps/);
  const ho = fs.readFileSync(new URL('../home-order.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ho.replace(/\/\*[\s\S]*?\*\//g, ''), /firebase|firestore|import /i);
});
