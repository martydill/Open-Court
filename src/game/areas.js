// The parts of the floor a shot can come from, as a shot chart has them.
// A place on a chart is [x, o] in metres from the middle of the hoop: x to the right as you look at it from the middle of the court, o out from it, towards you.
import { LANE } from './court.js';
export const AREAS = ['At the rim', 'In the paint', 'Left mid-range', 'Middle mid-range', 'Right mid-range', 'Left corner three', 'Left wing three', 'Top three', 'Right wing three', 'Right corner three'];
export const FIRST3 = 5; // the threes start here
export const CLOSE = 1.5, ARC = 7.22, SIDE = 6.69, CORNER = 2.75; // how far out the rim's own area goes; the three-point line: its radius, how far from the middle it runs along the sides, and how far out it starts to bend
export const ELBOW = Math.atan2(LANE.x, LANE.o), TOP = .385; // how far to each side of straight out the middle goes, in radians: inside the line, and beyond it
// which of them a shot from here belongs to. three: it was worth three points
export function areaOf(x, o, three) {
  const a = Math.atan2(Math.abs(x), o), right = x > 0; if (three) return o < CORNER && a > TOP ? right ? 9 : 5 : a < TOP ? 7 : right ? 8 : 6;
  if (Math.hypot(x, o) < CLOSE) return 0; if (Math.abs(x) < LANE.x && o < LANE.o) return 1; return a < ELBOW ? 3 : right ? 4 : 2;
}
// how far from the hoop it was, in feet
export const feet = s => Math.round(Math.hypot(s.x, s.o) * 3.281);
// Made and taken in every area, one after the other: [made at the rim, taken at the rim, made in the paint, ...]
export const none = () => AREAS.flatMap(() => [0, 0]);
export const count = (z, a, made) => { z[a * 2] += made ? 1 : 0; z[a * 2 + 1]++; return z; };
export const tally = shots => shots.reduce((z, s) => count(z, areaOf(s.x, s.o, s.pts === 3), s.made), none());
export const plus = (z, y) => { for (let i = 0; i < z.length; i++) z[i] += y[i]; return z; };
