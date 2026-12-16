/** v56.311 — قرار المالك «للجميع فورًا»: مستودع الفرع قسم داخل «المخزون والمنتجات» لمن يملك الشاشتين */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildEngine } from './build-engine.mjs';

let E;
before(async () => { E = await buildEngine(); });

test('شارات المهام: مهام مستودع الفرع تُنسب له وتُنسخ للمخزون (بطاقته مخفية لمن يملك المخزون)', () => {
  assert.equal(E.appOfTab('whbranch'), 'whbranch');
  const B = E.appTaskBadges([{ id: 'a', tab: 'whbranch', title: 'وارد بانتظار الاستلام' }, { id: 'b', tab: 'inv', title: 'هدر' }]);
  assert.deepEqual(B.whbranch, { n: 1, late: false });
  assert.deepEqual(B.inv, { n: 2, late: false });
});

test('الربط: البطاقة مخفية بوجود المخزون، والقائمة الجانبية تضمه للمخزون، والقسم في المخزون بالشاشة نفسها', () => {
  const app = fs.readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
  assert.match(app, /\{ id: 'whbranch', hideOnHome: 'inv',/);
  assert.match(app, /NAV_PARENT = \{[^}]*whbranch: 'inv'/);
  const inv = fs.readFileSync(new URL('../mods/inv/Inventory.jsx', import.meta.url), 'utf8');
  assert.match(inv, /import \{ BranchWarehouse \} from '\.\/BranchWarehouse\.jsx'/);
  assert.match(inv, /brWhOn = \(brWhTab != null \? !!brWhTab : roleHasTab\(me, 'whbranch'\)\) && whOn\(org\)/);
  assert.match(app, /<Inventory \{\.\.\.shared\} brWhTab=\{NAV\.some\(n => n\.id === 'whbranch'\)\} \/>/, 'الحجب الفردي يخفي القسم أيضًا');
  assert.match(inv, /view === 'brwh' && brWhOn && <BranchWarehouse/);
  const sh = fs.readFileSync(new URL('../mods/shell/ShellHub.jsx', import.meta.url), 'utf8');
  assert.match(sh, /k: 'brwh', ar: 'مستودع الفرع'/);
});
