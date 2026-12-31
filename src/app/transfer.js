// League files on their way in and out: choosing them, finding the logos that go with them, and showing what a file would change before anything does. What is in a file is up to game/leaguefile.js.
import { LEAGUE, TEAMS } from '../game/league.js';
import { apply, owner, read, write } from '../game/leaguefile.js';
import { clubs as C } from '../game/clubs.js';
import { btn, fill, h, logo } from '../office/parts.js';
import { logos } from './logostore.js';
import { clubWords, tr } from '../i18n.js';
const PICTURE = /\.(png|jpe?g|webp|gif|svg|avif|bmp)$/i, HUGE = 60e6, bare = s => String(s).replace(/^.*[\\/]/, '').toLowerCase(), both = l => l.length < 2 ? l.join('') : tr('{list} and {last}', { list: l.slice(0, -1).join(', '), last: l.at(-1) });
const teams = n => tr({ one: '{n} team', other: '{n} teams' }, { n }), pictures = n => tr({ one: '{n} logo', other: '{n} logos' }, { n });
const WEB = /^https:/i, site = url => { try { return new URL(url).host; } catch (e) { return ''; } };
const picture = f => f.type.startsWith('image/') || PICTURE.test(f.name), slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export class Transfer {
  constructor(editor) { this.editor = editor; this.app = editor.app; }
  get dialogs() { return this.app.office; }
  // --------------------------------------------------------------- out
  export() {
    const { t } = this.editor, club = TEAMS[t], line = (name, note, only, file) => h('button', { type: 'button', class: 'line', onclick: () => { d.close(); this.save(only, file); } }, h('b', null, name), h('span', null, note));
    const d = this.dialogs.dialog(tr('Export'), h('p', { class: 'note' }, tr('You get a file that anybody can import into the game. It has the teams, their players and any logo pictures you added.')), h('div', { class: 'lines' }, line(tr('The whole league'), tr('All {n} teams and the free agents', { n: TEAMS.length }), null, slug(LEAGUE.name) || 'open-court-league'), club ? line(tr('Only the {team}', clubWords(club)), tr('The team and its players'), t, slug(`${club.city} ${club.nick}`) || 'team') : null));
  }
  save(only, name) {
    const { line } = this.app.choice; this.editor.settle(...Object.keys(line).map(Number)); this.editor.keep(); // the file has the line-ups as the user set them
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(write(logos.url, only), null, 1)], { type: 'application/json' })), download: `${name}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); const lost = TEAMS.filter(t => (only == null || t.id === only) && t.logo && !logos.url(t.logo)); if (lost.length) this.dialogs.say(tr('Without the {logos} that could not be opened.', { logos: pictures(lost.length), n: lost.length }));
  }
  // --------------------------------------------------------------- in
  choose() {
    const file = h('input', { type: 'file', multiple: true, accept: '.json,application/json,image/*,.svg', hidden: true, onchange: e => { const l = [...e.target.files]; if (l.length) { d.close(); this.bring(l); } } });
    const d = this.dialogs.dialog(tr('Import'), h('p', null, tr('Choose a league file with up to {n} teams, their players and logos.', { n: TEAMS.length })), h('p', { class: 'note' }, tr('If the logos are separate pictures, choose them together with the file. You can also choose only pictures: each goes to the team it is named after, by nickname or short name.')), h('p', { class: 'note' }, tr('You will see what changes before anything does.')), h('div', { class: 'row' }, btn(tr('Choose files'), () => file.click(), 'go'), file));
  }
  async bring(files) {
    const sheets = files.filter(f => !picture(f)), pics = files.filter(picture), say = h('p', { role: 'status' }, tr('Reading the file')); if (sheets.length > 1) { this.dialogs.say(tr('Choose one league file at a time.')); return; } const d = this.dialogs.dialog(tr('Import'), say), box = d.querySelector('.in2');
    try {
      let plan; if (sheets.length) { if (sheets[0].size > HUGE) throw new Error(tr('That file is too big.')); let x; try { x = JSON.parse(await sheets[0].text()); } catch (e) { throw new Error(tr('That is not a league file.')); } plan = read(x, Math.max(0, this.editor.t)); } else plan = { clubs: this.owners(pics, TEAMS).map(t => ({ t: t.id, d: C.draft(t.id), logo: null, men: null })), free: null, notes: [], names: null };
      const sites = [...new Set(plan.clubs.filter(c => WEB.test(c.logo || '')).map(c => site(c.logo)).filter(Boolean))], web = !sites.length || await this.ask(box, sites); fill(box, say); if (!d.isConnected) return;
      await this.draw(plan, pics, web, (n, all) => { say.textContent = tr('Getting the logos: {i} of {n}', { i: n, n: all }); }); if (!d.isConnected) return; d.close(); this.preview(plan); // closed while it was reading: he has changed his mind
    } catch (e) { console.warn(e); if (d.isConnected) fill(say, e instanceof TypeError ? tr('That file could not be read.') : e.message); }
  }
  owners(pics, l) { return [...new Set(pics.map(f => owner(f.name, l)).filter(Boolean))]; }
  // Getting a picture tells the site it is on that somebody has opened this file, and from where, so nothing is asked of any site until he agrees. If he closes the question instead, there is no answer, and no import
  ask(box, sites) {
    return new Promise(ok => { const no = btn(tr('Go on without them'), () => ok(false), '', { 'data-start': true }); fill(box, h('p', null, sites.length === 1 ? tr('Some logos in this file are on the web, at {sites}. Getting them shows your internet address to that site.', { sites: both(sites) }) : tr('Some logos in this file are on the web, at {sites}. Getting them shows your internet address to those sites.', { sites: both(sites) })), h('div', { class: 'row' }, btn(tr('Get the logos'), () => ok(true), 'go'), no)); no.focus({ preventScroll: true }); });
  }
  // Find every club's picture: in the file, on the net if he agreed to that (web), or among those chosen with it
  async draw(plan, pics, web, tell) {
    const { clubs: l, notes } = plan, left = new Set(pics), jobs = [], missing = [], failed = [], skipped = []; for (const c of l) { const net = WEB.test(c.logo || ''), there = net || /^data:image\//i.test(c.logo || ''), f = !there && c.logo && pics.find(f => bare(f.name) === bare(c.logo)); if (f) left.delete(f); if (net && !web) c.skip = true; else if (there || f) jobs.push([c, () => there ? logos.fetch(c.logo) : logos.take(f)]); else c.want = c.logo; }
    for (const f of [...left]) { const d = owner(f.name, l.filter(c => !jobs.some(([o]) => o === c)).map(c => c.d)), c = d && l.find(c => c.d === d); if (c) { left.delete(f); jobs.push([c, () => logos.take(f)]); c.want = null; c.skip = false; } } for (const c of l) if (c.want) missing.push(c.d.nick); else if (c.skip) skipped.push(c.d.nick);
    let n = 0; tell(0, jobs.length); await Promise.all(jobs.map(async ([c, get]) => { try { c.d.logo = await get(); c.drawn = true; } catch (e) { console.warn(e); failed.push(c.d.nick); } tell(++n, jobs.length); }));
    if (missing.length) notes.push(tr('No picture found for the {teams}. Choose the logo files together with the league file.', { teams: both(missing) })); if (skipped.length) notes.push(tr('The logo on the web was left out for the {teams}.', { teams: both(skipped) })); if (failed.length) notes.push(tr('The logo could not be opened for the {teams}. If it is on a website, that site may not let other pages use it: save the picture and choose it together with the file.', { teams: both(failed) })); if (left.size) { const v = { n: left.size, files: both([...left].slice(0, 8).map(f => f.name)) }; notes.push(plan.names ? tr({ one: 'This picture belongs to no team in the file: {files}.', other: 'These pictures belong to no team in the file: {files}.' }, v) : tr({ one: 'This picture belongs to no team in the league: {files}.', other: 'These pictures belong to no team in the league: {files}.' }, v)); }
  }
  // what is in the file, and whether to go ahead
  preview(plan) {
    const { clubs: l, free, notes, names } = plan, men = l.reduce((n, c) => n + (c.men?.length || 0), 0), pics = l.filter(c => c.drawn).length, squads = l.filter(c => c.men).length, what = [names && l.length ? teams(l.length) : null, men ? tr({ one: '{n} player', other: '{n} players' }, { n: men }) : null, free?.length ? tr({ one: '{n} free agent', other: '{n} free agents' }, { n: free.length }) : null, pics ? pictures(pics) : null].filter(Boolean);
    // what goes, a piece at a time
    const swaps = () => {
      let s = l.length === TEAMS.length ? tr('This replaces every team') : tr({ one: 'This replaces {n} team', other: 'This replaces {n} teams' }, { n: l.length }); if (squads) s = squads < l.length ? tr('{line} and the players of {teams}', { line: s, teams: teams(squads) }) : l.length === 1 ? tr('{line} and the players of that team', { line: s }) : tr('{line} and the players of those teams', { line: s });
      if (free) s = tr('{line}, and the free agents', { line: s }); return `${s}. ${tr('Export the league first if you want to keep what you have.')}`;
    }, warn = !names ? tr('Everything else about these teams stays as it is.') : !l.length ? free ? tr('The free agents take the place of those you have.') : tr('Only the names of the league, its conferences and divisions change.') : swaps();
    if (!names && !pics) { this.dialogs.dialog(tr('Import'), h('p', null, tr('There is nothing to import.')), h('ul', { class: 'notes' }, notes.map(n => h('li', null, n)))); return; }
    const go = () => { d.close(); const { choice } = this.app; if (names) apply(plan); else for (const c of l) C.save(c.t, c.d); for (const c of l) if (c.men) delete choice.line[c.t]; const { editor } = this; editor.man = null; editor.swap = false; if (l.length === 1) editor.t = l[0].t; editor.keep(); editor.draw(); this.dialogs.say(tr('Imported {what}.', { what: both(what) || tr('the league') })); };
    const d = this.dialogs.dialog(names?.name && l.length > 1 ? tr('Import {name}', { name: names.name }) : tr('Import'), h('p', null, names ? tr('{what} in the file.', { what: both(what) || tr('The league’s names') }) : tr('{what} in the pictures.', { what: both(what) || tr('The league’s names') })), l.length ? h('div', { class: 'gr got' }, l.map(c => h('div', { class: 'tm' }, logo({ ...TEAMS[c.t], ...c.d }, 54), h('span', null, h('small', null, c.d.city), c.d.nick)))) : null, notes.length ? h('details', { open: notes.length < 9 }, h('summary', null, tr({ one: '{n} thing to know', other: '{n} things to know' }, { n: notes.length })), h('ul', { class: 'notes' }, notes.map(n => h('li', null, n)))) : null, h('p', null, warn),
      h('div', { class: 'foot' }, h('div', { class: 'row' }, btn(tr('Import'), go, 'go'), names && l.length ? btn(tr('Export the league first'), () => this.save(null, `${slug(LEAGUE.name) || 'open-court-league'}-before`)) : null, btn(tr('Cancel'), () => d.close())))); d.classList.add('broad');
  }
}
