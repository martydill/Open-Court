// The court, in metres from centre court: x is left/right, z runs hoop to hoop.
// X and Z are the sidelines and baselines, HZ the hoops, RIM and R the height and radius of the ring, B the radius of the ball.
export const CT = { X: 7.62, Z: 14.325, HZ: 12.725, RIM: 3.048, R: .2286, B: .1195 };
export const LANE = { x: 2.44, o: 4.19 }; // the painted lane: half its width, and how far the free-throw line is in front of the hoop
export const ROW = { x: 8.7, z: 16.4, gap: 1.7 }; // where the scorer's table, the benches and the seats begin, along the sides and at the ends. There are none for `gap` either side of the baskets. Everything beside the court goes by x: the chairs, the coaches, the boards and the stands
export const PRESS = { z: 15.45, from: 2.7, to: 6.3, tall: .95 }; // the photographers sitting on the floor in front of the seats at the ends: where their feet are, how far out from the basket they sit, and how high they reach
export const GRAVITY = 9.81;
// offensive spots by position: [x, distance out from the hoop], and where to go when the ball is already there
export const SPOTS = [[0, 8.0], [-6.2, 4.4], [6.75, .5], [5.2, 6.2], [-2.7, .6]], ALT = [[-3.6, 7.3], [6.2, 4.4], [-6.75, .5], [2.6, 4.4], [2.7, .6]];
