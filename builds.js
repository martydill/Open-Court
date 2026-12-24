// Who each player is physically: proportions, hair, and what he wears. Used by the simulation (reach, stride) and the renderer.
// leg, arm: limb length · th, ca: thigh and calf girth · ar, fa: upper arm and forearm girth · ch, cz: chest width and depth · wa: waist · sh: shoulder breadth · nk, hd: neck, head
const B = (leg, arm, th, ca, ar, fa, ch, cz, wa, sh, nk, hd) => ({ leg, arm, th, ca, ar, fa, ch, cz, wa, sh, nk, hd }), hex = h => [16, 8, 0].map(s => ((h >> s & 255) / 255) ** 2.2), TEAL = hex(0x0d5e66), WHITE = hex(0xe9e9e4), BLACK = hex(0x17181c), ORANGE = hex(0xe8622a), RED = hex(0x8e1532), GOLD = hex(0xc79a3b), GREY = hex(0x8b9096), NAVY = hex(0x1b2440);
// hair: [style, height in metres, colour]  arm: [left, right] each [from, to, colour] in metres from the shoulder  leg: [left, right] each [from, to] in metres above the floor
const SLV = c => [.145, .575, c], WB = c => [.535, .592, c], PAD = c => [.245, .395, c], KNEE = c => [.45, .665, c], CALF = c => [.17, .50, c], LONG = c => [.17, .72, c];
export const BUILD = {
  hero: { b: B(1.015, 1.035, 1.00, .98, 1.02, 1.00, 1.00, 1.00, .98, 1.02, 1.00, .985), hair: ['fade', .014, hex(0x2c221c)], arm: [null, SLV(TEAL)], shoe: [WHITE, TEAL, ORANGE], sock: .382, mood: 1.1 },
  O2: { b: B(.985, 1.00, .92, .92, .86, .90, .945, .94, .93, .95, .93, 1.02), hair: ['twist', .034, hex(0x261d18)], arm: [WB(ORANGE), null], shoe: [ORANGE, WHITE, WHITE], sock: .27, mood: 1.35 },
  O3: { b: B(1.02, .99, .95, .95, .93, .95, .975, .96, .95, .985, .97, 1.0), hair: ['swept', .024, hex(0x5a3d28)], band: WHITE, leg: [KNEE(WHITE), null], shoe: [WHITE, GREY, TEAL], sock: .382, mood: .9 },
  O4: { b: B(1.03, 1.055, 1.03, 1.00, 1.14, 1.06, 1.05, 1.05, 1.00, 1.06, 1.08, .965), hair: ['top', .044, hex(0x231b17)], arm: [PAD(TEAL), WB(TEAL)], leg: [CALF(TEAL), CALF(TEAL)], shoe: [TEAL, WHITE, ORANGE], sock: .30, mood: .85 },
  O5: { b: B(.985, 1.01, 1.13, 1.08, 1.16, 1.12, 1.10, 1.14, 1.12, 1.06, 1.14, .975), hair: ['fade', .008, hex(0x2c221c)], leg: [KNEE(TEAL), KNEE(TEAL)], arm: [WB(WHITE), WB(WHITE)], shoe: [WHITE, WHITE, TEAL], sock: .382, mood: .8 },
  D1: { b: B(1.0, 1.02, 1.03, 1.00, 1.08, 1.03, 1.02, 1.03, 1.01, 1.02, 1.04, .99), hair: ['fade', .005, hex(0x2a211c)], arm: [SLV(BLACK), null], shoe: [BLACK, RED, WHITE], sock: .382, mood: .9 },
  D2: { b: B(1.00, .99, .92, .93, .89, .92, .95, .94, .94, .955, .94, 1.02), hair: ['swept', .030, hex(0x261d18)], band: BLACK, shoe: [RED, WHITE, WHITE], sock: .25, mood: 1.3 },
  D3: { b: B(1.045, 1.06, .93, .92, .93, .95, .965, .96, .93, 1.0, .96, .98), hair: ['fro', .046, hex(0x281f19)], leg: [LONG(BLACK), LONG(BLACK)], shoe: [WHITE, BLACK, GOLD], sock: .20, mood: 1.0 },
  D4: { b: B(1.00, 1.01, 1.08, 1.05, 1.17, 1.10, 1.06, 1.07, 1.02, 1.05, 1.10, .98), hair: ['fade', .017, hex(0x44301f)], arm: [PAD(BLACK), WB(BLACK)], shoe: [BLACK, GOLD, BLACK], sock: .382, mood: .85 },
  D5: { b: B(1.01, 1.03, 1.09, 1.07, 1.09, 1.07, 1.10, 1.10, 1.09, 1.05, 1.10, .97), hair: ['fade', .006, hex(0x5e4530)], leg: [KNEE(BLACK), null], arm: [null, SLV(WHITE)], shoe: [WHITE, RED, BLACK], sock: .33, mood: .8 }
};
