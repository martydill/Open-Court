// The final shader samples the flat image at p * (1 + bend * |p|²).
export const CRT_BEND = .042;

// Invert the radial mapping for taps and the shot meter in clip space.
// With p = scale * source, solve scale + k * scale³ = 1 by Newton's method.
export function tubeScale(x, y) {
  const k = CRT_BEND * (x * x + y * y);
  let scale = 1;
  for (let i = 0; i < 2; i++) {
    const t = k * scale * scale;
    scale = (1 + 2 * t * scale) / (1 + 3 * t);
  }
  return scale;
}
