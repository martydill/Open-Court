// The animation viewer, in the Debug section that ?debug adds to the main menu: any player doing anything the game can animate, in the practice gym, to be played, slowed down and
// scrubbed through. How he moves depends on what came before (springs, blends, feet that stay where they were put), so a pose can't be worked out for one moment
// alone. Each animation is therefore played through once as soon as it is chosen, and every frame kept.
import * as THREE from 'three';
import { $, query } from '../dom.js';
import { clamp } from '../math.js';
import { playback } from '../animation/playback.js';
import { TEAMS } from '../game/league.js';
import { effort } from '../animation/effort.js';
import { Face } from '../animation/face.js';
import { gamepad } from '../app/bindings.js';
import { loadFont } from '../ui.js';
import { catalogue, grouped, searchAnimations, record, STEP, Take } from './takes.js';
import { Orbit, smooth } from './orbit.js';
const REST = .6; // seconds on the last frame before it starts again
const AIM = .97, RISE = .92, EASE = 14; // how high on a man the camera looks, in metres, how much of a jump it goes up with him, and over how many frames either way his path is smoothed
const options = (id, l, at) => $(id).replaceChildren(...l.map((t, i) => new Option(t, i, false, i === at)));
export class Viewer {
  // mouse: a control was last used by pointing. reel: the frames of what is showing, and G, the game they were taken from. at: the frame showing, which may be between two. team, who: indexes. hold: how long the last frame has stood
  constructor(app) { this.app = app; this.orbit = new Orbit(); this.reel = null; this.at = 0; this.playing = true; this.speed = 1; this.mirror = false; this.team = 0; this.who = 0; this.item = null; this.list = null; this.hold = 0; this.job = 0; this.mouse = false; this.fingers = new Map(); this.free = [0, 0, 1, 1]; this.listen(); }
  get man() { return TEAMS[this.team].roster[this.who]; }
  get last() { return this.reel ? this.reel.length - 1 : 0; }
  // --------------------------------------------------------------- in and out
  async open() {
    const { app } = this, { match, squad, stage } = app; if (match.busy) return; match.busy = true; $('wL').replaceChildren(); $('wS').textContent = '';
    try { await match.say('Opening the gym'); app.newGame(); squad.queue.length = 0; app.place('gym'); app.marks.show(false); stage.house(0); } finally { match.busy = false; }
    for (const c of squad.coaches) c.mesh.visible = false; squad.sideline.show(false); squad.officials.show(false); squad.press.show(false); app.markers.hide(); app.atmosphere.clear(); app.mode = 'viewer'; this.reel = null; this.mirror = $('avM').checked = false; this.team = Math.max(0, TEAMS.indexOf(app.teams[0])); this.who = 0; this.orbit.reset(); this.draw(); match.show('viewer'); this.measure(); await this.choose(this.item || this.list[0]); $('wait').hidden = true; $('avP').focus({ preventScroll: true });
  }
  close() { const { app } = this; if (app.mode !== 'viewer') return; this.job++; this.reel = null; this.fingers.clear(); for (const q of app.squad.players) q.key = ''; app.match.menu(); $('avO').focus({ preventScroll: true }); } // his shirt is not the one he wears on the menu
  // --------------------------------------------------------------- choosing
  async choose(item) { this.item = item; this.mark(); await this.shoot(); }
  // everything that takes time comes first, and what is showing stays until the new one is ready. Whoever asks last wins
  async shoot() {
    const job = ++this.job, { app, man, item, mirror } = this, team = TEAMS[this.team], { squad } = app;
    const opponent = item.paired && TEAMS[1].roster.find(q => q.key !== man.key);
    try { await Promise.all([squad.faces.load(man.look.head), loadFont(team), ...(opponent ? [squad.faces.load(opponent.look.head), loadFont(TEAMS[1])] : [])]); } catch (e) { console.error(e); if (job === this.job) $('avN').textContent = 'His face did not load. Check your connection and try again.'; return; }
    if (job !== this.job || app.mode !== 'viewer') return; const q = squad.players[0]; q.dress(man, team, 'home'); if (opponent) squad.players[5].dress(opponent, TEAMS[1], 'away'); squad.faces.trim(new Set([...app.match.heads(5), man.look.head, ...(opponent ? [opponent.look.head] : [])])); this.film(new Take(app.lib, man, item, mirror), q); this.at = 0; this.hold = 0; this.playing = true; $('avR').max = this.last; $('avN').textContent = item.name; app.picture.steady.cut(); this.tell();
  }
  // play it through and keep every frame
  film(take, q) {
    const { app } = this, { ball, squad } = app, { G, p } = take; q.cl.on = false; ball.spin = null; p.face = new Face(p, q.mood); const spots = [];
    const partner = take.partner, other = squad.players[5];
    if (partner) { other.cl.on = false; partner.face = new Face(partner, other.mood); }
    const capture = (man, model) => {
      man.face.update(G, STEP); man.rig.write(model.bm); model.bm.set(man.face.w, model.x0);
      effort(man.rig, model.brawn, model.bm, model.x0); model.cloth.step(model.cl, model.bm, STEP, model.x0 + 16);
      return { bm: model.bm.slice(), P: man.rig.P.slice() };
    };
    this.reel = record(take, t => {
      const main = capture(p, q), second = partner && capture(partner, other);
      ball.follow(G.ball); const { position: b, quaternion: u } = ball, hips = p.rig.bone('Pelvis', [0, 0, 0]);
      if (partner) for (const i of [0, 2]) hips[i] = (hips[i] + second.P[i]) / 2;
      return { ...main, second, ball: [b.x, b.y, b.z], turn: u.toArray(), squash: ball.squash, seen: t.seen, tilt: G.hoops.rim.map(r => r.a), ago: G.hoops.through.map(s => G.t - s), entry: G.hoops.entry.slice(), note: t.note, hips };
    });
    const stand = p.rig.lift(p.rig.L.stand) * p.s; for (const f of this.reel) spots.push([f.hips[0], AIM * p.s + Math.max(0, f.hips[1] - stand) * RISE, f.hips[2]]); this.path = smooth(spots, EASE); G.p.forEach(o => { o.off = o !== p && o !== partner; }); squad.seen.G = null; app.G = G; this.take = take;
  }
  // --------------------------------------------------------------- playing
  step(dt) { this.pad(dt); if (!this.reel) return; if (this.playing) this.run(dt); this.pose(); const { app } = this, { director: { cam }, stage } = app, a = this.spot(); this.orbit.aim(cam, a, stage.camera.aspect, this.free); app.draw(dt); this.tell(); }
  run(dt) {
    const { last, item } = this; if (this.at >= last && (this.hold += dt) < (item.loop ? 0 : REST)) return; if (this.at >= last) { this.at = 0; this.hold = 0; this.app.picture.steady.cut(); return; } this.at = Math.min(last, this.at + dt / STEP * this.speed);
  }
  play(on) { this.playing = on; if (on && this.at >= this.last) this.hold = REST; this.tell(); }
  // stop at a frame
  seek(k) { this.playing = false; this.at = clamp(Math.round(k), 0, this.last); this.hold = 0; this.tell(); }
  // forward or back by whole frames, and round from one end to the other
  nudge(n) { const all = this.last + 1; this.seek(((n > 0 ? Math.floor(this.at + 1e-6) : Math.ceil(this.at - 1e-6)) + n + all) % all); }
  // him, the ball and the baskets as they were, between the two nearest frames
  pose() {
    const { app, at, reel, last, take } = this, i = Math.floor(at), w = at - i, a = reel[i], b = reel[Math.min(last, i + 1)], q = app.squad.players[0], { ball, stage: { baskets } } = app, { P } = take.p.rig, S = this.turns || (this.turns = [new THREE.Quaternion(), new THREE.Quaternion()]);
    const prev = reel[i - 1] || a, next = reel[i + 2] || b;
    const sample = playback(w, prev === a ? 0 : 1, 1, next === b ? 0 : 1);
    const show = (prev, a, b, next, q, P) => {
      for (let k = 0; k < q.bm.length; k++) q.bm[k] = sample(prev.bm[k], a.bm[k], b.bm[k], next.bm[k]);
      q.sk.boneTexture.needsUpdate = true;
      for (let k = 0; k < P.length; k++) P[k] = sample(prev.P[k], a.P[k], b.P[k], next.P[k]);
    };
    show(prev, a, b, next, q, P);
    if (take.partner) show(prev.second, a.second, b.second, next.second, app.squad.players[5], take.partner.rig.P);
    ball.mesh.visible = a.seen;
    if (a.seen) {
      const c = b.seen ? b : a;
      if (prev.seen && b.seen && next.seen) ball.position.set(...a.ball.map((v, k) => sample(prev.ball[k], v, b.ball[k], next.ball[k], true)));
      else ball.position.set(...a.ball.map((v, k) => v + (c.ball[k] - v) * w));
      ball.quaternion.copy(S[0].fromArray(a.turn)).slerp(S[1].fromArray(c.turn), w);
      ball.squash = a.squash + w * (c.squash - a.squash);
    } else ball.position.set(0, -9, 99); // out of the way, with its shadow
    for (const k of [0, 1]) { baskets.tilt[k] = sample(prev.tilt[k], a.tilt[k], b.tilt[k], next.tilt[k]); baskets.swing(k, a.ago[k] + w * STEP, a.entry[k], ball.position); }
  }
  spot() {
    const { at, path } = this, i = Math.floor(at), a = path[i], b = path[i + 1] || a;
    const sample = playback(at - i, i ? 1 : 0, 1, path[i + 2] ? 1 : 0);
    return a.map((v, k) => sample((path[i - 1] || a)[k], v, b[k], (path[i + 2] || b)[k]));
  }
  // --------------------------------------------------------------- the page
  // the lists: teams, players and animations
  draw() {
    if (!this.list) this.list = catalogue(this.app.lib);
    $('avSearch').value = '';
    this.filter();
    options('avT', TEAMS.map(t => `${t.city} ${t.nick}`), this.team); this.men();
  }
  filter() {
    const list = searchAnimations(this.list, $('avSearch').value), panel = $('avL'), empty = $('avEmpty');
    this.rows = new Map(); empty.hidden = !!list.length; panel.replaceChildren(empty);
    for (const [group, items] of grouped(list)) {
      const h = document.createElement('h3'), d = document.createElement('div');
      h.textContent = group; d.className = 'avg';
      for (const item of items) {
        const b = document.createElement('button');
        b.textContent = item.name; b.setAttribute('aria-pressed', item === this.item);
        b.onclick = () => { if (this.browsing) this.browse(false); this.choose(item); };
        this.rows.set(item, b); d.append(b);
      }
      panel.append(h, d);
    }
    panel.scrollTop = 0;
  }
  get browsing() { return $('avS').classList.contains('browsing'); }
  browse(open) {
    $('avS').classList.toggle('browsing', open);
    if (!open && $('avSearch').value) { $('avSearch').value = ''; this.filter(); }
    this.mark();
    const button = open ? $('avDone') : $('avBrowse');
    (button.offsetWidth ? button : $('avSearch')).focus({ preventScroll: true });
    this.measure();
  }
  men() { options('avW', TEAMS[this.team].roster.map(p => `${p.num} ${p.first} ${p.name}`), this.who); }
  mark() { for (const [i, b] of this.rows) b.setAttribute('aria-pressed', i === this.item); this.rows.get(this.item)?.scrollIntoView({ block: 'nearest' }); }
  // where he is in it. Only what has changed is written, as this comes round every frame
  tell() {
    const { at, last, reel, playing } = this, k = Math.round(at), set = (id, s) => { if ($(id).textContent !== s) $(id).textContent = s; }; if (!reel) return; if (+$('avR').value !== k) $('avR').value = k; set('avC', `${(k * STEP).toFixed(2)} s, frame ${k + 1} of ${last + 1}`); set('avI', reel[k].note ? `Clip: ${reel[k].note} s` : ''); set('avP', playing ? 'Pause' : 'Play');
  }
  // which part of the picture the controls leave free: beside the list and above the bar, or only above the bar on a narrow screen
  measure() { if (this.app.mode !== 'viewer' || this.browsing) return; const s = $('avS').getBoundingClientRect(), b = $('avB').getBoundingClientRect(), W = innerWidth, H = innerHeight, side = s.width < W * .7; this.free = [side ? s.right / W : 0, 0, 1, clamp(b.top / H, .2, 1)]; }
  listen() {
    const e = $('viewer'), { orbit, fingers } = this; if (!e) return; for (const id of ['avH', 'avO', 'frL']) $(id).hidden = !query.has('debug'); $('avO').onclick = () => this.open(); $('avX').onclick = () => this.close(); $('avP').onclick = () => this.play(!this.playing); $('avF').onclick = () => this.nudge(1); $('avE').onclick = () => this.nudge(-1); $('avZ').onclick = () => orbit.reset(); $('avR').oninput = () => this.seek(+$('avR').value);
    $('avSearch').oninput = () => this.filter(); $('avBrowse').onclick = () => this.browse(true); $('avDone').onclick = () => this.browse(false);
    $('avT').onchange = () => { this.team = +$('avT').value; this.who = 0; this.men(); this.shoot(); }; $('avW').onchange = () => { this.who = +$('avW').value; this.shoot(); }; $('avM').onchange = () => { this.mirror = $('avM').checked; this.shoot(); }; const speeds = [...$('avV').children]; for (const b of speeds) b.onclick = () => { this.speed = +b.dataset.v; for (const c of speeds) c.setAttribute('aria-pressed', c === b); };
    addEventListener('resize', () => this.measure()); new ResizeObserver(() => this.measure()).observe($('avB')); const mine = v => v.target === e; // the picture behind the controls, not the controls
    e.addEventListener('pointerdown', () => { this.mouse = true; }, true); for (const n of ['click', 'change']) e.addEventListener(n, v => { if (this.mouse && v.isTrusted && v.target !== $('avSearch') && !v.target.matches('select') === (n === 'click')) v.target.blur(); }); // Keep focus for typing in search. Elsewhere, release it so Space still plays.
    e.addEventListener('pointerdown', v => { if (!mine(v)) return; try { e.setPointerCapture(v.pointerId); } catch (x) { } fingers.set(v.pointerId, [v.clientX, v.clientY]); if (document.activeElement) document.activeElement.blur(); }); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, v => fingers.delete(v.pointerId));
    e.addEventListener('pointermove', v => { const f = fingers.get(v.pointerId); if (!f) return; const other = [...fingers].find(([id]) => id !== v.pointerId), dx = v.clientX - f[0], dy = v.clientY - f[1]; if (other) { const gap = (x, y) => Math.hypot(x - other[1][0], y - other[1][1]) || 1; orbit.by(gap(v.clientX, v.clientY) / gap(...f)); orbit.turn(dx / 2, dy / 2); } else orbit.turn(dx, dy); f[0] = v.clientX; f[1] = v.clientY; });
    e.addEventListener('wheel', v => { if (!mine(v)) return; v.preventDefault(); orbit.by(Math.exp(-v.deltaY * (v.deltaMode ? .03 : .0012))); }, { passive: false }); e.addEventListener('dblclick', v => { if (mine(v)) orbit.reset(); });
  }
  // Space plays and stops, unless somebody has gone to a control with the keyboard that it would press or open; the arrows or , and . go frame by frame
  key(e) {
    const on = document.activeElement, is = s => !!on && on.matches(s); this.mouse = false; if (e.code === 'Escape') { if (this.browsing) this.browse(false); else this.close(); return; } if (is('#avSearch') || this.browsing || !this.reel || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') { if (is('button,select,[type=checkbox]')) return; e.preventDefault(); if (!e.repeat) this.play(!this.playing); return; } const way = { ArrowRight: 1, Period: 1, ArrowLeft: -1, Comma: -1 }[e.code]; if (way && !is('select')) { e.preventDefault(); this.nudge(way); }
  }
  // the right stick turns the camera and the triggers zoom; the rest of a gamepad goes round the controls, see padmenu.js
  pad(dt) { const g = gamepad(); if (!g) return; const v = i => { const x = g.axes[i] || 0; return Math.abs(x) > .2 ? x : 0; }, t = i => g.buttons[i] ? g.buttons[i].value : 0; this.orbit.turn(-v(2) * 330 * dt, v(3) * 330 * dt); this.orbit.by(Math.exp((t(7) - t(6)) * 1.6 * dt)); }
}
