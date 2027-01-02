// Puts the website together in _site/: the page from site/, and the game itself in play/.
// SITE_URL: the address it will be at. Link previews need it for their picture, and go without if it isn't there.
// BUILD: the release the game is from, such as v0.1.7, which its main menu shows. Without it the menu says dev.
import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, posix, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { buildSync, transformSync } from 'esbuild';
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

// Keep the assets separate so the game can fetch just the ones it needs.
function assets() {
  for (const file of readdirSync(join(root, 'assets'), { recursive: true, withFileTypes: true })) {
    if (!file.isFile() || file.name === '.DS_Store') continue;
    const path = join(file.parentPath, file.name), target = join(out, 'play', relative(root, path));
    mkdirSync(dirname(target), { recursive: true });
    if (file.name.endsWith('.json')) writeFileSync(target + '.gz', gzipSync(readFileSync(path), { level: 9 }));
    else copyFileSync(path, target);
  }
}

// The import map still supplies three.js. A new filename keeps a cached bundle from crossing releases.
function game() {
  assets();
  for (const f of ['LICENSE', 'credits.txt']) copyFileSync(join(root, f), join(out, 'play', f));
  const result = buildSync({
    absWorkingDir: root, entryPoints: ['src/main.js'], outdir: join(out, 'play'), entryNames: 'game-[hash]',
    bundle: true, minify: true, format: 'esm', charset: 'utf8', external: ['three'], define: { 'import.meta.gzipJSON': 'true' }, write: false
  });
  const [script] = result.outputFiles;
  const name = basename(script.path);
  write('play/' + name, script.contents);
  let page = read('index.html');
  if (process.env.BUILD) page = swap(page, '>dev</span>', `>${process.env.BUILD.replace(/^v/, '')}</span>`, 'index.html');
  page = swap(page, 'src="src/main.js"', `src="${name}"`, 'index.html');
  // The renderer imports its core by a relative URL. Point both at the
  // minified files from the same pinned release and fetch them in parallel.
  const [tag, map] = page.match(/<script type="importmap">(.*?)<\/script>/s);
  const { imports } = JSON.parse(map);
  const base = new URL('.', imports.three);
  imports.three = new URL('three.module.min.js', base).href;
  const core = new URL('three.core.min.js', base).href;
  imports[new URL('three.core.js', base).href] = core;
  const modules = [name, imports.three, core].map(src => `<link rel="modulepreload" href="${src}">`);
  // These are always fetched, in both modes. Match fetch()'s CORS mode.
  const data = ['data/game', 'data/moves', 'data/faces', 'crowd/fans']
    .map(path => `<link rel="preload" href="assets/${path}.json.gz" as="fetch" crossorigin>`);
  page = swap(page, tag, `<script type="importmap">${JSON.stringify({ imports })}</script>${modules.join('')}${data.join('')}`, 'index.html');
  const sheets = [...page.matchAll(/<link rel="stylesheet" href="(styles\/[^"]+)">/g)];
  const css = sheets.map(([, f]) => read(f)).join('\n');
  write('play/game.css', minifyCSS(css));
  for (const [i, [link]] of sheets.entries()) page = swap(page, link, i ? '' : '<link rel="stylesheet" href="game.css">', 'index.html');
  write('play/index.html', page);
}

const minifyCSS = css => transformSync(css, { loader: 'css', minify: true, charset: 'utf8' }).code;

// Every club with its emblem, from img/clubs.webp: six in a row, in the order of TEAMS.
function clubs() {
  const light = c => [1, 3, 5].reduce((sum, i, k) => sum + (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2 * [.21, .72, .07][k], 0);
  return TEAMS.map(({ city, nick, col: [c] }, i) => `<li style="--x:${i % 6};--y:${Math.floor(i / 6)};background:${c};color:${light(c) > .18 ? '#06191d' : '#fff'}"><i></i>${city}<b>${nick}</b></li>`).join('');
}
function front() {
  const url = process.env.SITE_URL?.replace(/\/*$/, '/'), preview = url ? `<meta property="og:url" content="${url}"><meta property="og:image" content="${url}img/share.jpg">` : '';
  const html = fill('site/index.html', { preview, clubs: clubs() });
  // A native lazy image can load several screens ahead in a horizontal gallery.
  // Keep the original markup available to visitors without JavaScript.
  write('index.html', html.replace(/<img src="img\/[^"]+" loading="lazy"[^>]*>/g, img =>
    img.replace('src=', 'data-src=') + `<noscript>${img}</noscript>`));
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
// Only publish images referenced by the site, including the sharing card.
const media = new Set(['share.jpg']);
for (const f of ['site/index.html', 'site/site.css']) {
  for (const [, name] of read(f).matchAll(/img\/([\w.-]+)/g)) media.add(name);
}
mkdirSync(join(out, 'img'));
for (const f of media) copyFileSync(join(root, 'site/img', f), join(out, 'img', f));
cpSync(join(root, 'site/fonts'), join(out, 'fonts'), { recursive: true });
write('site.css', minifyCSS(read('site/site.css')));
front(); game();
write('.nojekyll', ''); // GitHub Pages would otherwise run it through Jekyll when it is served from a branch
console.log(`Built ${out}`);
