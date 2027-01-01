// Fan heads share the staff scans' UVs. Keep the old ears, hair and
// neck, and lend the inner face the finer detail of one of those scans.
import { canvas, ctex } from '../art/canvas.js';

const scans = ['f1/head', 'f2/head', 'm1/head', 'm2/head', 'm3/head', 'heads/a03', 'heads/a13', 'heads/a14'];
export async function portraits(load) {
  const parts = await Promise.all(scans.map(name => load('assets/coaches/' + name + '.jpg', true)));
  const map = ctex(canvas(1024, 512, g => {
    parts.forEach(({ image }, i) => {
      const w = image.width, h = image.height;
      g.drawImage(image, w * .25, h * .06, .5 * w, .5 * h, i % 4 * 256, (i >> 2) * 256, 256, 256);
    });
  }));
  map.keep = true;
  map.flipY = false;
  return map;
}

// Each simplified mouth has a small open boundary with three to six
// vertices. Close just that loop, using the existing animated lip vertices.
// The eyes and teeth underneath the scan used to poke through the skin.
export function closeLips(uv, index) {
  const zone = new Uint8Array(uv.length / 2);
  for (let i = 0; i < zone.length; i++) {
    const x = uv[2 * i] * 1536 / 65535 % 384 - 256, y = uv[2 * i + 1] * 768 / 65535 % 256;
    if (x > 54 && x < 74 && y > 48 && y < 57) zone[i] = 1;
    if (x > 0 && x < 44 && y > 80 && y < 128) zone[i] = 2;
  }
  const out = [], edges = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    if (zone[a] === 2 && zone[b] === 2 && zone[c] === 2) continue;
    out.push(a, b, c);
    for (let k = 0; k < 3; k++) {
      const u = index[i + k], v = index[i + (k + 1) % 3];
      if (zone[u] !== 1 || zone[v] !== 1) continue;
      const key = Math.min(u, v) * zone.length + Math.max(u, v);
      if (!edges.delete(key)) edges.set(key, [v, u]);
    }
  }
  if (edges.size >= 3 && edges.size <= 6) {
    const next = new Map(edges.values()), first = next.keys().next().value;
    const loop = [first];
    while (next.has(loop.at(-1)) && !loop.includes(next.get(loop.at(-1)))) loop.push(next.get(loop.at(-1)));
    if (loop.length === edges.size && next.get(loop.at(-1)) === first) {
      for (let i = 2; i < loop.length; i++) out.push(first, loop[i - 1], loop[i]);
    }
  }
  return new Uint16Array(out);
}

export const EXPRESSION = `
  uniform sampler2D tFaces;
  varying vec4 vMood;
  varying float vLook;
  // Use the same ball tracking, delay and team response as the seated pose.
  vec3 expression(vec3 skin, vec2 uv, vec3 tone) {
    vec2 q=fract(uv*vec2(4.,3.))*vec2(3.,2.)-vec2(2.,0.);
    float detail=vMood.x;
    float seed=vMood.y;
    if(detail<.001||q.x<0.) return skin;
    vec2 off=q-vec2(.5,.324);
    float side=abs(off.x);
    float weight=(1.-smoothstep(.58,1.,length(off/vec2(.196,.205))))*detail;
    if(weight>.0){
      float cell=floor(uv.x*4.)+4.*floor(uv.y*3.);
      float pick=cell<6.?floor(seed*2.):2.+floor(seed*6.);
      vec2 tile=vec2(mod(pick,4.),floor(pick*.25));
      float shout=vMood.z, upset=vMood.w;
      vec2 eye=vec2(side-.067,q.y-.28);
      float blink=1.-smoothstep(.012,.094,abs(fract((uT+seed*12.)/(3.3+seed*2.))-.5)*4.);
      float lid=1.-smoothstep(.008,.047,length(eye*vec2(.8,1.)));
      vec2 face=q;
      face.y+=lid*(.008*upset-.009*shout);
      float smile=(shout*.007-upset*.006)*smoothstep(.015,.055,side);
      face.y+=smile*(1.-smoothstep(.01,.05,abs(q.y-.405)));
      vec3 scan=texture2D(tFaces,(tile+clamp((face-vec2(.25,.06))*2.,.01,.99))/vec2(4.,2.),-.45).rgb;
      // Blend the scans in the spectator's complexion.
      vec3 flesh=mix(skin,scan*tone,.83);
      float width=.0255;
      vec2 e=eye/vec2(width,.0083);
      e.y+=e.x*.11;
      float slit=1.-smoothstep(.58,1.16,length(e));
      vec2 gaze=eye-vec2(sign(off.x)*vLook,-.001);
      float iris=length(gaze);
      float shine=1.-smoothstep(.0006,.0027,length(gaze-vec2(.003,-.002)));
      vec3 pupil=mix(vec3(.008,.005,.003),vec3(.057,.031,.016),smoothstep(.004,.010,iris));
      float shadow=.42+.48*smoothstep(-.9,.56,e.y);
      pupil=mix(pupil,vec3(.18,.154,.14),smoothstep(.011,.014,iris))*shadow;
      pupil+=shine*.19;
      float socket=(1.-smoothstep(.78,1.65,length(e)))*(1.-blink);
      flesh*=1.-.32*socket;
      flesh=mix(flesh,vec3(.30,.126,.074)*tone,blink*lid);
      flesh=mix(flesh,pupil,slit*(1.-blink));
      // Let the upper lip shade the teeth and the corners recede.
      float open=.002+(.011+.006*seed)*shout+.0015*upset;
      float y=q.y-.404+smile-.003*shout;
      vec2 lip=vec2(side/(.047+.009*shout),y/open);
      float mouth=1.-smoothstep(.70,1.18,length(lip));
      float light=1.-smoothstep(.28,.96,lip.x);
      float teeth=shout*light*smoothstep(-1.,-.56,lip.y)*(1.-smoothstep(-.42,.01,lip.y));
      vec3 inside=vec3(.035,.008,.007)+vec3(.135,.026,.024)*light*smoothstep(.10,.85,lip.y);
      flesh*=1.-shout*.25*(1.-smoothstep(.9,1.56,length(lip)));
      flesh=mix(flesh,mix(inside,vec3(.32,.275,.22),teeth),mouth);
      return mix(skin,flesh,weight);
    }
    // Change the colour of the fringe and hair cards together.
    float hair=smoothstep(1.,1.08,q.y)+1.-smoothstep(.11,.185,q.y);
    float silver=smoothstep(.81,.99,seed);
    vec3 tint=mix(vec3(.62,.57,.51),vec3(1.42,1.12,.84),seed);
    return mix(skin,skin*tint+vec3(.018,.016,.014)*silver,detail*hair);
  }
`;
