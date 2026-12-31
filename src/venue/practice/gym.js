// The practice gym: brick walls and timber paneling, high windows, wall pads, folded bleachers and a ball rack, all made in code. It has the arena's floor and baskets.
import * as THREE from 'three';
import { dice } from '../../math.js';
import { lum } from '../../game/league.js';
import { blocks, corners, doors, glow, lamps, pads, picture, rack } from './site.js';
const GX = 11.6, GZ = 18.8, GH = 8.6, S = 56; // half the room's width and length, its height, and pixels to a metre on the walls
export const windows = () => picture(256, 192, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#bfe0f7'); q.addColorStop(.6, '#eaf5fb'); q.addColorStop(1, '#fdf6e6'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2f30'; for (let i = 0; i <= 4; i++) c.fillRect(i * w / 4 - 3, 0, 6, h); for (let i = 0; i <= 3; i++) c.fillRect(0, i * h / 3 - 3, w, 6); });
// the underside of a steel roof, and joists across it. They go when the camera is up there
export function steelRoof(site, X, Z, high, n = 9, power = .5, x0 = 0) {
  const deck = picture(64, 512, (c, w, h) => { for (let y = 0; y < h; y++) { const v = 96 + Math.sin(y / h * Math.PI * 40) * 20; c.fillStyle = `rgb(${v},${v - 4},${v - 12})`; c.fillRect(0, y, w, 1); } }), roof = site.wall(2 * X, 2 * Z, glow(deck, power), x0, high, 0); roof.rotation.x = Math.PI / 2;
  const beam = new THREE.InstancedMesh(new THREE.BoxGeometry(2 * X, .34, .16), new THREE.MeshBasicMaterial({ color: 0x3a3f3f }), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(x0, high - .25, (i - (n - 1) / 2) * 2 * Z / (n - .45)); o.updateMatrix(); beam.setMatrixAt(i, o.matrix); } site.hide(site.add(beam), 'y', 1, high - 1);
}
// Varnished boards below the brickwork, with a dark rail and brass pinstripe.
function paneling(c, w, h, R) {
  const top = h - 2.5 * S;
  for (let x = 0; x < w; x += 10) {
    c.fillStyle = `hsl(26 46% ${28 + R() * 11}%)`; c.fillRect(x, top, 10, h - top);
    c.fillStyle = '#422514'; c.fillRect(x, top, 1, h - top);
    c.fillStyle = '#ffdc9050'; c.fillRect(x + 1, top, 1, h - top);
  }
  c.fillStyle = '#42291e'; c.fillRect(0, top - 6, w, 10); c.fillRect(0, h - 6, w, 6);
  c.fillStyle = '#d8a554'; c.fillRect(0, top - 5, w, 2);
}
function clock(c, x, y) {
  c.save(); c.translate(x, y); c.scale(S, S);
  for (const [r, color] of [[.86, '#30231b'], [.79, '#ba9158'], [.74, '#ffedc6']]) {
    c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, 2 * Math.PI); c.fill();
  }
  c.fillStyle = '#28201b';
  for (let i = 0; i < 12; i++) { c.fillRect(-.027, -.69, .054, .14); c.rotate(Math.PI / 6); }
  c.rotate(-1); c.fillRect(-.04, -.43, .08, .46); c.rotate(2); c.fillRect(-.03, -.58, .06, .65);
  c.restore();
}
export function buildGym(site) {
  const { team } = site, TEAL = team.court.paint, ORG = lum(team.col[1]) < .7 ? team.col[1] : team.col[2], FONT = `"${team.kit.font}", Anton, Impact, sans-serif`, R = dice(31);
  const wall = (len, end, side) => picture(len * S, GH * S, (c, w, h) => {
    const Y = m => h - m * S; blocks(c, w, h, S, R, '#a05e43', .36, .16); paneling(c, w, h, R);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (end) {
      pads(c, len / 2 - 6.4, len / 2 + 6.4, h, S, TEAL);
      c.fillStyle = '#ffedc6'; c.shadowColor = '#522b1e'; c.shadowOffsetY = 3;
      c.font = `${1.4 * S}px ${FONT}`; c.fillText(team.city.toUpperCase(), w / 2, Y(5.95), 11 * S);
      c.font = `${.62 * S}px ${FONT}`; c.fillText(team.nick.toUpperCase(), w / 2, Y(4.75), 10 * S);
      c.shadowOffsetY = 0;
      clock(c, w / 2 + side * 7.6 * S, Y(3.95));
      pennant(c, w / 2 - side * 7.6 * S, Y(5.05), S * 1.2, TEAL, 'CITY CUP', '2025', FONT);
      doors(c, w / 2 + 8.6 * S, h, S);
    }
    else { const T = [['CONFERENCE', '2019'], ['CITY CUP', '2021'], ['CONFERENCE', '2024'], ['CITY CUP', '2025']]; T.forEach(([a, b], i) => pennant(c, w / 2 + (i - 1.5) * 7.4 * S, Y(5.05), S, i % 2 ? ORG : TEAL, a, b, FONT)); }
    corners(c, w, h);
  });
  site.wall(2 * GX, GH, glow(wall(2 * GX, 1, 1), .80), 0, GH / 2, GZ, Math.PI); site.wall(2 * GX, GH, glow(wall(2 * GX, 1, -1), .80), 0, GH / 2, -GZ, 0); const side = wall(2 * GZ, 0, 0); site.wall(2 * GZ, GH, glow(side, .70), GX, GH / 2, 0, -Math.PI / 2); site.wall(2 * GZ, GH, glow(side, .88), -GX, GH / 2, 0, Math.PI / 2);
  const pane = windows(); for (let i = 0; i < 7; i++) for (const s of [1, -1]) site.wall(3.5, 2.3, glow(pane, s > 0 ? 2.25 : 1.45), s * (GX - .03), 6.55, (i - 3) * 5.1, -s * Math.PI / 2);
  steelRoof(site, GX, GZ, GH); const at = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) at.push([(j - 1) * 6.4, GH - .75, (i - 2) * 6.6]); for (const o of lamps(site, at, new THREE.CylinderGeometry(.12, .36, .34, 20, 1, true), new THREE.CircleGeometry(.33, 20).rotateX(Math.PI / 2).translate(0, -.16, 0), 17)) site.hide(o, 'y', 1, GH - 1);
  // folded bleachers along one side
  const boards = picture(1024, 160, (c, w, h) => { for (let i = 0; i < 9; i++) { const y = i * h / 9, q = c.createLinearGradient(0, y, 0, y + h / 9); q.addColorStop(0, '#d9a866'); q.addColorStop(.62, '#b98443'); q.addColorStop(.72, '#2a1f14'); q.addColorStop(1, '#17110b'); c.fillStyle = q; c.fillRect(0, y, w, h / 9 + 1); } c.fillStyle = 'rgba(0,0,0,.6)'; for (let i = 0; i <= 5; i++) c.fillRect(i * w / 5 - 2, 0, 4, h); }), dark = new THREE.MeshBasicMaterial({ color: 0x3a3f3f }); const seats = site.mesh(new THREE.BoxGeometry(.85, 2.35, 25), [glow(boards, .7), glow(boards, .7), new THREE.MeshBasicMaterial({ color: 0x6b4c28 }), dark, dark, dark], false); seats.position.set(GX - .43, 1.175, 0); site.hide(seats, 'x', 1, GX - 1);
  rack(site, -10.75, 9.5, R);
}
// a banner with a point at the bottom, hanging from y: two lines of words
export function pennant(c, x, y, S, color, a, b, font) { c.fillStyle = color; c.beginPath(); c.moveTo(x - .8 * S, y); c.lineTo(x + .8 * S, y); c.lineTo(x + .8 * S, y + 1.45 * S); c.lineTo(x, y + 1.75 * S); c.lineTo(x - .8 * S, y + 1.45 * S); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `${.25 * S}px ${font}`; c.fillText(a, x, y + .42 * S, 1.4 * S); c.font = `${.55 * S}px ${font}`; c.fillText(b, x, y + .92 * S); }
