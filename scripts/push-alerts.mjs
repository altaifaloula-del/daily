// v45.9 — ملخصات الإغلاق إلى الجوال والمنصة مغلقة (يُشغَّل من GitHub Actions كل 10 دقائق بحساب الخدمة الموجود)
// يقرأ Firestore (قراءة فقط) ⇒ يحسب الملخصات بمحرك المنصة نفسه لكل مستلم حسب دوره وفروعه ⇒ يرسل عبر Firebase Cloud Messaging.
// ما أُرسل يُحفظ في ملف حالة (ذاكرة Actions) فلا يتكرر. لا بيانات في السجل — أعداد فقط.
// v56.78.1 (خفض القراءات): المنطق في runPushAlerts (scripts/push-lib.mjs) — خروج مبكر قبل قراءة البيانات، وقراءة بالأسماء (batchGet)
//   بدل تصفّح مجموعة platform كاملة كل 10 دقائق.
import fs from 'node:fs';
import { GoogleAuth } from 'google-auth-library';
import { decodeFields } from './backup-lib.mjs';
import { runPushAlerts } from './push-lib.mjs';
import { buildEngine } from '../tests/build-engine.mjs';

const pid = process.env.PROJECT_ID, stateFile = process.env.STATE_FILE || 'push-state.json';
if (!pid) { console.error('::error::معرّف المشروع غير مضبوط'); process.exit(1); }
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore', 'https://www.googleapis.com/auth/firebase.messaging'] });
const client = await auth.getClient();
const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(pid)}/databases/(default)/documents`;
const dbName = `projects/${pid}/databases/(default)/documents`;
let reads = 0;
const listCol = async (c) => { const out = {}; let token = '';
  do { const r = await client.request({ url: root + '/' + c + '?pageSize=300' + (token ? '&pageToken=' + encodeURIComponent(token) : '') });
    const ds = r.data.documents || []; reads += Math.max(1, ds.length);
    ds.forEach(d => { out[d.name.split('/').pop()] = decodeFields(d.fields || {}); }); token = r.data.nextPageToken || ''; } while (token);
  return out; };
const batchGet = async (ids) => { const out = {};
  for (let i = 0; i < ids.length; i += 10) {   // عشرة في الطلب (الأجزاء حتى ~900KB لكل منها)
    const r = await client.request({ url: root + ':batchGet', method: 'POST', data: { documents: ids.slice(i, i + 10).map(id => dbName + '/platform/' + id) } });
    (Array.isArray(r.data) ? r.data : []).forEach(x => { reads++; if (x && x.found) out[x.found.name.split('/').pop()] = decodeFields(x.found.fields || {}); });
  }
  return out; };
const fcm = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(pid)}/messages:send`;
const send = async (m) => {
  try {
    await client.request({ url: fcm, method: 'POST', data: { message: { token: m.token,
      webpush: { headers: { Urgency: 'high', TTL: '86400' }, data: { title: m.title, body: m.body, tag: m.tag } } } } });
    return 'ok';
  } catch (e) {
    const code = e?.response?.data?.error?.details?.find?.(d => d.errorCode)?.errorCode || e?.response?.status;
    if (code === 'UNREGISTERED' || code === 404) return 'gone';
    if (e?.response?.status === 403) console.error('::error::حساب الخدمة لا يملك صلاحية الإرسال — فعّل «Firebase Cloud Messaging API (V1)» وامنحه دور «Firebase Cloud Messaging API Admin»');
    return 'bad';
  }
};

let st = null; try { st = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { }
let R;
try { R = await runPushAlerts({ listCol, batchGet, send, E: await buildEngine(), state: st, now: Date.now() }); }
catch (e) { if (e && e.code === 'corrupt') { console.error('::error::مستندات تالفة'); process.exit(1); } throw e; }
if (R.state) fs.writeFileSync(stateFile, JSON.stringify(R.state));
const MSG = { 'no-tokens': 'لا أجهزة مسجّلة — لا شيء للإرسال', off: 'ملخصات الإغلاق غير مفعّلة في المنصة', same: 'لا تغيير في البيانات منذ آخر تشغيل — لا شيء للإرسال' };
if (R.exit !== 'sent') { console.log(MSG[R.exit] + ' · قراءات ' + reads); process.exit(0); }
const S = R.stats;
console.log((S.first ? 'تشغيل أول: سُجّل القائم دون إرسال · ' : '') + 'مستلمون ' + S.recips + ' · أُرسل ' + S.ok + ' · فشل ' + S.bad + ' · أجهزة منتهية ' + S.gone + ' · قراءات ' + reads + ' (' + R.why + ')');
if (S.bad && !S.ok) process.exit(1);
