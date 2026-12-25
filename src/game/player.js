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
  }
  // everything that belongs to the man rather than the place
  identify(pl) { this.pl = pl; this.key = pl.key; this.num = pl.num; this.name = pl.name; this.s = pl.s; this.a = pl.a; Object.assign(this, traits(pl)); } // has and leans: his badges and leanings
  // a different man comes in, as rested as `fuel` says
  become(pl, fuel) { this.identify(pl); this.en = fuel.en; this.cap = Math.max(fuel.cap, fuel.en); this.wind = false; this.rig.s = pl.s; this.rig.shape(pl.look.b); }
  // drop whatever he was doing and stand still
  halt() { this.act = null; this.vx = this.vz = 0; this.stun = 0; this.cut = null; this.cr = null; this.post = null; this.ob = false; this.used = false; }
  // catch his breath at a stoppage
  breathe(en, cap = 0) { this.cap = Math.min(1, this.cap + cap); this.en = Math.min(this.cap, this.en + en); }
}
