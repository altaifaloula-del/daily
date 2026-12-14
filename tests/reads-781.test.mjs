/**
 * v56.78.1 — إصلاح عاجل لخفض قراءات Firestore: سجل التدقيق تزايديًا ويتوقف والتبويب مخفي، وتباعد الاستطلاع الاحتياطي ونفاد الحصة،
 * وإيقاف الاستماع في الخلفية، وعدّاد القراءات، وخروج «ملخصات الإغلاق» المبكر. مؤقتات وهمية وبيانات وهمية كلها.
 */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pollDelay, pollLoop, auditSince, auditMerge, auditDelay, auditPoller, meterAdd, meterSnap, meterReset, keyClass,
  AUDIT_FULL, AUDIT_INC, POLL_MAX_MS, QUOTA_MIN_MS } from '../read-guard.js';
import { runPushAlerts, headStamp, pushNeedFull, tokSig, PUSH_FULL_MAX_MS } from '../scripts/push-lib.mjs';
import { buildEngine } from './build-engine.mjs';

const E = await buildEngine();
const MIN = 60000, HOUR = 3600000;

/* ساعة وهمية: setT/clearT ومرور الزمن مع تفريغ الوعود */
function clock(t0 = Date.UTC(2026, 10, 29, 9)) {
  let now = t0, seq = 0; const q = new Map();
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  return {
    now: () => now,
    setT: (fn, ms) => { const id = ++seq; q.set(id, { at: now + ms, fn }); return id; },
    clearT: (id) => { q.delete(id); },
    async advance(ms) { const end = now + ms;
      for (;;) { await flush(); let nx = null; for (const [id, x] of q) if (x.at <= end && (!nx || x.at < nx[1].at)) nx = [id, x];
        if (!nx) break; q.delete(nx[0]); now = nx[1].at; await nx[1].fn(); }
      now = end; await flush(); },
    pending: () => q.size
  };
}
const row = (i, srv) => ({ id: 'a' + i, srvAt: srv, at: srv, title: 'عملية ' + i });

test('pollDelay: Firestore بلا استماع تباعد 30ث ← 15د، ومع الاستماع/خارج Firestore كما كان، ونفاد الحصة ≥ 10 دقائق', () => {
  const seq = [0, 1, 2, 3, 4, 5, 6, 9].map(steps => pollDelay({ base: 8000, fs: true, steps, now: 0 }));
  assert.deepEqual(seq, [30000, 60000, 120000, 240000, 480000, 900000, 900000, 900000]);
  assert.equal(pollDelay({ base: 8000, fs: false, steps: 5, now: 0 }), 8000, 'خادم المشروع/المحلي: كما كان');
  assert.equal(pollDelay({ base: POLL_MAX_MS, fs: true, steps: 0, now: 0 }), POLL_MAX_MS, 'مع الاستماع: 15 دقيقة');
  assert.equal(pollDelay({ base: 8000, fs: true, steps: 0, quotaUntil: 1000 + 2 * MIN, now: 1000 }), QUOTA_MIN_MS, 'الحصة: 10 دقائق على الأقل');
  assert.equal(pollDelay({ base: 8000, fs: true, steps: 0, quotaUntil: 1000 + 14 * MIN, now: 1000 }), 14 * MIN);
});

test('pollLoop: ساعة بلا استماع = 7 قراءات كاملة بدل 450، ولا قراءة أثناء نفاد الحصة', async () => {
  const C = clock(); let n = 0;
  const L = pollLoop({ base: 8000, fs: true, live: false, tick: async () => { n++; }, now: C.now, setT: C.setT, clearT: C.clearT });
  await C.advance(HOUR);
  assert.equal(n, 7, '30ث+1+2+4+8+15+15 دقيقة = 45.5 دقيقة، والتالية بعد الساعة'); L.stop(); assert.equal(C.pending(), 0);
  const before = Math.floor(HOUR / 8000); assert.equal(before, 450, 'قبل: كل 8 ثوانٍ');
  const C2 = clock(); let m = 0, qu = C2.now() + 40 * MIN;
  const L2 = pollLoop({ base: 900000, fs: true, live: true, tick: async () => { m++; }, quotaUntil: () => (C2.now() < qu ? qu : 0), now: C2.now, setT: C2.setT, clearT: C2.clearT });
  await C2.advance(39 * MIN); assert.equal(m, 0, 'لا محاولات أثناء نفاد الحصة');
  await C2.advance(2 * MIN); assert.equal(m, 1, 'تستأنف بعد موعد الاستئناف'); L2.stop();
});

