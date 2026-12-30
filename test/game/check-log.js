// Shared by the long game here and the overtime replay.
import assert from 'node:assert/strict';

// what the lines add up to, by the names in the box score
function added(G) { const n = re => G.log.list.filter(l => re.test(l.txt)).length; return { fgm: n(/ (makes|is given) an? /), fga: n(/ (makes|misses|is given) an? | blocks /), ftm: n(/ makes free throw/), fta: n(/free throw|10 second violation/), reb: n(/ rebound$/), ast: n(/ assists\)$/), stl: n(/ steals the ball/), blk: n(/ blocks /), pf: n(/ foul(, and he is out)?\)$/) }; }
const boxed = G => { const sum = {}; for (const k of ['fgm', 'fga', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'pf']) sum[k] = Object.values(G.bench.box).reduce((n, l) => n + l[k], 0); return sum; };

export function checkLog(G) {
  assert.ok(G.over);
  const l = G.log.list, last = l.at(-1);
  assert.deepEqual(added(G), boxed(G)); assert.match(l[0].txt, /wins the tip/); assert.deepEqual([last.txt, last.score, last.end], ['Final', G.score, true]);
  let per = 1, clock = Infinity, was = [0, 0]; for (const x of l) { assert.ok(!/undefined|null|NaN/.test(x.txt), x.txt); if (x.per !== per) { assert.equal(x.per, per + 1); per = x.per; clock = Infinity; } assert.ok(x.clock <= clock + 1e-9 && x.clock >= 0, `${x.txt} at ${x.clock}`); clock = x.clock; if (!x.score) continue; const up = x.score.map((v, i) => v - was[i]); assert.ok(x.end ? up[0] === 0 && up[1] === 0 : up[x.team] > 0 && up[x.team] < 4 && up[1 - x.team] === 0, x.txt); was = x.score; }
  assert.equal(l.filter(x => x.end).length, G.per);
}
