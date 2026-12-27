// The frame rate in the corner, switched on in the Debug section that ?debug adds to the main menu. The browser remembers it, but shows it only where it can be switched off again.
import { $, query } from '../dom.js';
import { tr } from '../i18n.js';
import { store } from '../app/settings.js';
export class FrameRate {
  constructor() { const e = $('fr'); this.on = e.checked = query.has('debug') && !!store('fps'); e.onchange = () => { this.on = e.checked; store('fps', this.on); if (!this.on) $('fps').textContent = ''; }; }
  // ms: how long a frame has been taking. level: how far the picture has been turned down, see render/quality.js
  show(ms, level) { if (this.on) $('fps').textContent = tr('{n} fps, level {level}', { n: Math.round(1000 / ms), level }); }
}
