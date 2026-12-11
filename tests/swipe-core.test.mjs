/* v56.125 — منطق السحب للتفعيل/الإلغاء (نقي) + حراسة المصدر: لا تغيير في منطق البطاقات */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { swipeDecision, swipeClamp, isDrag, isToggleAttrs, isOnClass, swipeOn, swipeSet, SWIPE_MIN } from '../swipe-core.js';

test('التفعيل بالسحب نحو نهاية السطر: يمينًا في LTR ويسارًا في RTL، والعتبة 48px', () => {
  assert.equal(swipeDecision(SWIPE_MIN, false, false), 'toggle');
  assert.equal(swipeDecision(SWIPE_MIN - 1, false, false), null);
  assert.equal(swipeDecision(-SWIPE_MIN, false, true), 'toggle');
  assert.equal(swipeDecision(SWIPE_MIN, false, true), null, 'عكس الاتجاه في RTL لا يفعّل');
  assert.equal(swipeDecision(-80, false, false), null);
});
test('الإلغاء بالسحب نحو بداية السطر فقط، والمفعّل لا يُفعَّل ثانية', () => {
  assert.equal(swipeDecision(-SWIPE_MIN, true, false), 'toggle');
  assert.equal(swipeDecision(SWIPE_MIN, true, true), 'toggle');
  assert.equal(swipeDecision(SWIPE_MIN, true, false), null);
  assert.equal(swipeDecision(-SWIPE_MIN, true, true), null);
});
test('السحب الرأسي أو القطري (|dy| ≥ |dx|) تمرير لا تبديل', () => {
  assert.equal(swipeDecision(60, false, false, SWIPE_MIN, 60), null); assert.equal(swipeDecision(60, false, false, SWIPE_MIN, 80), null);
  assert.equal(swipeDecision(60, false, false, SWIPE_MIN, 20), 'toggle');
});
test('قيم غير سليمة لا تُنتج قرارًا', () => {
  for (const v of [NaN, Infinity, undefined, null, '60']) assert.equal(swipeDecision(v, false, false), v === '60' ? null : null);
  assert.equal(swipeClamp(NaN, false, false), 0);
});
test('القصّ: نحو الهدف فقط وبحدٍّ أقصى 72px', () => {
  assert.equal(swipeClamp(200, false, false), 72); assert.equal(swipeClamp(-30, false, false), 0);
  assert.equal(swipeClamp(-200, false, true), -72); assert.equal(swipeClamp(30, false, true), 0);
  assert.equal(swipeClamp(-200, true, false), -72); assert.equal(swipeClamp(30, true, false), 0);
});
test('النقرة ليست سحبًا (≤6px)', () => { assert.equal(isDrag(6), false); assert.equal(isDrag(-7), true); assert.equal(isDrag(NaN), false); });
test('اكتشاف أزرار التبديل بسمة data-…-toggle وحالة «مفعّل» بصنف gh', () => {
  assert.equal(isToggleAttrs(['class', 'data-lrcfg-toggle']), true);
  assert.equal(isToggleAttrs(['data-toggle-x', 'class']), false);
  assert.equal(isToggleAttrs(['data-mtl-swipe']), false);
  assert.equal(isOnClass('btn sm gh'), true); assert.equal(isOnClass('btn sm pri'), false); assert.equal(isOnClass('ghost'), false);
});
test('التفضيل محلي لهذا الجهاز ومُطفأ افتراضيًا، وعطب التخزين لا يكسر', () => {
  const m = new Map(), st = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
  assert.equal(swipeOn(st), false); swipeSet(st, true); assert.equal(swipeOn(st), true); swipeSet(st, false); assert.equal(swipeOn(st), false);
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(swipeOn(bad), false); assert.doesNotThrow(() => swipeSet(bad, true));
});
test('حراسة المصدر: السحب يستدعي click() الزر نفسه ولا يلمس منطق البطاقات ولا يكتب بيانات', () => {
  const l = fs.readFileSync('mods/admin/SwipeLayer.jsx', 'utf8'), m = fs.readFileSync('mods/admin/MaintLayout.jsx', 'utf8');
  assert.match(l, /s\.b\.click\(\)/); assert.doesNotMatch(l, /commitOrg|firebase|setDoc|fetch\(/);
  assert.match(m, /<SwipeLayer enabled=\{swipe\}>/); assert.match(m, /swipeOn\(window\.localStorage\)/);
  const sm = fs.readFileSync('mods/admin/SystemMaintenance.jsx', 'utf8'); assert.doesNotMatch(sm, /swipe/i, 'البطاقات نفسها لم تُمس');
});
