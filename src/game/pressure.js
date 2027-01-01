// Share the visible recoil in inverse proportion to the two listed
// weights. Equal opponents each take one share. Keep both within reach.
import { clamp, sm } from '../math.js';
export function give(p, e) {
  const a = p.pl.lb || 220, b = e.pl.lb || 220;
  return clamp(2 * b / (a + b), .78, 1.22);
}

// On a rebound a second challenger may reach the other hip. Give the
// spare arm its own clearance target without taking the primary hold
// away from either man. Candidates already passed the box-out checks.
export function secondSeal(contacts, pairs) {
  const taken = new Set();
  for (const { p, e, screen, x, z, d, front } of contacts) {
    const pair = pairs.get(p);
    if (!pair || pair.p !== p || pair.screen || screen || pair.second || taken.has(e) || pairs.has(e)) continue;
    const across = (x * Math.cos(p.yaw) - z * Math.sin(p.yaw)) * -pair.side;
    if (across < .13) continue;
    const k = sm(.13, .35, across) * (1 - sm(.68, .93, d)) * sm(.25, .68, -front);
    if (k > 0) { pair.second = { e, k }; taken.add(e); }
  }
}
