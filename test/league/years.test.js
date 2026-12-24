// Years go by and the league is still itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { league, year, sum } from './helpers.js';

test('the league stays in balance over the years', () => {
  const L = league(31), { s } = L, best = () => Math.max(...L.people.all.filter(p => p.tid >= 0).map(p => p.ovr)), first = L.draft.level(), champs = new Set(); s.settings.gm = true; for (let i = 0; i < 6; i++) { if (s.fired) L.takeOver(L.owner.offers()[0]); year(L); champs.add(s.history.at(-1).champ); const pay = s.teams.map(t => L.contracts.payroll(t.id) / s.cap).sort((a, b) => a - b); assert.ok(pay[15] > .9 && pay[15] < 1.25, `middle payroll ${pay[15]}`); assert.ok(best() > 88 && best() < 98, `best man ${best()}`); assert.ok(Math.abs(L.draft.level() - first) < 3, `level ${first} to ${L.draft.level()}`); assert.ok(L.people.all.length < 720); }
  assert.ok(champs.size > 1); assert.ok(JSON.stringify(s).length < 2.6e6); assert.ok(sum(L.people.all, p => p.hist.length) > 1000);
});
