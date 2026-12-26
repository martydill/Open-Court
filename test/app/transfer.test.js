// League files coming in and going out, on the screen: what a file would do is shown first, and nothing is done until he says so. What is in a file is tested with game/leaguefile.js.
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { again, all, downloads, kept, open, pictures, plain, until, words } from './screens.js';
import { storage } from '../page.js';
import { LEAGUE, TEAMS } from '../../src/game/league.js';
import { rosters as R } from '../../src/game/rosters.js';
import { clubs as C } from '../../src/game/clubs.js';

const START = plain(), nothing = () => { assert.deepEqual(plain(), START); assert.equal(storage.getItem('looseball.rosters'), null); assert.equal(storage.getItem('looseball.clubs'), null); };
const men = (n = 8) => Array.from({ length: n }, (_, k) => ({ name: `Bix ${'ABCDEFGHIJ'[k]}`, position: 'PG', height: 75, overall: 80 })), league = (teams, more) => new File([JSON.stringify({ format: 'loose-ball-league', version: 1, teams, ...more })], 'a.json', { type: 'application/json' }), image = (name, text = name) => new File([text], name, { type: 'image/png' });
const quiet = async fn => { const { warn } = console; console.warn = () => { }; try { return await fn(); } finally { console.warn = warn; } };
// choose these files, and wait until the game has looked at them
async function bring(files, t = 0, line) { const S = open(t, line); S.tap('Import'); pickUp(S, files); await quiet(() => until(() => !/^Import Close (Reading|Getting)/.test(words(S.top)), 'reading')); return S; }
const pickUp = (S, files) => { const input = all(S.top, 'input').find(e => e.attrs.type === 'file'); input.onchange({ target: { files } }); };
const file = async i => JSON.parse(await downloads[i].blob.text());
afterEach(again);

describe('in', () => {
  test('a team is shown first, then takes the place of the one on the screen', async () => {
    const S = await bring([league([{ city: 'Port', nickname: 'Testers', players: men() }])], 7, { 7: [1, 0, 2, 3, 4, 5, 6, 7, 8, 9], 8: [1, 0, 2, 3, 4, 5, 6, 7, 8, 9] }); assert.equal(S.title, 'Import'); assert.match(words(S.top), /1 team and 8 players in the file/); assert.match(words(S.top), /replaces 1 team/); assert.match(words(S.top), new RegExp(`take the place of the ${TEAMS[7].nick}`)); nothing();
    S.tap('Import'); assert.equal(S.title, null); assert.equal(TEAMS[7].nick, 'Testers'); assert.deepEqual(TEAMS[7].roster.map(p => p.name), [...'ABCDEFGH']); assert.deepEqual(Object.keys(S.app.choice.line), ['8'], 'the line-up of the men who were there means nothing now'); assert.match(words(S.top), /Port Testers/); assert.equal(S.said.at(-1), 'Imported 1 team and 8 players.'); kept();
  });
  test('one that is already in the league goes where it was, and is what he sees', async () => { const S = await bring([league([{ nickname: TEAMS[12].nick, players: men() }])], 3); S.tap('Import'); assert.equal(S.editor.t, 12); assert.equal(TEAMS[12].roster.length, 8); assert.equal(TEAMS[3].roster.length, 10); kept(); });
  test('a team that comes without players keeps its own, and their line-up', async () => { const line = [1, 0, 2, 3, 4, 5, 6, 7, 8, 9], S = await bring([league([{ city: 'Port', nickname: TEAMS[4].nick }])], 4, { 4: line }); S.tap('Import'); assert.equal(TEAMS[4].city, 'Port'); assert.deepEqual(S.app.choice.line, { 4: line }); assert.deepEqual(plain()[0][4][1], START[0][4][1]); kept(); });
  test('he can still say no', async () => { const S = await bring([league([{ city: 'Port', nickname: 'Testers', players: men() }])]); S.tap('Cancel'); assert.equal(S.title, null); nothing(); });
  test('or close it while it is being read, and hear no more of it', async () => { const S = open(0); S.tap('Import'); const f = league([{ city: 'Port', nickname: 'Testers' }]); let go; f.text = () => new Promise(r => { go = () => r(File.prototype.text.call(f)); }); pickUp(S, [f]); assert.match(words(S.top), /Reading the file/); S.tap('Close'); await go(); await new Promise(r => setTimeout(r, 40)); assert.equal(S.title, null); nothing(); });
  for (const [what, f, says] of [['something that isn’t JSON', new File(['hello'], 'a.json'), 'That is not a league file.'], ['some other JSON', new File(['{"a":1}'], 'a.json'), 'That is not a league file.'], ['a saved league', new File(['{"players":{},"teams":[]}'], 'a.json'), 'That is a saved league. Load it on the League screen.'], ['a file from the future', league([], { version: 9 }), 'That file is for a newer version of the game.'], ['far too much', Object.assign(league([{ city: 'Port' }]), { huge: true }), 'That file is too big.']])
    test(`${what} is turned down, in words`, async () => { if (f.huge) Object.defineProperty(f, 'size', { value: 61e6 }); const S = await bring([f]); assert.equal(words(all(S.top, '.in2')[0]), says); assert.equal(S.find('Import'), undefined); nothing(); });
  test('one league file at a time', () => { const S = open(0); S.tap('Import'); pickUp(S, [league([{ city: 'Port' }]), league([{ city: 'Bay' }])]); assert.match(S.said.at(-1), /one league file at a time/); assert.equal(S.title, null); nothing(); });
});

