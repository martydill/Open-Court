// A thin strand writes a near depth even where most of the pixel is
// distant light. Give it a soft backdrop before it writes that depth.
import * as THREE from 'three';
import { FS_VERT, COC } from '../shaders.js';

const HAIR = 2; // temporary layer mask for the second draw
const BEHIND = `
 varying vec2 vUv;
 uniform sampler2D tC,tD;
 uniform vec2 px;
 uniform vec3 uHead;
 ${COC}
 void main(){
   vec2 d=(vUv-uHead.xy)/px;
   float edge=1.-smoothstep(.70,1.,length(d)/uHead.z);
   float blur=coc(lin(texture2D(tD,vUv).r));
   float blend=edge*smoothstep(1.,3.,blur);
   if(blend<=0.){gl_FragColor=vec4(0.);return;}
   // Only gather from the far side of the focal plane. Keep the
   // foreground player's skin and any passing hand out of the blur.
   vec3 sum=vec3(0.);float weight=0.;
   for(int i=0;i<24;i++){
     float a=float(i)*2.39996;
     vec2 uv=vUv+px*vec2(cos(a),sin(a))*sqrt((float(i)+.5)/24.)*blur;
     float w=smoothstep(.5,2.,coc(lin(texture2D(tD,uv).r)));
     sum+=min(texture2D(tC,uv).rgb,vec3(8.))*w;
     weight+=w;
   }
   gl_FragColor=vec4(sum/max(weight,.001),blend*smoothstep(0.,3.,weight));
 }`;

// Only the close, focused player needs this. Radius includes a feather
// beyond the cut, and is measured in full-resolution pixels.
export function windowForHead(x, y, z, focus, focal, w, h) {
  if (z <= .2 || Math.abs(z - focus) > .45) return null;
  const r = .32 * focal / z;
  if (r < 80) return null;
  const cx = (x + 1) * w / 2, cy = (y + 1) * h / 2;
  const x0 = Math.max(0, Math.floor(cx - r)), y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(w, Math.ceil(cx + r)), y1 = Math.min(h, Math.ceil(cy + r));
  if (x1 <= x0 || y1 <= y0) return null;
  return { cx, cy, r, x0, y0, x1, y1 };
}

export class Hairline {
  constructor(players, main, half, lens) {
    this.players = players;
    this.centre = new THREE.Vector3();
    this.rect = new THREE.Vector4();
    this.blur = new THREE.ShaderMaterial({
      uniforms: { ...lens, tC: { value: main.texture }, tD: { value: main.depthTexture },
        px: { value: new THREE.Vector2() }, uHead: { value: new THREE.Vector3() } },
      vertexShader: FS_VERT, fragmentShader: BEHIND, depthTest: false, depthWrite: false
    });
    // Put the patch just behind the player. The original multisampled
    // depth test protects even the edges of his ears and forehead.
    this.patch = new THREE.ShaderMaterial({
      uniforms: { px: { value: new THREE.Vector2() }, tSoft: { value: half.texture }, uDepth: { value: 0 } },
      vertexShader: 'uniform float uDepth; varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,uDepth,1.);}',
      fragmentShader: 'uniform sampler2D tSoft; varying vec2 vUv; void main(){gl_FragColor=texture2D(tSoft,vUv);}',
      transparent: true, depthWrite: false
    });
  }
  find(camera, focus, w, h) {
    const m = camera.projectionMatrix, focal = m.elements[5] * h / 2;
    let best = null;
    for (const { hair } of this.players) {
      // A cropped cut can have only individual strands on a child mesh.
      if (!hair.visible) continue;
      const p = this.centre.set(0, 1.92, 0).applyMatrix4(hair.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const z = -p.z;
      if (z <= .2) continue;
      p.applyMatrix4(m);
      const box = windowForHead(p.x, p.y, z, focus, focal, w, h);
      if (box && (!best || Math.abs(z - focus) < Math.abs(best.z - focus))) best = { hair, box, z };
    }
    return best;
  }
  region(run, pass, target, x, y, w, h) {
    const { scissor, scissorTest } = target;
    target.scissor = this.rect.set(x, y, w, h);
    target.scissorTest = true;
    try { run(pass, target); }
    finally { target.scissor = scissor; target.scissorTest = scissorTest; }
  }
  draw(picture, { hair, box, z }) {
    const { stage: { scene, camera, lights }, renderer, main, half, w, h, run } = picture;
    const { cx, cy, r, x0, y0, x1, y1 } = box;
    const bg = scene.background, clear = renderer.autoClear;
    this.blur.uniforms.uHead.value.set(cx / w, cy / h, r);
    this.patch.uniforms.uDepth.value = this.centre.set(0, 0, -z - .25).applyMatrix4(camera.projectionMatrix).z;
    const saved = [];
    const layer = o => { saved.push([o, o.layers.mask]); o.layers.mask = HAIR; };
    try {
      hair.visible = false;
      renderer.render(scene, camera);
      hair.visible = true;
      // The half-size target is scratch space until bloom starts.
      this.region(run, this.blur, half, Math.max(0, (x0 >> 1) - 2), Math.max(0, (y0 >> 1) - 2),
        Math.ceil((x1 - x0) / 2) + 5, Math.ceil((y1 - y0) / 2) + 5);
      this.region(run, this.patch, main, x0, y0, x1 - x0, y1 - y0);
      // Reuse the same lights and depth buffer. The shells and ribbons
      // enter the normal antialiasing and motion passes exactly once.
      renderer.setRenderTarget(main);
      hair.traverse(layer);
      lights.all.forEach(layer);
      layer(camera);
      scene.background = null;
      renderer.autoClear = false;
      renderer.render(scene, camera);
    } finally {
      for (const [o, mask] of saved) o.layers.mask = mask;
      hair.visible = true;
      scene.background = bg;
      renderer.autoClear = clear;
    }
  }
}
