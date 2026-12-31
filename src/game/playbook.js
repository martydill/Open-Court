import { dunkSkill } from './ratings.js';
// The playbook: every set play there is, and which of them each club has. plays.js runs them.
// A play is a cast and a list of steps. h has the ball at the start, or throws it in; s is the man it is for, b helps him, and x, y and z spread the floor.
// Places are [across, out]: metres across the floor and metres out from the hoop, for a play that goes to the right. To the left it is all the other way round.
import { english } from '../i18n.js';
// What the sections are for: a normal trip, one against a zone, a throw-in from behind the basket they attack or from the side in front of it, and the last shot of a quarter or a game
export const SECTIONS = [['half', english('Half court')], ['zone', english('Against a zone')], ['base', english('From the baseline')], ['side', english('From the sideline')], ['last', english('Last shot')]];
// how well a man suits a part
const shooter = p => p.a.three + p.a.spd * 2 - (p.role > 3 ? 12 : 0), stretch = p => p.a.three + (p.role > 2 ? 14 : 0) + p.role, big = p => p.role * 8 + p.s * 40, roller = p => p.role * 9 + p.a.fin * .4 + p.a.jmp * .1, passer = p => p.a.iq * .6 + p.a.han * .4 + (p.role > 2 ? 16 : 0);
const cutter = p => p.a.fin + p.a.spd * 3, leaper = p => dunkSkill(p) > 0 ? p.a.jmp + p.a.fin * .3 : -99, inside = (p, G) => G.post.edge(p) * 60 + p.leans.post * 8, scorer = p => p.a.fin * .5 + p.a.han * .4 + Math.max(p.a.mid, p.a.three) * .3 + p.a.spd * 2;
// and how much a team with those men would want the play: 0 is not at all, 1 is about usual, 2 is the most that counts
const shoots = ({ s }) => (s.a.three - 72) / 7, finishes = ({ s }) => .4 + (s.a.fin - 70) / 16, drives = p => .3 + ((p.a.han + p.a.fin) / 2 - 70) / 11, rolls = ({ h, b }) => .4 + ((h.a.han + b.a.fin) / 2 - 72) / 12, posts = ({ s }, G) => G.post.edge(s) * 6;
const PACE = 'Pace and space', RUN = 'Run and gun', MOTION = 'Motion offense', GRIND = 'Grind it out', IN = 'Inside out', RIM = 'Attack the rim', GLASS = 'Crash the glass', PRESS = 'Full-court pressure', LOCK = 'Lockdown defense';
// core: every club has it. like: the coaches who are fond of it. cast: how well a man suits a part, asked in this order; the others take what is nearest. plain: how much easier it is to see coming than the rest. fits: how much a team likes the play with these men, for the computer's coach
// need: 3 for one that is after a three, 2 for one that is after anything else; only the last shots and the throw-ins say so
// A step ends when the men in `wait` are where they should be, when the ball gets to the man it is for, or after `max` seconds. What it can hold:
//   go      where men move to, and stay until told otherwise       run     men who run for it, through one place after another. Given only one, he goes shoulder to shoulder round whoever screens for him
//   screen  [who, for whom, where that one goes from there, about where he stands, 1 if he stands right there and not in the way of the man guarding him], as many as there are; `then` in a later step is where they go afterwards
//   pick    who screens for the man with the ball. `to` is about where that lets him go; the screener steps out to `out`, or rolls to the basket. Whatever else is in the step waits until the screen has been used
//   hand    who comes to take the ball out of the hands of the man who has it                      drive   who goes at the basket. The play leaves the rest to him
//   pass    whom to throw to, the first choice first. shot: only when he is free to shoot          seal    who asks for the ball near the hoop       or      if nothing comes of it in time, the next step is worth a try
const HALF = [
  { id: 'pop', core: true, name: english('Pick and pop'), about: english('A big man who can shoot screens for the ball, then steps out for a three.'), fits: ({ s }) => (s.a.three - 68) / 8,
    cast: { s: stretch }, steps: [
      { go: { h: [.6, 8.2], s: [2.6, 6.0], x: [-6.6, 3.0], y: [6.95, .5], z: [-3.0, .7] }, wait: ['s'], max: 2.6, say: english('Wait for the screen') },
      { pick: 's', to: [3.8, 4.6], out: [-1.4, 7.6], pass: ['s', 'x', 'y'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'pin', core: true, name: english('Off a screen'), plain: .2, about: english('A shooter runs off a screen near the basket and out to the wing.'), fits: shoots,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [-1.0, 8.1], s: [2.9, .9], b: [3.4, 4.6], x: [-6.95, .6], y: [-5.8, 5.2] }, wait: ['s', 'b'], max: 3.4 },
      { screen: [['b', 's', [5.4, 5.5], [3.3, 2.7]]], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[5.4, 5.5]] }, pass: ['s'], shot: true, max: 2.8, then: { b: [2.9, .9] } }] },
  { id: 'give', core: true, name: english('Give and go'), about: english('Throw it in to a big man, cut past him, and get it back at the rim.'), fits: ({ h }) => .4 + (h.a.fin - 70) / 20,
    cast: { b: passer }, steps: [
      { go: { h: [5.6, 5.6], b: [1.0, 6.3], x: [-6.95, .6], y: [-5.8, 5.2], z: [6.95, .5] }, wait: ['b'], max: 2.8 },
      { pass: ['b'], max: 2.4 },
      { run: { h: [[2.6, 4.3], [.7, .8]] }, pass: ['h', 'z', 'y'], shot: true, max: 2.4 }] },
  { id: 'post', core: true, name: english('Post up'), about: english('Your strongest scorer holds his man off near the basket and gets the ball there.'), like: [IN, GRIND, GLASS], fits: posts,
    cast: { s: inside }, steps: [
      { go: { h: [5.6, 5.7], s: [2.75, 2.4], x: [-5.8, 5.2], y: [-6.95, .6], z: [-.8, 8.0] }, seal: 's', pass: ['s'], max: 5.5 }] },
  { id: 'lob', core: true, name: english('Back-door lob'), plain: .42, about: english('A screen behind his man sends a high jumper to the rim for an alley-oop.'), fits: ({ s }) => dunkSkill(s) > 0 ? (s.a.jmp - 72) / 7 : 0,
    cast: { s: leaper, b: p => p.role * 9 + p.a.three * .1 }, steps: [
      { go: { h: [-1.8, 8.0], s: [4.6, 6.8], b: [3.0, 3.4], x: [-6.95, .6], y: [-6.0, 4.8] }, wait: ['s', 'b'], max: 3.4 },
      { screen: [['b', 's', [.5, .6], [3.5, 5.0]]], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[.5, .6]] }, pass: ['s', 'b'], shot: true, max: 2.4, then: { b: [4.2, 6.8] } }] },
  // ------------------------------------------------------------- screens for the ball
  { id: 'roll', core: true, name: english('Pick and roll'), about: english('A big man screens for the ball out front and rolls to the rim, with a shooter in each corner.'), fits: rolls,
    cast: { b: roller }, steps: [
      { go: { h: [.4, 8.2], b: [2.6, 6.0], x: [-6.95, .5], y: [6.95, .5], z: [-5.8, 5.2] }, wait: ['b'], max: 2.6, say: english('Wait for the screen') },
      { pick: 'b', to: [3.4, 4.6], pass: ['b', 'y', 'x'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'corner', name: english('Empty corner'), about: english('A pick and roll on a side with nobody else on it, so that no one is near enough to help.'), like: [PACE, RIM, LOCK], fits: rolls,
    cast: { b: roller }, steps: [
      { go: { h: [5.2, 6.2], b: [3.0, 4.7], x: [-2.4, 7.8], y: [-6.3, 4.4], z: [-6.95, .5] }, wait: ['h', 'b'], max: 3 },
      { pick: 'b', to: [2.0, 5.0], pass: ['b', 'x'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'side', name: english('Side pick and roll'), about: english('The screen comes on the wing and sends the ball to the middle. Look for the roll, then across the floor.'), like: [GRIND, GLASS, PRESS], fits: rolls,
    cast: { b: roller, x: shooter }, steps: [
      { go: { h: [5.6, 5.7], b: [2.9, 4.8], x: [-3.6, 7.3], y: [6.95, .5], z: [-6.95, .5] }, wait: ['h', 'b'], max: 3 },
      { pick: 'b', to: [1.4, 5.6], pass: ['b', 'x', 'y'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'horns', name: english('Horns'), about: english('Both big men at the elbows. One screens and rolls, and the other steps out behind him.'), like: [PACE, IN, PRESS], fits: ({ h, b, s }) => rolls({ h, b }) * .6 + shoots({ s }) * .4 + .2,
    cast: { b: roller, s: stretch }, steps: [
      { go: { h: [0, 8.2], b: [2.5, 4.9], s: [-2.5, 4.9], x: [6.95, .5], y: [-6.95, .5] }, wait: ['b', 's'], max: 3.2, say: english('Wait for the screen') },
      { pick: 'b', to: [3.4, 4.6], run: { s: [[-1.6, 7.7]] }, pass: ['b', 's', 'x'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'spain', name: english('Spain pick and roll'), about: english('As the big man rolls, a shooter gets in the way of his defender and then pops out to the arc.'), like: [PACE, MOTION], fits: ({ h, b, s }) => rolls({ h, b }) * .5 + shoots({ s }) * .6,
    cast: { b: roller, s: shooter }, steps: [
      { go: { h: [.2, 8.2], b: [2.4, 6.2], s: [-2.7, 3.4], x: [-6.95, .5], y: [6.95, .5] }, wait: ['b', 's'], max: 3, say: english('Wait for the screen') },
      { pick: 'b', to: [3.4, 4.8], run: { s: [[.7, 4.1], [-1.4, 7.8]] }, pass: ['b', 's', 'y'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'double', name: english('Double drag'), about: english('Two screens for the ball, one after the other. The first man rolls and the second steps out.'), like: [RUN, PACE, RIM], fits: ({ h, b, s }) => drives(h) * .5 + shoots({ s }) * .5 + .3,
    cast: { b: roller, s: stretch }, steps: [
      { go: { h: [-2.8, 7.9], b: [-.6, 6.4], s: [2.4, 6.3], x: [6.95, .5], y: [-6.95, .5] }, wait: ['b', 's'], max: 3, say: english('Wait for the screen') },
      { pick: 'b', to: [.8, 7.4], max: 4, say: english('Run your man into the screen') },
      { pick: 's', to: [4.6, 5.0], out: [-.4, 7.7], pass: ['s', 'x', 'y'], shot: true, max: 6, say: english('Now round the other one') }] },
  { id: 'twist', name: english('Twist'), about: english('Off one screen and straight back the other way off a second one.'), like: [LOCK, RUN, RIM], fits: ({ h, b }) => drives(h) * .6 + rolls({ h, b }) * .4,
    cast: { b: roller }, steps: [
      { go: { h: [-.4, 8.2], y: [1.7, 6.2], b: [4.4, 4.4], x: [-6.95, .5], z: [6.95, .5] }, wait: ['y', 'b'], max: 3, say: english('Wait for the screen') },
      { pick: 'y', to: [3.0, 7.0], out: [5.9, 5.2], max: 4, say: english('Run your man into the screen') },
      { pick: 'b', to: [-1.6, 5.0], pass: ['b', 'y', 'x'], shot: true, max: 6, say: english('Now round the other one') }] },
  { id: 'ram', name: english('Ram'), about: english('A big man gets a screen himself on his way to screen for the ball, so his own defender comes too late.'), like: [LOCK, GRIND, GLASS], fits: rolls,
    cast: { b: roller }, steps: [
      { go: { h: [.2, 8.2], b: [2.8, 1.4], y: [3.2, 4.7], x: [-6.95, .5], z: [-5.8, 5.2] }, wait: ['b', 'y'], max: 3.2 },
      { screen: [['y', 'b', [1.6, 6.6], [2.9, 2.6]]], max: 1.4, say: english('Wait for the screen') },
      { pick: 'b', to: [-3.2, 4.8], pass: ['b', 'z', 'y'], shot: true, max: 6, then: { y: [6.2, 4.4] }, say: english('Run your man into the screen') }] },
  { id: 'veer', name: english('Veer'), about: english('A big man screens for the ball, then turns round and screens for a shooter coming up from the corner.'), like: [MOTION, PACE], fits: shoots,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [1.0, 8.2], b: [-1.4, 6.3], s: [6.7, 1.3], x: [-6.95, .5], y: [-5.8, 4.5] }, wait: ['b', 's'], max: 3.2, say: english('Wait for the screen') },
      { pick: 'b', to: [-2.8, 7.2], max: 4, say: english('Run your man into the screen') },
      { screen: [['b', 's', [2.6, 7.2], [4.6, 3.4]]], max: 2, say: english('Wait for the screen') },
      { run: { s: [[2.6, 7.2]] }, pass: ['s', 'b'], shot: true, max: 2.6, then: { b: [1.6, 1.2] } }] },
  { id: 'slip', name: english('Slip the screen'), about: english('A big man comes up as if to screen, then runs to the rim before his defender knows it.'), like: [RUN, PRESS, RIM], fits: ({ b }) => .2 + (b.a.fin - 72) / 12,
    cast: { b: p => roller(p) + p.a.spd * 3 }, steps: [
      { go: { h: [-.4, 8.2], b: [3.4, 4.8], x: [-6.95, .5], y: [6.95, .5], z: [-5.7, 5.2] }, wait: ['b'], max: 2.8 },
      { run: { b: [[1.5, 6.7], [.7, .8]] }, pass: ['b', 'z'], shot: true, max: 3 }] },
  { id: 'ghost', name: english('Ghost screen'), about: english('A shooter runs up as if to screen for the ball, and keeps going out to the arc.'), like: [PACE, MOTION, RUN], fits: shoots,
    cast: { s: shooter }, steps: [
      { go: { h: [-1.4, 8.1], s: [4.0, 3.4], x: [-6.95, .5], y: [6.95, .5], b: [-2.9, 1.0] }, wait: ['s'], max: 2.8 },
      { run: { s: [[.9, 6.7], [4.7, 6.4]] }, pass: ['s'], shot: true, max: 3 }] },
  { id: 'hammer', name: english('Hammer'), about: english('The ball goes along the baseline while a shooter on the far side slips behind a screen into the corner.'), like: [MOTION, LOCK], fits: ({ h, s }) => shoots({ s }) * .7 + drives(h) * .3,
    cast: { s: shooter, y: big, b: roller }, steps: [
      { go: { h: [4.2, 6.6], b: [6.2, 4.9], s: [-5.8, 5.0], y: [-3.4, 3.0], x: [-1.0, 7.9] }, wait: ['h', 'b', 's'], max: 3.2 },
      { pick: 'b', to: [4.6, 2.2], screen: [['y', 's', [-6.95, .7], [-4.8, 3.2]]], run: { s: [[-6.95, .8]] }, pass: ['s', 'b', 'x'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  // ------------------------------------------------------------- hand-offs
  { id: 'dho', name: english('Dribble hand-off'), about: english('He dribbles at a teammate, hands him the ball on the run and gets in his defender’s way.'), like: [MOTION, RIM, RUN], fits: ({ s }) => drives(s),
    cast: { s: scorer }, steps: [
      { go: { h: [.4, 8.1], s: [6.5, 3.4], b: [-2.8, 1.0], x: [-6.95, .5], y: [-5.6, 5.2] }, wait: ['s'], max: 2.8 },
      { go: { h: [3.8, 6.5] }, wait: ['h'], max: 1.6 }, { hand: 's', max: 2.4 }, { drive: 's' }] },
  { id: 'turn', name: english('Corner hand-off'), about: english('A shooter comes off a screen in the corner straight into a hand-off from a big man, and turns the corner.'), like: [PACE, MOTION], fits: ({ s }) => shoots({ s }) * .5 + drives(s) * .5,
    cast: { s: p => shooter(p) + p.a.han * .3, y: passer }, steps: [
      { go: { h: [-3.2, 7.4], y: [1.4, 7.6], s: [6.8, 1.0], b: [4.6, 3.6], x: [-6.95, .5] }, wait: ['y', 's', 'b'], max: 3.4 },
      { pass: ['y'], max: 2.4 }, { screen: [['b', 's', [2.4, 7.4], [5.6, 2.6]]], max: 1.4, say: english('Wait for the screen') }, { hand: 's', max: 2.8, then: { b: [2.9, 1.0] } }, { drive: 's' }] },
  { id: 'pistol', name: english('Pistol'), about: english('Ahead to the wing, back in a hand-off, and at once a screen from a big man.'), like: [RUN, PRESS, PACE], fits: rolls,
    cast: { b: roller }, steps: [
      { go: { h: [2.0, 8.0], s: [5.8, 5.2], b: [2.4, 5.0], x: [-6.95, .5], y: [-5.6, 5.2] }, wait: ['s', 'b'], max: 3 },
      { pass: ['s'], max: 2.4 }, { hand: 'h', max: 2.4 }, { pick: 'b', to: [1.6, 5.0], pass: ['b', 's', 'y'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'weave', name: english('Weave'), about: english('Three men pass the ball from hand to hand across the top, until one of them finds a way in.'), like: [MOTION, PRESS, RIM], fits: ({ x }) => .2 + drives(x) * .7,
    cast: { x: scorer, s: cutter }, steps: [
      { go: { h: [0, 8.1], s: [5.6, 5.4], x: [-5.6, 5.4], b: [-3.6, .8], y: [6.95, .5] }, wait: ['s', 'x'], max: 3 },
      { go: { h: [2.4, 7.2] }, wait: ['h'], max: 1.2 }, { hand: 's', max: 2.2 }, { go: { s: [-1.8, 7.3], h: [5.8, 5.2] }, wait: ['s'], max: 1.8 }, { hand: 'x', max: 2.2 }, { drive: 'x' }] },
  // ------------------------------------------------------------- shooters off screens
  { id: 'stagger', name: english('Staggered screens'), plain: .1, about: english('A shooter runs up from the corner off two screens in a row.'), like: [PACE, MOTION, LOCK], fits: shoots,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [-3.2, 7.5], s: [6.95, .6], b: [4.9, 3.0], y: [2.8, 5.0], x: [-6.95, .5] }, wait: ['s', 'b', 'y'], max: 3.4 },
      { screen: [['b', 's', [.8, 7.8], [5.7, 2.2]], ['y', 's', [.8, 7.8], [3.2, 5.0], 1]], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[.8, 7.8]] }, pass: ['s'], shot: true, max: 3.2, then: { b: [2.9, 1.0], y: [5.9, 4.9] } }] },
  { id: 'floppy', name: english('Floppy'), about: english('Two shooters start under the basket and come out on both sides, each off a screen.'), like: [LOCK, MOTION], fits: ({ s, x }) => shoots({ s }) * .6 + shoots({ s: x }) * .4,
    cast: { s: shooter, x: shooter, b: big }, steps: [
      { go: { h: [0, 8.1], s: [2.8, .7], x: [-2.8, .7], b: [3.5, 3.6], y: [-3.5, 3.6] }, wait: ['s', 'x', 'b'], max: 3.4 },
      { screen: [['b', 's', [5.6, 5.3], [3.4, 2.5]], ['y', 'x', [-5.6, 5.3], [-3.4, 2.5]]], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[5.6, 5.3]], x: [[-5.6, 5.3]] }, pass: ['s', 'x'], shot: true, max: 2.8, then: { b: [2.9, .9], y: [-2.9, .9] } }] },
  { id: 'flare', name: english('Flare screen'), about: english('A shooter out front slips away from the ball behind a screen, to the wing.'), like: [MOTION, PACE], fits: shoots,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [-.6, 8.1], s: [2.4, 7.5], b: [4.4, 5.2], x: [-6.95, .5], y: [-5.8, 5.0] }, wait: ['s', 'b'], max: 3 },
      { screen: [['b', 's', [6.6, 3.7], [3.2, 6.4]]], max: 1.6, say: english('Wait for the screen') },
      { run: { s: [[6.6, 3.7]] }, pass: ['s', 'b'], shot: true, max: 2.6, then: { b: [1.0, 1.0] } }] },
  { id: 'elevator', name: english('Elevator doors'), plain: .1, about: english('A shooter runs up between two big men, who close the gap behind him.'), like: [PACE, LOCK], fits: shoots,
    cast: { s: shooter, b: big, y: big }, steps: [
      { go: { h: [4.4, 6.6], s: [-2.8, .8], b: [1.3, 4.9], y: [-1.3, 4.9], x: [-6.95, 1.6] }, wait: ['s', 'b', 'y'], max: 3.4 },
      { screen: [['b', 's', [0, 7.7], [.72, 5.0], 1], ['y', 's', [0, 7.7], [-.72, 5.0], 1]], max: 1.2, say: english('Wait for the screen') },
      { run: { s: [[-.2, 3.2], [0, 5.4], [0, 7.8]] }, pass: ['s'], shot: true, max: 3.2, then: { b: [2.8, 1.0], y: [-2.8, 1.0] } }] },
  { id: 'over', name: english('Over the top'), about: english('Your best scorer runs across the top over two screens, and gets the ball on the wing with room to go.'), like: [RIM, GRIND, RUN], fits: ({ s }) => drives(s),
    cast: { s: scorer, b: big }, steps: [
      { go: { h: [.4, 8.3], s: [-5.8, 5.2], y: [-2.5, 5.0], b: [2.5, 5.0], x: [-6.95, .5] }, wait: ['s', 'b', 'y'], max: 3.2 },
      { screen: [['y', 's', [5.8, 5.0], [-2.4, 5.2], 1], ['b', 's', [5.8, 5.0], [2.4, 5.2], 1]], max: 1, say: english('Wait for the screen') },
      { run: { s: [[-1.6, 6.2], [2.2, 6.2], [5.8, 5.0]] }, pass: ['s'], max: 3.2, then: { y: [-4.8, 4.8], b: [-2.8, 1.0] } }, { drive: 's' }] },
  { id: 'zipper', name: english('Zipper'), about: english('Up the side of the lane off a screen to the top, and then a screen for the ball.'), like: [GRIND, LOCK, PRESS], fits: ({ s, b }) => rolls({ h: s, b }),
    cast: { s: p => p.a.han + p.a.three * .4, b: roller }, steps: [
      { go: { h: [5.0, 6.2], s: [2.8, .9], b: [2.8, 4.4], x: [-6.95, .5], y: [-5.8, 4.9] }, wait: ['h', 's', 'b'], max: 3.4 },
      { screen: [['b', 's', [.2, 7.8], [2.8, 2.6]]], max: 1.6, say: english('Wait for the screen') },
      { run: { s: [[.2, 7.8]] }, pass: ['s'], max: 3, then: { b: [-1.8, 5.6] } }, { pick: 'b', to: [-3.2, 4.8], pass: ['b', 'y', 'h'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'runner', name: english('Baseline runner'), about: english('A shooter runs along the baseline from one corner to the other, past two screens.'), like: [MOTION, PACE], fits: shoots,
    cast: { s: shooter, b: big, y: big }, steps: [
      { go: { h: [2.8, 7.7], s: [-6.95, .8], b: [-2.9, 1.2], y: [2.9, 1.3], x: [-4.6, 5.8] }, wait: ['s', 'b', 'y'], max: 3.4 },
      { screen: [['b', 's', [6.9, 1.0], [-2.9, 1.2], 1], ['y', 's', [6.9, 1.0], [2.9, 1.3], 1]], max: 1, say: english('Wait for the screen') },
      { run: { s: [[-2.6, .4], [2.6, .4], [6.9, 1.0]] }, pass: ['s'], shot: true, max: 4, then: { b: [-2.9, 1.0] } }] },
  { id: 'sts', name: english('Screen the screener'), about: english('A shooter screens for a big man under the basket, then gets a screen of his own to the top.'), like: [MOTION, GRIND, IN], fits: shoots,
    cast: { s: shooter, y: big, b: big }, steps: [
      { go: { h: [4.8, 6.3], s: [2.8, 1.0], y: [-2.8, 1.0], b: [-.4, 5.0], x: [-6.2, 4.4] }, wait: ['s', 'y', 'b'], max: 3.4 },
      { screen: [['s', 'y', [2.8, 1.7], [-1.9, 1.3]]], max: 1.4, say: english('Wait for the screen') },
      { run: { y: [[2.8, 1.7]] }, pass: ['y'], shot: true, or: true, max: 1.1 },
      { screen: [['b', 's', [.2, 7.7], [-1.0, 2.6]]], max: 1.4, say: english('Wait for the screen') },
      { run: { s: [[.2, 7.7]] }, pass: ['s', 'y'], shot: true, max: 2.8 }] },
  { id: 'split', name: english('Split cuts'), about: english('The ball goes in to a big man, and the man who threw it screens for a shooter beside him.'), like: [MOTION, IN], fits: ({ s, b }) => shoots({ s }) * .7 + (b.a.iq - 70) / 25,
    cast: { b: passer, s: shooter }, steps: [
      { go: { h: [5.2, 6.0], s: [.6, 8.1], b: [1.8, 4.9], x: [-6.95, .5], y: [-5.8, 5.0] }, wait: ['b', 's'], max: 3 },
      { pass: ['b'], max: 2.6 }, { screen: [['h', 's', [5.9, 4.9], [2.8, 7.2]]], max: 1.4, say: english('Wait for the screen') },
      { run: { s: [[5.9, 4.9]] }, pass: ['s', 'h'], shot: true, max: 2.8, then: { h: [.6, 1.0] } }] },
  { id: 'away', name: english('Pass and screen away'), about: english('Throw it to one wing, screen for the shooter on the other, and cut to the basket if they both follow him.'), like: [MOTION, GLASS], fits: shoots,
    cast: { s: shooter }, steps: [
      { go: { h: [0, 8.1], x: [5.8, 5.2], s: [-5.8, 5.2], b: [-2.8, 1.0], y: [6.95, .5] }, wait: ['x', 's'], max: 3 },
      { pass: ['x'], max: 2.4 }, { screen: [['h', 's', [.4, 7.7], [-3.8, 5.6]]], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[.4, 7.7]] }, pass: ['s', 'h'], shot: true, max: 2.8, then: { h: [.6, 1.0] } }] },
  { id: 'curl', name: english('Curl'), about: english('He comes up off a screen as if for a jump shot, but turns tight round it into the lane.'), like: [RIM, GRIND, IN], fits: ({ s }) => .2 + ((s.a.mid + s.a.fin) / 2 - 70) / 9,
    cast: { s: p => p.a.mid + p.a.fin + p.a.spd * 2 - (p.role > 3 ? 30 : 0), b: big }, steps: [
      { go: { h: [-.6, 8.1], s: [6.6, 1.0], b: [4.2, 4.2], x: [-6.95, .5], y: [-5.8, 5.0] }, wait: ['s', 'b'], max: 3.4 },
      { screen: [['b', 's', [1.2, 3.4], [5.3, 2.4]]], max: 1.8, say: english('Wait for the screen') },
      { run: { s: [[1.0, 3.2]] }, pass: ['s', 'b'], shot: true, max: 2.8, then: { b: [5.8, 5.2] } }] },
  // ------------------------------------------------------------- cuts to the basket
  { id: 'rub', name: english('High-post cut'), about: english('Throw it to the wing, run off a screen at the free-throw line, and get it back at the rim.'), like: [MOTION, GRIND, IN], fits: ({ h }) => .3 + (h.a.fin - 70) / 16,
    cast: { b: big }, steps: [
      { go: { h: [2.6, 7.8], x: [6.1, 4.9], b: [2.6, 4.9], y: [-5.8, 5.0], z: [-6.95, .6] }, wait: ['x', 'b'], max: 3 },
      { pass: ['x'], max: 2.4 }, { screen: [['b', 'h', [1.0, .9], [2.4, 5.8]]], max: 1.2, say: english('Wait for the screen') },
      { run: { h: [[1.0, .9]] }, pass: ['h', 'b'], shot: true, max: 2.6, then: { b: [1.0, 7.7] } }] },
  { id: 'flex', name: english('Flex'), about: english('Along the baseline off a screen to the rim. If that is shut, whoever set it comes up for a jump shot.'), like: [MOTION, GRIND, GLASS], fits: finishes,
    cast: { s: cutter, b: p => p.a.mid + p.role * 6 }, steps: [
      { go: { h: [-2.6, 7.7], s: [6.8, .8], b: [3.1, 1.3], y: [2.6, 7.4], x: [-6.95, .5] }, wait: ['s', 'b'], max: 3.4 },
      { screen: [['b', 's', [.2, 1.0], [4.6, 1.1]]], max: 1.4, say: english('Wait for the screen') },
      { run: { s: [[.2, .9]] }, pass: ['s'], shot: true, or: true, max: 1.9 },
      { screen: [['y', 'b', [2.6, 5.0], [3.0, 2.8]]], max: 1.4, say: english('Wait for the screen') },
      { run: { b: [[2.6, 5.0]] }, pass: ['b', 's'], shot: true, max: 2.4, then: { y: [5.9, 5.0] } }] },
  { id: 'back', name: english('Back door'), about: english('A big man at the elbow has the ball. The man on the wing steps out for it, then cuts behind his defender.'), like: [MOTION, LOCK, GRIND], fits: ({ s, b }) => .1 + (s.a.fin - 70) / 18 + (b.a.iq - 70) / 25,
    cast: { b: passer, s: cutter }, steps: [
      { go: { h: [.2, 8.1], b: [2.6, 5.0], s: [5.8, 5.4], x: [-6.95, .6], y: [-5.6, 5.2] }, wait: ['b', 's'], max: 3 },
      { pass: ['b'], max: 2.4 }, { run: { s: [[6.4, 5.6], [.9, .9]] }, pass: ['s'], shot: true, or: true, max: 2.2 }, { hand: 'h', max: 2.4 }, { drive: 'h' }] },
  { id: 'shuffle', name: english('Shuffle cut'), about: english('From the wing off a screen at the elbow to the rim, while the ball is on the other side.'), like: [MOTION, GLASS], fits: finishes,
    cast: { s: cutter, b: stretch }, steps: [
      { go: { h: [-1.8, 7.9], s: [5.9, 5.2], b: [2.5, 5.0], y: [-6.95, .5], x: [-5.6, 5.2] }, wait: ['s', 'b'], max: 3 },
      { screen: [['b', 's', [2.0, 2.2], [4.2, 4.6]]], max: 1.5, say: english('Wait for the screen') },
      { run: { s: [[2.0, 2.2]] }, pass: ['s', 'b', 'y'], shot: true, max: 2.8, then: { b: [2.9, 7.0] } }] },
  // ------------------------------------------------------------- near the basket, and on his own
  { id: 'highlow', name: english('High-low'), about: english('In to a big man at the free-throw line, and from there down to the other one, who holds his man off.'), like: [IN, GLASS, GRIND], fits: ({ s, b }, G) => posts({ s }, G) * .8 + (b.a.iq - 72) / 30,
    cast: { s: inside, b: passer }, steps: [
      { go: { h: [-4.4, 6.8], b: [.6, 4.9], s: [2.9, 1.4], x: [-6.95, .5], y: [6.4, 4.4] }, wait: ['b', 's'], max: 3 },
      { pass: ['b'], max: 2.4 }, { seal: 's', pass: ['s'], max: 3.6 }] },
  { id: 'cross', name: english('Cross screen'), about: english('A screen under the basket brings your strongest scorer across the lane to the side the ball is on.'), like: [IN, GRIND, GLASS], fits: posts,
    cast: { s: inside, b: p => p.a.three + p.s * 20 }, steps: [
      { go: { h: [5.4, 5.8], s: [-2.8, 1.2], b: [2.8, 1.0], x: [-5.8, 5.2], y: [-.4, 8.0] }, wait: ['h', 's', 'b'], max: 3.2 },
      { screen: [['b', 's', [2.75, 2.0], [-1.8, 1.4]]], max: 1.5, say: english('Wait for the screen') },
      { run: { s: [[2.75, 2.2]] }, pass: ['s'], shot: true, or: true, max: 1.5, then: { b: [-6.2, 1.6] } }, { seal: 's', pass: ['s'], max: 3 }] },
  { id: 'triangle', name: english('Triangle'), about: english('To the wing, then the man who threw it runs to the corner, and the ball goes in to the post between them.'), like: [IN, GRIND, MOTION], fits: posts,
    cast: { s: inside }, steps: [
      { go: { h: [3.0, 7.7], x: [6.0, 5.1], s: [2.8, 2.4], y: [-2.6, 5.4], z: [-6.6, 3.0] }, wait: ['x', 's'], max: 3 },
      { pass: ['x'], max: 2.4 }, { go: { h: [6.95, .6], y: [.4, 7.9] }, wait: ['h'], max: 2 }, { seal: 's', pass: ['s'], max: 3.6 }] },
  { id: 'iso', name: english('Isolation'), about: english('Four men get out of the way, and your best scorer takes on his man.'), like: [RIM, RUN, IN], fits: ({ s }) => drives(s) * .8,
    cast: { s: scorer }, steps: [
      { go: { h: [-1.0, 8.1], s: [5.4, 5.8], x: [-6.95, .5], y: [-5.8, 4.8], b: [-3.2, 1.0] }, wait: ['s'], max: 3 },
      { pass: ['s'], max: 2.6 }, { drive: 's' }] }
];
const ZONE = [
  { id: 'gap', core: true, name: english('Beat the zone'), about: english('The ball goes to the wing and into the middle, then out to whoever a zone left alone.'), fits: () => 1.5,
    cast: { s: p => p.a.three, y: p => p.a.three, b: p => p.a.iq + (p.role > 2 ? 10 : 0) }, steps: [
      { go: { h: [-.8, 8.0], x: [5.9, 5.3], s: [6.95, .6], b: [.2, 4.9], y: [-5.9, 5.2] }, wait: ['x', 'b', 's'], max: 3 },
      { pass: ['x'], max: 2.4 }, { pass: ['s', 'b'], max: 2.4 }, { pass: ['s', 'y', 'h'], shot: true, max: 2.4 }] },
  { id: 'overload', name: english('Overload'), about: english('Four men on one side, more than the zone has there. One of them has to be free.'), like: [PACE, GRIND, IN], fits: ({ s }) => .8 + shoots({ s }) * .4,
    cast: { s: shooter, b: roller }, steps: [
      { go: { h: [2.0, 7.9], x: [5.8, 5.2], s: [6.95, .6], b: [2.9, 1.2], y: [-5.9, 5.0] }, wait: ['x', 's', 'b'], max: 3 },
      { pass: ['x'], max: 2.4 }, { pass: ['s'], shot: true, or: true, max: 1.3 }, { pass: ['b', 'h', 'y', 's'], shot: true, max: 2.4 }] },
  { id: 'middle', name: english('Into the middle'), about: english('To a man who can pass in the heart of the zone. He looks under the basket first, then to the corner.'), like: [IN, GLASS, MOTION], fits: ({ b }) => .7 + (b.a.iq - 70) / 20,
    cast: { b: passer, y: cutter, s: shooter }, steps: [
      { go: { h: [-2.4, 7.7], b: [.8, 4.7], y: [2.9, .8], s: [-6.95, .7], x: [5.9, 5.2] }, wait: ['b', 'y', 's'], max: 3 },
      { pass: ['b'], max: 2.8 }, { pass: ['y', 's', 'x'], shot: true, max: 2.6 }] },
  { id: 'swing', name: english('Swing it round'), about: english('From one side to the other faster than the zone can move, to a shooter on the far wing.'), like: [MOTION, PACE, LOCK], fits: ({ s }) => .7 + shoots({ s }) * .5,
    cast: { s: shooter }, steps: [
      { go: { h: [.2, 8.1], x: [5.9, 5.0], s: [-6.1, 4.6], b: [.2, 4.9], y: [2.9, .8] }, wait: ['x', 's'], max: 3 },
      { pass: ['x'], max: 2.4 }, { pass: ['h'], max: 2.2 }, { pass: ['s', 'b'], shot: true, max: 2.2 }] },
  { id: 'behind', name: english('Run the baseline'), about: english('A shooter runs behind the zone from one corner to the other while everybody watches the ball.'), like: [MOTION, RUN, PRESS], fits: ({ s }) => .6 + shoots({ s }) * .5,
    cast: { s: shooter }, steps: [
      { go: { h: [-1.2, 8.0], x: [5.3, 5.8], s: [-6.95, .7], y: [.2, 4.9], b: [2.9, 1.8] }, wait: ['x', 's'], max: 3 },
      { pass: ['x'], max: 2.4 }, { run: { s: [[-2.6, .4], [2.6, .4], [6.95, .8]] }, pass: ['s', 'b'], shot: true, max: 3.6 }] },
  { id: 'short', name: english('Short corner'), about: english('The ball goes behind the zone near the baseline, and the man at the free-throw line dives to the rim.'), like: [RIM, IN, GLASS], fits: ({ y }) => .7 + (y.a.fin - 72) / 20,
    cast: { y: roller, b: p => p.a.mid + p.a.iq * .4 + p.role * 3, s: shooter }, steps: [
      { go: { h: [.8, 8.1], x: [5.9, 5.0], b: [4.6, .8], y: [.2, 4.9], s: [-5.9, 5.0] }, wait: ['x', 'b', 'y'], max: 3 },
      { pass: ['x'], max: 2.4 }, { pass: ['b'], max: 2.4 }, { run: { y: [[1.2, 2.8]] }, pass: ['y', 's', 'h', 'x'], shot: true, max: 2.6 }] },
  { id: 'screenz', name: english('Screen the zone'), about: english('A big man screens the zone’s outside man, so that nobody can get to the shooter in the corner.'), like: [LOCK, GRIND, PRESS], fits: ({ s }) => .6 + shoots({ s }) * .6,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [1.0, 8.1], x: [5.6, 5.6], s: [6.95, .7], b: [3.0, 2.2], y: [-6.0, 4.8] }, wait: ['x', 's', 'b'], max: 3 },
      { pass: ['x'], max: 2.4 }, { screen: [['b', 's', [6.95, .7], [4.9, 1.6]]], max: 1.3, say: english('Wait for the screen') }, { pass: ['s', 'b', 'h'], shot: true, max: 2.4 }] },
  { id: 'front', name: english('Two in front'), about: english('Two men out front and one in each corner, for a zone with one or three men at the top.'), like: [PACE, RUN, LOCK], fits: ({ s }, G) => (G.zone.odd(1 - s.team) ? 1.6 : .3) + shoots({ s }) * .3,
    cast: { s: shooter, y: shooter, b: passer }, steps: [
      { go: { h: [-2.8, 7.5], x: [2.8, 7.5], s: [6.95, .6], y: [-6.95, .6], b: [.2, 4.5] }, wait: ['x', 's', 'b'], max: 3 },
      { pass: ['x'], max: 2.4 }, { pass: ['s', 'b'], shot: true, or: true, max: 1.6 }, { pass: ['h', 'b', 's'], max: 1.6 }, { pass: ['y', 's', 'b'], shot: true, max: 2.4 }] }
];
// For throw-ins the ball is on the right, and h's place is only for the drawing: he stands wherever the referee gave him the ball
const BASE = [
  { id: 'box', name: english('Box'), about: english('Four men in a square. One screens up for a shooter, who goes to the corner, and turns to the basket.'), core: true, fits: ({ s }) => .6 + shoots({ s }) * .4,
    cast: { s: shooter, b: roller }, steps: [
      { go: { h: [3.4, -2.2], s: [2.6, 4.6], b: [2.8, 1.4], x: [-2.8, 1.4], y: [-2.6, 4.6] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [6.9, 1.0], [3.0, 3.6]]], max: .9 },
      { run: { s: [[6.9, 1.0]], y: [[.4, 7.8]] }, pass: ['b', 's', 'y'], shot: true, max: 2.6, then: { b: [1.4, .9] } }] },
  { id: 'boxx', name: english('Box, across'), about: english('From the same square, a screen under the basket for the man on the far side, who comes to the ball.'), like: [IN, GLASS, GRIND, RIM], need: 2, fits: finishes,
    cast: { s: p => p.a.fin + p.s * 30, b: big, x: shooter }, steps: [
      { go: { h: [3.4, -2.2], s: [-2.8, 1.4], b: [2.8, 1.4], x: [2.6, 4.6], y: [-2.6, 4.6] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [2.2, .9], [-1.6, 1.4]]], max: 1.1 },
      { run: { s: [[2.2, 1.0]], x: [[6.9, 1.4]], y: [[.2, 7.8]] }, pass: ['s', 'b', 'x', 'y'], shot: true, max: 2.4, then: { b: [-2.4, 1.0] } }] },
  { id: 'stack', name: english('Stack'), about: english('Three men in a line beside the lane break three ways: to the corner, to the rim and to the top.'), like: [PACE, RUN, LOCK], fits: ({ s }) => .5 + shoots({ s }) * .5,
    cast: { s: shooter, b: roller }, steps: [
      { go: { h: [3.4, -2.2], s: [2.8, 1.0], b: [2.9, 3.1], y: [2.9, 5.2], x: [-5.8, 4.8] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [6.9, 1.2], [3.7, 1.7]]], max: .9 },
      { run: { s: [[6.9, 1.2]], y: [[.6, 7.8]] }, pass: ['s', 'b', 'y'], shot: true, max: 2.6, then: { b: [1.3, .9] } }] },
  { id: 'line', name: english('Four across'), about: english('Four men at the free-throw line leave at once, and nobody is left to guard the rim.'), like: [RUN, RIM, PRESS], fits: ({ b }) => .5 + (b.a.fin - 72) / 16,
    cast: { b: p => roller(p) + p.a.spd * 2, s: shooter }, steps: [
      { go: { h: [3.4, -2.2], s: [3.7, 4.6], b: [1.3, 4.6], x: [-1.2, 4.6], y: [-3.7, 4.6] }, wait: ['s', 'b'], max: 1.6 },
      { run: { b: [[1.4, 1.0]], s: [[6.9, 1.2]], x: [[.4, 7.8]], y: [[-5.9, 5.0]] }, pass: ['b', 's', 'x'], shot: true, max: 2.6 }] },
  { id: 'sneak', name: english('Throw and step in'), about: english('Whoever throws it in gets it straight back in the corner, behind a screen.'), like: [MOTION, PACE, PRESS], need: 3, fits: ({ h }) => shoots({ s: h }),
    cast: { b: big }, steps: [
      { go: { h: [3.4, -2.2], y: [3.2, 4.8], b: [2.8, 1.8], x: [-5.9, 5.0], z: [-2.8, 1.0] }, wait: ['b'], max: 1.6 },
      { run: { y: [[4.4, 6.2]] }, pass: ['y'], max: 2.4 }, { screen: [['b', 'h', [6.9, 1.0], [4.8, 1.6], 1]], max: .9 }, { run: { h: [[6.9, 1.0]] }, pass: ['h', 'b'], shot: true, max: 2.4, then: { b: [1.6, 1.0] } }] },
  { id: 'wing', name: english('Out to the wing'), about: english('A shooter on the far side runs across the lane and up to the wing, past two screens.'), like: [LOCK, MOTION, GRIND], need: 3, fits: shoots,
    cast: { s: shooter, b: big, y: big }, steps: [
      { go: { h: [3.4, -2.2], s: [-2.8, 1.2], b: [2.8, 2.4], y: [2.8, 4.9], x: [-5.8, 4.8] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [5.8, 5.0], [2.7, 2.4], 1], ['y', 's', [5.8, 5.0], [3.6, 4.6], 1]], max: .6 },
      { run: { s: [[.4, 2.6], [3.0, 3.5], [5.8, 5.0]] }, pass: ['s', 'b', 'y'], shot: true, max: 2.8, then: { b: [1.6, 1.0], y: [.8, 7.6] } }] }
];
const SIDE = [
  { id: 'spop', name: english('Pop to the ball'), about: english('A shooter comes up off a screen to the wing, right in front of the man who throws it in.'), core: true, fits: ({ s }) => .5 + shoots({ s }) * .5,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [8.2, 6.0], s: [2.8, 1.0], b: [3.2, 3.6], y: [1.0, 5.4], x: [-6.4, 3.8] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [5.4, 5.3], [3.3, 2.4]]], max: 1.1 },
      { run: { s: [[5.4, 5.3]], y: [[1.8, 7.8]] }, pass: ['s', 'y'], shot: true, max: 2.6, then: { b: [2.8, 1.0] } }] },
  { id: 'slob', name: english('Sideline lob'), plain: .2, about: english('A screen behind his man, and the throw-in goes straight up to the rim for a dunk.'), like: [RUN, RIM, PRESS], need: 2, fits: ({ s }) => dunkSkill(s) > 0 ? (s.a.jmp - 72) / 7 : 0,
    cast: { s: leaper, b: big }, steps: [
      { go: { h: [8.2, 6.0], s: [2.6, 7.0], b: [2.4, 4.6], y: [4.8, 2.4], x: [-6.4, 4.2] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [.6, .6], [2.4, 5.6]]], max: 1 },
      { run: { s: [[.5, .6]], y: [[5.9, 4.6]] }, pass: ['s', 'b', 'y'], shot: true, max: 2.8, then: { b: [3.6, 6.4] } }] },
  { id: 'sback', name: english('Get it back'), about: english('In to a big man, and the man who threw it runs by him for a hand-off and goes at the rim.'), like: [MOTION, RIM, PACE], need: 2, fits: ({ h }) => drives(h),
    cast: { y: passer }, steps: [
      { go: { h: [8.2, 6.0], y: [2.6, 5.4], b: [-2.8, 1.0], x: [-6.95, .6], z: [-5.4, 5.4] }, wait: ['y'], max: 1.6 },
      { run: { y: [[4.6, 6.6]] }, pass: ['y'], max: 2.6 }, { hand: 'h', max: 2.4 }, { drive: 'h' }] },
  { id: 'szip', name: english('Sideline zipper'), about: english('Up off a screen to the top for the throw-in, and straight into a pick and roll.'), like: [GRIND, LOCK, GLASS], fits: ({ s, b }) => rolls({ h: s, b }),
    cast: { s: p => p.a.han + p.a.three * .4, b: roller }, steps: [
      { go: { h: [8.2, 6.0], s: [2.8, 1.0], b: [2.8, 3.8], y: [-6.95, .5], x: [-5.6, 5.0] }, wait: ['s', 'b'], max: 1.6 },
      { screen: [['b', 's', [1.8, 7.6], [2.8, 2.5]]], max: 1.1 },
      { run: { s: [[1.8, 7.6]] }, pass: ['s'], max: 2.8, then: { b: [-.4, 5.6] } }, { pick: 'b', to: [-2.0, 5.0], pass: ['b', 'x', 'y'], shot: true, max: 6, say: english('Run your man into the screen') }] },
  { id: 'sdouble', name: english('Two screens for a three'), about: english('A shooter crosses the floor behind two big men and catches the throw-in at the arc.'), like: [PACE, LOCK, MOTION], need: 3, fits: shoots,
    cast: { s: shooter, b: big, y: big }, steps: [
      { go: { h: [8.2, 6.0], s: [-3.4, 2.4], y: [-.6, 4.9], b: [2.0, 5.1], x: [6.95, .5] }, wait: ['s', 'b', 'y'], max: 1.6 },
      { screen: [['y', 's', [4.4, 6.4], [-.6, 4.9], 1], ['b', 's', [4.4, 6.4], [2.0, 5.1], 1]], max: .6 },
      { run: { s: [[-1.0, 6.0], [1.8, 6.4], [4.5, 6.4]] }, pass: ['s', 'x'], shot: true, max: 3, then: { b: [1.0, 1.2], y: [-1.2, 7.6] } }] },
  { id: 'selev', name: english('Sideline elevator'), about: english('Between two big men and out to the arc, before the doors close on his defender.'), like: [PACE, MOTION, RUN], need: 3, fits: shoots,
    cast: { s: shooter, b: big, y: big }, steps: [
      { go: { h: [8.2, 6.0], s: [2.8, 1.0], b: [1.2, 5.0], y: [3.6, 5.0], x: [-6.4, 3.8] }, wait: ['s', 'b', 'y'], max: 1.6 },
      { screen: [['b', 's', [2.5, 7.6], [1.75, 5.0], 1], ['y', 's', [2.5, 7.6], [3.2, 5.0], 1]], max: .8 },
      { run: { s: [[2.5, 3.6], [2.5, 5.5], [2.6, 7.7]] }, pass: ['s', 'y'], shot: true, max: 2.8, then: { b: [-.8, 1.4], y: [5.9, 4.0] } }] },
  { id: 'sslip', name: english('Look the other way'), about: english('One man runs at the ball and everybody watches him, while another slips behind to the basket.'), like: [LOCK, GLASS, IN, PRESS], need: 2, fits: finishes,
    cast: { s: cutter, b: big }, steps: [
      { go: { h: [8.2, 6.0], s: [4.4, 5.0], y: [1.0, 5.4], b: [-2.8, 1.0], x: [-6.4, 3.8] }, wait: ['s', 'y'], max: 1.6 },
      { run: { y: [[4.2, 7.4]], s: [[5.6, 5.4], [1.0, 1.0]] }, pass: ['s', 'y'], shot: true, max: 2.8 }] }
];
const LAST = [
  { id: 'flat', core: true, name: english('Four flat'), about: english('Everybody else along the baseline, and the man with the ball goes when it is time.'), need: 2, fits: ({ h }) => drives(h),
    cast: {}, steps: [{ go: { h: [0, 8.2], x: [6.95, .5], y: [-6.95, .5], b: [4.2, .8], z: [-4.2, .8] }, wait: ['h', 'b', 'z'], max: 2.6 }, { drive: 'h' }] },
  { id: 'lpick', name: english('One screen, one shot'), about: english('A screen at the top with a shooter in every corner of the floor, so that they can’t help.'), like: [PACE, GRIND, LOCK, RUN], fits: rolls,
    cast: { b: roller, x: shooter }, steps: [
      { go: { h: [0, 8.3], b: [2.2, 6.2], x: [5.9, 4.9], y: [-6.95, .5], z: [-5.9, 4.9] }, wait: ['b'], max: 2, say: english('Wait for the screen') },
      { pick: 'b', to: [3.2, 4.8], pass: ['b', 'x', 'z'], shot: true, max: 5, say: english('Run your man into the screen') }] },
  { id: 'ldouble', name: english('Double screen for three'), about: english('Two big men side by side, and your best shooter comes over the top of them.'), like: [PACE, MOTION, LOCK], need: 3, fits: shoots,
    cast: { s: shooter, b: big, y: big }, steps: [
      { go: { h: [-3.6, 7.3], s: [4.6, 2.0], b: [2.8, 4.5], y: [.7, 5.2], x: [-6.95, .5] }, wait: ['s', 'b', 'y'], max: 2.6 },
      { screen: [['b', 's', [.6, 7.8], [3.0, 4.5], 1], ['y', 's', [.6, 7.8], [1.7, 5.4], 1]], max: .8, say: english('Wait for the screen') },
      { run: { s: [[4.0, 5.4], [2.4, 6.8], [.8, 7.8]] }, pass: ['s', 'y'], shot: true, max: 2.8, then: { b: [2.8, 1.0], y: [4.8, 6.2] } }] },
  { id: 'lflare', name: english('Fake and flare'), about: english('He starts for the basket, then runs behind a screen out to the arc.'), like: [MOTION, PACE, PRESS, RUN], need: 3, fits: shoots,
    cast: { s: shooter, b: big }, steps: [
      { go: { h: [-.8, 8.1], s: [2.6, 7.2], b: [4.6, 4.4], x: [-6.95, .5], y: [-5.8, 4.9] }, wait: ['s', 'b'], max: 2.6 },
      { screen: [['b', 's', [6.3, 4.5], [3.8, 5.2], 1]], max: .8, say: english('Wait for the screen') },
      { run: { s: [[2.6, 5.4], [6.4, 4.2]] }, pass: ['s', 'y'], shot: true, max: 2.8, then: { b: [1.4, 1.2] } }] },
  { id: 'liso', name: english('Give him the ball'), about: english('To your best scorer at the elbow, with one side of the floor to himself.'), like: [IN, RIM, GRIND, GLASS], need: 2, fits: ({ s }) => .4 + drives(s) * .8,
    cast: { s: scorer }, steps: [
      { go: { h: [.4, 8.2], s: [3.4, 5.2], x: [-6.95, .5], y: [-5.8, 5.0], b: [-3.2, 1.0] }, wait: ['s'], max: 2.4 },
      { pass: ['s'], max: 2 }, { drive: 's' }] },
  { id: 'lback', name: english('Decoy'), about: english('They all expect a three. The big man who screens for it runs to the rim instead.'), like: [LOCK, GLASS, PRESS, IN], need: 2, fits: ({ s, b }) => .2 + shoots({ s }) * .3 + (b.a.fin - 72) / 16,
    cast: { s: shooter, b: roller }, steps: [
      { go: { h: [-.6, 8.1], s: [2.9, 1.0], b: [3.6, 4.6], x: [-6.95, .5], y: [-5.8, 5.0] }, wait: ['s', 'b'], max: 2.6 },
      { screen: [['b', 's', [5.8, 5.2], [3.4, 2.8]]], max: 1.2, say: english('Wait for the screen') },
      { run: { s: [[5.8, 5.2]] }, pass: ['b', 's'], shot: true, max: 2.6, then: { b: [.9, .9] } }] }
];
export const PLAYS = Object.entries({ half: HALF, zone: ZONE, base: BASE, side: SIDE, last: LAST }).flatMap(([kind, l]) => l.map(p => ({ ...p, kind })));
export const playOf = id => PLAYS.find(p => p.id === id) || null;
// --------------------------------------------------------------- the clubs' own books
const ROOM = { half: 24, zone: 6, base: 5, side: 5, last: 4 }, FOND = .75; // how many of each a club has; how much a coach who likes a play counts against the luck of the draw
// a number from 0 to 1 that is always the same for this club and this play
const draw = (team, id) => { let n = 7 + team.id * 101; for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 100003; return n * 16807 % 100003 / 100003; };
const books = new Map(); // by club and coach
export const fond = (team, p) => !!p.like && p.like.includes(team.coach.style);
// The plays of a club, section by section: those everybody has, then the ones its coach likes, then whatever he has picked up over the years. A new coach brings his own
export function bookOf(team) {
  const key = `${team.id} ${team.coach.style}`; if (books.has(key)) return books.get(key); const worth = p => (p.core ? 9 : 0) + (fond(team, p) ? FOND : 0) + draw(team, p.id);
  const l = SECTIONS.flatMap(([kind]) => { const of = PLAYS.filter(p => p.kind === kind), best = new Set([...of].sort((a, b) => worth(b) - worth(a)).slice(0, ROOM[kind])); return of.filter(p => best.has(p)); }); books.set(key, l); return l;
}
