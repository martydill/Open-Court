// Entry point: loads everything, builds the program and keeps it running.
import { WOMEN } from './mode.js';
import * as THREE from 'three';
import { setChunks } from './shaders.js';
import { $, TEST, wait } from './dom.js';
import { clamp } from './math.js';
import { json, loadAssets, loadFonts } from './assets.js';
import { App } from './app/app.js';
import { hooks } from './app/testing.js';
import { byCost } from './render/order.js';
import { prepare } from './audio.js';
import { FrameRate } from './debug/framerate.js';
import { languageMenu, openLanguage } from './app/language.js';
import { tr } from './i18n.js';
function createRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: TEST }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.BasicShadowMap; r.info.autoReset = false; r.setOpaqueSort(byCost); return r;
}
async function start() {
  for (const b of $('mode').children) {
    const active = (b.dataset.mode === 'women') === WOMEN;
    b.setAttribute('aria-pressed', active);
    b.onclick = () => {
      if (active) return;
      const url = new URL(location.href);
      if (WOMEN) url.searchParams.delete('mode');
      else url.searchParams.set('mode', 'women');
      location.assign(url);
    };
  }
  setChunks(THREE.ShaderChunk);
  const renderer = createRenderer($('c'));
  const [assets, setup] = await Promise.all([loadAssets(), App.loadTeams(), loadFonts(), openLanguage(json)]);
  $('msg').textContent = tr('Building the arena'); await wait(30); const app = await App.create(renderer, assets, setup); languageMenu();
  if (TEST) { window.T = hooks(app); app.sync(); $('load').remove(); window.READY = 1; return; }
  $('msg').textContent = tr('Compiling shaders'); await app.compile(); app.step(1 / 60);
  app.showcase.warmOpponents().catch(e => console.warn(e));
  $('load').classList.add('done');
  setTimeout(() => $('load').remove(), 800);
  $('go').focus({ preventScroll: true });
  setTimeout(() => { if (app.mode === 'menu') app.match.loadFaces(); }, 4000);
  setTimeout(prepare, 1200);
  // Some browsers allow menu music before the first click or key. See Match.listen.
  if (!document.hidden) app.match.soundOn();
  run(app, renderer);
}
function run(app, renderer) {
  const { pace, picture } = app, rate = new FrameRate(); let last = performance.now(); app.onresume = () => { last = performance.now(); };
  renderer.setAnimationLoop(now => {
    const ms = now - last; last = now;
    // The opaque loading screen covers the entire scene. Keep the renderer
    // available for the new venue and its shaders during this time.
    if (app.match.busy && !$('wait').hidden) return;
    app.step(clamp(ms / 1000, .001, .05));
    if (app.mode === 'pause') return;
    if (pace.frame(ms)) app.resize();
    if (pace.frames % 30 === 0) rate.show(pace.avg, picture.level);
  });
}
start().catch(e => { console.error(e); $('load').classList.add('err'); $('msg').textContent = tr('The game needs WebGL 2 and could not start here. {why}', { why: e.message || e }); });