test('auditSince/auditMerge: التداخل دقيقة، بلا تكرار، الأحدث أولًا، وبلوغ الحد يطلب جلبًا كاملًا', () => {
  assert.equal(auditSince(null), 0); assert.equal(auditSince([row(1, 5 * MIN), row(2, 9 * MIN)]), 8 * MIN);
  const m = auditMerge([row(1, 1000), row(2, 2000)], [row(2, 2000), row(3, 3000)]);
  assert.deepEqual(m.list.map(x => x.id), ['a3', 'a2', 'a1']); assert.equal(m.full, false);
  assert.equal(auditMerge([row(0, 5)], Array.from({ length: AUDIT_INC }, (_, i) => row(i + 1, 10 + i))).full, true, 'ممتلئ ولا تداخل مع المعروف ⇒ فجوة محتملة');
  assert.equal(auditMerge([row(0, 5)], Array.from({ length: AUDIT_INC }, (_, i) => row(i, 5 + i))).full, false, 'ممتلئ لكنه يتصل بالمعروف ⇒ لا فجوة');
  assert.equal(auditMerge(Array.from({ length: 400 }, (_, i) => row(i, i)), []).list.length, AUDIT_FULL);
  assert.equal(auditDelay({ hidden: false, notify: false }), MIN);
  assert.equal(auditDelay({ hidden: true, notify: false }), 0, 'مخفي بلا تنبيهات ⇒ متوقف');
  assert.equal(auditDelay({ hidden: true, notify: true }), 15 * MIN);
});

/* محاكاة السجل على الخادم: كل استعلام يكلّف max(1, عدد النتائج) قراءة — كما تحتسب Firestore */
function fakeAudit(C, rows) {
  const S = { reads: 0, calls: [] };
  S.fetch = async (max, since) => { S.calls.push([max, since]); const r = rows.filter(x => !since || x.srvAt > since).sort((a, b) => b.srvAt - a.srvAt).slice(0, max); S.reads += Math.max(1, r.length); return r.map(x => ({ ...x })); };
  return S;
}

test('auditPoller: ساعة ظاهرة بلا نشاط ≈ 300 + 60 قراءة (كانت 18,000)، والجديد يصل، والحد يطلب كاملًا', async () => {
  const C = clock(); const rows = Array.from({ length: 500 }, (_, i) => row(i, C.now() - (500 - i) * 1000));
  const S = fakeAudit(C, rows); let feed = null;
  const P = auditPoller({ fetch: S.fetch, onFeed: f => { feed = f; }, now: C.now, setT: C.setT, clearT: C.clearT });
  await P.start(); assert.deepEqual(S.calls[0], [AUDIT_FULL, 0]); assert.equal(feed.length, 300);
  // إدخالات أقدم من نافذة التداخل لا تُعاد قراءتها
  await C.advance(HOUR);
  assert.equal(S.calls.length, 61); assert.ok(S.calls.slice(1).every(c => c[0] === AUDIT_INC && c[1] > 0), 'كلها تزايدية');
  assert.ok(S.reads <= 300 + 60 * 60, 'ضمن الحد الأعلى'); const steady = S.reads;
  rows.push(row(900, C.now() + 1)); await C.advance(MIN);
  assert.equal(feed[0].id, 'a900', 'الجديد يظهر خلال دقيقة');
  for (let i = 0; i < AUDIT_INC; i++) rows.push(row(1000 + i, C.now() + 10 + i));
  await C.advance(MIN); assert.equal(P.state.needFull, true, 'بلغ الحد ⇒ كامل في الموعد التالي');
  await C.advance(MIN); assert.equal(S.calls.at(-1)[0], AUDIT_FULL); assert.equal(P.state.needFull, false);
  P.stop(); assert.equal(C.pending(), 0);
  // قبل: 300 كل دقيقة
  assert.equal(60 * 300, 18000); assert.ok(steady < 18000 / 4);
});

