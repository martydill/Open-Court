import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../page.js';
const { Squad } = await import('../../src/render/squad.js');

test('a late phone scan only dresses the current menu starter', async () => {
  const starter = head => ({ id: 0, team: 0, pl: { look: { head } } });
  const first = starter('hero'), next = starter('O2');
  const app = { mode: 'menu', G: { p: [first] }, showcase: { star: first }, teams: [{}], kits: ['home'] };
  const pending = new Map(), scans = [];
  const closeUp = {
    load(head) { const job = Promise.withResolvers(); pending.set(head, job); return job.promise; },
    trim() {}, ready: () => true
  };
  const squad = Object.assign(Object.create(Squad.prototype), {
    app, closeUp, queue: [], faces: { ready: () => true },
    players: [{ dress(pl, team, kit, scan) { scans.push(scan); } }]
  });
  squad.feature(first);
  app.G.p[0] = app.showcase.star = next;
  squad.feature(next);
  pending.get('hero').resolve();
  await Promise.resolve();
  assert.deepEqual(squad.queue, []);
  pending.get('O2').resolve();
  await Promise.resolve();
  assert.deepEqual(squad.queue, [0]);
  squad.dress(squad.queue.shift());
  assert.equal(scans[0], closeUp);
  app.mode = 'play';
  squad.dress(0);
  assert.equal(scans[1], null);
});
