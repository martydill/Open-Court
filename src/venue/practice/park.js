// A court in a city park: worn paint on asphalt, chain-link, big trees, benches, and brick houses across the street.
import { dice } from '../../math.js';
import { postBasket } from './baskets.js';
import { bench, city, fence, fronts, sky, trees } from './outside.js';
import { bar, block, picture, tint } from './site.js';
import * as THREE from 'three';
const X = 11.2, Z = 18.8; // the fence
export function buildPark(site) {
  const R = dice(101), sun = [-.46, .82, -.39]; site.lay(); site.hoop = postBasket(site.rimZ, { post: '#4b5559', pad: '#234f43', line: '#c23c22' });
  sky(site, { top: '#2f6fc0', low: '#bfdcf0', ground: '#8f9a86', sun, glare: '#fff0d0', power: 1.35, clouds: .62 });
  // ---- grass with a path round the court, and the street
  const grass = site.wall(190, 190, new THREE.MeshLambertMaterial({ map: picture(1024, 1024, (c, w) => { const k = w / 190, at = m => w / 2 + m * k; c.fillStyle = '#5f7f3e'; c.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${70 + R() * 60},${96 + R() * 60},${40 + R() * 30},.30)`; c.beginPath(); c.arc(R() * w, R() * w, .6 + R() * 5, 0, 7); c.fill(); } c.fillStyle = '#b3ab9b'; c.fillRect(at(-18), at(-26), 36 * k, 52 * k); c.fillStyle = '#6d6e70'; c.fillRect(at(-13), at(-21), 26 * k, 42 * k); c.fillStyle = '#58595c'; for (const z of [44, -56]) c.fillRect(0, at(z), w, 12 * k); c.fillStyle = '#c9c5ba'; for (const z of [41.5, -44]) c.fillRect(0, at(z), w, 2.4 * k); }) }), 0, -.03, 0); grass.rotation.x = -Math.PI / 2;
  fence(site, X, Z, 4.2, { power: 1.1, steel: '#8b9498' });
  // ---- trees: a row close to the fence and more in the park. None stands where the camera goes
  const at = []; for (let i = 0; i < 6; i++) { at.push([-15 + i * 6.1 + R() * 1.4, 25 + R() * 4, 8 + R() * 3]); if (i < 5) at.push([-14 + i * 7 + R(), -25 - R() * 4, 8 + R() * 3]); } for (let i = 0; i < 6; i++) for (const e of [-1, 1]) at.push([e * (19.5 + R() * 4), -19 + i * 7.7 + R() * 2, 8 + R() * 3.4]); if (!site.phone) for (let i = 0; i < 14; i++) { const e = i % 2 ? 1 : -1; at.push([e * (29 + R() * 14), -34 + i * 5 + R() * 3, 9 + R() * 4]); }
  trees(site, at, R, { sun });
  // ---- houses across the street, and towers farther off
  const list = []; for (const e of [1, -1]) for (let i = 0, x = -72; x < 72; i++) { const w = 9 + R() * 9; list.push([x + w / 2, e * (63 + R() * 2), w - .15, 12, 11 + R() * 11, -.1, i % 3]); x += w; } for (const e of [1, -1]) for (let i = 0, z = -50; z < 50; i++) { const w = 10 + R() * 9; list.push([e * (68 + R() * 3), z + w / 2, 12, w - .15, 10 + R() * 10, -.1, (i + 1) % 3]); z += w; } for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2 + R() * .2, r = 82 + R() * 10; list.push([Math.sin(a) * r, Math.cos(a) * r, 8 + R() * 7, 8 + R() * 7, 26 + R() * 34, -.1, 3]); }
  city(site, list, fronts(R, ['#a4604a', '#b99a78', '#8c4f43', '#8fa3b0'], { glass: '#40525e', trim: 'rgba(235,226,208,.55)', brick: true }), { fog: '#a9c6dc', from: 45, to: 120, side: [.62, 1.0, .58, .95] });
  // ---- benches, a bin, a fountain, bags by the fence and the lamps along the path
  const l = [...bench(-10.55, -5, Math.PI / 2), ...bench(-10.55, 5, Math.PI / 2)]; l.push(bar([-10.6, 0, 8], [-10.6, .85, 8], .28, '#2f5a48', 18), bar([-10.6, .85, 8], [-10.6, .9, 8], .30, '#23463a', 18)); for (const [x, z, c] of [[-10.5, -7, '#c4432a'], [-10.45, 3.4, '#22314f'], [-10.6, 6.6, '#2b2d31']]) l.push(tint(new THREE.SphereGeometry(.24, 14, 10).scale(1.5, .8, .9).rotateY(1.2).translate(x, .19, z), c)); site.hide(site.solid(l), 'x', -1, 9.9);
  const posts = []; for (const [x, z] of [[-17, 22], [17, 22], [-17, -22.5], [17, -22.5], [-17.5, 0], [17.5, 0]]) posts.push(bar([x, 0, z], [x, 4.4, z], .06, '#26302e', 10), tint(new THREE.SphereGeometry(.24, 14, 10).translate(x, 4.6, z), '#f3eee0'), block(.3, .4, .3, x, .2, z, '#26302e')); site.solid(posts, { shadow: false });
  // the sign everybody ignores
  const sign = site.wall(1.5, 1, new THREE.MeshLambertMaterial({ map: picture(384, 256, (c, w, h) => { c.fillStyle = '#1f5a3f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f3f1e6'; c.lineWidth = 7; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#f3f1e6'; c.textAlign = 'center'; c.font = '56px Anton, Impact, sans-serif'; c.fillText('HAWTHORN PARK', w / 2, 88, w - 50); c.font = '30px Anton, Impact, sans-serif'; c.fillText('COURT OPEN DAWN TO DUSK', w / 2, 146, w - 50); c.fillText('NO DOGS  NO BIKES', w / 2, 196, w - 50); }) }), 7.6, 2.3, Z - .06, Math.PI); site.hide(sign, 'z', 1, Z);
}
