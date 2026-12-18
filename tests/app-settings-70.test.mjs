/**
 * v56.70 — «إعدادات التطبيق»: السجلّ الموحّد (ترتيب الأقسام، صلاحية التعديل، وسم التدقيق) وبنود الدفعة الأولى
 * (نقطة البيع، الإغلاق اليومي، المالية والمحاسبة) تقرأ وتكتب مفاتيح المنشأة نفسها التي تستعملها شاشاتها القائمة. كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, 'tests', '.cache');
let E;
before(async () => {
  fs.mkdirSync(cache, { recursive: true });
  const tag = process.pid + '-' + Math.random().toString(36).slice(2, 8);
  const entry = path.join(cache, 'Aps-' + tag + '.jsx'), out = path.join(cache, 'aps-' + tag + '.mjs');
  fs.writeFileSync(entry, "export * from '../../settings-registry.js';\nimport '../../mods/admin/AppSettings.jsx';\n"
    + "export { emptyOrg, ROLES, budVOn, chqOn, ppOn } from '../../App.jsx';\n");
  await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error',
    loader: { '.js': 'jsx' }, define: { 'import.meta.env': '{}' }, jsx: 'automatic',
    external: ['react', 'react-dom', 'react-dom/*', 'lucide-react', 'recharts', 'firebase/*'] });
  try { E = await import(out); } finally { for (const f of [entry, out]) { try { fs.unlinkSync(f); } catch { } } }
});

test('المفتاح مطفأ افتراضيًا: منشأة جديدة أو قديمة بلا المفتاح ⇒ لا زر، والتفعيل بـ on === true فقط', () => {
  assert.equal(E.apsOn(E.emptyOrg({ name: 'منشأة تجريبية' })), false);
  assert.equal(E.apsOn({}), false); assert.equal(E.apsOn(null), false);
  assert.equal(E.apsOn({ appSettingsUi: { on: 'true' } }), false); assert.equal(E.apsOn({ appSettingsUi: { on: false } }), false);
  assert.equal(E.apsOn({ appSettingsUi: { on: true, at: '2026-11-28T10:00:00Z' } }), true);
});

test('صلاحية التعديل: مسؤول النظام (system_admin) وحده — قرار المالك؛ الإدارة العليا وغيرها للاطلاع فقط — بلا تغيير في ROLES', () => {
  const adm = Object.keys(E.ROLES).filter(r => E.apsCanEdit({ role: r }, E.ROLES)).sort();
  assert.deepEqual(adm, ['system_admin']);
  assert.equal(E.apsCanEdit({ role: 'general_management' }, E.ROLES), false, 'الإدارة العليا للاطلاع فقط');
  for (const r of ['accountant', 'finance_department', 'branch_manager', 'cashier', 'cost_controller']) assert.equal(E.apsCanEdit({ role: r }, E.ROLES), false, r);
  assert.equal(E.apsCanEdit(null, E.ROLES), false); assert.equal(E.apsCanEdit({ role: 'غير موجود' }, E.ROLES), false);
});

test('ترتيب الأقسام ثابت، والقسم بلا بنود لا يُعرض، وترتيب البنود كما سُجّلت', () => {
  assert.deepEqual(E.APS_SECTIONS.map(s => s.ar), ['عام', 'الترقيم', 'الحسابات الافتراضية', 'الاعتمادات', 'الطباعة', 'التنبيهات', 'متقدم']);
  const it = (key, section) => ({ key, section, type: 'link', ar: 'بند', en: 'Item', help: 'شرح', go: () => { } });
  const g = E.apsGroup([it('z', 'advanced'), it('a', 'alerts'), it('b', 'general'), it('c', 'advanced'), it('x', 'غير معروف')]);
  assert.deepEqual(g.map(s => s.id), ['general', 'alerts', 'advanced']);
  assert.deepEqual(g[2].items.map(x => x.key), ['z', 'c']);
  assert.deepEqual(E.apsGroup([]), []);
  assert.deepEqual(E.appSettingsOf('لا-تطبيق'), []);
});

test('التسجيل يرفض البند الناقص والمكرر والنوع والقسم المجهولين وإطفاء قيد مسؤول النظام', () => {
  const ok = { key: 'k1', type: 'toggle', section: 'general', ar: 'بند', en: 'Item', help: 'شرح', get: () => false, flip: async () => true };
  assert.equal(E.apsItemErr(ok), '');
  assert.match(E.apsItemErr({ ...ok, type: 'select' }), /نوع البند/);
  assert.match(E.apsItemErr({ ...ok, section: 'misc' }), /قسم غير معروف/);
  assert.match(E.apsItemErr({ ...ok, help: '' }), /الشرح مطلوب/);
  assert.match(E.apsItemErr({ ...ok, editAdminOnly: false }), /لمسؤول النظام/);
  assert.match(E.apsItemErr({ ...ok, flip: undefined }), /قراءة وكتابة/);
  assert.match(E.apsItemErr({ ...ok, type: 'card' }), /مكوّنًا قائمًا/);
  assert.throws(() => E.registerAppSettings('t1', [ok, ok]), /مفتاح مكرر/);
  assert.throws(() => E.registerAppSettings('T 1', [ok]), /معرّف تطبيق/);
  assert.equal(E.registerAppSettings('t1', [ok]), 1); assert.equal(E.appSettingsOf('t1')[0].editAdminOnly, true);
});

test('وسم التدقيق: app_settings:<التطبيق>، والمعرّف = المفتاح، والعنوان «قبل ← بعد»', () => {
  assert.deepEqual(E.apsAudit('acct', 'budgetV', { actionType: 'settings', targetType: 'system_settings', title: 'س' }),
    { actionType: 'settings', targetType: 'app_settings:acct', targetId: 'budgetV', title: 'س', details: 'من إعدادات التطبيق' });
  assert.equal(E.apsAudit('pos', 'posGl', { targetId: 'posGl.notes', details: 'د' }).targetId, 'posGl.notes', 'معرّف الشاشة الأصلية يبقى');
  assert.equal(E.apsAudit('pos', 'posGl', { details: 'د' }).details, 'د · من إعدادات التطبيق');
  assert.equal(E.apsAudit('pos', 'x', undefined), undefined);
  assert.ok(('app_settings:closing').length <= 40, 'حد القواعد لـ targetType');
  assert.equal(E.apsToggleTitle('الموازنات بالإصدارات', false), 'الموازنات بالإصدارات: مُطفأ ← مُفعّل');
  assert.equal(E.apsToggleTitle('الموازنات بالإصدارات', true), 'الموازنات بالإصدارات: مُفعّل ← مُطفأ');
  assert.equal(E.apsDefaultAr({ type: 'toggle' }), 'مُطفأ');
});

test('الدفعة الأولى: ثلاثة تطبيقات، كل بند صالح، والمفاتيح نفسها التي تستعملها الشاشات القائمة', () => {
  const keys = (a) => E.appSettingsOf(a).map(x => x.key);
  assert.deepEqual(keys('pos'), ['posCfg', 'posGl', 'posRecords']);
  assert.deepEqual(keys('closing'), ['closeAlerts', 'closingRecords']);
  assert.deepEqual(keys('acct'), ['taxCfg', 'ccAlloc', 'periodLock', 'openingBalances', 'budgetV', 'chequeV', 'stmtLink', 'subledgerChk', 'apAgeDue', 'autoRev', 'payVoid', 'cvCopy', 'payRun', 'stmtRulesV', 'bankRecV2', 'vatLockV2', 'taxPlus', 'loyV2', 'faRev', 'faCat', 'faTrade', 'zakatJe', 'priorFix', 'reserveV', 'fsNotesV', 'apAdvV', 'apApprV', 'apDraftV', 'invNrv', 'ticketsV', 'arAdvV', 'leasePp', 'relParty', 'budPlus', 'budFlex', 'budXl', 'hrHealth', 'hrProb', 'hrSaudi', 'hrHours', 'mrBooks', 'coEnt', 'faCwip', 'icCtl', 'docPlus', 'printFix', 'ndPack', 'budAlert', 'siItems', 'siItemsNeg', 'soFlow', 'soAdv', 'prepaid', 'ecl', 'impair', 'cvAppr', 'dsRoute', 'finStrict', 'ledger', 'finRecords', 'depBranch', 'jeMemo']);   // v56.98: بطاقة org.jeMemo
  for (const a of ['pos', 'closing', 'acct']) for (const it of E.appSettingsOf(a)) { assert.equal(E.apsItemErr(it), '', a + '/' + it.key); assert.equal(it.editAdminOnly, true); }
  assert.deepEqual(E.apsGroup(E.appSettingsOf('acct')).map(s => s.id), ['general', 'accounts', 'approvals', 'advanced']);
  // البطاقات تعرض المكوّنات القائمة نفسها (لا منطق مكرر)
  const src = fs.readFileSync(path.join(root, 'mods/admin/AppSettings.jsx'), 'utf8');
  for (const c of ['PosSettings', 'PosGlCard', 'PosRecordsCard', 'CloseAlertsCard', 'ClosingRecordsCard', 'EclCfgCard', 'ImpairCfgCard', 'CvApprCard', 'DsRouteCard', 'FinStrictCard', 'LedgerCard', 'JournalRecordsCard', 'DepBrCard'])
    assert.match(src, new RegExp('<' + c + ' '), c);
  assert.doesNotMatch(src, /commitOrg\(o => \(\{ \.\.\.o, (ecl|impair|finStrict|ledger|posGl|posRecords|closingRecords)/, 'لا كتابة مكررة للمفاتيح في اللوحة');
  // روابط المحاسبة: الشاشات نفسها في قائمة «إعدادات» داخل المحاسبة
  const go = []; const ctx = { setTab: (t) => go.push('tab:' + t), openAcctView: (v) => go.push('acct:' + v) };
  E.appSettingsOf('acct').filter(x => x.type === 'link').forEach(x => x.go(ctx));
  assert.deepEqual(go, ['tab:acct', 'acct:vat', 'tab:acct', 'acct:cc', 'tab:acct', 'acct:lock', 'tab:acct', 'acct:ob']);
});

test('مفاتيح الموازنات والمدفوع مقدمًا: الكتابة نفسها في budgetV/prepaid كبطاقة صيانة النظام، بوسم التدقيق، ولا كتابة لغير مسؤول النظام', async () => {
  for (const key of ['budgetV', 'prepaid', 'chequeV']) {
    const it = E.appSettingsOf('acct').find(x => x.key === key); const rd = key === 'budgetV' ? E.budVOn : key === 'chequeV' ? E.chqOn : E.ppOn;
    assert.equal(it.type, 'toggle'); assert.equal(it.def, false);
    assert.equal(it.get({}), false, 'غياب المفتاح = الافتراضي القائم (مطفأ)'); assert.equal(it.get({ [key]: { on: true } }), rd({ [key]: { on: true } }));
    const calls = []; const says = [];
    const commitOrg = async (fn, log) => { calls.push({ next: fn({ [key]: { on: false, keep: 1 }, other: 5 }), log: E.apsAudit('acct', key, log) }); return true; };
    assert.equal(await it.flip({ commitOrg, say: (m) => says.push(m), canEdit: true }, false), true);
    assert.equal(calls.length, 1); const { next, log } = calls[0];
    assert.equal(next[key].on, true); assert.equal(next[key].keep, 1, 'لا يمس بقية حقول المفتاح'); assert.equal(next.other, 5, 'ولا بقية المنشأة');
    assert.match(next[key].at, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(log.targetType, 'app_settings:acct'); assert.equal(log.targetId, key); assert.match(log.title, /مُطفأ ← مُفعّل$/); assert.equal(log.actionType, 'settings');
    assert.deepEqual(says, ['فُعّل ✓']);
    const before = calls.length; assert.equal(await it.flip({ commitOrg, say: () => { }, canEdit: false }, false), false); assert.equal(calls.length, before, 'غير مسؤول النظام: لا كتابة');
  }
});
