// The companies on the boards. They are all made up, and each arena has eight of them.
import { dice, TAU } from '../math.js';
const ring = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, line = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); };
// The boards shine, so they are dark ones with light lettering: the other way round the letters are lost in the glare.
// [first line, second line, board, lettering, accent, its mark: drawn in the accent colour in a 100 x 100 box round the origin]
export const SPONSORS = [
  ['FIZZWICK', 'SODA', '#7a1430', '#fff4e8', '#ffb3a0', g => { for (const [x, y, r] of [[-8, 18, 27], [22, -10, 17], [-14, -26, 11], [12, -40, 7]]) { ring(g, x, y, r); g.fill(); } }],
  ['QUILLFEATHER', 'INSURANCE', '#12304a', '#eef5fb', '#8fd0e8', g => { g.beginPath(); g.moveTo(-34, 44); g.quadraticCurveTo(-30, -36, 40, -46); g.quadraticCurveTo(38, 22, -20, 28); g.closePath(); g.fill(); }],
  ['THISTLEDOWN', 'AIRWAYS', '#3b2470', '#f4efff', '#c9a6ff', g => { g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.5; line(g, [0, 34], [Math.sin(a) * 46, 24 - Math.cos(a) * 58]); g.stroke(); } }],
  ['MOONPENNY', 'MATTRESSES', '#1d1f45', '#f3efff', '#ffe08a', g => { g.beginPath(); g.arc(-4, 0, 40, .7, TAU - .7); g.quadraticCurveTo(-8, 0, -4 + 40 * Math.cos(.7), 40 * Math.sin(.7)); g.fill(); }],
  ['OLD BADGER', 'PAINTS', '#101214', '#ffffff', '#e6e6e0', g => { g.fillRect(-36, -40, 16, 80); g.fillRect(-8, -40, 16, 80); g.fillRect(20, -40, 16, 80); }],
  ['BRAMBLETONE', 'MOBILE', '#b4481a', '#fff7ec', '#ffd27a', g => { for (const [x, y] of [[-18, -14], [18, -14], [0, -30], [-10, 12], [14, 12], [2, 32]]) { ring(g, x, y, 15); g.fill(); } }],
  ['GRUMBLEFOOT', 'BOOTS', '#3a2415', '#f7ead6', '#d79a4e', g => { line(g, [-26, -44], [8, -44], [8, 4], [42, 16], [42, 40], [-26, 40]); g.closePath(); g.fill(); }],
  ['TUMBLEDOWN', 'TIRES', '#17181b', '#f6cf2c', '#f6cf2c', g => { g.lineWidth = 19; ring(g, 0, 0, 33); g.stroke(); ring(g, 0, 0, 10); g.fill(); }],
  ['DAPPER WALRUS', 'PIZZA', '#1f5a33', '#fff8e6', '#ffcf57', g => { line(g, [-40, -32], [40, -32], [0, 46]); g.closePath(); g.fill(); g.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[-14, -14], [14, -12], [0, 14]]) { ring(g, x, y, 8); g.fill(); } }],
  ['MARROWBY', 'BANK', '#0d3b36', '#f2f7ee', '#c9b36a', g => { line(g, [-44, -14], [0, -44], [44, -14]); g.closePath(); g.fill(); for (const x of [-32, -7, 18]) g.fillRect(x, -6, 14, 34); g.fillRect(-44, 32, 88, 11); }],
  ['PUDDLEJUMP', 'FERRIES', '#0a5570', '#eefafc', '#7fe0ea', g => { line(g, [-46, 2], [46, 2], [30, 30], [-30, 30]); g.closePath(); g.fill(); g.fillRect(-20, -26, 40, 22); g.fillRect(-46, 38, 92, 7); }],
  ['BOLT & BISCUIT', 'HARDWARE', '#8c1f1f', '#ffffff', '#ffd0a8', g => { line(g, [12, -48], [-28, 8], [-4, 8], [-12, 48], [30, -10], [5, -10]); g.closePath(); g.fill(); }]
];
// four for the boards by the floor and four for those higher up, always the same for a club
export function sponsorsOf(team) { const r = dice(team.id * 53 + 29), l = SPONSORS.map((_, i) => i); for (let i = 0; i < 4; i++) r(); /* the first few throws are much alike from club to club */ for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return [l.slice(0, 4), l.slice(4, 8)].map(q => q.map(i => SPONSORS[i])); }
// one company's stretch of board, w x h at x. sheet: makes an empty picture to draw the mark on
export function paintSponsor(g, [name, trade, board, ink, accent, mark], x, w, h, sheet) {
  g.fillStyle = board; g.fillRect(x, 0, w + 1, h); const size = Math.round(h * .74), pic = sheet(size, size, c => { c.translate(size / 2, size / 2); c.scale(size / 100, size / 100); c.fillStyle = c.strokeStyle = accent; mark(c); }), wide = w - size - h * .42, left = x + size + h * .27; g.drawImage(pic, x + h * .12, h * .13);
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `${Math.round(h * .56)}px Anton, Impact, sans-serif`; g.fillText(name, left, h * .40, wide); g.fillStyle = accent; g.font = `700 ${Math.round(h * .27)}px "Saira Extra Condensed", sans-serif`; g.fillText(trade.split('').join('\u200a'), left, h * .82, wide);
}
