/* v56.312 — تطبيق «لوحة البيانات» (طلب المالك 2026-12-15: «اجعلها في تطبيق اسمه لوحة البيانات وادمج فيها كل البيانات المرتبطة»).
   عرض فقط: لا كتابة ولا قيد ولا صلاحية جديدة. الأرقام وهمية ومحسوبة يدويًا. اليوم المرجعي 2026-06-15 (الشهر حتى يوم 15، والمقارنة بـ 1..15 مايو):
   ب1: 06-01 معتمد 1,000 (عجز 20) + 06-02 بانتظار الاعتماد 1,200 (زيادة 5) + 06-03 مسودة 900 (لا تُحسب) ⇒ مبيعات 2,200 · يومان · ناقص 13
       مايو: 05-10 معتمد 800 (يُحسب) + 05-20 معتمد 600 (بعد يوم 15 — لا يُحسب) ⇒ سابق 800 ⇒ تغيّر (2,200−800)/800 = 175%
   ب2: 06-10 معتمد 2,000 (عجز 30) + 06-16 معتمد 5,000 (بعد اليوم المختار — لا يُحسب) ⇒ 2,000 · مايو 05-15 معتمد 1,000 ⇒ 100%
   ب3 (خارج الفروع المختارة) 06-05 معتمد 7,000 ⇒ لا يدخل.
   الإجمالي: 4,200 مقابل 1,800 ⇒ 133.3% · أيام 3 · ناقص 27 · معلّق 1 · مسودة 1 · عجز 50 · زيادة 5 · الحالات: معتمد 2، بانتظار 1، مسودة 1 (4 إغلاقات) */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEngine } from './build-engine.mjs';
import { uiCfgDir } from '../infotips.js';
import { ui3Icon } from '../ui3-icons.js';

let E;
before(async () => { E = await buildEngine(); });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = fs.readFileSync(path.join(root, 'App.jsx'), 'utf8');
const DAY = '2026-06-15';
const B = [{ id: 'b1', name: 'فرع أ', isActive: true }, { id: 'b2', name: 'فرع ب', isActive: true }];
const cl = (id, b, date, rev, st, v = 0) => ({ id, branchId: b, branchName: b, date, status: st, totalRevenue: rev, variance: v });
const CL = [cl('1', 'b1', '2026-06-01', 1000, 'approved', -20), cl('2', 'b1', '2026-06-02', 1200, 'submitted', 5), cl('3', 'b1', '2026-06-03', 900, 'draft'),
  cl('4', 'b2', '2026-06-10', 2000, 'approved', -30), cl('5', 'b2', '2026-06-16', 5000, 'approved'), cl('6', 'b3', '2026-06-05', 7000, 'approved'),
  cl('7', 'b1', '2026-05-10', 800, 'approved'), cl('8', 'b1', '2026-05-20', 600, 'approved'), cl('9', 'b2', '2026-05-15', 1000, 'approved')];

test('الفروع والإغلاقات: الشهر حتى اليوم المختار مقابل نفس الأيام من الشهر السابق، والمسودة لا تُحسب', () => {
  const R = E.dataHubBranches(CL, B, DAY, '2026-12-15');
  assert.equal(R.m, '2026-06'); assert.equal(R.pm, '2026-05'); assert.equal(R.dn, 15); assert.equal(R.pEnd, '2026-05-15');
  assert.deepEqual(R.rows.map(r => r.b.id), ['b1', 'b2'], 'الترتيب بالمبيعات');
  const [a, b] = R.rows;
  assert.deepEqual({ s: a.sales, p: a.prev, pct: a.pct, d: a.days, mi: a.missing, pe: a.pend, dr: a.draft, de: a.deficit, su: a.surplus }, { s: 2200, p: 800, pct: 175, d: 2, mi: 13, pe: 1, dr: 1, de: 20, su: 5 });
  assert.deepEqual({ s: b.sales, p: b.prev, pct: b.pct, d: b.days, mi: b.missing, pe: b.pend, dr: b.draft, de: b.deficit }, { s: 2000, p: 1000, pct: 100, d: 1, mi: 14, pe: 0, dr: 0, de: 30 });
  assert.deepEqual(R.T, { sales: 4200, prev: 1800, days: 3, exp: 30, missing: 27, pend: 1, draft: 1, deficit: 50, surplus: 5, pct: 133.3 });
  assert.deepEqual(R.st, { approved: 2, submitted: 1, draft: 1 }); assert.equal(R.n, 4);
});

