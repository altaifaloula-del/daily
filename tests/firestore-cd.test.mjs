/* فصل CI عن CD لقواعد Firestore (تفويض المالك 2026-12-05).
   اختبارات محلية بلا اتصال بالإنتاج: منطق المقارنة، وبنية سير العمل (نصيًا)، ومحاكاة مرشّح المسارات.
   تنبيه: هذه الاختبارات لا تُثبت فعالية حماية البيئة على GitHub (إعداد يدوي للمالك) ولا قراءة الحالة المنشورة فعليًا (تحتاج الإنتاج). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normRules, rulesHash, normIndexes, indexesHash, decide, verifyAfter } from '../scripts/firestore-cd.mjs';

const rd = (p) => fs.readFileSync(p, 'utf8');
const strip = (s) => s.replace(/^\s*#.*$/gm, '');            // بلا تعليقات YAML
const RULES = rd('firestore.rules'), IDX = rd('firestore.indexes.json');

/* ---------- 1) منطق المقارنة ---------- */
test('تطبيع القواعد: نهايات الأسطر والمسافات الذيلية والأسطر الفارغة لا تغيّر البصمة، والتغيير الحقيقي يغيّرها', () => {
  const a = 'rules_version = \'2\';\nservice cloud.firestore {\n}\n';
  assert.equal(rulesHash(a), rulesHash(a.replace(/\n/g, '\r\n')));
  assert.equal(rulesHash(a), rulesHash(a.replace('{\n', '{   \n') + '\n\n'));
  assert.notEqual(rulesHash(a), rulesHash(a.replace('service', 'service  x')));
  assert.notEqual(rulesHash(a), rulesHash(a.replace('{\n}', '{ allow read; }')));
  assert.ok(normRules('x').endsWith('\n'));
});

test('تطبيع الفهارس: ترتيب الفهارس وحقول الخادم لا يهمان، وترتيب حقول الفهرس الواحد يهم', () => {
  const j = JSON.parse(IDX);
  assert.ok(j.indexes.length > 3);
  const shuffled = { ...j, indexes: [...j.indexes].reverse().map(i => ({ ...i, name: 'projects/x/databases/(default)/collectionGroups/c/indexes/' + Math.random(), state: 'READY' })) };
  assert.equal(indexesHash(j), indexesHash(shuffled));
  const swapped = JSON.parse(IDX); const i0 = swapped.indexes.find(i => i.fields.length > 1); i0.fields.reverse();
  assert.notEqual(indexesHash(j), indexesHash(swapped));
  const added = JSON.parse(IDX); added.indexes.push({ collectionGroup: 'zz', queryScope: 'COLLECTION', fields: [{ fieldPath: 'a', order: 'ASCENDING' }] });
  assert.notEqual(indexesHash(j), indexesHash(added));
  assert.deepEqual(normIndexes(IDX), normIndexes(j));
});

test('قرار النشر: التطابق = لا نشر؛ تغيير القواعد وحدها أو الفهارس وحدها أو كليهما = نشر ما تغيّر فقط', () => {
  const same = decide({ localRules: RULES, deployedRules: RULES.replace(/\n/g, '\r\n'), localIndexes: IDX, deployedIndexes: JSON.stringify(JSON.parse(IDX)) });
  assert.equal(same.deploy, false); assert.equal(same.only, '');
  const r = decide({ localRules: RULES + '\n// تعديل', deployedRules: RULES, localIndexes: IDX, deployedIndexes: IDX });
  assert.deepEqual([r.deploy, r.rulesChanged, r.indexesChanged, r.only], [true, true, false, 'firestore:rules']);
  const added = JSON.parse(IDX); added.indexes.push({ collectionGroup: 'zz', queryScope: 'COLLECTION', fields: [{ fieldPath: 'a', order: 'ASCENDING' }] });
  const i = decide({ localRules: RULES, deployedRules: RULES, localIndexes: JSON.stringify(added), deployedIndexes: IDX });
  assert.deepEqual([i.deploy, i.rulesChanged, i.indexesChanged, i.only], [true, false, true, 'firestore:indexes']);
  const both = decide({ localRules: RULES + 'x', deployedRules: RULES, localIndexes: JSON.stringify(added), deployedIndexes: IDX });
  assert.equal(both.only, 'firestore:rules,firestore:indexes');
});

test('التحقق بعد النشر: التطابق ينجح، وعدم التطابق يُفشل ويسمّي الجزء', () => {
  const plan = decide({ localRules: RULES + 'x', deployedRules: RULES, localIndexes: IDX, deployedIndexes: IDX });
  assert.deepEqual(verifyAfter(plan, { localRules: RULES + 'x', afterRules: RULES + 'x', localIndexes: IDX, afterIndexes: IDX }), { ok: true, bad: [] });
  assert.deepEqual(verifyAfter(plan, { localRules: RULES + 'x', afterRules: RULES, localIndexes: IDX, afterIndexes: IDX }), { ok: false, bad: ['rules'] });
});

/* ---------- 2) بنية سير العمل (نصيًا) ---------- */
const jobs = (src) => { const body = src.slice(src.indexOf('\njobs:') + 6); const parts = body.split(/\n  ([a-z][\w-]*):\n/); const out = {}; for (let i = 1; i < parts.length; i += 2) out[parts[i]] = parts[i + 1]; return out; };
const CD = strip(rd('.github/workflows/firestore-rules.yml'));
const DEP = strip(rd('.github/workflows/deploy.yml'));
const cdJobs = jobs(CD), depJobs = jobs(DEP);

