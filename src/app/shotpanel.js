// The shot chart panel, opened from the pause menu and from the results of a game.
import { $ } from '../dom.js';
import { gameChart } from './shotview.js';
// what a chart needs to know about a game on the floor, the user's side first
export const sidesOf = G => G.T.map((t, i) => { const shots = G.chart.list.filter(s => s.team === i), men = new Map(); for (const s of shots) men.set(s.pl.key, s.pl.name); return { name: t.nick, men: [...men].map(([id, name]) => ({ id, name })), shots: shots.map(s => ({ ...s, id: s.pl.key })) }; });
export class ShotPanel {
  // at: the club and the man chosen last
  constructor(app) { this.app = app; this.at = {}; $('sh1').onclick = () => this.open('pausep', 'sh1'); $('sh2').onclick = () => this.open('endp', 'sh2'); }
  open(from, by) { const { match, G } = this.app; $('shL').replaceChildren(gameChart(sidesOf(G), this.at)); $('shX').onclick = () => { match.show(from); $(by).focus({ preventScroll: true }); }; match.show('shotp'); $('shotp').scrollTop = 0; $('shX').focus({ preventScroll: true }); }
}
