/* v56.284 — طلب المالك: «ألغِ الموردين بهذا الشكل واجعل البحث أساسيًا — برقم المورد أو الاسم، جزءًا أو كاملًا، مع أساليب البحث الاحترافية».
   اختبارات حقيقية للدوال النقية (Node) وفحص المصدر: لا كتابة بيانات، والقيمة المحفوظة هي معرّفات الموردين نفسها. أسماء اصطناعية. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { partyFilter, partyHl, partyCodeHit, partyRank } from '../party-pick.js';

const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const S = [
  { id: 'a', code: 'مورد-001', name: 'شركة الأمل للتجارة', phone: '0500 111 222', vatNo: '300000000000003' },
  { id: 'b', code: 'مورد-012', name: 'مؤسسة النور التجارية', phone: '0555123456' },
  { id: 'c', code: 'مورد-120', name: 'مصنع الأمَلْ الحديث', phone: '0533000120' },
  { id: 'd', code: 'مورد-007', name: 'أمل', phone: '' },
];
const ids = (r) => r.map(x => x.id);

test('رقم المورد: كاملًا أو رقمه التسلسلي وحده، والمطابق تمامًا يتصدّر', () => {
  assert.equal(partyCodeHit(S[1], 'مورد-012'), true);
  assert.equal(partyCodeHit(S[1], '12'), true);
  assert.equal(partyCodeHit(S[1], '012'), true);
  assert.equal(partyCodeHit(S[1], '١٢'), true, 'الأرقام الهندية');
  assert.equal(partyCodeHit(S[1], '1'), false);
  assert.equal(partyCodeHit({ name: 'بلا رقم' }, '12'), false);
  assert.deepEqual(ids(partyFilter(S, '12')).slice(0, 1), ['b'], '«12» ⇒ مورد-012 أولًا قبل من يحوي 12 في رقمه أو جواله');
  assert.ok(ids(partyFilter(S, '12')).includes('c'), 'جزء من الرقم يبقى مطابقًا (مورد-120)');
  assert.deepEqual(ids(partyFilter(S, '7')), ['d'], 'مورد-007 بالرقم 7');
});

test('جزء من الكلمة أو كاملها، بعدة كلمات وبأي ترتيب، مع تجاهل الهمزات والتشكيل والتاء المربوطة', () => {
  assert.deepEqual(ids(partyFilter(S, 'تجاره امل')), ['a']);
  assert.deepEqual(ids(partyFilter(S, 'النور مؤسسه')), ['b']);
  assert.deepEqual(ids(partyFilter(S, 'الامل')).sort(), ['a', 'c'], 'التشكيل في «الأمَلْ» لا يمنع المطابقة');
  assert.deepEqual(ids(partyFilter(S, 'امل')), ['d', 'a', 'c'], 'الاسم المطابق تمامًا أولًا ثم ما يبدأ به ثم الكلمة التي تبدأ به');
  assert.deepEqual(ids(partyFilter(S, 'لا يوجد')), []);
});

test('الجوال (بمسافات أو بدونها) والرقم الضريبي', () => {
  assert.deepEqual(ids(partyFilter(S, '0500111222')), ['a']);
  assert.deepEqual(ids(partyFilter(S, '111 222')), ['a']);
  assert.deepEqual(ids(partyFilter(S, '300000000000003')), ['a']);
  assert.deepEqual(ids(partyFilter(S, '٠٥٥٥١٢٣')), ['b'], 'أرقام هندية في الجوال');
});

test('إبراز الجزء المطابق: يتبع التطبيع نفسه ولا يغيّر النص', () => {
  const join = (r) => r.map(x => x[0]).join('');
  const h = partyHl('شركة الأمل للتجارة', 'امل تجاره');
  assert.equal(join(h), 'شركة الأمل للتجارة', 'النص كما هو حرفيًا');
  assert.deepEqual(h.filter(x => x[1]).map(x => x[0]), ['أمل', 'تجارة']);
  assert.deepEqual(partyHl('مصنع الأمَلْ الحديث', 'امل').filter(x => x[1]).map(x => x[0]), ['أمَلْ'], 'التشكيل داخل المطابق لا يقطع الإبراز');
  assert.deepEqual(partyHl('0500 111 222', '111222', true).filter(x => x[1]).map(x => x[0]), ['111 222'], 'الجوال بلا مسافات');
  assert.deepEqual(partyHl('مورد-012', '12').filter(x => x[1]).map(x => x[0]), ['12']);
  assert.deepEqual(partyHl('نص', ''), [['نص', false]]);
  assert.deepEqual(partyHl('', 'x'), []);
});

test('ترتيب الأفضل تطابقًا لا يعتمد على ترتيب الإدخال', () => {
  assert.ok(partyRank(S[1], '12') < partyRank(S[2], '12'));
  assert.equal(partyRank(S[3], 'أمل'), 0);
});

test('المصدر: البحث أساسي بلا جدار مربعات، والحفظ بالمعرّفات نفسها، ولا كتابة بيانات', () => {
  const c = rd('mods/ui/PartyPick.jsx'); const box = c.slice(c.indexOf('function PartyMultiBox'));
  assert.ok(!/type="checkbox"/.test(box), 'لا مربعات اختيار في المنتقي الجديد');
  assert.match(box, /role="combobox"/); assert.match(box, /role="listbox" aria-multiselectable="true"/);
  assert.match(box, /onToggle\(k, !sel\.includes\(k\)\)/, 'الاختيار يمر عبر onToggle بالمفتاح نفسه');
  assert.match(box, /e\.key === 'Backspace' && !q && sel\.length/);
  assert.match(box, /if \(open\) \{ e\.stopPropagation\(\); setOpen\(false\); setHi\(-1\); \}/, 'Esc يغلق القائمة دون النافذة');
  assert.ok(!/commit|setDoc|updateDoc|localStorage/.test(box), 'عرض واختيار فقط');
  const r = rd('mods/inv/Rfq.jsx');
  assert.match(r, /parties=\{supPick\} getKey=\{s => s\.id\} values=\{ed\.suppliers\} min=\{2\}/);
  assert.match(r, /buildPartners\(org, \{ branchPartners: brParts \}\)/, 'رقم المورد من دفتر الشركاء نفسه بلا حركات');
  assert.match(r, /if \(ed\.suppliers\.length < 2\) return say\('اختر موردَين على الأقل للمقارنة', 'no'\)/, 'شرط اثنين على الأقل كما هو');
  assert.match(r, /suppliers: ed\.suppliers, quotes: \{\}/, 'السجل المحفوظ لم يتغير');
});
