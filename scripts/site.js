// Puts the website together in _site/: the page from site/, and the game itself in play/.
// SITE_URL: the address it will be at. Link previews need it for their picture, and go without if it isn't there.
// BUILD: the release the game is from, such as v0.1.7, which its main menu shows. Without it the menu says dev.
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { TEAMS } from '../src/game/league.js';

const root = join(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? join(root, '_site'));
const read = f => readFileSync(join(root, f), 'utf8');
function write(f, text) { mkdirSync(join(out, posix.dirname(f)), { recursive: true }); writeFileSync(join(out, f), text); }
function swap(text, from, to, where) {
  if (text.split(from).length !== 2) throw new Error(`${where} should contain this exactly once: ${from}`);
  return text.replace(from, () => to);
}

const fill = (f, values) => read(f).replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in values)) throw new Error(`${f}: nothing to put in place of ${k}`); return values[k]; });

// every module the game begins with, so that the browser can ask for all of them at once and not one import after another
function modules(f, found = new Set()) {
  if (found.has(f)) return found;
  found.add(f);
  for (const [, to] of read(f).matchAll(/\b(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) modules(posix.join(posix.dirname(f), to), found);
  return found;
}

// The files as they are, and not the single page that build.js makes: that one has to arrive whole before anything shows.
function game() {
  for (const d of ['src', 'styles', 'assets']) cpSync(join(root, d), join(out, 'play', d), { recursive: true });
  for (const f of ['LICENSE', 'credits.txt']) copyFileSync(join(root, f), join(out, 'play', f));
  const early = [...modules('src/main.js')].map(f => `<link rel="modulepreload" href="${f}">`).join('');
  const page = process.env.BUILD ? swap(read('index.html'), '>dev</span>', `>${process.env.BUILD.replace(/^v/, '')}</span>`, 'index.html') : read('index.html');
  write('play/index.html', swap(page, '</script></head>', `</script>${early}</head>`, 'index.html')); // after the import map, which has to come first
}

// Every club with its emblem, from img/clubs.webp: six in a row, in the order of TEAMS.
function clubs() {
  const light = c => [1, 3, 5].reduce((sum, i, k) => sum + (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2 * [.21, .72, .07][k], 0);
  return TEAMS.map(({ city, nick, col: [c] }, i) => `<li style="--x:${i % 6};--y:${Math.floor(i / 6)};background:${c};color:${light(c) > .18 ? '#06191d' : '#fff'}"><i></i>${city}<b>${nick}</b></li>`).join('');
}
function front() {
  const url = process.env.SITE_URL?.replace(/\/*$/, '/'), preview = url ? `<meta property="og:url" content="${url}"><meta property="og:image" content="${url}img/share.jpg">` : '';
  write('index.html', fill('site/index.html', { preview, clubs: clubs() }));
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, 'site/img'), join(out, 'img'), { recursive: true });
cpSync(join(root, 'site/fonts'), join(out, 'fonts'), { recursive: true });
copyFileSync(join(root, 'site/site.css'), join(out, 'site.css'));
front(); game();
write('.nojekyll', ''); // GitHub Pages would otherwise run it through Jekyll when it is served from a branch
console.log(`Built ${out}`);
