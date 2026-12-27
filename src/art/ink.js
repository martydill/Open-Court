// Draws a man's tattoos (characters/tattoos.js) on one sheet of ink: both arms on top, both legs below. White is bare skin. Fine lines first, grey washed in behind them, and bare skin left round whatever is in front, as in a real sleeve.
import { dice } from '../math.js';
import { LIMBS, LONG, round } from '../characters/tattoos.js';
export const SHEET = { w: 1024, h: 1536, arm: 1024 }; // arm: how much of the height the arms take
const TAU = Math.PI * 2, INK = a => `rgba(0,0,0,${a})`, BARE = a => `rgba(255,255,255,${a})`;
// g draws in a box from -1 to 1 across; T: how wide a line is there; r: dice
const line = (g, k = 1) => { g.lineWidth = g.thin * k; g.strokeStyle = INK(.92); g.stroke(); };
const path = (g, f) => { g.beginPath(); f(); };
const ring = (g, x, y, r) => path(g, () => g.arc(x, y, r, 0, TAU));
const glow = (g, x, y, r, a, b = 0) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, INK(a)); s.addColorStop(1, INK(b)); return s; };
const fade = (g, x0, y0, x1, y1, a, b = 0) => { const s = g.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, INK(a)); s.addColorStop(1, INK(b)); return s; };
const spun = (g, n, f, from = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(from + i / n * TAU); f(i); g.restore(); } };
const bare = g => { g.fillStyle = '#fff'; g.fill(); };
const wash = (g, s) => { g.fillStyle = s; g.fill(); };
// a leaf or feather from 0, 0 upwards
const leaf = (g, w, h) => path(g, () => { g.moveTo(0, 0); g.bezierCurveTo(-w, -h * .3, -w * .7, -h * .8, 0, -h); g.bezierCurveTo(w * .7, -h * .8, w, -h * .3, 0, 0); });
const quill = (g, w, h) => { leaf(g, w, h); bare(g); wash(g, fade(g, 0, 0, 0, -h, .75, .05)); line(g, .8); path(g, () => { g.moveTo(0, 0); g.lineTo(0, -h * .94); }); line(g, .6); for (let k = 1; k < 7; k++) path(g, () => { const y = -h * k / 8; g.moveTo(0, y); g.lineTo(-w * .55, y - h * .10); g.moveTo(0, y); g.lineTo(w * .55, y - h * .10); }), line(g, .35); };