test('فرع واحد: الأرقام للفرع وحده', () => {
  const R = E.dataHubBranches(CL, [B[1]], DAY, '2026-12-15');
  assert.equal(R.rows.length, 1); assert.equal(R.T.sales, 2000); assert.equal(R.T.missing, 14); assert.equal(R.n, 1);
});

test('آخر الشهر: المقارنة تقف عند آخر يوم في الشهر السابق (31 مارس ⇐ 28 فبراير)، وبلا بيانات لا مقارنة', () => {
  const R = E.dataHubBranches([], B, '2026-03-31', '2026-12-15');
  assert.equal(R.pEnd, '2026-02-28'); assert.equal(R.T.sales, 0); assert.equal(R.T.pct, null); assert.equal(R.T.missing, 62, '31 يومًا × فرعين — اليوم المختار ليس اليوم الجاري');
  assert.equal(E.dataHubBranches([cl('x', 'b1', '2026-02-28', 100, 'approved')], [B[0]], '2026-03-31', '2026-12-15').rows[0].prev, 100);
});

test('لوحات الأدوار: entBr يقصر المشتريات والمستحقات والإغلاقات المعلّقة على الفرع، وبدونه الأرقام كما هي حرفيًا', () => {
  const ops = { closings: CL, invoices: [{ id: 'i1', branchId: 'b1', amount: 500, date: '2026-06-10', dueDate: '2026-06-12', paidAmount: 0 }, { id: 'i2', branchId: 'b2', amount: 300, date: '2026-06-11', dueDate: '2026-06-13', paidAmount: 0 }] };
  const org = { branches: B };
  const all = ['purchasing', 'acct', 'approve'];
  const pk = (D, id) => D.kpis.find(k => k.id === id).v;
  const P0 = E.roleDash(org, ops, 'purchasing', { allowed: all, td: DAY }), P1 = E.roleDash(org, ops, 'purchasing', { allowed: all, td: DAY, entBr: ['b1'] });
  assert.equal(pk(P0, 'pur'), 800); assert.equal(pk(P1, 'pur'), 500);
  assert.equal(pk(P0, 'due'), 2); assert.equal(pk(P1, 'due'), 1); assert.equal(pk(P0, 'dueAmt'), 800); assert.equal(pk(P1, 'dueAmt'), 500);
  assert.deepEqual(E.roleDash(org, ops, 'purchasing', { allowed: all, td: DAY, entBr: [] }), P0, 'قائمة فارغة = بلا فلتر');
  const X0 = E.roleDash(org, ops, 'exec', { allowed: all, td: DAY }), X1 = E.roleDash(org, ops, 'exec', { allowed: all, td: DAY, entBr: ['b2'] });
  assert.equal(pk(X0, 'pend'), 1); assert.equal(pk(X1, 'pend'), 0);
  assert.equal(X0.kpis.find(k => k.id === 'cash').ar, 'النقد والبنوك'); assert.equal(X1.kpis.find(k => k.id === 'cash').ar, 'النقد والبنوك — المنشأة كلها');
});

test('الإدارة العليا مع فرع: الإيرادات من قيود الفرع وحده (1,000 + 3,000 ⇒ 4,000 للكل · 1,000 لـ ب1 · 3,000 لـ ب2)، والنقد على مستوى المنشأة', () => {
  const c = (id, b, d, r) => ({ id, branchId: b, branchName: b, date: d, status: 'approved', totalRevenue: r, cashSales: r, cardSales: 0, deliverySales: [], expenses: [], variance: 0 });
  const ops = { closings: [c('1', 'b1', '2026-06-01', 1000), c('2', 'b2', '2026-06-02', 3000)] }, org = { branches: B };
  const v = (eb, id) => E.roleDash(org, ops, 'exec', { allowed: ['acct'], td: DAY, entBr: eb }).kpis.find(k => k.id === id).v;
  assert.equal(v(null, 'rev'), 4000); assert.equal(v(['b1'], 'rev'), 1000); assert.equal(v(['b2'], 'rev'), 3000); assert.equal(v(['b2'], 'net'), 3000);
  assert.equal(v(null, 'cash'), 4000); assert.equal(v(['b1'], 'cash'), 4000, 'الرصيد لا يُقسم على الفروع');
});


