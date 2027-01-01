// Head, body and kit share the player's wetness. Work out the broad
// changes once per update. Heat builds before individual drops form.
// Each side starts to run at a different point in a long stint.
import { clamp, sm } from '../math.js';

export function perspiration() {
  let wet = 0;
  const response = new Float32Array(4);
  return {
    response: { value: response },
    get value() { return wet; },
    set value(v) {
      wet = clamp(v, 0, 1);
      response[0] = sm(.13, .71, wet);
      response[1] = sm(.34, .94, wet);
      response[2] = sm(.55, .96, wet);
      response[3] = sm(.68, 1, wet);
    }
  };
}

// Keep each whole drop inside its cell even at full size. Fade in the
// slope as the bead grows, so a new highlight never switches on in a frame.
export const BEADS = `
uniform vec4 uHeat;
vec4 bead(vec3 p,float density){
  vec3 cell=floor(p);
  float seed=h31(cell),size=smoothstep(seed,seed+.078,density);
  if(size<=0.) return vec4(0.);
  float k=h31(cell+17.3);
  vec3 d=fract(p)-.5-(vec3(k,fract(k*7.),fract(k*13.))-.5)*.22;
  float r=mix(.14,.30,fract(seed*91.))*mix(.54,1.,size);
  d.y*=.78;
  float cap=max(0.,1.-dot(d,d)/(r*r));
  return vec4(-4.*cap*d*vec3(1.,.78,1.)/(r*r),cap*cap)*size;
}`;

// Measure across the curved temple and down from the hairline, in mm.
// The tip leaves a narrower reflective track as it descends. The same
// rest point and exertion reproduce the same track from any camera.
const TEMPLES = `
if(uFine>.5 && uHeat.z>0. && pixelSkin<.004){
  float left=step(0.,vRest.x),run=mix(uHeat.w,uHeat.z,left);
  float down=1910.-vRest.y*1000.,side=abs(vRest.x)*1000.;
  float across=.72*side-.69*(vRest.z*1000.-60.);
  float path=mix(41.,46.,left)+1.6*sin(down*.113+3.*left)+.06*down;
  vec2 d=vec2(across-path,down-65.*run);
  float edge=smoothstep(45.,60.,side)*smoothstep(.008,.033,vRest.z);
  float wet=edge*skinMask*smoothstep(0.,.13,run)*(1.-smoothstep(.001,.004,pixelSkin));
  float trail=wet*(1.-smoothstep(.35,1.65,abs(d.x)))*smoothstep(0.,6.,down)*(1.-smoothstep(-2.,1.,d.y));
  float cap=wet*pow(max(0.,1.-dot(d*d,vec2(.42,.13))),2.);
  water=max(water,.57*trail+cap);
  height=.00056*cap+.00007*trail;
}`;

// The cheeks warm before the neck and shoulders. Multiply the scan in
// linear light, retaining the contrast of birthmarks and tattoo ink.
export const FLUSH = `
float cheek=1.-smoothstep(.32,1.,length((vec2(abs(vRest.x),vRest.y)-vec2(.044,1.835))/vec2(.041,.037)));
float faceHeat=max(cheek*smoothstep(.043,.080,vRest.z),.55*temple);
float throat=smoothstep(1.52,1.70,vRest.y)*(1.-smoothstep(1.73,1.80,vRest.y));
float warm=skinMask*uHeat.x*max(faceHeat,.48*max(throat,shoulder))*(.73+.54*sn);
float fairSkin=smoothstep(.08,.36,dot(diffuseColor.rgb,vec3(.3,.5,.2)));
diffuseColor.rgb*=1.+warm*mix(vec3(.21,-.052,-.056),vec3(.09,-.14,-.114),fairSkin);
`;

// Take derivatives before testing individual drops. At grazing angles
// bound the combined slope of the large and small beads.
export function droplets(head) {
  return `{
    float nearDrop=1.-smoothstep(.00095,.0035,pixelSkin);
    float water=0.,height=0.;
    ${head ? TEMPLES : ''}
    vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
    vec3 sx=dFdx(vRest),sy=dFdy(vRest);
    vec2 slope=vec2(dFdx(height),dFdy(height));
    if(nearDrop>0. && gSw>.05 && uHeat.y>0.){
      float density=uHeat.y*smoothstep(.05,.57,gSw)*(.11+.24*pool);
      vec4 b=bead(vRest*224.,density);
      vec3 gradient=b.xyz*(224.*.00043*nearDrop);
      slope+=vec2(dot(gradient,sx),dot(gradient,sy));
      water=max(water,nearDrop*smoothstep(0.,.53,b.w));
    }
    if(water>0.){
      float cover=min(water,1.);
      roughnessFactor=mix(roughnessFactor,.155,cover);
      gSh*=1.+1.85*cover;
      vec3 a=cross(py,normal),b=cross(normal,px);
      float det=dot(px,a);
      vec3 g=(a*slope.x+b*slope.y)*sign(det)/max(abs(det),1e-10);
      normal=normalize(normal-g*min(1.,.53/max(length(g),1e-4)));
    }
  }`;
}
