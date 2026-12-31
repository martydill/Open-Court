import { test } from 'node:test';
import assert from 'node:assert/strict';
import { el } from '../page.js';

// As on a real mode switch, pick the league before the roster loads.
location.search = '?mode=women';
const { Showcase } = await import('../../src/broadcast/showcase.js');
const { game } = await import('../helpers.js');
const { loadChoice } = await import('../../src/app/settings.js');
const { Vector3 } = await import('three');

test('the women’s menu frames the selected starter and keeps her teammates to either side', () => {
  const G = game(), cam = { p: new Vector3(), t: new Vector3() };
  const director = { cam, camera: {}, shallow() {} };
  const show = new Showcase({ G, squad: { feature() {} }, director, teams: G.T, choice: loadChoice(true), stage: { house() {}, spotlight() {} }, markers: { hide() {} } });
  show.pose();
  const star = show.star, head = star.rig.bone('Head', [0, 0, 0]);
  assert.equal(G.T[0].nick, 'Breakers');
  const starters = G.T[0].roster.slice(0, 5);
  assert.deepEqual(G.team(0).map(p => p.pl), starters);
  assert.equal(star.pl, starters.reduce((a, b) => b.ovr > a.ovr ? b : a));
  assert.equal(el('heA').textContent, `${star.pl.first} ${star.pl.name}`);
  for (const aspect of [.46, 1.78]) {
    director.tall = aspect < 1;
    director.camera.aspect = aspect;
    for (const t of [0, 7.5, 22.5]) {
      show.t = t;
      show.aim();
      assert.ok(Math.abs(cam.p.y - head[1]) < .15, 'at head height');
      const angle = Math.atan2(cam.p.x - star.x, cam.p.z - star.z);
      const sides = G.team(0).filter(p => p !== star).map(p => (p.x - star.x) * Math.cos(angle) - (p.z - star.z) * Math.sin(angle));
      assert.equal(sides.filter(x => x < -.30).length, 2);
      assert.equal(sides.filter(x => x > .30).length, 2);
    }
  }
});
