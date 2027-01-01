// The recorded edges are straight cords, ending with twelve around the
// hem. Close up, split each of those last cords into four and put a knot
// at each crossing. The wide view draws just the original prefix.
import * as THREE from 'three';
import { HOOKS, POINTS } from '../render/net.js';

const PARTS = 4;
export function netLayout(edges) {
  const wide = edges.length / 2, hem = wide - HOOKS;
  const knots = hem + PARTS * HOOKS, count = knots + POINTS - HOOKS;
  const pairs = new Uint16Array(2 * count);
  pairs.set(edges);
  for (let n = 1; n < PARTS; n++) pairs.set(edges.subarray(2 * hem), 2 * (hem + n * HOOKS));
  for (let i = knots; i < count; i++) pairs[2 * i] = pairs[2 * i + 1] = HOOKS + i - knots;
  return { wide, hem, knots, count, pairs };
}

export function buildNet(scene, edges) {
  const { wide, hem, knots, count, pairs } = netLayout(edges);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const B = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  g.setAttribute('iA', A);
  g.setAttribute('iB', B);
  g.instanceCount = wide;
  const uniforms = { px: { value: .001 }, detail: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, forceSinglePass: true, uniforms,
    defines: { HEM: hem, KNOTS: knots, PARTS, HOOKS }, vertexShader: CORD, fragmentShader: COTTON
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return {
    mesh,
    detail(px, amount) {
      uniforms.px.value = px;
      uniforms.detail.value = amount;
      g.instanceCount = amount > 0 ? count : wide;
    },
    set(points) {
      for (let i = 0; i < count; i++) {
        const p = pairs[2 * i] * 3, q = pairs[2 * i + 1] * 3;
        A.setXYZ(i, points[p], points[p + 1], points[p + 2]);
        B.setXYZ(i, points[q], points[q + 1], points[q + 2]);
      }
      A.needsUpdate = B.needsUpdate = true;
    }
  };
}

const CORD = `
attribute vec3 iA,iB;
uniform float px,detail;
varying vec2 vCord;
varying float vAlpha,vEnd,vKnot;
vec3 loopAt(float t,float sag){
  return mix(iA,iB,t)-vec3(0.,4.*t*(1.-t)*sag,0.);
}
void main(){
  int id=gl_InstanceID;
  if(id>=KNOTS){
    // A short binding across the two strands, just proud of the crossing.
    vec4 p=viewMatrix*vec4(iA,1.);
    vec2 q=vec2(position.x*2.-1.,position.y);
    float lean=.32*sin(float(id)*4.31);
    p.xy+=vec2(q.x-lean*q.y,q.y+lean*q.x)*vec2(.0067,.0082);
    p.z+=.003;
    vCord=q; vAlpha=detail; vEnd=0.; vKnot=1.;
    gl_Position=projectionMatrix*p;
    return;
  }
  vec3 from=iA,to=iB;
  float t=position.x;
  if(id>=HEM && detail>0.){
    // A stretched loop loses its slack. Keep its ends on the moving knots.
    int loop=id-HEM;
    float sag=detail*(.013+.003*sin(float(loop%HOOKS)*4.17))*(1.-smoothstep(.067,.098,length(iB-iA)));
    float start=float(loop/HOOKS)/float(PARTS), stepSize=1./float(PARTS);
    from=loopAt(start,sag);
    to=loopAt(start+stepSize,sag);
    t=start+position.x*stepSize;
  }
  vec4 a=viewMatrix*vec4(from,1.),b=viewMatrix*vec4(to,1.);
  vec4 p=mix(a,b,position.x);
  vec2 d=normalize(b.xy*a.z-a.xy*b.z+1e-6);
  float w=.0036,mn=px*max(-p.z,.01)*.75;
  vAlpha=mix(.35,1.,min(1.,w/mn));
  p.xy+=vec2(-d.y,d.x)*position.y*max(w,mn);
  if(id>=HEM) p.xy-=d*(position.x-.5)*.002*detail;
  vCord=vec2(position.y,t*length(iB-iA));
  vEnd=t; vKnot=0.;
  gl_Position=projectionMatrix*p;
}`;

const COTTON = `
uniform float detail;
varying vec2 vCord;
varying float vAlpha,vEnd,vKnot;
void main(){
  float r=vKnot>0.?length(vCord):abs(vCord.x);
  float alpha=vAlpha*(1.-smoothstep(.80,1.02,r));
  if(alpha<.01) discard;
  float n=sqrt(max(0.,1.-r*r));
  float shade=.38+.72*n;
  if(vKnot>0.){
    float wrap=cos(vCord.y*10.+vCord.x*1.8+n*2.);
    shade*=(.79+.15*wrap+.13*vCord.y);
  }else{
    float twist=vCord.y*900.+vCord.x*3.;
    float thread=1.-smoothstep(1.5,4.,fwidth(twist));
    shade*=.86+.14*thread*sin(twist);
    shade*=1.-.36*detail*(1.-smoothstep(.02,.16,min(vEnd,1.-vEnd)));
  }
  gl_FragColor=vec4(vec3(.80,.81,.82)*shade,alpha);
}`;
