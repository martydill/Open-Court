// Grows the trees and bushes of the courts outside with EZ-Tree (github.com/dgreenheck/ez-tree, MIT) and writes assets/outside/trees.json.
// Neither EZ-Tree nor three.js is kept in the repository: node scripts/trees.js <folder whose node_modules has @dgreenheck/ez-tree and three>
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..'), from = resolve(process.argv[2] || '.');
globalThis.self = globalThis; globalThis.document = { createElementNS: () => ({ addEventListener() { }, removeEventListener() { }, style: {} }) }; // it asks for its pictures, which we don't need here
const { Tree } = await import(pathToFileURL(join(from, 'node_modules/@dgreenheck/ez-tree/build/ez-tree.es.js')));
// name: preset, seed, height in metres, share of the leaves kept, how much bigger those are then, how many sides and rings a branch has
const GROW = {
  oak: ['Oak Medium', 11, 9.5, .95, 1.22, .55], ash: ['Ash Medium', 5, 11, .9, 1.25, .5], linden: ['Oak Small', 27, 7.2, 1, 1.05, .8], young: ['Ash Small', 9, 6, .8, 1.1, .7],
  bush: ['Bush 1', 3, 1.7, .6, 1.5, .2], shrub: ['Bush 2', 8, 1.5, 1, 1.4, .3]
};
const pack = (a, T) => Buffer.from(new T(a).buffer).toString('base64'), out = {};
for (const [name, [preset, seed, tall, keep, grown, fine]] of Object.entries(GROW)) {
  const t = new Tree(); t.loadPreset(preset); const o = t.options; o.seed = seed * 1000 + 7; for (const k in o.branch.sections) { o.branch.sections[k] = Math.max(3, Math.round(o.branch.sections[k] * fine)); o.branch.segments[k] = Math.max(3, Math.round(o.branch.segments[k] * fine)); } t.generate();
  const part = (g, leaves) => {
    let { position: P, normal: N, uv: U } = g.attributes, I = [...g.index.array]; if (leaves) { // each leaf is two quads, four triangles
      const all = []; let r = seed * 7919 % 2147483647; const dice = () => (r = r * 48271 % 2147483647) / 2147483647; for (let i = 0; i < I.length; i += 12) if (dice() < keep) all.push(...I.slice(i, i + 12)); I = all; }
    const seen = new Map(), order = []; I = I.map(i => { if (!seen.has(i)) { seen.set(i, order.length); order.push(i); } return seen.get(i); }); return { P: order.flatMap(i => [P.getX(i), P.getY(i), P.getZ(i)]), N: order.flatMap(i => [N.getX(i), N.getY(i), N.getZ(i)]), U: order.flatMap(i => [U.getX(i), U.getY(i)]), I };
  };
  const bark = part(t.branchesMesh.geometry), leaf = part(t.leavesMesh.geometry, true); let top = 0; for (let i = 1; i < leaf.P.length; i += 3) top = Math.max(top, leaf.P[i]); const k = tall / top; for (const g of [bark, leaf]) g.P = g.P.map(v => v * k);
  // a leaf left standing in for one that went is a little bigger: it grows about the middle of its two quads
  for (let i = 0; i < leaf.P.length; i += 24) for (let a = 0; a < 3; a++) { let m = 0; for (let j = 0; j < 8; j++) m += leaf.P[i + j * 3 + a] / 8; for (let j = 0; j < 8; j++) leaf.P[i + j * 3 + a] = m + (leaf.P[i + j * 3 + a] - m) * grown; }
  let far = 0; for (const g of [bark, leaf]) for (const v of g.P) far = Math.max(far, Math.abs(v)); let wrap = 1; for (const v of bark.U) wrap = Math.max(wrap, Math.abs(v)); // whole numbers from here on
  const s = g => ({ p: pack(g.P.map(v => Math.round(v / far * 32767)), Int16Array), n: pack(g.N.map(v => Math.round(v * 127)), Int8Array), u: pack(g.U.map(v => Math.round(v / (g === bark ? wrap : 1) * 32767)), Int16Array), i: pack(g.I, Uint16Array) }); for (const g of [bark, leaf]) if (g.P.length / 3 > 65535) throw new Error(`${name} has too many corners`);
  out[name] = { size: far, wrap, tall, bark: s(bark), leaf: s(leaf) }; console.log(name, 'bark', bark.I.length / 3, 'leaves', leaf.I.length / 3);
}
mkdirSync(join(root, 'assets/outside'), { recursive: true }); writeFileSync(join(root, 'assets/outside/trees.json'), JSON.stringify(out));
