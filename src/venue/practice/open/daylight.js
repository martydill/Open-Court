// The light outside. The lamps' own shadows only reach a few metres round the player, so everything that stands still has its shadow, and the soft shade under and beside it, worked out once when the place is built. Far things fade into the air.
import * as THREE from 'three';
import { NOISE } from '../../../shaders.js';
import { lin } from '../../../game/league.js';
const vec = (h, k = 1) => ({ value: new THREE.Vector3(...lin(h).map(v => v * k)) });
const HEAD = `
 uniform highp sampler2DShadow uSunMap; uniform mat4 uSunM; uniform vec4 uSunK; uniform sampler2D uSkyMap; uniform vec4 uSkyK; uniform vec3 uHaze,uHazeSun,uSunDir; uniform vec2 uHazeK; uniform float uT,uLit; uniform vec4 uStreet; varying vec3 vOW;
 // how much of the sun gets here, past everything that stands still
 float sunlit(float soft){ if(uSunK.x<.5) return 1.; vec3 p=(uSunM*vec4(vOW,1.)).xyz; if(min(p.x,p.y)<.003||max(p.x,p.y)>.997||p.z>.999) return 1.; float a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),s=0.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<8;i++){ float t=float(i)*2.39996; s+=texture(uSunMap,vec3(p.xy+R*vec2(cos(t),sin(t))*sqrt((float(i)+.5)/8.)*uSunK.y*soft,p.z-uSunK.z)); } return s*.125; }
 // how much of the sky is seen from the ground here
 float skylit(){ if(uSunK.x<.5) return 1.; vec2 p=(vOW.xz-uSkyK.xy)/uSkyK.zw+.5; if(min(p.x,p.y)<0.||max(p.x,p.y)>1.) return 1.; return texture2D(uSkyMap,p).r; }`;
const LIGHTS = () => THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
  #if UNROLLED_LOOP_INDEX == 0
   directLight.color *= sunHere;
  #endif`);
