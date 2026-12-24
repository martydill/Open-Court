// Small maths shared by the simulation, the animation and the renderer.
export const TAU = Math.PI * 2, hyp = Math.hypot;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
// smoothstep: 0 below a, 1 above b
export const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// an angle brought back into -PI to PI
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Dice that always roll the same way from the same seed: numbers from 0 to 1.
export const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
