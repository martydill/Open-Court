// The floors of the places to practice in, apart from the clubs' own: each half painted on a canvas laid out as in court.js, and what is in the middle.
import { courtArt, centerArt, lettering, BACK, DEEP, SPAN, WOODS } from './court.js';
import { TAU } from '../math.js';
export const SCHOOL = { name: 'EASTFIELD', nick: 'HERONS', main: '#7a1626', trim: '#e2b13c', font: 'Graduate' }; // made up, like the clubs
const C = 14.325, W = 7.62;
// draw(g) works in metres: x across the floor, y from the baseline to the middle
function half(px, draw) { const c = document.createElement('canvas'), k = px / SPAN; c.width = px; c.height = Math.round(DEEP * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(SPAN / 2, BACK); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); return c; }
// draw(g) works in a square 200 wide with its middle at 0, 0
function middle(px, draw) { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.translate(px / 2, px / 2); g.scale(px / 200, px / 200); if (draw) draw(g); return c; }
const box = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); }, disc = (g, color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const apron = (g, color) => box(g, color, -SPAN / 2, -BACK, SPAN, DEEP), inside = (g, color) => box(g, color, -W, 0, 2 * W, C), key = (g, color) => box(g, color, -2.44, 0, 4.88, 5.79);
// everything inside the three-point line
function arc(g, color) { g.fillStyle = color; g.beginPath(); g.moveTo(-6.71, 0); g.lineTo(-6.71, 4.31); g.arc(0, 1.6, 7.24, Math.PI - .386, .386, true); g.lineTo(6.71, 0); g.fill(); }
const within = (g, fn) => { g.save(); g.beginPath(); g.rect(-W, 0, 2 * W, C); g.clip(); fn(); g.restore(); };
const FLOORS = {
  gym: { wood: t => t.court.wood, half: (t, px) => courtArt(t, px), mid: (t, px) => centerArt(t, px) },
  // the club's colours, but only a quiet floor: pale wood, a big emblem and the apron
  facility: { wood: () => 'pale', half: (t, px) => courtArt({ ...t, court: { ...t.court, wood: 'pale', art: 'plain' }, words: [t.words[1], t.words[0]], arena: { ...t.arena, name: `${t.nick} training center` } }, px), mid: (t, px) => centerArt(t, px) },
  school: {
    wood: () => 'honey', half: (t, px) => half(px, g => {
      const { main, trim, font } = SCHOOL; box(g, main, -10, -BACK, 20, BACK); for (const e of [-1, 1]) box(g, main, e < 0 ? -10 : W + .025, -BACK, 10 - W - .025, DEEP); key(g, main);
      g.strokeStyle = 'rgba(24,44,92,.85)'; g.lineWidth = .05; g.strokeRect(-4.5, C - 9, 9, 9.2); g.beginPath(); g.moveTo(-4.5, C - 3); g.lineTo(4.5, C - 3); g.stroke(); // volleyball
      g.fillStyle = trim; for (const [w, x] of [[SCHOOL.name, -4.7], [SCHOOL.nick, 4.7]]) lettering(g, font, w, x, -1.05, 1.0, 5);
    }), mid: (t, px) => middle(px, g => { const { main, trim, font } = SCHOOL; disc(g, main, 0, 0, 51); g.strokeStyle = trim; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 45, 0, TAU); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `74px "${font}", Anton, serif`; g.lineWidth = 6; g.strokeStyle = trim; g.strokeText('E', 0, 5); g.fillStyle = '#f6f1e4'; g.fillText('E', 0, 5); })
  },
  park: { ground: '#6f7072', worn: 1, half: (t, px) => half(px, g => { apron(g, '#3c6455'); inside(g, '#537e69'); arc(g, '#668f78'); key(g, '#a4533f'); disc(g, '#a4533f', 0, 5.79, 1.83); }), mid: (t, px) => middle(px, g => disc(g, '#a4533f', 0, 0, 50.8)) },
  rooftop: {
    ground: '#55585f', line: '#f7efe0', worn: .55, half: (t, px) => half(px, g => {
      apron(g, '#1c1f4a'); inside(g, '#2b2a72'); within(g, () => {
        for (const [r, c] of [[9.6, '#46309a'], [7.9, '#8a2f9c'], [6.2, '#d23c84'], [4.6, '#f2694b'], [3.1, '#f9a63c']]) disc(g, c, 0, C, r); // half a sun, and the other half of the floor has the rest
        for (const [e, c] of [[-1, '#14a3a8'], [1, '#f2694b']]) for (let i = 0; i < 4; i++) { g.strokeStyle = i % 2 ? '#2b2a72' : c; g.lineWidth = .62; g.beginPath(); g.arc(e * W, 0, 4.9 - i * .62, 0, TAU); g.stroke(); }
      }); key(g, '#14a3a8'); disc(g, '#0f7f8b', 0, 5.79, 1.83);
    }), mid: (t, px) => middle(px, g => disc(g, '#ffd27a', 0, 0, 50.8))
  },
  beach: {
    ground: '#cbb48d', worn: .8, half: (t, px) => half(px, g => {
      apron(g, '#f1dfb8'); inside(g, '#2fa9b4'); within(g, () => { for (let k = 0; k < 4; k++) { g.strokeStyle = k % 2 ? '#8fdadb' : '#53c3c8'; g.lineWidth = .34; g.beginPath(); for (let x = -W; x <= W + .01; x += .2) { const y = 10.1 + k * .8 + Math.sin(x * 1.65) * .3; if (x === -W) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); } });
      arc(g, '#f3c15f'); key(g, '#ee6a4d'); disc(g, '#ee6a4d', 0, 5.79, 1.83);
    }), mid: (t, px) => middle(px, g => { g.fillStyle = '#f3c15f'; for (let i = 0; i < 16; i++) { g.save(); g.rotate(i * TAU / 16); g.beginPath(); g.moveTo(-7, -54); g.lineTo(0, i % 2 ? -72 : -80); g.lineTo(7, -54); g.fill(); g.restore(); } disc(g, '#ee6a4d', 0, 0, 50.8); disc(g, '#f3c15f', 0, 0, 40); })
  }
};
// What a place's floor is painted with. half and mid are canvases. wood is a name in WOODS; without one it is bare ground of this colour. line: the colour of the lines
export function floorOf(id, team, px = 2048) { const f = FLOORS[id]; return { wood: f.wood ? f.wood(team) : null, ground: f.ground, line: f.line || '#f1f0ea', worn: f.worn || 0, half: f.half(team, px), mid: f.mid(team, px >> 1) }; }
// the whole floor from above, lying on its side
export function floorPlan(c, { wood, ground, line, half, mid }, W = 596) {
  const H = Math.round(W * 34 / 59.6), k = H / 20, g = c.getContext('2d'); c.width = W; c.height = H; g.fillStyle = wood ? `rgb(${WOODS[wood].map((x, i) => Math.min(255, [222, 178, 126][i] * Math.pow(x, .62))).join()})` : ground; g.fillRect(0, 0, W, H);
  for (const e of [0, 1]) {
    g.save(); g.translate(W / 2, H / 2); g.rotate(e ? Math.PI / 2 : -Math.PI / 2); g.drawImage(half, -10 * k, -DEEP * k, 20 * k, DEEP * k); g.strokeStyle = line; g.globalAlpha = .9; g.lineWidth = Math.max(1, W / 372); const y = -C * k;
    g.strokeRect(-7.62 * k, y, 15.24 * k, C * k); g.strokeRect(-2.44 * k, y, 4.88 * k, 5.79 * k); g.beginPath(); g.moveTo(-6.71 * k, y); g.lineTo(-6.71 * k, y + 4.3 * k); g.arc(0, y + 1.6 * k, 7.24 * k, Math.PI - .386, .386, true); g.lineTo(6.71 * k, y); g.stroke(); g.restore();
  }
  g.drawImage(mid, W / 2 - 3.6 * k, H / 2 - 3.6 * k, 7.2 * k, 7.2 * k);
}
