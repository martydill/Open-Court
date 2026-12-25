// How good the picture is: the steps it can be lowered by when frames come too slowly, and how many pixels each one draws.
// Best first. scale: share of full resolution, mirror: reflection divisor, hair: how much of the players' hair is drawn, shade: whether men who stand close shade each other, steady: whether each frame is blended with the ones before it, ultra: the most pixels the Ultra setting draws, in millions.
// 8.3 is all of a 4K screen. Further down it comes to what everybody else gets, so a card that can't keep up ends in the same place with the setting on or off.
const USUAL = 2.4, PHONE = 1.5;
export const LEVELS = [[1, 2, 1, 1, 1, 8.3], [.85, 2, 1, 1, 1, 8.3], [.85, 3, .75, 1, 1, 6], [.7, 3, .75, 1, 1, 5], [.6, 4, .6, 0, 0, 4], [.5, 4, .5, 0, 0, 3], [.42, 5, .4, 0, 0, USUAL]].map(([scale, mirror, hair, shade, steady, ultra]) => ({ scale, mirror, hair, shade, steady, ultra }));
// whether to steady the picture from frame to frame (see steady.js). steady: this machine is up to it. Ultra always does, because its motion blur needs it.
export const steadied = (level, { steady = false, ultra = false } = {}) => ultra || steady && !!level.steady;
// the size to draw at, for a window of w by h with `ratio` screen pixels to each of its own
export function drawSize(w, h, ratio, { scale, ultra }, { phone = false, ultra: on = false } = {}) {
  const most = (phone ? PHONE : on ? ultra : USUAL) * 1e6, k = Math.min(ratio || 1, 2, Math.sqrt(most / (w * h))) * scale; return [w, h].map(n => Math.max(64, Math.round(n * k)));
}
// Motion blur: how much of the time since the last frame the shutter is open, for frames dt seconds apart. The blur is as long at 30 frames a second as at 144. 0: no blur, because the clock stood still or jumped.
const OPEN = 1 / 100;
export const shutter = dt => dt > 1e-4 && dt < .2 ? Math.min(OPEN / dt, 2) : 0;
