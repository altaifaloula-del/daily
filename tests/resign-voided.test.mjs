/** إعادة اعتماد مكافأة/جزاء أو إجراء تأديبي بعد التراجع عنه: المحضر الملغى (voided) لا يمنع إصدار محضر جديد للتوقيع (خلل سابق كشفه مدقق صحة العمليات المحاسبية). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('شرط «يوجد محضر» يتجاهل الملغى في المكافآت والإجراءات التأديبية', () => {
  for (const f of ['mods/hr/Corrective.jsx', 'mods/hr/Rewards.jsx']) {
    const s = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.ok(s.includes("(d.hrSignDocs || []).some(x => x.refId === r.id && x.status !== 'voided')"), f);
    assert.ok(!s.includes("(d.hrSignDocs || []).some(x => x.refId === r.id) ?"), f + ': الشرط القديم');
  }
});
