// Where the club trains: a bright hall with a glass side, long lamps, and a second court behind a curtain of net.
import * as THREE from 'three';
import { dice } from '../../math.js';
import { lum } from '../../game/league.js';
import { logo } from '../../art/logos.js';
import { sideBasket } from './baskets.js';
import { bar, block, corners, doors, glow, lamps, lit, pads, picture, rack } from './site.js';
const W = -11.6, NET = 11.1, E = 28, Z = 18.8, H = 9.4, S = 56, MID = (W + E) / 2, WIDE = E - W; // the glass, the net and the far wall, half the length, the height, pixels to a metre
// A two-storey glass gallery on either side of the video board.
// Paint in metres from the top left of each bay, on the end wall's texture.
function gallery(c, x, top, k, office) {
  c.save(); c.translate(x, top); c.scale(k, k);
  const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const black = '#101b26', steel = '#8195a4';
  rect(0, 0, 6, 2.85, black);
  rect(.07, .08, 5.86, 2.67, office ? '#caab87' : '#567280');
  rect(.07, .08, 5.86, .44, '#374653'); rect(.07, 2.3, 5.86, .45, '#354854');
  for (const u of [1.5, 4.5]) {
    rect(u - 1.07, .31, 2.14, .09, '#efffff');
    if (office) {
      for (let i = 0; i < 14; i++) rect(u - 1.4 + i * .06, .52, .025, 1.78, '#936b4c');
      rect(u - .4, 1.02, .92, .54, black); rect(u, 1.55, .08, .23, steel);
      rect(u - 1, 1.76, 2.1, .1, '#eee4d7');
      for (const dx of [-.9, .93]) rect(u + dx, 1.86, .08, .6, black);
      rect(u - .53, 1.33, .54, .74, '#253545'); rect(u - .3, 2, .08, .47, black);
      rect(u - .58, 2.43, .65, .06, black);
    } else {
      // Squat rack, loaded bar and bench
      for (const dx of [-.76, .68]) {
        rect(u + dx, .58, .09, 1.93, black);
        for (let i = 0; i < 10; i++) rect(u + dx + .025, .75 + i * .14, .035, .04, steel);
        rect(u + dx - .12, 2.48, .33, .06, black);
      }
      rect(u - .76, .58, 1.53, .09, black); rect(u - 1.28, 1.15, 2.56, .065, '#e8faff');
      for (const d of [-1, 1]) {
        rect(u + d * .96 - .09, .83, .18, .72, black);
        rect(u + d * 1.11 - .05, .89, .1, .6, '#20313d');
        rect(u + d * .38, 2.09, .08, .4, steel);
      }
      rect(u - .51, 1.98, 1.12, .15, black);
    }
  }
  const glass = c.createLinearGradient(0, 0, 6, 2.85);
  for (const t of [0, .36, .72]) { glass.addColorStop(t, '#88dbff12'); glass.addColorStop(t + .12, '#c6f2ff55'); glass.addColorStop(t + .13, '#9cdfff19'); }
  rect(.07, .08, 5.86, 2.67, glass);
  for (let i = 1; i < 6; i++) rect(i - .03, 0, .06, 2.8, black);
  rect(0, 2.75, 6, .035, '#bcfaff'); c.restore();
}

