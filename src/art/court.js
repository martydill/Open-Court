// Thirty painted floors. Each canvas holds one half of the court plus its apron; the shader turns it round for the other half.
import { logo } from './logos.js';
import { lum } from '../game/league.js';
import { TAU } from '../math.js';
export const SPAN = 20, BACK = 3.2, DEEP = 17.525, WOODS = { maple: [1, 1, 1], pale: [1.16, 1.28, 1.48], honey: [1.02, .80, .52], walnut: [.46, .36, .30], ash: [.78, .86, 1.0] };
const FT = f => `"${f}", Anton, Impact, sans-serif`;
const path = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); }, fill = (g, pts) => { path(g, pts, 1); g.fill(); }, line = (g, w, pts, close) => { g.lineWidth = w; path(g, pts, close); g.stroke(); }, disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, ring = (g, x, y, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const C = 14.325, rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// metres: x across the floor, y from the baseline to centre court. s(alpha) = darker wood, t(alpha) = club colour ghosted into the wood
const ART = {
  plain() { },
  swell(g, s, t) { for (let k = 0; k < 7; k++) { k % 2 ? s(.20) : t(.30); const y = 7.2 + k * 1.25, p = []; for (let x = -8; x <= 8.01; x += .2) p.push([x, y + Math.sin(x * .9 + k * .9) * .55]); const q = []; for (let x = 8; x >= -8.01; x -= .2) q.push([x, y + .55 + Math.sin(x * .9 + k * .9 + .5) * .5]); fill(g, [...p, ...q]); } },
  rays(g, s, t) { for (let i = 0; i < 36; i += 2) { i % 4 ? s(.16) : t(.24, 1); const a = i * TAU / 72 * 2, b = a + TAU / 72 * 1.1; fill(g, [[0, C], [Math.cos(a) * 24, C - Math.sin(a) * 24], [Math.cos(b) * 24, C - Math.sin(b) * 24]]); } },
  gusts(g, s, t) { for (let i = 0; i < 11; i++) { i % 3 ? s(.20) : t(.34); g.lineCap = 'round'; const y = 1 + i * 1.22, x = (i * 37 % 7) - 6; g.lineWidth = .34; g.beginPath(); g.moveTo(x - 4, y); g.bezierCurveTo(x, y - .6, x + 3, y + .8, x + 7, y); g.arc(x + 7, y - .62, .62, Math.PI / 2, -Math.PI * .9, true); g.stroke(); } },
  reeds(g, s, t) { const r = rnd(9); for (let i = 0; i < 46; i++) { const e = i % 2 ? 1 : -1, x = e * (3.0 + r() * 4.6), h = 3 + r() * 6; r() < .5 ? s(.22) : t(.36); g.lineWidth = .10; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 14.2); g.quadraticCurveTo(x, 14.2 - h * .6, x - e * h * .16, 14.2 - h); g.stroke(); if (i % 3 === 0) { g.save(); g.translate(x - e * h * .14, 14.2 - h); g.rotate(-e * .3); g.beginPath(); g.ellipse(0, 0, .13, .45, 0, 0, TAU); g.fill(); g.restore(); } } },
  orbit(g, s, t) { for (let i = 0; i < 6; i++) { i % 2 ? s(.26) : t(.42); g.lineWidth = i % 2 ? .16 : .09; g.beginPath(); g.ellipse(0, C, 4 + i * 1.7, 2.6 + i * 1.6, (i - 2.5) * .22, 0, TAU); g.stroke(); disc(g, Math.cos(i * 1.7 + 3.6) * (4 + i * 1.7), C - Math.abs(Math.sin(i * 1.7 + 3.6)) * (2.6 + i * 1.6), .18 + i * .05); } },
  plates(g, s, t) { for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { (i + j) % 2 ? s(.20) : s(.08); const x = -7.62 + i * 2.54, y = j * 2.3875; g.fillRect(x + .04, y + .04, 2.46, 2.31); s(.35); for (const [a, b] of [[.22, .22], [2.32, .22], [.22, 2.17], [2.32, 2.17]]) disc(g, x + a, y + b, .055); } },
  thicket(g, s, t) { for (let j = 0; j < 9; j++) for (let i = -5; i <= 5; i++) { (i + j) % 3 ? s(.17) : t(.32); const x = i * 1.55 + (j % 2) * .77, y = .8 + j * 1.6; fill(g, [[x, y - .62], [x + .56, y], [x, y + .30], [x - .56, y]]); } },
  routes(g, s, t) { const p = [[-6.4, 1.6], [-3.2, 6.6], [-6.6, 9.6], [-1.6, 11], [3.4, 7.6], [6.6, 10.4], [5.2, 4.2], [6.6, 1.4]]; t(.42); g.setLineDash([.34, .26]); g.lineWidth = .11; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1]; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + c) / 2 + (d - b) * .25, (b + d) / 2 - (c - a) * .25, c, d); g.stroke(); } g.setLineDash([]); p.forEach(q => { disc(g, q[0], q[1], .20); ring(g, q[0], q[1], .36, .06); }); s(.14); g.beginPath(); g.arc(0, 1.6, 7.2, 0, Math.PI); g.fill(); },
  feathers(g, s, t) { for (let j = 0; j < 10; j++) for (let i = -6; i <= 6; i++) { const x = i * 1.3 + (j % 2) * .65, y = 14.6 - j * 1.45; (i + j * 2) % 3 ? s(.15) : t(.24); g.beginPath(); g.moveTo(x - .62, y - 1.1); g.quadraticCurveTo(x - .6, y + .1, x, y + .25); g.quadraticCurveTo(x + .6, y + .1, x + .62, y - 1.1); g.fill(); s(.20); line(g, .035, [[x, y - 1], [x, y + .2]]); } },
  petals(g, s, t) { for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) { k % 2 ? s(.17) : t(.28, k ? 1 : 0); g.save(); g.translate(0, C); g.rotate((i + k * .5) * TAU / 16); g.beginPath(); g.ellipse(0, -(4.4 + k * 3), 1.0 + k * .38, 2.0, 0, 0, TAU); g.fill(); g.restore(); } },
  sparks(g, s, t) { const r = rnd(5); for (let i = 0; i < 90; i++) { const x = (r() - .5) * 15.2, y = r() * r() * 13; r() < .5 ? t(.55 - y * .03, 1) : t(.5 - y * .03); const q = .06 + r() * .2; fill(g, [[x, y - q * 2.4], [x + q, y], [x, y + q * 1.2], [x - q, y]]); } const G = g.createLinearGradient(0, 0, 0, 9); G.addColorStop(0, 'rgba(150,40,8,.34)'); G.addColorStop(1, 'rgba(150,40,8,0)'); g.fillStyle = G; g.fillRect(-7.62, 0, 15.24, 9); },
  shells(g, s, t) { const h = 1.25; for (let j = 0; j < 9; j++) for (let i = -5; i <= 5; i++) { const x = i * h * 1.5, y = j * h * 1.732 + (i & 1) * h * .866; (i * 7 + j * 5) % 3 ? s(.13) : t(.26); fill(g, [0, 1, 2, 3, 4, 5].map(k => [x + Math.cos(k * TAU / 6) * h * .93, y + Math.sin(k * TAU / 6) * h * .93])); } },
  phases(g, s, t) { for (let i = 0; i < 7; i++) { const a = Math.PI * (i + .5) / 7, x = Math.cos(a) * 6.3, y = C - Math.sin(a) * 6.6; s(.30); disc(g, x, y, .82); t(.75, 1); g.beginPath(); g.arc(x, y, .82, -Math.PI / 2, Math.PI / 2, i > 3); g.ellipse(x, y, Math.abs(i - 3) / 3.2 * .82, .82, 0, Math.PI / 2, -Math.PI / 2, i < 3 ? true : false); g.fill(); } s(.13); g.beginPath(); g.arc(0, 1.6, 7.22, 0, Math.PI); g.fill(); },
  wheels(g, s, t) { for (const [x, y, r] of [[-5, 5.2, 3.0], [5.1, 9.6, 3.4]]) { t(.34); ring(g, x, y, r, .28); s(.26); ring(g, x, y, r * .56, .16); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; line(g, .12, [[x + Math.cos(a) * .4, y + Math.sin(a) * .4], [x + Math.cos(a) * r, y + Math.sin(a) * r]]); } disc(g, x, y, .46); } },
  palms(g, s, t) { const fr = (x, y, a, l) => { g.save(); g.translate(x, y); g.rotate(a); line(g, .10, [[0, 0], [0, -l]]); for (let i = 1; i < 13; i++) { const v = -l * i / 13, w = Math.sin(i / 13 * Math.PI) * l * .36; fill(g, [[0, v], [w, v - .55], [0, v - .16]]); fill(g, [[0, v], [-w, v - .55], [0, v - .16]]); } g.restore(); }; for (const [x, y, a, l] of [[-7.6, .4, 2.45, 6], [-7.6, 4, 2.0, 5], [-7.6, 8, 2.3, 6], [7.6, .4, -2.45, 6], [7.6, 4, -2.0, 5], [7.6, 8, -2.3, 6], [-7.6, 12, 1.8, 4.6], [7.6, 12, -1.8, 4.6]]) { a > 0 ? t(.32) : t(.26, 1); fr(x, y, a, l); } },
  peaks(g, s, t) { const M = [[-7.62, 5.5], [-6, 9.8], [-4.8, 7.4], [-2.9, 12.2], [-1.2, 8.8], [.4, 10.4], [2.2, 7], [4.2, 11.8], [5.6, 8.6], [6.6, 9.8], [7.62, 6.6]], up = y => C - y; s(.22); fill(g, [[-7.62, C], ...M.map(([x, y]) => [x, up(y)]), [7.62, C]]); t(.34); fill(g, [[-7.62, C], ...M.map(([x, y]) => [x * .98, up(y * .62 + Math.sin(x * 2) * .3)]), [7.62, C]]); },
  plaid(g, s, t) { for (let i = 0; i < 7; i++) { t(.18); g.fillRect(-7.62, i * 2.2 + .3, 15.24, 1.0); s(.16); g.fillRect(-7.62 + i * 2.3 + .3, 0, 1.0, C); } for (let i = 0; i < 7; i++) { t(.45, 1); g.fillRect(-7.62, i * 2.2 + 1.7, 15.24, .06); g.fillRect(-7.62 + i * 2.3 + 1.75, 0, .06, C); } },
  crystals(g, s, t) { const r = rnd(21); for (let i = 0; i < 26; i++) { const a = r() * Math.PI, d = 3.4 + r() * 10, x = Math.cos(a) * d, y = C - Math.sin(a) * d, l = .8 + r() * 1.7, w = .2 + r() * .4; i % 2 ? t(.40) : t(.30, 1); g.save(); g.translate(x, y); g.rotate(Math.PI / 2 - a); fill(g, [[0, -l], [w, 0], [0, l * .6], [-w, 0]]); s(.2); line(g, .03, [[0, -l], [0, l * .6]]); g.restore(); } },
  strata(g, s, t) { for (let k = 0; k < 9; k++) { k % 3 === 1 ? t(.24, k % 2) : s(.10 + (k % 4) * .05); const f = (x, o) => k * 1.62 + o + Math.sin(x * .45 + k) * .45 + Math.sin(x * 1.7 + k * 3) * .10, p = [], q = []; for (let x = -7.62; x <= 7.7; x += .3) { p.push([x, f(x, 0)]); q.unshift([x, f(x, .95)]); } fill(g, [...p, ...q]); } },
  pines(g, s, t) { const tr = (x, y, h) => fill(g, [[x, C - h], [x + h * .22, C - h * .55], [x + h * .12, C - h * .55], [x + h * .32, C], [x - h * .32, C], [x - h * .12, C - h * .55], [x - h * .22, C - h * .55]]); const r = rnd(3); for (let i = 0; i < 17; i++) { s(.20); tr(-8 + i, 0, 5.5 + r() * 3.4); } for (let i = 0; i < 13; i++) { t(.30); tr(-7.8 + i * 1.3, 0, 3 + r() * 2.4); } },
  herd(g, s, t) { const b = (x, y, k, f) => { g.save(); g.translate(x, y); g.scale(f * k, k); g.beginPath(); g.moveTo(-1.2, -.2); g.bezierCurveTo(-1.2, -.9, -.3, -.8, .1, -1.05); g.bezierCurveTo(.6, -1.35, 1.1, -.9, 1.25, -.4); g.bezierCurveTo(1.5, -.1, 1.3, .3, 1.05, .25); g.lineTo(.8, .15); g.lineTo(.75, .9); g.lineTo(.55, .9); g.lineTo(.4, .2); g.lineTo(-.7, .1); g.lineTo(-.8, .9); g.lineTo(-1, .9); g.lineTo(-1.1, .2); g.fill(); g.restore(); }; for (let i = 0; i < 9; i++) { i % 2 ? s(.22) : t(.32); b(-6.6 + (i % 3) * 6.5 + (i / 3 | 0) * .9, 2.6 + (i / 3 | 0) * 4.3 + (i % 2) * .8, 1.25, i % 2 ? 1 : 1); } },
  grain(g, s, t) { for (let i = 0; i < 14; i++) { const e = i % 2 ? 1 : -1, x = e * (2.9 + (i >> 1) * .72), l = 5 + (i * 29 % 5); t(.36, i % 3 === 0 ? 0 : 1); g.lineWidth = .07; line(g, .07, [[x, 13.9], [x, 13.9 - l]]); for (let k = 0; k < 6; k++) for (const d of [-1, 1]) { g.save(); g.translate(x, 14.2 - l + k * .42); g.rotate(-d * .6); g.beginPath(); g.ellipse(d * .16, -.1, .11, .30, 0, 0, TAU); g.fill(); g.restore(); } } s(.12); g.fillRect(-7.62, 0, 15.24, 5.8); },
  ripples(g, s, t) { for (let i = 0; i < 9; i++) { i % 2 ? s(.20) : t(.32, i % 4 ? 1 : 0); ring(g, 0, C, 3 + i * 1.35, .46 - i * .025); } },
  circuits(g, s, t) { const r = rnd(8); s(.34); g.fillRect(-7.62, 0, 15.24, C); for (let i = 0; i < 34; i++) { i % 3 ? t(.72, 1) : t(.75, 2); const e = i % 2 ? 1 : -1; let x = e * 7.6, y = .5 + i * .42; const p = [[x, y]]; x -= e * (1 + r() * 3.2); p.push([x, y]); const d = (r() - .5) * 2.4; x -= e * Math.abs(d); y += d; p.push([x, y]); x -= e * r() * 1.6; p.push([x, y]); line(g, .055, p); disc(g, x, y, .12); } },
  hammer(g, s, t) { for (let k = 0; k < 6; k++) { k % 2 ? s(.22) : t(.34, k % 4 ? 0 : 1); const y = 1 + k * 2.3; fill(g, [[-7.62, y + 2.2], [0, y - .8], [7.62, y + 2.2], [7.62, y + 3.2], [0, y + .2], [-7.62, y + 3.2]]); } },
  stingers(g, s, t) { for (const e of [-1, 1]) for (let k = 0; k < 4; k++) { k % 2 ? s(.24) : t(.38, k ? 1 : 0); g.lineWidth = .5 - k * .07; g.lineCap = 'round'; g.beginPath(); g.arc(e * 7.6, 6.5, 2.2 + k * 1.25, e > 0 ? Math.PI * .6 : Math.PI * .4, e > 0 ? Math.PI * 1.45 : -Math.PI * .45, e < 0); g.stroke(); } },
  diamonds(g, s, t) { for (let j = 0; j < 7; j++) for (let i = -4; i <= 4; i++) { const x = i * 1.9, y = j * 2.3875 + (i & 1) * 1.19; for (const [r, f] of [[1.0, () => s(.20)], [.68, () => t(.34)], [.32, () => t(.4, 1)]]) { f(); fill(g, [[x, y - r * 1.15], [x + r * .92, y], [x, y + r * 1.15], [x - r * .92, y]]); } } },
  dunes(g, s, t) { for (let k = 0; k < 6; k++) { k % 2 ? s(.16) : t(.26, 1); const p = []; for (let x = -7.62; x <= 7.7; x += .3) p.push([x, 12 - k * 2 + Math.sin(x * .5 + k * 1.9) * .9]); fill(g, [[-7.62, 0], ...p, [7.62, 0]]); } t(.40, 1); disc(g, 5.0, 11.6, 1.1); },
  compass(g, s, t) { for (let i = 0; i < 32; i++) { const a = i * TAU / 32, l = i % 8 === 0 ? 11.5 : i % 4 === 0 ? 9 : i % 2 === 0 ? 7 : 5.2, w = i % 8 === 0 ? .085 : .05; i % 4 === 0 ? t(.34, i % 8 ? 1 : 0) : s(.20); fill(g, [[Math.cos(a) * l, C + Math.sin(a) * l], [Math.cos(a + w * 2.2) * 2.6, C + Math.sin(a + w * 2.2) * 2.6], [Math.cos(a - w * 2.2) * 2.6, C + Math.sin(a - w * 2.2) * 2.6]]); } s(.24); ring(g, 0, C, 6.4, .10); ring(g, 0, C, 6.8, .05); },
  depths(g, s, t) { for (let k = 0; k < 8; k++) { const y = C - k * 1.7; k < 5 ? t(.10 + k * .035, 1) : s(.16 + k * .03); const p = []; for (let x = -7.62; x <= 7.7; x += .25) p.push([x, y - .8 + Math.sin(x * 1.1 + k * 1.3) * .28]); fill(g, [[-7.62, 0], ...p, [7.62, 0]]); } }
};
// How strongly the busy designs show on the wood, so that they don't compete with the players. The more floor a pattern covers, the lower it goes; designs not listed show as drawn.
const SHOW = {
  depths: .40, hammer: .48, dunes: .52, petals: .58, diamonds: .60, rays: .62, shells: .62, plaid: .62, peaks: .65, ripples: .65, strata: .65, circuits: .65,
  swell: .70, feathers: .70, thicket: .70, plates: .75, pines: .75, stingers: .75, herd: .78, wheels: .78, compass: .78, phases: .78
};
const rgba = (h, a) => h + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');
// words in the middle of (x, y), h metres high and no wider than max
export function lettering(g, font, t, x, y, h, max) { g.save(); g.translate(x, y); g.scale(.01, .01); g.font = `${h * 100}px ${FT(font)}`; const w = g.measureText(t).width; if (w > max * 100) g.scale(max * 100 / w, 1); g.fillText(t, 0, 0); g.restore(); }
export function courtArt(team, px = 2048) {
  const c = document.createElement('canvas'), k = px / SPAN; c.width = px; c.height = Math.round(DEEP * k); const g = c.getContext('2d'), Q = team.court, ink = lum(Q.apron) < .33 ? '#f4f4f1' : team.kits.home[3], cols = [Q.paint, lum(team.col[1]) > .72 ? team.col[2] : team.col[1], team.col[2]]; if (cols[1] === Q.paint) cols[1] = Q.apron;
  g.scale(k, k); g.translate(SPAN / 2, BACK); // metres from here on
  const s = a => { g.fillStyle = g.strokeStyle = `rgba(44,20,5,${Math.min(.8, a * 1.75)})`; }, t = (a, i = 0) => { g.fillStyle = g.strokeStyle = rgba(cols[i], Math.min(.88, a * 1.65)); }; g.save(); g.beginPath(); g.rect(-7.62, 0, 15.24, C); g.clip(); ART[Q.art](g, s, t);
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = `rgba(0,0,0,${SHOW[Q.art] ?? 1})`; g.fillRect(-7.62, 0, 15.24, C); g.restore(); // thins the paint evenly, overlaps included
  // apron
  g.fillStyle = Q.apron; g.fillRect(-10, -BACK, 20, BACK); g.fillRect(-10, -BACK, 10 - 7.645, DEEP); g.fillRect(7.645, -BACK, 10 - 7.645, DEEP);
  // the lane, with a shadow of the emblem in it
  const q = g.createLinearGradient(0, 0, 0, 5.8); g.fillStyle = Q.paint; g.fillRect(-2.44, 0, 4.88, 5.79); q.addColorStop(0, 'rgba(0,0,0,.22)'); q.addColorStop(1, 'rgba(255,255,255,.05)'); g.fillStyle = q; g.fillRect(-2.44, 0, 4.88, 5.79);
  g.save();
  g.globalAlpha = .14; logo(g, team, 0, 3.45, 2.1);
  g.globalAlpha = .85; g.strokeStyle = team.col[1];
  for (const e of [-1, 1]) line(g, .035, [[e * 2.35, 0], [e * 2.35, 5.70], [0, 5.70]]);
  g.restore();
  // lettering reads upright for someone looking at this basket
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; const put = (t, x, y, h, max) => lettering(g, team.kit.font, t, x, y, h, max);
  put(team.city.toUpperCase(), -4.55, -1.02, 1.05, 5.7); put(team.nick.toUpperCase(), 4.55, -1.02, 1.05, 5.7);
  for (const e of [-1, 1]) { g.save(); g.translate(e * 8.14, 9.2); g.rotate(e * Math.PI / 2); g.globalAlpha = .92; put(e < 0 ? team.arena.name.toUpperCase() : team.words[0], 0, 0, .52, 6); g.restore(); logo(g, team, e * 8.16, 4.2, .84); }
  return c;
}
export function centerArt(team, px = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d');
  g.translate(px / 2, px / 2); g.scale(px / 7.2, px / 7.2);
  // Twin pinstripes with breaks at half court, beneath the club's emblem.
  for (const [radius, width, color] of [[2.67, .065, team.court.paint], [2.75, .025, team.col[1]]]) {
    g.strokeStyle = color; g.lineWidth = width;
    for (const a of [0, Math.PI]) {
      g.beginPath(); g.arc(0, 0, radius, a + .045, a + Math.PI - .045); g.stroke();
    }
  }
  logo(g, team, 0, 0, 7.2 * .70);
  return c;
}
