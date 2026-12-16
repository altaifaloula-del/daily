// v56.335 — حارس خطوة معاينة طلبات الدمج (قرار المالك 2026-12-16: نسخة كاملة لكل طلب على مشروع تجريبي منفصل).
// الهدف: ألا تصل المعاينة أبدًا إلى المشروع الحي أو أسراره أو GitHub Pages أو خادم Render.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const W = fs.readFileSync(new URL('../.github/workflows/pr-preview.yml', import.meta.url), 'utf8');
const code = W.split('\n').filter(l => !/^\s*#/.test(l)).join('\n');   // بلا التعليقات

test('pr-preview: يعمل على طلبات الدمج فقط ولا يعمل عند الدفع إلى main', () => {
  assert.match(code, /^on:\s*\n\s+pull_request:/m);
  assert.doesNotMatch(code, /^\s+push:/m);
  assert.doesNotMatch(code, /workflow_dispatch|schedule:/);
});

test('pr-preview: لا يستعمل أي سر من أسرار الإنتاج إلا معرّف المشروع الحي للمقارنة', () => {
  const used = [...code.matchAll(/secrets\.([A-Z0-9_]+)/g)].map(m => m[1]);
  assert.ok(used.length > 0);
  for (const s of used) assert.ok(s.startsWith('STAGING_') || s === 'VITE_FIREBASE_PROJECT_ID', 'سر غير مسموح: ' + s);
  // معرّف المشروع الحي يُقرأ في متغير المقارنة وحده، لا في البناء
  assert.match(code, /LIVE_PROJECT: \$\{\{ secrets\.VITE_FIREBASE_PROJECT_ID \}\}/);
  assert.equal((code.match(/secrets\.VITE_FIREBASE_PROJECT_ID/g) || []).length, 1);
  assert.doesNotMatch(code, /secrets\.FIREBASE_SERVICE_ACCOUNT\b/);
});

test('pr-preview: حواجز المشروع الحي قائمة قبل أي نشر', () => {
  const guard = code.indexOf('حاجز المشروع الحي'), dep1 = code.indexOf('firebase-tools@13 deploy'), dep2 = code.indexOf('hosting:channel:deploy');
  assert.ok(guard > 0 && dep1 > guard && dep2 > guard);
  assert.match(code, /daily-5a260\) echo "::error::/);
  assert.match(code, /"\$STG_PROJECT" = "\$LIVE_PROJECT"/);
  assert.match(code, /\.project_id/);   // حساب الخدمة يجب أن يكون للمشروع التجريبي نفسه
  assert.match(code, /grep -rqF "daily-5a260" dist/);
  assert.match(code, /onrender/);
  assert.match(code, /rm -f \.firebaserc/);   // .firebaserc يشير إلى الحي — يُحذف قبل أي أمر firebase
  assert.ok(code.indexOf('rm -f .firebaserc') < dep1);
});

test('pr-preview: كل أمر firebase يمرّر المشروع التجريبي صراحةً ولا ينشر الواجهة الدائمة', () => {
  const cmds = code.split('\n').filter(l => /firebase-tools/.test(l));
  assert.equal(cmds.length, 2);
  for (const c of cmds) assert.match(c, /--project "\$STG_PROJECT"/);
  assert.doesNotMatch(code, /--only[^\n]*hosting/);   // لا نشر على القناة الحية للمشروع التجريبي — قناة معاينة فقط
  assert.match(code, /hosting:channel:deploy "pr-\$PR" --expires 14d/);
  assert.doesNotMatch(code, /deploy-pages|upload-pages-artifact|pages: write/);
});

test('pr-preview: البناء بلا روابط الخادم الحي ولا الطلبات المنسوخة', () => {
  assert.doesNotMatch(code, /VITE_AI_ENDPOINT|VITE_ZATCA_ENDPOINT|VITE_AI_FEEDBACK_ENDPOINT|VITE_FCM_VAPID_KEY/);
  assert.match(code, /head\.repo\.full_name == github\.repository/);
  assert.match(code, /permissions:\s*\n\s+contents: read\s*\n\s+pull-requests: write\b[^\n]*\n\n/);
});
