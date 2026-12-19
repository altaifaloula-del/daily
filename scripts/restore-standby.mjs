// v56.375 — قرار المجلس 7 (BKP-01): استعادة نسخة ليلية مشفّرة إلى مشروع Firebase **احتياطي** (لا الإنتاج أبدًا).
//   BACKUP_FILE=… BACKUP_KEY=… STANDBY_PROJECT_ID=… PROD_PROJECT_ID=… GOOGLE_APPLICATION_CREDENTIALS=sa.json node scripts/restore-standby.mjs
//   بلا APPLY=1 ⇒ تشغيل جاف: فك ⇒ فحص المحرك والتوازن ⇒ مطابقة السجلات المحمية ⇒ خطة الكتابة (أعداد فقط) ⇒ لا كتابة.
//   APPLY=1 + CONFIRM=RESTORE-<المشروع> ⇒ يكتب في المشروع الاحتياطي (يرفض إن لم يكن فارغًا) ثم يقرأ ويطابق بصمةً ببصمة ويقيس الزمن.
// الحراسة (standbyGuard): يرفض الإنتاج daily-5a260 وPROD_PROJECT_ID وكل مشروع منشأة في public/tenants، ويشترط أن حساب الخدمة للمشروع الاحتياطي نفسه.
// المخرَج: ملف ملخص بالأعداد والزمن فقط (بلا بيانات).
import fs from 'node:fs';
import path from 'node:path';
import { GoogleAuth } from 'google-auth-library';
import { decrypt, assemble, composeLogical, decodeFields } from './backup-lib.mjs';
import { disassemble, fingerprint, diffPrints, reconcileProtected, standbyGuard, standbyWrites, standbyBatches, fsEncodeTyped, fsDocBytes } from './restore-lib.mjs';
import { buildEngine } from '../tests/build-engine.mjs';

const env = process.env, apply = env.APPLY === '1';
const fail = (m) => { console.error('::error::' + m); process.exit(1); };
const t0 = Date.now(), log = [];
const step = (m) => { log.push(m); console.log('✓ ' + m); };

// 1) الحراسة قبل أي قراءة أو شبكة
const tenants = (() => { try { const d = path.join(process.cwd(), 'public', 'tenants');
  return fs.readdirSync(d).filter(f => f.endsWith('.json')).map(f => { try { const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); return (j.firebase && j.firebase.projectId) || j.projectId || ''; } catch { return ''; } }); } catch { return []; } })();
let saProject = '';
try { saProject = JSON.parse(fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS || '', 'utf8')).project_id || ''; } catch { }
const g = standbyGuard({ standby: env.STANDBY_PROJECT_ID, prod: env.PROD_PROJECT_ID, tenants, saProject, confirm: env.CONFIRM, apply });
if (g) fail(g);
const pid = env.STANDBY_PROJECT_ID.trim();
step('الهدف مشروع احتياطي: ' + pid + (apply ? ' (كتابة)' : ' (تشغيل جاف — لا كتابة)'));

// 2) فك التشفير والفحص
const file = env.BACKUP_FILE; if (!file || !fs.existsSync(file)) fail('ملف النسخة غير موجود: ' + file);
const pl = JSON.parse(decrypt(fs.readFileSync(file), env.BACKUP_KEY).toString('utf8')); step('فك التشفير (' + Math.round(fs.statSync(file).size / 1024) + ' KB)');
const E = await buildEngine();
const V = E.verifyBackup(pl.logical); if (!V.ok) fail('النسخة لم تجتز الفحص: ' + V.err); if (!V.balanced) fail('الدفاتر غير متوازنة');
step('فحص المحرك: ' + V.counts.closings + ' إغلاق · ' + V.counts.entries + ' قيد · الدفاتر متوازنة');
const P = reconcileProtected(E, pl.logical, pl.raw || {});
step('مطابقة السجلات المحمية: ' + (Object.values(P).every(r => r.ok) ? 'سليمة' : 'فيها فروق — ' + Object.entries(P).filter(([, r]) => !r.ok).map(([k]) => k).join('، ')));

// 3) الخطة
const before = fingerprint(pl.logical);
const docs = disassemble(pl.platform || {});
const writes = standbyWrites(docs, pl.raw || {}, pl.rawTypes), batches = standbyBatches(writes);
const big = writes.filter(w => fsDocBytes(w.data) > 1040000);   // حد المستند 1,048,576 بايت
if (big.length) fail('مستندات أكبر من حد Firestore: ' + big.map(w => w.col + '/' + w.id).join('، '));
const byCol = {}; writes.forEach(w => { byCol[w.col] = (byCol[w.col] || 0) + 1; });
if (!pl.rawTypes) step('تنبيه: نسخة أقدم من v56.375 بلا أنواع الحقول — الطوابع الزمنية في السجلات الخام (مثل at) تُستعاد نصًا');
step('خطة الكتابة: ' + writes.length + ' مستند في ' + batches.length + ' دفعة — ' + Object.entries(byCol).map(([k, n]) => k + ' ' + n).join(' · '));

