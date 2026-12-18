// v56.364 — مجموعة المنشآت + تطبيقات لكل منشأة (ent-group.js) — دوال نقية
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import { grpOf, grpOn, grpParse, grpText, grpMenu, appsOffOf, appEntOk, APPS_LOCKED, GRP_MAX } from '../ent-group.js';

test('الافتراضي مطفأ: لا مجموعة ولا تطبيقات مطفأة', () => {
  assert.deepEqual(grpOf({}), { on: false, list: [] }); assert.equal(grpOn(undefined), false);
  assert.deepEqual(appsOffOf({}), []);
  assert.equal(appEntOk([], { id: 'pos' }), true);
});

test('grpOf ينظّف: معرّفات صالحة، بلا تكرار، وأسماء بلا وسوم', () => {
  const g = grpOf({ grpCfg: { on: true, list: [{ id: 'Sister-1', name: '<b>أ</b>' }, { id: 'sister-1' }, { id: 'bad id' }, { id: '../x' }, null, { id: 'two', name: 'ب' }] } });
  assert.equal(g.on, true); assert.deepEqual(g.list, [{ id: 'sister-1', name: 'bأ/b' }, { id: 'two', name: 'ب' }]);
  const many = Array.from({ length: GRP_MAX + 5 }, (_, i) => ({ id: 'e' + i + 'x' }));
  assert.equal(grpOf({ grpCfg: { on: true, list: many } }).list.length, GRP_MAX);
  assert.equal(grpOf({ grpCfg: { on: 'yes' } }).on, false);
});

test('grpParse: سطر لكل منشأة، ويرفض غير الصالح والمكرر والمنشأة نفسها', () => {
  const r = grpParse('north الشركة الشمالية\n\nSOUTH\nnorth مكرر\nbad_id\nself', 'self');
  assert.deepEqual(r.list, [{ id: 'north', name: 'الشركة الشمالية' }, { id: 'south', name: '' }]);
  assert.equal(r.errors.length, 3);
  assert.equal(grpText(r.list), 'north الشركة الشمالية\nsouth');
  assert.deepEqual(grpParse(grpText(r.list), 'self').list, r.list);
});

test('grpMenu: المجموعة تظهر فقط مفعّلة، بلا المنشأة الحالية، ولا تكرار مع منشآت الجهاز', () => {
  const dev = [{ id: 'cur' }, { id: 'north', name: 'قديم' }, { id: 'other' }, { id: 'BAD!' }];
  const org = { grpCfg: { on: true, list: [{ id: 'north', name: 'الشمالية' }, { id: 'cur' }] } };
  const m = grpMenu(org, dev, 'cur');
  assert.deepEqual(m.group, [{ id: 'north', name: 'الشمالية' }]);
  assert.deepEqual(m.device.map(x => x.id), ['other']);
  const off = grpMenu({ grpCfg: { ...org.grpCfg, on: false } }, dev, 'cur');
  assert.deepEqual(off.group, []); assert.deepEqual(off.device.map(x => x.id), ['north', 'other']);
});

test('appsOffOf لا يقبل إطفاء الإعدادات ولا قيمًا غريبة', () => {
  assert.deepEqual(appsOffOf({ appsOff: ['pos', 'brmgmt', 'pos', 1, 'X', 'sales'] }), ['pos', 'sales']);
  assert.ok(APPS_LOCKED.includes('brmgmt'));
});

test('appEntOk: التطبيق الفرعي يتبع سلسلة آبائه، والمقفل يبقى ظاهرًا', () => {
  const ix = { people: { id: 'people' }, hrops: { id: 'hrops', hideOnHome: 'people' }, hrperf: { id: 'hrperf', hideOnHome: 'hrops' }, acct: { id: 'acct' }, treasury: { id: 'treasury', hideOnHome: 'acct' } };
  assert.equal(appEntOk(['people'], ix.hrperf, ix), false);
  assert.equal(appEntOk(['people'], ix.hrops, ix), false);
  assert.equal(appEntOk(['acct'], ix.treasury, ix), false);
  assert.equal(appEntOk(['acct'], ix.hrperf, ix), true);
  assert.equal(appEntOk(['brmgmt'], { id: 'brmgmt' }, ix), true);
});

test('الربط في الواجهة: appCanSee يفحص المنشأة قبل الإضافة اليدوية، والمحدد يعرض المجموعة', () => {
  const s = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  const i = s.indexOf('const appCanSee'); const body = s.slice(i, i + 1400);
  assert.ok(body.indexOf('appEntOk(_appsOff') > 0 && body.indexOf('appEntOk(_appsOff') < body.indexOf('appAllow'));
  assert.ok(/appsSetOn\(org\)/.test(s)); assert.ok(/grpMenu\(org, list, TENANT\.id\)/.test(s));
});

test('سير نشر القواعد: كل منشأة في السجل بحساب خدمتها، ولا يُنشر على مشروع الطيف', () => {
  const y = fs.readFileSync(new URL('../.github/workflows/firestore-rules.yml', import.meta.url), 'utf8');
  assert.ok(y.includes('tenant-rules:') && y.includes('--config firebase.tenant.json'));
  assert.ok(y.includes("format('FIREBASE_SERVICE_ACCOUNT_{0}', matrix.t.key)"));
  assert.ok(y.includes('هو مشروع الطيف'));
  assert.ok(/needs: test\n/.test(y.slice(y.indexOf('tenants-list:'))));
});
