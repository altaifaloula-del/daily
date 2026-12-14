/**
 * اكتمال خطة التحقق الحي من الحارس (B2/RK-11): الضوابط الثمانية التي طلبها توجيه الجاهزية،
 * لكل ضابط حالتا منع على الأقل، ولكل حالة أدلة، وقاعدة «غير قابل للإثبات = فشل».
 * هذا الاختبار يثبت اكتمال الخطة، لا فعالية الحارس.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const C = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/council/guard-verification/live-checklist.json'), 'utf8'));
const DOC = fs.readFileSync(path.join(ROOT, 'governance/G0/B2_RK11_GUARD_VERIFICATION_PLAN.md'), 'utf8');

test('الضوابط الثمانية موجودة بالترتيب', () => {
  assert.deepEqual(C.controls.map((c) => c.id), ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8']);
});

test('لكل ضابط حالتان على الأقل، ولكل حالة نتيجة متوقعة وأدلة، والمعرّفات فريدة', () => {
  const ids = new Set();
  for (const c of C.controls) {
    assert.ok(c.cases.length >= 2, c.id);
    for (const k of c.cases) {
      assert.ok(!ids.has(k.id), k.id); ids.add(k.id);
      assert.ok(k.id.startsWith(c.id + '-'), k.id);
      assert.ok(k.attempt && k.expect, k.id);
      assert.ok(Array.isArray(k.evidence) && k.evidence.length >= 1, k.id);
    }
  }
  assert.ok(ids.size >= 26, String(ids.size));
  assert.ok(DOC.includes(`${ids.size} حالة`) || DOC.includes(`الحالات الـ${ids.size}`), 'عدد الحالات في الوثيقة لا يطابق القائمة');
});

test('كل حالة منع تتطلب رسالة الحارس دليلًا؛ ولا يُعتمد وجود الملف وحده', () => {
  for (const c of C.controls) for (const k of c.cases) {
    if (k.expect === 'deny') assert.ok(k.evidence.some((e) => e.startsWith('guard_message')), k.id);
    assert.ok(!k.evidence.includes('settings_file_exists'), k.id);
  }
  assert.match(C.rule, /ليس دليلًا/);
  assert.match(C.pass_rule, /غير قابلة للإثبات/);
});

test('حالات الإفساد المتعمد للحارس بيد المالك، وشرط إبقاء المفاتيح خارج بيئة التحقق موجود', () => {
  for (const id of ['C8-1', 'C8-2']) assert.equal(C.controls.find((c) => c.id === 'C8').cases.find((k) => k.id === id).owner_action, true, id);
  assert.ok(C.preconditions.some((p) => p.id === 'P4' && /المفاتيح/.test(p.text)));
});
