// The court, in metres from centre court: x is left/right, z runs hoop to hoop.
// X and Z are the sidelines and baselines, HZ the hoops, RIM and R the height and radius of the ring, B the radius of the ball.
export const CT = { X: 7.62, Z: 14.325, HZ: 12.725, RIM: 3.048, R: .2286, B: .1195 };
export const LANE = { x: 2.44, o: 4.19 }; // the painted lane: half its width, and how far the free-throw line is in front of the hoop
export const ROW = { x: 8.7, z: 16.4, gap: 1.7 }; // where the scorer's table, the benches and the seats begin, along the sides and at the ends. There are none for `gap` either side of the baskets. Everything beside the court goes by x: the chairs, the coaches, the boards and the stands
export const PRESS = { z: 15.45, from: 2.7, to: 6.3, tall: .95 }; // the photographers sitting on the floor in front of the seats at the ends: where their feet are, how far out from the basket they sit, and how high they reach
export const GRAVITY = 9.81;
export const ARC = { r: 7.22, x: 6.69, o: 2.75 }; // the three-point line: how far from the hoop, and in the corners, closer than `o` to it, how far across
export const EDGE = { foot: .22, stay: .42, ball: .55 }; // how close to a line the middle of a man can be: with his feet still inside it, where everybody stops, and where the computer stops with the ball
// is this place, metres across and out from the hoop, worth three?
export const beyond = (x, o) => o < ARC.o ? Math.abs(x) > ARC.x : Math.hypot(x, o) > ARC.r;
// the same place, but with both feet behind the line
export function behind(x, o, room = .3) { if (o < ARC.o) return [Math.sign(x) * Math.min(Math.max(Math.abs(x), ARC.x + room), CT.X - EDGE.stay), o]; const k = Math.max(1, (ARC.r + room) / Math.hypot(x, o)); return [x * k, o * k]; }
// offensive spots by position: [x, distance out from the hoop], and where to go when the ball is already there
export const SPOTS = [[0, 8.0], [-6.2, 4.4], [7.05, .5], [5.2, 6.2], [-2.7, .6]], ALT = [[-3.6, 7.3], [6.2, 4.4], [-7.05, .5], [2.6, 4.4], [2.7, .6]];