export function buildFacility(site) {
  const { team } = site, main = team.court.paint, trim = lum(team.col[1]) < .7 ? team.col[1] : team.col[2], FONT = `"${team.kit.font}", Anton, Impact, sans-serif`, R = dice(53); site.lay();
  // ---- the ends: smooth panels, pads behind the baskets, and the club's name over our court
  const end = side => picture(WIDE * S / 1.25, H * S / 1.25, (c, w, h) => {
    const k = S / 1.25, Y = m => h - m * k, X = x => (side > 0 ? E - x : x - W) * k; c.fillStyle = '#d9dcdd'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(40,50,60,.20)'; for (let x = 0; x < WIDE; x += 2.2) c.fillRect(x * k, 0, 1.5, h); for (const y of [2.6, 5, 7.4]) c.fillRect(0, Y(y), w, 1.5);
    c.fillStyle = main; c.fillRect(0, Y(2.35), w, 2.35 * k); c.fillStyle = trim; c.fillRect(0, Y(2.45), w, .10 * k); for (const x of [0, 19.5]) pads(c, X(x) / k - 6.4, X(x) / k + 6.4, h, k, main); doors(c, X(10.4) - (side > 0 ? 0 : 1.9 * k), h, k, '#3d474d');
    c.textAlign = 'center'; c.textBaseline = 'middle'; const say = (t, x, y, s, color, max) => { c.fillStyle = color; c.font = `${s * k}px ${FONT}`; c.fillText(t, X(x), Y(y), max * k); };
    c.fillStyle = '#202c39'; c.fillRect(X(0) - 11.6 * k, 0, 23.2 * k, Y(2.6));
    for (const d of [-1, 1]) {
      const left = X(d * 8.35) - 3 * k;
      gallery(c, left, Y(8.7), k, true); gallery(c, left, Y(5.6), k, false);
    }
    // Full-width LED strips and a recessed club display above the hoop.
    c.fillStyle = '#acfaff'; for (const y of [2.62, 8.96]) c.fillRect(X(0) - 11.6 * k, Y(y), 23.2 * k, .055 * k);
    c.fillStyle = '#07131f'; c.fillRect(X(0) - 5 * k, Y(8.5), 10 * k, 4.5 * k);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 3 ? '#20506b' : '#58d9ed';
      for (const d of [-1, 1]) c.fillRect(X(d * (.45 + .2 * i)), Y(4.62), .13 * k, .28 * k);
    }
    logo(c, team, X(-side * 3.38), Y(6.85), 2.68 * k);
    say(team.city.toUpperCase(), -side * 1.29, 7.48, .72, '#89ebff', 6);
    say(team.nick.toUpperCase(), -side * 1.29, 6.35, 1.22, '#ffffff', 6);
    for (const d of [-1, 1]) say('01', d * 4.2, 4.5, .82, '#89ebff', 1.4);
    c.fillStyle = '#86ccff18'; for (let y = Y(8.5); y < Y(4); y += 3) c.fillRect(X(0) - 5 * k, y, 10 * k, 1);
    c.fillStyle = main; for (let i = 0; i < 4; i++) { c.globalAlpha = .16 + i * .08; c.beginPath(); c.moveTo(X(14 + i * 2.6), Y(2.45)); c.lineTo(X(17 + i * 2.6), Y(9.4)); c.lineTo(X(18.6 + i * 2.6), Y(9.4)); c.lineTo(X(15.6 + i * 2.6), Y(2.45)); c.fill(); } c.globalAlpha = 1;
    c.fillStyle = '#07131f'; c.fillRect(X(20.3) - 2 * k, Y(6.8), 4 * k, 2.4 * k);
    say('02', 20.3, 5.6, 1.65, '#89ebff', 3);
    corners(c, w, h, .6);
  });
  site.wall(WIDE, H, glow(end(1), .92), MID, H / 2, Z, Math.PI); site.wall(WIDE, H, glow(end(-1), .92), MID, H / 2, -Z, 0);
  // ---- glass from the pads to the roof, with trees and sky behind it
  site.wall(2 * Z, H, glow(picture(2048, 520, (c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#9fc9ec'); q.addColorStop(.55, '#e6f1f6'); q.addColorStop(.72, '#b9cbb0'); q.addColorStop(1, '#8ea183'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const x = R() * w, y = h * (.50 + .30 * R()) + Math.sin(x * .012) * 26, r = 10 + R() * 26; c.fillStyle = `rgba(${92 + R() * 50},${120 + R() * 44},${74 + R() * 30},.34)`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,.15)'); v.addColorStop(1, 'rgba(255,255,255,.35)'); c.fillStyle = v; c.fillRect(0, 0, w, h); c.fillStyle = '#23292d'; for (let i = 0; i <= 17; i++) c.fillRect(i * w / 17 - 4, 0, 8, h); for (const y of [.02, .33, .66]) c.fillRect(0, y * h, w, 7); c.fillStyle = main; c.fillRect(0, h * .885, w, h * .115); c.fillStyle = trim; c.fillRect(0, h * .875, w, 5);
  }), 1.75), W, H / 2, 0, Math.PI / 2);
  // ---- the far wall: a gallery with offices, and the years they won
  site.wall(2 * Z, H, glow(picture(2 * Z * 40, H * 40, (c, w, h) => {
    const Y = m => h - m * 40; c.fillStyle = '#cfd3d5'; c.fillRect(0, 0, w, h); c.fillStyle = main; c.fillRect(0, Y(2.35), w, 2.35 * 40); for (let i = 0; i < 10; i++) { const x = w * (i + .06) / 10; c.fillStyle = R() < .7 ? '#ffe9c4' : '#54636c'; c.fillRect(x, Y(7.6), w * .088, 2.6 * 40); c.fillStyle = 'rgba(30,40,46,.55)'; for (let j = 0; j < 3; j++) { const p = x + R() * w * .07; c.fillRect(p, Y(5.9), 26, .9 * 40); } } c.fillStyle = '#2b3237'; c.fillRect(0, Y(5), w, 8); c.fillRect(0, Y(7.7), w, 5); corners(c, w, h, .5);
  }), .75), E, H / 2, 0, -Math.PI / 2);
  // ---- the second court, on the same boards. Its lines are drawn only as far as anybody sees them
  const far = site.wall(E - 13, 42, new THREE.MeshStandardMaterial({ roughness: .55, map: picture(840, 2352, (c, w, h) => {
    const K = 56, img = site.tex.wood.image, box = (x, y, a, b) => c.strokeRect(w / 2 + x * K, h / 2 + y * K, a * K, b * K); if (img) for (let y = 0; y < h; y += 3.42 * K) for (let x = 0; x < w; x += 3.42 * K) c.drawImage(img, x, y, 3.42 * K + 1, 3.42 * K + 1); else { c.fillStyle = '#d8b07c'; c.fillRect(0, 0, w, h); } c.fillStyle = 'rgba(255,246,228,.30)'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f4f4f0'; c.lineWidth = 3; box(-6.4, -14.3, 12.8, 28.6); box(-6.4, 0, 12.8, 0); c.beginPath(); c.arc(w / 2, h / 2, 1.83 * K, 0, 7); c.stroke(); for (const e of [-1, 1]) { c.fillStyle = main; c.fillRect(w / 2 - 2.44 * K, h / 2 + (e < 0 ? -14.3 : 8.5) * K, 4.88 * K, 5.8 * K); box(-2.44, e < 0 ? -14.3 : 8.5, 4.88, 5.8); c.beginPath(); c.arc(w / 2, h / 2 + e * 12.7 * K, 6 * K, e > 0 ? Math.PI : 0, e > 0 ? 0 : Math.PI); c.stroke(); }
  }) }), (13 + E) / 2, .002, 0); far.rotation.x = -Math.PI / 2;
  site.solid([...[-9, 0, 9].flatMap(z => sideBasket(E, z, main)), ...[-1, 1].flatMap(e => { const l = sideBasket(E, 0, main); for (const g of l) { g.rotateY(e * -Math.PI / 2 + (e < 0 ? 0 : 0)); g.translate(20.3, 0, e * (Z - E) + 0); } return l; })], { shadow: false });
  // Keep the second court visible above the vinyl skirt.
  const skirt = 1.05;
  const net = picture(64, 64, (c, w) => { c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(0, 0, w, w); }, true), mesh = new THREE.PlaneGeometry(2 * Z, H - skirt), U = mesh.attributes.uv; for (let i = 0; i < 4; i++) U.setXY(i, U.getX(i) * 2 * Z / .10, U.getY(i) * (H - skirt) / .10);
  const veil = site.mesh(mesh, new THREE.MeshBasicMaterial({ map: net, transparent: true, opacity: .24, depthWrite: false, color: new THREE.Color(.75, .77, .8) }), false); veil.position.set(NET, (H + skirt) / 2, 0); veil.rotation.y = -Math.PI / 2; veil.renderOrder = 2;
  site.wall(2 * Z, skirt, glow(picture(2048, 58, (c, w, h) => { for (let x = 0; x < w; x++) { const v = .80 + .13 * Math.sin(x * .11) + .07 * Math.sin(x * .29 + 1); c.fillStyle = `rgba(0,0,0,${1 - v})`; c.clearRect(x, 0, 1, h); c.fillStyle = main; c.globalAlpha = 1; c.fillRect(x, 0, 1, h); c.fillStyle = `rgba(0,0,0,${1 - v})`; c.fillRect(x, 0, 1, h); } c.fillStyle = trim; c.fillRect(0, 0, w, 7); c.fillStyle = '#f4f4f1'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `34px ${FONT}`; for (let i = 0; i < 4; i++) c.fillText((i % 2 ? team.nick : team.city).toUpperCase(), w * (i + .5) / 4, h * .54, 420); }), .82), NET, skirt / 2, 0, -Math.PI / 2);
  // ---- roof: dark, with ducts and three long rows of lamps
  const roof = site.wall(WIDE, 2 * Z, lit('#3a3f44'), MID, H, 0); roof.rotation.x = Math.PI / 2; const up = []; for (let i = 0; i < 11; i++) up.push(block(WIDE, .42, .14, MID, H - .3, (i - 5) * 3.5, '#2a2f33')); for (const x of [-9.6, 9.6, 18]) up.push(bar([x, H - .85, -Z], [x, H - .85, Z], .36, '#8d9499', 16)); site.hide(site.flat(up, .8), 'y', 1, H - 1.2);
  const at = []; for (const x of [-6, 0, 6, 15, 23]) for (let i = 0; i < 6; i++) at.push([x, H - .8, (i - 2.5) * 6.1]); for (const o of lamps(site, at, new THREE.BoxGeometry(.30, .10, 5.2), new THREE.PlaneGeometry(.24, 5.1).rotateX(Math.PI / 2).translate(0, -.052, 0), 11, [1, .985, .95])) site.hide(o, 'y', 1, H - 1.2);
  // ---- balls, a table with drinks, and the machine that throws the ball back
  rack(site, -10.75, 9.5, R); rack(site, -10.75, 7.6, R); rack(site, -10.75, -9.5, R); const l = [block(.7, .06, 1.8, -10.8, .74, 0, '#e9ecee'), block(.62, .7, 1.7, -10.8, .36, 0, main)]; for (const z of [-.5, .5]) l.push(bar([-10.8, .77, z], [-10.8, 1.27, z], .19, trim, 18), bar([-10.8, 1.27, z], [-10.8, 1.31, z], .2, '#f2f2ee', 18)); for (let i = 0; i < 10; i++) l.push(bar([-10.55 - (i % 2) * .1, .77, -.2 + (i >> 1) * .1], [-10.55 - (i % 2) * .1, .97, -.2 + (i >> 1) * .1], .035, i % 3 ? '#dfeaf0' : main, 8)); for (let i = 0; i < 5; i++) l.push(block(.42, .05, .3, -10.75, .80 + i * .05, -.02 + .0 * i - .78, '#f6f6f3')); site.hide(site.solid(l), 'x', -1, 10.3);
}