test('CD: مشغّلاته push إلى main (بمسارات القواعد والفهارس فقط) ويدويًا — لا pull_request ولا tests/**', () => {
  const on = CD.slice(CD.indexOf('\non:'), CD.indexOf('\npermissions:'));
  assert.ok(!/pull_request/.test(on));
  const paths = (on.match(/paths:\s*\[(.*?)\]/s) || [])[1].split(',').map(x => x.trim().replace(/['"]/g, ''));
  assert.deepEqual(paths, ['firestore.rules', 'firestore.indexes.json', 'firebase.json']);
  assert.ok(!paths.some(p => p.startsWith('tests')));
  assert.match(on, /branches:\s*\[main\]/);
  assert.match(on, /workflow_dispatch/);
});

/** محاكاة مرشّح المسارات (glob بسيط كما في GitHub: * داخل مجلد، ** عبر المجلدات) */
const globRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
const triggers = (paths, changed) => changed.some(f => paths.some(g => globRe(g).test(f)));
test('محاكاة المرشّح: تعديل اختبار أو واجهة لا يشغّل CD؛ تعديل القواعد أو الفهارس يشغّله', () => {
  const P = ['firestore.rules', 'firestore.indexes.json', 'firebase.json'];
  assert.equal(triggers(P, ['tests/ui/ui.test.mjs']), false);
  assert.equal(triggers(P, ['tests/rules.test.mjs', 'tests/helpers/x.mjs']), false);
  assert.equal(triggers(P, ['App.jsx', 'mods/acct/Accounting.jsx', 'styles.js']), false);
  assert.equal(triggers(P, ['firestore.rules']), true);
  assert.equal(triggers(P, ['README.md', 'firestore.indexes.json']), true);
  assert.equal(triggers(P, ['firestore.tenant.rules']), false, 'القواعد المولَّدة للمستأجرين لا تُنشر من هنا');
});

test('CD: وظيفة الاختبار بلا أسرار ولا بيئة ولا نشر؛ والصلاحيات الافتراضية فارغة', () => {
  assert.match(CD, /\npermissions: \{\}/);
  const t = cdJobs.test;
  assert.ok(t && !/secrets\./.test(t) && !/environment:/.test(t) && !/firebase deploy/.test(t) && !/id-token|pages:|contents: write/.test(t));
  assert.match(t, /contents: read/);
  assert.match(t, /npm run test:rules/);
});

test('CD: وظيفة النشر مستقلة: تحتاج test، ومتغير FIRESTORE_CD_ENABLED، وبيئة production-firebase، بلا --force ولا continue-on-error، وتنشر ما تغيّر فقط', () => {
  const r = cdJobs.rules;
  assert.ok(r);
  assert.match(r, /needs: test/);
  assert.match(r, /if: vars\.FIRESTORE_CD_ENABLED == 'true'/);
  assert.match(r, /environment: production-firebase/);
  assert.match(r, /contents: read/);
  assert.ok(!/--force/.test(CD) && !/continue-on-error/.test(CD));
  assert.match(r, /deploy --only "\$ONLY"/);
  assert.match(r, /firestore-cd\.mjs decide/);
  assert.match(r, /firestore-cd\.mjs verify/);
  assert.match(r, /steps\.plan\.outputs\.deploy == 'true'/);
  assert.match(r, /exit 1/, 'غياب السر يُفشل ولا يُتخطى بصمت');
});

test('deploy.yml: الصلاحيات الافتراضية قراءة فقط؛ pages/id-token في وظيفة النشر وحدها؛ النشر من push/dispatch على main فقط', () => {
  const head = DEP.slice(0, DEP.indexOf('\njobs:'));
  assert.match(head, /\npermissions:\n  contents: read\n/);
  assert.ok(!/pages: write|id-token: write/.test(head));
  for (const name of ['rules-tests', 'ui-tests', 'build']) assert.ok(!/pages: write|id-token: write/.test(depJobs[name]), name);
  assert.match(depJobs.deploy, /pages: write/); assert.match(depJobs.deploy, /id-token: write/);
  assert.match(depJobs.deploy, /if: \(github\.event_name == 'push' \|\| github\.event_name == 'workflow_dispatch'\) && github\.ref == 'refs\/heads\/main'/);
});

test('deploy.yml: مهام الاختبار بلا أسرار؛ وبناء الطلبات (pull_request) بلا أسرار', () => {
  assert.ok(!/secrets\./.test(depJobs['rules-tests']) && !/secrets\./.test(depJobs['ui-tests']));
  const b = depJobs.build;
  const pr = b.slice(b.indexOf("name: بناء الواجهة (طلب — بلا أسرار)"), b.indexOf('- name: بناء الواجهة\n'));
  assert.match(pr, /if: github\.event_name == 'pull_request'/);
  assert.ok(!/secrets\./.test(pr));
  const prod = b.slice(b.indexOf('- name: بناء الواجهة\n'));
  assert.match(prod, /if: github\.event_name != 'pull_request'/);
});

test('لا pull_request_target في أي سير عمل، ولا سير عمل نشر إنتاجي يُشغَّل من طلب', () => {
  for (const f of fs.readdirSync('.github/workflows').filter(x => x.endsWith('.yml'))) assert.ok(!/pull_request_target/.test(strip(rd('.github/workflows/' + f))), f);
  assert.ok(!/firebase deploy/.test(DEP));
});
