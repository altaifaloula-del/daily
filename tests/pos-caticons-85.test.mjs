/* v56.84 — أيقونات تصنيفات نقطة البيع (قرار المالك 2026-11-30): الاقتراح بالكلمات (عربي/إنجليزي)، استبدال المسؤول، الحرف الأول،
   اللون الثابت من رموز الهوية، أولوية الصورة، قرار noImg، تنقية الخريطة، ووصولها لأجهزة الفروع عبر الدليل. بيانات وهمية. */
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { catIconFor, catIconSuggest, catNorm, tileInitial, tileTone, TILE_TONES, tileArt, catIconMapClean, CAT_ICON_KEYS, CAT_ICON_AR, CAT_ICON_EN, CAT_ICON_NONE, catIconLabel } from '../pos-caticons.js';
import { buildEngine } from './build-engine.mjs';

test('الاقتراح بالعربية: الكلمات المعتمدة من المالك مع «ال» والجمع والهمزات والتاء المربوطة', () => {
  const cases = { 'مشروبات': 'drink', 'المشروبات الباردة': 'drink', 'عصيرات طازجة': 'drink', 'العصائر': 'drink', 'قهوة': 'coffee', 'القهوة المختصة': 'coffee', 'شاي': 'coffee', 'مشروبات ساخنة': 'coffee',
    'برجر': 'burger', 'البرغر': 'burger', 'تشيز برجر': 'burger', 'بيتزا': 'pizza', 'دجاج': 'chicken', 'وجبات الدجاج': 'chicken', 'لحم': 'meat', 'اللحوم': 'meat', 'سمك': 'fish', 'الأسماك': 'fish', 'مأكولات بحرية': 'fish',
    'سلطة': 'salad', 'السلطات': 'salad', 'حلويات': 'dessert', 'الحلا': 'dessert', 'كيك': 'dessert', 'تشيز كيك': 'dessert', 'مقبلات': 'appetizer', 'مقبلات باردة': 'appetizer', 'إفطار': 'breakfast', 'فطور': 'breakfast',
    'ساندويتش': 'sandwich', 'سندويشات': 'sandwich', 'شاورما': 'sandwich', 'أرز': 'rice', 'رز': 'rice', 'الرز': 'rice', 'كبسة': 'rice', 'شوربة': 'soup', 'الشوربات': 'soup', 'معجنات': 'pastry', 'فطائر': 'pastry',
    'آيس كريم': 'iceCream', 'ايس كريم': 'iceCream', 'وجبة أطفال': 'kids', 'وجبات الأطفال': 'kids', 'وجبات للأطفال': 'kids', 'إضافات': 'sauce', 'صوصات': 'sauce', 'الصوصات والإضافات': 'sauce', 'مشويات': 'grill', 'رئيسي': 'meal' };
  for (const [c, k] of Object.entries(cases)) assert.equal(catIconSuggest(c), k, c);
});

test('الاقتراح بالإنجليزية: حدود الكلمات (steak ليست tea، price ليست rice) والعبارات', () => {
  const cases = { 'Drinks': 'drink', 'Cold Beverages': 'drink', 'Fresh Juices': 'drink', 'Coffee': 'coffee', 'Tea': 'coffee', 'Hot Drinks': 'coffee', 'Burgers': 'burger', 'Pizza': 'pizza', 'Chicken': 'chicken',
    'Steaks': 'meat', 'Seafood': 'fish', 'Salads': 'salad', 'Desserts': 'dessert', 'Cakes': 'dessert', 'Appetizers': 'appetizer', 'Starters': 'appetizer', 'Breakfast': 'breakfast', 'Sandwiches': 'sandwich',
    'Rice': 'rice', 'Soups': 'soup', 'Pastries': 'pastry', 'Ice Cream': 'iceCream', "Kids' Meals": 'kids', 'Sauces': 'sauce', 'Extras': 'sauce', 'Hot Dogs': 'sandwich' };
  for (const [c, k] of Object.entries(cases)) assert.equal(catIconSuggest(c), k, c);
  assert.equal(catIconSuggest('Price list'), null, 'rice داخل price لا يطابق');
  assert.equal(catIconSuggest('Steak house'), 'meat', 'tea داخل steak لا يطابق القهوة');
});

test('الأخص أولًا: الأطفال قبل الدجاج، والساخن قبل المشروبات، والبرجر قبل الحلا (تشيز)', () => {
  assert.equal(catIconSuggest('وجبة أطفال دجاج'), 'kids');
  assert.equal(catIconSuggest('مشروبات ساخنة'), 'coffee');
  assert.equal(catIconSuggest('تشيز برجر'), 'burger');
  assert.equal(catIconSuggest('حلال'), null, '«حلا» مطابقة كاملة لا بادئة');
});

test('لا اقتراح ⇒ null: أخرى، فارغ، غير معروف', () => {
  for (const c of ['أخرى', '', null, undefined, 'عروض اليوم', 'Specials', '   ']) assert.equal(catIconSuggest(c), null, String(c));
  assert.equal(catIconFor('أخرى', {}), null);
});

