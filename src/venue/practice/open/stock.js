// The pictures and shapes the courts outside are made of, fetched when somebody goes there. Those of the last place are kept.
import { json, tex } from '../../../assets.js';
const DIR = 'assets/outside/';
export const NEEDS = {
  park: { sky: 'day', phoneNormals: ['asphalt', 'bark'], surfaces: ['brick', 'brick2', 'plaster', 'asphalt', 'road', 'concrete', 'hex', 'grass', 'path', 'planks', 'tar', 'bark'], leaves: ['oak', 'ash'], things: ['can', 'hydrant', 'picnic', 'cabinet', 'bag', 'lantern', 'radio', 'crate', 'covered', 'weed', 'barrier', 'box'] },
  rooftop: { sky: 'night', phoneNormals: ['asphalt', 'bark'], surfaces: ['brick', 'brick2', 'plaster', 'asphalt', 'road', 'concrete', 'planks', 'tar', 'bark'], leaves: ['ash'], things: ['aircon', 'duct', 'chairs', 'monobloc', 'radio', 'crate', 'planter', 'pot', 'money', 'fern', 'sofa', 'cabinet'] },
  beach: { sky: 'sunset', phoneNormals: ['concrete', 'sand', 'palm'], surfaces: ['plaster', 'asphalt', 'road', 'concrete', 'sand', 'planks', 'tar', 'palm'], leaves: [], things: ['picnic', 'can', 'monobloc', 'radio', 'crate', 'ring', 'pot', 'money', 'fern', 'dune', 'chairs'] }
};
let last = null;
export const stocked = () => last;
export async function stock(id, phone = false) {
  const previous = last;
  if (!NEEDS[id] || previous?.id === id && previous.phone === phone) return previous;
  const { sky, surfaces, leaves, things, phoneNormals } = NEEDS[id];
  // On phones only the playing surface, tree trunks and beach sand use bumps.
  const colors = ['sky_' + sky, ...leaves.map(n => 'leaf_' + n), ...surfaces, ...things];
  const normals = phone ? phoneNormals : [...surfaces, ...things];
  const names = [...colors, ...normals.map(n => n + '_n')];
  // The old court disposes its materials and textures when the new one opens.
  // Share the decoded images, with a separate texture for each court.
  const textures = names.map((name, i) => previous?.tex[name]?.clone() ?? tex(DIR + name + '.webp', i < colors.length));
  const [pictures, shapes, trees] = await Promise.all([
    Promise.all(textures),
    previous?.things ?? json(DIR + 'things.json'),
    leaves.length ? previous?.trees ?? json(DIR + 'trees.json') : null
  ]);
  // A failed transfer leaves the current court available for another attempt.
  last = { id, phone, sky, tex: Object.fromEntries(names.map((n, i) => [n, pictures[i]])), things: shapes, trees };
  return last;
}