test('اليوم الجاري لا يُعدّ ناقصًا قبل إغلاقه، ويُعدّ مغلقًا بعده؛ وإغلاقان في يوم واحد يومٌ واحد بمبيعات مجموعة، والمرفوض والملغى في الحالات فقط', () => {
  const T = '2026-06-15';
  const L = [cl('a', 'b1', '2026-06-14', 100, 'approved'), cl('b', 'b1', '2026-06-14', 50, 'submitted'), cl('c', 'b1', '2026-06-13', 70, 'rejected'), cl('d', 'b1', '2026-06-12', 30, 'voided')];
  const R = E.dataHubBranches(L, [B[0]], T, T);
  assert.equal(R.rows[0].exp, 14, 'اليوم الجاري غير مغلق ⇒ المتوقع 14'); assert.equal(R.rows[0].days, 1); assert.equal(R.rows[0].missing, 13); assert.equal(R.rows[0].sales, 150);
  assert.deepEqual(R.st, { approved: 1, submitted: 1, rejected: 1, voided: 1 });
  assert.equal(R.cut, true); assert.equal(R.pEnd, '2026-05-14', 'المقارنة حتى أمس في الشهرين');
  const R2 = E.dataHubBranches([...L, cl('e', 'b1', T, 10, 'approved')], [B[0]], T, T);
  assert.equal(R2.cut, false); assert.equal(R2.pEnd, '2026-05-15');
  assert.equal(R2.rows[0].exp, 15); assert.equal(R2.rows[0].days, 2); assert.equal(R2.rows[0].missing, 13);
});

test('الفترة حتى التاريخ (upto): الشهر حتى اليوم المختار مقابل نفس الأيام من الشهر السابق، والاتجاه أشهر كاملة؛ وبدونه كما كان', () => {
  const c = (id, d, r) => ({ id, branchId: 'b1', branchName: 'b1', date: d, status: 'approved', totalRevenue: r, cashSales: r, cardSales: 0, deliverySales: [], expenses: [], variance: 0 });
  const ops = { closings: [c('1', '2026-06-10', 1000), c('2', '2026-06-20', 500), c('3', '2026-05-12', 400), c('4', '2026-05-25', 600)] }, org = { branches: B };
  const k = (o) => { const D = E.roleDash(org, ops, 'exec', { allowed: ['acct'], td: DAY, ...o }); return { D, rev: D.kpis.find(x => x.id === 'rev'), cash: D.kpis.find(x => x.id === 'cash') }; };
  const a = k({}), b = k({ upto: true });
  assert.equal(a.rev.v, 1500); assert.equal(a.rev.prev, 1000); assert.equal(a.D.upto, false);
  assert.equal(b.rev.v, 1000, 'حتى 15 يونيو'); assert.equal(b.rev.prev, 400, 'حتى 15 مايو'); assert.equal(b.rev.pct, 150); assert.equal(b.D.upto, true);
  assert.equal(a.cash.v, 2500, 'كل الحركات'); assert.equal(b.cash.v, 2000, 'الرصيد حتى 15 يونيو (400 + 600 + 1,000)');
  assert.deepEqual(b.D.trend.map(t => t.v).slice(-2), [1000, 1000], 'مايو كامل (400 + 600)، ويونيو حتى اليوم');
  assert.equal(a.cash.prev, 1000, 'بلا upto: رصيد نهاية مايو'); assert.equal(b.cash.prev, 400, 'مع upto: الرصيد في 15 مايو');
});

test('الإيرادات والمصروفات بالفرع تتبع مركز تكلفة السطر: سطر لفرع آخر يذهب له، و«المركز الرئيسي» وقيد بلا فرع لا يدخلان فرعًا', () => {
  const je = (id, br, lines) => ({ id, no: id, date: '2026-06-05', title: 't', branchId: br, lines });
  const ops = { closings: [], journalManual: [
    je('j1', 'b1', [{ code: '1201', debit: 500, credit: 0 }, { code: '4101', debit: 0, credit: 300 }, { code: '4101', debit: 0, credit: 200, branchId: 'b2' }]),
    je('j2', '', [{ code: '5901', debit: 100, credit: 0 }, { code: '1201', debit: 0, credit: 100 }]),
    je('j3', 'b1', [{ code: '5901', debit: 40, credit: 0, branchId: 'central' }, { code: '1201', debit: 0, credit: 40 }])] };
  const v = (eb) => Object.fromEntries(E.roleDash({ branches: B }, ops, 'exec', { allowed: ['acct'], td: DAY, entBr: eb }).kpis.map(x => [x.id, x.v]));
  assert.deepEqual([v(null).rev, v(null).exp, v(null).net], [500, 140, 360]);
  assert.deepEqual([v(['b1']).rev, v(['b1']).exp], [300, 0]); assert.deepEqual([v(['b2']).rev, v(['b2']).exp], [200, 0]);
});

