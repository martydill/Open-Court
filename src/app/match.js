// From menu to match and back: choosing, loading, starting, pausing and the results.
import { $, announce, paint, TEST, touch, wait } from '../dom.js';
import { TEAMS } from '../game/league.js';
import { sound, hit, isOn } from '../audio.js';
import { badge, menus } from '../ui.js';
import { loadOptions, store } from './settings.js';
import { CoachPanel } from './coachpanel.js';
import { Guide } from './guide.js';
import { Remap } from './remap.js';
import { ShotPanel } from './shotpanel.js';
import { BoxPanel } from './boxpanel.js';
import { LogPanel } from './logpanel.js';
import { CourtPanel } from './courtpanel.js';
import { placeOf } from '../venue/practice/places.js';
import { SoundPanel } from './soundpanel.js';
import { foulLimit } from '../game/fouls.js';
import { quarterOf } from '../game/lengths.js';
import { clubWords, small, tr } from '../i18n.js';
const PANELS = ['menu', 'pausep', 'endp', 'teams', 'team', 'subp', 'coachp', 'matchp', 'playp', 'shotp', 'boxp', 'logp', 'pracp', 'ctlp', 'bindp', 'soundp', 'optp', 'office', 'edit', 'viewer'], NO_HUD = ['menu', 'optp', 'endp', 'teams', 'team', 'subp', 'matchp', 'playp', 'shotp', 'boxp', 'logp', 'pracp', 'ctlp', 'bindp', 'soundp', 'office', 'edit', 'viewer'], buttons = id => [...$(id).children], press = (id, on) => buttons(id).forEach((b, i) => b.setAttribute('aria-pressed', on(b, i)));
export class Match {
  constructor(app) {
    this.app = app; this.busy = false; this.opts = loadOptions(TEST); // busy: a match-up is loading
    this.menus = menus(app.choice, { show: n => this.show(n), save: () => store('league', app.choice), edit: (t, p, back) => app.editor.enter(t, p, back) }); this.coach = new CoachPanel(app); this.remap = new Remap(app, TEST); this.guide = new Guide(app); this.shots = new ShotPanel(app); this.box = new BoxPanel(app); this.log = new LogPanel(app); this.courts = new CourtPanel(app); this.sounds = new SoundPanel(app, TEST);
  }
  // while a match-up loads, nothing behind the loading screen can be pressed
  get busy() { return this.loading; } set busy(on) { this.loading = on; for (const p of PANELS) $(p).inert = on; }
  roster(t) { const c = this.app.teams[t]; return c.league ? c.roster : this.menus.roster(c); }
  // the first n men of each club: their faces
  heads(n, onlyMine = false) { return new Set((onlyMine ? [0] : [0, 1]).flatMap(t => this.roster(t).slice(0, n).map(p => p.look.head))); }
  show(panel) { this.menus.moved(); for (const p of PANELS) $(p).hidden = p !== panel; $('hud').hidden = NO_HUD.includes(panel); }
  // Escape: one step back, like the button that leaves the screen. Some screens have none, and nor does one that is loading
  back() { if (this.busy) return; const p = PANELS.map($).find(e => !e.hidden); p?.querySelector('[data-back]')?.click(); }
  // names and colours of the two clubs around the score
  nameBars() { ['bh', 'bv'].forEach((id, i) => paint($(id), this.app.teams[i].col[0])); ['nA', 'nB'].forEach((id, i) => { $(id).textContent = this.app.teams[i].abbr; }); buttons('who').forEach((b, i) => { b.textContent = this.roster(0)[i].name; }); }
  // --------------------------------------------------------------- loading
  async say(s) { $('wT').textContent = s; announce(s); $('wait').hidden = false; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); }
  // get everything for the chosen match-up. False when it failed or was already going.
  async prepare(solo) {
    if (this.busy) return false; this.busy = true; const { app } = this, a = TEAMS[app.fixture.me], b = TEAMS[app.fixture.op]; $('wL').replaceChildren(...(solo ? [badge(a, 120)] : [badge(a, 110), badge(b, 110)])); $('wS').textContent = solo ? '' : tr('{one} against {two}', { one: `${a.city} ${a.nick}`, two: `${b.city} ${b.nick}` });
    const say = app.isOpen && [...this.heads(5, solo)].every(app.squad.faces.ready, app.squad.faces) ? null : s => this.say(s); try { if (say) await say(tr('Getting ready')); await app.openArena(say, { onlyMine: solo }); } catch (e) { console.error(e); announce($('wT').textContent = tr('Something did not load. Check your connection and try again.')); await wait(2400); $('wait').hidden = true; return false; } finally { this.busy = false; }
    for (const p of app.squad.players) if (!p.key) p.mesh.visible = false; return true;
  }
  soundOn() { try { if ($('sd').checked) sound(true); } catch (e) { } }
  // --------------------------------------------------------------- starting
  async play() {
    this.soundOn(); if (!await this.prepare(false)) return; const { app } = this; app.place(null); document.body.classList.remove('solo'); const go = () => { this.begin(app.booked ? app.office.terms() : { len: this.opts.len, fat: $('ft').checked, dq: $('fo').checked ? foulLimit(this.opts.len) : 0 }); window.scrollTo(0, 0); hit('whistle'); };
    if (!app.wantsIntro) { go(); return; } app.newGame(); app.demo = false; app.mode = 'intro'; app.markers.hide(); $('wait').hidden = true; this.show(null); app.intro.start(go);
  }
  // place: where, or the last one chosen
  async practice(who = 0, place = this.opts.court) { this.soundOn(); if (!await this.prepare(true) || !await this.enter(place)) return; const { app } = this; app.marks.clear(); document.body.classList.add('solo'); this.begin({ solo: true, who, len: 1e9, ret: $('br').checked, stand: placeOf(place).stand }); this.showWho(); }
  // go to a place to practice, which takes a moment the first time. False when it could not be built
  async enter(place) {
    const { app } = this;
    this.busy = true;
    try {
      const fresh = !app.stage.has(place);
      const notice = fresh && this.say(tr('Opening the {place}', { place: small(tr(placeOf(place).name)) }));
      await Promise.all([notice, app.stage.fetch(place)]);
      app.place(place);
      if (fresh) await app.compile();
      return true;
    } catch (e) { console.error(e); app.place(null); announce($('wT').textContent = tr('That court did not open. Try another one.')); await wait(2400); $('wait').hidden = true; return false; } finally { this.busy = false; }
  }
  begin(o) {
    const { app } = this; document.body.classList.toggle('locked', !!o.lock); app.newGame({ user: true, tip: !o.solo, diff: this.opts.diff, auto: $('as').checked, ...o }); app.stage.house(0); app.demo = false; app.mode = 'play'; if (app.booked) app.office.tipOff(app.G); $('wait').hidden = true; this.show(null); this.guide.brief(!!o.solo); app.graphics.flash(); if (document.activeElement) document.activeElement.blur();
    const game = app.G;
    if (!o.solo) setTimeout(() => {
      if (app.G !== game) return;
      this.loadFaces();
      app.squad.faces.trim(this.heads(10));
    }, 2500);
  }
  loadFaces() {
    // Prefetching is optional. A failed entry can be retried when it is needed.
    for (const k of this.heads(10)) this.app.squad.faces.load(k).catch(() => { });
  }
  // --------------------------------------------------------------- practice
  showWho() { const { G } = this.app; press('who', (b, i) => !!G.o.solo && G.p.indexOf(G.practice.man) === i); }
  shooter(i) { const { app } = this; app.G.practice.start(i); app.squad.dress(i); this.showWho(); this.refresh(); }
  restart() { const { app } = this, P = app.G.practice; P.reset(); P.start(app.G.p.indexOf(P.man)); app.marks.clear(); this.refresh(); }
  refresh() { const { app } = this; app.hud.reset(); app.sync(); app.hud.update(); }
  // --------------------------------------------------------------- pausing and finishing
  // away: he is in another window, or on the page around the game. Taking the focus then would pull him back out of what he is typing in, so Resume gets it when he returns
  pause(away = false) { const { app } = this; if (app.mode !== 'play' || app.G.over || app.shift.running) return; app.office.remind(); app.mode = 'pause'; app.input.clear(); app.director.angles.show(); this.show('pausep'); $('pausep').scrollTop = 0; if (!away) $('resume').focus({ preventScroll: true }); }
  returned() { if (this.app.mode === 'pause' && !$('pausep').hidden && document.activeElement === document.body) $('resume').focus({ preventScroll: true }); }
  resume() { const { app } = this; app.mode = 'play'; app.input.resume(); app.onresume(); this.show(null); }
  // from: the panel to go back to
  subs(from) { this.menus.clear(); this.menus.subs(this.app.G); $('sbX').onclick = () => { if (from === 'coachp') this.coach.draw(); this.show(from); }; this.show('subp'); }
  menu() { const { app } = this; app.booked = app.night = null; document.body.classList.remove('career', 'locked'); app.place(null); document.body.classList.remove('solo'); app.newGame(); this.menus.cards(); app.demo = true; app.mode = 'menu'; app.markers.hide(); this.show('menu'); this.soundOn(); }
  results() {
    const { app } = this, { G, teams } = app, won = G.score[0] > G.score[1]; if (app.booked) { app.office.fullTime(); return; } if (!app.finale) app.director.snap = true; app.mode = 'end'; app.graphics.hideLower(); $('hud').classList.remove('cine', 'fin'); $('eT').textContent = tr('{team} win', clubWords(teams[won ? 0 : 1])); $('eS').textContent = tr('{a} to {b}', { a: Math.max(...G.score), b: Math.min(...G.score) });
    const row = p => `<tr><th><i>${p.pl.num} </i>${p.pl.name}</th><td>${p.pts}</td><td>${p.reb}</td><td>${p.ast}</td><td>${p.fgm}/${p.fga}</td><td>${p.ftm}/${p.fta}</td></tr>`, table = t => `<table><thead><tr><th>${t.nick}</th>${['Pts', 'Reb', 'Ast', 'FG', 'FT'].map(x => `<td role="columnheader">${tr(x)}</td>`).join('')}</tr></thead><tbody>${Object.values(G.bench.box).filter(q => t.roster.includes(q.pl)).sort((a, b) => b.pts - a.pts).map(row).join('')}</tbody></table>`; $('eB').innerHTML = teams.map(table).join(''); this.show('endp'); $('eT').focus({ preventScroll: true });
  }
  // a game that is left is lost, so ask first. Practice has nothing to lose
  quit() {
    const { app } = this, { office } = app; if (app.G.o.solo) { this.menu(); return; }
    if (app.booked) office.confirm(tr('Leave this game?'), tr('What has happened so far won’t count. It stays on your schedule, to be played from the start.'), tr('Leave'), () => office.abandon()); else office.confirm(tr('Quit this game?'), tr('You will lose the game so far.'), tr('Quit'), () => this.menu());
  }
  // under Play: how the game would be played
  summary() { $('goS').textContent = tr('{difficulty}, {n}-minute quarters', { difficulty: tr(this.opts.diff), n: quarterOf(this.opts.len) }); }
  // --------------------------------------------------------------- every button outside the game itself
  listen() {
    const { app } = this, { angles } = app.director, both = (...l) => { const fn = l.pop(); for (const a of l) $(a).onchange = e => { for (const b of l) $(b).checked = e.target.checked; fn(e.target.checked); }; }, choose = (id, k, value) => buttons(id).forEach(b => { b.onclick = () => { keep(k, value(b)); press(id, c => c === b); this.summary(); }; press(id, c => value(c) === this.opts[k]); }), keep = (k, v) => { this.opts[k] = v; store('options', this.opts); };
    for (const [id, k] of [['sd', 'sound'], ['sd2', 'sound'], ['sd3', 'sound'], ['rp', 'replays'], ['rp2', 'replays'], ['an1', 'announcer'], ['an2', 'announcer'], ['vb', 'rumble'], ['vb2', 'rumble'], ['ft', 'fatigue'], ['fo', 'fouls'], ['as', 'subs']]) $(id).checked = this.opts[k]; for (const [id, k] of [['ft', 'fatigue'], ['fo', 'fouls'], ['as', 'subs']]) $(id).onchange = e => keep(k, e.target.checked);
    choose('diff', 'diff', b => b.dataset.v); choose('len', 'len', b => +b.dataset.v); buttons('cams').forEach(b => { b.onclick = () => angles.set(b.dataset.v, true); }); $('zm').oninput = e => angles.zoomTo(2 - e.target.value); $('cv').onclick = () => { angles.next(); $('cv').blur(); }; angles.show();
    buttons('who').forEach((b, i) => { b.onclick = () => this.shooter(i); }); $('br').onchange = e => { app.G.o.ret = e.target.checked; }; $('mk').onchange = e => app.marks.show(e.target.checked); $('rs').onclick = () => this.restart(); $('subs').onclick = () => this.subs('pausep'); this.menus.cards();
    $('rost').onclick = () => app.editor.enter(app.choice.me); $('go').onclick = $('again').onclick = () => this.play(); $('home').onclick = () => this.menu(); $('quit').onclick = () => this.quit(); $('resume').onclick = () => this.resume(); $('pz').onclick = () => this.pause(); both('sd', 'sd2', 'sd3', on => { keep('sound', on); try { sound(on); } catch (e) { } }); both('rp', 'rp2', on => keep('replays', on)); both('an1', 'an2', on => keep('announcer', on)); both('vb', 'vb2', on => keep('rumble', on)); $('opts').onclick = () => { this.show('optp'); $('optp').scrollTop = 0; $('opX').focus({ preventScroll: true }); }; $('opX').onclick = () => { this.show('menu'); $('opts').focus({ preventScroll: true }); }; this.summary();
    const groups = ['quality', 'quality2'], showQuality = () => {
      for (const id of groups) press(id, b => b.dataset.v === app.pace.preset);
    };
    for (const id of groups) for (const b of buttons(id)) b.onclick = () => {
      app.setGraphics(b.dataset.v, app.pace.automatic); showQuality();
    };
    showQuality();
    for (const effect of ['crt', 'sprites']) {
      $(effect).checked = $(effect + '2').checked = app.picture[effect] = this.opts[effect];
      both(effect, effect + '2', on => { app.picture[effect] = on; keep(effect, on); });
    }
    both('scaling', 'scaling2', on => app.setGraphics(app.pace.preset, on));
    $('scaling').checked = $('scaling2').checked = app.pace.automatic;
    let heard = false; if (touch) document.body.classList.add('touch'); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.pause(); heard = isOn(); if (heard) sound(false); } else if (heard) sound(true); });
    for (const n of ['click', 'keydown']) addEventListener(n, () => { if (app.mode === 'menu') this.soundOn(); }); // most browsers allow no sound before the first of these, so the menu's music begins with it
  }
}
