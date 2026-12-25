// What each player has on his feet. The shader in shaders.js draws the parts by their place in these lists, so add new ones at the end.
export const CUTS = ['low', 'mid', 'high'];
export const PANELS = ['classic', 'bolt', 'sash', 'blocks', 'split', 'fade', 'splatter', 'rays', 'plain', 'lattice', 'contour'];
export const SOLES = ['solid', 'pinstripe', 'gum', 'speckled', 'heel', 'ribbed'];
export const FINISHES = ['leather', 'knit', 'patent', 'suede'];
const WHITE = [.815, .815, .796], BLACK = [.0085, .0092, .0117], same = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < .004);
// how often each turns up
const OFTEN = { cut: [.35, .40, .25], panel: [.12, .10, .10, .12, .08, .10, .07, .09, .08, .07, .07], sole: [.28, .16, .18, .12, .14, .12], finish: [.38, .34, .12, .16] };
const draw = (r, w) => { let x = r() * w.reduce((a, b) => a + b), i = 0; while (i < w.length - 1 && (x -= w[i]) >= 0) i++; return i; };
// A man's pair: which cut, panel, sole and finish, as places in the lists above, and the colours [upper, panel, sole, laces].
// They come from his name, with dice of their own, so rosters stay as they were, he keeps his model when he is traded, and leagues saved before there were models have them too.
// look.kicks, [cut, panel, sole, finish] by name, overrides the dice.
export function shoes({ first = '', name, look }) {
  let z = 17; for (const c of (look.who || [first, name]).join(' ')) z = (z * 31 + c.charCodeAt(0)) % 2147483647; const r = () => (z = z * 48271 % 2147483647) / 2147483647; r();
  const k = look.kicks, [upper, second, sole] = look.shoe, dice = { cut: draw(r, OFTEN.cut), panel: draw(r, OFTEN.panel), sole: draw(r, OFTEN.sole), finish: draw(r, OFTEN.finish) };
  const model = k ? { cut: CUTS.indexOf(k[0]), panel: PANELS.indexOf(k[1]), sole: SOLES.indexOf(k[2]), finish: FINISHES.indexOf(k[3]) } : dice;
  const panel = same(upper, second) ? second.map(x => x * .55 + .012) : second; // all one colour: the panel is a shade off, so it still shows
  return { ...model, colors: [upper, panel, sole, [WHITE, BLACK, upper, second][draw(r, [.42, .14, .24, .20])]] };
}
