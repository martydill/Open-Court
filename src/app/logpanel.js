// The play-by-play panel, opened from the pause menu and from the results of a game.
import { $ } from '../dom.js';
import { gameLog, sheetOf } from './logview.js';
export class LogPanel {
  // at: what was chosen last
  constructor(app) { this.app = app; this.at = {}; $('pb1').onclick = () => this.open('pausep', 'pb1'); $('pb2').onclick = () => this.open('endp', 'pb2'); }
  open(from, by) { const { match, G } = this.app; $('pbL').replaceChildren(gameLog(sheetOf(G), this.at, !G.over)); $('pbX').onclick = () => { match.show(from); $(by).focus({ preventScroll: true }); }; match.show('logp'); $('logp').scrollTop = 0; $('pbX').focus({ preventScroll: true }); }
}
