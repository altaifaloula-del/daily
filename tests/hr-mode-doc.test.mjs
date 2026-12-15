/** v56.29x (H4 المرحلة الثانية) — وضع الحجب من platform/hrmode: التطبيق على المنشأة، والدمج عند تأخر المرآة، والخادم */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { hrModeApply, hrpMode, hrpViewAny, hrpSplitOrg, HRP_ELS, hrpPayrollReady, hrpBodyShort } from '../hr-pii.js';
const hrsOn = (o) => !!(o && o.hrPii && o.hrPii.on === true && o.hrPii.slipSrv === true);   // كما App.jsx
import { mountHrSign, memoryHrStore } from '../server-hrsign.js';

test('الوضع من مستنده: غائب ⇒ مطفأ، وتعذّر القراءة ⇒ نسخة المنشأة كما هي، والمستند يغلب النسخة', () => {
  const org = { hrPii: { on: true, mode: 'split', slipSrv: true } };
  assert.equal(hrpMode(hrModeApply({ hrPii: { on: true, mode: 'dual', slipSrv: true } }, null)), 'off', 'غائب ⇒ مطفأ ولو قالت المرآة مفعّلًا (تعديل مسؤول بلا خطوتين)');
  const inc = hrModeApply(org, null); assert.deepEqual([hrpMode(inc), inc.hrPii.incon, inc.hrPii.slipSrv], ['split', 'off', false], 'مرآة «فصل» بلا مرجع ⇒ «غير متسق» مقيّد، لا تفعيل');
  assert.equal(hrModeApply(org, undefined), org, 'تعذّر القراءة ⇒ لا افتراض «مطفأ»');
  const d = hrModeApply({ hrPii: { on: false } }, { mode: 'dual', dualAt: '2026-12-16T08:00:00.000Z' });
  assert.deepEqual([hrpMode(d), d.hrPii.slipSrv, d.hrPii.dualAt], ['dual', true, '2026-12-16']);
  assert.equal(hrpMode(hrModeApply({ hrPii: { on: true, mode: 'dual' } }, { mode: 'split' })), 'split', 'المستند يغلب المرآة');
  assert.equal(hrModeApply(org, { mode: 'dual' }).hrPii.incon, 'dual', 'المرجع «مزدوج» والمرآة «فصل» ⇒ غير متسق (حتى المزامنة)');
  const ok = hrModeApply({ hrPii: { on: true, mode: 'split', slipSrv: true, incon: 'dual' } }, { mode: 'split' }); assert.equal('incon' in ok.hrPii, false, 'اتّساق ⇒ تُزال العلامة');
  assert.equal(hrpPayrollReady(hrModeApply(org, { mode: 'dual' }), ['sal', 'nat', 'id', 'iban', 'mob']), false, 'غير متسق ⇒ لا رواتب ولو حُمّلت العناصر');
  assert.equal(hrpMode(hrModeApply({ hrPii: { on: true, mode: 'dual' } }, null)), 'off');
  const same = { hrPii: { on: true, mode: 'dual', slipSrv: true } }; assert.equal(hrModeApply(same, { mode: 'dual' }), same, 'بلا تغيير ⇒ المرجع نفسه');
});
test('الدمج: المخزّن مختصر (فصل) والوضع الفعلي صار مزدوجًا ⇒ يُدمج بالعناصر قبل العرض والحفظ', () => {
  const full = { employees: [{ id: 'e1', name: 'أ', baseSalary: 4000, iban: 'SA00', nationalId: '1', mobile: '05', nationality: 'SA' }] };
  const { org: short, parts } = hrpSplitOrg(full);
  const raw = { ...short, hrPii: { on: true, mode: 'split', slipSrv: true } };
  const eff = { ...raw, hrPii: { ...raw.hrPii, mode: 'dual' } };   // ما يحفظه الانتقال إلى المزدوج قبل كتابة المرآة
  const v = hrpViewAny(raw, eff, parts);
  assert.equal(v.employees[0].baseSalary, 4000, 'دُمج'); assert.equal(hrpMode(v), 'dual', 'بالوضع الفعلي');
  const plain = { ...full, hrPii: { on: true, mode: 'dual' } }; assert.equal(hrpViewAny(plain, plain, {}), plain, 'غير الفصل كما هو');
  assert.equal(hrsOn(hrModeApply({}, { mode: 'dual' })), true, 'جهاز الفرع (الدليل بلا hrPii) يعرف أن التوقيع عبر الخادم');
});
test('الخادم: التفعيل من مستند الوضع لا من نسخة المنشأة', async () => {
  const boot = async (hrmode) => { const store = memoryHrStore({ org: { hrPii: { on: true, mode: 'dual', slipSrv: true }, employees: [] }, hrmode, members: { 'f@x.sa': { m: { active: true, scope: 'all', role: 'finance_department' }, admin: false } }, perm: { roles: { finance_department: ['sal'] } } });
    const app = express(); const requireMember = (req, res, next) => { req.user = { email: 'f@x.sa', mfa: true, tenant: 'default' }; next(); };
    mountHrSign(app, { express, requireMember, rateLimit: () => (q, r, n) => n(), storeFor: () => store, secretFor: () => 'k'.repeat(40), log: { error() {}, log() {} } });
    const srv = await new Promise(ok => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
    const r = await fetch('http://127.0.0.1:' + srv.address().port + '/api/hr/sign/code', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ employeeId: 'zz' }) });
    srv.close(); return r.status; };
  assert.equal(await boot(null), 409, 'لا مستند وضع ⇒ غير مفعّل ولو قالت المنشأة مفعّلًا');
  assert.equal(await boot({ mode: 'off' }), 409);
  assert.notEqual(await boot({ mode: 'dual' }), 409, 'مفعّل بمستند الوضع');
});

import { hrpSetModeUnknown, hrpReadyNow, hrpSetLoaded } from '../hr-pii.js';
test('تعذّر قراءة مستند الوضع ⇒ لا جاهزية للرواتب على جهاز يحمل مرآة', () => {
  hrpSetLoaded(['sal', 'nat']); const o = { hrPii: { on: false } };
  assert.equal(hrpReadyNow(o), true); hrpSetModeUnknown(true); assert.equal(hrpReadyNow(o), false); assert.equal(hrpReadyNow({}), true, 'منشأة لم تعرف الحجب قط كما كانت');
  hrpSetModeUnknown(false); hrpSetLoaded([]);
});

test('الجسم المختصر فعلًا لا بالمرآة وحدها (المزامنة لا تدمج أجزاء قديمة فوق جسم كامل)', () => {
  const full = { employees: [{ id: 'e1', name: 'أ', baseSalary: 4000 }] };
  assert.equal(hrpBodyShort(full), false); assert.equal(hrpBodyShort(hrpSplitOrg(full).org), true); assert.equal(hrpBodyShort({ employees: [] }), true);
});
