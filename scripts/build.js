// Packs the game into one page, dist/index.html, that runs when opened straight from disk as well as from a server.
// Browsers block module files and fetch() on file://, so the page carries its own styles, code and assets.
// BUILD: the release it is for, such as v0.1.7, which the main menu shows. Without it the menu says dev.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, posix, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { transformSync } from 'esbuild';

const root = join(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? join(root, 'dist'));
const TYPES = { '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };

const read = f => readFileSync(join(root, f));
const files = dir => readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
  .filter(e => e.isFile() && e.name !== '.DS_Store')
  .map(e => posix.join(dir, join(e.parentPath, e.name).slice(join(root, dir).length + 1).replaceAll('\\', '/')))
  .sort();
function dataUrl(f, body = read(f)) {
  if (f.endsWith('.json')) return `data:application/gzip;base64,${gzipSync(body, { level: 9 }).toString('base64')}`;
  const type = TYPES[extname(f)];
  if (!type) throw new Error(`${f}: no content type for this kind of file`);
  return `data:${type};base64,${Buffer.from(body).toString('base64')}`;
}
function swap(page, from, to) {
  if (page.split(from).length !== 2) throw new Error(`index.html should contain this exactly once: ${from}`);
  return page.replace(from, () => to);
}

function minify(f, body) {
  const options = f.endsWith('.css') ? { loader: 'css' } : { format: 'esm' };
  return transformSync(body, { ...options, sourcefile: f, minify: true, charset: 'utf8' }).code;
}

// A data: module can't use relative imports, so each module is imported by its path and the import map finds it.
const modules = files('src');
function moduleUrl(f) {
  const code = read(f).toString().replace(/\b(from|import)(\s*)(['"])(\.{1,2}\/[^'"]+)\3/g, (_, word, gap, q, to) => {
    const path = posix.join(posix.dirname(f), to);
    if (!modules.includes(path)) throw new Error(`${f} imports ${to}, which doesn't exist`);
    return word + gap + q + path + q;
  });
  return dataUrl(f, `${minify(f, code)}//# sourceURL=${f}\n`);
}

let page = read('index.html').toString();
const [mapTag, map] = page.match(/<script type="importmap">(.*?)<\/script>/s);
const { imports } = JSON.parse(map);
for (const f of modules) imports[f] = moduleUrl(f);
page = swap(page, mapTag, `<script type="importmap">${JSON.stringify({ imports })}</script>`);
page = page.replace(/<link rel="stylesheet" href="(styles\/[^"]+)">/g, (_, f) => `<style>${minify(f, read(f))}</style>`);
if (process.env.BUILD) page = swap(page, '>dev</span>', `>${process.env.BUILD.replace(/^v/, '')}</span>`);
// assets.js looks for an element with the file's path as its id before it fetches anything
const assets = files('assets').map(f => `<script type="text/plain" id="${f}">${dataUrl(f)}</script>`).join('\n');
page = swap(page, '<script type="module" src="src/main.js"', `${assets}\n<script type="module" src="${dataUrl('src/main.js', "import 'src/main.js';")}"`);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), page);
for (const f of ['LICENSE', 'credits.txt']) copyFileSync(join(root, f), join(out, f));
console.log(`Built ${join(out, 'index.html')}: ${modules.length} modules, ${files('assets').length} assets, ${(page.length / 1e6).toFixed(1)} MB`);