describe('logos', () => {
  test('pictures alone go to the teams they are named after, and change nothing else', async () => { const S = await bring([image(`${TEAMS[5].nick}.png`), image('nobody.png')]); assert.match(words(S.top), /1 logo in the pictures/); assert.match(words(S.top), /belongs to no team in the league: nobody\.png/); nothing(); S.tap('Import'); assert.ok(TEAMS[5].logo); assert.deepEqual(TEAMS.filter(t => t.logo).map(t => t.id), [5]); assert.deepEqual(plain()[0][5][1], START[0][5][1]); await until(() => pictures.has(TEAMS[5].logo), 'keeping it'); kept(); });
  test('pictures of nobody are nothing to import', async () => { const S = await bring([image('nobody.png')]); assert.match(words(S.top), /There is nothing to import/); assert.equal(S.find('Import'), undefined); nothing(); });
  test('a file’s own go with it: by the name it gives, or by the team’s', async () => { const S = await bring([league([{ city: 'Port', nickname: 'Testers', logo: 'art/Crest.PNG' }, { city: 'Bay', nickname: 'Checkers' }]), image('crest.png'), image('bay-checkers-logo.png')]); assert.match(words(S.top), /2 teams and 2 logos/); S.tap('Import'); const [a, b] = ['Testers', 'Checkers'].map(n => TEAMS.find(t => t.nick === n)); assert.ok(a.logo && b.logo && a.logo !== b.logo); await until(() => pictures.size === 2, 'keeping them'); assert.equal(Buffer.from(pictures.get(a.logo).url.split(',')[1], 'base64').toString(), 'crest.png'); kept(); });
  test('one that is missing or can’t be opened is said to be, and the team comes without', async () => {
    const get = globalThis.fetch; globalThis.fetch = async url => { if (url === 'https://example.com/ok.png') return { ok: true, blob: async () => image('ok') }; return { ok: false, status: 404 }; };
    try { const S = await bring([league([{ city: 'Port', nickname: 'Testers', logo: 'gone.png' }, { city: 'Bay', nickname: 'Checkers', logo: 'https://example.com/no.png' }, { city: 'Cape', nickname: 'Provers', logo: 'https://example.com/ok.png' }])]); assert.match(words(S.top), /No picture found for the Testers/); assert.match(words(S.top), /could not be opened for the Checkers/); S.tap('Import'); assert.deepEqual(['Testers', 'Checkers', 'Provers'].map(n => !!TEAMS.find(t => t.nick === n).logo), [false, false, true]); kept(); } finally { globalThis.fetch = get; }
  });
});

describe('out', () => {
  test('the whole league comes back as it was, line-ups, free agents, logos and all', async () => {
    const S = await bring([image(`${TEAMS[5].nick}.png`)]); S.tap('Import'); const p = TEAMS[3].roster[7]; R.release(p); const d = C.draft(8); d.city = 'Port'; C.save(8, d); LEAGUE.name = 'Zürich & Co'; const [a, b] = TEAMS[2].roster; S.app.choice.line[2] = [1, 0, 2, 3, 4, 5, 6, 7, 8, 9];
    S.tap('Export'); all(S.top, '.line').find(l => /^The whole league/.test(words(l))).click(); assert.equal(S.title, null); assert.equal(downloads[0].name, 'zu-rich-co.json'); assert.deepEqual(TEAMS[2].roster.slice(0, 2), [b, a], 'the file has the line-up he sees'); const out = await file(0); assert.equal(out.teams.length, 30); assert.deepEqual(out.freeAgents.map(q => q.last), [p.name]); assert.match(out.teams[5].logo, /^data:image\/png/);
    const { logo } = TEAMS[5]; again(); assert.equal(TEAMS[5].logo, null); const T = await bring([new File([JSON.stringify(out)], 'a.json')]); assert.match(words(T.top), /replaces every team/); T.tap('Import'); assert.equal(TEAMS[5].logo, logo); assert.equal(TEAMS[8].city, 'Port'); assert.equal(LEAGUE.name, 'Zürich & Co'); assert.deepEqual(R.free.map(q => q.name), [p.name]); assert.equal(TEAMS[2].roster[0].name, b.name); T.tap('Export'); all(T.top, '.line')[0].click(); const more = await file(0); for (const x of [out, more]) for (const q of [...x.teams.flatMap(c => c.players), ...x.freeAgents]) q.body.arms = Math.round(q.body.arms * 50); /* the last digit may be rounded once */ assert.deepEqual(more, out); kept();
  });
  test('or only the team on the screen', async () => { const S = open(9), t = TEAMS[9]; S.tap('Export'); all(S.top, '.line')[1].click(); const out = await file(0); assert.equal(out.teams.length, 1); assert.equal(out.teams[0].nickname, t.nick); assert.equal(out.teams[0].players.length, 10); assert.ok(!('freeAgents' in out)); assert.equal(downloads[0].name, `${t.city} ${t.nick}`.toLowerCase().replace(/[^a-z]+/g, '-') + '.json'); });
  test('the free agents’ list can’t be sent alone', () => { const S = open(-1); S.tap('Export'); assert.equal(all(S.top, '.line').length, 1); });
  test('he can save his league first when a file would replace it', async () => { const S = await bring([league([{ city: 'Port', nickname: 'Testers' }])]); S.tap('Export the league first'); assert.equal(downloads[0].name, 'loose-ball-league-before.json'); assert.equal((await file(0)).teams[0].nickname, TEAMS[0].nick); assert.equal(S.title, 'Import', 'and then go on'); });
});
