// Fetches the data and pictures, and moves the loading bar as they arrive.
import * as THREE from 'three';
import { $ } from './dom.js';
import { clamp } from './math.js';
import { fanData } from './venue/fans.js';
const TOTAL = Math.min(screen.width, screen.height) < 600 ? 7.4e6 : 9.6e6; let got = 0; // phones do without the close-up faces
function progress(n) { got += n; const b = $('bar'); if (b) b.style.transform = `scaleX(${clamp(got / TOTAL, 0, 1)})`; }
// the built page carries its assets as data: URLs, in elements named by path
const source = u => document.getElementById(u)?.textContent ?? u;
async function bytes(u) {
  const url = source(u), r = await fetch(url);
  if (!r.ok) throw new Error(u + ' ' + r.status);
  // Only the single-page build packs JSON as gzip. Count the unpacked bytes in both builds.
  const data = url.startsWith('data:application/gzip;') ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : r;
  const b = await data.arrayBuffer(); progress(b.byteLength); return b;
}
export const json = async u => JSON.parse(new TextDecoder().decode(await bytes(u)));
export async function tex(u, srgb) {
  const b = new Blob([await bytes(u)], { type: u.endsWith('webp') ? 'image/webp' : 'image/jpeg' }), im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(b); }), t = new THREE.Texture(im);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// everything the first picture needs. pack: motion clips, player geometry and face shapes; tx: surface textures by name.
export async function loadAssets() {
  const plain = ['head_normal', 'body_normal', 'shoe_normal'], names = [...plain, 'wood', 'body_color', 'body_light', 'shoe_color'], tx = {};
  const [game, moves, faces, people, fansT, crowd, ...T] = await Promise.all([json('assets/data/game.json'), json('assets/data/moves.json'), json('assets/data/faces.json'), json('assets/crowd/fans.json'), tex('assets/crowd/fans.webp', 1), tex('assets/crowd/crowd.webp', 1), ...names.map(n => tex(`assets/textures/${n}.jpg`, !plain.includes(n)))]);
  names.forEach((n, i) => { tx[n] = T[i]; }); return { pack: { ...game, moves, faces }, tx, crowd, fans: fanData(people, fansT) };
}
// the two lettering fonts painted on canvases; give up after a while and use a fallback
export const loadFonts = () => document.fonts ? Promise.race([Promise.all([document.fonts.load('80px Anton'), document.fonts.load('700 80px "Saira Extra Condensed"')]).catch(() => { }), new Promise(r => setTimeout(r, 2500))]) : null;
