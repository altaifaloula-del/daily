/**
 * v56.74 — «إعدادات التطبيق» الدفعة الثانية: المشتريات · المخزون والمنتجات · الخزينة والترحيل · الموارد البشرية · التسويق والنمو الذكي.
 * سلامة السجلّ لكل تطبيق جديد، ترتيب الأقسام، لا مفتاح مكرر بين التطبيقات، والبنود تشير إلى مفاتيح المنشأة ومكوّناتها القائمة نفسها.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.join(root, 'tests', '.cache');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let E;
before(async () => {
  fs.mkdirSync(cache, { recursive: true });
  const tag = process.pid + '-' + Math.random().toString(36).slice(2, 8);
  const entry = path.join(cache, 'Aps74-' + tag + '.jsx'), out = path.join(cache, 'aps74-' + tag + '.mjs');
  fs.writeFileSync(entry, "export * from '../../settings-registry.js';\nimport '../../mods/admin/AppSettings.jsx';\n"
    + "export { ROLES, roleEdit, rolePost, dsRouteOpen, dsPreRanges, cvApprRanges, lrUnpaidOn, mktCtlOn, mktBrOn, loyPiiOn, grrOn } from '../../App.jsx';\n"
    + "export { purchaseCfgForm } from '../../mods/inv/PurchaseCfg.jsx';\n");
  await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error',
    loader: { '.js': 'jsx' }, define: { 'import.meta.env': '{}' }, jsx: 'automatic',
    external: ['react', 'react-dom', 'react-dom/*', 'lucide-react', 'recharts', 'firebase/*'] });
  try { E = await import(out); } finally { for (const f of [entry, out]) { try { fs.unlinkSync(f); } catch { } } }
});

const NEW = ['purchases', 'inventory', 'treasury', 'hr', 'mkt'];
const keys = (a) => E.appSettingsOf(a).map(x => x.key);

test('التطبيقات الجديدة في APS_APPS بأسماء عربية وإنجليزية، والدفعة الأولى كما هي', () => {
  assert.deepEqual(Object.keys(E.APS_APPS), ['pos', 'closing', 'acct', ...NEW]);
  for (const a of NEW) { assert.ok(E.APS_APPS[a].ar && E.APS_APPS[a].en, a); assert.match(a, /^[a-z][a-z0-9_-]{0,30}$/); assert.ok(('app_settings:' + a).length <= 40, 'حد القواعد لـ targetType'); }
  assert.deepEqual(keys('pos'), ['posCfg', 'posGl', 'posRecords']);
  assert.deepEqual(keys('closing'), ['closeAlerts', 'closingRecords']);
  assert.equal(keys('acct').length, 57);   // v56.373: − 5 بنود الموظفين (نُقلت إلى hr)؛   // v56.326: + soAdv؛ v56.300: + soFlow؛ v56.269: + siItems، siItemsNeg؛ v56.232: + apDraftV؛ // v56.211: + budAlert؛ v56.209: + ndPack؛ v56.206: + printFix؛ v56.205: + docPlus؛ v56.201: + icCtl؛ v56.200: + coEnt؛ v56.198: + faCwip؛ v56.199: + mrBooks؛ v56.197: + hrSaudi، hrHours؛ v56.196: + hrHealth، hrProb؛ v56.194: + budXl؛ v56.190: + budFlex؛ v56.188: + budPlus؛ v56.187: + relParty؛ v56.181: + leasePp؛ v56.177: + arAdvV؛ v56.175: + ticketsV؛ v56.174: + invNrv؛ v56.173: + apApprV؛ v56.172: + apAdvV؛ v56.171: + fsNotesV؛ v56.169: + reserveV؛ v56.168: + priorFix؛ v56.166: + zakatJe؛ v56.165: + faTrade؛ v56.164: + faCat؛ v56.162: + faRev؛ v56.149: + bankRecV2؛ v56.98: + jeMemo؛ v56.102: + chequeV؛ v56.103: + stmtLink ؛ v56.116: + payVoid ؛ v56.117: + cvCopy
});

test('سلامة السجلّ: كل بند جديد صالح، والتعديل لمسؤول النظام، والبطاقة تعرض مكوّنًا والرابط له وجهة', () => {
  for (const a of NEW) {
    const L = E.appSettingsOf(a); assert.ok(L.length > 0, a);
    for (const it of L) { assert.equal(E.apsItemErr(it), '', a + '/' + it.key); assert.equal(it.editAdminOnly, true, a + '/' + it.key); }
  }
  assert.deepEqual(keys('purchases'), ['purchaseCfg']);
  assert.deepEqual(keys('inventory'), ['costCfg', 'countCfg', 'warehouses', 'wasteCfg']);
  assert.deepEqual(keys('treasury'), ['dsRouteRef', 'cvApprRef', 'dsPre']);
  assert.deepEqual(keys('hr'), ['hrPolicies', 'laborCfg', 'gosiCfg', 'payrollCfg', 'payrollNeg', 'lateRet', 'hrHealth', 'hrProb', 'hrSaudi', 'hrHours', 'ticketsV']);   // v56.373: + بنود الموظفين الخمسة من المالية   // v56.85 payrollCfg   // v56.186 payrollNeg (منع الصافي السالب، مطفأ)
  assert.deepEqual(keys('mkt'), ['mktCfg', 'mktComms', 'mktCtl', 'mktBranch', 'loyPii', 'growthRecords']);
});

test('ترتيب الأقسام ثابت لكل تطبيق جديد (عام ← … ← متقدم) وما له بنود فقط', () => {
  const ord = E.APS_SECTIONS.map(s => s.id);
  const secs = (a) => E.apsGroup(E.appSettingsOf(a)).map(s => s.id);
  assert.deepEqual(secs('purchases'), ['general']);
  assert.deepEqual(secs('inventory'), ['general', 'approvals']);
  assert.deepEqual(secs('treasury'), ['approvals']);
  assert.deepEqual(secs('hr'), ['general']);
  assert.deepEqual(secs('mkt'), ['general', 'advanced']);
  for (const a of Object.keys(E.APS_APPS)) { const s = secs(a); assert.deepEqual(s, [...s].sort((x, y) => ord.indexOf(x) - ord.indexOf(y)), a); }
});

test('لا مفتاح مكرر بين التطبيقات كلها (الدفعتان) — الخزينة تشير إلى بندي «المالية والمحاسبة» بمرجع لا بتكرار', () => {
  const seen = new Map();
  for (const a of Object.keys(E.APS_APPS)) for (const k of keys(a)) { assert.ok(!seen.has(k), 'مفتاح مكرر ' + k + ' في ' + a + ' و' + seen.get(k)); seen.set(k, a); }
  assert.ok(keys('acct').includes('dsRoute') && keys('acct').includes('cvAppr'), 'البندان باقيان في المالية والمحاسبة (v56.70)');
  const refs = E.appSettingsOf('treasury').filter(x => x.stay);
  assert.deepEqual(refs.map(x => x.key), ['dsRouteRef', 'cvApprRef']);
  const go = []; refs.forEach(x => x.go({ openApp: (a) => go.push(a) })); assert.deepEqual(go, ['acct', 'acct'], 'المرجع ينقل اللوحة إلى المالية والمحاسبة');
  // الحالة المعروضة = قارئ البند الأصلي نفسه
  const o = { dsRoute: { ranges: [{ from: '2026-01-01' }] }, cvAppr: { ranges: [{ from: '2026-01-01', to: '2026-02-01' }] } };
  assert.equal(refs[0].get(o), E.dsRouteOpen(o)); assert.equal(refs[1].get(o), false);
  // لا مفاتيح تفويض جديدة على الخادم (قرار المالك مطلوب لأي توسيع)
  for (const a of NEW) assert.equal(Object.prototype.hasOwnProperty.call(E.APS_SERVER_KEYS, a), false, a);
});

test('الزر في رأس المركز: المشتريات والموارد البشرية، والخزينة داخل المالية تتبع القسم المفتوح', () => {
  assert.equal(E.apsHubApp('purchasing', 'suppliers'), 'purchases');
  assert.equal(E.apsHubApp('hr', 'payroll'), 'hr');
  assert.equal(E.apsHubApp('finhub', 'treasury'), 'treasury');
  assert.equal(E.apsHubApp('finhub', 'acct'), 'acct'); assert.equal(E.apsHubApp('finhub', 'entities'), 'acct');
  assert.equal(E.apsHubApp('closehub', 'closing'), 'closing');
  assert.equal(E.apsHubApp('analytics', 'exec'), ''); assert.equal(E.apsHubApp('constructor', 'x'), ''); assert.equal(E.apsHubApp('finhub', '__proto__'), 'acct');
  const app = rd('App.jsx');
  assert.match(app, /apsHubApp\(hubId, cur\) && <AppSettingsButton/);
  assert.match(rd('mods/inv/Inventory.jsx'), /<AppSettingsButton appId="inventory" [^>]*openView=\{setView\}/);
  assert.match(rd('mods/mkt/MktGrowth.jsx'), /apsOn\(org\) && <span[^>]*><AppSettingsButton appId="mkt" [^>]*openView=\{setView\}/);
});

test('البنود تشير إلى مفاتيح المنشأة ومكوّناتها القائمة نفسها — ولا كتابة مكررة في ملف التسجيل', () => {
  const src = rd('mods/admin/AppSettingsB2.jsx');
  for (const c of ['PurchaseCfgEditor', 'CostPolicy', 'CountScheduleCard', 'WasteRulesCard', 'DsPreCard', 'LaborCfgEditor', 'GosiCfgCard', 'LateRetCard', 'MktCtlCard', 'MktBranchCard', 'LoyPiiCard', 'GrowthRecordsCard'])
    assert.match(src, new RegExp('<' + c + ' '), c);
  assert.doesNotMatch(src, /commitOrg\(\s*[a-z]\s*=>/, 'لا كتابة مباشرة للمنشأة في ملف التسجيل');
  // المكوّنات المستخرجة تُستعمل في شاشاتها الأصلية أيضًا (مصدر واحد)
  assert.match(rd('mods/inv/Suppliers.jsx'), /<PurchaseCfgEditor org=\{org\} commitOrg=\{commitOrg\} say=\{say\} onClose=/);
  assert.match(rd('mods/inv/WasteControl.jsx'), /<WasteRulesCard org=\{org\} me=\{me\} commitOrg=\{commitOrg\} say=\{say\} \/>/);
  assert.match(rd('mods/hr/Payroll.jsx'), /\{canPost && <GosiCfgCard org=\{org\} commitOrg=\{commitOrg\} say=\{say\} \/>\}/);
  assert.match(rd('mods/hr/Workforce.jsx'), /\{setOpen && <LaborCfgEditor org=\{org\} commitOrg=\{commitOrg\} say=\{say\} onClose=/);
  // المفاتيح نفسها في المكوّنات (لا مفتاح جديد)
  assert.match(rd('mods/inv/PurchaseCfg.jsx'), /purchaseCfg: \{ \.\.\.\(d\.purchaseCfg \|\| \{\}\), \.\.\.next \}/);
  assert.match(rd('mods/inv/WasteControl.jsx'), /\.\.\.d, wasteCfg: next/);
  assert.match(rd('mods/hr/Payroll.jsx'), /\.\.\.d, gosiCfg: \{/);
  assert.match(rd('mods/hr/Workforce.jsx'), /\.\.\.d, laborCfg: \{ targetPct/);
});

test('وسم تدقيق إعدادات المشتريات: purchase_settings بدل tax_settings المضلّل، والسلوك والافتراضيات كما هي', () => {
  const pc = rd('mods/inv/PurchaseCfg.jsx'), sup = rd('mods/inv/Suppliers.jsx');
  assert.match(pc, /targetType: 'purchase_settings', targetId: 'purchaseCfg'/);
  assert.doesNotMatch(pc + sup, /targetType: 'tax_settings', targetId: 'purchaseCfg'/);
  // الافتراضيات القديمة نفسها: حد الاعتماد فارغ، تنبيه السعر 5%، تسامح الفاتورة 2%، الكل مطفأ
  const f = E.purchaseCfgForm({});
  assert.equal(f.approvalLimit, ''); assert.equal(f.priceAlertPct, '5'); assert.equal(f.invVarPct, '2');
  for (const k of ['perpetual', 'inspect', 'fx', 'aiRead', 'saleDeduct']) assert.equal(f[k], false, k);
  const g = E.purchaseCfgForm({ purchaseCfg: { approvalLimit: 5000, priceAlertPct: 0, invVarPct: 3, inspect: true, fx: true, aiRead: true, perpetualFrom: '2026-01', saleDeductFrom: '2026-02-01' } });
  assert.deepEqual([g.approvalLimit, g.priceAlertPct, g.invVarPct, g.inspect, g.fx, g.aiRead, g.perpetual, g.perpetualFrom, g.saleDeduct, g.saleDeductFrom],
    ['5000', '0', '3', true, true, true, true, '2026-01', true, '2026-02-01']);
});

test('الظهور كما في الشاشات اليوم: بطاقات صيانة النظام لمسؤول النظام، والبقية بشرط شاشتها', () => {
  const R = (r) => E.ROLES[r] || {}; const vis = (a, k, r) => { const it = E.appSettingsOf(a).find(x => x.key === k); return it.viewFor ? !!it.viewFor(R(r), { role: r }) : true; };
  for (const [a, k] of [['treasury', 'dsPre'], ['hr', 'lateRet'], ['mkt', 'mktCtl'], ['mkt', 'mktBranch'], ['mkt', 'loyPii'], ['mkt', 'growthRecords']]) {
    assert.equal(vis(a, k, 'system_admin'), true, k); assert.equal(vis(a, k, 'accountant'), false, k + ' — للمدير فقط'); assert.equal(vis(a, k, 'branch_manager'), false, k);
  }
  for (const r of Object.keys(E.ROLES)) {
    assert.equal(vis('purchases', 'purchaseCfg', r), E.roleEdit(r), 'purchaseCfg/' + r);
    assert.equal(vis('hr', 'gosiCfg', r), E.rolePost(r), 'gosiCfg/' + r);
    assert.equal(vis('hr', 'payrollCfg', r), E.rolePost(r), 'payrollCfg/' + r);   // v56.85
    assert.equal(vis('hr', 'payrollNeg', r), E.rolePost(r), 'payrollNeg/' + r);   // v56.186
    assert.equal(vis('hr', 'laborCfg', r), R(r).scope === 'all', 'laborCfg/' + r);
  }
  assert.equal(vis('inventory', 'costCfg', 'cost_controller'), false, 'مراقب التكاليف اطّلاع فقط كما في المخزون');
  // حالات المفاتيح: غياب المفتاح = مطفأ (توافق رجعي)
  for (const a of NEW) for (const it of E.appSettingsOf(a)) if (typeof it.get === 'function') assert.equal(it.get({}), false, a + '/' + it.key);
});