test('إطفاء المفتاح يخفي التطبيق من كل مكان (البلاطة والمفضلة والبحث والقائمة) عبر appCanSee', () => {
  const a = E.LAUNCH_APPS.find(x => x.id === 'datahub');
  try { E.dhSetOn({ uiCfg: { dataHub: false } }); assert.equal(E.appCanSee('system_admin', a), false); assert.equal(E.appCanSee({ role: 'system_admin', appAllow: ['datahub'] }, a), false); }
  finally { E.dhSetOn({}); }
  assert.equal(E.appCanSee('system_admin', a), true);
});

test('الظهور: بتبويبات البيانات القائمة (بلا تبويب دور جديد)، والإخفاء اليدوي يعمل، والمفتاح يطفئها', () => {
  const a = E.LAUNCH_APPS.find(x => x.id === 'datahub');
  assert.ok(a && a.open.tab === 'datahub' && a.ar === 'لوحة البيانات' && !a.tabs);
  assert.deepEqual(a.need, E.DH_NEED);
  assert.deepEqual([...new Set(Object.values(E.RD_DEF).flatMap(d => d.need))].sort(), [...E.DH_NEED].sort(), 'نفس تبويبات لوحات الأدوار');
  Object.keys(E.ROLES).forEach(r => assert.ok(!(E.ROLES[r].tabs || []).includes('datahub'), r + ': لا تبويب دور جديد'));
  assert.equal(E.appCanSee('cashier', a), true); assert.equal(E.appCanSee('accountant', a), true);
  assert.equal(E.appCanSee('no_such_role', a), false);
  assert.equal(E.appCanSee({ role: 'cashier', appDeny: ['datahub'] }, a), false, 'المخفي يدويًا');
  assert.equal(E.appCanSee({ role: 'no_such_role', appAllow: ['sales'] }, a), true, 'تبويب بيانات مُضاف يدويًا يكفي');
  assert.equal(E.dataHubOn({}), true); assert.equal(E.dataHubOn(null), true); assert.equal(E.dataHubOn({ uiCfg: { dataHub: true } }), true);
  assert.equal(E.dataHubOn({ uiCfg: { dataHub: false } }), false); assert.equal(E.dataHubOn({ uiCfg: { dataHub: 0 } }), true, 'الإطفاء بـ false صريحة فقط');
  assert.deepEqual(uiCfgDir({ uiCfg: { dataHub: false } }), { infoTips: false, dataHub: false }, 'الإطفاء يصل أجهزة الفروع');
  assert.deepEqual(uiCfgDir({ uiCfg: { dataHub: true } }), { infoTips: false }, 'الشكل القديم حرفيًا حين تعمل');
  assert.ok(ui3Icon('datahub'), 'أيقونة مُتوازن');
});

test('الروابط المفصّلة تفتح شاشات قائمة فقط، ولكل رابط تبويب أم في الأدوار', () => {
  const roleTabs = new Set(Object.values(E.ROLES).flatMap(r => r.tabs || []));
  E.DH_LINKS.forEach(l => assert.ok(roleTabs.has(l.need), l.t + ': ' + l.need));
  const hubIds = new Set(Object.values(E.HUBS).flatMap(h => h.views.map(v => v.id)));
  E.DH_LINKS.filter(l => l.t !== 'sales').forEach(l => assert.ok(hubIds.has(l.t), l.t + ' شاشة قائمة'));
});

test('الرئيسية مختصرة: بطاقة تفتح التطبيق حين يعمل، واللوحتان القديمتان حين يُطفأ — وعرض فقط', () => {
  // v56.332: الشرط صار متغيّرًا واحدًا hubOk، وفي رأس الرئيسية الجديد (hero) تنتقل البطاقة إلى أعلى الصفحة بدل أسفلها
  assert.match(app, /const hubOk = dataHubOn\(org\) && appCanSee\(me, LAUNCH_IX\.datahub\);/);
  assert.match(app, /\{!qq && !hero && hubOk && <HomeHubCard /);
  assert.match(app, /hub=\{hubOk\}/);
  assert.match(app, /\{!qq && !hubOk && <>\n      \{!qq && <RoleDashboard /);
  assert.match(app, /\{safeTab === 'datahub' && <DataHub \{\.\.\.shared\} \/>\}/);
  assert.match(app, /n\.id === 'datahub' \? \(dataHubOn\(org\) && appCanSee\(me, LAUNCH_IX\.datahub\)\)/);
  const a = app.indexOf('function DataHub('), b = app.indexOf('function HomeHubAlarms(', a); assert.ok(a > 0 && b > a);
  const src = app.slice(a, b);
  assert.doesNotMatch(src, /commit\(|commitOrg\(|setOps|writeOps|fetch\(/, 'لا كتابة من لوحة البيانات');
});