const summary = { at: new Date().toISOString(), project: pid, mode: apply ? 'apply' : 'dry-run', counts: V.counts, protected: P, docs: writes.length, batches: batches.length, collections: byCol, steps: log };
if (apply) {
  const client = await new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] }).getClient();
  const db = `projects/${encodeURIComponent(pid)}/databases/(default)`, root = `https://firestore.googleapis.com/v1/${db}/documents`;
  const req = (o) => client.request(o).catch(e => fail((o.what || 'طلب') + ' (' + (e?.response?.status || '?') + '): ' + JSON.stringify(e?.response?.data?.error?.message || e?.message || e)));
  // المشروع الاحتياطي يجب أن يكون فارغًا: لا كتابة فوق بيانات قائمة (قد تكون استعادة سابقة أو استعمالًا فعليًا)
  const cols = (await req({ url: root + ':listCollectionIds', method: 'POST', data: { pageSize: 300 }, what: 'قراءة المجموعات' })).data.collectionIds || [];
  if (cols.length) fail('المشروع الاحتياطي ليس فارغًا (' + cols.join('، ') + ') — أفرغه من وحدة تحكم Firebase أولًا');
  const tw = Date.now(); let n = 0;
  for (const B of batches) {
    await req({ url: `https://firestore.googleapis.com/v1/${db}/documents:commit`, method: 'POST', what: 'الكتابة',
      data: { writes: B.map(w => ({ update: { name: `${db}/documents/${w.col}/${w.id}`, fields: fsEncodeTyped(w.data, w.types).mapValue.fields }, currentDocument: { exists: false } })) } });   // لا كتابة فوق مستند قائم
    n += B.length; if (n % 2000 < B.length) console.log('  … ' + n + '/' + writes.length);
  }
  step('الكتابة: ' + n + ' مستند خلال ' + Math.round((Date.now() - tw) / 1000) + ' ث');
  // القراءة والمطابقة
  const read = {}; let tok = '';
  do { const r = await req({ url: root + '/platform?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''), what: 'القراءة' });
    (r.data.documents || []).forEach(d => { read[d.name.split('/').pop()] = decodeFields(d.fields || {}); }); tok = r.data.nextPageToken || ''; } while (tok);
  const A = assemble(read); if (A.errors.length) fail('إعادة التجميع: ' + A.errors.map(e => e.id + ' ' + e.err).join('، '));
  const L2 = composeLogical(A.values), d = diffPrints(before, fingerprint(L2)); if (d.length) fail('البيانات بعد الاستعادة تختلف عن النسخة: ' + d.join('، '));
  const V2 = E.verifyBackup(L2); if (!V2.ok || !V2.balanced || JSON.stringify(V2.counts) !== JSON.stringify(V.counts)) fail('أرقام المحرك بعد الاستعادة تختلف');
  step('المطابقة بعد الاستعادة: متطابقة بصمةً ببصمة، والأعداد والتوازن كما هي');
  // المجموعات الخام (السجلات المحمية وسجل التدقيق…): العدد في كل مجموعة كما في النسخة
  const cnt = async (col) => { let n = 0, t = ''; do { const r = await req({ url: root + '/' + encodeURIComponent(col) + '?pageSize=300&mask.fieldPaths=__name__' + (t ? '&pageToken=' + encodeURIComponent(t) : ''), what: 'عدّ ' + col });
    n += (r.data.documents || []).length; t = r.data.nextPageToken || ''; } while (t); return n; };
  const miss = []; for (const [col, k] of Object.entries(byCol)) { if (col === 'platform') continue; const n = await cnt(col); if (n !== k) miss.push(col + ' ' + n + '/' + k); }
  if (miss.length) fail('عدد المستندات بعد الاستعادة لا يطابق: ' + miss.join('، '));
  step('المجموعات الخام: ' + Object.keys(byCol).filter(c => c !== 'platform').length + ' مجموعة بالعدد نفسه');
}
summary.seconds = Math.round((Date.now() - t0) / 1000); summary.steps = log;
fs.writeFileSync(env.OUT || 'restore-standby.json', JSON.stringify(summary, null, 2));
console.log('✓ ' + (apply ? 'الاستعادة إلى المشروع الاحتياطي ناجحة' : 'التشغيل الجاف ناجح') + ' خلال ' + summary.seconds + ' ث');
if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, '### ' + (apply ? 'الاستعادة إلى المشروع الاحتياطي ✓' : 'تشغيل جاف للاستعادة ✓') + '\n\n' + log.map(x => '- ' + x).join('\n') + '\n\nالزمن الكلي: ' + summary.seconds + ' ث\n');
