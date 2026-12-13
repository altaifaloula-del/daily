// v56.241 (H2b، مدقق الأمن) — أداة الأجزاء اليتيمة لمستند المنشأة (rms8_org) بحساب الخدمة.
//   الافتراضي تشغيل جاف: يسرد المعرّفات والأحجام فقط (لا قيم). --apply يحذفها ثم يتحقق. حذف بيانات إنتاج ⇒ بموافقة المالك فقط، ويُفضَّل في نافذة صيانة.
//   ضمانات ضد إتلاف مستند حي (كتابة جارية تكتب الأجزاء بنسخة جديدة ثم تحوّل الرأس إليها):
//     (أ) لا يُحذف جزء عمره أقل من MIN_AGE_MIN دقيقة (من updateTime)؛ (ب) يُعاد قراءة الرأس قبل الحذف ويُلغى التشغيل إن تغيّر؛
//     (ج) كل حذف مشروط بـ currentDocument.updateTime (لم يتغير منذ القراءة).
//   الاستعمال: PROJECT_ID=… GOOGLE_APPLICATION_CREDENTIALS=… node scripts/org-orphans.mjs [--base rms8_org] [--apply]
import { GoogleAuth } from 'google-auth-library';
import { decodeFields, orphanChunks, orphanSafe } from './backup-lib.mjs';

const MIN_AGE_MIN = 15;
const pid = process.env.PROJECT_ID; const apply = process.argv.includes('--apply');
const bi = process.argv.indexOf('--base'); const base = bi > 0 ? process.argv[bi + 1] : 'rms8_org';
if (!pid) { console.error('PROJECT_ID مطلوب'); process.exit(2); }
if (!/^rms8_[a-z0-9_]{1,40}$/.test(base)) { console.error('اسم مستند غير صالح'); process.exit(2); }
const client = await new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] }).getClient();
const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(pid)}/databases/(default)/documents/platform`;
let serverNow = 0;   // مدقق الأمن: العمر بوقت الخادم (ترويسة Date) لا بساعة الجهاز
const list = async () => { const docs = {}, upd = {}; let token = '';
  do { const r = await client.request({ url: root + '?pageSize=300' + (token ? '&pageToken=' + encodeURIComponent(token) : '') });
    const hd = Date.parse((r.headers && (r.headers.date || (r.headers.get && r.headers.get('date')))) || ''); if (Number.isFinite(hd)) serverNow = hd;
    for (const d of r.data.documents || []) { const id = d.name.split('/').pop(); if (id === base || id.startsWith(base + '__')) { docs[id] = decodeFields(d.fields); upd[id] = d.updateTime; } }
    token = r.data.nextPageToken || ''; } while (token);
  return { docs, upd }; };
const L = await list();
if (!serverNow) { console.error('::error::تعذّر معرفة وقت الخادم — لا حذف'); process.exit(1); }
const cand = orphanSafe(orphanChunks(L.docs, base), L.upd, serverNow, MIN_AGE_MIN);
console.log((apply ? 'حذف' : 'تشغيل جاف') + ' — ' + base + ': ' + cand.ok.length + ' جزء يتيم قابل للحذف، ' + cand.ok.reduce((a, x) => a + x.bytes, 0) + ' بايت؛ ' + cand.young.length + ' أحدث من ' + MIN_AGE_MIN + ' دقيقة (لا يُحذف)');
cand.ok.forEach(x => console.log('  ' + x.id + '  ' + x.bytes));
if (!apply) process.exit(0);
// (ب) الرأس لم يتغير منذ القائمة
const h = await client.request({ url: root + '/' + encodeURIComponent(base) });
if (h.data.updateTime !== L.upd[base]) { console.error('::error::تغيّر رأس المستند أثناء التشغيل — أُلغي الحذف، أعد التشغيل لاحقًا'); process.exit(1); }
let n = 0;
for (const x of cand.ok) {
  try { await client.request({ url: root + '/' + encodeURIComponent(x.id) + '?currentDocument.updateTime=' + encodeURIComponent(L.upd[x.id]), method: 'DELETE' }); n++; }   // (ج)
  catch (e) { console.error('::warning::لم يُحذف ' + x.id + ' (تغيّر منذ القراءة؟) ' + (e?.response?.status || '')); }
}
const after = orphanChunks((await list()).docs, base);
const left = after.filter(x => cand.ok.some(y => y.id === x.id));   // ما كان يجب حذفه وبقي ⇒ فشل
console.log('حُذف ' + n + '؛ المتبقي يتيمًا: ' + after.length + (after.length ? ' (الأحدث عمرًا يُعاد تشغيله لاحقًا)' : ' ✓'));
if (left.length) { console.error('::error::لم يُحذف ' + left.length + ' جزء مؤهل'); process.exit(1); }
