// Which language and units the page is in: chosen at the start, before anything is drawn, and changed from the menu. The words themselves are looked up in i18n.js.
import { $, TEST, query } from '../dom.js';
import { LANGUAGES, knows, language, speak, tr } from '../i18n.js';
import { isMetric, useMetric } from '../units.js';
import { printed } from './bindings.js';
import { store } from './settings.js';
const SAID = ['aria-label', 'title'], AZERTY = { KeyW: 'Z', KeyZ: 'W', KeyA: 'Q', KeyQ: 'A', Semicolon: 'M', KeyM: ',', Comma: ';', Period: ':', Slash: '!', BracketLeft: '^', BracketRight: '$', Quote: 'ù', Backquote: '²', Minus: ')' };
// ?lang= in the address, what was chosen before, or the first of the browser's languages that the game has
export function choose(asked, had, wanted = []) { const l = [asked, had, ...wanted].filter(Boolean).map(s => String(s).toLowerCase().split('-')[0]); return l.find(k => Object.hasOwn(LANGUAGES, k)) || 'en'; }
// What is printed on the keys, which the bindings only know as places on the keyboard. A digit is called that even where it takes Shift. Only some browsers tell; elsewhere a French one is taken for AZERTY, which Canada and Switzerland don't use
export async function caps(nav) {
  try { const map = await nav.keyboard?.getLayoutMap?.(); if (map?.size) return Object.fromEntries([...map].filter(([c, s]) => !/^(Digit|Numpad|Space)/.test(c) && s.trim()).map(([c, s]) => { const big = s.toUpperCase(); return [c, big.length === s.length ? big : s]; })); } catch (e) { } return /^fr(-(fr|be|lu|mc))?$/i.test(nav.language) ? AZERTY : {};
}
// load(path): gives what is in a JSON file
export async function openLanguage(load) {
  const to = choose(query.get('lang'), TEST ? 'en' : store('lang'), navigator.languages || [navigator.language]); if (to !== 'en') try { speak(to, await load(`assets/lang/${to}.json`)); } catch (e) { console.warn(e); }
  useMetric(TEST ? to !== 'en' : store('metric') ?? to !== 'en'); printed(await caps(navigator)); document.documentElement.lang = language(); translatePage(document.body);
}
// The words written into index.html. data-t="no" leaves what is in an element alone, but not its own label; anything else there is what comes after ## for the words straight inside it
export function translatePage(e) {
  if (language() === 'en' || e.tagName === 'SCRIPT') return; const t = e.dataset?.t, say = s => { const k = s.trim(), key = t && knows(`${k}##${t}`) ? `${k}##${t}` : k; return k && knows(key) ? s.replace(k, () => tr(key)) : s; };
  for (const a of SAID) if (e.getAttribute(a)) e.setAttribute(a, say(e.getAttribute(a))); if (t === 'no') return; for (const k of [...e.childNodes]) if (k.nodeType === 3) k.textContent = say(k.textContent); else if (k.nodeType === 1) translatePage(k);
}
// the choices on the menu. The page is loaded again to change language, so that nothing on it is left in the old one
export function languageMenu(again = () => location.reload()) {
  const l = $('lang'); l.replaceChildren(...Object.entries(LANGUAGES).map(([k, name]) => { const o = document.createElement('option'); o.value = k; o.textContent = name; o.lang = k; o.selected = k === language(); return o; }));
  l.onchange = () => { store('lang', l.value); again(); }; const m = $('metric'); m.checked = isMetric(); m.onchange = () => { store('metric', m.checked); useMetric(m.checked); };
}
