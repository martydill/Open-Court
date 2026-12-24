// Small helpers for the page around the canvas.
import { lum } from './game/league.js';
export const $ = id => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; // the visitor asked for less movement
export const touch = matchMedia('(pointer:coarse)').matches; // a finger is the main way of pointing
export const query = new URLSearchParams(location.search), TEST = query.has('test');
// gives an element a team's colour, and lettering that reads on it
export const paint = (e, hex) => { e.style.setProperty('--k', hex); e.style.setProperty('--i', lum(hex) > .30 ? '#0c1215' : '#fff'); };
export const wait = ms => new Promise(r => setTimeout(r, ms));
