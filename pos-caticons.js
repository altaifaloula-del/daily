/* v56.84 — أيقونات تصنيفات نقطة البيع لأزرار المنتجات بلا صورة (قرار المالك 2026-11-30) — مطفأة افتراضيًا: org.posCfg.catIcons.
   ترتيب الأولوية على الزر: صورة المنتج (ما لم تُخفَ بـ noImg) ← أيقونة التصنيف (استبدال المسؤول ثم الاقتراح من اسم التصنيف) ← أول حرف من اسم المنتج على لون هادئ.
   الاستبدال لكل تصنيف في org.posCfg.catIconMap = { اسم التصنيف: مفتاح الأيقونة | 'none' } — 'none' يفرض الحرف الأول.
   دوال نقية بلا React ولا lucide — تُختبر في Node (tests/pos-caticons-85.test.mjs). الأيقونات نفسها في mods/pos/PosCatIcon.jsx. */

// مفاتيح مكتبة أيقونات المطعم بالترتيب الظاهر في الإعدادات، وأسماؤها بالعربية والإنجليزية (الإنجليزية هنا لا في القاموس:
// كلمات عامة مثل «برجر» في القاموس كانت ستترجم أصناف المستخدم وتصنيفاته المطابقة حرفيًا)
export const CAT_ICON_AR = {
  coffee: 'قهوة وشاي', drink: 'مشروبات وعصائر', burger: 'برجر', pizza: 'بيتزا', sandwich: 'ساندويتش', chicken: 'دجاج', meat: 'لحوم',
  grill: 'مشويات', fish: 'أسماك ومأكولات بحرية', salad: 'سلطات', dessert: 'حلويات وكيك', donut: 'دونات', cookie: 'كوكيز وبسكويت', iceCream: 'آيس كريم',
  appetizer: 'مقبلات', breakfast: 'إفطار', rice: 'أرز وأطباق الأرز', soup: 'شوربات', pastry: 'معجنات وفطائر', bakery: 'خبز ومخبوزات',
  kids: 'وجبات أطفال', sauce: 'إضافات وصوصات', fruit: 'فواكه', healthy: 'صحي ونباتي', meal: 'وجبات وأطباق رئيسية',
};
export const CAT_ICON_EN = {
  coffee: 'Coffee & tea', drink: 'Drinks & juices', burger: 'Burgers', pizza: 'Pizza', sandwich: 'Sandwiches', chicken: 'Chicken', meat: 'Meat',
  grill: 'Grills', fish: 'Fish & seafood', salad: 'Salads', dessert: 'Desserts & cakes', donut: 'Donuts', cookie: 'Cookies & biscuits', iceCream: 'Ice cream',
  appetizer: 'Appetizers', breakfast: 'Breakfast', rice: 'Rice & rice dishes', soup: 'Soups', pastry: 'Pastries & pies', bakery: 'Bread & bakery',
  kids: "Kids' meals", sauce: 'Extras & sauces', fruit: 'Fruit', healthy: 'Healthy & vegetarian', meal: 'Meals & main dishes',
};
export const CAT_ICON_KEYS = Object.keys(CAT_ICON_AR);
export const CAT_ICON_NONE = 'none';

