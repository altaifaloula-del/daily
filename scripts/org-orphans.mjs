// v56.241 (H2b، مدقق الأمن) — أداة الأجزاء اليتيمة لمستند المنشأة (rms8_org) بحساب الخدمة.
//   الافتراضي تشغيل جاف: يسرد المعرّفات والأحجام فقط (لا قيم). --apply يحذفها ثم يتحقق. حذف بيانات إنتاج ⇒ بموافقة المالك فقط.
//   الاستعمال: PROJECT_ID=… GOOGLE_APPLICATION_CREDENTIALS=… node scripts/org-orphans.mjs [--base rms8_org] [--apply]
import { GoogleAuth } from 'google-auth-library';
import { decodeFields, orphanChunks } from './backup-lib.mjs';

const pid = process.env.PROJECT_ID; const apply = process.argv.includes('--apply');
const bi = process.argv.indexOf('--base'); const base = bi > 0 ? process.argv[bi + 1] : 'rms8_org';
if (!pid) { console.error('PROJECT_ID مطلوب'); process.exit(2); }
if (!/^rms8_[a-z0-9_]{1,40}$/.test(base)) { console.error('اسم مستند غير صالح'); process.exit(2); }
const client = await new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] }).getClient();
const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(pid)}/databases/(default)/documents/platform`;
const list = async () => { const docs = {}; let token = '';
  do { const r = await client.request({ url: root + '?pageSize=300' + (token ? '&pageToken=' + encodeURIComponent(token) : '') });
    for (const d of r.data.documents || []) { const id = d.name.split('/').pop(); if (id === base || id.startsWith(base + '__')) docs[id] = decodeFields(d.fields); }
    token = r.data.nextPageToken || ''; } while (token);
  return docs; };
const before = orphanChunks(await list(), base);
console.log((apply ? 'حذف' : 'تشغيل جاف') + ' — ' + base + ': ' + before.length + ' جزء يتيم، ' + before.reduce((a, x) => a + x.bytes, 0) + ' بايت');
before.forEach(x => console.log('  ' + x.id + '  ' + x.bytes));
if (!apply) process.exit(0);
for (const x of before) await client.request({ url: root + '/' + encodeURIComponent(x.id), method: 'DELETE' });
const after = orphanChunks(await list(), base);
console.log(after.length ? '::error::بقي ' + after.length + ' جزء يتيم' : 'تحقق: لا أجزاء يتيمة ✓'); process.exit(after.length ? 1 : 0);
