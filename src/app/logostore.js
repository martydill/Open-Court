// The pictures the user has given clubs as logos. They are kept in his browser's database, each as { id, url }: the url holds the whole picture, and the id is worked out from it.
// A club only has the id, in `logo`. What is needed to draw one is in `pictures` in art/logos.js.
import { pictures } from '../art/logos.js';
import { TEAMS } from '../game/league.js';
import { digest } from '../math.js';
import { database } from './database.js';
import { tr } from '../i18n.js';
const run = database('opencourt-logos', 'logos', 'looseball-logos'), SIDE = 512, SMALL = 200e3, HUGE = 12e6, ASIS = ['image/png', 'image/webp', 'image/jpeg', 'image/gif']; // SIDE: the longest side of a picture we make, in pixels. SMALL: one with a shorter address than this is kept as it came
let kept = null, busy = Promise.resolve(); // kept: ids in the database, or null when we couldn't look
const decode = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(tr('That is not a picture this browser can show.'))); i.src = src; });
const text = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
const used = () => new Set(TEAMS.map(t => t.logo).filter(Boolean));
async function shrink(blob) {
  const src = URL.createObjectURL(blob); try {
    const i = await decode(src), svg = /svg/.test(blob.type), w = i.naturalWidth || SIDE, h = i.naturalHeight || SIDE, k = svg ? SIDE / Math.max(w, h) : Math.min(1, SIDE / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .92);
  } finally { URL.revokeObjectURL(src); }
}
export const logos = {
  // Read what the clubs need. The game doesn't wait long for it: a club whose picture isn't there shows its emblem
  load() {
    const all = run('readonly', s => s.getAll()).then(async l => { kept = new Set(l.map(r => r.id)); const want = used(); await Promise.all(l.filter(r => want.has(r.id)).map(async r => { try { pictures.set(r.id, { url: r.url, image: await decode(r.url) }); } catch (e) { console.warn(e); } })); }).catch(e => console.warn(e)); return Promise.race([all, new Promise(r => setTimeout(r, 2500))]);
  },
  // a picture from a file or the net, ready to be drawn. Returns its id; it is only kept once a club has it and keep() is called
  async take(blob) {
    if (blob.size > HUGE) throw new Error(tr('That picture is too big.')); const { type, size } = blob; let url = ASIS.includes(type) && size < SMALL * .7 ? await text(blob) : null, image = url && await decode(url); if (!image || Math.max(image.naturalWidth, image.naturalHeight) > SIDE) { url = await shrink(blob); image = await decode(url); } const id = digest(url); pictures.set(id, { url, image }); return id;
  },
  // the same for an address: https, or a picture written out in full
  async fetch(url) { const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(String(r.status)); return this.take(await r.blob()); },
  url: id => pictures.get(id)?.url || null,
  // Make the database match the clubs. Fails when the browser won't keep them
  keep() {
    return busy = busy.catch(() => { }).then(async () => { const want = used(), add = [...want].filter(id => pictures.has(id) && !kept?.has(id)), old = kept ? [...kept].filter(id => !want.has(id)) : []; if (!add.length && !old.length) return; await run('readwrite', s => { let r; for (const id of add) r = s.put({ id, url: pictures.get(id).url }); for (const id of old) r = s.delete(id); return r; }); for (const id of add) kept?.add(id); for (const id of old) kept.delete(id); });
  }
};
