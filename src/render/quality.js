// How good the picture is: the steps it can be lowered by when frames come too slowly, and how many pixels each one draws.
// Best first. scale: share of full resolution, mirror: reflection divisor, hair: how much of the players' hair is drawn, ultra: the most pixels the Ultra setting draws, in millions.
// 8.3 is all of a 4K screen. Further down it comes to what everybody else gets, so a card that can't keep up ends in the same place with the setting on or off.
const USUAL = 2.4, PHONE = 1.5;
export const LEVELS = [[1, 2, 1, 8.3], [.85, 2, 1, 8.3], [.85, 3, .75, 6], [.7, 3, .75, 5], [.6, 4, .6, 4], [.5, 4, .5, 3], [.42, 5, .4, USUAL]].map(([scale, mirror, hair, ultra]) => ({ scale, mirror, hair, ultra }));
// the size to draw at, for a window of w by h with `ratio` screen pixels to each of its own
export function drawSize(w, h, ratio, { scale, ultra }, { phone = false, ultra: on = false } = {}) {
  const most = (phone ? PHONE : on ? ultra : USUAL) * 1e6, k = Math.min(ratio || 1, 2, Math.sqrt(most / (w * h))) * scale; return [w, h].map(n => Math.max(64, Math.round(n * k)));
}
