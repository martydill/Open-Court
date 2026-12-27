// A school gym: yellowed blocks, a stage with a curtain at one end, bleachers pulled out along one side and more lines on the floor than anybody needs.
import * as THREE from 'three';
import { dice } from '../../math.js';
import { SCHOOL } from '../../art/groundcourts.js';
import { hungBasket, sideBasket } from './baskets.js';
import { pennant, steelRoof, windows } from './gym.js';
import { bar, block, blocks, corners, doors, glow, lamps, pads, picture, rack } from './site.js';
const W = -11.6, E = 15.4, Z = 18.8, H = 8.2, S = 56, MID = (W + E) / 2, WIDE = E - W;
export function buildSchool(site) {
  const { main, trim, name, nick, font } = SCHOOL, FONT = `"${font}", Anton, serif`, R = dice(67); site.lay(); site.hoop = hungBasket(site.rimZ, { high: H, pad: main });
  const brick = (c, w, h) => { blocks(c, w, h, S, R, '#dccfa9'); c.globalAlpha = .92; c.fillStyle = main; c.fillRect(0, h - 1.7 * S, w, 1.7 * S); c.globalAlpha = 1; c.fillStyle = trim; c.fillRect(0, h - 1.82 * S, w, .12 * S); c.textAlign = 'center'; c.textBaseline = 'middle'; };
  // ---- the end we look at: pads, the school's name and the scoreboard
  site.wall(WIDE, H, glow(picture(WIDE * S, H * S, (c, w, h) => {
    const X = x => (E - x) * S, Y = m => h - m * S; brick(c, w, h); pads(c, E - 6.4, E + 6.4, h, S, main); c.fillStyle = main; c.font = `${.92 * S}px ${FONT}`; c.fillText(`HOME OF THE ${nick}`, X(0), Y(6.95), 13 * S); doors(c, X(-8), h, S, '#8b5a33'); doors(c, X(13.2), h, S, '#8b5a33');
    const x = X(8.6), y = Y(6.3); c.fillStyle = '#11151c'; c.fillRect(x - 2 * S, y, 4 * S, 2.1 * S); c.strokeStyle = '#d9dcdc'; c.lineWidth = 5; c.strokeRect(x - 2 * S, y, 4 * S, 2.1 * S); c.fillStyle = '#f4f4f0'; c.font = `${.24 * S}px Anton, sans-serif`; for (const [t, d] of [['HOME', -1.35], ['VISITOR', 1.35]]) c.fillText(t, x + d * S, y + .28 * S); c.fillText('PERIOD', x, y + 1.28 * S); c.fillStyle = '#ff4a1c'; c.font = `${.72 * S}px "Saira Extra Condensed", Anton, sans-serif`; c.fillText('00', x - 1.35 * S, y + .95 * S); c.fillText('00', x + 1.35 * S, y + .95 * S); c.fillStyle = '#ffb62e'; c.fillText('0:00', x, y + .72 * S); c.fillText('1', x, y + 1.72 * S); corners(c, w, h);
  }), .84), MID, H / 2, Z, Math.PI);
  // ---- the other end: a stage behind a curtain
  site.wall(WIDE, H, glow(picture(WIDE * S, H * S, (c, w, h) => {
    const X = x => (x - W) * S, Y = m => h - m * S; brick(c, w, h); c.fillStyle = '#5a3a22'; c.fillRect(X(-7.4), Y(6.6), 14.8 * S, 6.6 * S); for (let x = X(-7); x < X(7); x++) { const u = (x - X(-7)) / S, v = .62 + .28 * Math.sin(u * 9) + .10 * Math.sin(u * 23 + 1); c.fillStyle = `rgb(${132 * v},${20 * v},${34 * v})`; c.fillRect(x, Y(6.2), 1, 5.1 * S); } for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#7c1426' : '#8f1a2e'; c.beginPath(); c.ellipse(X(-6.2 + i * 1.55), Y(6.2), .82 * S, .85 * S, 0, 0, Math.PI); c.fill(); } c.strokeStyle = trim; c.lineWidth = 5; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(X(-6.2 + i * 1.55), Y(6.2), .82 * S, .85 * S, 0, 0, Math.PI); c.stroke(); }
    for (let i = 0; i < 24; i++) { c.fillStyle = ['#a9743f', '#b98149', '#9c6a38'][i % 3]; c.fillRect(X(-7.4) + i * 14.8 * S / 24, Y(1.1), 14.8 * S / 24 - 1, 1.1 * S); } c.fillStyle = main; c.font = `${.62 * S}px ${FONT}`; c.fillText(name, X(0), Y(7.2), 12 * S); doors(c, X(9), h, S, '#8b5a33'); corners(c, w, h);
  }), .80), MID, H / 2, -Z, 0);
  // ---- the sides: banners and a board of records under the windows
  const side = far => picture(2 * Z * S, H * S, (c, w, h) => {
    const Y = m => h - m * S, T = [['DISTRICT', '1988'], ['REGION', '1996'], ['DISTRICT', '2004'], ['DISTRICT', '2011'], ['STATE', '2012'], ['REGION', '2023']]; brick(c, w, h); T.forEach(([a, b], i) => pennant(c, w * (i + .5) / 6, Y(far ? 5.6 : 4.4), S, i % 2 ? '#c8962a' : main, a, b, FONT));
    if (!far) { const x = w / 2 - 1.6 * S, y = Y(4.5); c.fillStyle = main; c.fillRect(x, y, 3.2 * S, 2.1 * S); c.fillStyle = trim; c.font = `${.26 * S}px ${FONT}`; c.fillText('SCHOOL RECORDS', x + 1.6 * S, y + .24 * S); c.fillStyle = '#f3ead4'; for (let i = 0; i < 6; i++) { c.fillRect(x + .2 * S, y + (.55 + i * .25) * S, (1 + R() * .5) * S, .08 * S); c.fillRect(x + 2.1 * S, y + (.55 + i * .25) * S, .35 * S, .08 * S); c.fillRect(x + 2.65 * S, y + (.55 + i * .25) * S, .3 * S, .08 * S); } } corners(c, w, h);
  }); site.wall(2 * Z, H, glow(side(false), .88), W, H / 2, 0, Math.PI / 2); site.wall(2 * Z, H, glow(side(true), .72), E, H / 2, 0, -Math.PI / 2);
  const pane = windows(); for (let i = 0; i < 6; i++) { site.wall(4.4, 1.7, glow(pane, 2.0), W + .03, 6.8, (i - 2.5) * 5.9, Math.PI / 2); site.wall(4.4, 1.7, glow(pane, 2.6), E - .03, 6.9, (i - 2.5) * 5.9, -Math.PI / 2); }
  steelRoof(site, WIDE / 2, Z, H, 11, .62, MID); const at = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) at.push([-8 + j * 6.2, H - .62, (i - 2.5) * 5.9]); for (const o of lamps(site, at, new THREE.CylinderGeometry(.18, .42, .26, 18, 1, true), new THREE.CircleGeometry(.39, 18).rotateX(Math.PI / 2).translate(0, -.12, 0), 12, [1, .90, .70])) site.hide(o, 'y', 1, H - 1);
  // ---- bleachers: six rows, with an aisle twice along the way
  const l = [], rows = 6; for (let i = 0; i < rows; i++) for (const [a, b] of [[-13, -4.8], [-4, 4], [4.8, 13]]) { const x = 10.75 + i * .74, y = .42 + i * .36, m = (a + b) / 2, n = b - a; l.push(block(.30, .045, n, x, y, m, '#c98d4a'), block(.03, .16, n, x - .13, y - .10, m, '#8a5a2b'), block(.48, .04, n, x + .38, y - .06, m, '#9a6a37'), block(.03, .28, n, x + .15, y - .22, m, '#2c2119')); } for (const z of [-13, -4.8, -4, 4, 4.8, 13]) for (let i = 0; i < rows; i++) l.push(block(.06, .42 + i * .36, .05, 10.8 + i * .74, (.42 + i * .36) / 2, z, '#4a4f52')); for (const z of [-13.05, 13.05]) l.push(bar([10.8, 1.3, z], [14.5, 3.2, z], .022, '#6a6f72'), bar([14.5, 2.2, z], [14.5, 3.2, z], .022, '#6a6f72'), bar([10.8, .4, z], [10.8, 1.3, z], .022, '#6a6f72')); site.hide(site.solid(l), 'x', 1, 9.4);
  // ---- baskets for the smaller children, balls, and mats leaning on the wall
  site.solid([-7.2, 7.2].flatMap(z => sideBasket(W, z, main)), { shadow: false }); rack(site, -10.8, 11.5, R); const mats = []; for (let i = 0; i < 5; i++) mats.push(block(.09, 1.5, 2.6, -11.42 + i * .1, .76, -12, i % 2 ? '#24487f' : '#2b5596')); site.hide(site.solid(mats), 'x', -1, 10.4);
}
