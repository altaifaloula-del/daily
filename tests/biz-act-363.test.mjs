/* v56.363 — نشاط لكل فرع (org.actCfg.on، مطفأ افتراضيًا). المرحلتان 1 و2: عرض فقط. بيانات اصطناعية. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { actOn, actSet, brAct, brActRaw, isRetailBr, scopeAct, actCounts, actDir, actDirBranch, actText, actUndo, actPlain, actHas, ACT_WORDS, ACT_MARK, ACT_TPL } from '../biz-act.js';
import { buildEngine } from './build-engine.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let E;
before(async () => { E = await buildEngine(); });

const BR = [{ id: 'b1', name: 'المثال الشمال', isActive: true }, { id: 'b2', name: 'المثال الجنوب', isActive: true, act: 'retail' }, { id: 'b3', name: 'موقوف', isActive: false, act: 'retail' }];
const OFF = { branches: BR };
const ON = { branches: BR, actCfg: { on: true } };

test('المفتاح مطفأ افتراضيًا ولا يُفعَّل إلا بـ true صريحة، والكتابة لا تمس باقي actCfg', () => {
  assert.equal(actOn({}), false); assert.equal(actOn(null), false); assert.equal(actOn({ actCfg: { on: 'true' } }), false); assert.equal(actOn({ actCfg: [] }), false);
  assert.equal(actOn(ON), true);
  assert.deepEqual(actSet({ actCfg: { x: 1 } }, true).actCfg, { x: 1, on: true });
  assert.deepEqual(actSet(ON, false).actCfg, { on: false });
});
test('مُطفأ ⇒ كل فرع «مطعم أو مقهى» حتى لو حُفظ له «تجزئة»', () => {
  assert.equal(brAct(OFF, 'b2'), 'food'); assert.equal(isRetailBr(OFF, 'b2'), false); assert.equal(scopeAct(OFF, []), 'food');
});
test('مُفعَّل: الفرع بلا نشاط = مطعم، و«retail» صراحةً فقط = تجزئة، والقيم الغريبة = مطعم', () => {
  assert.equal(brAct(ON, 'b1'), 'food'); assert.equal(brAct(ON, 'b2'), 'retail'); assert.equal(brAct(ON, 'nope'), 'food'); assert.equal(brAct(ON, ''), 'food');
  assert.equal(brActRaw({ act: 'RETAIL' }), 'food'); assert.equal(brActRaw({ act: 'x' }), 'food'); assert.equal(brActRaw(null), 'food');
  assert.ok(ACT_TPL.food && ACT_TPL.retail);
});
test('نشاط النطاق: فروع محددة، أو كل الفروع النشطة (الموقوف لا يُحسب)', () => {
  assert.equal(scopeAct(ON, ['b2']), 'retail'); assert.equal(scopeAct(ON, ['b2', 'b3']), 'retail'); assert.equal(scopeAct(ON, ['b1', 'b2']), 'mixed');
  assert.equal(scopeAct(ON, []), 'mixed'); assert.equal(scopeAct(ON, ['b1']), 'food'); assert.equal(scopeAct({ actCfg: { on: true }, branches: [] }, []), 'food');
  assert.equal(scopeAct({ ...ON, branches: [BR[1], BR[2]] }, []), 'retail');
  assert.deepEqual(actCounts(ON), { food: 1, retail: 2 });
});
test('دليل أجهزة الفروع: الشكل القديم حرفيًا وهو مطفأ، ويحمل المفتاح ونشاط فرع التجزئة وحده حين يُفعَّل', () => {
  assert.deepEqual(actDir(OFF), {}); assert.deepEqual(actDirBranch(OFF, BR[1]), {});
  assert.deepEqual(actDir(ON), { actCfg: { on: true } }); assert.deepEqual(actDirBranch(ON, BR[1]), { act: 'retail' }); assert.deepEqual(actDirBranch(ON, BR[0]), {});
  const d0 = E.dirOf({ branches: BR.map(({ act, ...b }) => b) }), d1 = E.dirOf(OFF);
  assert.deepEqual(d1, d0, 'مُطفأ: حقل الفرع المحفوظ لا يغيّر الدليل إطلاقًا');
  assert.equal('actCfg' in d1, false);
  const d2 = E.dirOf(ON);
  assert.deepEqual(d2.actCfg, { on: true }); assert.equal(d2.branches.find(b => b.id === 'b2').act, 'retail'); assert.equal('act' in d2.branches.find(b => b.id === 'b1'), false);
  assert.equal(brAct(d2, 'b2'), 'retail', 'جهاز الفرع يقرأ نشاطه من الدليل');
});
test('نشاط نطاق المستخدم: المركز ⇒ كل الفروع، والفرع ⇒ فروعه', () => {
  const central = Object.keys(E.ROLES).find(k => E.ROLES[k].scope === 'all'), local = Object.keys(E.ROLES).find(k => E.ROLES[k].scope !== 'all');
  assert.equal(E.actScopeOf(ON, { role: central }), 'mixed');
  assert.equal(E.actScopeOf(ON, { role: local, branchId: 'b2' }), 'retail');
  assert.equal(E.actScopeOf(ON, { role: local, branchId: 'b1' }), 'food');
  assert.equal(E.actScopeOf(OFF, { role: local, branchId: 'b2' }), 'food');
  assert.equal(E.actScopeOf(null, null), 'food');
});
test('المصطلحات: «تكلفة الطعام» ⇒ «تكلفة البضاعة» بعلامة خفية، ولا تمس «جودة الطعام» ولا الأسماء', () => {
  assert.equal(actText('تكلفة الطعام %'), 'تكلفة البضاعة' + ACT_MARK + ' %');
  assert.equal(actText('التكلفة الأولية (طعام + عمالة)'), 'التكلفة الأولية (بضاعة + عمالة' + ACT_MARK + ')');
  assert.equal(actText('جودة الطعام'), 'جودة الطعام'); assert.equal(actText('حرارة الطعام'), 'حرارة الطعام'); assert.equal(actText('مطعم الواحة'), 'مطعم الواحة');
  assert.equal(actPlain(actText('تكلفة الطعام %')), 'تكلفة البضاعة %'); assert.equal(actPlain('بلا علامة'), 'بلا علامة');
  assert.equal(actText(''), ''); assert.equal(actText(null), null); assert.equal(actHas(5), false);
});
test('المصطلحات: متكررة بأمان، والعكس يعيد الأصل حرفيًا، و«تكلفة البضاعة» الأصلية بلا علامة لا تُمس', () => {
  const S = ['تكلفة الطعام', 'نِسَب تكلفة الطعام والعمالة — من أرقامك', 'صافي المبيعات − الطعام − العمالة', 'الطعام %', 'المبيعات · الطعام: 32%', 'التكلفة الأساسية (طعام+عمالة)'];
  for (const s of S) { const v = actText(s); assert.notEqual(v, s, s); assert.equal(actText(v), v, 'مرة ثانية = مرة'); assert.equal(actUndo(v), s, 'العكس: ' + s); assert.equal(/طعام/.test(v), false, v); }
  assert.equal(actUndo('تكلفة البضاعة المباعة'), 'تكلفة البضاعة المباعة');
  for (const [a, b] of ACT_WORDS) { assert.ok(a && b && a !== b); assert.equal(actHas(b), false, 'البديل لا يُستبدل ثانيةً: ' + b); }
});
test('التوصيل في الواجهة: الشاشات تقرأ نشاط الفرع، والمترجم بعد المصطلحات، وبطاقة الإعداد مع المجالات', () => {
  const app = rd('App.jsx');
  assert.ok(app.indexOf('domAct(actWords)') > 0 && app.indexOf('domAct(actWords)') < app.indexOf("domI18n(lang === 'en')"), 'المصطلحات تُطفأ قبل المترجم');
  assert.match(app, /lang !== 'en' && actScopeOf\(org, me\) === 'retail'/);
  const pos = rd('mods/pos/PosApp.jsx');
  assert.match(pos, /const retailBr = !!br && isRetailBr\(org, br\.id\) && !\(\(ops\.posTabs/);
  assert.match(pos, /const tables = br && !retailBr \? posTables/); assert.match(pos, /const kds = kdsOn\(org\) && !retailBr/);
  assert.match(rd('mods/closing/ClosingForm.jsx'), /const hideDlv = !dlvShow && isRetailBr\(org, f\.branchId\) && !\(totalDelivery > 0\) && !\(f\.deliverySales \|\| \[\]\)\.some\(d => d\.custom \|\| Number\(d\.orderCount\) > 0\)/);
  const be = rd('mods/acct/BreakEven.jsx'); assert.match(be, /const rt = actScopeOf\(org, me\) === 'retail'/); assert.match(be, /!rt && foodPct > 35/); assert.match(be, /color=\{rt \? NEU : primePct <= 60/);
  assert.match(rd('mods/acct/CfoDash.jsx'), /b\.foodPct > 35 && !isRetailBr\(org, b\.id\)/);
  assert.match(app, /const v = actPlain\(x\.nodeValue\)/, 'المطبوع من الشاشة بلا العلامة الخفية');
  assert.match(rd('mods/inv/Inventory.jsx'), /const invRetail = actScopeOf\(org, me\) === 'retail'/);
  assert.match(rd('mods/admin/Admin.jsx'), /<ActCard org=\{org\}/); assert.match(rd('mods/admin/BranchForm.jsx'), /actOn\(org\) && <Field label="نشاط الفرع الرئيسي"/);
});
