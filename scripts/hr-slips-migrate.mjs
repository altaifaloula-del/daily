// v56.261 (H3c) — نقل القسائم والإشعارات المالية القائمة (قبل H3) من مستندات الفروع إلى السجل المحمي hr_slips بحساب الخدمة.
//   الافتراضي **تشغيل جاف**: يطابق كل مستند بمصدره المحاسبي ويطبع الأعداد والفروق (المعرّفات والسبب فقط — لا مبالغ ولا أسماء).
//   --apply --confirm=<PROJECT_ID>: ينقل المطابق وحده (لا يُنقل الفرق بصمت)، ولا يكرر الموجود، ويختم الموقَّع بمفتاح الخادم، ثم يتحقق.
//   نقل بيانات إنتاج ⇒ بموافقة المالك، بعد نسخة احتياطية (scripts/nightly-backup.mjs) وتشغيل جاف يراجعه المالك.
//   البيئة: PROJECT_ID، GOOGLE_APPLICATION_CREDENTIALS، HR_SIGN_KEY (≥32)، و--tenant=<المعرّف> (الافتراضي default — كما يشتقه server.js).
import { GoogleAuth } from 'google-auth-library';
import { assemble, decodeFields } from './backup-lib.mjs';
import { planMigration } from './hr-slips-lib.mjs';
import { keysOf } from '../server-hrsign.js';
import { RECON_AR } from '../hr-sign.js';

const arg = (k) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : ''; };
const pid = process.env.PROJECT_ID, apply = process.argv.includes('--apply'), tenant = arg('tenant') || 'default';
if (!pid) { console.error('PROJECT_ID مطلوب'); process.exit(2); }
if (apply && arg('confirm') !== pid) { console.error('للنقل الفعلي: --apply --confirm=' + pid); process.exit(2); }
// v56.325: --report = تشغيل جاف من GitHub Actions: لا يطبع معرّفات (السجل عام في مستودع عام)، ويكتب التقرير في hr_slip_log/dryrun_last
//   (مجموعة خادمية يقرؤها مسؤول النظام بخطوتين عبر /api/hr/sign/ready) — والتشغيل الجاف لا يحتاج مفتاح الخادم (لا ختم يُكتب)
const report = process.argv.includes('--report');
if (report && apply) { console.error('--report للتشغيل الجاف وحده'); process.exit(2); }
const sk = process.env.HR_SIGN_KEY || ''; const K = keysOf(sk.length >= 32 ? sk + '|' + tenant : (!apply ? 'dry-run-no-seal-' + 'x'.repeat(32) : ''));
if (!K) { console.error('HR_SIGN_KEY (≥32 حرفًا) مطلوب للنقل الفعلي — بالقيمة نفسها المضبوطة على الخادم'); process.exit(2); }
// للاختبار فقط: محاكي Firestore (FIRESTORE_EMULATOR_HOST) بصلاحية المالك — لا يُضبط في الإنتاج
const EMU = process.env.FIRESTORE_EMULATOR_HOST || '';
const client = EMU ? { request: async ({ url, method = 'GET', data }) => { const r = await fetch(url, { method, headers: { authorization: 'Bearer owner', 'content-type': 'application/json' }, ...(data ? { body: JSON.stringify(data) } : {}) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; } return { data: j }; } }
  : await new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] }).getClient();
const root = 'projects/' + pid + '/databases/(default)', api = (EMU ? 'http://' + EMU : 'https://firestore.googleapis.com') + '/v1/' + root + '/documents';
const list = async (col) => { const out = {}; let token = '';
  do { const r = await client.request({ url: api + '/' + col + '?pageSize=300' + (token ? '&pageToken=' + encodeURIComponent(token) : '') });
    for (const d of r.data.documents || []) out[d.name.split('/').pop()] = decodeFields(d.fields); token = r.data.nextPageToken || ''; } while (token);
  return out; };