// قواعد الاقتراح بالترتيب (الأخص أولًا: «وجبة أطفال دجاج» ⇒ أطفال، «مشروبات ساخنة» ⇒ قهوة، «تشيز برجر» ⇒ برجر).
// كل كلمة تطابق بداية كلمة في اسم التصنيف بعد التطبيع وحذف «ال» وأخواتها؛ «=» في أولها = مطابقة الكلمة كاملة؛ والعبارة = كلمات متتالية.
const RULES = [
  ['kids', ['اطفال', 'طفل', 'kids', 'kid', 'children', 'child']],
  ['iceCream', ['ايس كريم', 'ايسكريم', 'جيلاتو', 'بوظه', 'ice cream', 'icecream', 'gelato']],
  ['coffee', ['قهوه', 'كافيه', 'كوفي', 'شاي', 'اسبريسو', 'اسبرسو', 'لاتيه', 'كابتشينو', 'كابوتشينو', 'مشروب ساخن', 'coffee', '=tea', '=teas', 'espresso', 'latte', 'cappuccino', 'hot drink', 'hot beverage']],
  ['drink', ['مشروب', 'عصير', 'عصاير', 'سموذي', 'موهيتو', 'ميلك شيك', 'صودا', 'غازي', 'مياه', '=ماء', 'drink', 'beverage', 'juice', 'smoothie', 'mojito', 'soda', 'shake', 'milkshake', 'water', 'lemonade']],
  ['burger', ['برجر', 'برغر', 'بيرجر', 'بيرغر', 'همبرجر', 'همبرغر', 'burger', 'hamburger', 'cheeseburger']],
  ['pizza', ['بيتزا', 'pizza']],
  ['sandwich', ['ساندويتش', 'ساندويش', 'سندويش', 'سندويتش', 'ساندوتش', 'سندوتش', 'ساندوش', 'شاورما', 'تورتيلا', 'هوت دوج', 'sandwich', 'shawarma', 'wrap', 'hot dog', 'hotdog', 'panini']],
  ['chicken', ['دجاج', 'فراخ', 'فروج', 'بروستد', 'تشيكن', 'ناجتس', 'chicken', 'wings', 'broast', 'nuggets']],
  ['fish', ['سمك', 'اسماك', 'بحري', 'روبيان', 'جمبري', 'سلمون', 'سوشي', 'fish', 'seafood', 'shrimp', 'prawn', 'salmon', 'sushi']],
  ['meat', ['لحم', 'لحوم', 'ستيك', 'غنم', 'meat', 'beef', 'steak', 'lamb']],
  ['grill', ['مشويات', 'مشاوي', 'شوايه', 'كباب', 'تكه', 'grill', 'bbq', 'barbecue', 'kebab']],
  ['salad', ['سلطه', 'سلطات', 'سلاطه', 'salad']],
  ['donut', ['دونات', 'donut', 'doughnut']],
  ['cookie', ['كوكيز', 'بسكويت', 'cookie', 'biscuit']],
  ['dessert', ['حلويات', 'حلوي', '=حلا', 'كيك', 'كيكه', 'تشيز كيك', 'كنافه', 'بسبوسه', 'dessert', 'sweets', 'cake', 'cupcake', 'cheesecake']],
  ['appetizer', ['مقبلات', 'سناك', 'مازه', 'appetizer', 'appetiser', 'starter', 'snack', 'mezze']],
  ['breakfast', ['افطار', 'فطور', 'breakfast', 'brunch']],
  ['rice', ['=رز', 'ارز', 'كبسه', 'مندي', 'مضغوط', 'برياني', 'مقلوبه', 'rice', 'biryani', 'kabsa', 'mandi']],
  ['soup', ['شوربه', 'شوربات', 'حساء', 'soup']],
  ['pastry', ['معجنات', 'فطاير', 'فطيره', 'كرواسون', 'مناقيش', 'منقوشه', 'pastry', 'pastries', 'croissant', '=pie', '=pies', 'manakish']],
  ['bakery', ['خبز', 'مخبوزات', 'مخبز', 'bread', 'bakery']],
  ['sauce', ['صوص', 'اضافات', 'اضافه', 'تغميس', 'sauce', 'dip', 'extra', 'addon', 'add on', 'topping']],
  ['fruit', ['فواكه', 'فاكهه', 'fruit']],
  ['healthy', ['صحي', 'نباتي', 'دايت', 'healthy', 'vegan', 'vegetarian', 'diet']],
  ['meal', ['وجبه', 'وجبات', 'اطباق', 'طبق', 'رئيسي', 'meal', 'combo', 'main', 'entree', 'dish']],
];

