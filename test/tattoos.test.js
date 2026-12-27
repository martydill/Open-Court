// Who has tattoos, where they are, and what is painted.
import './page.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INKED, TEAMS } from '../src/game/league.js';
import { LIMBS, LONG, PIECES, amount, roman, round, tattoos } from '../src/characters/tattoos.js';
import { SHEET, ink } from '../src/art/ink.js';
const men = TEAMS.flatMap(t => t.roster), wish = (p, k) => ({ ...p, look: { ...p.look, ink: k } }), sleeves = t => LIMBS.filter(l => t.sheets[l]?.ground).length, limbs = t => LIMBS.filter(l => t.sheets[l]);

test('about two men in three have some, and some have whole sleeves', () => {
  const n = k => men.filter(p => amount(p) === k).length / men.length; assert.ok(n('none') > .25 && n('none') < .45, `${n('none')}`); assert.ok(n('few') > .25); assert.ok(n('sleeve') > .08 && n('both') > .05);
});
test('they are always the same, whatever shirt he wears, and nobody else’s', () => {
  const p = men.find(q => amount(q) === 'both'), a = tattoos(p); assert.deepEqual(tattoos({ ...p, key: 'L7' }), a); const all = men.map(tattoos).filter(Boolean).map(t => JSON.stringify(t)); assert.equal(new Set(all).size, all.length);
});
test('what the user sets is what he gets', () => {
  for (const p of men.slice(0, 60)) { assert.equal(tattoos(wish(p, 'none')), null); const few = tattoos(wish(p, 'few')), one = tattoos(wish(p, 'sleeve')), two = tattoos(wish(p, 'both')); assert.equal(sleeves(few), 0); assert.ok(limbs(few).length); assert.equal(sleeves(one), 1); assert.equal(sleeves(two), 2); assert.equal(amount(wish(p, 'lots')), amount(p)); }
});
test('every piece is on the limb it belongs to, and no wider than what can be seen of it', () => {
  for (const p of men) for (const k of INKED) { const t = tattoos(wish(p, k)); if (!t) continue; assert.ok(t.ink > .5 && t.ink <= 1 && Number.isInteger(t.seed) && t.seed > 0); for (const l of limbs(t)) for (const q of t.sheets[l].pieces) { const half = q.h / 2 / LONG[l.slice(0, 3)]; assert.ok(PIECES[q.what], q.what); assert.ok(q.y - half > 0 && q.y + half < 1, `${p.name}: ${q.what} at ${q.y} on ${l}`); assert.ok(q.w > 2 && q.w < round(l, q.y) * .63, `${p.name}: ${q.what} ${q.w} cm`); if (['script', 'date', 'number'].includes(q.what)) assert.ok(q.says); } }
});
test('dates are written as the Romans did', () => { assert.deepEqual([4, 9, 14, 1994, 2016].map(roman), ['IV', 'IX', 'XIV', 'MCMXCIV', 'MMXVI']); });
test('the sheet is dark where there is ink, and is painted only once', () => {
  const real = document.createElement; try {
    document.createElement = t => { const e = real.call(document, t), g = e.getContext('2d'); Object.assign(g, { measureText: s => ({ width: s.length * 20 }), createLinearGradient: () => ({ addColorStop() { } }), createRadialGradient: () => ({ addColorStop() { } }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(55) }) }); return e; };
    const t = tattoos(wish(men[0], 'both')), s = ink(t, .25); assert.deepEqual([s.w, s.h, s.data.length], [SHEET.w / 4, SHEET.h / 4, SHEET.w * SHEET.h / 16]); assert.equal(s.data[9], 200); assert.equal(ink(t, .25), s); assert.notEqual(ink(t, .5), s);
    for (const p of men) for (const k of ['few', 'both']) ink(tattoos(wish(p, k)), .02); // every kind of piece can be painted
  } finally { document.createElement = real; }
});
