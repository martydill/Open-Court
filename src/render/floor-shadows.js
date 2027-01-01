// Radius in metres. Leave a small margin around patchCourt's squared cutoff of 2.2.
export const BLOB_RADIUS = 1.5;

// Each metre-wide strip holds one bit per shadow caster. The first 32 strips run
// across X and the rest along Z. The outer strips extend beyond the apron.
const strip = v => Math.max(0, Math.min(31, Math.floor(v) + 16));
function mark(bands, start, v, bit) {
  const end = start + strip(v + BLOB_RADIUS);
  for (let j = start + strip(v - BLOB_RADIUS); j <= end; j++) bands[j] |= bit;
}

export function shadowBands(bands, blobs) {
  bands.fill(0);
  for (let i = 0; i < blobs.length; i++) {
    // Ball, ten players (two toes and hips apiece), then three referees.
    const caster = i <= 20 ? Math.ceil(i / 2) : i - 20, bit = 1 << caster;
    mark(bands, 0, blobs[i].x, bit);
    mark(bands, 32, blobs[i].z, bit);
  }
}
