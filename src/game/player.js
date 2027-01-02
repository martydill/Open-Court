// One of the ten places on the floor. A substitution puts another man (`pl`, a roster entry) into the same place.
import { traits } from './traits.js';
import { Rig } from '../animation/anim.js';
export class Player {
  constructor(id, team, role, pl, lib, rnd) {
    this.id = id; this.team = team; this.role = role; this.x = this.z = this.vx = this.vz = this.yaw = 0; this.rig = new Rig(lib, pl.s, pl.look.b); this.identify(pl);
    this.act = null; this.want = null; this.stun = 0; this.ob = false; this.side = -1; this.drp = 0; this.en = this.cap = 1; this.wind = false; rnd(); // the spare roll keeps old seeds playing out the same
    this.cut = null; this.cutT = 2 + rnd() * 5;
    this.used = false; this.fakes = 0; this.sold = -9; this.set = 0; // used: he has picked up his dribble. fakes: since he got the ball, and when one last sold. set: seconds he has stood his ground
    this.post = null; this.posted = -9; // his back is to the basket, see post.js, and when that last ended
    this.declare();
  }
  // everything he only gets once it is needed, named here so that all ten are alike to the browser: see Rig.declare in animation/anim.js
  declare() {
    this.pr = this.think = this.sd = this.sty = this.mode = this.cr = this.emo = this.emoT = this.sp = this.drv = this.burst = this.sbT = this.halts = this.heads = this.turn = this.heed = this.holdT = this.lane = this.rt = this.chT = this.catchT = this.hs = this.bk = this.up = this.down = this.got = this.socket = this.hx = this.rx = this.rhit = this.rq = undefined;
    this.plant = this.plT = this.mis = this.jc = this.jt = this.hu = this.bt = this.sq = this.hl = this.yd = this.dw = this.rest = this.board = this.A = this.face = this.wet = this.off = this.e0 = this.tapT = this._sw = this.cool = this.st = this.hd = this.reel = this.missed = this.strideRate = this.tox = this.toz = this.cut2 = this.cel = this.due = this.over = undefined;
  }
  // everything that belongs to the man rather than the place
  identify(pl) { this.pl = pl; this.key = pl.key; this.num = pl.num; this.name = pl.name; this.s = pl.s; this.a = pl.a; Object.assign(this, traits(pl)); } // has and leans: his badges and leanings
  // a different man comes in, as rested as `fuel` says
  become(pl, fuel) { this.jt = null; this.identify(pl); this.en = fuel.en; this.cap = Math.max(fuel.cap, fuel.en); this.wind = false; this.cel = this.due = null; this.rig.s = pl.s; this.rig.shape(pl.look.b); }
  // drop whatever he was doing and stand still
  halt() { if (this.jt) this.jt.hit = null; this.act = null; this.vx = this.vz = 0; this.stun = 0; this.cut = null; this.cr = null; this.post = null; this.ob = false; this.used = false; this.cel = this.due = null; }
  // catch his breath at a stoppage
  breathe(en, cap = 0) { this.cap = Math.min(1, this.cap + cap); this.en = Math.min(this.cap, this.en + en); }
}
