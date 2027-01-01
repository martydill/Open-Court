// How good the picture is: the steps it can be lowered by when frames come too slowly, and how many pixels each one draws.
// Best first. scale: share of full resolution, mirror: reflection divisor, hair: how much of the players' hair is drawn, shade: whether men who stand close shade each other, ultra: the most pixels the Ultra setting draws, in millions.
// 8.3 is all of a 4K screen. Further down it comes to what everybody else gets, so a card that can't keep up ends in the same place with the setting on or off.
const USUAL = 2.4, PHONE = 1.5;
export const LEVELS = [[1, 2, 1, 1, 8.3], [.85, 2, 1, 1, 8.3], [.85, 3, .75, 1, 6], [.7, 3, .75, 1, 5], [.6, 4, .6, 0, 4], [.5, 4, .5, 0, 3], [.42, 5, .4, 0, USUAL]].map(([scale, mirror, hair, shade, ultra]) => ({ scale, mirror, hair, shade, ultra }));
// the size to draw at, for a window of w by h with `ratio` screen pixels to each of its own
export function drawSize(w, h, ratio, { scale, ultra }, { phone = false, ultra: on = false } = {}) {
  const most = (on ? ultra : phone ? PHONE : USUAL) * 1e6, k = Math.min(ratio || 1, 2, Math.sqrt(most / (w * h))) * scale; return [w, h].map(n => Math.max(64, Math.round(n * k)));
}
// Motion blur: how much of the time since the last frame the shutter is open, for frames dt seconds apart. The blur is as long at 30 frames a second as at 144. 0: no blur, because the clock stood still or jumped.
const OPEN = 1 / 100;
export const shutter = dt => dt > 1e-4 && dt < .2 ? Math.min(OPEN / dt, 2) : 0;

// Keep the two best levels intact. A device offering only 4 samples keeps them through medium.
export function effects(level, phone, twoSamples) {
  const high = level < 2, low = level >= 4;
  return {
    samples: low ? 0 : high || !twoSamples ? 4 : 2,
    shadow: low ? 1024 : high && !phone ? 2048 : 1536,
    bloom: high ? 6 : low ? 3 : 4,
    led: high,
    // Medium merges the individual ceiling lights into wide reflections.
    sheen: high ? 1 : low ? 0 : .6,
    // Near-reflection samples also select the hardwood shader's detail tier.
    hardwood: high ? 7 : low ? 1 : 3,
    taps: high ? 42 : low ? 12 : 24
  };
}
// Low hardwood uses the venue lighting alone. Outdoor paint still reads uSoft.
export const liveReflection = (hardwood, open, shine) => shine > 0 && (open || hardwood > 1);

// The first (vertical) pass must also cover the horizontal pass's nine steps on each side.
// Both need room for the floor's ripple and for linear filtering at either edge.
export function spreadBox([x0, y0, x1, y1], w, h, step = 0) {
  const dx = Math.ceil(.002 * w + 9 * step * h) + 2, dy = Math.ceil(.002 * h) + 2;
  const x = Math.max(0, Math.floor(x0 * w) - dx), y = Math.max(0, Math.floor(y0 * h) - dy);
  return [x, y, Math.min(w, Math.ceil(x1 * w) + dx) - x, Math.min(h, Math.ceil(y1 * h) + dy) - y];
}

export const PRESETS = { low: 4, medium: 2, high: 0, ultra: 0 };

// Lower levels have better detail. The chosen preset is the best level allowed.
export class Pace {
  constructor(picture, options, menu = false) { this.picture = picture; this.menu = menu; this.reset(options); }
  setMenu(menu) {
    if (menu === this.menu) return false;
    this.menu = menu;
    this.reset(this);
    return true;
  }
  reset({ preset, automatic }) {
    this.preset = preset; this.automatic = automatic;
    const p = this.picture;
    p.level = this.menu ? 0 : PRESETS[preset]; p.ultra = this.menu || preset === 'ultra';
    p.phone = p.smallScreen && p.level >= 2;
    this.avg = 16; this.frames = this.slow = this.good = 0;
  }
  // Keep measuring frame times for the debug display even at fixed quality.
  frame(ms) {
    this.frames++;
    if (ms > 250) return false;
    this.avg += (ms - this.avg) * .05;
    if (this.menu || !this.automatic || this.frames < 40) return false;
    const p = this.picture;
    if (this.avg > 21.5) { this.slow++; this.good = 0; }
    else { this.slow = 0; this.good++; }
    if (this.slow > 40 && p.level < LEVELS.length - 1) p.level++;
    else if (this.good > 900 && p.level > PRESETS[this.preset]) p.level--;
    else return false;
    this.slow = this.good = this.frames = 0; this.avg = 16;
    return true;
  }
}