export class Daylight {
  // haze: the colour of the air, and sunward what it is like towards the sun. from: metres before it begins; thick: how fast it closes in. span: how far from the middle shadows are worked out, [x, z]. deep: how far up and down
  constructor(site, { haze, sunward = haze, from = 25, thick = .004, span = [40, 44], soft = 1, bright = 1 }) {
    this.site = site; this.span = span; this.soft = soft; const d = site.place.key.slice(2); this.dir = new THREE.Vector3(...d).normalize();
    this.u = { uSunMap: { value: null }, uSunM: { value: new THREE.Matrix4() }, uSunK: { value: new THREE.Vector4() }, uSkyMap: { value: null }, uSkyK: { value: new THREE.Vector4(0, site.zc, span[0] * 2, span[1] * 2) }, uHaze: vec(haze, bright), uHazeSun: vec(sunward, bright), uSunDir: { value: this.dir }, uHazeK: { value: new THREE.Vector2(from, thick) }, uT: site.time, uLit: { value: 1 }, uStreet: { value: new THREE.Vector4(0, 0, 0, 0) } };
  }
  // uLit: the share of the lamps' light a material gets, and uStreet: the light that comes up from the street, with the height it lies at. Both can be set for one material in its userData.u
  /* Teach a material about it. wind: how far it sways, in metres for each metre of height. ground: lies flat, and has the soft shade of what stands on it. leaf: light comes through it. body, extra: more to put in the shader, where `diffuseColor` is known and at the end.
     name: tells materials with different extras apart. */
  dress(m, { wind = 0, ground = false, leaf = false, name = '', head = '', body = '', extra = '', soft = 1, vertex = '', vhead = '' } = {}) {
    const was = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile'); m.customProgramCacheKey = () => ['open', name, wind, ground, leaf, soft, own].join();
    m.onBeforeCompile = (s, R) => {
      if (own) was(s, R); Object.assign(s.uniforms, this.u, m.userData.u); const V = `#include <project_vertex>\n vec4 oW=vec4(transformed,1.);\n #ifdef USE_INSTANCING\n oW=instanceMatrix*oW;\n #endif\n vOW=(modelMatrix*oW).xyz;`;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT; varying vec3 vOW;${wind ? NOISE : ''}${vhead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}${wind ? `
       { vec3 o=vec3(0.); float big=1.;
       #ifdef USE_INSTANCING
       o=instanceMatrix[3].xyz; big=length(instanceMatrix[1].xyz);
       #endif
       float hh=max(0.,position.y)*big,gust=.55+.45*sin(uT*.31+o.x*.07+o.z*.05); vec2 w=vec2(sin(uT*1.1+o.x*.21+hh*.35),cos(uT*.83+o.z*.19+hh*.3))*.45+vec2(.5,.2); w+=(vec2(vn(o.xz+position.xz*1.7+uT*1.6),vn(o.zx+position.zx*1.7+7.-uT*1.5))-.5)*1.7*${leaf ? '1.' : '.0'}; transformed.xz+=w*gust*hh*${wind.toFixed(4)}/big; }` : ''}`).replace('#include <project_vertex>', V);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${s.fragmentShader.includes('float vn(') ? '' : NOISE}${HEAD}${head}`).replace('#include <map_fragment>', `#include <map_fragment>\n${body}`)
        .replace('#include <lights_fragment_begin>', `float sunHere=sunlit(${(soft * this.soft).toFixed(2)})*uLit;\n${LIGHTS()}`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ground ? 'reflectedLight.indirectDiffuse*=skylit(); reflectedLight.indirectSpecular*=skylit();' : 'float low=.55+.45*smoothstep(0.,2.2,vOW.y); reflectedLight.indirectDiffuse*=low;'}${leaf ? `
        { float th=pow(clamp(dot(-normalize(cameraPosition-vOW),uSunDir)*.5+.5,0.,1.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.10,1.18,.42)*directionalLights[0].color*(.05+.26*th)*(.25+.75*sunHere); }` : ''}`)
        .replace('#include <opaque_fragment>', `${extra}\noutgoingLight+=diffuseColor.rgb*uStreet.rgb*exp(-max(0.,vOW.y-uStreet.w)/9.);\n#include <opaque_fragment>\n { vec3 e=vOW-cameraPosition; float l=length(e),k=1.-exp(-max(0.,l-uHazeK.x)*uHazeK.y); float g=pow(max(0.,dot(e/l,uSunDir)),5.); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uHaze,uHazeSun,g),k); }`);
    }; return m;
  }
  // --------------------------------------------------------------- once the place stands
  // draw the depth of everything still, as the sun and the sky see it. Something with userData.air is left out, such as the sky itself, and so are the people, who move
  bake(R) {
    const { site, u, span } = this, g = site.group, size = site.phone ? 2048 : 4096, target = R.getRenderTarget(), clear = R.autoClear, was = [], kept = new Map(); g.updateMatrixWorld(true); this.dispose();
    const depth = o => { const m = [].concat(o.material)[0], id = m.map && m.alphaTest ? m.uuid : 'plain'; if (!kept.has(id)) kept.set(id, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, ...(id === 'plain' ? {} : { map: m.map, alphaTest: m.alphaTest * .8 }) })); return kept.get(id); };
    g.traverse(o => { if (!o.isMesh) return; was.push([o, o.material, o.visible]); if (o.userData.air || [].concat(o.material).some(m => m.isShaderMaterial || m.transparent && !m.alphaTest)) o.visible = false; else o.material = depth(o); });
    const shoot = (cam, w, h, compare) => { const t = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType), generateMipmaps: false }); if (compare) { t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; } R.setRenderTarget(t); R.autoClear = true; R.render(g, cam); return t; };
    // from the sun
    const r = Math.hypot(...span) * 1.02, cam = new THREE.OrthographicCamera(-r, r, r, -r, 1, 260), mid = new THREE.Vector3(0, 0, site.zc); cam.position.copy(mid).addScaledVector(this.dir, 130); cam.up.set(0, 1, .001).normalize(); cam.lookAt(mid); cam.updateMatrixWorld();
    // only as wide and high as the ground we care about is from there
    const box = new THREE.Box3(), p = new THREE.Vector3(); for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, 9]) box.expandByPoint(p.set(x * span[0], y, z * span[1] + site.zc).applyMatrix4(cam.matrixWorldInverse)); Object.assign(cam, { left: box.min.x, right: box.max.x, bottom: box.min.y, top: box.max.y }); cam.updateProjectionMatrix();
    this.sun = shoot(cam, size, size, true); u.uSunMap.value = this.sun.depthTexture; u.uSunM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); u.uSunK.value.set(1, .055 / (cam.right - cam.left), .055 / 259, 0);
    // from straight above, and what that leaves of the sky for each spot of ground
    const S = site.phone ? 768 : 1536, top = new THREE.OrthographicCamera(-span[0], span[0], span[1], -span[1], 1, 60); top.position.set(0, 41, site.zc); top.up.set(0, 0, -1); top.lookAt(0, 0, site.zc); top.updateMatrixWorld(); const seen = shoot(top, S, Math.round(S * span[1] / span[0]));
    this.sky = new THREE.WebGLRenderTarget(S >> 1, Math.round(S * span[1] / span[0]) >> 1, { depthBuffer: false }); this.sky.texture.minFilter = THREE.LinearFilter;
    const m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { tD: { value: seen.depthTexture }, uS: { value: new THREE.Vector2(span[0] * 2, span[1] * 2) } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vU;uniform highp sampler2D tD;uniform vec2 uS;float hgt(vec2 u){return 40.-texture2D(tD,u).r*59.;}
      void main(){float o=0.,w=0.,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<72;i++){float t=(float(i)+j)/72.,a=float(i)*2.39996+j*6.28,r=.10+4.6*t*t;vec2 e=vec2(cos(a),sin(a))*r;float h=max(0.,hgt(vU+e/uS)),k=1./(.35+r);o+=k*clamp((h-.04)/r-.05,0.,1.)*mix(1.,.55,smoothstep(2.5,5.,h));w+=k;}gl_FragColor=vec4(vec3(1.-.88*clamp(o/w*1.25,0.,1.)),1.);}` });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; R.setRenderTarget(this.sky); R.render(quad, flat); this.sky.texture.flipY = false; u.uSkyMap.value = this.sky.texture; u.uSkyK.value.w = -span[1] * 2; // north is up in that picture
    seen.depthTexture.dispose(); seen.dispose(); quad.geometry.dispose(); m.dispose(); for (const [o, a, v] of was) { o.material = a; o.visible = v; } for (const k of kept.values()) k.dispose(); R.setRenderTarget(target); R.autoClear = clear;
  }
  dispose() { for (const t of [this.sun, this.sky]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } this.sun = this.sky = null; }
}
