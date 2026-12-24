// Records the replays again. Run it only when the game was meant to play differently, and look at the diff.
import { writeFileSync } from 'node:fs';
import { REPLAYS, record, plain, file } from './replay.js';

const out = {}; for (const k in REPLAYS) { out[k] = plain(record(REPLAYS[k])); console.log(`${k}: ${out[k].score.join('-')}, ${out[k].moments.at(-1).t} s`); }
writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
