/* v56.84 — مكتبة أيقونات تصنيفات المطعم لنقطة البيع (قرار المالك 2026-11-30). من lucide-react أولًا؛
   «برجر» وحده مرسوم هنا لغيابه عن lucide-react 0.469 — بالمواصفة نفسها (شبكة 24، خط 2، أطراف دائرية، currentColor) عبر createLucideIcon. */
import React from 'react';
import { Coffee, CupSoda, Pizza, Sandwich, Drumstick, Beef, Flame, Fish, Salad, CakeSlice, Donut, Cookie, IceCreamCone, Utensils, EggFried, CookingPot, Soup, Croissant, Wheat, Baby, Droplets, Apple, Leaf, UtensilsCrossed, createLucideIcon } from 'lucide-react';
import { tileArt } from '../../pos-caticons.js';

export const Burger = createLucideIcon('Burger', [
  ['path', { d: 'M4 10a8 6.5 0 0 1 16 0Z', key: 'bun' }],
  ['path', { d: 'M10 6.5h.01', key: 's1' }], ['path', { d: 'M14 6.5h.01', key: 's2' }],
  ['rect', { x: '3', y: '12.5', width: '18', height: '3', rx: '1.5', key: 'patty' }],
  ['path', { d: 'M4 18h16v.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5Z', key: 'base' }],
]);

export const CAT_ICON_COMP = { coffee: Coffee, drink: CupSoda, burger: Burger, pizza: Pizza, sandwich: Sandwich, chicken: Drumstick, meat: Beef, grill: Flame, fish: Fish,
  salad: Salad, dessert: CakeSlice, donut: Donut, cookie: Cookie, iceCream: IceCreamCone, appetizer: Utensils, breakfast: EggFried, rice: CookingPot, soup: Soup,
  pastry: Croissant, bakery: Wheat, kids: Baby, sauce: Droplets, fruit: Apple, healthy: Leaf, meal: UtensilsCrossed };

/** فن زر المنتج بلا صورة — زخرفي (aria-hidden): اسم الزر يبقى نصّ المنتج وسعره */
export function PosTileArt({ art, size = 32, sm }) {
  if (!art || art.kind === 'img') return null;
  const Ic = art.kind === 'icon' ? CAT_ICON_COMP[art.icon] : null;
  return <span className={'pos-tile-art' + (sm ? ' sm' : '')} aria-hidden="true" data-tileart={art.kind === 'icon' ? art.icon : 'letter'} style={{ '--tone': 'var(--' + art.tone + ')' }}>
    {Ic ? <Ic size={size} /> : <span className="pos-tile-ini">{art.ch}</span>}</span>;
}
export { tileArt };
/* المساحة نفسها لصورة المنتج (4/3، و16/9 على الجوال) — لون هادئ من رمز الهوية (--tone) ممزوجًا بخلفية البطاقة فيتبع الفاتح والداكن */
export const POS_ART_CSS = `.pos-tile-art{width:100%;aspect-ratio:4/3;border-radius:10px;display:grid;place-items:center;flex-shrink:0;background:color-mix(in srgb,var(--tone,var(--brass)) 13%,var(--ink2));color:color-mix(in srgb,var(--tone,var(--brass)) 72%,var(--txt))}
  .pos-tile-art svg{display:block}
  .pos-tile-ini{font-family:var(--font-head,inherit);font-size:34px;font-weight:700;line-height:1}
  .pos-tile-art.sm{width:44px;height:44px;aspect-ratio:auto;border-radius:var(--r-sm,8px)} .pos-tile-art.sm .pos-tile-ini{font-size:20px}
  @media(max-width:900px){.pos-tile-art{aspect-ratio:16/9}.pos-tile-art.sm{aspect-ratio:auto}}`;
