// The pictures and shapes the courts outside are made of, fetched when somebody goes there. Those of the last place are kept.
import { json, tex } from '../../../assets.js';
const DIR = 'assets/outside/';
export const NEEDS = {
  park: { sky: 'day', surfaces: ['brick', 'brick2', 'plaster', 'asphalt', 'road', 'concrete', 'hex', 'grass', 'path', 'planks', 'tar', 'bark'], leaves: ['oak', 'ash'], things: ['can', 'hydrant', 'picnic', 'cabinet', 'bag', 'lantern', 'radio', 'crate', 'covered', 'weed', 'barrier', 'box'] },
  rooftop: { sky: 'night', surfaces: ['brick', 'brick2', 'plaster', 'asphalt', 'road', 'concrete', 'planks', 'tar', 'bark'], leaves: ['ash'], things: ['aircon', 'duct', 'chairs', 'monobloc', 'radio', 'crate', 'planter', 'pot', 'money', 'fern', 'sofa', 'cabinet'] },
  beach: { sky: 'sunset', surfaces: ['plaster', 'asphalt', 'road', 'concrete', 'sand', 'planks', 'tar', 'palm'], leaves: [], things: ['picnic', 'can', 'monobloc', 'radio', 'crate', 'ring', 'pot', 'money', 'fern', 'dune', 'chairs'] }
};
let last = null; // { id, tex: { name: texture }, things, trees }
export const stocked = () => last;
export async function stock(id) {
  if (!NEEDS[id] || last && last.id === id) return last; const { sky, surfaces, leaves, things } = NEEDS[id], names = [[`sky_${sky}`, 1], ...leaves.map(n => [`leaf_${n}`, 1]), ...[...surfaces, ...things].flatMap(n => [[n, 1], [n + '_n', 0]])];
  const [T, shapes, trees] = await Promise.all([Promise.all(names.map(([n, color]) => tex(`${DIR}${n}.webp`, color))), json(DIR + 'things.json'), leaves.length ? json(DIR + 'trees.json') : null]); last = { id, sky, tex: Object.fromEntries(names.map(([n], i) => [n, T[i]])), things: shapes, trees }; return last;
}