test('auditPoller: التبويب المخفي (جهاز مسؤول النظام طوال اليوم) ⇒ صفر قراءات/ساعة، أو 4 في الساعة مع تنبيهات النشاط', async () => {
  for (const [notify, want] of [[false, 0], [true, 3]]) {
    const C = clock(); const S = fakeAudit(C, [row(1, C.now() - 5000)]); let hidden = false;
    const P = auditPoller({ fetch: S.fetch, onFeed: () => { }, hidden: () => hidden, notify: () => notify, now: C.now, setT: C.setT, clearT: C.clearT });
    await P.start(); hidden = true; P.onVis(); const r0 = S.calls.length;
    await C.advance(50 * MIN);   // 15 و30 و45 دقيقة ⇒ 4 في الساعة
    assert.equal(S.calls.length - r0, want, 'notify=' + notify);
    hidden = false; P.onVis(); await C.advance(1000); assert.equal(S.calls.length - r0, want + 1, 'العودة ⇒ تحديث فوري'); P.stop();
  }
});

test('auditPoller: الرفض بالقواعد يوقف التحديث نهائيًا (كان يُعاد كل دقيقة)', async () => {
  const C = clock(); let n = 0;
  const P = auditPoller({ fetch: async () => { n++; return { denied: true }; }, onFeed: () => { }, now: C.now, setT: C.setT, clearT: C.clearT });
  await P.start(); await C.advance(HOUR); assert.equal(n, 1); assert.equal(P.state.stopped, true);
});

test('عدّاد القراءات: أعداد لكل مصدر بلا معرّفات، وصنف المستند بلا رقم الفرع', () => {
  meterReset(0); meterAdd('get:org'); meterAdd('chunks:org', 3); meterAdd('audit', 50); meterAdd('x', 0); meterAdd('x', -2);
  const S = meterSnap(30 * MIN);
  assert.equal(S.total, 54); assert.equal(S.perHour, 108); assert.deepEqual(S.rows.map(r => r.src), ['audit', 'chunks:org', 'get:org']);
  assert.equal(keyClass('rms8:br_b123'), 'br'); assert.equal(keyClass('rms8:pos_b1_202611'), 'pos'); assert.equal(keyClass('rms8:pulse'), 'pulse'); assert.equal(keyClass('rms8:org'), 'org');
});

