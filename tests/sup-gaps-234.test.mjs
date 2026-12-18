/**
 * v56.234 — ثغرات مسار فواتير الموردين بعد المراجعة المحاسبية المستقلة (طلب المالك «راجع وصحح أي ثغرة»، وقراراته في 2026-12-13):
 *   ١) استكمال المنشئ من سجل التدقيق: إدخال إنشاء واحد ⇒ يُستكمل، وتعدد المنشئين أو غيابهم ⇒ لا، ولا يمس المبالغ.
 *   ٢) ربط الواجهة: حارس التعديل الموحد، وإعادة الفحص داخل الحفظ في التعديل والحذف والإعادة والاستلام والمرتجع والتحويل والإشعار،
 *      وإزالة خيار المخزون من الإشعار، وتعميم حارس المرتجع، ومنع حسابات الرقابة في الخدمات، والمنشئ وصورة المستند، والحارس المعلّق.
 * كل البيانات وهمية.
 */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

test('١) استكمال منشئ فواتير الموردين من سجل التدقيق', () => {
  const inv = [{ id: 'a', invoiceNo: 'A', amount: 100 }, { id: 'b', invoiceNo: 'B', amount: 50 }, { id: 'c', invoiceNo: 'C', amount: 10, by: 'سابق' },
    { id: 'd', invoiceNo: 'D', amount: 20 }, { id: 'e', invoiceNo: 'E', amount: -5, creditNote: true }];
  const audit = [{ actionType: 'create', targetId: 'a', userName: 'منى' }, { actionType: 'update', targetId: 'b', userName: 'خالد' },
    { actionType: 'create', targetId: 'd', userName: 'منى' }, { actionType: 'create', targetId: 'd', userName: 'سعد' }, { actionType: 'create', targetId: 'e', userName: 'منى' }];
  const r = E.invByBackfill(inv, audit);
  assert.deepEqual(r.fill, [{ id: 'a', invoiceNo: 'A', by: 'منى' }]);
  assert.deepEqual(r.miss.map(x => [x.id, x.why]), [['b', 'لا إدخال إنشاء في السجل المتاح'], ['d', 'أكثر من منشئ في السجل']]);
  const out = E.invByApply(inv, r.fill);
  assert.equal(out[0].by, 'منى'); assert.equal(out[0].byFrom, 'audit'); assert.equal(out[0].amount, 100);
  assert.equal(out[2].by, 'سابق'); assert.equal(out[1].by, undefined);
});

test('٢) ربط الواجهة', () => {
  const s = fs.readFileSync(new URL('../mods/inv/Suppliers.jsx', import.meta.url), 'utf8');
  assert.match(s, /&& !invLinkWhy\(i\);/, 'حارس التعديل الموحد');
  assert.match(s, /const resetBlock = \(i, o\) => invLinkWhy\(i, o\);/);
  for (const k of ['liveErr = origLiveErr(d, orig.id)', 'liveErr = origLiveErr(d, i.id)', "delErr = 'سُجّل عليها سداد بعد فتح الشاشة'", "rcvErr = 'الكمية تتجاوز المتبقي بعد استلام آخر", "grnErr = 'الكمية تتجاوز المتبقي", "retErr = 'على الأمر استلام لم يُفوتر'", 'billed = true; return d;', 'pdnErr = \'الإشعار أكبر من قيمة الفاتورة'])
    assert.ok(s.includes(k), k);
  assert.ok(!s.includes("ar: 'المخزون' + (w.name ? ' — ' + w.name : '') + ' (للأصناف المخزنية)'"), 'لا خيار مخزون في الإشعار');
  assert.match(s, /const retOpen = \(p2\) => \{ if \(poGrnsNotBilled\(p2\)\.length\)/);
  const controls = E.coaCtlCodes({ warehouses: [{ accCode: '1677' }] });
  for (const code of ['2101','1380','1601','1609','2105','1677']) assert.ok(controls.has(code), code);
  assert.equal(controls.has('5199'), false);
  assert.match(s, /const svcBan = .*svcCt\.has\(c\)/);
  assert.match(s, /svcChart\.filter\(a => !svcBan\(a\)\)/);
  assert.match(s, /l\.accCode && svcBan\(svcChart\.find/);
  assert.match(s, /حساب رقابة لا يُستعمل في بند فاتورة خدمات/);
  assert.match(s, /by: \(orig && orig\.by\) \|\| me\.name, byId:/); assert.match(s, /!docId && orig && orig\.docId \? \{ docId: orig\.docId \}/);
  assert.match(s, /const why0 = brRcvWhy\(r, auto\);[^\n]*\n\s+if \(why0\) \{/, 'الحارس لم يعد داخل تعليق');
  // المراجعة الثانية: الحفظ المرفوض داخل الـ mutator لا يُكتب في سجل التدقيق (log.skip)، والأعلام تُصفَّر في كل محاولة
  const guards = [...s.matchAll(/skip: \(\) => ([^,}\n]+)/g)].map(x => x[1].trim()).sort();
  assert.deepEqual(guards, ['!!delErr', '!!sdErr', '!!liveErr', 'sdGone', '!!(liveErr || sdGone)',
    '!!rcvErr', '!!grnErr', 'billed', 'billed', '!held', 'stale', 'staleQc', 'sdGone', 'sdGone', '!!retErr', '!!pdnErr'].sort());
  for (const v of ['delErr', 'rcvErr', 'grnErr', 'retErr', 'pdnErr', 'sdErr']) assert.ok(s.includes('commit(d => { ' + v + " = '';"), v);
  assert.equal((s.match(/sdGone = false; if \(f\.draftId/g) || []).length, 4);
  assert.match(s, /\{ \.\.\.extra, skip: \(\) => billed \}/);
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /typeof log\.skip === 'function'\) \? \(log\.skip\(\) \? null :/);
  const m = fs.readFileSync(new URL('../mods/admin/SystemMaintenance.jsx', import.meta.url), 'utf8');
  assert.match(m, /id: 'invby'/); assert.match(m, /invByApply\(d\.invoices, plan\.fill\)/);
});
