// Captured steps between standing and running: the first ones out of a standstill, and what a man does once he has pulled up. Each is a clip from moves.json, and src/game/footwork.js says when he is in one.
// ev.still in the clip is the second at which the captured man stands still. A start is played by the ground the player has covered since he did, and not by the clock, so that his feet stay where they land
// however fast he gets away. A stop begins there, because nobody brakes as hard as these men do: the steps that bring him to rest are drawn, see Rig.stepping.
//   to    which way he goes, or has turned his hips: 1 to his left, -1 to his right. The other way is its mirror image
//   legs  he runs, so his hips go the way he is going and his chest stays with whoever he watches, as in Rig.sidle. Without it he slides and stays square
//   out   a start: the second at which both feet are off the floor and most as they are in the stride it goes on in, and which one that is
export const STEPS = {
  go: { to: 1, legs: true, out: [.67, 'run'] }, low: { to: 1, legs: true, out: [.61, 'run'] },
  shove: { to: -1, out: [.40, 'right'] }, swing: { to: 1, out: [.46, 'left'] },
  pull: { to: 1 }, skid: { to: 1 }
};
// the clip for somebody who goes the way side says
export const stepName = (k, side) => k + (side === STEPS[k].to ? '' : '~');