test('المصدر: لا جلب 300 كل دقيقة، والاستماع يتوقف في الخلفية، والنبضة وفحص الإصدار والاستطلاع يتجاهلون المخفي، وحارس الحصة للقراءة', () => {
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.ok(!/auditFetch\(300\)/.test(app) && !/setInterval\(go, 60000\)/.test(app), 'الحلقة القديمة أزيلت');
  assert.match(app, /auditPoller\(\{ fetch: auditFetch/);
  assert.match(app, /if \(boot !== 'ready' \|\| needAuth \|\| bgPause\) return;/);
  assert.match(app, /\[boot, needAuth, refresh, brSetVer, bgPause(, pinVer)?\]/);   // v56.256: + pinVer (مستند أرقام PIN للفرع المنقول)
  assert.match(app, /setTimeout\(\(\) => setBgPause\(true\), LISTEN_PAUSE_MS\)/);
  assert.match(app, /if \(typeof document !== 'undefined' && document\.hidden\) return; lastChk = Date\.now\(\);/, 'فحص الإصدار');
  assert.match(app, /if \(silent && typeof document !== 'undefined' && document\.hidden\) return;/, 'الاستطلاع');
  assert.match(app, /const beat = async \(\) => \{\n\s+if \(typeof document !== 'undefined' && document\.hidden\) return;/, 'النبضة');
  assert.match(app, /pollLoop\(\{ base: live \? POLL_LIVE_MS : 8000, fs: cloud\.mode === 'firestore'/);
  assert.match(app, /c\.f\.where\('at', '>', c\.f\.Timestamp\.fromMillis\(sinceMs\)\)/);
  assert.match(app, /نفدت حصة قاعدة البيانات اليومية — تتجدد قرابة 11:00 صباحًا/);
  const st = fs.readFileSync(new URL('../storage.js', import.meta.url), 'utf8');
  assert.match(st, /if \(Date\.now\(\) < quotaUntil\) \{ last = Object\.assign/);
  assert.match(st, /if \(isQuota\(e\)\) \{ quotaUntil = Date\.now\(\) \+ 15 \* 60000; break; \}/);
  assert.match(st, /if \(!snap\.metadata\?\.fromCache\) meterAdd\('listen:'/);
  const sm = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(sm, /<ReadMeterCard me=\{me\} \/>/);
  const rm = fs.readFileSync(new URL('../mods/admin/ReadMeter.jsx', import.meta.url), 'utf8');
  assert.match(rm, /me\.role !== 'system_admin'\) return null/);
});

/* ===== ملخصات الإغلاق: خروج مبكر ===== */
const ORG = (on) => ({ branches: [{ id: 'b1', name: 'فرع أ', isActive: true }], users: [{ id: 'u1', name: 'مالك', email: 'o@x.sa', role: 'system_admin' }], closeAlerts: { on, dailyAt: '23:59' } });
const head = (v, t = 1) => ({ parts: 1, updatedAt: t, value: JSON.stringify(v) });
function fakeIo(db, tokens = { t1: { email: 'o@x.sa', token: 'SECRET-TOKEN-1' } }) {
  const S = { reads: 0, cols: [], sent: [] };
  S.listCol = async (c) => { S.cols.push(c); const src = c === 'pushTokens' ? tokens : c === 'members' ? { 'o@x.sa': { role: 'system_admin' } } : db; S.reads += Math.max(1, Object.keys(src).length); return JSON.parse(JSON.stringify(src)); };
  S.batchGet = async (ids) => { const o = {}; ids.forEach(id => { S.reads++; if (db[id]) o[id] = JSON.parse(JSON.stringify(db[id])); }); return o; };
  S.send = async (m) => { S.sent.push(m.tag); return 'ok'; };
  return S;
}
const NOWP = new Date(2026, 10, 29, 12, 0).getTime();

test('push: لا أجهزة ⇒ خروج بلا قراءة platform؛ الإعداد مغلق ⇒ رأس المنشأة وحده (قراءة واحدة) ولا تصفّح للمجموعة', async () => {
  const db = { rms8_org: head(ORG(false)), rms8_core: head({}), rms8_br_b1: head({}), rms8_bf_b1: head({ files: [] }) };
  const io0 = fakeIo(db, {}); const r0 = await runPushAlerts({ ...io0, E, state: null, now: NOWP });
  assert.equal(r0.exit, 'no-tokens'); assert.equal(r0.state, null); assert.deepEqual(io0.cols, ['pushTokens']); assert.equal(io0.reads, 1);
  const io = fakeIo(db); const r1 = await runPushAlerts({ ...io, E, state: null, now: NOWP });
  assert.equal(r1.exit, 'off'); assert.deepEqual(io.cols, ['pushTokens'], 'لا تصفّح لمجموعة platform ولا الأعضاء'); assert.equal(io.reads, 2);
  const io2 = fakeIo(db); const r2 = await runPushAlerts({ ...io2, E, state: r1.state, now: NOWP + 10 * MIN });
  assert.equal(r2.exit, 'off'); assert.equal(io2.reads, 2, 'جهاز + رأس المنشأة');
});

test('push: مفعّل ⇒ الأول كامل بلا إرسال، ثم بلا تغيير = رؤوس فقط، والتغيير يُرسل، والأجهزة الجديدة وعبور ساعة التقرير وعمر 6 ساعات تُعيد الحساب', async () => {
  // v56.90: نافذة اليومين في closeAlertEvents تُحسب من ساعة النظام الفعلية، فالتاريخ الثابت NOWP يصبح «قديمًا» بعد يومين (قنبلة توقيت) — تُثبَّت الساعة على NOWP
  mock.timers.enable({ apis: ['Date'], now: NOWP }); try {
  const shift = { id: 's1', branchId: 'b1', status: 'closed', closedAt: new Date(NOWP - MIN).toISOString(), closedBy: 'أ', expected: 100, counted: 100, diff: 0, n: 2, total: 100 };
  const db = { rms8_org: head(ORG(true)), rms8_core: head({}), rms8_br_b1: { parts: 2, updatedAt: 5, ver: 'abcd', value: '' }, rms8_bf_b1: head({ files: [] }) };
  const brTxt = JSON.stringify({ posShifts: [] }); db.rms8_br_b1__abcd_0 = { chunk: brTxt.slice(0, 5) }; db.rms8_br_b1__abcd_1 = { chunk: brTxt.slice(5) };
  const io1 = fakeIo(db); const r1 = await runPushAlerts({ ...io1, E, state: null, now: NOWP });
  assert.equal(r1.exit, 'sent'); assert.equal(r1.why, 'first'); assert.equal(r1.stats.first, true); assert.equal(io1.sent.length, 0);
  assert.ok(!io1.cols.includes('platform')); assert.ok(r1.state.stamps.rms8_br_b1 && !JSON.stringify(r1.state).includes('SECRET-TOKEN'), 'لا رموز في الحالة');
  const io2 = fakeIo(db); const r2 = await runPushAlerts({ ...io2, E, state: r1.state, now: NOWP + 10 * MIN });
  assert.equal(r2.exit, 'same'); assert.equal(io2.reads, 1 + 1 + 2, 'جهاز + رأس المنشأة + رأسا المركز والفرع — بلا أجزاء ولا أعضاء'); assert.deepEqual(io2.cols, ['pushTokens']);
  const txt2 = JSON.stringify({ posShifts: [shift] }); db.rms8_br_b1 = { parts: 2, updatedAt: 6, ver: 'efgh', value: '' }; db.rms8_br_b1__efgh_0 = { chunk: txt2.slice(0, 9) }; db.rms8_br_b1__efgh_1 = { chunk: txt2.slice(9) };
  const io3 = fakeIo(db); const r3 = await runPushAlerts({ ...io3, E, state: r2.state, now: NOWP + 20 * MIN });
  assert.equal(r3.why, 'changed'); assert.deepEqual(io3.sent.sort(), ['z:sh:s1']);
  const io4 = fakeIo(db); const r4 = await runPushAlerts({ ...io4, E, state: r3.state, now: NOWP + 30 * MIN }); assert.equal(r4.exit, 'same');
  const io5 = fakeIo(db, { t1: { email: 'o@x.sa', token: 'SECRET-TOKEN-1' }, t2: { email: 'o@x.sa', token: 'SECRET-TOKEN-2' } });
  assert.equal((await runPushAlerts({ ...io5, E, state: r4.state, now: NOWP + 40 * MIN })).why, 'tokens');
  const S = r4.state;
  assert.equal(pushNeedFull({ prev: S, stamps: S.stamps, tok: S.tok, now: S.fullAt + PUSH_FULL_MAX_MS, dailyAt: '23:59' }), 'age');
  const morn = new Date(2026, 10, 29, 8, 55).getTime();
  assert.equal(pushNeedFull({ prev: { ...S, fullAt: morn }, stamps: S.stamps, tok: S.tok, now: morn + 10 * MIN, dailyAt: '09:00' }), 'daily', 'عبور ساعة التقرير اليومي');
  assert.equal(pushNeedFull({ prev: { ...S, fullAt: morn }, stamps: S.stamps, tok: S.tok, now: morn + 2 * MIN, dailyAt: '09:00' }), '');
  assert.equal(headStamp(null), '-'); assert.equal(tokSig([{ id: 'a', token: 'x' }]), tokSig([{ id: 'a', token: 'x' }]));
  // الإعداد يُغلق ⇒ يتغير رأس المنشأة ⇒ خروج «مغلق» ثم قراءة واحدة بعدها
  db.rms8_org = head(ORG(false), 9);
  const io6 = fakeIo(db); const r6 = await runPushAlerts({ ...io6, E, state: r4.state, now: NOWP + 50 * MIN }); assert.equal(r6.exit, 'off'); assert.deepEqual(r6.state.sent, r4.state.sent, 'سجل المُرسل محفوظ');
  } finally { mock.timers.reset(); }
});

test('push: المستند التالف ⇒ خطأ صريح (لا إرسال)', async () => {
  const db = { rms8_org: { parts: 2, updatedAt: 1, ver: 'zz', value: '' } };
  await assert.rejects(runPushAlerts({ ...fakeIo(db), E, state: null, now: NOWP }), e => e.code === 'corrupt');
});

/* ===== المراجعة الأمنية (527a657): الرفض وحده يوقف السجل، وملف الحالة بلا بريد ===== */
test('auditPoller: المهلة/الشبكة ⇒ يستمر ويحدّث السجل لاحقًا، والحصة تؤجل الجلب حتى موعد الاستئناف', async () => {
  const C = clock(); let n = 0, feed = null;
  const fetch = async () => { n++; if (n === 1) throw Object.assign(new Error('timeout'), { code: 'timeout' }); if (n === 2) return null; return [row(1, C.now() - 1000)]; };
  const P = auditPoller({ fetch, onFeed: f => { feed = f; }, now: C.now, setT: C.setT, clearT: C.clearT });
  await P.start(); assert.equal(feed, null); assert.equal(P.state.stopped, false, 'المهلة لا توقف');
  await C.advance(MIN); assert.equal(P.state.stopped, false, 'null لا يوقف'); await C.advance(MIN);
  assert.equal(feed.length, 1, 'وصل السجل بعد المحاولة التالية'); assert.equal(P.state.timer, true); P.stop();
  const C2 = clock(); let m = 0; const qu = C2.now() + 20 * MIN;
  const P2 = auditPoller({ fetch: async () => { m++; return []; }, onFeed: () => { }, quotaUntil: () => (C2.now() < qu ? qu : 0), now: C2.now, setT: C2.setT, clearT: C2.clearT });
  await P2.start(); assert.equal(m, 0, 'لا جلب أثناء الحصة');
  await C2.advance(19 * MIN); assert.equal(m, 0); await C2.advance(1.5 * MIN); assert.equal(m, 1, 'يستأنف عند موعدها'); P2.stop();
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /catch \(e\) \{ cloud\.noteQuota\(e\); return e && \(e\.code === 'permission-denied' \|\| e\.code === 'PERMISSION_DENIED'\) \? \{ denied: true \} : null; \}/);
});

test('push: ملف الحالة يحفظ بصمة المستلم لا بريده، والحالة القديمة بالبريد ما زالت تمنع التكرار', async () => {
  const { plan, recipients, recipFp, sentKey } = await import('../scripts/push-lib.mjs');
  const org = ORG(true); const R = recipients(org, { 'o@x.sa': { role: 'system_admin' } }, [{ id: 't1', email: 'o@x.sa', token: 'x' }], E);
  const ops = { posShifts: [{ id: 's9', branchId: 'b1', status: 'closed', closedAt: new Date().toISOString(), closedBy: 'أ', expected: 1, counted: 1, diff: 0, n: 1, total: 1 }] };
  const p1 = plan(org, ops, R, [], E, true);
  assert.ok(p1.sent.length && p1.sent.every(k => !k.includes('@')), 'لا بريد في الحالة'); assert.ok(p1.sent.includes(recipFp('o@x.sa') + '|z:sh:s9'));
  assert.equal(recipFp('O@X.sa'), recipFp('o@x.sa')); assert.equal(sentKey('o@x.sa|z:sh:s9'), recipFp('o@x.sa') + '|z:sh:s9'); assert.equal(sentKey('rabc|x'), 'rabc|x');
  const old = plan(org, ops, R, ['o@x.sa|z:sh:s9'], E, false);
  assert.equal(old.msgs.length, 0, 'المُرسل سابقًا بصيغة البريد لا يُعاد إرساله'); assert.ok(old.sent.every(k => !k.includes('@')), 'تُحوَّل عند الحفظ');
  assert.equal(plan(org, ops, R, [], E, false).msgs.length, 1);
});
