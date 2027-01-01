// Club emblems, drawn as vector shapes in a 200 x 200 box around the origin, and the pictures the user has given clubs in their place.
import { WOMEN } from '../mode.js';
import { lum } from '../game/league.js';
import { TAU } from '../math.js';
const P = d => new Path2D(d);
const poly = p => P('M' + p.map(q => q.join(',')).join('L') + 'Z'), circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; }, ell = (x, y, a, b, t = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, t, 0, TAU); return p; };
const mir = d => { const p = new Path2D(); const q = d instanceof Path2D ? d : P(d); p.addPath(q); p.addPath(q, new DOMMatrix([-1, 0, 0, 1, 0, 0])); return p; }, rot = (q, a, x = 0, y = 0) => { const p = new Path2D(); p.addPath(q, new DOMMatrix().translate(x, y).rotate(a)); return p; }, join = (...a) => { const p = new Path2D(); a.forEach(q => p.addPath(q)); return p; };
// silhouette first with a double keyline, then the inside
const base = (g, p, k, f, o) => { g.lineJoin = 'round'; if (o) { g.strokeStyle = o; g.lineWidth = 20; g.stroke(p); } g.strokeStyle = k; g.lineWidth = 11; g.stroke(p); g.fillStyle = f; g.fill(p); }, F = (g, p, f) => { g.fillStyle = f; g.fill(p); }, S = (g, p, c, w, cap = 'round') => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(p); };
const INK = '#0e1114', W = '#f7f6f1';
const L = [
  // Tide: a curling wave over a low sun
  (g, a, b, c) => { F(g, circ(14, -14, 74), c); const w = P('M-96,46C-92,-18 -46,-74 18,-70C62,-67 86,-34 74,-4C62,-28 34,-34 18,-16C0,4 14,40 96,44C92,62 80,74 60,78C10,88 -60,84 -96,46Z'); base(g, w, W, a); S(g, P('M-74,46C-68,6 -38,-36 4,-46'), W, 8); S(g, P('M-46,58C-46,28 -32,2 -10,-14'), W, 7); S(g, P('M-10,64C-18,48 -18,30 -12,16'), W, 6); F(g, circ(82, -30, 7), W); F(g, circ(94, -8, 4.5), W); },
  // Hellhounds
  (g, a, b, c) => {
    base(g, P('M-76 -90L-25 -53H25L76 -90L66 -12L84 34L45 24L31 71L0 92L-31 71L-45 24L-84 34L-66 -12Z'), INK, a, b);
    F(g, mir('M60 -62L33 -39L56 -25ZM12 1L57 -18L39 10L17 12Z'), b);
    F(g, P('M0 -6Q-25 -20 -8 -37L-6 -26Q7 -38 4 -53Q29 -22 0 -6'), b);
    F(g, P('M-38 25L0 12L38 25L28 58L18 42L0 53L-18 42L-28 58Z'), c);
    F(g, P('M-18 25H18L0 42Z'), INK);
  },
  // Cyclones
  (g, a, b, c) => {
    base(g, P('M-94 -44C-94 -91 94 -110 94 -57Q94 -25 50 -8L68 -6Q52 23 12 36L31 37L-38 94L-23 52Q-56 51 -60 26L-35 17Q-76 16 -85 -9L-59 -18Q-94 -19 -94 -44Z'), INK, a, c);
    F(g, ell(0, -55, 75, 20, -.1), b); F(g, ell(6, -53, 43, 10, -.1), a);
    F(g, P('M-65 -4Q-3 -7 70 -34Q24 -2 -47 6ZM-42 31L43 3Q13 27 -32 39Z'), b);
    F(g, P('M-15 56L8 49L-24 75Z'), c);
  },
  // Ospreys
  (g, a, b, c) => {
    base(g, circ(-7, 0, 86), INK, a, b);
    base(g, P('M-80 -32Q-16 -100 57 -38L63 -5L14 14L35 65L-49 44L-25 18L-77 13L-51 -8Z'), INK, b);
    F(g, P('M-67 -26L11 -17L50 -28L31 -3L-44 5L-16 -10Z'), INK);
    F(g, circ(19, -14, 8), c); F(g, circ(20, -15, 4), INK);
    base(g, P('M55 -36Q103 -25 84 24Q79 2 38 3Z'), INK, c);
  },
  // Meteors
  (g, a, b, c) => { const t = join(P('M96,-92L-30,-14L18,34Z'), P('M100,-30L-6,28L22,54Z'), P('M34,-98L-52,-8L-14,-12Z')); base(g, t, INK, b, c); F(g, P('M96,-92L-4,-8L18,20Z'), c); base(g, circ(-28, 30, 56), INK, a, c); F(g, P('M-78,54A56,56 0 0 0 20,58A66,66 0 0 1 -78,54Z'), 'rgba(0,0,0,.28)'); F(g, ell(-46, 14, 14, 11, -.4), b); F(g, ell(-10, 42, 18, 13, .3), b); F(g, circ(-50, 52, 8), b); F(g, circ(-14, 0, 6), b); },
  // Ironclads
  (g, a, b, c) => { const sh = P('M0,-94L78,-70L74,18C68,58 38,82 0,98C-38,82 -68,58 -74,18L-78,-70Z'); base(g, sh, INK, a, b); S(g, P('M0,-78L62,-59L59,16C54,46 30,66 0,80C-30,66 -54,46 -59,16L-62,-59Z'), b, 4); const an = join(P('M0,-34L0,54M-26,-14L26,-14M-44,16C-42,44 -20,54 0,56C20,54 42,44 44,16')); S(g, an, W, 15); S(g, circ(0, -46, 11), W, 9); F(g, mir('M44,2L62,28L30,26Z'), W); F(g, poly([[0, 74], [-14, 50], [14, 50]]), W); S(g, P('M-34,-30C-10,-20 6,-6 14,12C20,26 34,34 46,36'), c, 8); for (const [x, y] of [[-66, -64], [66, -64], [-64, 14], [64, 14]]) F(g, circ(x, y, 4), b); },
  // Foxes
  (g, a, b, c) => { const h = P('M-88,-86L-34,-46L34,-46L88,-86L82,-6L56,34L16,72L0,86L-16,72L-56,34L-82,-6Z'); base(g, h, INK, a, b); F(g, mir('M76,-64L44,-38L68,-18Z'), c); F(g, mir('M82,-6L50,2L22,24L10,60L16,72L56,34Z'), W); F(g, mir('M10,60L0,56L0,86L16,72Z'), W); F(g, mir('M14,-2L54,-18L40,8L22,10Z'), INK); F(g, mir(circ(33, -3, 4.5)), '#ffd23c'); F(g, P('M-14,64L14,64L0,82Z'), INK); F(g, P('M-10,-46L10,-46L5,20L0,34L-5,20Z'), 'rgba(0,0,0,.16)'); },
  // Interceptors
  (g, a, b, c) => {
    base(g, P('M0 -96Q14 -88 17 -35L94 17V39L17 21L13 52L46 76V90L0 77L-46 90V76L-13 52L-17 21L-94 39V17L-17 -35Q-14 -88 0 -96Z'), INK, a, b);
    F(g, mir('M20 -18L84 22L20 7Z'), b);
    F(g, ell(0, -26, 10, 30), c); F(g, star(0, 29, 5, 15, 7), b);
  },
  // Owls
  (g, a, b, c) => { const h = P('M-78,-92C-60,-72 -28,-66 0,-66C28,-66 60,-72 78,-92C92,-40 88,36 58,70C38,90 16,94 0,96C-16,94 -38,90 -58,70C-88,36 -92,-40 -78,-92Z'); base(g, h, INK, a, b); F(g, mir('M4,-40L78,-92C82,-64 80,-40 70,-24C50,-46 22,-40 4,-18Z'), 'rgba(0,0,0,.28)'); F(g, mir(circ(36, -4, 34)), c); F(g, mir(circ(35, -4, 25)), b); F(g, mir(circ(33, -4, 14)), INK); F(g, mir(circ(39, -10, 4.5)), W); F(g, P('M-14,10L14,10L0,46Z'), '#e58a1c'); S(g, P('M-32,54C-24,62 -16,62 -10,54C-4,62 4,62 10,54C16,62 24,62 32,54M-20,74C-12,82 -6,80 0,74C6,80 12,82 20,74'), b, 5); },
  // Nightshade
  (g, a, b, c) => {
    const petals=join(...Array.from({length:5},(_, i)=>rot(P('M0 -10Q-43 -44 0 -96Q43 -44 0 -10Z'), 72*i)));
    base(g, petals, INK, b, c);
    for(let i=0;i<5;i++) F(g, rot(P('M0 -79L10 -39L0 -26L-10 -39Z'), 72*i), a);
    base(g, circ(0, 0, 36), INK, a); F(g, P('M-27 -7Q0 -18 27 -7Q0 43 -27 -7'), INK);
    F(g, mir('M7 -9H20L12 8Z'), c);
  },
  // Inferno
  (g, a, b, c) => { const f = P('M8,-95C18,-62 66,-44 70,14C74,62 40,96 0,96C-40,96 -74,64 -70,18C-68,-10 -50,-26 -44,-52C-32,-42 -26,-32 -24,-20C-6,-36 8,-62 8,-100Z'); base(g, f, INK, b, c); F(g, P('M12,-44C16,-18 46,-2 46,34C46,66 24,86 0,86C-26,86 -46,66 -44,38C-42,20 -32,12 -28,-2C-20,4 -16,12 -14,20C0,8 12,-14 12,-44Z'), c); F(g, P('M2,10C6,28 24,36 22,58C20,76 10,86 0,86C-12,86 -22,76 -22,60C-22,48 -14,42 -12,34C-8,38 -6,42 -6,46C0,38 4,26 2,10Z'), '#fff6d8'); F(g, circ(-60, -66, 6), b); F(g, circ(58, -70, 5), c); F(g, circ(78, -42, 4), b); },
  // Snappers
  (g, a, b, c) => { const lg = join(ell(-62, 48, 24, 15, .7), ell(56, 54, 24, 15, -.7), ell(-66, -30, 22, 14, -.6), ell(46, -52, 20, 13, .6)); base(g, lg, INK, '#7fb64a'); const hd = P('M46,-22C64,-48 100,-40 104,-14L80,-10L102,2C96,22 68,24 48,12Z'); base(g, hd, INK, '#7fb64a'); F(g, circ(74, -22, 5.5), INK); base(g, ell(-6, 4, 72, 62), INK, a, c); const hx = (x, y, r) => poly([0, 1, 2, 3, 4, 5].map(i => [x + Math.cos(i * TAU / 6) * r, y + Math.sin(i * TAU / 6) * r * .92])); F(g, hx(-6, 4, 27), b); S(g, hx(-6, 4, 27), c, 5); for (let i = 0; i < 6; i++) { const t = i * TAU / 6; S(g, P(`M${-6 + Math.cos(t) * 27},${4 + Math.sin(t) * 25}L${-6 + Math.cos(t) * 68},${4 + Math.sin(t) * 58}`), c, 5); } },
  // Phantoms
  (g, a, b, c) => {
    base(g, P('M-79 76Q-61 43 -64 -14Q-61 -87 0 -91Q65 -89 65 -12Q64 46 90 64L38 51L14 91L-12 57L-55 85L-46 48Z'), INK, b, c);
    F(g, P('M-50 30Q-57 -44 0 -69Q57 -44 50 30L0 57Z'), a);
    F(g, mir('M9 -6L43 -21Q32 14 9 5Z'), c);
    F(g, P('M-9 26L0 13L9 26L0 44Z'), INK);
  },
  // Wreckers
  (g, a, b, c) => {
    base(g, P('M-49 -86H42L76 -49V41L38 83H-39L-76 41V-49Z'), INK, a, b);
    base(g, P('M-66 -27H66V20L0 37L-66 20Z'), INK, c);
    F(g, mir('M10 0L55 -16L44 10L10 16Z'), b);
    S(g, P('M-22 46V67M0 50V72M22 46V67'), b, 8);
    F(g, mir(circ(40, -56, 7)), b);
  },
  // Talons
  (g, a, b, c) => {
    base(g, circ(0, 0, 89), INK, a, c);
    for(const x of [-43, 0, 43]){
      const claw=P('M-14 -63Q20 -38 12 8Q7 47 -14 69Q-1 10 -14 -63Z');
      g.save(); g.translate(x, 0); g.rotate(.43); base(g, claw, INK, b); F(g, P('M-4 -37Q13 1 -6 40Z'), c); g.restore();
    }
  },
  // Blizzard
  (g, a, b, c) => {
    base(g, P('M-89 31L-71 -22L-84 -17L-43 -68L-49 -79L-9 -74L6 -94L53 -65L84 -20L70 -23L89 35L61 26L63 58L0 92L-63 58L-61 26Z'), INK, b, a);
    F(g, P('M-56 -34L0 -15L56 -34L41 11L35 48L0 68L-35 48L-41 11Z'), c);
    F(g, mir('M12 -6L42 -19L34 -3L13 2Z'), a);
    F(g, P('M-27 30Q0 6 27 30L17 48L12 32H-12L-17 48Z'), b);
  },
  // Axemen: crossed axes
  (g, a, b, c) => { g.save(); g.translate(0, 10); g.scale(1.09, 1.09); const ax = P('M-6,92L6,92L6,-58L-6,-58Z'), bl = P('M4,-88C30,-96 52,-88 60,-70C50,-56 50,-40 60,-26C46,-12 24,-14 4,-34Z'), bt = P('M4,-88L-16,-82L-16,-40L4,-34Z'); for (const s of [1, -1]) { g.save(); g.scale(s, 1); g.rotate(-.72); base(g, ax, INK, '#c58b4e'); base(g, join(bl, bt), INK, a, b); F(g, P('M42,-88C52,-84 57,-78 60,-70C50,-56 50,-40 60,-26C54,-20 48,-18 42,-18C34,-40 34,-66 42,-88Z'), '#dfe3e6'); g.restore(); } base(g, circ(0, 4, 24), INK, '#d9a566', b); S(g, circ(0, 4, 14), '#8f5a28', 4); S(g, circ(0, 4, 6), '#8f5a28', 4); g.restore(); },
  // Icebreakers
  (g, a, b, c) => { const sh = P('M0,-98L16,-66L11,-24L0,-14L-11,-24L-16,-66Z'), o = join(...[0, 1, 2, 3, 4, 5].map(i => rot(sh, i * 60))), br = join(...[0, 1, 2, 3, 4, 5].map(i => rot(P('M0,-46L26,-70L32,-60L6,-32Z M0,-46L-26,-70L-32,-60L-6,-32Z'), i * 60))); base(g, join(o, br), b, a, c); for (let i = 0; i < 6; i++) { F(g, rot(P('M0,-98L16,-66L11,-24L0,-14Z'), i * 60), '#d9f2fc'); F(g, rot(P('M0,-46L26,-70L32,-60L6,-32Z'), i * 60), '#5fb4d8'); } base(g, poly([0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * TAU / 6) * 22, Math.sin(i * TAU / 6) * 22])), b, W); F(g, poly([0, 1, 2, 3, 4, 5].map(i => [Math.cos(i * TAU / 6) * 11, Math.sin(i * TAU / 6) * 11])), a); },
  // Bighorns
  (g, a, b, c) => { const hn = mir('M14,-50C30,-100 92,-92 96,-38C98,-4 72,14 54,2C74,-4 78,-32 62,-46C48,-58 32,-46 30,-28Z'); base(g, hn, INK, c, b); S(g, mir('M44,-84L42,-58M68,-78L58,-52M86,-54L68,-40M92,-24L74,-22'), INK, 4); const h = P('M-32,-46C-12,-56 12,-56 32,-46L38,-14L26,38C22,54 12,60 0,60C-12,60 -22,54 -26,38L-38,-14Z'), er = mir('M34,-22L70,-2L60,16L34,2Z'), bd = P('M-14,56C-12,76 -6,92 0,100C6,92 12,76 14,56Z'); base(g, join(er, bd, h), INK, b, W); F(g, mir('M34,-18L62,0L56,8L36,-2Z'), '#d9a08a'); F(g, bd, '#cfc8ba'); F(g, P('M-9,-52L9,-52L12,30L0,40L-12,30Z'), W); F(g, mir('M12,-16L32,-24L30,-10L18,-6Z'), INK); F(g, mir(circ(23, -14, 3.6)), c); F(g, mir('M4,38C12,34 18,38 16,44C12,48 6,46 4,38Z'), INK); },
  // Sasquatch: a print with a forest in it
  (g, a, b, c) => { const f = P('M-14,98C-48,96 -48,52 -44,22C-42,-8 -50,-26 -40,-44C-20,-62 30,-58 42,-34C50,-10 30,16 30,44C30,74 18,100 -14,98Z'), t = join(ell(-46, -72, 17, 21, -.2), ell(-12, -86, 13, 16), ell(16, -84, 11.5, 14, .15), ell(39, -73, 10, 12.5, .3), ell(56, -55, 8.5, 11, .5)); base(g, join(f, t), INK, a, b); g.save(); g.clip(f); const tr = (x, y, s) => P(`M${x},${y - 46 * s}L${x + 20 * s},${y - 12 * s}L${x + 10 * s},${y - 12 * s}L${x + 26 * s},${y + 16 * s}L${x - 26 * s},${y + 16 * s}L${x - 10 * s},${y - 12 * s}L${x - 20 * s},${y - 12 * s}Z`); F(g, circ(8, -18, 20), b); F(g, tr(-34, 40, 1.1), '#5b8a6c'); F(g, tr(22, 44, 1.15), '#5b8a6c'); F(g, tr(-6, 46, 1.5), c); F(g, P('M-60,66L60,58L60,120L-60,120Z'), '#1a3026'); g.restore(); },
  // Stampede: a bison head
  (g, a, b, c) => { const hn = mir('M52,-40C84,-40 92,-62 82,-86C102,-60 100,-18 58,-12Z'); base(g, hn, INK, W, b); const h = P('M-62,-44C-50,-82 -20,-92 0,-92C20,-92 50,-82 62,-44C72,-14 62,10 48,26C46,58 28,88 0,96C-28,88 -46,58 -48,26C-62,10 -72,-14 -62,-44Z'); base(g, h, INK, a, b); F(g, P('M-52,-48C-40,-80 40,-80 52,-48L38,-28L30,-42L18,-20L8,-38L0,-14L-8,-38L-18,-20L-30,-42L-38,-28Z'), 'rgba(0,0,0,.36)'); F(g, P('M-26,20C-12,10 12,10 26,20L22,52C12,64 -12,64 -22,52Z'), b); F(g, mir('M6,38C10,30 18,30 18,40C16,46 10,46 6,38Z'), INK); F(g, mir('M20,-8L46,-16L42,2L28,4Z'), INK); F(g, mir(circ(33, -5, 4.2)), W); S(g, mir('M10,76L16,64M28,66L32,50M40,44L46,28'), 'rgba(0,0,0,.4)', 5); },
  // Reapers
  (g, a, b, c) => {
    base(g, P('M-77 56Q-63 -72 0 -93Q63 -72 77 56L0 91Z'), INK, b, a);
    S(g, P('M-59 40Q-42 -39 0 -68Q42 -39 59 40'), a, 7);
    F(g, P('M-42 20Q-52 -38 0 -39Q52 -38 42 20L26 27L19 52H-19L-26 27Z'), c);
    F(g, mir('M6 0L33 -13Q32 16 10 11Z'), INK);
    F(g, P('M0 12L7 25H-7Z'), INK); S(g, mir('M7 40V53'), b, 5);
  },
  // Shockwave
  (g, a, b, c) => {
    base(g, circ(0, 0, 84), INK, a, b); S(g, circ(0, 0, 60), b, 6);
    const wave=P('M-91 3H-57L-37 -31L-17 37L8 -80L34 26L49 -9L61 3H91');
    S(g, wave, INK, 23); S(g, wave, c, 12);
  },
  // Volts
  (g, a, b, c) => { base(g, circ(0, 0, 90), c, a, b); S(g, circ(0, 0, 74), c, 4); const z = P('M22,-104L-58,14L-12,14L-30,104L62,-22L12,-22Z'); base(g, z, INK, b, c); F(g, P('M22,-104L-58,14L-34,14L18,-66Z'), 'rgba(255,255,255,.65)'); S(g, P('M-82,-12L-64,-12L-56,-26M82,14L64,14L56,30'), b, 6); F(g, circ(-54, -30, 5), b); F(g, circ(54, 34, 5), b); },
  // Hammerheads
  (g, a, b, c) => {
    base(g, P('M-94 -57L-60 -70Q0 -54 60 -70L94 -57L87 -7L47 -12L33 52L0 81L-33 52L-47 -12L-87 -7Z'), INK, a, b);
    F(g, mir('M43 -46L88 -52L79 -30L62 -29Z'), c); F(g, mir(circ(69, -41, 7)), INK);
    F(g, P('M-40 -5Q0 12 40 -5L27 48L0 71L-27 48Z'), c);
    F(g, P('M-29 15Q0 5 29 15L0 57Z'), INK);
    F(g, mir('M4 12L17 12L11 29Z'), W);
  },
  // Scorpions
  (g, a, b, c) => { const tail = P('M6,54C64,50 78,4 56,-30C44,-50 20,-52 8,-40'); S(g, tail, INK, 38); S(g, tail, a, 26); for (const [x, y, r] of [[40, 44, -.5], [62, 22, -1.1], [66, -4, -1.6], [54, -30, -2.2]]) { g.save(); g.translate(x, y); g.rotate(r); S(g, P('M0,-13L0,13'), INK, 5, 'butt'); g.restore(); } const stg = P('M18,-56C-2,-64 -22,-48 -22,-22C-10,-36 4,-32 16,-28Z'); base(g, stg, INK, b, c); const lgs = join(P('M-24,48L-58,34L-72,58'), P('M-14,62L-44,66L-54,90'), P('M8,64L22,84L14,98'), P('M-2,66L-14,86L-24,98')); S(g, lgs, INK, 15); S(g, lgs, a, 7); const cl = join(P('M-34,28C-58,20 -66,2 -58,-18'), P('M-4,30C-14,12 -22,8 -30,4')); S(g, cl, INK, 18); S(g, cl, a, 9); base(g, P('M-58,-12C-92,-20 -98,-54 -76,-74C-78,-56 -72,-48 -62,-44C-58,-56 -50,-64 -40,-66C-34,-42 -38,-22 -58,-12Z'), INK, b, c); base(g, ell(-8, 46, 38, 25, .2), INK, a, c); F(g, circ(-28, 36, 4.5), c); S(g, P('M-6,26L-12,66M12,30L6,68'), INK, 4.5); },
  // Rattlers
  (g, a, b, c) => { base(g, poly([[0, -100], [98, 0], [0, 100], [-98, 0]]), INK, b, c); const coil = P('M30,78C-34,84 -60,48 -40,26C-18,4 46,14 46,-8C46,-26 0,-20 -22,-34C-40,-46 -34,-70 -8,-72'); S(g, coil, INK, 34); S(g, coil, a, 23); g.save(); g.setLineDash([9, 13]); S(g, coil, c, 8, 'butt'); g.restore(); const hd = P('M-18,-90C6,-98 40,-88 54,-68C42,-52 12,-48 -14,-54Z'); base(g, hd, INK, a); F(g, P('M14,-76L30,-74L22,-66Z'), '#ffd43b'); S(g, P('M54,-68L72,-62L82,-68M72,-62L80,-54'), '#e02a3c', 4); const rt = join(P('M30,66L44,62L46,90L32,90Z'), P('M46,64L58,62L60,86L48,88Z'), P('M60,66L70,64L70,82L62,84Z')); base(g, rt, INK, c); },
  // Outlaws
  (g, a, b, c) => {
    base(g, P('M-60 -9H60L51 46L0 91L-51 46Z'), INK, INK, c);
    F(g, P('M-54 13L0 32L54 13L46 45L0 82L-46 45Z'), b);
    F(g, mir('M9 3L42 -6L33 10L15 12Z'), c);
    base(g, P('M-94 -29L-51 -28L-35 -83L0 -70L35 -83L51 -28L94 -29Q88 1 0 -10Q-88 1 -94 -29Z'), INK, a, c);
    S(g, P('M-44 -39H44'), INK, 10); F(g, star(0, -40, 5, 18, 8), c);
    S(g, P('M-29 35L7 50'), a, 6);
  },
  // Corsairs
  (g, a, b, c) => {
    base(g, P('M-60 -11H60L52 33L28 44L21 72H-21L-28 44L-52 33Z'), INK, c, b);
    F(g, circ(-27, 13, 14), INK); S(g, P('M-53 -7L-27 13L46 -13'), INK, 7);
    F(g, circ(26, 13, 10), a); F(g, P('M0 22L8 36H-8Z'), INK);
    S(g, mir('M8 56V72'), INK, 5);
    base(g, P('M-93 -46Q-55 -31 -42 -58Q0 -110 42 -58Q55 -31 93 -46L60 -5H-60Z'), INK, a, b);
    F(g, star(0, -43, 4, 25, 8), c); F(g, ell(59, 39, 8, 14), b);
  },
  // Orcas
  (g, a, b, c) => { base(g, P('M-98,50C-70,34 -52,66 -26,52C0,38 18,68 44,52C66,40 80,58 98,50L98,74C80,86 62,68 40,80C16,92 -4,70 -30,80C-54,90 -74,66 -98,76Z'), INK, c, b); const o = P('M-92,14C-86,-34 -40,-64 6,-54C8,-78 18,-96 38,-102C34,-82 38,-62 46,-44C70,-30 86,-8 90,18C98,14 106,16 110,24C98,30 92,40 88,56C78,48 70,46 58,48C70,40 72,30 68,18C48,4 24,8 6,22C-20,42 -66,46 -92,14Z'); base(g, o, W, a === '#0d1217' ? '#10161c' : a, c); F(g, P('M-88,18C-70,24 -44,18 -26,8C-14,2 4,4 12,14C-14,36 -64,40 -88,18Z'), W); F(g, ell(-46, -16, 17, 9, -.35), W); F(g, circ(-70, -2, 4.4), c); F(g, P('M34,-24C52,-20 64,-8 70,8C56,2 40,-4 26,-4C32,-10 34,-16 34,-24Z'), 'rgba(255,255,255,.30)'); base(g, P('M-22,18C-24,38 -12,54 6,58C10,42 6,26 -2,14Z'), W, '#10161c'); }
];
// The women's catalogue shares the slot numbers used by the club editor.
const emblems = WOMEN ? [
  L[0],
  // Sentinels
  (g, a, b, c) => {
    base(g, P('M-72 21V-20Q-70 -86 0 -86Q70 -86 72 -20V21L52 59L16 87L22 14L45 -4L12 3L0 48L-12 3L-45 -4L-22 14L-16 87L-52 59Z'), INK, a, b);
    F(g, P('M-13 -75H13L0 -12Z'), b);
    S(g, mir('M12 -24L56 -38L59 -20'), c, 8);
    F(g, mir('M36 17L57 3L49 41L30 60Z'), b);
  },
  // Tempest
  (g, a, b, c) => {
    base(g, P('M-59 22C-111 15 -100 -46 -54 -43C-44 -99 34 -98 49 -49C101 -51 108 17 62 22Z'), INK, a, c);
    S(g, P('M-69 -15Q-61 -28 -38 -25Q-25 -77 17 -56'), c, 7);
    base(g, P('M-3 -19L-39 41H-9L-25 94L45 14H14L34 -19Z'), INK, b);
  },
  // Harriers
  (g, a, b, c) => {
    base(g, P('M0 -22L-94 -70L-81 -15L-54 -2L-72 -3L-46 26L-16 36L-31 70L0 56L31 70L16 36L46 26L72 -3L54 -2L81 -15L94 -70Z'), INK, a, c);
    S(g, mir('M32 -17L76 -43M32 2L65 -15'), c, 6);
    base(g, P('M-25 -9L-19 -47L0 -37L19 -47L25 -9L0 33Z'), INK, b);
    F(g, mir('M4 -16L18 -23L13 -9L6 -8Z'), c);
    F(g, P('M0 -8L9 0L0 14L-9 0Z'), a);
  },
  L[4],
  // Steel
  (g, a, b, c) => {
    base(g, P('M-75 -85H75V-43L31 -34V34L75 43V85H-75V43L-31 34V-34L-75 -43Z'), INK, a, b);
    for(const y of [-63, 63]) F(g, mir(circ(52, y, 8)), c);
    F(g, P('M-17 -44H17V-26H-3V-8H17V44H-17V26H3V8H-17Z'), b);
  },
  // Vixens
  (g, a, b, c) => { const h = P('M-88,-86L-34,-46L34,-46L88,-86L82,-6L56,34L16,72L0,86L-16,72L-56,34L-82,-6Z'); base(g, h, INK, b, c); F(g, mir('M76,-64L44,-38L68,-18Z'), a); F(g, mir('M82,-6L50,2L22,24L10,60L16,72L56,34Z'), W); F(g, mir('M10,60L0,56L0,86L16,72Z'), W); F(g, mir('M14,-2L54,-18L40,8L22,10Z'), INK); F(g, mir(circ(33, -3, 4.5)), '#ffd23c'); F(g, P('M-14,64L14,64L0,82Z'), INK); F(g, P('M-10,-46L10,-46L5,20L0,34L-5,20Z'), 'rgba(0,0,0,.16)'); },
  // Express
  (g, a, b, c) => { const w = join(P('M-28,-30L-100,-58L-84,-34L-98,-32L-78,-12L-92,-8L-66,10L-74,18L-30,26Z')); base(g, w, INK, c, b); S(g, P('M-40,-18L-80,-34M-40,-2L-76,-10M-38,12L-62,12'), b, 5); const e = P('M-40,-54L90,-54L74,56L-56,56Z'); base(g, e, INK, W, b); F(g, P('M-40,-54L90,-54L20,14Z'), a); S(g, P('M-40,-54L20,14L90,-54'), INK, 6); S(g, P('M-56,56L4,-2M74,56L36,-2'), INK, 5); F(g, circ(20, 14, 17), c); F(g, star(20, 14, 5, 11, 4.6), W); },
  L[8],
  // Blackthorns
  (g, a, b, c) => {
    base(g, P('M0 94L-24 61L-26 35L-68 13L-89 -27L-58 -16L-80 -74L-35 -36L-29 -10L-13 -2L-23 -62L0 -91L23 -62L13 -2L29 -10L35 -36L80 -74L58 -16L89 -27L68 13L26 35L24 61Z'), INK, a, b);
    F(g, mir('M9 20L46 3L26 22L10 29Z'), c);
    F(g, P('M0 -72L9 -53L0 -23L-9 -53Z'), b);
    S(g, P('M0 46V68'), b, 6);
  },
  // Flare
  L[10],
  L[11],
  // Eclipse
  (g, a, b, c) => { base(g, circ(0, 0, 90), INK, a, b); const m = P('M26,-74A76,76 0 1 0 26,74A60,60 0 1 1 26,-74Z'); F(g, m, b); F(g, circ(-54, -10, 8), 'rgba(27,31,75,.25)'); F(g, circ(-42, 28, 11), 'rgba(27,31,75,.25)'); F(g, circ(-34, -46, 6), 'rgba(27,31,75,.25)'); F(g, star(34, -4, 4, 38, 10), c); F(g, star(34, -4, 4, 22, 6, Math.PI / 4), W); F(g, star(62, -44, 4, 12, 3.4), b); F(g, star(58, 40, 4, 10, 3), b); },
  // Renegades
  (g, a, b, c) => {
    base(g, P('M-76 -84L-25 -48L0 -57L25 -48L76 -84L62 -17L83 29L48 19L0 85L-48 19L-83 29L-62 -17Z'), INK, a, c);
    F(g, mir('M60 -58L34 -35L54 -26ZM12 1L49 -15L36 5L16 9Z'), c);
    base(g, P('M-57 11L0 29L57 11L43 59L0 90L-43 59Z'), INK, b);
    F(g, star(0, 54, 4, 19, 7), a);
  },
  // Kestrels
  (g, a, b, c) => {
    base(g, P('M-90 -59L-29 -46Q37 -85 69 -23Q92 -12 87 24L49 12L-6 81L-71 46L-34 23L-90 -8L-47 -12Z'), INK, a, b);
    F(g, P('M-59 -43L46 -16L21 3L9 51L-1 3L-47 -1L-10 -9Z'), W);
    F(g, P('M-24 -31L48 -15L23 0L9 -2Z'), INK);
    F(g, circ(22, -12, 6), c); base(g, P('M62 -24Q96 -16 85 23L48 9Z'), INK, b);
  }
] : L;
function star(x, y, n, R, r, a = 0) { const p = []; for (let i = 0; i < n * 2; i++) { const t = a - Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R; p.push([x + Math.cos(t) * q, y + Math.sin(t) * q]); } return poly(p); }
// The user's own pictures, by the name a club's `logo` has: { url, image }. They come from the browser's database (app/logostore.js) or a league file and are never part of the game.
export const pictures = new Map();
// a club without an emblem of its own: its letters in a ring
function letters(g, team) {
  const [a, b, c] = team.col, gap = q => Math.abs(lum(q) - lum(a)), ink = [b, c, W, INK].find(q => gap(q) > .25) || (lum(a) > .3 ? INK : W); base(g, circ(0, 0, 90), INK, a, ink); S(g, circ(0, 0, 76), ink, 5);
  g.font = `${team.abbr.length > 3 ? 62 : 78}px Anton, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(team.abbr, 0, 4, 128);
}
const BOX = 208; // how much of the 216 a picture may fill
export function logo(g, team, x, y, size) {
  g.save(); g.translate(x, y); g.scale(size / 216, size / 216); const pic = team.logo && pictures.get(team.logo);
  if (pic) { const { width: w, height: h } = pic.image, k = BOX / Math.max(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(pic.image, -w * k / 2, -h * k / 2, w * k, h * k); } else if (emblems[team.emblem]) emblems[team.emblem](g, ...team.col); else letters(g, team); g.restore();
}