test('استبدال المسؤول: يتقدّم على الاقتراح، و«none» يفرض الحرف، والمفتاح المجهول يُتجاهل، ولا وراثة من النموذج الأولي', () => {
  assert.equal(catIconFor('برجر', null), 'burger');
  assert.equal(catIconFor('برجر', { 'برجر': 'chicken' }), 'chicken');
  assert.equal(catIconFor('عروض اليوم', { 'عروض اليوم': 'pizza' }), 'pizza', 'الاستبدال يعطي أيقونة لتصنيف بلا اقتراح');
  assert.equal(catIconFor('برجر', { 'برجر': CAT_ICON_NONE }), null);
  assert.equal(catIconFor('برجر', { 'برجر': 'rocket' }), 'burger', 'مفتاح غير معروف ⇒ الاقتراح');
  assert.equal(catIconFor(' برجر ', { 'برجر': 'fish' }), 'fish', 'المسافات حول الاسم');
  assert.equal(catIconFor('constructor', {}), null); assert.equal(catIconFor('toString', {}), null); assert.equal(catIconFor('__proto__', {}), null);
});

test('الحرف الأول: يتخطى الرموز والأقواس والإيموجي، اللاتيني كبير، الأرقام آخر خيار، والفارغ «؟»', () => {
  assert.equal(tileInitial('كبسة لحم'), 'ك');
  assert.equal(tileInitial('  (جديد) حمص'), 'ج');
  assert.equal(tileInitial('🍔 burger'), 'B');
  assert.equal(tileInitial('éclair'), 'É');
  assert.equal(tileInitial('7up'), 'U');
  assert.equal(tileInitial('123'), '1');
  assert.equal(tileInitial(''), '؟'); assert.equal(tileInitial(null), '؟'); assert.equal(tileInitial('---'), '؟');
});

test('الحرف الأول يتخطى «ال» التعريف (قرار المالك 2026-11-30): الحرف التالي، والمسافات والأرقام البادئة، والإنجليزية بلا تغيير', () => {
  assert.equal(tileInitial('المشكل'), 'م'); assert.equal(tileInitial('البيض'), 'ب'); assert.equal(tileInitial('الشاي الأخضر'), 'ش');
  assert.equal(tileInitial('   البيض'), 'ب', 'مسافات بادئة'); assert.equal(tileInitial('2 البيض'), 'ب', 'رقم بادئ'); assert.equal(tileInitial('٣ المشكل'), 'م', 'رقم عربي بادئ');
  assert.equal(tileInitial('(جديد) المشكل'), 'ج', '«ال» في أول كلمة فقط'); assert.equal(tileInitial('عصير البرتقال'), 'ع', '«ال» في كلمة لاحقة لا تؤثر');
  assert.equal(tileInitial('الْمشكل'), 'م', 'التشكيل لا يفصل'); assert.equal(tileInitial('ٱلمشكل'), 'م', 'ألف الوصل'); assert.equal(tileInitial('الـمشكل'), 'م', 'التطويل');
  assert.equal(tileInitial('ال'), 'ا', '«ال» وحدها بلا حرف بعدها ⇒ أول حرف'); assert.equal(tileInitial('ال بيض'), 'ا', 'المسافة تقطع الكلمة');
  assert.equal(tileInitial('أرز'), 'أ'); assert.equal(tileInitial('إلبا'), 'إ', 'همزة ليست أداة تعريف'); assert.equal(tileInitial('ليمون'), 'ل');
  assert.equal(tileInitial('Almond cake'), 'A', 'الإنجليزية بلا تغيير'); assert.equal(tileInitial('al dente'), 'A'); assert.equal(tileInitial('  7up'), 'U'); assert.equal(tileInitial('123'), '1');
  assert.equal(tileArt({ name: 'المشكل', cat: 'أخرى' }, { catIcons: true }).ch, 'م', 'يصل إلى فن الزر');
});