// تطبيع عربي/إنجليزي: حروف صغيرة، بلا تشكيل ولا تطويل، توحيد الهمزات والتاء المربوطة والألف المقصورة
export const catNorm = (s) => String(s == null ? '' : s).toLowerCase()
  .replace(/[ً-ٰٟـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
const PRE = ['وال', 'بال', 'فال', 'كال', 'لل', 'ال'];
const unPre = (w) => { for (const p of PRE) if (w.startsWith(p) && w.length - p.length >= 2) return w.slice(p.length); return w; };
export const catTokens = (s) => catNorm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(unPre);
const KW = RULES.map(([k, L]) => [k, L.map(w => { const ex = w.startsWith('='); return { ex, t: catTokens(ex ? w.slice(1) : w) }; })]);
const hit = (toks, kw) => { for (let i = 0; i + kw.t.length <= toks.length; i++) {
  if (kw.t.every((t, j) => kw.ex ? toks[i + j] === t : toks[i + j].startsWith(t))) return true; } return false; };

/** الاقتراح من اسم التصنيف وحده — مفتاح أيقونة أو null */
export const catIconSuggest = (cat) => { const toks = catTokens(cat); if (!toks.length) return null;
  for (const [k, L] of KW) if (L.some(kw => hit(toks, kw))) return k; return null; };

/** أيقونة التصنيف: استبدال المسؤول (مفتاح صالح أو 'none') ثم الاقتراح — null ⇒ الحرف الأول.
    مفتاح استبدال غير معروف (من نسخة أحدث أو تالف) يُتجاهل ويُرجع للاقتراح. */
export const catIconFor = (cat, map) => {
  const c = String(cat == null ? '' : cat).trim();
  if (map && typeof map === 'object' && Object.prototype.hasOwnProperty.call(map, c)) { const v = map[c];
    if (v === CAT_ICON_NONE) return null; if (CAT_ICON_KEYS.includes(v)) return v; }
  return catIconSuggest(c);
};

/** أول حرف (أو رقم) من اسم المنتج — يتخطى المسافات والأرقام البادئة والرموز والأقواس والإيموجي؛ اللاتيني بحرف كبير؛ لا شيء ⇒ '؟' لا يُعرض فارغًا.
    v56.84 بعد مراجعة التصميم (قرار المالك 2026-11-30): أداة التعريف «ال» في أول كلمة عربية تُتخطّى إن تلاها حرف في الكلمة نفسها («المشكل» ⇒ م، «البيض» ⇒ ب)؛
    التشكيل والتطويل لا يفصلان الحروف («الْمشكل» ⇒ م). الإنجليزية بلا تغيير. اسم بلا حروف ⇒ أول رقم كما كان. */
const MARK = /[\p{M}ـ]/u;
export const tileInitial = (name) => {
  const ch = Array.from(String(name == null ? '' : name)); const i = ch.findIndex(c => /\p{L}/u.test(c));
  if (i < 0) { const n = ch.find(c => /\p{N}/u.test(c)); return n || '؟'; }
  const w = []; for (let j = i; j < ch.length; j++) { if (MARK.test(ch[j])) continue; if (!/\p{L}/u.test(ch[j])) break; w.push(ch[j]); if (w.length === 3) break; }
  const f = (w.length === 3 && (w[0] === 'ا' || w[0] === 'ٱ') && w[1] === 'ل') ? w[2] : w[0];
  return f.toLocaleUpperCase('en');
};

// ألوان الحرف الأول: رموز لوحة الهوية الهادئة فقط (لا وردي — محجوز للخطأ). الاسم نفسه ⇒ اللون نفسه دائمًا.
export const TILE_TONES = ['brass', 'sky', 'mint', 'violet', 'amber'];
export const tileTone = (s) => { let h = 0x811c9dc5; const t = catNorm(String(s == null ? '' : s).trim());
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return TILE_TONES[h % TILE_TONES.length]; };

/** فن الزر: { kind: 'img' } أو { kind: 'icon', icon, tone } أو { kind: 'letter', ch, tone } أو null (السلوك القديم حرفيًا).
    قرار noImg (موثّق في سجل القرارات): يخفي الصور فقط؛ إن كانت الأيقونات مفعّلة يأخذ المنتج ذو الصورة المخفية أيقونة تصنيفه أو حرفه — والأيقونات مطفأة ⇒ كما كان. */
export const tileArt = (p, cfg) => { const c = cfg || {}; const x = p || {};
  if (x.img && !c.noImg) return { kind: 'img' };
  if (!c.catIcons) return null;
  const icon = catIconFor(x.cat || '', c.catIconMap);
  return icon ? { kind: 'icon', icon, tone: tileTone(x.cat || '') } : { kind: 'letter', ch: tileInitial(x.name), tone: tileTone(x.name) };
};

export const catIconLabel = (k, en) => (en ? CAT_ICON_EN : CAT_ICON_AR)[k] || '';

/** تنقية الخريطة قبل الحفظ: تصنيف غير فارغ ≤ 60 حرفًا، وقيمة مفتاح معروف أو 'none'؛ «تلقائي» لا يُحفظ */
export const catIconMapClean = (map) => { const out = {};
  for (const [k, v] of Object.entries(map && typeof map === 'object' ? map : {})) { const c = String(k).trim();
    if (!c || c.length > 60 || /^__.*__$/.test(c)) continue; if (v === CAT_ICON_NONE || CAT_ICON_KEYS.includes(v)) out[c] = v; }
  return out; };
