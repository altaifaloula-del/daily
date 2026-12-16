/* v56.316 — سجل النشاط لكل مستند (org.actLog.sales، مطفأ افتراضيًا). شروط security-auditor الإلزامية 4–8 و10. كل البيانات وهمية. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { actLogOn, actLogSet, ACT_LOG_DEFAULT, actRelated, actIds, alBatches, alSource, alHits, alAuditRow, alDocRow, alMergePage, alSortView, alFetchCore,
  alCacheKey, alCacheGet, alCachePut, alCacheClear, alCacheSize, actDerived, alCombine, AL_SKEW_MS } from '../act-log.js';
import { auditPoller } from '../read-guard.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const T0 = Date.parse('2026-12-01T10:00:00Z');
const iso = (ms) => new Date(ms).toISOString();

test('المفتاح (v56.322): مُفعّل افتراضيًا بقرار المالك، والإطفاء صريح بـ false، والمشوّه مطفأ احتياطًا', () => {
  assert.equal(ACT_LOG_DEFAULT, true);
  for (const o of [undefined, null, {}, { actLog: {} }, { actLog: { sales: true } }]) assert.equal(actLogOn(o), true, JSON.stringify(o));
  for (const o of [{ actLog: { sales: false } }, { actLog: true }, { actLog: [true] }, { actLog: 'on' }]) assert.equal(actLogOn(o), false, JSON.stringify(o));
  assert.deepEqual(actLogSet({ a: 1, actLog: { x: 2 } }, true), { a: 1, actLog: { x: 2, sales: true } });
  assert.deepEqual(actLogSet({}, false).actLog, { sales: false });
});

const inv = [
  { id: 'si1', no: 'INV-1', kind: 'invoice', by: 'سارة', at: iso(T0), receipts: [{ id: 'rc1', amount: 50, by: 'ليلى', at: iso(T0 + 3600e3) }] },
  { id: 'si2', no: 'CN-1', kind: 'credit', refId: 'si1', reason: 'مرتجع', by: 'سارة', at: iso(T0 + 7200e3) },
  { id: 'si3', no: 'DN-1', kind: 'debit', refId: 'si1', reason: 'فرق سعر', by: 'سارة', at: iso(T0 + 9000e3) },
  { id: 'si4', no: 'CN-2', kind: 'credit', refId: 'si1', convTo: 'si5', by: 'فهد', at: iso(T0 + 10000e3) },
  { id: 'si5', no: 'INV-2', kind: 'invoice', type: 'standard', convFrom: 'si1', by: 'فهد', at: iso(T0 + 10000e3) },
  { id: 'si9', no: 'INV-9', kind: 'invoice', by: 'x', at: iso(T0) }];
const qs = [{ id: 'sq1', no: 'Q-1', by: 'منى', at: iso(T0 - 86400e3), sentAt: iso(T0 - 80000e3), acceptedAt: iso(T0 - 70000e3), convertedTo: 'si1', convertedNo: 'INV-1', convertedAt: iso(T0) }];

test('جمع المعرّفات: فاتورة + إشعاراتها + التحويل + عرض السعر؛ إشعار ⇒ نفسه والأصل؛ شريك بلا تكرار', () => {
  assert.deepEqual(actIds('si', inv[0], { invoices: inv, quotes: qs }), ['si1', 'si2', 'si3', 'si4', 'si5', 'sq1']);
  assert.deepEqual(actIds('si', inv[1], { invoices: inv, quotes: qs }), ['si2', 'si1']);
  assert.deepEqual(actIds('si', inv[4], { invoices: inv, quotes: qs }), ['si5', 'si1', 'si4'], 'الضريبية الناتجة ⇒ الأصل وإشعار الإلغاء');
  assert.deepEqual(actIds('sq', qs[0], { invoices: inv }), ['sq1', 'si1']);
  assert.deepEqual(actIds('partner', { id: 'c1', key: 'cust:c1', type: 'customer' }), ['cust:c1', 'c1']);
  assert.deepEqual(actIds('partner', { id: 's1', key: 's1', type: 'supplier' }), ['s1', 'sup:s1']);
  assert.deepEqual(actIds('si', null), []);
  assert.deepEqual(actIds('si', { id: 'x'.repeat(301) }), [], 'معرّف أطول من حد القواعد');
  const rel = actRelated('si', inv[0], { invoices: inv, quotes: qs });
  assert.equal(rel.find(x => x.id === 'si5').rel, 'conv'); assert.equal(rel.find(x => x.id === 'sq1').rel, 'quote');
});

test('أكثر من 30 معرّفًا ⇒ دفعات ≤ 30', () => {
  const ids = Array.from({ length: 65 }, (_, i) => 'id' + i);
  assert.deepEqual(alBatches(ids).map(b => b.length), [30, 30, 5]);
  assert.deepEqual(alBatches([]), []);
});

test('قرار المصدر (5): الاختصار فقط من جلب كامل مكتمل لنفس المستخدم، بأقدم srvAt غير مرحّل وهامش 10 دقائق', () => {
  const full = (n, oldest, legacyOlder) => Array.from({ length: n }, (_, i) => ({ id: 'a' + i, srvAt: oldest + i * 1000, legacy: false })).concat(legacyOlder ? [{ id: 'L', srvAt: oldest - 1e9, legacy: true }] : []);
  const base = { reader: true, uid: 'u1', feedUid: 'u1', feedWhole: true };
  assert.equal(alSource({ ...base, reader: false, feed: full(10, T0) }), 'derived', 'غير قارئ ⇒ بلا استعلام');
  assert.equal(alSource({ ...base, feed: null }), 'query', 'ليس مصفوفة');
  assert.equal(alSource({ ...base, feed: { length: 1 } }), 'query', 'كائن يشبه المصفوفة');
  assert.equal(alSource({ ...base, feed: full(10, T0), feedWhole: false }), 'query', 'جلب غير مكتمل/بفجوة');
  assert.equal(alSource({ ...base, feed: full(10, T0), feedUid: 'u2' }), 'query', 'مستخدم آخر');
  assert.equal(alSource({ ...base, feed: full(10, T0), uid: '' }), 'query');
  assert.equal(alSource({ ...base, feed: full(10, T0), ats: [] }), 'feed', 'أقل من 300 ⇒ السجل كله');
  const F = full(300, T0);
  assert.equal(alSource({ ...base, feed: F, ats: [T0 + AL_SKEW_MS + 1] }), 'feed');
  assert.equal(alSource({ ...base, feed: F, ats: [T0 + AL_SKEW_MS] }), 'query', 'داخل هامش الانحراف');
  assert.equal(alSource({ ...base, feed: F, ats: [T0 + 3600e3, T0 - 1] }), 'query', 'أقدم مستند مرتبط هو الحاكم');
  assert.equal(alSource({ ...base, feed: F, ats: [T0 + 3600e3, 0] }), 'query', 'مستند بلا وقت');
  assert.equal(alSource({ ...base, feed: F }), 'query', 'شريك بلا أوقات');
  // الإدخالات المرحّلة لا تُحتسب في الحد (srvAt = وقت الترحيل)
  const FL = full(299, T0, true);
  assert.equal(alSource({ ...base, feed: FL, ats: [T0 + AL_SKEW_MS + 5] }), 'feed', 'المرحّل الأقدم لا يوسّع التغطية');
  assert.equal(alSource({ ...base, feed: FL.map(x => ({ ...x, legacy: true })), ats: [T0 + 1e12] }), 'query', 'كله مرحّل ⇒ لا حد موثوق');
});

test('حلقة السجل تعلن «whole»: كامل ⇒ true، تزايدي بفجوة ⇒ false حتى الجلب الكامل التالي', async () => {
  const seen = []; let call = 0; const res = [];
  const mk = (n, s0) => Array.from({ length: n }, (_, i) => ({ id: 'x' + s0 + '_' + i, srvAt: s0 + i, at: s0 + i }));
  res.push(mk(5, 1000)); res.push(mk(50, 5000)); res.push(mk(3, 9000));
  const P = auditPoller({ fetch: async () => res[call++], onFeed: (f, m) => seen.push(m && m.whole), setT: () => 0, clearT: () => {} });
  await P.go(); await P.go(); assert.deepEqual(seen, [true, false]); assert.equal(P.state.whole, false);
  await P.go(); assert.equal(seen[2], true, 'needFull ⇒ جلب كامل يعيد الاكتمال');
});

class FSErr extends Error { constructor(code) { super(code); this.code = code; } }
const snap = (id, srvMs, d) => ({ id, data: () => ({ at: { toMillis: () => srvMs }, email: 'a@x.test', role: 'finance_department', title: 't' + id, targetId: 'si1', ...d }) });
const fakeF = (getDocs, log) => ({ db: {}, collection: (db, n) => ({ n }), where: (...a) => { log && log.push(['where', ...a]); return { w: a }; }, orderBy: (...a) => ({ o: a }), limit: (n) => ({ l: n }),
  startAfter: (s) => { log && log.push(['after', s.id]); return { s }; }, query: (...a) => a, getDocs });

test('نمط الأخطاء (4): failed-precondition ⇒ null بلا حصة؛ permission-denied ⇒ {denied}؛ resource-exhausted ⇒ null مع الحصة؛ بلا إعادة', async () => {
  for (const [code, want, quota] of [['failed-precondition', null, 0], ['permission-denied', { denied: true }, 0], ['resource-exhausted', null, 1], ['deadline-exceeded', null, 0]]) {
    let calls = 0, q = 0;
    const r = await alFetchCore(fakeF(async () => { calls++; throw new FSErr(code); }), ['si1', 'si2'], null, { noteQuota: () => q++ });
    assert.deepEqual(r, want, code); assert.equal(q, quota, code + ' حصة'); assert.equal(calls, 1, code + ' لا إعادة تلقائية');
  }
  // رسالة الحصة بلا رمز (شكل SDK آخر)
  let q = 0; await alFetchCore(fakeF(async () => { throw new Error('RESOURCE_EXHAUSTED: quota'); }), ['a'], null, { noteQuota: () => q++ }); assert.equal(q, 1);
  // النجاح: الاستعلام in + orderBy at desc + limit 50، والقراءات تُعدّ (1 على الأقل)
  const log = [], met = [];
  const ok = await alFetchCore(fakeF(async () => ({ docs: [] }), log), ['si1'], null, { meter: (n) => met.push(n) });
  assert.deepEqual(ok.rows, []); assert.equal(ok.more, false); assert.deepEqual(log[0], ['where', 'targetId', 'in', ['si1']]); assert.deepEqual(met, [1]);
  // المصدر يحمل نمط auditFetch: ينادي alFetchCore من auditFetchFor ويعيد {local} خارج Firestore
  const A = rd('App.jsx'); assert.match(A, /async function auditFetchFor\(ids, prev\) \{\n  const c = await ctlIdentity\(\); if \(!c\) return \{ local: true \};\n  return alFetchCore\(c\.f, ids, prev, \{ timeout: ctlTimeout, meter: \(n\) => meterAdd\('audit', n\), noteQuota: \(e\) => cloud\.noteQuota\(e\) \}\);/);
});

test('الترقيم مع التقسيم (7): مؤشر لكل دفعة، دمج ثم أول 50، وما لم يُعرض يُعاد جلبه؛ ترتيب العرض بـ origAt للمرحّل', async () => {
  // دفعتان: الأولى 50 مستندًا (أحدث)، الثانية 50 متداخلة زمنيًا
  const A = Array.from({ length: 50 }, (_, i) => ({ id: 'A' + String(i).padStart(2, '0'), srvAt: 10000 - i * 10 }));
  const B = Array.from({ length: 50 }, (_, i) => ({ id: 'B' + String(i).padStart(2, '0'), srvAt: 10005 - i * 20 }));
  const p1 = alMergePage([{ docs: A }, { docs: B }], 50);
  assert.equal(p1.rows.length, 50); assert.equal(p1.more, true);
  for (let i = 1; i < 50; i++) assert.ok(p1.rows[i - 1].srvAt >= p1.rows[i].srvAt, 'ترتيب الخادم');
  const usedA = p1.rows.filter(r => r.id[0] === 'A').length, usedB = 50 - usedA;
  assert.equal(p1.cursors[0].id, A[usedA - 1].id); assert.equal(p1.cursors[1].id, B[usedB - 1].id);
  assert.deepEqual(p1.done, [false, false]);
  // الصفحة الثانية عبر alFetchCore بمؤشر لكل دفعة: startAfter من آخر مستهلك
  const ids = Array.from({ length: 31 }, (_, i) => 't' + i); const log = [];
  const all = [A, B]; let k = 0;
  const f = fakeF(async (q) => { const b = k++ % 2; const after = q.find(x => x && x.s); const src = all[b]; const from = after ? src.findIndex(d => d.id === after.s.id) + 1 : 0;
    return { docs: src.slice(from, from + 50).map(d => snap(d.id, d.srvAt)) }; }, log);
  const r1 = await alFetchCore(f, ids, null);
  assert.equal(r1.rows.length, 50); assert.equal(log.filter(x => x[0] === 'where').length, 2, 'استعلامان (31 > 30)');
  const r2 = await alFetchCore(f, ids, r1);
  assert.deepEqual(log.filter(x => x[0] === 'after').map(x => x[1]), [r1.cursors[0].id, r1.cursors[1].id]);
  const seen = new Set([...r1.rows, ...r2.rows].map(r => r.id)); assert.equal(seen.size, 100, 'لا تكرار ولا فقد');
  assert.equal(r2.more, false); assert.deepEqual(r2.done, [true, true]);
  // دفعة منتهية لا يُعاد استعلامها
  const before = log.length; const r3 = await alFetchCore(f, ids, r2); assert.equal(log.length, before); assert.deepEqual(r3.rows, []);
  // المرحّل: الترتيب في الصفحة بوقت الخادم (srvAt = وقت الترحيل)، والعرض بوقت العملية (origAt)
  const mig = alDocRow(snap('M1', T0 + 1000, { legacy: true, origAt: '2026-01-01T00:00:00Z', email: 'legacy' }));
  const nrm = alDocRow(snap('N1', T0, {}));
  assert.equal(mig.at, Date.parse('2026-01-01T00:00:00Z')); assert.equal(mig.srvAt, T0 + 1000);
  const pg = alMergePage([{ docs: [mig, nrm] }], 1);
  assert.equal(pg.rows[0].id, 'M1', 'الصفحة بترتيب الخادم');
  const view = alSortView([alAuditRow(mig), alAuditRow(nrm)]);
  assert.deepEqual(view.map(x => x.k), ['aN1', 'aM1'], 'العرض: غير المرحّل (أحدث بوقت العملية) أولًا');
  assert.equal(view[1].who, '', 'المرحّل بلا بريد موثّق ⇒ بلا اسم'); assert.equal(view[1].legacy, true);
  assert.equal(Object.keys(mig).includes('_s'), false, 'المؤشر غير قابل للتعداد');
});

test('المنفّذ من البريد والدور الموثّقين (10) لا من userName', () => {
  const r = alAuditRow({ id: 'z', at: T0, email: 'fin@x.test', role: 'finance_department', userName: 'اسم مزوّر', title: 'أصدر فاتورة', targetId: 'si1' });
  assert.equal(r.who, 'fin@x.test'); assert.equal(r.role, 'finance_department'); assert.equal(JSON.stringify(r).includes('مزوّر'), false);
  const src = rd('mods/ui/ActLog.jsx'); assert.equal(/dangerouslySetInnerHTML/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), false);
});

test('ذاكرة الجلسة (8): المفتاح يحمل المستخدم، وتنتهي بعد 10 دقائق، والمسح يفرغها', () => {
  alCacheClear();
  const k1 = alCacheKey('u1', ['b', 'a']), k2 = alCacheKey('u2', ['a', 'b']);
  assert.notEqual(k1, k2); assert.equal(k1, alCacheKey('u1', ['a', 'b']));
  alCachePut(k1, { audit: [1] }, T0);
  assert.deepEqual(alCacheGet(k1, T0 + 1000), { audit: [1] }); assert.equal(alCacheGet(k2, T0), null, 'مستخدم آخر لا يرى ذاكرة الأول');
  assert.equal(alCacheGet(k1, T0 + 10 * 60000 + 1), null);
  alCachePut(k1, { audit: [1] }); assert.equal(alCacheSize(), 1); alCacheClear(); assert.equal(alCacheSize(), 0);
  const A = rd('App.jsx');
  assert.match(A, /useEffect\(\(\) => \{ alCacheClear\(\); alFeedSet\(null, false, ''\); \}, \[me && \(me\.id \|\| me\.email\)\]\);/, 'المسح عند الخروج/تبديل الحساب');
});

test('الأحداث المشتقة (8): حقول المستند الظاهرة فقط، ولا تتكرر مع إدخال تدقيق مطابق', () => {
  const ctx = { invoices: inv, quotes: qs };
  const d = actDerived('si', inv[0], ctx);
  const ar = d.map(x => x.ar);
  assert.ok(ar.includes('أصدر الفاتورة INV-1')); assert.ok(ar.some(x => x.startsWith('حصّل 50.00 على INV-1')));
  assert.ok(ar.includes('أصدر الإشعار الدائن CN-1 — مرتجع')); assert.ok(ar.includes('أصدر الإشعار المدين DN-1 — فرق سعر'));
  assert.ok(ar.includes('أصدر الفاتورة الضريبية INV-2')); assert.ok(ar.includes('نشأت الفاتورة من عرض السعر Q-1'));
  const keys = new Set(); d.forEach(x => Object.keys(x).forEach(k => keys.add(k)));
  assert.deepEqual([...keys].sort(), ['amt', 'ar', 'at', 'en', 'k', 'kind', 'no', 'src', 'tid', 'who'].sort(), 'لا حقول خارج المستند (لا تفاصيل تدقيق)');
  // التحويل يُسجَّل على الأصل ⇒ إدخال تدقيق على si1 بنفس الوقت يكبت حدثي الإشعار والفاتورة الضريبية
  const au = [alAuditRow({ id: 'c', at: T0 + 10000e3 + 5000, email: 'a@x.test', role: 'system_admin', title: 'حوّل فاتورة مبسّطة إلى ضريبية', targetId: 'si1', actionType: 'create' })];
  const m = alCombine(au, d);
  assert.equal(m.filter(x => /CN-2|INV-2/.test(x.ar)).length, 0); assert.ok(m.some(x => x.ar === 'أصدر الفاتورة INV-1'), 'إنشاء الأصل (قبل ساعات) يبقى');
  for (let i = 1; i < m.length; i++) assert.ok(m[i - 1].at >= m[i].at, 'الأحدث أولًا');
  // عرض السعر: الحالات بلا اسم المنفّذ (غير محفوظ)
  const q = actDerived('sq', qs[0], ctx); assert.deepEqual(q.map(x => x.who), ['منى', '', '', '']);
  assert.deepEqual(actDerived('partner', { id: 'c1', key: 'cust:c1' }), []);
  assert.deepEqual(alHits([{ targetId: 'si1,si7' }, { targetId: 'old → si2' }, { targetId: 'zz' }, null], ['si1', 'si2']).length, 2);
});

test('الأسلاك: الأزرار خلف المفتاح، والمفتاح في الإعدادات مدقَّق، والفهرس المركّب، والقواعد لم تتغير', () => {
  assert.match(rd('mods/ui/ActLog.jsx'), /if \(!actLogOn\(org\) \|\| !rec\) return null;/);
  assert.match(rd('App.jsx'), /actLog: \{ sales: actLogOn\(org\) \},/, 'v56.322: الدليل يرسل المفتاح دائمًا (الإطفاء الصريح يصل لأجهزة الفروع)');
  assert.match(rd('mods/ui/ActLog.jsx'), /if \(!reader\) \{ setSt\(\{ rows: alCombine\(\[\], derived\), note: 'perm', page: null \}\); return; \}/, 'غير القارئ لا يرسل استعلامًا');
  assert.match(rd('mods/pos/SalesInvoices.jsx'), /<ActLogButton org=\{org\} me=\{me\} pulse=\{pulse\} kind="si" rec=\{x\}/);
  assert.match(rd('mods/pos/SalesQuotes.jsx'), /<ActLogButton org=\{org\} me=\{me\} pulse=\{pulse\} kind="sq" rec=\{q\}/);
  assert.match(rd('mods/inv/Partners.jsx'), /<ActLogButton org=\{org\} me=\{me\} pulse=\{pulse\} kind="partner" rec=\{cur\}/);
  assert.equal(/ActLog/.test(rd('mods/inv/PartnerCardModal.jsx')), false, 'لا سجل في نافذة الإنشاء');
  assert.match(rd('mods/admin/AppSettings.jsx'), /<ActLogSwitch org=\{org\} commitOrg=\{commitOrg\} say=\{say\} isAdm=\{canEdit\} audit=\{\(log\) => apsAudit\(appId, 'actLog', log\)\} \/>/);
  assert.match(rd('mods/admin/InfoTipsSetting.jsx'), /targetId: 'actLog\.sales'/);
  const ix = JSON.parse(rd('firestore.indexes.json')).indexes.find(i => i.collectionGroup === 'audit_log');
  assert.deepEqual(ix.fields, [{ fieldPath: 'targetId', order: 'ASCENDING' }, { fieldPath: 'at', order: 'DESCENDING' }]);
  for (const f of ['firestore.rules', 'firestore.tenant.rules']) assert.match(rd(f), /function auditRead\(\) \{\n      let m = memOf\(\);\n      let adm = admOf\(m\);\n      return okUser\(m, adm\) && \(adm \|\| roleOf\(m\) in auditReaders\(\)\);/);
});
