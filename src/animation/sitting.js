// A man on a chair: hips on the seat, feet on the floor, hands wherever the pose wants them, and getting up out of it and back down again.
// Clapping, pointing and the rest are the captured clips, carried on whatever the trunk is doing. Plain maths only, like anim.js.
import { Rig, kit } from './anim.js';
import { STANDS, swell } from './idles.js';
import { clamp, len, mix, sm } from '../math.js';
const { V, M3, nz, mv, mm, mT, q2m, axm, fr } = kit, SIDES = ['L', 'R'], sign = i => i ? -1 : 1;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/* A pose is made of
   back: how far pelvis, lower spine, upper spine and chest pitch forward, in radians; nod: the same for the head when he isn't watching anything; eyes: how much he watches, 0 to 1
   roll, twist: the trunk to his left; round: the shoulders drawn forward, in radians; slide: hips forward on the seat, in metres
   feet: [out from the middle, forward of the middle of the seat, heel up 0 to 1, toes out in radians], left then right; open: how far the knees fall outward
   hand(c, i): where hand i goes, 0 left and 1 right. c holds places on his body (see Sitter.places). p: the wrist, f: along the fingers, n: out of the palm, e: roughly where the elbow is, fold: fingers closed
   Lopsided poses are written with the left hand leading and are mirrored for half the men. */