const DRAW = {
  rose(g, r) {
    for (const a of [.5, 2.5, 4.1]) { g.save(); g.rotate(a + r() * .4); g.translate(0, -.52); leaf(g, .26, .50); bare(g); wash(g, fade(g, 0, 0, 0, -.5, .85, .25)); line(g); path(g, () => { g.moveTo(0, 0); g.lineTo(0, -.46); }); line(g, .6); g.restore(); }
    for (const [n, far, size, turn] of [[6, .40, .36, 0], [5, .27, .31, .5], [4, .15, .25, .2], [3, .07, .17, .9]]) spun(g, n, () => { // each petal curls over at its edge and is dark where the next one lies on it
      const k = size * (.92 + .16 * r()); path(g, () => { g.moveTo(-k * .55, -far + k * .5); g.bezierCurveTo(-k * 1.25, -far - k * .2, -k * .6, -far - k * .95, 0, -far - k * .72); g.bezierCurveTo(k * .6, -far - k * .95, k * 1.25, -far - k * .2, k * .55, -far + k * .5); }); bare(g); wash(g, fade(g, 0, -far + k * .5, 0, -far - k * .75, .95, .04)); line(g); path(g, () => { g.moveTo(-k * .8, -far - k * .28); g.quadraticCurveTo(0, -far - k * .52, k * .8, -far - k * .28); }); line(g, .5); }, turn);
    path(g, () => { for (let i = 0; i < 40; i++) { const a = i * .34, d = .012 + i * .0028; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } }); line(g);
  },
  cross(g) {
    spun(g, 28, i => { path(g, () => { g.moveTo(0, -.62); g.lineTo(0, -(i % 2 ? .86 : 1.02)); }); line(g, .5); });
    const arms = () => path(g, () => { const a = .15, c = .24, X = [[-a, -1.32], [a, -1.32], [a * .8, -.62 - c * .2], [.72, -.62], [.72, -.30], [a * .8, -.32 + c * .1], [a, 1.36], [-a, 1.36], [-a * .8, -.32 + c * .1], [-.72, -.30], [-.72, -.62], [-a * .8, -.62 - c * .2]]; X.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); });
    arms(); bare(g); wash(g, fade(g, -.5, 0, .5, .1, .08, .72)); line(g, 1.5); path(g, () => { g.moveTo(0, -1.22); g.lineTo(0, 1.26); g.moveTo(-.62, -.46); g.lineTo(.62, -.46); }); line(g, .7); ring(g, 0, -.46, .20); bare(g); wash(g, glow(g, 0, -.46, .2, .1, .7)); line(g); ring(g, 0, -.46, .08); wash(g, INK(.9));
  },
  clock(g, r) {
    ring(g, 0, 0, .98); bare(g); wash(g, glow(g, 0, 0, .98, 0, .55)); line(g, 1.6); ring(g, 0, 0, .84); line(g, .7); ring(g, 0, 0, .52); line(g, .6); g.font = `700 .21px Georgia,"Times New Roman",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    spun(g, 12, i => { g.save(); g.translate(0, -.68); g.scale(.1, .1); g.font = '700 2.1px Georgia,"Times New Roman",serif'; g.fillStyle = INK(.95); g.fillText(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i], 0, 0); g.restore(); }); spun(g, 60, i => { path(g, () => { g.moveTo(0, -.84); g.lineTo(0, i % 5 ? -.89 : -.94); }); line(g, .6); });
    spun(g, 10, () => { path(g, () => { g.rect(-.06, -.42, .12, .10); }); wash(g, INK(.55)); }); ring(g, 0, 0, .34); wash(g, INK(.55)); ring(g, 0, 0, .22); bare(g);
    for (const [a, l, w] of [[r() * TAU, .44, .055], [r() * TAU, .70, .04]]) { g.save(); g.rotate(a); path(g, () => { g.moveTo(-w, .10); g.lineTo(0, -l); g.lineTo(w, .10); g.closePath(); }); wash(g, INK(.98)); g.restore(); } ring(g, 0, 0, .07); wash(g, INK(1));
  },
  wings(g) { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); for (const [n, len, y, k] of [[8, .82, 0, 1], [7, .56, -.06, .8], [6, .34, -.12, .7]]) for (let i = 0; i < n; i++) { g.save(); g.translate(.10 + i * .035, y - .30 + i * .03); g.rotate(1.02 + i / n * 1.75 * k); quill(g, .085, len * (1 - .05 * i)); g.restore(); } path(g, () => { g.moveTo(.06, -.2); g.quadraticCurveTo(.16, -.62, .52, -.62); }); line(g, 1.8); g.restore(); } },
  script(g, r, says) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.scale(.01, .01); g.font = 'italic 700 60px "Snell Roundhand","Segoe Script","Brush Script MT","URW Chancery L",Georgia,serif'; const w = g.measureText(says).width || says.length * 30, k = Math.min(1.15, 186 / w); g.scale(k, k); g.fillStyle = INK(.95); g.fillText(says, 0, 0); g.restore(); for (const s of [-1, 1]) { path(g, () => { g.moveTo(-.1 * s, .27 * s); g.bezierCurveTo(.4 * s, .20 * s, .7 * s, .36 * s, .97 * s, .20 * s); g.bezierCurveTo(1.03 * s, .12 * s, .90 * s, .08 * s, .88 * s, .17 * s); }); line(g, .8); } },
  date(g, r, says) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.scale(.01, .01); g.font = '700 26px Georgia,"Times New Roman",serif'; const k = Math.min(1.4, 184 / (g.measureText(says).width || says.length * 16)); g.scale(k, k); g.fillStyle = INK(.95); g.fillText(says, 0, 1); g.restore(); for (const s of [-1, 1]) { path(g, () => { g.moveTo(-.95, .19 * s); g.lineTo(.95, .19 * s); }); line(g, .7); } },
  star(g) { spun(g, 5, () => { for (const s of [-1, 1]) { path(g, () => { g.moveTo(0, 0); g.lineTo(0, -.96); g.lineTo(s * .235, -.32); g.closePath(); }); if (s > 0) wash(g, INK(.95)); else { bare(g); wash(g, fade(g, 0, 0, 0, -.9, .45)); } line(g); } }); },
  mandala(g) {
    ring(g, 0, 0, .98); bare(g); for (const [n, far, w, h, a] of [[16, .66, .13, .32, .85], [16, .48, .10, .28, .5], [12, .30, .10, .26, .9], [8, .10, .09, .24, .6]]) { spun(g, n, () => { g.translate(0, -far); leaf(g, w, h); bare(g); wash(g, fade(g, 0, 0, 0, -h, a, .05)); line(g, .8); path(g, () => { g.moveTo(0, -h * .1); g.lineTo(0, -h * .7); }); line(g, .5); }); ring(g, 0, 0, far); line(g, .7); }
    spun(g, 32, () => { ring(g, 0, -.94, .022); wash(g, INK(.95)); }); ring(g, 0, 0, .09); wash(g, INK(.95)); ring(g, 0, 0, .04); bare(g);
  },
  eye(g) {
    spun(g, 30, i => { path(g, () => { g.moveTo(0, -.72); g.lineTo(0, i % 2 ? -.84 : -.99); }); line(g, .55); }); path(g, () => { g.moveTo(0, -.74); g.lineTo(.74, .56); g.lineTo(-.74, .56); g.closePath(); }); bare(g); wash(g, fade(g, 0, .6, 0, -.7, .65, .1)); line(g, 1.5); path(g, () => { g.moveTo(0, -.58); g.lineTo(.60, .48); g.lineTo(-.60, .48); g.closePath(); }); line(g, .6);
    path(g, () => { g.moveTo(-.44, .12); g.quadraticCurveTo(0, -.30, .44, .12); g.quadraticCurveTo(0, .40, -.44, .12); }); bare(g); line(g, 1.3); ring(g, 0, .08, .165); wash(g, glow(g, 0, .08, .17, .3, .85)); line(g); ring(g, 0, .08, .075); wash(g, INK(1)); ring(g, .05, .03, .032); bare(g); path(g, () => { g.moveTo(-.46, .0); g.quadraticCurveTo(0, -.44, .46, .0); }); line(g, .9);
  },
  crown(g) {
    path(g, () => { g.moveTo(-.80, .50); g.lineTo(-.94, -.30); g.lineTo(-.48, .08); g.lineTo(-.34, -.52); g.lineTo(0, -.02); g.lineTo(.34, -.52); g.lineTo(.48, .08); g.lineTo(.94, -.30); g.lineTo(.80, .50); g.closePath(); }); bare(g); wash(g, fade(g, 0, .5, 0, -.5, .8, .05)); line(g, 1.5); path(g, () => { g.moveTo(-.82, .52); g.quadraticCurveTo(0, .72, .82, .52); g.lineTo(.80, .30); g.quadraticCurveTo(0, .50, -.80, .30); g.closePath(); }); bare(g); line(g, 1.2);
    for (const [x, y] of [[-.94, -.34], [-.34, -.57], [.34, -.57], [.94, -.34]]) { ring(g, x, y, .062); bare(g); wash(g, glow(g, x - .02, y - .02, .07, 0, .8)); line(g); } for (let i = -3; i < 4; i++) { ring(g, i * .21, .52 - Math.abs(i) ** 2 * .012, .05); wash(g, i % 2 ? INK(.9) : INK(.35)); line(g, .7); }
  },
  compass(g) { ring(g, 0, 0, .72); bare(g); wash(g, glow(g, 0, 0, .72, .05, .45)); line(g, 1.1); ring(g, 0, 0, .60); line(g, .6); spun(g, 48, i => { path(g, () => { g.moveTo(0, -.60); g.lineTo(0, i % 4 ? -.65 : -.72); }); line(g, .5); }); for (const [from, l, w] of [[TAU / 8, .56, .11], [0, .98, .13]]) spun(g, 4, () => { for (const s of [-1, 1]) { path(g, () => { g.moveTo(0, 0); g.lineTo(0, -l); g.lineTo(s * w, -w); g.closePath(); }); if (s > 0) wash(g, INK(.95)); else bare(g); line(g, .8); } }, from); ring(g, 0, 0, .06); bare(g); line(g); },
  bird(g) { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); for (let i = 0; i < 7; i++) { g.save(); g.translate(.10 + i * .05, -.06 - i * .03); g.rotate(.62 + i * .17); quill(g, .09, .84 - i * .085); g.restore(); } g.restore(); } for (const s of [-.24, 0, .24]) { g.save(); g.translate(0, .28); g.rotate(Math.PI + s); quill(g, .07, .46); g.restore(); } path(g, () => { g.moveTo(0, -.44); g.bezierCurveTo(-.16, -.42, -.16, .2, 0, .40); g.bezierCurveTo(.16, .2, .16, -.42, 0, -.44); }); bare(g); wash(g, fade(g, -.12, 0, .12, 0, .1, .85)); line(g, 1.2); path(g, () => { g.moveTo(-.04, -.43); g.lineTo(0, -.54); g.lineTo(.04, -.43); }); wash(g, INK(.95)); },
  skull(g) {
    path(g, () => { g.moveTo(-.44, .52); g.bezierCurveTo(-.60, .38, -.84, .22, -.84, -.24); g.bezierCurveTo(-.84, -.86, -.46, -1.12, 0, -1.12); g.bezierCurveTo(.46, -1.12, .84, -.86, .84, -.24); g.bezierCurveTo(.84, .22, .60, .38, .44, .52); g.lineTo(.38, 1.02); g.quadraticCurveTo(0, 1.20, -.38, 1.02); g.closePath(); }); bare(g); wash(g, glow(g, -.14, -.5, 1.25, 0, .72)); line(g, 1.5);
    for (const s of [-1, 1]) { path(g, () => { g.moveTo(s * .12, -.02); g.bezierCurveTo(s * .20, -.34, s * .62, -.32, s * .62, -.02); g.bezierCurveTo(s * .60, .26, s * .16, .28, s * .12, -.02); }); wash(g, INK(.96)); path(g, () => { g.moveTo(s * .74, .10); g.quadraticCurveTo(s * .52, .34, s * .46, .60); }); line(g, .9); wash(g, INK(.25)); } path(g, () => { g.moveTo(0, .16); g.lineTo(-.13, .46); g.lineTo(0, .40); g.lineTo(.13, .46); g.closePath(); }); wash(g, INK(.96));
    path(g, () => { g.moveTo(-.40, .74); g.quadraticCurveTo(0, .84, .40, .74); for (let i = -3; i < 4; i++) { g.moveTo(i * .11, .60 + .01 * (9 - i * i)); g.lineTo(i * .105, 1.0); } }); line(g, .8); path(g, () => { g.moveTo(.30, -1.02); g.lineTo(.22, -.78); g.lineTo(.36, -.66); g.lineTo(.30, -.46); }); line(g, .7);
  },
  peaks(g, r) {
    g.save(); ring(g, 0, 0, .96); bare(g); g.clip(); ring(g, .30, -.42, .20); bare(g); line(g, .8); g.fillStyle = fade(g, 0, -1, 0, .3, .5, .04); g.fillRect(-1, -1, 2, 1.4); ring(g, .30, -.42, .19); bare(g);
    for (const [x, y, w, a] of [[.45, -.18, .70, .45], [-.30, -.52, .85, .70]]) { path(g, () => { g.moveTo(x - w, .55); g.lineTo(x, y); g.lineTo(x + w, .55); g.closePath(); }); bare(g); line(g); path(g, () => { g.moveTo(x, y); g.lineTo(x + .10, y + .30); g.lineTo(x - .02, y + .46); g.lineTo(x + .16, .55); g.lineTo(x + w, .55); g.closePath(); }); wash(g, fade(g, x, y, x + w, .55, a + .2, a * .4)); }
    for (let i = 0; i < 15; i++) { const x = -.98 + i * .14, h = .34 + .22 * r(); for (let k = 0; k < 4; k++) { const w = .035 + k * .025, y = .74 - h + k * h * .24; path(g, () => { g.moveTo(x, y - h * .1); g.lineTo(x + w, y + h * .26); g.lineTo(x - w, y + h * .26); g.closePath(); }); wash(g, INK(.95)); } } g.fillStyle = INK(.9); g.fillRect(-1, .70, 2, .4); g.restore(); ring(g, 0, 0, .96); line(g, 1.5);
  },
  blades(g) { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); for (const [x, y, a, l, w] of [[.10, 1.0, .10, 1.7, .22], [.30, .85, .45, 1.35, .20], [.12, .1, .9, .9, .17], [.10, -.45, .35, .85, .14], [.28, 1.15, 1.25, .7, .16]]) { g.save(); g.translate(x, y); g.rotate(a); path(g, () => { g.moveTo(0, 0); g.bezierCurveTo(-w * 1.6, -l * .35, w * .5, -l * .65, -w * .2, -l); g.bezierCurveTo(w * 1.6, -l * .7, w * .3, -l * .3, w * .9, -l * .05); g.quadraticCurveTo(w * .4, l * .05, 0, 0); }); wash(g, INK(.95)); g.restore(); } g.restore(); } },
  number(g, r, says) { g.save(); g.scale(.01, .01); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 150px "Saira Extra Condensed",Georgia,serif'; g.lineJoin = 'round'; g.fillStyle = fade(g, 0, -60, 0, 60, .15, .95); g.fillText(says, 0, 4); g.strokeStyle = INK(.95); g.lineWidth = g.thin * 140; g.strokeText(says, 0, 4); g.restore(); },
  bolt(g) { path(g, () => { [[.22, -1.5], [-.52, .16], [-.06, .10], [-.26, 1.5], [.56, -.30], [.08, -.24], [.50, -1.5]].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); g.closePath(); }); bare(g); wash(g, fade(g, -.4, 0, .4, .2, .1, .9)); line(g, 1.5); },
  feather(g) { g.save(); g.translate(0, 2.3); g.scale(1, 1); quill(g, .66, 4.5); for (const y of [-1.4, -2.7]) for (const s of [-1, 1]) { path(g, () => { g.moveTo(s * .52, y); g.lineTo(s * .12, y + .16); g.lineTo(s * .50, y - .16); g.closePath(); }); bare(g); } path(g, () => { g.moveTo(0, .2); g.lineTo(0, -4.2); }); line(g, 1.4); g.restore(); },
  dagger(g) {
    path(g, () => { g.moveTo(-.17, -.95); g.lineTo(-.14, 1.7); g.lineTo(0, 2.3); g.lineTo(.14, 1.7); g.lineTo(.17, -.95); g.closePath(); }); bare(g); line(g, 1.2); path(g, () => { g.moveTo(0, -.95); g.lineTo(0, 2.3); g.lineTo(.14, 1.7); g.lineTo(.17, -.95); g.closePath(); }); wash(g, INK(.7)); path(g, () => { g.moveTo(-.74, -1.10); g.quadraticCurveTo(0, -.80, .74, -1.10); g.lineTo(.70, -.88); g.quadraticCurveTo(0, -.62, -.70, -.88); g.closePath(); }); bare(g); wash(g, fade(g, 0, -1.1, 0, -.6, .15, .9)); line(g, 1.2);
    path(g, () => g.rect(-.13, -1.95, .26, 1.02)); bare(g); line(g); for (let i = 0; i < 6; i++) { path(g, () => { g.moveTo(-.13, -1.10 - i * .15); g.lineTo(.13, -1.20 - i * .15); }); line(g, 1.2); } ring(g, 0, -2.08, .18); bare(g); wash(g, glow(g, -.05, -2.12, .2, 0, .85)); line(g, 1.2);
  }
};
// what fills the gaps of a sleeve; w and h: the sheet it covers, in centimetres. It meets itself where the sheet's sides do
const GROUND = {
  smoke(g, r, w, h) { for (let i = 0; i < 120; i++) { const x = r() * w, y = r() * h, d = 1.6 + r() * 3.4, a = .20 + r() * .34; for (const o of [-w, 0, w]) { ring(g, x + o, y, d); wash(g, glow(g, x + o, y, d, a)); } } for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, d = 1 + r() * 2, a = r() * TAU; for (const o of [-w, 0, w]) { path(g, () => g.arc(x + o, y, d, a, a + 2.4)); g.lineWidth = .5; g.strokeStyle = BARE(.55); g.stroke(); path(g, () => g.arc(x + o, y, d + .32, a, a + 2.4)); g.lineWidth = .10; g.strokeStyle = INK(.5); g.stroke(); } } },
  waves(g, r, w, h) { const n = 8, s = w / n; for (let y = 0, k = 0; y < h + s; y += s * .5, k++) for (let i = -1; i <= n; i++) { const x = (i + (k % 2) * .5) * s; ring(g, x, y, s * .5); bare(g); wash(g, glow(g, x, y, s * .5, .75, .05)); for (const f of [1, .74, .48]) { ring(g, x, y, s * .5 * f); g.lineWidth = .11; g.strokeStyle = INK(.85); g.stroke(); } } },
  scales(g, r, w, h) { const n = 14, s = w / n; for (let y = h + s, k = 0; y > -s; y -= s * .62, k++) for (let i = -1; i <= n; i++) { const x = (i + (k % 2) * .5) * s; path(g, () => { g.moveTo(x - s * .5, y - s * .5); g.quadraticCurveTo(x - s * .46, y + s * .2, x, y + s * .55); g.quadraticCurveTo(x + s * .46, y + s * .2, x + s * .5, y - s * .5); g.closePath(); }); bare(g); wash(g, fade(g, x, y - s * .4, x, y + s * .5, .9, .08)); g.lineWidth = .11; g.strokeStyle = INK(.9); g.stroke(); } }
};
const done = new Map(), KEEP = 16; // the last few, for men who come and go
// The sheet as one byte a pixel, 255 being all ink, at a share of its full size
export function ink(t, scale = 1) {
  const key = scale + JSON.stringify(t), was = done.get(key); done.delete(key); const now = was || paint(t, scale); done.set(key, now); if (done.size > KEEP) done.delete(done.keys().next().value); return now;
}
function paint(t, scale) {
  const W = Math.round(SHEET.w * scale), H = Math.round(SHEET.h * scale), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), r = dice(t.seed); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.lineJoin = g.lineCap = 'round';
  LIMBS.forEach((limb, i) => {
    const s = t.sheets[limb]; if (!s) return; const arm = i < 2, w = W / 2, h = H * (arm ? SHEET.arm : SHEET.h - SHEET.arm) / SHEET.h, long = LONG[arm ? 'arm' : 'leg'], down = h / long; g.save(); g.beginPath(); g.rect(i % 2 * w, arm ? 0 : H - h, w, h); g.clip(); g.translate(i % 2 * w, arm ? 0 : H - h);
    if (s.ground) { const wide = 34, a = s.from * long, b = s.to * long; g.save(); g.scale(w / wide, down); g.beginPath(); g.moveTo(0, a); for (let k = 0; k <= 24; k++) g.lineTo(wide * k / 24, a + Math.sin(k / 24 * TAU * 2) * .7); for (let k = 24; k >= 0; k--) g.lineTo(wide * k / 24, b + Math.sin(k / 24 * TAU * 3) * .5); g.closePath(); g.clip(); GROUND[s.ground](g, r, wide, long); g.restore(); }
    for (const p of s.pieces) { const across = w / round(limb, p.y), k = p.w / 2; const seed = 1 + Math.floor(r() * 1e9); for (const o of [-1, 0, 1]) { if (Math.abs(p.x + o - .5) > .95) continue; g.save(); g.translate((p.x + o) * w, p.y * h); g.scale(across, down); g.rotate(p.turn);
      if (s.ground) { const q = Math.max(p.w, p.h) * .57; g.save(); g.scale(p.w / Math.max(p.w, p.h) * 1.02, p.h / Math.max(p.w, p.h) * 1.02); const f = g.createRadialGradient(0, 0, q * .80, 0, 0, q); f.addColorStop(0, BARE(.96)); f.addColorStop(1, BARE(0)); g.fillStyle = f; g.beginPath(); g.arc(0, 0, q, 0, TAU); g.fill(); g.restore(); }
      g.scale(k, k); g.thin = .15 / k; DRAW[p.what](g, dice(seed), p.says); g.restore(); } } g.restore();
  });
  const d = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = 255 - d[i * 4]; return { w: W, h: H, data: out };
}
