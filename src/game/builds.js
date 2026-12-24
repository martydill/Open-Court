// Who each player is physically: proportions, hair, and what he wears. Used by the simulation (reach, stride) and the renderer.
// b: leg, arm: limb length · hd: head size. w: weight in pounds, share of body fat, frame from -1 narrow to 1 broad. physique.js works out the rest of him.
const B = (leg, arm, hd) => ({ leg, arm, hd }), W = (type, lb, fat, frame) => ({ type, lb, fat, frame }), hex = h => [16, 8, 0].map(s => ((h >> s & 255) / 255) ** 2.2), TEAL = hex(0x0d5e66), WHITE = hex(0xe9e9e4), BLACK = hex(0x17181c), ORANGE = hex(0xe8622a), RED = hex(0x8e1532), GOLD = hex(0xc79a3b), GREY = hex(0x8b9096), NAVY = hex(0x1b2440);
// hair: [cut (see CUTS in characters/hair.js), height in metres, colour]  arm: [left, right] each [from, to, colour] in metres from the shoulder  leg: [left, right] each [from, to] in metres above the floor
// shoe: colours of the upper, the panels and the sole  kicks: [cut, panel, sole, finish], from the lists in shoes.js
const SLV = c => [.145, .575, c], WB = c => [.535, .592, c], PAD = c => [.245, .395, c], KNEE = c => [.45, .665, c], CALF = c => [.17, .50, c], LONG = c => [.17, .72, c];
export const BUILD = {
  hero: { b: B(1.015, 1.035, .985), w: W('Athletic', 206, .085, .1), hair: ['fade', .009, hex(0x2c221c)], arm: [null, SLV(TEAL)], shoe: [WHITE, TEAL, ORANGE], kicks: ['mid', 'classic', 'pinstripe', 'leather'], sock: .382, mood: 1.1 },
  O2: { b: B(.985, 1.00, 1.02), w: W('Slight', 170, .075, -.4), hair: ['twist', .026, hex(0x261d18)], arm: [WB(ORANGE), null], shoe: [ORANGE, WHITE, WHITE], kicks: ['low', 'rays', 'solid', 'knit'], sock: .27, mood: 1.35 },
  O3: { b: B(1.02, .99, 1.0), w: W('Lean', 199, .10, 0), hair: ['swept', .016, hex(0x5a3d28)], band: WHITE, leg: [KNEE(WHITE), null], shoe: [WHITE, GREY, TEAL], kicks: ['low', 'sash', 'heel', 'suede'], sock: .382, mood: .9 },
  O4: { b: B(1.03, 1.055, .965), w: W('Athletic', 229, .075, .5), hair: ['fade', .011, hex(0x231b17)], arm: [PAD(TEAL), WB(TEAL)], leg: [CALF(TEAL), CALF(TEAL)], shoe: [TEAL, WHITE, ORANGE], kicks: ['high', 'bolt', 'ribbed', 'leather'], sock: .30, mood: .85 },
  O5: { b: B(.985, 1.01, .975), w: W('Heavy', 288, .175, .4), hair: ['fade', .008, hex(0x2c221c)], leg: [KNEE(TEAL), KNEE(TEAL)], arm: [WB(WHITE), WB(WHITE)], shoe: [WHITE, WHITE, TEAL], kicks: ['mid', 'blocks', 'solid', 'leather'], sock: .382, mood: .8 },
  D1: { b: B(1.0, 1.02, .99), w: W('Strong', 221, .095, .2), hair: ['fade', .005, hex(0x2a211c)], arm: [SLV(BLACK), null], shoe: [BLACK, RED, WHITE], kicks: ['high', 'splatter', 'solid', 'patent'], sock: .382, mood: .9 },
  D2: { b: B(1.00, .99, 1.02), w: W('Stocky', 192, .155, -.1), hair: ['fade', .007, hex(0x261d18)], band: BLACK, shoe: [RED, WHITE, WHITE], kicks: ['low', 'lattice', 'gum', 'knit'], sock: .25, mood: 1.3 },
  D3: { b: B(1.045, 1.06, .98), w: W('Slight', 187, .07, .1), hair: ['fro', .034, hex(0x281f19)], leg: [LONG(BLACK), LONG(BLACK)], shoe: [WHITE, BLACK, GOLD], kicks: ['low', 'contour', 'speckled', 'knit'], sock: .20, mood: 1.0 },
  D4: { b: B(1.00, 1.01, .98), w: W('Strong', 258, .115, .6), hair: ['fade', .010, hex(0x44301f)], arm: [PAD(BLACK), WB(BLACK)], shoe: [BLACK, GOLD, BLACK], kicks: ['mid', 'fade', 'pinstripe', 'suede'], sock: .382, mood: .85 },
  D5: { b: B(1.01, 1.03, .97), w: W('Lean', 239, .10, -.3), hair: ['fade', .006, hex(0x5e4530)], leg: [KNEE(BLACK), null], arm: [null, SLV(WHITE)], shoe: [WHITE, RED, BLACK], kicks: ['high', 'split', 'heel', 'leather'], sock: .33, mood: .8 }
};
