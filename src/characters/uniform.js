// Work clothes for the people round the floor: the referees' grey shirts and the bench staff's polos, both made from the one coach who wears a plain shirt and dark trousers.
// His picture is painted over, his sleeves are cut off above the elbow, and the arms below them are drawn in to the size of arms.
import { canvas, ctex } from '../art/canvas.js';
import { lum } from '../game/league.js';
import { logo } from '../art/logos.js';
const TAN = [.80, .71, .64], DARK = [.50, .41, .35];
export const MODEL = 'm5', LOOKS = [['a14', DARK], ['a03'], ['md3', TAN], ['a13'], ['', DARK], ['a05', TAN], ['a05'], ['a14', TAN], ['a03', DARK]]; // his model, and who he can be: a head that fits him ('' is his own) and how much darker his skin is than in the picture. One of each three makes a varied group
// Everything below is measured on the picture, 1024 px wide: the front and the back of the shirt, hanging from the collar in opposite directions, and the two sleeves with the shoulder at the top
const BODY = [330, 0, 366, 826], SLEEVES = [[[0, 440], [330, 440], [306, 600], [242, 790], [242, 860], [30, 860], [30, 790], [0, 620]], [[704, 440], [1024, 440], [1024, 620], [994, 790], [994, 860], [782, 860], [782, 790], [718, 600]]], HEM = 640, HANDS = [[60, 884, 170, 56], [794, 884, 170, 56]];
const path = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
// the mean colour of part of a picture, 0 to 255
function mean(img, x, y, w, h) { const d = canvas(8, 8, g => g.drawImage(img, x, y, w, h, 0, 0, 8, 8)).getContext('2d').getImageData(0, 0, 8, 8).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) s[i % 4] += d[i] / 64; return s; }
const rgb = c => `rgb(${c.map(v => Math.round(Math.min(255, v))).join()})`;
/* body, head: the coach's pictures. shirt, trim: colours; tone: [r, g, b], how much darker his skin is than in the picture; print(g): paints the shirt, front upright and back upside down; zip: a plain front without buttons.
   size: how big the picture is made, in pixels. Returns the two textures. */
export function paint(body, head, { shirt, trim, tone = [1, 1, 1], print, zip, size = 1024 }) {
  const neck = mean(head, 190, 236, 132, 30).map((v, i) => v * tone[i]), hand = mean(body, 90, 890, 110, 50), fit = neck.map((v, i) => Math.min(255, v / Math.max(1, hand[i]) * 255 * .96)); // his hands go with the head he has been given
  const look = canvas(size, size, g => {
    g.scale(size / 1024, size / 1024); g.drawImage(body, 0, 0, 1024, 1024); if (zip) { for (let y = 500; y < 720; y += 220) g.drawImage(body, 526, y, 26, 220, 500, y, 26, 220); } // the row of buttons
    const over = (how, c, fn) => { g.save(); fn(); g.clip(); g.globalCompositeOperation = how; g.fillStyle = c; g.fillRect(0, 0, 1024, 1024); g.restore(); };
    over('multiply', shirt, () => { g.beginPath(); g.rect(...BODY); }); for (const [k, p] of SLEEVES.entries()) {
      over('multiply', shirt, () => path(g, p)); g.save(); path(g, p); g.clip(); g.drawImage(body, ...HANDS[k], k ? 700 : 0, HEM, 324, 230); g.fillStyle = trim; g.fillRect(0, HEM - 16, 1024, 16); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, HEM, 1024, 5); g.restore(); // arms, the edge of the sleeve and its shadow
    }
    g.save(); g.beginPath(); g.rect(0, HEM + 5, 262, 219); g.rect(0, 846, 256, 178); g.rect(768, HEM + 5, 256, 219); g.rect(768, 846, 256, 178); g.clip(); g.globalCompositeOperation = 'multiply'; g.fillStyle = rgb(fit); path(g, [[0, HEM], [300, HEM], [244, 790], [256, 900], [215, 1024], [0, 1024]]); g.fill(); path(g, [[1024, HEM], [724, HEM], [780, 790], [768, 900], [809, 1024], [1024, 1024]]); g.fill(); g.restore(); if (print) print(g);
  });
  const face = canvas(512, 512, g => { g.drawImage(head, 0, 0, 512, 512); if (tone.every(v => v === 1)) return; g.globalCompositeOperation = 'multiply'; g.fillStyle = rgb(tone.map(v => v * 255)); g.fillRect(0, 0, 512, 300); g.fillRect(200, 300, 312, 212); }); // not his eyes, which are in the corner
  return [look, face].map(c => { const t = ctex(c, true); t.flipY = true; return t; });
}
// Draws the lower sleeves in to the size of an arm. P: the model's corners, U: their places in the picture, H: where its joints are, on(i): the name of the bone that corner i hangs on
export function rollUp(P, U, H, on) {
  for (const q of ['L ', 'R ']) { const a = H[q + 'Forearm'], b = H[q + 'Hand'], d = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...d); for (let i = 0; i < P.length / 3; i++) {
    const v = U[i * 2 + 1]; if (v < .163 || v > 1 - (HEM + 6) / 1024 || ![q + 'UpperArm', q + 'Forearm', q + 'Hand'].includes(on(i))) continue; const p = [0, 1, 2].map(k => P[i * 3 + k] - a[k]), t = p.reduce((s, x, k) => s + x * d[k], 0) / l, off = p.map((x, k) => x - d[k] / l * t), r = Math.hypot(...off), most = .047 - .017 * Math.min(1, Math.max(0, t / l)); if (r > most) for (let k = 0; k < 3; k++) P[i * 3 + k] = a[k] + d[k] / l * t + off[k] * most / r; } }
}
// a referee's shirt: light grey with black at the neck and the sleeves, and his number on the back
export const referee = (num, tone, size) => ({ shirt: '#a3a9b1', trim: '#15171a', zip: true, tone, size, print: g => {
  g.fillStyle = 'rgba(16,18,21,.94)'; for (const x of [330, 660]) g.fillRect(x, 520, 34, 210); for (const x of [330, 660]) g.fillRect(x, 0, 34, 200); g.fillRect(509, 452, 5, 96); // the panels down his sides, and the zip
  g.save(); g.translate(512, 210); g.rotate(Math.PI); g.font = '96px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 0, 0); g.restore();
} });
// a club's polo: its colour, or its second one if the first is nearly white, with the badge on the chest
export const polo = (team, tone, size) => { const c = lum(team.col[0]) > .6 ? team.col[1] : team.col[0], dark = lum(c) < .36; return { shirt: c, trim: lum(c) === lum(team.col[1]) ? team.col[2] : team.col[1], tone, size, print: g => { g.fillStyle = dark ? '#f4f4f1' : '#14161a'; logo(g, team, 572, 508, 44); } }; };
