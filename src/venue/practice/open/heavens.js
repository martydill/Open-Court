// The sky outside: a photograph of a real one, turned so that its sun stands where ours does, with the sun itself drawn in.
import * as THREE from 'three';
import { lin } from '../../../game/league.js';
import { SKY } from '../../../render/order.js';
const LOW = 4, TAU = Math.PI * 2; // degrees below the horizon the pictures reach
// where the sun is in each picture, in degrees from the left
const SUN = { day: 214.2, sunset: 220.3, night: 216.3 };
// how far to turn a picture for that
export const turnOf = (dir, sky) => SUN[sky] / 360 - Math.atan2(dir.x, -dir.z) / TAU;
// power: how bright, tint: laid over it. sun: colour of the disc, or none. haze: what the horizon fades into, up to `lift`
export function heavens(site, light, S, { power = .6, tint = [1, 1, 1], sun = null, haze, lift = .05, size = .9995, dir = light.dir, glow = .1, contrast = 1 } = {}) {
  const t = S.tex['sky_' + S.sky]; t.wrapT = THREE.ClampToEdgeWrapping; const v = a => ({ value: new THREE.Vector3(...a) }), m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: t }, uTint: v(tint.map(c => c * power)), uSunC: v(sun || [0, 0, 0]), uDir: { value: dir }, uHazeC: v(lin(haze)), uK: { value: new THREE.Vector4(turnOf(dir, S.sky), size, lift, glow) }, uCon: { value: contrast } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader: `varying vec3 vD;uniform sampler2D map;uniform vec3 uTint,uSunC,uDir,uHazeC;uniform vec4 uK;uniform float uCon;
    void main(){vec3 d=normalize(vD);float a=atan(d.x,-d.z)/${TAU.toFixed(5)},e=asin(clamp(d.y,-1.,1.))*57.29578;float y=(max(e,${-LOW + .3})+${LOW}.)/${90 + LOW}.;
     // where the circle closes, the picture must not be shrunk
     vec2 uv=vec2(a+uK.x,y),dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);vec3 c=textureGrad(map,uv,dx,dy).rgb;c=pow(c/(1.001-min(c,vec3(.97))),vec3(uCon))*uTint;
     float s=max(dot(d,uDir),0.);c=mix(c,uHazeC,smoothstep(uK.z,-.01,d.y)*.82);c+=uSunC*(smoothstep(uK.y,uK.y+.00025,s)*9.+pow(s,900.)*1.1+pow(s,90.)*uK.w*2.+pow(s,9.)*uK.w)*smoothstep(-.02,.02,d.y+.01);gl_FragColor=vec4(c,1.);}` });
  const o = site.mesh(new THREE.SphereGeometry(60, 48, 32), m, false); o.renderOrder = SKY; o.frustumCulled = false; o.userData.air = true; return o;
}
