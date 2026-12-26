// Small helpers for the page around the canvas.
import { lum } from './game/league.js';
export const $ = id => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; // the visitor asked for less movement
export const touch = matchMedia('(pointer:coarse)').matches; // a finger is the main way of pointing
export const query = new URLSearchParams(location.search), TEST = query.has('test');
// gives an element a team's colour, and lettering that reads on it
export const paint = (e, hex) => { e.style.setProperty('--k', hex); e.style.setProperty('--i', lum(hex) > .30 ? '#0c1215' : '#fff'); };
// Tells somebody who listens to the page instead of looking at it. What is said has to go in a place that was there already, and a dialog silences everything outside it, so each has a place of its own
const said = new WeakMap(); export function announce(text, e = $('say')) { if (!e) return; clearTimeout(said.get(e)); e.textContent = ''; said.set(e, setTimeout(() => { e.textContent = text; }, 60)); }
export const wait = ms => new Promise(r => setTimeout(r, ms));
