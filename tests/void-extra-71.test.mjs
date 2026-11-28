/**
 * v56.71 (قرار المالك) — إلغاء «سجل زائد» لفاتورة تجريبية حُذفت بعد سدادها: تعليم في org.fdVoided لا حذف،
 * والمطابقة تفصله عن الزائد وتعرضه «ملغى بقرار المالك». كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });
const inv = (id, extra) => ({ id, supplierId: 's1', invoiceNo: 'T-' + id, date: '2026-11-15', amount: 46, paidAmount: 0, ...(extra || {}) });
const rec = (x, over) => ({ id: 'pi_' + x.id, ...E.fdRecord('pi', x), ...(over || {}) });

test('fdVoidEntry: سبب مكتوب، وسجل زائد فقط، ولا تكرار', () => {
  const r = { id: 'G1', no: 'GRN-TEST-1', date: '2026-11-15', amount: 46, paid: 46 };
  assert.match(E.fdVoidEntry('pi', r, 'لا', {}, new Set(), 'T').err, /سبب/);
  assert.match(E.fdVoidEntry('pi', r, 'فاتورة تجريبية', {}, new Set(['G1']), 'T').err, /نسخة حالية/);
  const ok = E.fdVoidEntry('pi', r, '  فاتورة تجريبية  ', {}, new Set(), '2026-11-29T08:00:00Z');
  assert.deepEqual(ok.entry, { key: 'pi_G1', kind: 'pi', no: 'GRN-TEST-1', date: '2026-11-15', amount: 46, paid: 46, reason: 'فاتورة تجريبية', at: '2026-11-29T08:00:00Z' });
  assert.match(E.fdVoidEntry('pi', r, 'فاتورة تجريبية', { fdVoided: [ok.entry] }, new Set(), 'T').err, /سلفًا/);
  assert.match(E.fdVoidEntry('zz', r, 'فاتورة تجريبية', {}, new Set(), 'T').err, /غير صالح/);
});

test('fdVoidSplit: الملغى يُفصل عن الزائد (بالمفتاح الكامل في المطابقة والمجرد في التشخيص)، والباقي زائد كما هو', () => {
  const gone = inv('G1', { paidAmount: 46, payments: [{ amount: 46, date: '2026-11-15' }] }), other = inv('G2');
  const recs = [rec(gone), rec(other)];
  const c = E.fdCompare('pi', [], recs); assert.equal(c.extra.length, 2);
  const org = { fdVoided: [{ key: 'pi_G1', kind: 'pi', reason: 'فاتورة تجريبية' }] };
  const s = E.fdVoidSplit('pi', c.extra, org);
  assert.deepEqual([s.extra.map(r => r.id), s.voided.map(r => r.id)], [['pi_G2'], ['pi_G1']]);
  const g = E.fdDiffFields('pi', [], recs); const sg = E.fdVoidSplit('pi', g.extra, org, true);
  assert.deepEqual([sg.extra.map(r => r.id), sg.voided.map(r => r.id)], [['G2'], ['G1']]);
  assert.deepEqual(E.fdVoidSplit('pi', c.extra, {}).voided, [], 'بلا تعليم: لا شيء يُفصل');
  assert.deepEqual(E.fdVoidSplit('si', c.extra, org).voided.length, 1, 'المفتاح الكامل يحدد النوع');
});

test('المصدر: الإلغاء تعليم في org.fdVoided عبر commitOrg مع تدقيق، بلا أي حذف لسجل محمي', () => {
  const src = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(src, /fdVoided: \[\.\.\.\(o\.fdVoided \|\| \[\]\), R\.entry\]/);
  assert.match(src, /actionType: 'void', targetType: 'fin_docs'/);
  assert.ok(!/deleteDoc\([^)]*fin_docs/.test(src), 'لا حذف لسجل محمي من الصيانة');
  assert.match(src, /isAdm && onVoid/);
});