const plat = await list('platform'); const A = assemble(plat);
if (A.errors && A.errors.length) { console.error('::error::مستندات تالفة أو ناقصة الأجزاء: ' + A.errors.map(e => e.id).join('، ') + ' — لا نقل'); process.exit(1); }
const existing = Object.keys(await list('hr_slips'));
const P = planMigration(A.values, existing, K, Date.now());
console.log((apply ? 'نقل' : 'تشغيل جاف') + ' — ' + P.total + ' مستند مالي؛ موجود في السجل المحمي: ' + existing.length + '؛ للنقل: ' + P.docs.length);
Object.entries(P.summary).forEach(([w, n]) => console.log('  ' + (RECON_AR[w] || w) + ': ' + n));
if (P.mismatches.length && !report) { console.log('الفروق (لا تُنقل — راجعها):'); P.mismatches.forEach(m => console.log('  ' + m.id + '  ' + m.docType + '  فرع ' + m.branchId + '  ' + (RECON_AR[m.why] || m.why))); }
if (report) {
  const rep = { kind: 'dryrun', at: Date.now(), total: P.total, existing: existing.length, toMove: P.docs.length, summary: P.summary, mismatches: P.mismatches.slice(0, 2000), more: Math.max(0, P.mismatches.length - 2000) };
  await client.request({ url: api + ':commit', method: 'POST', data: { writes: [{ update: { name: root + '/documents/hr_slip_log/dryrun_last', fields: { v: { stringValue: JSON.stringify(rep) } } } }] } });
  console.log('كُتب التقرير في السجل المحمي — يُعرض في «تشغيل حجب بيانات الموظفين» لمسؤول النظام (الفروق: ' + P.mismatches.length + ')');
}
if (!apply) process.exit(0);
const FV = (v) => v === null || v === undefined ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : typeof v === 'string' ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(FV) } } : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FV(x)])) } };
let ok = 0, skipped = 0;
for (let i = 0; i < P.docs.length; i += 200) {
  const writes = P.docs.slice(i, i + 200).map(({ id, fields }) => { const { issuedAtIso, ...rest } = fields; const F = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, FV(v)]));
    F.issuedAt = { timestampValue: issuedAtIso };
    return { update: { name: root + '/documents/hr_slips/' + id, fields: F }, currentDocument: { exists: false } }; });
  try { await client.request({ url: api + ':commit', method: 'POST', data: { writes } }); ok += writes.length; }
  catch (e) { // دفعة فيها مستند وُجد أثناء التشغيل ⇒ كتابة فردية تتخطى الموجود
    for (const w of writes) { try { await client.request({ url: api + ':commit', method: 'POST', data: { writes: [w] } }); ok++; } catch { skipped++; } } }
}
{ const rec = { v: { stringValue: JSON.stringify({ kind: 'migrate', n: ok, skipped, mismatches: P.mismatches.length, at: Date.now() }) } };
  // سجل إضافي بالمعرّف الزمني، و«آخر نقل» يقرؤه فحص الجاهزية (v56.263 H4)
  await client.request({ url: api + ':commit', method: 'POST', data: { writes: [{ update: { name: root + '/documents/hr_slip_log/mig_' + Date.now(), fields: rec }, currentDocument: { exists: false } },
    { update: { name: root + '/documents/hr_slip_log/migrate_last', fields: rec } }] } }); }
// تحقق بالمحتوى لا بالوجود وحده (مدقق صحة العمليات 7): الحالة والمبلغ والموظف والختم كما خُطط
const afterAll = await list('hr_slips'); const missing = P.docs.filter(d => { const x = afterAll[d.id]; const f = d.fields;
  return !x || x.status !== f.status || Math.abs((Number(x.amount) || 0) - f.amount) >= 0.01 || x.employeeId !== f.employeeId || String(x.seal || '') !== String(f.seal || ''); });
console.log('نُقل ' + ok + '؛ تُخطّي (موجود): ' + skipped + '؛ تحقق: ' + (missing.length ? '::error::غير مطابق أو مفقود: ' + missing.map(d => d.id).join('، ') : 'كل المنقول موجود ✓'));
process.exit(missing.length ? 1 : 0);
