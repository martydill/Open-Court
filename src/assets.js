// Fetches the data and pictures, and moves the loading bar as they arrive.
import * as THREE from 'three';
import { $ } from './dom.js';
import { WOMEN } from './mode.js';
import { clamp } from './math.js';
import { portraits } from './venue/expressions.js';
import { fanData } from './venue/fans.js';
const TOTAL = Math.min(screen.width, screen.height) < 600 ? 7.4e6 : 9.6e6; let got = 0; // phones do without the close-up faces
function progress(n) { got += n; const b = $('bar'); if (b) b.style.transform = `scaleX(${clamp(got / TOTAL, 0, 1)})`; }
// The website bundles the code and serves gzipped JSON files. The single page embeds data: URLs.
async function download(u) {
  const url = import.meta.gzipJSON && u.endsWith('.json') ? u + '.gz' : document.getElementById(u)?.textContent ?? u;
  const r = await fetch(url);
  if (!r.ok) throw new Error(u + ' ' + r.status);
  // Count the unpacked bytes for the loading bar, just as when serving the source files.
  const packed = url.endsWith('.json.gz') || url.startsWith('data:application/gzip;');
  const data = packed ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : r;
  const b = await data.arrayBuffer(); progress(b.byteLength); return b;
}
// Coaches and courtside staff reuse a small set of files. Share decoded images and models. Each figure owns its textures.
const staff = new Map();
function shared(u, load) {
  if (!u.startsWith('assets/coaches/')) return load(u);
  if (!staff.has(u)) staff.set(u, load(u).catch(e => { staff.delete(u); throw e; }));
  return staff.get(u);
}
async function readJSON(u) { return JSON.parse(new TextDecoder().decode(await download(u))); }
export const json = u => shared(u, readJSON);
async function readImage(u) {
  const blob = new Blob([await download(u)], { type: u.endsWith('webp') ? 'image/webp' : 'image/jpeg' });
  const url = URL.createObjectURL(blob), image = new Image();
  try {
    await new Promise((ok, no) => { image.onload = ok; image.onerror = no; image.src = url; });
  } finally {
    URL.revokeObjectURL(url);
  }
  return image;
}
export async function tex(u, srgb) {
  const t = new THREE.Texture(await shared(u, readImage));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// everything the first picture needs. pack: motion clips, player geometry and face shapes; tx: surface textures by name.
export async function loadAssets() {
  const plain = ['head_normal', 'body_normal', 'shoe_normal'], names = [...plain, 'wood', 'body_color', 'body_light', 'shoe_color'], tx = {};
  // The expression tracks, vertex indices and body tints are shared.
  // Only the neutral head shapes differ between rosters.
  const [game, moves, faces, women, people, fansT, crowd, portraitsT, ...T] = await Promise.all([json('assets/data/game.json'), json('assets/data/moves.json'), json('assets/data/faces.json'), WOMEN && json('assets/data/women.json'), json('assets/crowd/fans.json'), tex('assets/crowd/fans.webp', 1), tex('assets/crowd/crowd.webp', 1), portraits(tex).catch(() => null), ...names.map(n => tex(`assets/textures/${n}.jpg`, !plain.includes(n)))]);
  if (women) Object.assign(faces, women);
  names.forEach((n, i) => { tx[n] = T[i]; }); return { pack: { ...game, moves, faces }, tx, crowd, fans: fanData(people, fansT, portraitsT) };
}
// the two lettering fonts painted on canvases; give up after a while and use a fallback
export const loadFonts = () => document.fonts ? Promise.race([Promise.all([document.fonts.load('80px Anton'), document.fonts.load('700 80px "Saira Extra Condensed"')]).catch(() => { }), new Promise(r => setTimeout(r, 2500))]) : null;
