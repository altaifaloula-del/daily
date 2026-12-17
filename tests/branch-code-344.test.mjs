/** v56.344 — رمز الفرع لفواتير نقاط البيع (طلب المالك 2026-12-17) واختصار ترقيم المستندات في المالية. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';
import { brCodeNext, brCodesFill, brCodeErr, brPosCode, posInvNoOf, posRetNoOf, posInvNo, posCrnNo } from '../je-core.js';
let E; before(async () => { E = await buildEngine(); });
const CD = { docNo: { codes: true } };

test('الرمز التلقائي: B01 ثم بعد أعلى رقم مستعمل، ولا يُعاد', () => {
  assert.equal(brCodeNext([]), 'B01');
  assert.equal(brCodeNext([{ posCode: 'B01' }, { posCode: 'RYD' }, { posCode: 'B07' }, {}]), 'B08');
  const F = brCodesFill([{ id: 'a' }, { id: 'b', posCode: 'B03' }, { id: 'c' }]);
  assert.deepEqual(F.map(b => b.posCode), ['B04', 'B03', 'B05']);
  const L = [{ id: 'a', posCode: 'B01' }]; assert.equal(brCodesFill(L), L, 'بلا نقص لا تغيير');
});

test('التحقق: الصيغة والتكرار', () => {
  const L = [{ id: 'a', posCode: 'B01' }, { id: 'b', posCode: 'JED' }];
  assert.equal(brCodeErr(L, { id: 'c', posCode: 'B01' }), 'رمز الفرع «B01» مستعمل لفرع آخر');
  assert.match(brCodeErr(L, { id: 'c', posCode: 'b-1' }), /من 2 إلى 6/);
  assert.equal(brCodeErr(L, { id: 'a', posCode: 'B01' }), '', 'الفرع نفسه');
  assert.equal(brCodeErr(L, { id: 'c', posCode: 'RYD2' }), '');
});

test('رقم فاتورة نقطة البيع: رمز الفرع مع الرموز، وكما كان حرفيًا بدونها، والعدّاد نفسه', () => {
  const org = { ...CD, branches: [{ id: 'b1', posCode: 'RYD' }, { id: 'b2' }] };
  assert.equal(posInvNoOf(org, org.branches[0], 1, 'D1', 37), 'INV-RYD-D1-00000037');
  assert.equal(posRetNoOf(org, org.branches[0], 1, 'D1', 38), 'RINV-RYD-D1-00000038');
  assert.equal(posInvNoOf(org, org.branches[1], 2, 'K', 5), 'INV-B02-K-00000005', 'فرع بلا رمز: ترتيبه');
  const off = { docNo: { on: true }, branches: org.branches };
  assert.equal(posInvNoOf(off, org.branches[0], 1, 'D1', 37), posInvNo(1, 'D1', 37));
  assert.equal(posRetNoOf(off, org.branches[0], 1, 'D1', 38), posCrnNo(1, 'D1', 38));
  assert.equal(brPosCode(org, { id: 'zz' }), 'B01');
});

test('الربط: إنشاء الفرع، النموذج، بطاقة الترقيم، واختصار المالية', () => {
  const r = (f) => fs.readFileSync(f, 'utf8');
  assert.match(r('mods/admin/Admin.jsx'), /posCode: String\(b0\.posCode \|\| ''\)\.trim\(\)\.toUpperCase\(\) \|\| \(isNew \? brCodeNext\(org\.branches\) : ''\)/);
  assert.match(r('mods/admin/Admin.jsx'), /brCodeErr\(org\.branches, b\)/);
  assert.match(r('mods/pos/QrBranchesView.jsx'), /posCode: brCodeNext\(d\.branches\)/);
  assert.match(r('mods/admin/BranchForm.jsx'), /data-br-poscode/);
  assert.match(r('mods/admin/DocNoCard.jsx'), /branches: brCodesFill\(d\.branches\)/);
  assert.ok(E.ACCT_SECTIONS.some(s => s.v === 'docno')); assert.ok(E.ACCT_GROUPS.find(g => g.id === 'setup').items.includes('docno'));
  assert.match(r('mods/acct/Accounting.jsx'), /view === 'docno' && viewOK\('docno'\)/);
});
