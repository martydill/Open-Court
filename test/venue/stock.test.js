import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

const code = s => 'data:text/javascript,' + encodeURIComponent(s);
const requests = [];
let fail;
globalThis.readCourt = async (url, color) => {
  const name = url.split('/').at(-1);
  requests.push(name);
  if (name === fail) throw new Error('offline');
  return { image: { name }, color, clone() { return { ...this }; } };
};
register(code(`export const resolve = (s, c, next) => s.endsWith('/assets.js')
  ? { url: ${JSON.stringify(code('export const tex = globalThis.readCourt, json = tex;'))}, shortCircuit: true }
  : next(s, c);`));
const { NEEDS, stock, stocked } = await import('../../src/venue/practice/open/stock.js');

test('switching courts reuses scenery and images while giving each court its own textures', async () => {
  const park = await stock('park');
  assert.equal(park.tex.radio.color, true);
  assert.equal(park.tex.radio_n.color, false);
  requests.length = 0;
  assert.equal(await stock('park'), park);
  assert.equal(await stock('gym'), park);
  assert.deepEqual(requests, []);
  fail = 'sky_night.webp';
  await assert.rejects(stock('rooftop'), /offline/);
  assert.equal(stocked(), park);
  fail = null;
  requests.length = 0;
  const roof = await stock('rooftop');
  assert.equal(roof.things, park.things);
  assert.equal(roof.trees, park.trees);
  assert.equal(roof.tex.radio.image, park.tex.radio.image);
  assert.notEqual(roof.tex.radio, park.tex.radio);
  assert.ok(!requests.includes('radio.webp') && !requests.some(f => f.endsWith('.json')));
  assert.ok(requests.includes('sky_night.webp'));
  const beach = await stock('beach');
  assert.equal(beach.trees, null);
  assert.equal(beach.things, roof.things);
  assert.ok(!('brick' in beach.tex));
});

test('phones keep the normal maps used by the floor, sand and tree shaders', async () => {
  for (const [id, keep] of Object.entries({ park: ['asphalt', 'bark'], rooftop: ['asphalt', 'bark'], beach: ['concrete', 'palm', 'sand'] })) {
    const { tex } = await stock(id, true);
    for (const name of [...NEEDS[id].surfaces, ...NEEDS[id].things]) assert.ok(tex[name].color);
    assert.deepEqual(Object.keys(tex).filter(k => k.endsWith('_n')).sort(), keep.map(n => n + '_n'));
  }
  const desktop = await stock('beach', false);
  for (const name of [...NEEDS.beach.things, ...NEEDS.beach.surfaces]) assert.equal(desktop.tex[name + '_n'].color, false);
});
