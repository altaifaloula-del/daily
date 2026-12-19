// v56.375 — قرار المجلس 7: الاستعادة إلى مشروع Firebase احتياطي (BKP-01) + التقطيع بالبايتات (BKP-02). بيانات وهمية، بلا شبكة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { assemble, composeLogical, encrypt } from '../scripts/backup-lib.mjs';
import { disassemble, splitUtf8, CHUNK, fingerprint, diffPrints, standbyGuard, standbyWrites, standbyBatches, PROD_DEFAULT } from '../scripts/restore-lib.mjs';
import { buildEngine } from './build-engine.mjs';

test('BKP-02: نص عربي كبير يُقطَّع بالبايتات — كل جزء ≤ 900,000 بايت (كان 1,400,012 بايت > حد المستند)، والتجميع يعيده كما هو', () => {
  const big = { rms8_core: { notes: 'مكتسب'.repeat(400000), emoji: '😀'.repeat(1000) } };
  const D = disassemble(big);
  const parts = Object.entries(D).filter(([k]) => k.includes('__'));
  assert.ok(parts.length >= 3);
  parts.forEach(([, v]) => assert.ok(Buffer.byteLength(v.chunk, 'utf8') <= CHUNK, 'جزء أكبر من الحد'));
  const A = assemble(D); assert.deepEqual(A.errors, []); assert.deepEqual(A.values.rms8_core, big.rms8_core);
  // لا يُكسر زوج بدل (رمز تعبيري) بين جزأين
  splitUtf8('a' + '😀'.repeat(10), 5).forEach(p => assert.equal(Buffer.from(p, 'utf8').toString('utf8'), p));
});

test('نسخة splitUtf8 هنا مطابقة لنسخة المنصة في storage.js', () => {
  const src = fs.readFileSync('storage.js', 'utf8'), lib = fs.readFileSync('scripts/restore-lib.mjs', 'utf8');
  const body = (t) => t.slice(t.indexOf('export function splitUtf8'), t.indexOf('\n}\n', t.indexOf('export function splitUtf8'))).replace(/maxBytes = \w+/, '');
  assert.equal(body(lib), body(src));
});

test('الحراسة: الإنتاج والمنشآت المسجلة وحساب خدمة لمشروع آخر والتأكيد الناقص ⇒ رفض', () => {
  const ok = { standby: 'mq-standby-1', prod: 'prod-proj-1', tenants: ['tenant-proj-2'], saProject: 'mq-standby-1' };
  assert.equal(standbyGuard(ok), '');
  assert.match(standbyGuard({ ...ok, standby: PROD_DEFAULT, saProject: PROD_DEFAULT }), /إنتاج/);
  assert.match(standbyGuard({ ...ok, standby: 'prod-proj-1', saProject: 'prod-proj-1' }), /إنتاج/);
  assert.match(standbyGuard({ ...ok, standby: 'tenant-proj-2', saProject: 'tenant-proj-2' }), /منشأة مسجّلة/);
  assert.match(standbyGuard({ ...ok, saProject: 'prod-proj-1' }), /حساب الخدمة/);
  assert.match(standbyGuard({ ...ok, prod: '' }), /الإنتاج/);
  assert.match(standbyGuard({ ...ok, standby: '' }), /لم يُضبط/);
  assert.match(standbyGuard({ ...ok, apply: true }), /RESTORE-mq-standby-1/);
  assert.match(standbyGuard({ ...ok, apply: true, confirm: 'RESTORE-other' }), /RESTORE-mq-standby-1/);
  assert.equal(standbyGuard({ ...ok, apply: true, confirm: 'RESTORE-mq-standby-1' }), '');
});

test('خطة الكتابة والدفعات: المنصة المفككة + المجموعات الخام، ودفعات ≤ 400 كتابة و≤ 8MB', () => {
  const W = standbyWrites({ rms8_org: { parts: 1 }, admins: { e: [] } }, { fin_journal: { a: { x: 1 }, b: { x: 2 } }, platform: { junk: {} } });
  assert.deepEqual(W.map(w => w.col + '/' + w.id), ['platform/rms8_org', 'platform/admins', 'fin_journal/a', 'fin_journal/b']);
  const many = Array.from({ length: 900 }, (_, i) => ({ col: 'c', id: 'd' + i, data: { v: i } }));
  assert.deepEqual(standbyBatches(many).map(b => b.length), [400, 400, 100]);
  const heavy = Array.from({ length: 12 }, (_, i) => ({ col: 'c', id: 'h' + i, data: { s: 'x'.repeat(850000) } }));
  standbyBatches(heavy).forEach(b => assert.ok(b.reduce((a, w) => a + w.data.s.length, 0) <= 8000000));
});

test('السكربت: تشغيل جاف بلا شبكة ينجح ويكتب ملخصًا بالأعداد فقط، ويرفض الإنتاج والكتابة بلا تأكيد قبل أي اتصال', async () => {
  const E = await buildEngine();
  const org = { branches: [{ id: 'b1', name: 'فرع' }], users: [{ id: 'u1' }], suppliers: [], items: [], assets: [] };
  const values = { rms8_org: org, rms8_core: { journalManual: [], invoices: [], cashVouchers: [], salesInvoices: [], notes: 'ملاحظة'.repeat(200000) },
    rms8_br_b1: { closings: [{ id: 'c1', branchId: 'b1', date: '2026-11-01', status: 'approved', cash: 100, card: 0, sales: 100 }] } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'standby-')), f = path.join(dir, 'b.enc'), out = path.join(dir, 's.json'), sa = path.join(dir, 'sa.json');
  fs.writeFileSync(f, encrypt(Buffer.from(JSON.stringify({ logical: composeLogical(values), platform: values, raw: { audit_log: { a1: { t: 'x' } } } })), 'مفتاح-تمرين-طويل'));
  fs.writeFileSync(sa, JSON.stringify({ project_id: 'mq-standby-1' }));
  const env = { ...process.env, BACKUP_FILE: f, BACKUP_KEY: 'مفتاح-تمرين-طويل', OUT: out, GOOGLE_APPLICATION_CREDENTIALS: sa, STANDBY_PROJECT_ID: 'mq-standby-1', PROD_PROJECT_ID: 'prod-proj-1', APPLY: '', CONFIRM: '' };
  const o = execFileSync('node', ['scripts/restore-standby.mjs'], { env, encoding: 'utf8' });
  assert.match(o, /تشغيل جاف — لا كتابة/); assert.match(o, /التشغيل الجاف ناجح/);
  const S = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(S.mode, 'dry-run'); assert.equal(S.counts.closings, 1); assert.equal(S.collections.audit_log, 1); assert.ok(S.collections.platform >= 3, 'المستند الكبير مقسّم');
  assert.ok(!JSON.stringify(S).includes('ملاحظة'), 'الملخص بلا بيانات');
  const bad = (e) => assert.throws(() => execFileSync('node', ['scripts/restore-standby.mjs'], { env: { ...env, ...e }, encoding: 'utf8', stdio: 'pipe' }));
  fs.writeFileSync(path.join(dir, 'sa-prod.json'), JSON.stringify({ project_id: PROD_DEFAULT }));
  bad({ STANDBY_PROJECT_ID: PROD_DEFAULT, GOOGLE_APPLICATION_CREDENTIALS: path.join(dir, 'sa-prod.json') });
  bad({ APPLY: '1' });   // بلا تأكيد ⇒ رفض قبل أي اتصال
  bad({ PROD_PROJECT_ID: '' });
});