export const POSES = {
  // on the floor with his back to the scorer's table, wrists over his knees, waiting to go in
  floor: { back: [-.20, .02, .16, .24], nod: .02, eyes: 1, roll: .02, twist: 0, slide: .02, feet: [[.21, .50, 0, .22], [.23, .44, 0, .24]], open: .36, hand: (c, i) => ({ p: c.thigh(i, .97, .095, -.03), f: c.dir(-sign(i) * .42, -.60, .68), n: c.dir(-sign(i) * .20, -.72, -.62), e: c.thigh(i, .52, .24, .07), fold: .22 }) },
  // on the floor with his knees up and a camera at his eye, one hand on it and the other under the lens
  shoot: { back: [-.12, .10, .26, .36], nod: 0, eyes: 1, roll: 0, twist: 0, slide: 0, feet: [[.19, .50, 0, .20], [.20, .55, 0, .22]], open: .34, hand: (c, i) => i ? { p: c.face(-.085, -.075, .125), f: c.turnHead(.10, .22, .97), n: c.turnHead(.97, 0, -.10), e: c.thigh(1, .85, .16, .04), fold: .45 } : { p: c.face(.055, -.125, .20), f: c.turnHead(-.30, .20, .93), n: c.turnHead(-.05, .97, -.20), e: c.thigh(0, .85, .16, .04), fold: .35 } },
  // the camera down between his knees while he waits
  lower: { back: [.02, .22, .34, .40], nod: .1, eyes: 1, roll: 0, twist: 0, slide: 0, feet: [[.19, .50, 0, .20], [.20, .55, 0, .22]], open: .40, hand: (c, i) => i ? { p: c.knees(-.10, .035, -.09), f: c.dir(.10, -.34, .93), n: c.dir(.98, 0, -.10), e: c.thigh(1, .45, .10, .14), fold: .45 } : { p: c.knees(.055, -.02, -.02), f: c.dir(-.30, -.36, .88), n: c.dir(-.05, .93, .35), e: c.thigh(0, .45, .10, .14), fold: .35 } },
  // forearms on the knees, hands together, following the ball
  forward: { back: [.42, .60, .74, .84], nod: .1, eyes: 1, roll: .02, twist: 0, slide: .03, feet: [[.20, .43, 0, .22], [.21, .40, 0, .24]], open: .42, hand: (c, i) => ({ p: c.knees(sign(i) * .045, .035, .20 - i * .02), f: c.dir(-sign(i) * .52, -.42, .74), n: c.dir(-sign(i) * .80, -.10, -.55), e: c.thigh(i, .80, .11, .03), fold: .30 }) },
  // the same with one hand rubbing the other's knuckles, more upright
  ready: { back: [.24, .34, .42, .46], nod: .1, eyes: 1, roll: -.02, twist: .05, slide: .05, feet: [[.21, .36, .55, .20], [.22, .45, 0, .24]], open: .40, hand: (c, i) => ({ p: c.thigh(i, .74, .105, -.01), f: c.dir(-sign(i) * .35, -.42, .84), n: c.dir(-sign(i) * .08, -.92, -.38), e: c.out(i, .20, -.24, .02), fold: .12 }) },
  // back in the chair, hands on his thighs
  back: { back: [-.30, -.20, -.10, -.02], nod: .05, eyes: 1, roll: 0, twist: 0, slide: .05, feet: [[.22, .52, 0, .30], [.21, .48, 0, .26]], open: .46, hand: (c, i) => ({ p: c.thigh(i, .50, .100, -.02), f: c.dir(-sign(i) * .42, -.10, .90), n: c.dir(-sign(i) * .12, -.99, -.05), e: c.out(i, .17, -.26, -.05), fold: .10 }) },
  // arms folded as they are when he stands, legs out in front
  folded: { back: [-.34, -.22, -.09, .02], nod: .06, eyes: 1, roll: 0, twist: 0, round: STANDS.folded.round, slide: .07, feet: [[.17, .64, 0, .30], [.17, .58, 0, .24]], open: .30, lead: true, hand: (c, i, a) => { const h = STANDS.folded.hand(c, i, a); return { ...h, e: c.out(i, ...h.pole) }; } },
  // chin on his fist, the other forearm across his lap
  chin: { back: [.36, .54, .68, .76], nod: .05, eyes: .75, roll: .07, twist: -.04, slide: .03, feet: [[.20, .42, 0, .22], [.22, .36, .4, .24]], open: .36, lead: true, hand: (c, i, a) => i === a ? { p: c.face(sign(i) * .045, -.150, .075), f: c.dir(-sign(i) * .55, .62, -.30), n: c.dir(-sign(i) * .35, .12, -.90), e: c.thigh(i, .74, .115, .02), fold: .62 } : { p: c.thigh(i, .66, .110, -.075), f: c.dir(-sign(i) * .90, -.16, .28), n: c.dir(0, -.97, -.18), e: c.out(i, .15, -.27, .04), fold: .15 } },
  // spent: head down, arms hanging between the knees
  spent: { back: [.50, .74, .92, 1.04], nod: .30, eyes: 0, roll: 0, twist: 0, slide: .02, feet: [[.23, .42, 0, .26], [.23, .44, 0, .24]], open: .52, hand: (c, i) => ({ p: c.knees(sign(i) * .060, -.13, .10 + i * .025), f: c.dir(-sign(i) * .30, -.90, .26), n: c.dir(-sign(i) * .85, -.05, -.45), e: c.thigh(i, .84, .105, .01), fold: .34 }) },
  // one arm along the back of the next chair, which has to be empty
  sprawl: { back: [-.32, -.20, -.10, -.04], nod: .05, eyes: 1, roll: -.05, twist: .16, slide: .07, feet: [[.26, .50, 0, .34], [.20, .60, 0, .24]], open: .50, lead: true, hand: (c, i, a) => i === a ? { p: c.at(sign(i) * .60, 1.00, -.27), f: c.dir(sign(i) * .55, -.72, .38), n: c.dir(-sign(i) * .30, -.42, -.80), e: c.at(sign(i) * .42, 1.06, -.26), fold: .20 } : { p: c.thigh(i, .52, .100, -.02), f: c.dir(-sign(i) * .40, -.10, .90), n: c.dir(-sign(i) * .1, -.99, -.05), e: c.out(i, .18, -.25, -.04), fold: .12 } },
  // on the edge of the chair, about to get up
  edge: { back: [.40, .50, .56, .58], nod: 0, eyes: 1, roll: 0, twist: 0, slide: .13, feet: [[.20, .42, .15, .16], [.20, .40, .30, .18]], open: .30, hand: (c, i) => ({ p: c.thigh(i, .78, .100, .0), f: c.dir(-sign(i) * .55, -.35, .75), n: c.dir(-sign(i) * .05, -.95, -.30), e: c.out(i, .24, -.18, .0), fold: .15 }) },
  // a coach's notes on his lap
  notes: { back: [.02, .10, .20, .26], nod: .34, eyes: .25, roll: 0, twist: 0, slide: 0, feet: [[.13, .42, 0, .14], [.13, .44, 0, .14]], open: .16, lead: true, hand: (c, i, a) => i === a ? { p: c.knees(sign(i) * .155, .120, -.17), f: c.dir(-sign(i) * .62, -.08, .72), n: c.dir(-sign(i) * .45, .88, .1), e: c.out(i, .10, -.28, -.02), fold: .42 } : { p: c.knees(sign(i) * .070, .190, -.20), f: c.dir(-sign(i) * .48, -.42, .76), n: c.dir(-sign(i) * .50, -.80, .20), e: c.out(i, .13, -.26, -.02), fold: .55 } }
};
// what one hand can do on its own while the rest of him stays as he is. t runs from 0 to 1; the result is a hand target and how strongly it holds
const ONE = {
  drink: (c, i, t) => ({ p: c.face(sign(i) * .070, -.085, .175), f: c.turnHead(-sign(i) * .92, .16, .10), n: c.turnHead(-sign(i) * .30, -.10, -.94), e: c.out(i, .26, -.10, .20), fold: .55, w: sm(.04, .24, t) * (1 - sm(.80, .97, t)), tip: sm(.26, .40, t) * (1 - sm(.68, .80, t)) }),
  wipe: (c, i, t) => ({ p: c.face(sign(i) * (.075 + .025 * Math.sin(t * 26)), -.115 + .045 * Math.cos(t * 13), .140), f: c.turnHead(-sign(i) * .50, .80, .12), n: c.turnHead(-sign(i) * .20, .05, -.97), e: c.out(i, .20, -.20, .18), fold: .30, w: sm(.05, .25, t) * (1 - sm(.78, .96, t)), tip: 0 }),
  // Mirror the shooter's release, wrist breaking forward after the elbow straightens.
  release: (c, i, t) => {
    const reach = sm(.09, .38, t), snap = sm(.27, .44, t);
    return { p: c.out(i, -.045, .26 + .29 * reach, .25 + .08 * reach), f: c.dir(0, .95 - 1.58 * snap, .32 + .43 * snap),
      n: c.dir(0, -.32 - .43 * snap, .95 - 1.58 * snap), e: c.out(i, .05, -.12, .35),
      fold: .09, w: sm(0, .23, t) * sm(1, .78, t), tip: 0 };
  },
  // Both palms scooping upwards, urging a second effort under the basket.
  lift: (c, i, t) => {
    const beat = .5 - .5 * Math.cos(t * Math.PI * 6);
    return { p: c.out(i, -.035, -.23 + .41 * beat, .49 - .09 * beat), f: c.dir(0, .16, .99),
      n: c.dir(-sign(i) * .18, .97, -.16), e: c.out(i, .12, -.33, .09),
      fold: .2, w: sm(0, .14, t) * sm(1, .82, t), tip: 0 };
  },
  // a towel swung round overhead
  wave: (c, i, t) => { const a = t * Math.PI * 2 * 5.5 * -sign(i), x = Math.cos(a), z = Math.sin(a); return { p: c.out(i, .08 + .18 * x, .43, .06 + .18 * z), f: c.dir(sign(i) * (.12 + .42 * x), .86, .10 + .42 * z), n: c.dir(-sign(i) * .25, -.15, .95), e: c.out(i, .26, .16, .10), fold: .92, w: sm(.0, .12, t) * (1 - sm(.88, 1, t)), tip: 0 }; },
  head: (c, i, t) => ({ p: c.face(sign(i) * .125, .085, -.015), f: c.turnHead(-sign(i) * .80, .52, -.10), n: c.turnHead(-sign(i) * .60, -.75, 0), e: c.out(i, .30, .10, .10), fold: .12, w: sm(.03, .16, t) * (1 - sm(.84, .98, t)), tip: 0 })
};
const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export class Sitter extends Rig {
  // seat: { x, z, yaw, h } the middle of the chair, the way it faces and how high it is
  constructor(lib, scale, build, seat) {
    super(lib, scale, build); this.seat = seat; this.from = this.to = POSES.back; this.fromA = this.toA = 0; this.mixT = 1; this.up = 0; this.breath = Math.random() * 6; this.tip = 0; this.soft = [null, null]; this.leg0 = null;
  }
  // the rest directions of thigh and shin, for the length and set of this man's own legs
  legs() {
    const C = this.L.C, o = this.off, v = n => [0, 1, 2].map(k => o[C[n] * 3 + k]), to = d => { const m = fr(new Float32Array(d), new Float32Array(Z), M3()); return mT(m, 0, M3()); }; this.leg0 = SIDES.map(q => { const t = v(q + ' Calf'), c = v(q + ' Foot'), f = v(q + ' Toe0'); return { l1: len(t), l2: len(c), T: to(t), C: to(c), toe: f }; }); this.legOff = o;
  }
  // take up another pose over `sec` seconds; lead: which hand leads in a lopsided one
  settle(name, lead = 0, sec = 1.2) { const p = POSES[name]; if (p === this.to && lead === this.toA) return; this.from = this.now(); this.fromA = this.toA; this.to = p; this.toA = lead; this.mixT = 0; this.mixS = sec; }
  // the pose he is in this moment, also half-way between two
  now() {
    const { from: a, to: b, fromA, toA } = this, k = sm(0, 1, this.mixT), side = (p, lead) => p.lead && lead ? -1 : 1, A = side(a, fromA), B = side(b, toA); if (k >= 1 && B > 0) return b; const n = q => mix(a[q], b[q], k), F = (p, s, i) => p.feet[s < 0 ? 1 - i : i];
    const h = a.hand, g = b.hand; return { back: b.back.map((v, i) => mix(a.back[i], v, k)), nod: n('nod'), eyes: n('eyes'), roll: mix(a.roll * A, b.roll * B, k), twist: mix(a.twist * A, b.twist * B, k), round: mix(a.round || 0, b.round || 0, k), slide: n('slide'), open: n('open'), feet: [0, 1].map(i => F(b, B, i).map((v, q) => mix(F(a, A, i)[q], v, k))),
      hand: (c, i) => { const y = g(c, i, toA); if (k >= 1) return y; const x = h(c, i, fromA); return { p: lerp3(x.p, y.p, k).map((v, q) => q === 1 ? v + .05 * Math.sin(Math.PI * k) : v), f: lerp3(x.f, y.f, k), n: lerp3(x.n, y.n, k), e: lerp3(x.e, y.e, k), fold: mix(x.fold, y.fold, k) }; } };
  }
  // places on his body, in world space, for the hands
  places() {
    const { P, G, s: S, L } = this, C = L.C, W = this.Y, O = this.seat, up = this.up, on = (b, x, y, z) => { const v = mv(G, C[b] * 9, [x, y, z], [0, 0, 0]), i = C[b] * 3; return [P[i] + v[0] * S, P[i + 1] + v[1] * S, P[i + 2] + v[2] * S]; }, dir = (x, y, z) => mv(W, 0, [x, y, z], [0, 0, 0]), bone = n => { const i = C[n] * 3; return [P[i], P[i + 1], P[i + 2]]; };
    const knee = SIDES.map(q => bone(q + ' Calf')), hip = SIDES.map(q => bone(q + ' Thigh')), girth = 1 + ((this.girth || 1) - 1) * .7, add = (a, x, y, z) => { const d = dir(x, y, z); return [a[0] + d[0] * S, a[1] + d[1] * S, a[2] + d[2] * S]; };
    return { dir, up, at: (x, y, z) => { const d = dir(x, 0, z); return [O.x + d[0], y, O.z + d[2]]; }, thigh: (i, t, h, x) => add(lerp3(hip[i], knee[i], t), sign(i) * x, h * girth, 0), knees: (x, y, z) => add(lerp3(knee[0], knee[1], .5), x, y, z), chest: (x, y, z) => { const h = (L.like || L).H.Spine2, k = L.size || 1; return on('Spine2', (x - h[0]) * this.broad.chest * k, (y - h[1]) * k, (z - h[2] + swell(this.broad, y)) * k); }, turn: (x, y, z) => mv(G, C.Spine2 * 9, [x, y, z], [0, 0, 0]),
      face: (x, y, z) => on('Head', x, y + .095, z + .035), turnHead: (x, y, z) => mv(G, C.Head * 9, [x, y, z], [0, 0, 0]), out: (i, x, y, z) => { const a = bone(SIDES[i] + ' UpperArm'); return add(a, sign(i) * x, y, z); } };
  }
  /* s: { stand 0..1 how far up he is, hop: metres off the floor, gest: { clip, t, len } | null, trick: { n, hand, t, len } | null, look: [x, y, z], eyes: 0..1 overrides the pose's own, puff: 0..1 out of breath,
     jig: [left, right] 0..1 a restless heel, lean: extra forward pitch, talk: -1..1 turned to a neighbour } */
  pose(s, dt) {
    const L = this.L, C = L.C, S = this.s, G = this.G, P = this.P, O = this.seat, acc = this.acc, yaw = this.yaw = O.yaw; if (this.legOff !== this.off) this.legs(); this.mixT = Math.min(1, this.mixT + dt / (this.mixS || 1)); const up = this.up = clamp(s.stand || 0, 0, 1), r = sm(0, 1, up), p = this.now(), W = axm(Y, yaw, this.Y || (this.Y = M3())), tm = this.tm || (this.tm = M3()), t2 = this.t2 || (this.t2 = M3()), rel = this.rel || (this.rel = M3());
    // ---- what the captured body does: breathing at rest, or a gesture
    this.idleT += dt; acc.q.fill(0); acc.r.fill(0); acc.w = 0; L.add(acc, 'idle', this.idleT, 1); this.norm(acc); const g = s.gest; if (g) { if (this.gn !== g.clip || g.t < this.gt) { this.gw = Math.min(this.gw, .25); this.gn = g.clip; } this.gt = g.t; const left = g.len - g.t; this.gw += ((left < .3 ? 0 : 1) - this.gw) * (1 - Math.exp(-dt * (left < .3 ? 9 : 7))); } else this.gw *= Math.exp(-dt * 7);
    if (this.gw > .01 && this.gn) { const b = this.b || (this.b = { q: new Float32Array(L.n * 4), r: V(), w: 0 }), q = acc.q; b.q.fill(0); b.r.fill(0); b.w = 0; L.add(b, this.gn, this.gt, 1); this.norm(b); const w = this.gw; for (let i = 0; i < L.n * 4; i += 4) { let d = 0; for (let j = 0; j < 4; j++) d += q[i + j] * b.q[i + j]; const e = d < 0 ? -w : w; for (let j = 0; j < 4; j++) q[i + j] = q[i + j] * (1 - w) + b.q[i + j] * e; } this.norm(acc); for (let j = 0; j < 3; j++) acc.r[j] = mix(acc.r[j], b.r[j], w); }
    const K = this.cl || (this.cl = new Float32Array(L.n * 9)); for (let i = 0; i < L.n; i++) q2m(acc.q, i * 4, K, i * 9);
    // ---- trunk: the pose's own curve when seated, the captured one when up, and a bow forward on the way between them
    const puff = s.puff || 0; this.breath += dt * mix(1.55, 4.6, puff); const air = Math.sin(this.breath) + .25 * Math.sin(this.breath * 2 + .6), bow = .62 * Math.sin(Math.PI * clamp(up * 1.12, 0, 1)) * (1 - .4 * up), talk = (s.talk || 0) * (1 - r), a = this.v2 || (this.v2 = V()), d = this.v3 || (this.v3 = V()), busy = this.gw * (1 - r);
    ['Pelvis', 'Spine', 'Spine1', 'Spine2'].forEach((b, k) => {
      const o = C[b] * 9, u = [.35, .6, .85, 1][k], pitch = mix(p.back[k], k ? .10 : .06, busy * .55 * (p.back[k] > 0 ? 1 : 0)) + (s.lean || 0) * u - air * mix(.007, .030, puff) * [0, -.3, .5, 1][k], turn = p.twist * u + talk * .30 * u; axm(Y, turn, tm); axm(X, pitch, t2); mm(tm, 0, t2, 0, tm, 0); axm(Z, -p.roll * u - talk * .10 * u, t2); mm(tm, 0, t2, 0, tm, 0);
      if (r > 0) { axm(X, bow * [.7, .85, 1, 1][k], t2); mm(t2, 0, K, o, t2, 0); for (let j = 0; j < 9; j++) tm[j] = tm[j] * (1 - r) + t2[j] * r; if (r < 1) { a[0] = tm[0]; a[1] = tm[3]; a[2] = tm[6]; d[0] = tm[1]; d[1] = tm[4]; d[2] = tm[7]; fr(a, d, tm); } } mm(W, 0, tm, 0, G, o);
    });
    // head and arms ride on the chest as they do in the clip; the clip's own chest is the reference
    mT(K, C.Spine2 * 9, rel); mm(G, C.Spine2 * 9, rel, 0, rel, 0); for (const b of ['Neck', 'Head', ...SIDES.flatMap(q => ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map(n => `${q} ${n}`))]) mm(rel, 0, K, C[b] * 9, G, C[b] * 9);
    axm(mv(W, 0, X, [0, 0, 0]), p.nod * (1 - r), tm); mm(tm, 0, G, C.Head * 9, G, C.Head * 9); axm(mv(W, 0, X, [0, 0, 0]), p.nod * .5 * (1 - r), tm); mm(tm, 0, G, C.Neck * 9, G, C.Neck * 9); { const lift = air * mix(.012, .055, puff), ax = mv(W, 0, Z, [0, 0, 0]); const round = (p.round || 0) * (1 - r), up = mv(G, C.Spine2 * 9, Y, [0, 0, 0]); for (const i of [0, 1]) { const o = C[SIDES[i] + ' Clavicle'] * 9; axm(ax, sign(i) * lift, tm); mm(tm, 0, G, o, G, o); axm(up, -sign(i) * round, tm); mm(tm, 0, G, o, G, o); } }
    const eyes = this.eyesW = (this.eyesW ?? 1) + ((s.eyes ?? mix(p.eyes, 1, r)) - (this.eyesW ?? 1)) * (1 - Math.exp(-dt * 4)); if (s.look) this.gaze({ look: s.look, lookW: eyes, x: O.x, z: O.z }, dt);
    // ---- hips and feet. Everything below is in metres in front of the middle of the chair; feet slide back under him before he gets up
    const tuck = sm(0, .35, up), hop = (s.hop || 0) * sm(.8, 1, up), toe = [0, 1].map(i => { const [x, z, heel, out] = p.feet[i], j = s.jig ? s.jig[i] * (1 - tuck) : 0; return { x: mix(x, .155, tuck) * S * sign(i), z: mix(z * mix(1, S * this.leg, .8), .415 * S, tuck), heel: Math.max(heel * (1 - tuck), j), out: mix(out, .18, tuck) }; });
    const thick = .098 * S * (1 + ((this.girth || 1) - 1) * .8), sitY = O.h + thick, stand = this.lift(acc.r[1]) * S - .008, z0 = -.095 + p.slide, z1 = (toe[0].z + toe[1].z) / 2 - .118 * S, fwd = sm(0, .62, up), rise = sm(.16, 1, up), hipY = mix(sitY, stand, rise) + hop, hz = mix(z0, z1, fwd), hx = -p.roll * .10 * (1 - r) + acc.r[0] * r;
    const place = (x, y, z, o) => { const v = mv(W, 0, [x, 0, z], [0, 0, 0]); o[0] = O.x + v[0]; o[1] = y; o[2] = O.z + v[2]; return o; }, hip = mv(G, C.Pelvis * 9, L.hipOff, [0, 0, 0]), c = place(hx, hipY, hz, [0, 0, 0]); for (let k = 0; k < 3; k++) P[k + C.Pelvis * 3] = c[k] - hip[k] * S;
    for (const i of [0, 1]) this.setLeg(i, toe[i], p.open * (1 - r), r, hop, place); this.chain();
    // ---- hands
    const b = this.places(), w = (1 - r) * (1 - this.gw), tr = s.trick, h = this.fold || (this.fold = [0, 0]); this.tip = 0; for (const i of [0, 1]) {
      let q = p.hand(b, i, this.toA), k = w; const one = tr && (tr.hand === i || tr.hand === 2) ? ONE[tr.n](b, i, tr.t / tr.len) : null; if (one) { q = { p: lerp3(q.p, one.p, one.w).map((v, j) => j === 1 ? v + .06 * Math.sin(Math.PI * one.w) : v), f: lerp3(q.f, one.f, one.w), n: lerp3(q.n, one.n, one.w), e: lerp3(q.e, one.e, one.w), fold: mix(q.fold, one.fold, one.w) }; k = Math.max(w, one.w); this.tip = Math.max(this.tip, one.tip); }
      h[i] += (mix(this.gw > .1 ? this.gn === 'pump' ? .8 : 0 : .10, q.fold, k) - h[i]) * (1 - Math.exp(-dt * 9)); if (k > .01) { const o = L.arm[i].U * 3, e = [q.e[0] - P[o], q.e[1] - P[o + 1], q.e[2] - P[o + 2]], cy = Math.cos(yaw), sy = Math.sin(yaw), n = 1 / Math.max(.05, len(e)); this.reach(i, { p: q.p, f: q.f, n: q.n, pole: [(cy * e[0] - sy * e[2]) * sign(i) * n, e[1] * n, (sy * e[0] + cy * e[2]) * n] }, k); } this.wrist(i, { yaw, x: O.x, z: O.z }, dt); this.fw[i] = 0; this.gr[i] = h[i];
    }
    return this;
  }
  // bend one leg so that the ball of the foot is where it should be
  setLeg(i, toe, open, r, hop, place) {
    const L = this.L, C = L.C, { G, P, s: S, off: o } = this, q = SIDES[i], R = this.leg0[i], th = C[q + ' Thigh'] * 3, F = C[q + ' Foot'] * 9, W = this.Y, m = this.m1 || (this.m1 = M3()), n = this.m2 || (this.m2 = M3()), hip = mv(G, C.Pelvis * 9, [o[th], o[th + 1], o[th + 2]], [0, 0, 0]); for (let k = 0; k < 3; k++) hip[k] = P[C.Pelvis * 3 + k] + hip[k] * S;
    axm(Y, toe.out * sign(i), m); axm(X, toe.heel * .55, n); mm(m, 0, n, 0, m, 0); mm(W, 0, m, 0, G, F); G.copyWithin(C[q + ' Toe0'] * 9, F, F + 9); if (toe.heel) { axm(Y, toe.out * sign(i), m); mm(W, 0, m, 0, G, C[q + ' Toe0'] * 9); }
    const t = place(toe.x, L.H[q + ' Toe0'][1] * S + hop, toe.z, [0, 0, 0]), a = mv(G, F, R.toe, [0, 0, 0]); for (let k = 0; k < 3; k++) t[k] -= a[k] * S; const l1 = R.l1 * S, l2 = R.l2 * S, d = [t[0] - hip[0], t[1] - hip[1], t[2] - hip[2]], D = len(d), D2 = clamp(D, Math.abs(l1 - l2) + .05, (l1 + l2) * .999); for (let k = 0; k < 3; k++) d[k] /= D;
    const pole = mv(W, 0, [sign(i) * (open + .10), 1 - r, .9], [0, 0, 0]), pd = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2]; for (let k = 0; k < 3; k++) pole[k] -= d[k] * pd; nz(pole); const ca = clamp((l1 * l1 + D2 * D2 - l2 * l2) / (2 * l1 * D2), -1, 1), sa = Math.sqrt(1 - ca * ca), u = [0, 1, 2].map(k => d[k] * ca + pole[k] * sa), v = [0, 1, 2].map(k => d[k] * D2 - u[k] * l1);
    // the kneecap points where the thigh is heading, and the shin's front the same way
    const front = mv(W, 0, [sign(i) * (open * .5 + toe.out * .6), 1 - r, .55 + r], [0, 0, 0]); fr(new Float32Array(u), front, m); mm(m, 0, R.T, 0, G, C[q + ' Thigh'] * 9); fr(new Float32Array(v), mv(W, 0, [Math.sin(toe.out * sign(i)), .25 * (1 - r), Math.cos(toe.out)], [0, 0, 0]), m); mm(m, 0, R.C, 0, G, C[q + ' Calf'] * 9);
  }
  // joints from the hips outward
  chain() { const { L, P, G, s: S, off: o } = this, v = this.v4 || (this.v4 = V()), h = this.v5 || (this.v5 = V()); for (const i of L.order) { const p = L.par[i]; if (p < 0) continue; v[0] = o[i * 3]; v[1] = o[i * 3 + 1]; v[2] = o[i * 3 + 2]; mv(G, p * 9, v, h); for (let k = 0; k < 3; k++) P[i * 3 + k] = P[p * 3 + k] + h[k] * S; } }
}
