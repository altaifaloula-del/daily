/* نموذج أولي «واجهة العمل v2» (shell-proto-87) — اختبارات المنطق النقي (ui-shell.js) وحراسة التوافق الرجعي في الكود */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellOn, shellHub, supInvState, supInvStepsOf, applySearch, filterMatch, facetMatch, normQ, groupRows, pageOf, favKey, readFavs, writeFavs, addFav, delFav, favState, chatterOf, attachmentsOf, initials } from '../ui-shell.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('المفتاح: مطفأ افتراضيًا ولا يُفعّله إلا true صريح، ومركز المشتريات وحده', () => {
  for (const o of [null, undefined, {}, { uiShell: {} }, { uiShell: { v2: 'true' } }, { uiShell: { v2: 1 } }, { uiShell: { on: true } }, { uiShell: true }]) assert.equal(shellOn(o), false, JSON.stringify(o));
  assert.equal(shellOn({ uiShell: { v2: true } }), true);
  const on = { uiShell: { v2: true } };
  assert.equal(shellHub(on, 'purchasing'), true); assert.equal(shellHub(on, 'finhub'), false); assert.equal(shellHub(on, 'constructor'), false); assert.equal(shellHub({}, 'purchasing'), false);
});

test('حالة فاتورة المورد مشتقة من المتبقي والمسدد والاستحقاق — لا حالة جديدة', () => {
  const td = '2026-11-30';
  assert.equal(supInvState({ dueDate: '2026-12-05' }, 100, 0, td), 'open');
  assert.equal(supInvState({ dueDate: '2026-12-05' }, 60, 40, td), 'partial');
  assert.equal(supInvState({ dueDate: '2026-11-01' }, 60, 40, td), 'overdue');
  assert.equal(supInvState({ dueDate: '2026-11-01' }, 0.004, 100, td), 'paid', 'أقل من هللة = مسددة');
  assert.equal(supInvState({ dueDate: td }, 10, 0, td), 'open', 'يوم الاستحقاق نفسه ليس متأخرًا');
  const a = supInvStepsOf({ dueDate: '2026-11-01' }, 60, 40, td);
  assert.equal(a.late, true); assert.deepEqual(a.steps.map(s => s.id), ['posted', 'partial', 'paid']); assert.equal(a.steps.find(s => s.cur).id, 'partial');
  const b = supInvStepsOf({ dueDate: '2026-11-01' }, 100, 0, td); assert.equal(b.steps.find(s => s.cur).id, 'posted'); assert.equal(b.late, true);
  const c = supInvStepsOf({}, 0, 100, td); assert.equal(c.steps.find(s => s.cur).id, 'paid'); assert.ok(c.steps.filter(s => s.done).length === 2);
});

test('البحث: نص بحقول، ومرشحات «أو» داخل المجموعة و«و» بينها، وتطبيع العربية والأرقام', () => {
  const rows = [{ n: 'INV-1', s: 'شركة الخضار', st: 'open', c: 'pur' }, { n: 'INV-2', s: 'مؤسسة اللحوم', st: 'overdue', c: 'exp' }, { n: 'INV-3', s: 'مخابز الصباح', st: 'paid', c: 'pur' }];
  const defs = { fields: { no: r => r.n, sup: r => r.s }, filters: [{ id: 'o', grp: 'st', test: r => r.st === 'open' }, { id: 'l', grp: 'st', test: r => r.st === 'overdue' }, { id: 'p', grp: 'c', test: r => r.c === 'pur' }] };
  assert.equal(applySearch(rows, { flt: ['o', 'l'] }, defs).length, 2);
  assert.equal(applySearch(rows, { flt: ['o', 'l', 'p'] }, defs).length, 1);
  assert.equal(applySearch(rows, { facets: [{ f: 'sup', v: 'الخضار' }] }, defs).length, 1);
  assert.equal(applySearch(rows, { facets: [{ f: 'no', v: 'الخضار' }] }, defs).length, 0, 'الحقل المحدد فقط');
  assert.equal(applySearch(rows, { facets: [{ f: 'any', v: 'inv-' }] }, defs).length, 3);
  assert.equal(normQ('مؤسَّسة أحمد ٣'), 'مؤسسه احمد 3');
  assert.equal(facetMatch({ s: 'الإمارات' }, { f: 'sup', v: 'الامارات' }, defs.fields), true);
  assert.equal(filterMatch({}, ['x'], [{ id: 'x', test: () => { throw new Error('boom'); } }]), false, 'مرشح يرمي = لا يطابق');
});

test('التجميع والترقيم', () => {
  const g = groupRows([{ k: 'b' }, { k: 'a' }, { k: 'b' }], r => ({ k: r.k, ar: r.k }), ['a', 'b']);
  assert.deepEqual(g.map(x => [x.k, x.rows.length]), [['a', 1], ['b', 2]]);
  assert.deepEqual(pageOf(230, 0, 80), { offset: 0, limit: 80, from: 1, to: 80, total: 230, prev: null, next: 80 });
  assert.deepEqual(pageOf(230, 160, 80), { offset: 160, limit: 80, from: 161, to: 230, total: 230, prev: 80, next: null });
  assert.equal(pageOf(10, 500, 80).offset, 0, 'إزاحة خارج المدى تُصحَّح'); assert.equal(pageOf(0, 0, 80).from, 0);
});

