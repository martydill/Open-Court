// Light from the two LED strips. Each strip repeats eight painted panels
// three times. The scorer's table shows the first two of the lower strip.
import { GAP, ROUND, SX, SZ } from './bowl.js';
import { ROW } from '../game/court.js';
import { mix, sm } from '../math.js';

export const LOWER = { d: -.05, bottom: .06, top: .86, brightness: 1.15 };
export const TABLE = { length: 6.2, top: .74 };
export const STAGGER = .11, PERIOD = 5, WIPE = 1.34;

export function ribbon(shape, up, last) {
  if (!up) return { d: last.d + .74, bottom: last.y + 1.2, top: last.y + 2.6, brightness: 1.7 };
  const club = shape === 'club', steep = shape === 'steep';
  return {
    d: up.d - .56, brightness: 1.9,
    bottom: up.y + (club ? -.5 : steep ? -1.52 : -2.56),
    top: up.y + (club ? .7 : steep ? -.45 : -1)
  };
}

// Average the artwork once, in linear light. White lettering on a dark
// sponsor panel contributes much more light than its share of the ink.
const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
});
export function panelColours(pixels, width, height) {
  const colours = new Float32Array(24), pitch = width / 8;
  for (let y = 0; y < height; y += 4) for (let x = 0; x < width; x += 4) {
    const o = (y * width + x) * 4, i = Math.floor(x / pitch) * 3;
    for (let k = 0; k < 3; k++) colours[i + k] += linear[pixels[o + k]];
  }
  for (let i = 0; i < colours.length; i++) colours[i] *= 16 / (pitch * height);
  return colours;
}

// Integrate the wipe over a whole panel. Ignore individual diodes and
// moving highlights. Derive every frame from the board clock so cuts,
// reduced motion and replays don't leave old colours behind.
export function illuminate(out, colours, accent, time, goal) {
  const takeover = sm(0, .32, goal) * (1 - sm(1.85, 2.35, goal));
  for (let i = 0; i < 8; i++) {
    const clock = time + STAGGER * i, cycle = Math.floor(clock / PERIOD);
    const page = ((i + cycle) % 8 + 8) % 8;
    const wipe = sm(-.12, 1.12, (clock - cycle * PERIOD - (PERIOD - 1)) * WIPE - .17);
    for (let k = 0; k < 3; k++) {
      const light = mix(colours[page * 3 + k], colours[(page + 1) % 8 * 3 + k], wipe);
      const badge = colours[i % 4 * 6 + k] + .16 * accent[k];
      out[i * 3 + k] = mix(light, badge, takeover);
    }
  }
}

// World-space distance along the lower or upper ring, starting at the
// same corner as edge(). Blend adjacent panels across the wrap as well.
const f = x => x.toFixed(6);
export const PANEL_LIGHT = `
  uniform float uLedOn,uZc;
  vec3 spillColour(vec3 panels[8],float slot){
    float p=slot-.5;
    int i=int(mod(floor(p),8.));
    return mix(panels[i],panels[(i+1)%8],smoothstep(.08,.92,fract(p)));
  }
  // x is the position in panels, y the distance behind the screen.
  vec2 onRing(vec2 q,float r){
    const vec2 straight=vec2(${f(SX)},${f(SZ)});
    vec2 v=abs(q)-straight;
    float d=length(max(v,0.))+min(0.,max(v.x,v.y))-r;
    float arc=r*1.57079633;
    float halfRing=2.*(straight.x+straight.y+arc);
    float s=mix(abs(q.y),straight.y+arc-v.x,smoothstep(-.85,.85,v.y-v.x));
    if(max(v.x,v.y)>0. && min(v.x,v.y)>-.85){
      vec2 a=max(v,0.);
      float corner=straight.y+r*atan(a.y,a.x)+min(0.,v.y)-min(0.,v.x);
      s=mix(s,corner,smoothstep(0.,.85,max(v.x,v.y)));
    }
    s*=sign(q.y);
    if(q.x<0.) s=halfRing-s;
    return vec2((straight.y+s)*12./halfRing,d);
  }
`;

export const UPPER_LIGHT = `
  uniform vec3 uUpper[8];
  uniform vec4 uRibbon; // radius, lower and upper edges, brightness
  vec3 ribbonLight(vec3 world){
    float h=world.y-clamp(world.y,uRibbon.y,uRibbon.z);
    if(uLedOn==0. || abs(h)>=5.) return vec3(0.);
    vec2 at=onRing(world.xz-vec2(0.,uZc),uRibbon.x);
    float d2=at.y*at.y+h*h;
    // A tight band along the lip of the concrete and a broader return
    // from the fascia onto the seats on either side of the ribbon.
    float reach=(1.-smoothstep(9.,25.,d2))*(1./(1.+.5*d2)+.65/(1.+10.*d2));
    return spillColour(uUpper,at.x)*(uRibbon.w*reach);
  }
`;

export const LOWER_LIGHT = `
  uniform vec3 uLower[8];
  vec3 courtsideLight(vec3 world,vec3 n){
    vec2 q=world.xz-vec2(0.,uZc);
    vec2 v=abs(q)-vec2(${f(SX)},${f(SZ)});
    if(uLedOn==0. || max(v.x,v.y)<-2.6) return vec3(0.);
    vec2 at=onRing(q,${f(ROUND + LOWER.d)});
    float side=smoothstep(-.85,.85,v.x-v.y);
    vec2 outwards=sign(q)*vec2(side,1.-side);
    // The screens stop at each basket and at both tunnel mouths.
    float gap=smoothstep(${f(GAP - .5)},${f(GAP + .5)},abs(q.x));
    float tunnel=smoothstep(-.65,.28,min(v.y,q.x-${f(SX)}));
    float visible=mix(gap,1.,side)*(1.-tunnel);
    vec3 light=spillColour(uLower,at.x)*(${f(LOWER.brightness)}*visible);
    float d=-at.y, h=${f((LOWER.bottom + LOWER.top) / 2)}-world.y;
    // The desk screens face -X. Its solid back blocks the boards behind it.
    if(q.x>0. && abs(q.y)<3.7){
      float desk=1.-smoothstep(2.8,3.7,abs(q.y));
      float front=${f(ROW.x - .004)}-q.x;
      float slot=clamp(1.+q.y/${f((TABLE.length - .06) / 2)},.5,1.5);
      light=mix(light,spillColour(uLower,slot)*(smoothstep(-.06,.04,front)),desk);
      d=mix(d,front,desk);
      h=mix(h,${f(TABLE.top / 2 + .012)}-world.y,desk);
    }
    float d2=d*d+h*h;
    float reach=(1.-smoothstep(5.,16.,d2))/(1.+.74*d2);
    float facing=(dot(n.xz,outwards)*d+n.y*h)*inversesqrt(.15+d2);
    // The front sees the source directly. Behind the boards only
    // indirect light returns from the apron and the adjacent seats.
    float direct=smoothstep(-.08,.29,d)*max(0.,facing);
    float bounce=(.30-.16*n.y)*(1.+.34*dot(n.xz,-outwards));
    return light*reach*(1.38*direct+bounce);
  }
`;