test('اللون ثابت للاسم نفسه ومن رموز الهوية الهادئة وحدها (لا وردي)', () => {
  assert.deepEqual(TILE_TONES, ['brass', 'sky', 'mint', 'violet', 'amber']);
  assert.equal(tileTone('كبسة'), tileTone('كبسة')); assert.equal(tileTone('كبسة'), tileTone(' كبسة '));
  const seen = new Set(['كبسة', 'حمص', 'متبل', 'شاي', 'فلافل', 'برجر', 'Latte', 'Mocha', 'Tea', 'Cola', 'x', 'y', 'z', 'w'].map(tileTone));
  for (const t of seen) assert.ok(TILE_TONES.includes(t), t);
  assert.ok(seen.size >= 3, 'توزيع على أكثر من لون: ' + [...seen]);
  const src = fs.readFileSync(new URL('../pos-caticons.js', import.meta.url), 'utf8') + fs.readFileSync(new URL('../mods/pos/PosCatIcon.jsx', import.meta.url), 'utf8');
  assert.equal((src.match(/#[0-9A-Fa-f]{3,8}\b/g) || []).length, 0, 'لا ألوان hex جديدة');
});

test('أولوية الزر: الصورة أولًا، والمطفأ = السلوك القديم حرفيًا (null)، وnoImg يخفي الصورة فتظهر الأيقونة إن فُعّلت', () => {
  const img = 'data:image/webp;base64,AAAA';
  assert.equal(tileArt({ name: 'كبسة', cat: 'رز' }, {}), null, 'مطفأ افتراضيًا');
  assert.equal(tileArt({ name: 'كبسة', cat: 'رز' }, undefined), null);
  assert.deepEqual(tileArt({ name: 'كبسة', cat: 'رز', img }, {}), { kind: 'img' });
  assert.deepEqual(tileArt({ name: 'كبسة', cat: 'رز', img }, { catIcons: true }), { kind: 'img' }, 'الصورة تتقدّم على الأيقونة');
  assert.equal(tileArt({ name: 'كبسة', cat: 'رز', img }, { noImg: true }), null, 'noImg والأيقونات مطفأة ⇒ كما كان');
  assert.deepEqual(tileArt({ name: 'كبسة', cat: 'رز', img }, { noImg: true, catIcons: true }), { kind: 'icon', icon: 'rice', tone: tileTone('رز') });
  assert.deepEqual(tileArt({ name: 'كبسة', cat: 'رز' }, { catIcons: true, catIconMap: { 'رز': 'meal' } }), { kind: 'icon', icon: 'meal', tone: tileTone('رز') });
  assert.deepEqual(tileArt({ name: 'حمص بيروتي', cat: 'أخرى' }, { catIcons: true }), { kind: 'letter', ch: 'ح', tone: tileTone('حمص بيروتي') });
  assert.deepEqual(tileArt({ name: 'Hummus' }, { catIcons: true }), { kind: 'letter', ch: 'H', tone: tileTone('Hummus') }, 'بلا تصنيف');
});

test('تنقية الخريطة قبل الحفظ: مفاتيح معروفة و«none» فقط، بلا فارغ ولا طويل ولا محجوز', () => {
  assert.deepEqual(catIconMapClean({ 'برجر': 'chicken', 'سلطات': 'none', 'x': 'rocket', '': 'pizza', '  ': 'pizza', ['a'.repeat(61)]: 'pizza', '__x__': 'pizza', ' مقبلات ': 'appetizer', 'y': '' }),
    { 'برجر': 'chicken', 'سلطات': 'none', 'مقبلات': 'appetizer' });
  assert.deepEqual(catIconMapClean(null), {}); assert.deepEqual(catIconMapClean('bad'), {}); assert.deepEqual(catIconMapClean([]), {});
});

test('المكتبة: 25 أيقونة لكل منها اسم عربي وإنجليزي ومكوّن، وكل اقتراح من المكتبة', () => {
  assert.equal(CAT_ICON_KEYS.length, 25);
  for (const k of CAT_ICON_KEYS) { assert.ok(CAT_ICON_AR[k] && CAT_ICON_EN[k], k); assert.equal(catIconLabel(k, true), CAT_ICON_EN[k]); assert.equal(catIconLabel(k, false), CAT_ICON_AR[k]); }
  const jsx = fs.readFileSync(new URL('../mods/pos/PosCatIcon.jsx', import.meta.url), 'utf8');
  const comp = /CAT_ICON_COMP = \{([\s\S]*?)\};/.exec(jsx)[1];
  for (const k of CAT_ICON_KEYS) assert.match(comp, new RegExp('\\b' + k + ': [A-Z]'), 'مكوّن ' + k);
  assert.match(jsx, /aria-hidden="true"/, 'الأيقونة زخرفية');
  assert.equal(catNorm('أإآة ى'), 'اااه ي');
});

let E;
before(async () => { E = await buildEngine(); });
test('أجهزة الفروع: الدليل (dirOf) يحمل المفتاح والخريطة ضمن posCfg، والمنتج بتصنيفه — وبلا تفعيل لا مفاتيح جديدة', () => {
  const org = { company: { name: 'م' }, products: [{ id: 'p', name: 'كبسة', sellPrice: 10, cat: 'رز', cost: 4 }], posCfg: { branches: ['b1'], catIcons: true, catIconMap: { 'رز': 'meal' } } };
  const d = E.dirOf(org);
  assert.equal(d.posCfg.catIcons, true); assert.deepEqual(d.posCfg.catIconMap, { 'رز': 'meal' });
  assert.equal(d.products[0].cat, 'رز'); assert.equal(d.products[0].cost, undefined);
  assert.deepEqual(tileArt(d.products[0], d.posCfg), { kind: 'icon', icon: 'meal', tone: tileTone('رز') });
  const d0 = E.dirOf({ company: {}, posCfg: { branches: ['b1'] } });
  assert.equal(d0.posCfg.catIcons, undefined); assert.equal(d0.posCfg.catIconMap, undefined);
});
