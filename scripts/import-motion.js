// Turns motion capture into clips the game can play: node scripts/import-motion.js <folder of BVH files> [clip ...]
// scripts/motion/clips.json says which seconds of which file each clip is. The result is assets/data/moves.json. Naming clips
// rebuilds only those and keeps the rest as they are, so the other files aren't needed.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { readBvh } from './motion/bvh.js';
import { cut, complaints } from './motion/clip.js';

const root = join(import.meta.dirname, '..'), file = join(root, 'assets/data/moves.json'), json = f => JSON.parse(readFileSync(f, 'utf8'));
const [dir, ...only] = process.argv.slice(2), recipes = json(join(root, 'scripts/motion/clips.json')), rig = json(join(root, 'assets/data/game.json'));
if (!dir) { console.error('usage: node scripts/import-motion.js <folder of BVH files> [clip ...]'); process.exit(2); }
for (const k of only) if (!recipes[k]) { console.error(`${k} is not in scripts/motion/clips.json`); process.exit(2); }

const files = new Map(readdirSync(dir, { recursive: true }).map(f => [basename(f), join(dir, f)])), takes = {}, old = existsSync(file) ? json(file) : {}, out = {}; let bad = 0;
for (const [name, recipe] of Object.entries(recipes)) {
  if (only.length && !only.includes(name)) { if (old[name]) out[name] = old[name]; continue; }
  try {
    if (rig.clips[name]) throw new Error('game.json already has a clip with this name'); const f = files.get(recipe.file); if (!f) throw new Error(`${recipe.file} is not in ${dir}`);
    const { clip, report: r } = cut(takes[f] ||= readBvh(readFileSync(f, 'utf8')), rig, recipe), wrong = complaints(r); out[name] = clip;
    console.log(`${name}: ${r.frames} frames, ${(JSON.stringify(clip).length / 1024).toFixed(0)} KB, feet slide ${r.slide.toFixed(2)} m/s, biggest jump ${r.jump.toFixed(0)}° (${r.where})${clip.ball ? `, ball up to ${r.fast.toFixed(1)} m/s` : ''}`); for (const w of wrong) console.warn(`  check this: ${w}`);
  } catch (e) { bad++; console.error(`${name}: ${e.message}`); }
}
if (bad) { console.error('Nothing written.'); process.exit(1); }
writeFileSync(file, `{\n${Object.entries(out).map(([k, c]) => `${JSON.stringify(k)}: ${JSON.stringify(c)}`).join(',\n')}\n}\n`); // a line for each clip, so a change shows up as one
