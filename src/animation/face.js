// What the face is doing: blinks, eyes that lead the head, and expressions that follow the play.
import { clamp, len2, len3, sm } from '../math.js';
import { guardTarget } from './guard.js';
import { WOMEN } from '../mode.js';
import { CELEBRATIONS } from './celebrations.js';
import { YELLS, bearing } from '../characters/bearing.js';
export const EX = ['blink', 'jaw', 'smile', 'effort', 'sad', 'brow', 'focus', 'blow', 'part', 'down', 'shut'], NE = EX.length, I = Object.fromEntries(EX.map((n, i) => [n, i]));
const GLAD = new Set(['clap', 'clap2', 'pump', 'arms', 'wave']), DOWN = new Set(['deny', 'angry', 'face', 'sad']);
// Small things a face does while nothing much happens: how usual, how long in seconds, and what it does at strength k with t seconds gone
const TICS = [
  [2.2, 1.1, (g, k) => { g[I.blow] = Math.min(g[I.blow], -.30 * k); }], // presses his lips together
  [.6, 1.0, (g, k) => { g[I.blow] = Math.max(g[I.blow], .25 * k); }], // purses them
  [1.8, .9, (g, k) => { g[I.brow] += .55 * k; }], [1.3, 1.6, (g, k) => { g[I.smile] += .40 * k; }], [1.0, 1.2, (g, k) => { g[I.effort] += .15 * k; g[I.focus] += .3 * k; }],
  [2.4, 2.2, (g, k, t) => { const s = Math.max(0, Math.sin(t * 13) * .6 + Math.sin(t * 7.7 + 1) * .5); g[I.jaw] += .26 * k * s; g[I.part] += .30 * k * (1 - s); g[I.brow] += .15 * k; }], // says something
  [1.2, 3.0, (g, k, t) => { g[I.jaw] += .07 * k * (.5 + .5 * Math.sin(t * 9)); g[I.blow] -= .12 * k; }] // chews
], USUAL = TICS.reduce((t, l) => t + l[0], 0);
// The upper lid travels about 7.5 mm in the "down" shape. Reverse
// a little of it as the eye turns up, stopping at a lift of 1.8 mm.
const lidTravel = pitch => pitch > 0 ? -.24 * (1 - Math.exp(-9 * pitch)) : .9 * sm(0, -.36, pitch);
const pulse = (t, start, rise, hold, end) => sm(start, rise, t) * (1 - sm(hold, end, t));
export class Face {
  constructor(p, mood = 1) { this.p = p; this.know(); this.idle = 1 + Math.random() * 6; this.tic = null; this.mood = mood; this.w = new Float32Array(NE); this.g = new Float32Array(NE); this.eye = [0, 0]; this.drift = [0, 0]; this.fix = 0; this.bl = 1 + Math.random() * 3; this.bt = -1; this.glance = 0; this.gp = null; this.br = Math.random() * 6; this.heat = 0; this.joy = 0; this.low = 0; this.sigh = 4 + Math.random() * 8; this.w[I.shut] = 1; }
  know() {
    this.who = this.p.pl;
    this.b = bearing(this.who);
    this.yell = this.b.yell;
    this.fouls = this.p.st?.pf ?? 0;
    this.shot = this.contact = this.reaction = null;
    this.resolved = false;
  }
  // The same floor slot may now belong to a substitute. Keep the rig,
  // but shed the outgoing player's fatigue, expression and gaze target.
  reset() {
    this.know();
    this.heat = this.joy = this.low = this.glance = 0;
    this.gp = this.m = this.tic = null;
    this.bt = -1;
    this.ax = this.ay = this.fix = 0;
    this.eye.fill(0);
    this.p.rig.eye[3] = 0;
    this.w.fill(0);
    this.w[I.shut] = 1;
  }
  // Follow the shot itself. A rebound can clear it between two rendered
  // frames, and a ball rattling on the rim still has a chance to go in.
  readPlay(G, dt, aiming) {
    const p = this.p, shot = G.ball.shot, foul = G.fouls?.pending;
    if (this.reaction && (this.reaction.t += dt) > 1.6) this.reaction = null;
    const last = this.shot;
    if (last && last !== shot && !this.resolved) this.result(last);
    if (shot?.by === p && (!shot.line || shot.line === p.st)) {
      if (shot !== last) this.resolved = false;
      if (!this.resolved && (shot.done || shot.scored)) {
        this.result(shot);
        this.resolved = true;
      }
      this.shot = shot;
    } else this.shot = null;

    const count = p.st?.pf ?? 0;
    if (count > this.fouls) this.reaction = { kind: 'whistle', t: 0 };
    this.fouls = count;
    if (foul && foul !== this.contact && foul.p === p && !foul.shot.scored) this.reaction = { kind: 'contact', t: 0 };
    this.contact = foul;
    // Named celebrations and the final result have their own timing.
    if (p.cel || p.emo || aiming) this.reaction = null;
  }
  result(s) {
    if (s.late || s.given || s.fouled && !s.scored) return;
    const strength = s.ft ? .55 : s.dunk || s.pts === 3 || s.fouled ? 1 : .78;
    this.reaction = { kind: s.scored ? 'make' : 'miss', t: 0, strength };
  }
  // Short, overlapping movements. The lids can react before the jaw
  // and the mouth can relax before the brow. Return extra lid closure.
  respond() {
    const { kind, t, strength = 1 } = this.reaction, g = this.g;
    const k = strength * clamp(this.mood, .72, 1.12);
    if (kind === 'miss') {
      const pinch = k * pulse(t, .05, .18, .29, .58);
      const sigh = k * pulse(t, .26, .52, .70, 1.16);
      const frown = k * pulse(t, .10, .35, .63, 1.36);
      g[I.smile] *= 1 - Math.min(1, 1.4 * frown);
      g[I.sad] = Math.max(g[I.sad], .80 * frown);
      g[I.focus] += .40 * pinch;
      g[I.brow] += .32 * sigh;
      g[I.blow] = g[I.blow] * (1 - frown) - .47 * pinch + .65 * sigh;
      g[I.jaw] = g[I.jaw] * (1 - .85 * pinch) + .13 * sigh;
      g[I.part] *= 1 - .82 * pinch;
      return .78 * pinch;
    }
    if (kind === 'contact') {
      const brace = pulse(t, 0, .065, .14, .36);
      g[I.effort] = Math.max(g[I.effort], .85 * brace);
      g[I.jaw] = Math.max(g[I.jaw], .34 * pulse(t, .05, .18, .24, .48));
      return .84 * brace;
    }
    if (kind === 'whistle') {
      // A quick look of disbelief, then two syllables of protest.
      const surprise = pulse(t, .05, .20, .31, .58);
      const protest = pulse(t, .29, .53, .91, 1.42);
      const speech = .39 * pulse(t, .34, .46, .51, .65) + .29 * pulse(t, .63, .76, .83, 1.03);
      g[I.brow] = Math.max(g[I.brow], .94 * surprise);
      g[I.focus] = Math.max(g[I.focus], .86 * protest);
      g[I.jaw] = Math.max(g[I.jaw], .19 * surprise + speech);
      g[I.part] = Math.max(g[I.part], .33 * surprise + .19 * protest);
      g[I.blow] -= .26 * pulse(t, .93, 1.07, 1.20, 1.43);
      return .14 * protest;
    }
    // A quick eyebrow lift leads the smile. Leave the sustained response
    // to the player's own celebration style.
    const lift = k * pulse(t, .025, .135, .20, .46);
    const smile = k * pulse(t, .14, .39, .69, 1.34);
    g[I.brow] = Math.max(g[I.brow], .64 * lift);
    g[I.smile] = Math.max(g[I.smile], (this.yell === 'cool' ? .42 : .76) * smile);
    g[I.focus] *= 1 - .75 * smile;
    return .12 * smile;
  }
  // where he is looking: the ball, his man, the rim, or somewhere else while play is stopped
  target(G, dt) { if (this.p.cel) return null; const p = this.p, b = G.ball, own = b.own === p, a = p.act, A = p.A || {}; if ((this.glance -= dt) < 0) { this.glance = .7 + Math.random() * 2.2; const r = Math.random(); if (p.emo) this.gp = null; else if (own && !a) this.gp = r < .35 ? 'rim' : r < .72 ? 'mate' : A.who ? 'man' : 'rim'; else if (G.phase === 'live' && !G.o.solo) this.gp = r < .72 ? 'ball' : r < .9 ? 'man' : 'ahead'; else this.gp = r < .4 ? 'ahead' : r < .7 ? 'mate' : 'ball'; if (this.gp === 'mate') { const l = G.p.filter(q => q !== p && q.team === p.team && !q.off); this.m = l[Math.floor(Math.random() * l.length)]; if (!this.m) this.gp = 'ball'; } }
    if (a && a.name === 'shot' || a && a.name === 'layup') return [0, 3.05, G.hoop(p.team)];
    if (b.st === 'shot' || b.st === 'free' && b.shot && !b.shot.done) return [b.x, b.y, b.z];
    const guard = guardTarget(G, p, true);
    if (guard) return guard;
    const k = this.gp, q = k === 'mate' ? this.m : k === 'man' ? A.who : null; if (q) return [q.x, 1.7 * q.s, q.z]; if (k === 'rim') return [0, 3.05, G.hoop(p.team)]; if (k === 'ball') return [b.x, b.y, b.z]; return null; }
  // Target in head coordinates, measured from between the eyes.
  aim(T) {
    const p = this.p, R = p.rig, C = R.L.C.Head, M = R.G, c = C * 9;
    let y = this.ax || 0, q = this.ay || 0, convergence = 0;
    if (T) {
      const x = T[0] - R.P[C * 3], h = T[1] - R.P[C * 3 + 1], z = T[2] - R.P[C * 3 + 2];
      const H = R.L.H, scale = p.s * (R.hd || 1);
      const lx = M[c] * x + M[c + 3] * h + M[c + 6] * z;
      const ly = M[c + 1] * x + M[c + 4] * h + M[c + 7] * z - (H?.LEye ? H.LEye[1] - H.Head[1] : .1) * scale;
      const lz = M[c + 2] * x + M[c + 5] * h + M[c + 8] * z - (H?.LEye ? H.LEye[2] - H.Head[2] : 0) * scale;
      const distance = Math.max(.001, len3(lx, ly, lz)), visible = sm(0, .32, lz / distance);
      y = visible * clamp(Math.atan2(lx, lz), -.5, .5);
      q = visible * clamp(Math.atan2(ly, len2(lx, lz)), -.36, .32);
      // Half the interocular distance subtends a larger angle at close range.
      convergence = visible * Math.min(.045, .032 * scale / distance) * Math.cos(y);
    }
    this.yaw = y; this.pitch = q; this.convergence = convergence;
  }
  // The studio clock is stopped. Settle both eyes on the lens without
  // waiting for a fixation or carrying over the previous man's expression.
  portrait(lens) {
    this.know();
    this.aim(lens);
    const eye = this.p.rig.eye;
    eye[0] = this.yaw; eye[1] = this.pitch; eye[3] = this.convergence;
    this.w.fill(0);
    this.w[I.shut] = 1;
    this.w[I.down] = lidTravel(this.pitch);
    this.w[I.blink] = this.b.lid * (1 - Math.max(0, this.w[I.down]));
    if (WOMEN) {
      // Carry a little of her resting expression into the portrait.
      // The mouth stays closed and the lower lid rises with the cheek.
      const [left, right] = this.b.rest;
      const smile = clamp(.22 * (left.lift + right.lift) - .06, .045, .255);
      this.w[I.smile] = smile;
      // A full smile opens the middle of the lips by about 3 mm.
      // Counter that travel with the 6.5 mm lip-parting shape.
      this.w[I.part] = -.44 * smile;
      this.w[I.blink] += .10 * smile * (1 - this.w[I.blink]);
    }
    eye[2] = this.w[I.blink];
  }
  update(G, dt) {
    const p = this.p, R = p.rig, g = this.g, w = this.w, a = p.act, sp = len2(p.vx, p.vz), A = p.A || {}, live = G.phase === 'live', own = G.ball.own === p; dt = clamp(dt, 0, .1); g.fill(0);
    if (p.pl !== this.who) this.reset();
    // Track the target every frame. Only the small fixation offsets are intermittent.
    const T = this.target(G, dt);
    const aiming = a && (a.name === 'shot' || a.name === 'layup') && a.t < (a.rel ?? .5);
    this.readPlay(G, dt, aiming);
    if ((this.fix -= dt) < 0) {
      this.fix = .18 + Math.random() * .42;
      this.drift[0] = (Math.random() - .5) * .016;
      this.drift[1] = (Math.random() - .5) * .012;
      if (!T && Math.random() < .3) { this.ax = (Math.random() - .5) * .5; this.ay = (Math.random() - .6) * .2; }
    }
    this.aim(T);
    const { yaw: y, pitch: q, convergence } = this;
    const rate = 18 + 25 * sm(.04, .26, len2(y - this.eye[0], q - this.eye[1]));
    const ke = 1 - Math.exp(-dt * rate);
    this.eye[0] += (y + this.drift[0] - this.eye[0]) * ke;
    this.eye[1] += (q + this.drift[1] - this.eye[1]) * ke;
    R.eye[0] = this.eye[0]; R.eye[1] = this.eye[1];
    R.eye[3] = (R.eye[3] || 0) + (convergence - (R.eye[3] || 0)) * (1 - Math.exp(-dt * 12));
    // Defer a new blink during the aim. Close quickly, pause, then open more slowly.
    if (this.bt < 0 && !aiming && (this.bl -= dt) < 0) {
      this.bt = 0; this.bl = Math.random() < .16 ? .22 : 1.6 + Math.random() * 4.2;
    }
    let bk = 0;
    if (this.bt >= 0) {
      this.bt += dt;
      bk = sm(0, .064, this.bt) * (1 - sm(.082, .205, this.bt));
      if (this.bt >= .205) this.bt = -1;
    }
    // how hard he has been working, and how he feels about it
    const tired = G.o.fat ? sm(.62, .12, p.en) : 0, hard = clamp(sm(3.6, 6.2, sp) * .8 + (a ? .5 : 0), 0, 1); this.heat += (Math.max(hard, tired) - this.heat) * (1 - Math.exp(-dt * .9)); const cel = p.cel ? CELEBRATIONS[p.cel.k] : null, gst = !cel && A.g && A.g.n, emo = p.emo, glad = cel ? cel.face !== 'stern' : emo && !DOWN.has(emo) || GLAD.has(gst) || a && a.dunk && a.t > (a.rel || .5) + .35, low = DOWN.has(emo) || DOWN.has(gst), mad = gst === 'angry' || emo === 'angry'; if (glad && this.joy < .05) this.yell = Math.random() < .7 ? this.b.yell : YELLS[Math.floor(Math.random() * 3)]; if (cel && YELLS.includes(cel.face)) this.yell = cel.face; this.joy += ((glad ? 1 : 0) - this.joy) * (1 - Math.exp(-dt * (glad ? 7 : 1.1))); this.low += ((low ? 1 : 0) - this.low) * (1 - Math.exp(-dt * (low ? 6 : 1.2)));
    // sweat builds over the whole game with work and tiredness, dries slowly, and stays with the man when he sits down
    { const W = G.wet || (G.wet = {}), id = p.pl.key, n = G.o.len > 1e6 ? 200 : G.o.len; let v = W[id] ?? .10; v += dt * (live || G.o.solo ? .30 + 1.0 * hard + .9 * tired : -.10) / (n * .85); W[id] = p.wet = clamp(v, .08, 1); }
    this.br += dt * (2 + 5.5 * this.heat); const br = Math.sin(this.br) * .5 + .5, H = this.heat, J = Math.min(1, this.joy * clamp(this.mood, .6, 1.4)), L = this.low;
    const B = this.b, sour = (B.rest[0].sad || 0) + (B.rest[1].sad || 0), hardly = 1 - .7 * clamp(((B.rest[0].focus || 0) + (B.rest[1].focus || 0)) / 2, 0, 1), sweet = clamp(((B.rest[0].lift || 0) + (B.rest[1].lift || 0)) / 2, 0, 1); // what his face at rest shows already
    // Quiet play reads mostly in the eyes. Relax the brow between
    // fixations and let the lips part just ahead of the jaw on a breath.
    const playing = live && !cel && !emo && !gst;
    const tracking = sm(.04, .30, len2(y - this.eye[0], q - this.eye[1]));
    const attention = A.ctx === 'onBall' || own ? .29 : .13;
    g[I.focus] = live ? attention * B.keen * hardly * (1 - .30 * tracking) : 0;
    g[I.jaw] = Math.max(H * (playing ? .045 + .105 * br : .10 + .20 * br), B.open * .07);
    g[I.part] = Math.max(H * (WOMEN ? .11 + .31 * br : playing ? .24 + .075 * Math.sin(this.br + .6) : .45), B.open * .55);
    g[I.brow] = tired * (playing ? .13 : .25);
    g[I.sad] = tired * (playing ? .06 : .12);
    if ((this.sigh -= dt) < 0) { if (this.sigh < -.9) this.sigh = 7 + Math.random() * 12; else if (!live || H > .35) { const s = Math.sin(Math.PI * -this.sigh / .9); const exhale = s * (playing ? .32 : 1); g[I.blow] = .6 * exhale; g[I.jaw] *= 1 - exhale; g[I.part] *= 1 - exhale; } }
    if ((this.idle -= dt * (live ? .5 : 1)) < 0) { this.idle = (2 + Math.random() * 7) / B.restless; let k = Math.random() * USUAL; this.tic = [TICS.find(l => (k -= l[0]) < 0) || TICS[0], 0]; }
    if (this.tic) { const [[, long, make]] = this.tic, t = this.tic[1] += dt; if (t > long) this.tic = null; else make(g, sm(0, .22, t) * sm(long, long - .3, t) * (1 - H * .6) * (playing ? .25 : 1), t); }
    if (a) { const n = a.name, t = a.t; if (n === 'shot') { g[I.focus] = .46 * hardly; g[I.jaw] *= .4; g[I.part] = .25 * sm(.4, .8, t); } else if (n === 'layup' && a.dunk) { const k = sm(.15, .55, t); g[I.effort] = .8 * k; g[I.jaw] = .45 * k; g[I.focus] = 0; } else if (n === 'layup') { g[I.effort] = .40; g[I.jaw] = .16; } else if (n === 'block') { const k = sm(.05, .3, t); g[I.effort] = .60 * k; g[I.jaw] = .24 * k; } else if (n === 'pass') g[I.focus] = .33 * hardly; }
    if (p.stun > 0) { g[I.effort] = .7; g[I.jaw] = .3; } if (live && !a) g[I.effort] = Math.max(g[I.effort], sm(4.6, 6.4, sp) * (.10 + .065 * br));
    if (gst === 'call') { const k = Math.max(0, Math.sin(A.g.t * 9)) * sm(0, .2, A.g.t); g[I.jaw] = .25 + .55 * k; g[I.brow] = .55; g[I.focus] = 0; } else if (gst === 'point') { g[I.jaw] = .15 + .5 * Math.max(0, Math.sin(A.g.t * 11)); g[I.focus] = .4; }
    const grin = WOMEN && this.yell === 'grin' && J > .01;
    if (J > .01) {
      const roar = this.yell === 'roar', cool = this.yell === 'cool';
      if (grin) {
        // Let the cheeks lead the jaw. A grin holds the lower lip
        // near the incisors, even for a player catching her breath.
        const open = sm(.14, .71, w[I.smile]);
        g[I.smile] = J * (.89 - .20 * sweet);
        g[I.jaw] = Math.max(g[I.jaw] * (1 - J), J * open * (.085 + .025 * Math.sin(.7 * this.br)));
        g[I.part] *= 1 - .88 * J;
        if (B.mouth.roll) {
          // Let the upper lip clear the incisors before the jaw
          // follows. Too much jaw travel leaves a dark gap under the
          // front teeth, especially when the lower lip is already low.
          g[I.smile] -= .035 * J;
          g[I.jaw] *= 1 - .19 * open;
          g[I.part] += (.037 + .026 * B.mouth.sweep) * J * open;
        }
      } else {
        const y = emo ? .5 + .5 * Math.sin(this.br * .7) : .5;
        g[I.smile] = (cool ? .45 : roar ? .50 : 1) * J * (1 - .6 * sweet);
        g[I.jaw] = Math.max(g[I.jaw] * (1 - J), cool ? 0 : J * (roar ? .28 + .32 * y : .08 + .30 * y * y));
      }
      const brow = grin ? .12 : .20;
      g[I.brow] = Math.max(g[I.brow], J * (cool ? .15 : roar ? 0 : brow + .34 * (1 - sm(.55, 1, this.joy))));
      g[I.effort] = roar ? .45 * J : g[I.effort] * (1 - J * .8);
      g[I.focus] = roar ? .5 * J : g[I.focus] * (1 - J);
      g[I.sad] *= 1 - J;
    }
    if (L > .01) { g[I.sad] = Math.max(g[I.sad], L * (mad ? .35 : 1) * (1 - .5 * sour)); g[I.smile] *= 1 - L; g[I.focus] = Math.max(g[I.focus], mad ? 1.1 * L * hardly : .2 * L); g[I.blow] = Math.min(g[I.blow], -(mad ? .28 : .16) * L); if (mad) { g[I.effort] = .50 * L; g[I.jaw] = .12 * L; } }
    // Between plays the lips part for the intake, then round on the
    // exhale. Keep the existing quiet breathing during ordinary play.
    if (!live && !a && !cel && !emo && !glad && !low && gst !== 'call' && gst !== 'point' && !this.reaction && !p.stun) {
      const winded = sm(.28, .95, H);
      const out = winded * sm(-.65, .78, Math.sin(this.br - 1.65));
      g[I.jaw] += .13 * winded * br;
      g[I.part] *= 1 - .68 * out;
      if (out > 0) g[I.blow] = Math.max(g[I.blow], .55 * out);
      bk = Math.max(bk, .17 * out);
    }
    if (this.reaction) bk = Math.max(bk, this.respond());
    if (cel) {
      const { t, len } = p.cel, k = sm(.05, .4, t) * sm(0, .4, len - t);
      if (cel.face === 'stern') {
        g[I.focus] = Math.max(g[I.focus], .85 * k);
        for (const n of ['jaw', 'part', 'smile']) g[I[n]] *= 1 - k;
      }
      if (cel.shout) {
        const [start, end] = cel.shout;
        const breath = pulse(t, start - .35, start - .18, start - .12, start + .04);
        const shout = pulse(t, start - .10, start + .09, end - .24, end);
        const peak = pulse(t, start, start + .11, start + .18, start + .46);
        const recover = pulse(t, end - .16, end + .06, end + .15, end + .46);
        g[I.brow] = Math.max(g[I.brow], .58 * breath);
        g[I.jaw] = Math.max(g[I.jaw] * (1 - .65 * (breath + recover)), (.73 + .16 * peak) * shout);
        g[I.effort] = Math.max(g[I.effort], .76 * shout);
        g[I.focus] = Math.max(g[I.focus], .62 * shout);
        g[I.smile] *= 1 - .64 * shout;
        g[I.part] = Math.max(g[I.part], .32 * breath) * (1 - shout);
        g[I.blow] += .34 * recover;
        bk = Math.max(bk, .22 * peak + .14 * recover);
      }
      if (cel.face === 'asleep') { bk = Math.max(bk, k); g[I.smile] = Math.max(g[I.smile], .35 * k); g[I.jaw] = 0; }
    }
    g[I.down] = lidTravel(this.eye[1]); g[I.brow] += sm(.12, .32, this.eye[1]) * (playing ? .17 : .35);
    const release = grin ? sm(.22, .73, w[I.smile]) : g[I.smile] * 1.2;
    g[I.shut] = clamp(1 - g[I.jaw] * 5 - g[I.part] * 2 - release - g[I.effort] * 2, 0, 1);
    for (let i = 1; i < NE; i++) { const r = i === I.down ? 30 : i === I.jaw || i === I.effort ? 13 : i === I.brow || i === I.focus ? 11 : i === I.smile ? 5 : 7; w[i] += (g[i] - w[i]) * (1 - Math.exp(-dt * r)); }
    // A little of a squint while concentrating or straining. Leave room for a full blink.
    const cheek = B.mouth.roll ? .13 + .078 * sm(.32, .76, w[I.smile]) : WOMEN ? .13 : .105;
    const squint = cheek * clamp(w[I.smile], 0, 1) + .075 * clamp(w[I.focus], 0, 1) + .09 * clamp(w[I.effort], 0, 1);
    // Let the blink take over completely from a raised lid.
    if (w[I.down] < 0) w[I.down] *= 1 - bk;
    const down = Math.max(0, w[I.down]);
    const lid = (B.lid + (1 - B.lid) * squint) * (1 - down);
    w[I.blink] = lid + (1 - lid) * clamp(bk, 0, 1) * (1 - .45 * down);
    p.rig.eye[2] = w[I.blink];
  }
}
