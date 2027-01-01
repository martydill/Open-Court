// One unwrapped strip of orange paint for the 1.49 m ring. Red is
// exposed steel, green is ball transfer, blue is the stipple of the paint.
import * as THREE from 'three';
import { dice } from '../math.js';

const W = 2048, H = 80;
export function ringSurface() {
  const pixels = new Uint8Array(W * H * 4), rand = dice(6804);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i + 2] = rand() * 255;
    pixels[i + 3] = 255;
  }
  // A pass of the ball leaves several broken parallel tracks. The
  // outside of the tube is v=0, its inside v=.5 and its crown v=.75.
  function rub(x, y, length, slope, steel) {
    const channel = steel ? 0 : 1;
    for (let j = 0; j < (steel ? 4 : 13); j++) {
      const dx = rand() * length * .7, dy = (rand() - .5) * (steel ? 3 : 12);
      const n = length * (.15 + .65 * rand()), strength = .48 + .52 * rand();
      for (let i = 0; i < n; i++) {
        const u = Math.floor(x + dx + i), v = Math.floor(y + dy + slope * (i + dx) + rand());
        const k = 4 * (((v + H) % H) * W + (u + W) % W) + channel;
        pixels[k] = Math.max(pixels[k], 255 * strength * (.35 + rand() * .65));
      }
    }
  }
  for (let j = 0; j < 94; j++) rub(rand() * W, H * (.48 + rand() * .34), 8 + 39 * rand(), rand() * .46 - .23, false);
  for (let j = 0; j < 64; j++) rub(rand() * W, H * (.54 + rand() * .39), 3 + 14 * rand(), rand() * .38 - .19, true);
  return { pixels, width: W, height: H };
}

let finish;
function coating() {
  if (finish) return finish;
  const { pixels, width, height } = ringSurface();
  finish = new THREE.DataTexture(pixels, width, height);
  finish.wrapS = finish.wrapT = THREE.RepeatWrapping;
  finish.minFilter = THREE.LinearMipmapLinearFilter;
  finish.magFilter = THREE.LinearFilter;
  finish.generateMipmaps = finish.keep = finish.needsUpdate = true;
  finish.anisotropy = 4;
  return finish;
}

// Share the finish and draw call with the hooks and spring cover. Their
// UVs stay below 2 so only the tube gets the bands of wear.
export function enamel() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xda3d0a, roughness: .34, metalness: .1, clearcoat: .72, clearcoatRoughness: .16 });
  m.defines.USE_UV = '';
  m.onBeforeCompile = s => {
    s.uniforms.tPaint = { value: coating() };
    s.fragmentShader = 'uniform sampler2D tPaint;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `
        float ring=step(1.99,vUv.x);
        vec2 place=mix(vUv*vec2(.66,16.),vUv,ring);
        vec3 paint=texture2D(tPaint,place).rgb;
        float bare=paint.r*ring, dirt=paint.g*ring, grain=paint.b-.5;
        diffuseColor.rgb*=1.+.16*grain-.65*dirt;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.36,.32),bare);
      `)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor=roughness+.22*grain+.23*dirt+.09*bare;
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(metalness,.88,bare);')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat*=1.-max(bare,.8*dirt);
        material.clearcoatRoughness+=.18*dirt;
      `);
  };
  return m;
}

// A few partial thumb and finger impressions near the low edges of the
// board. Each loop breaks up, and the grease blurs the reflection.
export function prints(g, w, h) {
  const rand = dice(793);
  for (const [x, y, a] of [[.16,.85,-.52],[.76,.81,.74],[.68,.62,.19],[.34,.69,-.23]]) {
    g.save();
    g.translate(x * w, y * h);
    g.rotate(a);
    for (let j = 0; j < 3; j++) {
      const v = rand() * 9;
      for (let i = 1; i <= 7; i++) {
        g.beginPath();
        g.ellipse(12 * j, v, i * .72, i, .13, rand() * 2, 4 + 2 * rand());
        g.strokeStyle = `rgba(255,255,255,${.09 + rand() * .20})`;
        g.lineWidth = .8;
        g.stroke();
      }
    }
    g.restore();
  }
}