test('المفضلات: على الجهاز، تنقية المحتوى، واحدة افتراضية، وحد أعلى', () => {
  const mem = {}; const ls = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const defs = { fields: { sup: () => '' }, filters: [{ id: 'open' }], groups: [{ id: 'sup' }] };
  const key = favKey('u1<script>', 'supinv'); assert.equal(key, 'mizan:shellFav:u1script:supinv');
  let L = addFav([], 'متأخرة', { facets: [{ f: 'sup', v: ' الخضار ' }, { f: 'evil', v: 'x' }], flt: ['open', 'hack'], gb: 'nope' }, defs, true);
  assert.deepEqual(L[0].st, { facets: [{ f: 'sup', v: 'الخضار' }], flt: ['open'], gb: '' });
  L = addFav(L, 'ثانية', { gb: 'sup' }, defs, true); assert.equal(L.filter(f => f.def).length, 1); assert.equal(favState(L, defs).gb, 'sup');
  assert.ok(writeFavs(ls, key, L)); assert.equal(readFavs(ls, key, defs).length, 2);
  assert.equal(delFav(L, 'ثانية').length, 1);
  mem[key] = '{bad json'; assert.deepEqual(readFavs(ls, key, defs), []);
  let M = []; for (let i = 0; i < 30; i++) M = addFav(M, 'f' + i, {}, defs); assert.equal(M.length, 20);
});

test('سجل النشاط: من السجل وسجل التدقيق القائم، الأحدث أولًا، وبلا تكرار للإنشاء', () => {
  const inv = { id: 'v1', by: 'منى', createdAt: '2026-11-01T09:00:00', payments: [{ amount: 100, by: 'ليلى', at: '2026-11-03T10:00:00', ref: 'TRF-1' }], docId: 'd1' };
  const audit = [{ id: 'a', targetId: 'v1', actionType: 'update', title: 'راجع', userName: 'سارة', timestamp: '2026-11-02T10:00:00', verified: true }, { id: 'z', targetId: 'v9', title: 'غيره' }];
  const L = chatterOf(inv, audit, n => n.toFixed(2));
  assert.deepEqual(L.map(e => e.k), ['p0', 'aa', 'cr']); assert.equal(L[0].ar, 'سدّد 100.00 — مرجع TRF-1');
  const L2 = chatterOf(inv, [...audit, { id: 'c', targetId: 'v1', actionType: 'create', title: 'سجّل', timestamp: '2026-11-01T09:00:01' }]);
  assert.equal(L2.some(e => e.k === 'cr'), false, 'الإنشاء من سجل التدقيق وحده');
  assert.equal(chatterOf({ id: 'c1', source: 'closing', date: '2026-11-01' }, []).length, 1);
  assert.deepEqual(chatterOf(null, audit), []);
  assert.equal(attachmentsOf(inv).length, 1); assert.equal(attachmentsOf({}).length, 0);
  assert.equal(initials('سارة محمد العلي'), 'سا'); assert.equal(initials('Laila Omar'), 'LO'); assert.equal(initials(''), '•');
});

test('حراسة الكود: المفتاح يحرس كل نقطة دخول، ولا مجموعة بيانات ولا قاعدة جديدة', () => {
  const app = rd('App.jsx');
  assert.match(app, /if \(shellHub\(rest\.org, hubId\)\) return <ShellHubL/, 'Hub يرسم الإطار الجديد بالمفتاح فقط');
  const sup = rd('mods/inv/Suppliers.jsx');
  assert.match(sup, /\{!shell && <div className="abar">/); assert.match(sup, /\{tab === 'inv' && !shell && \(/); assert.match(sup, /\{shell && tab === 'inv' && <SupInvApp/);
  assert.match(sup, /const tab = \(shell && shell\.tab\) \|\| tab0/);
  for (const f of ['ui-shell.js', 'mods/shell/ShellV2.jsx', 'mods/shell/SupInvApp.jsx', 'mods/shell/ShellHub.jsx', 'mods/ui/InfoTip.jsx']) {
    const s = rd(f); assert.doesNotMatch(s, /\bcommit(Org)?\(|collection\(|setDoc\(|addDoc\(|fetch\(/, f + ': لا كتابة ولا قراءة خادم');
    assert.doesNotMatch(s, /#[0-9A-Fa-f]{6}\b/, f + ': لا لون مكتوب يدويًا');
    assert.doesNotMatch(s, /odoo/i, f + ': لا اسم لمنتج آخر');
  }
  for (const r of ['firestore.rules', 'firestore.tenant.rules']) assert.doesNotMatch(rd(r), /uiShell/, r);
  const css = rd('styles.js').slice(rd('styles.js').indexOf('shell-proto-87'));
  assert.doesNotMatch(css, /(?<!var\(--mithqal-[a-z-]+,)#[0-9A-Fa-f]{6}\b/, 'CSS: الرموز فقط (البديل الرسمي داخل var() وحده)');
});
