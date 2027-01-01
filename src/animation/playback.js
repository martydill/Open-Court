// One cubic Hermite curve per recorded interval. Estimate a key's velocity
// from its two neighbours so playback enters and leaves it at the same speed,
// even when the recording skipped a frame. Reuse the weights for every bone.
// At either end repeat the nearest sample and give the missing interval zero time.
export function playback(u, before = 1, span = 1, after = 1) {
  const v = u * u * (3 - 2 * u);
  const left = u * (1 - u) ** 2 * span / (before + span);
  const right = u * u * (1 - u) * span / (span + after);
  // Keep the ball inside the measured range at a bounce. Limit each
  // tangent using both adjacent slopes so it still matches at the key.
  const limit = (x, y, h, k) => x * y <= 0 ? 0 :
    Math.sign(x) * Math.min(Math.abs(x + y), 3 * (h + k) * Math.min(Math.abs(x / h), Math.abs(y / k)));
  return (prev, a, b, next, bounded = false) => {
    const d = b - a;
    const m = bounded && before ? limit(a - prev, d, before, span) : b - prev;
    const n = bounded && after ? limit(d, next - b, span, after) : next - a;
    return a + d * v + m * left - n * right;
  };
}
