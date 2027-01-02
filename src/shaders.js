// Shared GLSL: skin, cloth, court, crowd and post-processing.
import { READ_BONE } from './render/pose.js';
import { CRT_BEND } from './render/crt.js';
import { EPIDERMIS, IRIS, CORNEA, COURT_SKIN, LIP_SURFACE, EYE_LIGHT } from './characters/portrait.js';
import { BEADS, FLUSH, droplets } from './characters/perspiration.js';
import { CUFF, PRESS, SLEEVE, KNIT_NORMAL, SOCK, GATHER, RIBS } from './characters/fabric.js';
import { REACH, SEGMENTS } from './characters/grip.js';
import { ROUND } from './characters/fit.js';
import { WOMEN } from './mode.js';
import { FACE } from './characters/barber.js';
import { LONG } from './characters/tattoos.js';
import { NCL, LEG_STEP, HEM_LIFT } from './animation/cloth.js';
import { EFFORT, FULL, TIGHT } from './animation/effort.js';
import { BANK_SHEEN } from './venue/banks.js';
import { PANEL_LIGHT, LOWER_LIGHT } from './venue/spill.js';
import { ROW } from './game/court.js';
import { SHEET } from './art/ink.js';
import { CT } from './game/court.js';
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

// shirts people actually wear to a game: mostly muted, a few bright ones
export const PALETTE = `vec3 cloth(float h){ h*=11.; return h<1.?vec3(.62,.62,.60):h<2.?vec3(.030,.032,.038):h<3.?vec3(.035,.055,.13):h<4.?vec3(.20,.21,.22):h<5.?vec3(.10,.17,.27):h<6.?vec3(.48,.42,.32):h<7.?vec3(.10,.11,.055):h<8.?vec3(.34,.035,.035):h<9.?vec3(.55,.33,.05):h<10.?vec3(.07,.20,.11):vec3(.30,.16,.22); }`;
// Edge light: the rig behind and above catches shoulders, arms and hair, which lifts players off the crowd.
export const RIM = (d, k) => `{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float e=1.-saturate(dot(normal,normalize(vViewPosition))); e=e*e*sqrt(e+1e-4); outgoingLight+=uRim*e*(.10+.90*smoothstep(-.15,.75,wn.y))*${k}*(${d}); if(uFace>0.){ float f=saturate(dot(normal,vec3(-.48,.52,.706))*.62+.38),g=pow(saturate(dot(normal,normalize(vec3(-.48,.52,.706)+normalize(vViewPosition)))),18.); outgoingLight+=uFace*vec3(1.,.97,.93)*${k}*(f*f*max(vec3(0.),${d}-.035)+.007*g); /* only a little that has no color of its own, or dark skin turns to ash */ } }
`;
// Diffuse light at the animated surface, also seen by the mirror.
const LED_FILL = `
 if(uLedOn>0.){
   vec3 at=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec3 facing=geometryNormal*mat3(viewMatrix);
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*courtsideLight(at,facing);
 }
`;
// Baked, time-varying ambient occlusion replaces three's static aoMap.
const AO_FRAG = `
#ifndef SKIN
 ${LED_FILL}
#endif
 float ao=mix(1.,vAO,uAO);
#ifdef SKIN
 float lid=smoothstep(1.35,.75,length((vec2(abs(vRest.x),vRest.y)-${WOMEN ? 'vec2(.0326,1.870))/vec2(.026,.018)' : 'vec2(.0326,1.8740))/vec2(.025,.016)'}))*smoothstep(.060,.075,vRest.z); ao=mix(ao,max(ao,.90),lid); // the lids lie in the open. Dark, they looked painted
#endif
 reflectedLight.indirectDiffuse*=ao*mix(vec3(1.),vec3(1.06,.98,.95),1.-ao);
 float dnv=saturate(dot(geometryNormal,geometryViewDir));
 reflectedLight.indirectSpecular*=saturate(pow(dnv+ao,exp2(-16.*material.roughness-1.))-1.+ao);
 float mic=mix(1.,smoothstep(.05,.75,ao),.55);
 reflectedLight.directDiffuse*=mic;reflectedLight.directSpecular*=mic*mic;
#ifdef SKIN
 if(uFine>.5&&uFace>0.){ vec3 h=normalize(vec3(-.48,.52,.706)+geometryViewDir),h2=normalize(vec3(.62,.50,.60)+geometryViewDir),n=normalize(mix(gSoft,geometryNormal,.6)); reflectedLight.directSpecular+=uFace*vec3(1.,.97,.93)*(.053*pow(saturate(dot(n,h)),15.)+.012*pow(saturate(dot(n,h2)),18.))*(1.-hairy)*smoothstep(1.775,1.815,vRest.y)*(1.-.6*smoothstep(1.915,1.945,vRest.y)); } // the soft lamp by the camera, and the stands across the floor, lie on the forehead and cheeks as a sheen
 float fair=uGive*smoothstep(.10,.34,dot(diffuseColor.rgb,vec3(.3,.5,.2)))*(1.-gW);
 // Use the light already on the skin to lift shadows without bleaching lit areas.
 // Divide out the pigment so dark and light skin respond to the same illumination.
 if(uCourtFill>0.){
   const vec3 luma=vec3(.2126,.7152,.0722);
   float direct=dot(reflectedLight.directDiffuse,luma)/max(.01,dot(diffuseColor.rgb,luma));
   float shade=1.-smoothstep(.16,1.25,direct);
   float bare=(1.-hairy)*(1.-gW)*(1.-gSeam)*ao;
   // A broad source by the lens and a warmer one below. The court stays below
   // the player when the camera tilts. Use the smooth normal so pores don't sparkle.
   float front=saturate(dot(gSoft,geometryViewDir));
   float up=dot(gSoft,viewMatrix[1].xyz);
   float floorLight=saturate(.42-.58*up);
   // Recover the floor position in world space, including in the mirror.
   vec3 world=cameraPosition-vViewPosition*mat3(viewMatrix);
   vec2 court=world.xz-vec2(0.,uBoards.w);
   ${BANK_SHEEN}
   vec2 edge=abs(court)-vec2(${ROW.x},${ROW.z});
   float distanceIn=max(edge.x,edge.y);
   float boards=smoothstep(-3.5,-.4,distanceIn)*(1.-smoothstep(.1,1.5,distanceIn));
   vec2 outward=sign(court)*vec2(smoothstep(-.8,.8,edge.x-edge.y),smoothstep(-.8,.8,edge.y-edge.x));
   float facing=saturate(dot((gSoft*mat3(viewMatrix)).xz,outward)-.35*up);
   float bounce=(1.-smoothstep(.30,2.20,world.y))*(1.-smoothstep(-1.6,.1,distanceIn));
   // Near the restricted area the coloured paint replaces the warm
   // wood as the source below. Spread the transition as the player rises.
   float blur=.44+.65*max(0.,world.y);
   float lane=1.-smoothstep(-blur,blur,max(abs(court.x)-2.44,8.53-abs(court.y)));
   vec3 timber=vec3(.88,.61,.39);
   vec3 paint=vec3(.32)+.45*uBoards.rgb;
   vec3 ground=mix(timber,paint,.75*lane);
   vec3 fill=vec3(.51,.52,.54)*front+ground*floorLight*(1.12+.87*bounce);
   if(uLedOn>0.){
     vec3 spill=courtsideLight(world,gSoft*mat3(viewMatrix));
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*spill*bare*(.35+.50*shade)*(1.-.45*fair);
   }else fill+=(vec3(.34,.36,.40)+.68*uBoards.rgb)*boards*facing;
   // Fair skin already gets stronger indirect light below. Leave the jaw in relief.
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*fill*uCourtFill*bare*shade*(1.-.56*fair);
 }
 // Broad bounce from the court reaches under the brow and cheekbones.
 // Keep the insides of the nostrils, lips and hair in shade.
 float faceBounce=uFace*smoothstep(1.75,1.81,vRest.y)*smoothstep(.03,.08,vRest.z)
                 *(1.-hairy)*(1.-gW)*(1.-gSeam)*ao;
 reflectedLight.indirectDiffuse+=faceBounce*diffuseColor.rgb*vec3(.34,.31,.30)
                                *(.40+.60*dnv+.30*lid);
 reflectedLight.indirectDiffuse*=1.+gLip*vec3(.42,.30,.26); // the lower lip throws light up on the upper one
 reflectedLight.directSpecular*=1.-.97*gSeam; reflectedLight.indirectSpecular*=1.-.97*gSeam; // and the upper one keeps the lamps off the rim of the lower
 float pit=1.-.85*(1.-smoothstep(.05,.13,distance(vec3(abs(vRest.x),vRest.yz),vec3(.195,1.50,.0)))); reflectedLight.directSpecular*=pit; reflectedLight.indirectSpecular*=pit; // an armpit is matt, and a raised arm would turn it to the lamps
 reflectedLight.directSpecular*=mix(mix(1.7,1.05,uFine)+1.1*gSw,.5,gW)*gSh;reflectedLight.indirectSpecular*=mix(mix(1.45,1.35,uFine)+.75*gSw,.5,gW)*gSh; reflectedLight.directDiffuse*=1.-.10*gSw*(1.-gW);
 { float d=max(0.,.5-gCave)*2.*(1.-.75*lid),u=max(0.,gCave-.5)*2.; vec3 k=pow(vec3(1.-mix(.62,.42,smoothstep(.10,.34,dot(diffuseColor.rgb,vec3(.3,.5,.2))))*d),mix(vec3(.72,1.05,1.10),vec3(.86,1.02,1.05),uFine))*(1.+.10*u); reflectedLight.directDiffuse*=k; reflectedLight.indirectDiffuse*=k; float g=(1.-.85*d)*(1.+.25*u); reflectedLight.directSpecular*=g; reflectedLight.indirectSpecular*=g; } // light that finds its way out of a crease has been through skin, so it is red
 ${COURT_SKIN}
 { // Under the camera lamp, keep the shadow side of fair skin from washing out.
   float portraitGain=1.-.70*smoothstep(.08,.40,uFace);
   reflectedLight.directDiffuse*=1.+.34*fair*portraitGain; reflectedLight.indirectDiffuse*=1.+.60*fair*portraitGain; float th=smoothstep(1.50,1.62,vRest.y)*(1.-smoothstep(1.76,1.80,vRest.y))*smoothstep(-.05,.03,vRest.z)*(1.-gW); reflectedLight.indirectDiffuse*=1.+th*(.10+.32*fair)*vec3(1.12,1.,.90); } /* his shirt and chest throw light up on his neck, warm from the skin it has touched */ // light scatters about in fair skin and comes out again beside the shirt nearly as bright. Without this the curve of the last pass makes it brown
#endif`;

// Vertex side of the cloth: spread the swinging control points over the mesh and add folds that travel with them.
// SWING: how far a point swings, from the control points kept behind the bones in the texture `bones`. n: added to the functions' names.
const SWING = (bones, n = '') => `
 vec4 clT${n}(int j){ int w=textureSize(${bones},0).x; j+=CL0; return texelFetch(${bones},ivec2(j%w,j/w),0); }
 vec3 clD${n}(float th,float v,vec3 outward){ int N=aCl.x>2.5?10:8, b=aCl.x>2.5?32:(aCl.x>1.5?16:0); float a=fract(th)*float(N),f=fract(a); int i=int(a)%N,k=(i+1)%N; f=f*f*(3.-2.*f);
  vec4 upper=mix(clT${n}(b+i),clT${n}(b+k),f);
  vec4 lower=mix(clT${n}(b+N+i),clT${n}(b+N+k),f);
  vec3 d=upper.xyz*v*(2.-v)+lower.xyz*.5*v*(v-1.);
  // Diagonal creases lean with the pull between the two panels.
  // Their ends taper away from the tuck, waistband and trim.
  float shear=lower.w, angle=th*6.283185;
  bool shorts=aCl.x<2.5;
  float free=shorts?smoothstep(.28,1.27,v)*(1.-smoothstep(1.82,2.06,v))
                   :smoothstep(.54,1.25,v)*(1.-smoothstep(1.67,2.,v));
  float phase0=(shorts?6.:8.)*angle+1.4*sin(3.*angle+.8*v)-shear*(v-1.)*8.;
  float crease=sin(phase0)+.32*sin(2.*phase0-.64);
  d+=outward*free*abs(shear)*(.0045+.006*crease);
  if(upper.w>0.){
    // Excess length buckles above the tuck or across a bent thigh.
    float squeeze=upper.w;
    float phase=v*13.6+2.9*sin(2.*angle+.6*v)+1.4*sin(4.*angle-v)+1.65*squeeze;
    float gather=smoothstep(.40,1.13,v)*(1.-smoothstep(1.74,2.,v));
    if(aCl.x<2.5){
      // Mirror the bias of the folds and leave the piping free to swing.
      phase=12.*v+3.6*cos(angle)*(aCl.x<1.5?1.:-1.)+1.8*squeeze+sin(3.*angle+v);
      gather=smoothstep(.10,.66,v)*(1.-smoothstep(1.18,1.78,v));
    }
    float ridge=sin(phase)+.24*sin(2.*phase-.7);
    d+=outward*squeeze*gather*${WOMEN ? '(.0048+.0056*ridge)' : '(.006+.008*ridge)'};
  }
  return d;
 }`;
const CLOTH = `
 attribute vec4 aCl; ${SWING('boneTexture')}`;
// uHang: a man's own ripples: where two sets of them begin, and how many of each go round a leg (see characters/drape.js). The second leg's are turned, so that his two aren't alike either.
const RIPPLE = `
 uniform vec4 uHang;
 float clF(float th,float v,float s){ float q=th*6.28318; return aCl.x>2.5?(sin(q*9.+sin(q*2.+uHang.x)*1.6+v*2.+s)*.6+sin(q*5.+uHang.y-v*3.)*.5)*.0042*smoothstep(1.,2.,v):(sin(q*uHang.z+uHang.x+aCl.x*2.1+sin(q*2.+uHang.y)*1.5+s)*.7+sin(q*uHang.w-uHang.y+aCl.x*3.7+v*1.2+s*.6)*.5)*.0068*smoothstep(.35,1.9,v); }`;
// Blending two rotations shortens a vector across the bend. Compare the
// blended radius to its RMS length under the individual bones, so that
// scaling a player uniformly does not inflate the joints. Limit the lift
// and let it vanish smoothly where opposite rotations cancel completely.
const SUPPORT = `
// Keep the thickness of each finger by moving the centre of its pad
// out of the ball. Projecting the surface alone would flatten the nail.
vec3 contact(vec3 p, vec3 n, highp sampler2D bones, int offset){
  int w=textureSize(bones,0).x, i=offset+${NCL};
  vec4 ball=texelFetch(bones,ivec2(i%w,i/w),0);
  if(ball.w<=0.) return p;
  i+=position.x>0.?1:2;
  vec3 shift=texelFetch(bones,ivec2(i%w,i/w),0).xyz;
  p+=shift*smoothstep(.455,.628,abs(position.x));
  vec3 d=p-ball.xyz;
  if(dot(d,d)>.04) return p;
  float radius=mix(.014,.009,smoothstep(.65,.72,abs(position.x)));
  vec3 centre=d-n*(radius*inversesqrt(max(dot(n,n),1.e-6)));
  float dist=length(centre), lift=ball.w+radius+.0006-dist;
  float ease=smoothstep(.62,.655,abs(position.x))*smoothstep(.025,.085,dist);
  return p+centre*(ease*clamp(lift,0.,.007)/max(dist,.001));
}
attribute vec3 aSupport;
vec3 restoreRadius(vec3 r, float squareRadius){
  float d=dot(r,r);
  float gain=sqrt(max(squareRadius,d)/max(d,1.e-12))-1.;
  return r*clamp(gain,0.,.6);
}`;
const BEND = CL0 => `
if(dot(aSupport,aSupport)>0.){
  vec3 x=mat3(boneMatX)*aSupport,y=mat3(boneMatY)*aSupport;
  vec3 z=mat3(boneMatZ)*aSupport,w=mat3(boneMatW)*aSupport;
  vec3 r=x*skinWeight.x+y*skinWeight.y+z*skinWeight.z+w*skinWeight.w;
  transformed+=restoreRadius(r,dot(skinWeight,vec4(dot(x,x),dot(y,y),dot(z,z),dot(w,w))));
}
if(abs(position.x)>.455){
  vec3 n=(mat3(boneMatX)*normal)*skinWeight.x+(mat3(boneMatY)*normal)*skinWeight.y
        +(mat3(boneMatZ)*normal)*skinWeight.z+(mat3(boneMatW)*normal)*skinWeight.w;
  transformed=contact(transformed,n,boneTexture,${CL0});
}`;
// Use the same rest mesh offsets for colour, shadows and both poses
// of the motion pass. The last texel after the cloth is free after
// the ball and the two hand corrections.
const MUSCLE = `
attribute vec3 aPump,aFlex;
vec3 loading(highp sampler2D bones, int base){
  int w=textureSize(bones,0).x, side=position.x>0.?0:1;
  bool leg=position.y<1.05;
  int index=${EFFORT}+side+(leg?2:0),j=base-4+index/4;
  float pump=texelFetch(bones,ivec2(j%w,j/w),0)[index%4];
  float tight=max(0.,pump-${FULL.toFixed(3)})*${(1 / (TIGHT - FULL)).toFixed(4)};
  j=base+${NCL}+3;
  vec4 load=texelFetch(bones,ivec2(j%w,j/w),0);
  // The second shape carries a bent knee, the shoulder blade on the
  // trunk and a deliberate flex farther out on the arm.
  float flex=leg?load[side]:mix(load[side+2],tight,smoothstep(.155,.205,abs(position.x)));
  return vec3(min(pump,${FULL.toFixed(3)}),flex,tight);
}
vec3 contraction(vec3 weights){return aPump*weights.x+aFlex*weights.y;}
// Shadows and motion need only the displacement, not the surface normals.
vec3 displacement(highp sampler2D bones, int base){
  if(all(equal(aPump,vec3(0.)))&&all(equal(aFlex,vec3(0.))))return vec3(0.);
  return contraction(loading(bones,base));
}`;
export function patchDepth(m, CL0) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>
   #define CL0 ${CL0}
   #ifdef USE_SKINNING
   ${CLOTH}${SUPPORT}${MUSCLE}
   #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
   #ifdef USE_SKINNING
   transformed+=displacement(boneTexture,CL0);
   #endif`).replace('#include <skinning_vertex>', `#include <skinning_vertex>
   #ifdef USE_SKINNING
   ${BEND(CL0)}
   if(aCl.x>.5){
     mat4 skin=boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w;
     transformed+=clD(aCl.y,aCl.z,mat3(skin)*normal)*aCl.w;
   }
   #endif`); }; m.customProgramCacheKey = () => 'cl-depth'; return m;
}
// what he wears on his arms and legs: distance down the arm or height up the leg decides where it starts and stops
const WEAR = `
 uniform vec2 uArm[2],uLeg[2]; uniform float uBand;
 float band(float x,vec2 r,float e){ return smoothstep(r.x-e,r.x+e,x)*(1.-smoothstep(r.y-e,r.y+e,x)); }
 float armT(vec3 p){ return dot(vec3(abs(p.x),p.yz)-vec3(.2335,1.598,-.027),vec3(.694,-.704,.153)); }
 float headT(vec3 p){ return p.y-.126*(p.z-.02); }`;
// The furrows between the muscles of an arm he tenses for show, which the mesh is too coarse for: metres in, or out for a vein. The bones and the middle of the arm are those of MIDDLE and `tensed` in characters/flesh.js, where the rest of the shape is.
// a: how far along the bone, th: where round it, 0 on the side the elbow bends to and 1.57 on the outside. x is the height and y how much of it is in shade
const TENSE = `
 varying float vTight,vBend;
 float hump(float x,float w){ x/=w; return exp(-x*x); }
 vec2 cutAt(vec3 p,float fine){
  p.x=abs(p.x); const vec3 A=vec3(.2335,1.598,-.027),D=vec3(.720,-.694,.022),B=vec3(.468,1.372,-.020),E=vec3(.633,-.680,.369),O=vec3(.684,.715,.144); vec2 q=vec2(0.);
  { vec3 r=p-A; float a=dot(r,D)/.326,along=smoothstep(.26,.46,a)*smoothstep(.92,.62,a); if(along>0.||a>.1&&a<.6){ float m=clamp((a-.3)/.7,0.,1.),th=atan(dot(r,O)+.039-.022*m,dot(r,vec3(-.115,-.089,.989))-.009),b=3.14159-abs(th);
   float in1=hump(th+1.50-.35*(a-.5),.30)*along,out1=hump(th-1.45+.25*(a-.5),.30)*along,cap=hump(a-.30+.085*abs(th-.75),.055)*smoothstep(-.7,-.1,th)*smoothstep(2.3,1.7,th),back=hump(b,.22)*smoothstep(.30,.42,a)*smoothstep(.78,.62,a);
   float vein=hump(th-.46-.10*sin(a*13.),.030)*smoothstep(.40,.50,a)*smoothstep(.95,.85,a);
   vein*=fine;
   q+=vec2(-.0042*in1-.0042*out1-.0022*cap-.0014*back+.0005*vein,.30*in1+.30*out1+.12*cap+.10*back); } }
  { vec3 r=p-B; float a=dot(r,E)/.309,along=smoothstep(.04,.16,a)*smoothstep(.62,.34,a); if(along>0.){ float th=atan(dot(r,O)+.017-.016*a,dot(r,vec3(-.362,.162,.918))-.008+.012*clamp(a*2.,0.,1.));
   float f1=hump(th-.12+.5*a,.15)*along,f2=hump(th-1.75,.15)*along; q+=vec2(-.0020*f1-.0020*f2,.20*f1+.20*f2); } }
  // The fold in the crook of the elbow deepens as the arm bends.
  // Measure from the elbow along the bisector of the two bones.
  vec3 joint=p-B;
  float across=dot(joint,O),along=dot(joint,normalize(D+E));
  float inside=smoothstep(.009,.038,dot(joint,normalize(E-D)));
  float bend=vBend*inside*hump(across,.041)*(1.-smoothstep(.036,.057,abs(along)));
  if(bend>0.){
    float line=along+.006-.16*across+3.8*across*across;
    float trough=hump(line,.0045)+.43*fine*hump(line+.009,.0024);
    float roll=hump(line-.007,.006);
    q+=bend*vec2(.0014*roll-.0023*trough,.39*trough);
  }
  return q; }`;
// On a relaxed arm only the shallow grooves show. normalScale.x carries
// the same muscle definition as the mesh. Take derivatives outside the
// branch so the slope stays defined along the edge of the detailed area.
const ARM_DETAIL = `{
  float pixel=length(fwidth(vRest));
  float detail=(1.-smoothstep(.002,.009,pixel))
    *smoothstep(.17,.225,abs(vRest.x))*smoothstep(1.04,1.12,vRest.y);
  vec2 q=vec2(0.);
  if(detail>0.||vTight>.01) q=cutAt(vRest,1.-smoothstep(.0007,.003,pixel));
  float k=max(vTight,(.34+.15*vBend)*normalScale.x*detail)*(1.-.6*gW),dx=dFdx(q.x),dy=dFdy(q.x);
  vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);
  float dt=dot(px,r1);
  normal=normalize(normal-(r1*dx+r2*dy)*sign(dt)/max(abs(dt),1e-9)*k);
  diffuseColor.rgb*=pow(vec3(1.-.42*saturate(q.y)*k),vec3(.8,1.05,1.2));
}`;
// The face at full resolution, laid over the middle of the head's picture. CLOSE: its corner and size there; scripts/close-ups.py cuts out the same box.
export const CLOSE = `
 uniform float uClose; uniform sampler2D tNear,tRelief; const vec4 CLOSE=vec4(432.,928.,1216.,1024.)/2048.; vec2 gQ; float gK=0.;
 void closeUp(vec2 uv){ gQ=(uv-CLOSE.xy)/CLOSE.zw; vec2 fade=vec2(${WOMEN ? '.10,.06' : '.035'}); vec2 e=smoothstep(vec2(0.),fade,gQ)*smoothstep(vec2(0.),fade,1.-gQ); gK=uClose*e.x*e.y; }`;
// The hair in a head's photograph. scalpAt: how surely a place on the head is scalp (growHair in characters/hair.js works it out the same way). inked: how surely there is hair in the picture, going by how dark it is. dye: hair of his own colour with the lights and darks of the photograph.
// uDye: the colour, and how much of it he has (0: as photographed). uInk: how bright the forehead and the crown are in the picture, how fair the hair is, and whether it is bleached: then only the top is, and the sides stay as they were. uGold: how blue his skin is next to how green, because fair hair is known by being yellower than skin.
export const INKED = `
 uniform vec4 uDye,uInk; uniform float uGold;
 float scalpAt(vec3 p){ float ax=abs(p.x),line=1.865+smoothstep(.045,.085,p.z)*(.055+(1.-smoothstep(.03,.055,ax))*.012)-(1.-smoothstep(-.026,-.008,p.z))*.080-(1.-smoothstep(-.09,-.05,p.z))*.012,b=-.010-.010*uInk.z,ear=max(max(1.-smoothstep(b-.008,b,p.z),smoothstep(.030,.036,p.z)),max(1.-smoothstep(.056,.064,ax),smoothstep(1.876,1.892,p.y-.35*abs(p.z-.012)))); return smoothstep(line-.030,line-.010,p.y)*ear; }
 float inked(vec3 c,vec3 p,float at){ float k=1.-smoothstep(.30,.92,dot(c,vec3(.3,.5,.2))/uInk.x); return at*max(k,uInk.z*smoothstep(.35,.80,at)*smoothstep(.96,.87,c.b/max(c.g,.002)/uGold)); }
 /* wide: the same place in the picture, softened. What is dark but has no dark about it is a freckle or a shadow, not hair */ float massed(float k,vec3 wide,vec3 p,float at){ return k*smoothstep(.22,.62,inked(wide,p,at)/max(at,.01)); }
 vec3 dye(vec3 was,vec3 photo,float k,vec3 p){ k*=mix(1.,smoothstep(1.905,1.945,p.y-.10*p.z+.006*sin(p.z*90.)),uInk.w); float l=clamp(dot(photo,vec3(.3,.5,.2))/max(uInk.y,.002),0.,3.5); /* fair hair is orange in the photographs where skin shows through it */ { vec3 g=vec3(dot(was,vec3(.3,.5,.2))); was=mix(was,mix(uDye.rgb*g/max(dot(uDye.rgb,vec3(.3,.5,.2)),.01),g,.30),uInk.z*max(.60*k,.90*smoothstep(1.,.90,photo.b/max(photo.g,.002)/uGold)*smoothstep(1.856,1.868,p.y)*smoothstep(.052,.062,abs(p.x))*(1.-smoothstep(.030,.045,abs(p.z-.005))))); } /* also above the ears, which inked() leaves out */ return mix(was,uDye.rgb*(.25+.75*pow(l,.6)),uDye.a*k); }`;
// Shoes. Everybody's have one shape and one picture; the cut, the panels, the sole and the finish are painted over them here.
// uMake: cut, panel, sole, finish, as places in the lists in game/shoes.js. footAt: how far along the foot, 0 at the heel to 1 at the toe, and how far out from its middle line, in metres.
const SHOE = `
 uniform vec4 uMake; uniform vec3 uS1,uS2,uS3,uS4;
 vec2 footAt(vec3 p){ vec2 f=vec2(abs(p.x),p.z)-vec2(.130,-.087); return vec2(dot(f,vec2(.154,.988))/.29,dot(f,vec2(.988,-.154))); }
 float lowLine(vec3 p){
   vec2 f=footAt(p);
   float tongue=smoothstep(.36,.46,f.x)*(1.-smoothstep(.012,.046,abs(f.y)));
   return .099+.011*(1.-smoothstep(.0,.13,f.x))+.032*smoothstep(.30,.46,f.x)+.019*tongue;
 }
 float highLine(vec3 p){ float s=footAt(p).x; return .196+.014*(1.-smoothstep(.0,.20,s))+.010*smoothstep(.28,.42,s); }`;
const SHOE_PAINT = `
 uniform vec4 uFlexion;
 float gRough=.5,gBump=1.,gRelief=0.;
 // Height in metres, measured on the undeformed shoe. Differentiate
 // against the drawn surface so the ridges turn with the moving foot.
 vec3 shoeNormal(vec3 n,vec3 view){
   vec3 dx=dFdx(view),dy=dFdy(view),u=cross(dy,n),v=cross(n,dx);
   float det=dot(dx,u);
   vec3 slope=sign(det)*(u*dFdx(gRelief)+v*dFdy(gRelief))/max(1.e-10,abs(det));
   return normalize(n-slope/min(1.e4,max(1.,length(slope)*1.35)));
 }
 float edge(float d){ float a=fwidth(d)*.8+1e-5; return smoothstep(-a,a,d); } // 1 where d is above 0
 float tri(float x){ return abs(fract(x)-.5)*2.; }
 // where the second colour goes on the side of the shoe
 float panel(int n,float s,float w,float h){
  if(n==1) return edge(.0075-abs(h-.040-.105*max(.52-s,0.)-.017*tri(s*5.2)))*edge(s-.10)*edge(.66-s);
  if(n==2) return edge(.075-abs(s-.62+(h-.03)*3.6));
  if(n==3) return max(edge(s-.80-14.*w*w),edge(.20-s+(h-.06)*.9));
  if(n==4) return edge(w);
  if(n==5) return smoothstep(-.17,.17,.44-s+(vn3(vRest*900.)-.5)*.16);
  if(n==6){ float c=vn3(vRest*95.)*.7+vn3(vRest*260.)*.3; return edge(c-.66+.10*smoothstep(.75,.2,s)); }
  if(n==7){ vec2 q=vec2(.80-s,(h-.034)*3.4); float g=atan(q.y,q.x); return edge(.5-tri(g*7.5))*edge(s-.12)*edge(.74-s)*edge(.62-g); }
  if(n==8) return edge(.055-s)*edge(h-.060);
  if(n==9){ float u=s*9.+h*62.,v=s*9.-h*62.; return edge(max(tri(u),tri(v))-.86)*edge(s-.08)*edge(.78-s); }
  float c=h*85.+vn3(vRest*vec3(38.,30.,38.))*3.4; return edge(tri(c)-.74);
 }
 // A recessed channel and individual stitches. Distances are in metres.
 vec2 seam(float d,float along){
   float aa=.55*fwidth(d)+.00001;
   float channel=1.-smoothstep(.0006-aa,.0016+aa,abs(d));
   float thread=1.-smoothstep(.00032-aa,.00055+aa,abs(d));
   float pitch=along/.0042;
   float dash=(1.-smoothstep(.29,.42,abs(fract(pitch)-.5)))*(1.-smoothstep(.22,.65,fwidth(pitch)));
   return vec2(channel,thread*dash);
 }
 void shoePaint(inout vec3 C){
  if(vMapUv.x>5.){
    float across=vMapUv.y*(768./2048.);
    float liner=smoothstep(.24,.46,across);
    float weave=cos((vRest.x+vRest.z)*2600.)*cos(across*84.);
    C=mix(uS1*.62,uS2*.064+.009,liner)*(.86+.14*weave);
    C*=1.-.68*smoothstep(.58,1.,across);
    gBump=0.; gRough=.87;
    return;
  }
  if(vMapUv.x < -2.){
    // Raised flat braid. The two axes follow the length and width.
    vec2 uv=(vMapUv*vec2(448.,768.)+vec2(1216.,0.))/2048.;
    float t=uv.x+2., across=uv.y-.5;
    float weft=t*58.+abs(across)*5.;
    float fibre=cos(weft*6.283185)*(1.-smoothstep(.18,.55,fwidth(weft)));
    float light=.24+.59*smoothstep(0.,.23,min(t,1.-t));
    C=uS4*light*(1.-1.1*across*across+.10*fibre);
    gRough=.83+.05*fibre; gBump=0.;
    return;
  }
  int cut=int(uMake.x+.5),n=int(uMake.y+.5),bottom=int(uMake.z+.5),fin=int(uMake.w+.5); vec2 f=footAt(vRest); float s=f.x,w=f.y,h=vRest.y;
  float hi=max(C.r,max(C.g,C.b)),lo=min(C.r,min(C.g,C.b)),st=smoothstep(.35,.65,(hi-lo)/max(hi,.02))*smoothstep(.02,.06,hi),l=dot(C,vec3(.3,.5,.2)),sole=1.-smoothstep(.026,.034,h),trim=smoothstep(.02,.09,l+st);
  if(cut==0&&h>lowLine(vRest)) discard;
  vec3 up;
  if(n==0){ up=uS1*clamp(l*2.1,0.,1.25); up=mix(up,uS2*(.45+hi*.9),st); up=mix(uS2*.35+.01,up,trim); }
  else { float shade=clamp(l*2.1,0.,1.2); shade=mix(shade,.98,st); shade=mix(shade,.92,(1.-trim)*smoothstep(.55,.65,s)); if(fin==1) shade=mix(shade,1.,.45*step(.5,shade)); up=mix(uS1,uS2,panel(n,s,w,h))*shade; }
  // laces: the light strips between the two rows of eyelets in the picture
  vec2 q=vec2(vMapUv.x*448.,768.-vMapUv.y*768.); float x0=mix(188.,176.,(q.y-562.)/80.),x1=mix(247.,269.,(q.y-562.)/80.); float lace=smoothstep(562.,565.,q.y)*(1.-smoothstep(638.,642.,q.y))*smoothstep(x0-2.,x0+1.,q.x)*(1.-smoothstep(x1-1.,x1+2.,q.x))*(1.-st)*smoothstep(.42,.62,l);
  // finish
  gRough=fin==0?.5:fin==1?.86:fin==2?.17:.94; float near=1.-smoothstep(.0005,.0016,length(fwidth(vRest)));
  if(fin==1){ up*=1.-near*.30*smoothstep(.2,.9,tri((s*.29+h*.5)*330.)*tri((s*.29-h*.5)*330.)); gBump=.55; }
  if(fin==2) gBump=.8;
  if(fin==3){ up*=.80+.30*vn3(vRest*vec3(420.,300.,420.)); gBump=.7; }
  up=mix(up,uS4*clamp(l*1.9,0.,1.15),lace); gRough=mix(gRough,.85,lace);
  // The welt turns up around the toe. Stitch the eyestay on either
  // side of the tongue, leaving the soft tongue and rubber clear.
  float detail=1.-smoothstep(.001,.0035,length(fwidth(vRest)));
  float toe=smoothstep(.77,.96,s);
  vec2 welt=seam(h-.036-.010*smoothstep(.80,1.,s),s*.29+toe*(.055-abs(w)));
  float rail=abs(q.x-mix(x0,x1,.5))-.5*(x1-x0)-6.;
  vec2 stay=seam(rail*.001,q.y*.0012)*smoothstep(554.,568.,q.y)*(1.-smoothstep(640.,655.,q.y));
  vec2 stitch=max(welt,stay)*detail;
  // Contact shade on the tongue beneath the overlapping strips.
  float tongue=smoothstep(554.,568.,q.y)*(1.-smoothstep(635.,647.,q.y))*(1.-smoothstep(-4.,2.,rail));
  // Leave the crossing lace strips in relief against a darker tongue.
  up*=1.-detail*tongue*(.39+.24*lace)-.45*stitch.x;
  up=mix(up,uS1*.74+uS4*.26,stitch.y);
  gRough=mix(gRough,.81,stitch.y);
  // A curved heel counter and toe guard rise out of the quarter.
  float quarter=(s-.225)*.29-(h-.055)*.42;
  float guard=(.902-s)*.29-7.2*w*w-.13*(h-.055);
  float border=min(quarter,guard);
  float overlay=1.-smoothstep(-.0018,.0018,border);
  float leather=detail*(1.-tongue)*(1.-sole)*smoothstep(.033,.046,h);
  vec2 row=seam(border+.0038,h+abs(w)*.42);
  float channel=1.-smoothstep(.0,.0026,abs(border-.0016));
  up*=1.-leather*(.13*overlay+.44*channel+.34*row.x);
  up=mix(up,.65*uS1+.35*uS4,row.y*leather);
  // Creases spread across the upper over the ball of the foot.
  float bend=vRest.x>0.?uFlexion.z:uFlexion.w;
  float flex=clamp(.44-.56*bend,.13,1.);
  float wave=s*.29+.42*abs(w)+.08*h;
  float line=sin(wave*392.+sin(wave*121.)*.78);
  float valley=pow(.5+.5*line,4.);
  float fold=flex*smoothstep(.52,.66,s)*(1.-smoothstep(.74,.86,s))*smoothstep(.034,.060,h);
  up*=1.-leather*fold*valley*.37;
  gRough=mix(gRough,.42,leather*overlay*.34);
  gRelief=leather*(.00115*overlay-.00042*channel-.00032*row.x-.0018*valley*fold);
  gRelief-=.00058*stitch.x;
  // sole
  vec3 b=uS3; float side=edge(h-.0035);
  if(bottom==1) b=mix(b,uS2,edge(.0028-abs(h-.0185))*side);
  if(bottom==2) b=mix(vec3(.36,.165,.055),b,edge(h-.0125));
  if(bottom==3) b=mix(b,uS2,edge(vn3(vRest*330.)-.72)*side);
  if(bottom==4) b=mix(b,uS2,edge(.40-s-(h-.015)*5.)*side);
  if(bottom==5) b*=mix(1.,.50,edge(tri(s*26.)-.62)*side*edge(.024-h)*edge(h-.006));
  // A moulded lip around the foam, with rubber chevrons that
  // continue round the turned-up tip and under the shoe.
  float rise=.011*smoothstep(.84,1.,s)+.005*(1.-smoothstep(.0,.09,s));
  float deck=h-rise;
  float stripe=1.-smoothstep(.0004,.0017,abs(deck-.0205));
  float roll=1.-smoothstep(.0008,.003,abs(deck-.015));
  float rubber=1.-smoothstep(.007,.009,deck);
  float lug=tri((.29*s+abs(w)*.68+deck*.42)/.012);
  float tread=smoothstep(.54,.88,lug)*(1.-smoothstep(.24,.69,fwidth(lug)));
  float groove=1.-smoothstep(.0007,.002,abs(deck-.008));
  b*=1.-detail*(.45*stripe+.56*groove+rubber*(.12+.58*tread)-.13*roll);
  gRelief+=sole*detail*(.00044*roll-.0006*groove-.00042*stripe-.0008*tread*rubber);
  sole*=1.-st; C=mix(up,b*clamp(l*2.1+.1,0.,1.1),sole); gRough=mix(gRough,mix(.86,.64,side),sole); gBump=mix(gBump,1.,sole);
  if(cut==0){
    float rim=lowLine(vRest)-h;
    C*=.52+.48*smoothstep(.0005,.0045,rim);
    gRough=mix(.86,gRough,smoothstep(.003,.007,rim));
  }
 }`;
// The collar of a high-top covers the bottom of the sock.
const HIGH_TOP = `
 void highTop(inout vec3 C){ if(uMake.x<1.5) return; float d=vRest.y-highLine(vRest),a=fwidth(d)*.8+1e-5,k=1.-smoothstep(-a,a,d),rim=smoothstep(-.011-a,-.011+a,d); C=mix(C*(.60+.40*smoothstep(0.,.010,d)),mix(uS1,uS2,rim)*(.88+.12*smoothstep(-.03,-.012,d)),k); }`;
// Tattoos: a sheet of ink (art/ink.js) wrapped round each arm and leg. The middle of the limb runs from shoulder to elbow to wrist, or knee to ankle, and how far round it a place is tells where on the sheet to look. The seam is on the inside. uTat: how dark the ink is, 0 without any
export const TATTOO = `
 uniform sampler2D tTat; uniform float uTat;
 float inkOn(vec3 p){
  if(uTat<=0.) return 0.; bool left=p.x>0.,up=p.y>1.05; vec3 q=vec3(abs(p.x),p.yz),r; vec2 uv; float k;
  if(up){ const vec3 S=vec3(.2335,1.598,-.027),E=vec3(.468,1.372,-.020),H=vec3(.663,1.162,.094),D=vec3(.694,-.704,.153); float t=armT(p); r=q-(t<.323?mix(S,E,t/.323):mix(E,H,(t-.323)/.300)); r-=dot(r,D)*D; uv=vec2(atan(dot(r,vec3(-.106,.108,.977)),dot(r,vec3(.712,.702,0.))),(t+.06)/${(LONG.arm / 100).toFixed(2)}); k=1.-smoothstep(.100,.118,length(r)); }
  else { r=q-mix(vec3(.119,.567,.019),vec3(.128,.110,-.017),(.567-p.y)/.457); uv=vec2(atan(r.z,r.x),(.66-p.y)/${(LONG.leg / 100).toFixed(2)}); k=1.; }
  k*=smoothstep(0.,.01,uv.y)*(1.-smoothstep(.99,1.,uv.y)); if(k<=0.) return 0.;
  uv.x=.5+(left?-1.:1.)*uv.x/6.28318; vec2 dx=dFdx(uv),dy=dFdy(uv); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); /* or there would be a line down the seam */
  uv.x=clamp(uv.x,.004,.996); const vec2 A=vec2(.5,${(SHEET.arm / SHEET.h).toFixed(5)}),L=vec2(.5,${(1 - SHEET.arm / SHEET.h).toFixed(5)}); vec2 z=up?A:L; return k*textureGrad(tTat,vec2(left?0.:.5,up?0.:A.y)+uv*z,dx*z,dy*z).r; }`;
// A barber's cut, worked out from the place on the head (see characters/barber.js). uTrim: 0 for none, 1 for a cut, 2 if the photo also needs hair cleared off the ear, where the skin ends, how far on the hair is at full length, how much lower that is at the back. uEdge: height of the hairline, how far back its corners are, how it curves, how crisp it is. uWave: how strong his waves are, the side of a shaved line, and how much of the photograph's sideburns goes (over 1: they are a thick band, and its soft edge has to go too)
// uBare, uBare2: his skin at the forehead, and in front of the ears, by the temples, at the nape and on the cheek below the ears, to put where the photograph has hair and he has none
export const BARBER = `
 uniform vec4 uTrim,uEdge; uniform vec3 uWave; uniform vec3 uBare,uBare2[5];
 float roundAt(vec3 p){ return atan(abs(p.x),p.z)*57.2958; }
 float hairEdge(vec3 p){ float ax=abs(p.x),a=roundAt(p),t=${FACE.corner.toFixed(1)}+uEdge.y*smoothstep(1.915,1.945,p.y)+7.*(1.-smoothstep(1.922,1.947,p.y))-2.5*(1.-smoothstep(1.900,1.920,p.y))+16.*(1.-smoothstep(1.872,1.905,p.y)); return min(max(p.y-uEdge.x+uEdge.z*ax*ax*400.,(a-t)*.00148),p.y-mix(${FACE.bottom},${FACE.nape},smoothstep(98.,128.,a))); }
 float fadeAt(vec3 p){ return smoothstep(uTrim.y,uTrim.y+uTrim.z,p.y+uTrim.w*smoothstep(82.,150.,roundAt(p))); }
 float onEar(vec3 p){ return smoothstep(.064,.071,abs(p.x))*(1.-smoothstep(.88,1.04,length(vec2(p.z-.008+.2*(p.y-1.845),p.y-1.845)/vec2(.0195,.0325)))); }
 float thick(vec3 p){ return clamp(uWave.z-1.,0.,1.)*smoothstep(1.818,1.845,p.y); } // a band of hair in the photograph, above the stubble it runs into
 float behind(vec3 p){ return smoothstep(76.,96.,roundAt(p)); } // the back of the neck, from behind the ears
 vec3 bareAt(vec3 p){ float a=roundAt(p),t=clamp(uWave.z-1.,0.,1.)*(1.-smoothstep(1.875,1.905,p.y)); return mix(mix(uBare,mix(mix(uBare2[3],uBare2[0],smoothstep(1.816,1.846,p.y)),uBare2[1],smoothstep(1.862,1.886,p.y)),smoothstep(34.-14.*t,52.-22.*t,a)),mix(uBare2[4],uBare2[2],smoothstep(1.735,1.775,p.y)),behind(p)*(1.-smoothstep(1.825,1.89,p.y)))*(1.+(vn3(p*38.)-.5)*.14+(vn3(p*150.)-.5)*.12+(vn3(p*430.)-.5)*.10*vec3(.7,1.,1.1)); }
 // how much hair there is, 0 to 1. fw: the size of a pixel there, in metres
 float barbered(vec3 p,float fw){
  float rough=mix(.0062,.0018,uEdge.w),n=vn3(p*vec3(520.,300.,520.))*.6+vn3(p*vec3(1500.,900.,1500.))*.4,e=hairEdge(p)+(vn3(p*105.)-.5)*mix(.0048,.0020,uEdge.w),k=smoothstep(-.5,.5,(e+(n-.5)*rough)/max(rough*.55,fw))*mix(mix(.30,.62,uEdge.w),1.,smoothstep(-.001,mix(.012,.0065,uEdge.w),e+(n-.5)*.004))*(1.-onEar(p))*fadeAt(p); /* no line is quite straight, and the hair is thinner by its edge */
  // Small groups of shorter hairs let the scalp show through near the line.
  float fringe=(1.-smoothstep(.0,.009,e))*(1.-smoothstep(.0006,.0019,fw));
  k*=1.-fringe*(.12+.35*(1.-n))*(1.-.55*uEdge.w);
  if(uWave.y!=0.){ float d=abs(p.x-uWave.y*(.047-.10*max(0.,.05-p.z)*step(p.z,.05))); float width=mix(.00022,.00105,smoothstep(-.043,.074,p.z)); k*=1.-(.92+.08*n)*smoothstep(width+fw+.00025,width*.4,d)*smoothstep(-.045,-.030,p.z)*smoothstep(1.93,1.94,p.y); }
  return k; }
 // his colour; bleached hair is dark at the sides
 vec3 hairTone(vec3 p){
  if(uInk.w<.5) return uDye.rgb;
  float edge=p.y-.10*p.z+.004*sin(p.z*90.)+.003*sin(p.x*270.+p.z*215.);
  float lock=vn3(p*vec3(560.,245.,410.))-.5;
  return mix(vec3(.020,.013,.009),uDye.rgb*(.80+.65*lock),smoothstep(1.907,1.962,edge+.012*lock));
 }
 // the height of the waves: ripples round the crown, each a little out of line
 float waves(vec3 p){ vec3 c=p-vec3(0.,1.985,-.045); float d=length(c)+(vn3(p*42.)-.5)*.011+(vn3(p*115.)-.5)*.004; return sin(d*560.)*uWave.x*(1.-.55*uInk.w)*smoothstep(.35,.95,fadeAt(p)); }
`;
// The parts of the face that hair grows on, shared by the paint and the bumps. p: lengths in heights of the picture, from the middle of the face. uBeard: moustache, chin, strap and cheeks. uGrow: the seed, how thick, how low on the cheeks
const BEARD = `
 uniform vec4 uBeard; uniform vec3 uGrow;
 float beard(vec2 p){
  if(dot(uBeard,vec4(1.))<.01) return 0.; vec2 s=vec2(uGrow.x),w=p+(vec2(vn(p*16.+s),vn(p*16.+s+9.))-.5)*.030; float a=abs(w.x),y=w.y,x=abs(p.x),o=0.;
  float lips=length((p-vec2(0.,.285))/vec2(.112,p.y>.285?.031:.040)),bare=1.-smoothstep(.55,1.15,length((w-vec2(0.,.222))/vec2(.072,.036))),patch_=1.-smoothstep(.5,1.,length((w-vec2(0.,.232))/vec2(.026,.026)));
  float under=smoothstep(-.012,.045,y-.030-.78*a*a),round_=length((w-vec2(0.,.268))/vec2(.158,.112));
  o=max(o,uBeard.x*smoothstep(.386,.360,y+.9*a*a)*smoothstep(.262,.300,y)*smoothstep(.146,.118,a)*mix(1.,.85,smoothstep(.016,.004,x)*smoothstep(.33,.35,y)));
  o=max(o,uBeard.y*max(smoothstep(1.02,.90,round_)*step(y,.33)*smoothstep(.100,.118,a)*max(uBeard.x,1.-smoothstep(.17,.25,y)),max(smoothstep(1.05,.75,length((w-vec2(0.,.122))/vec2(.142,.118)))*(1.-bare),patch_)));
  { vec2 q=vec2(a,y),u=vec2(.375,.47),v=vec2(.352,.25),t=vec2(.215,.108),z=vec2(0.,.062); vec2 e=v-u,f=t-v,g=z-t; float d=min(length(q-u-e*clamp(dot(q-u,e)/dot(e,e),0.,1.)),min(length(q-v-f*clamp(dot(q-v,f)/dot(f,f),0.,1.)),length(q-t-g*clamp(dot(q-t,g)/dot(g,g),0.,1.)))); o=max(o,uBeard.z*smoothstep(.046,.012,d-.010*smoothstep(.22,.10,y))*mix(1.,.62,smoothstep(.22,.40,y))); }
  { float top=mix(.330,.262,uGrow.z)+smoothstep(.20,.37,a)*.20; o=max(o,uBeard.w*smoothstep(min(.55,top+.057),top-.047,y)*smoothstep(.435,.374,a)*smoothstep(.100,.150,a+smoothstep(.25,.17,y)*.2)*(1.-bare)); }
  return o*smoothstep(.98,1.16,lips)*under*(1.-smoothstep(.41,.45,x)); }`;
const CREASED = `
 ${WOMEN ? `// In close-up coordinates, follow the lower lashes in the
 // photograph. The separate lash mesh supplies the moving hairs.
 float lashPrint(vec2 m){
   float along=(m.x-.141)/.066;
   float line=m.y-.505-.020*along*along;
   return (1.-smoothstep(.78,1.13,abs(along)))
     *smoothstep(-.036,-.022,line)*(1.-smoothstep(-.006,.004,line));
 }` : ''}
 // where age shows: everywhere but on the eyes, the brows, the lips, the nostrils and in the hair. p: as in beard()
 float creased(vec2 p){ vec2 m=vec2(abs(p.x),p.y); return smoothstep(1.,1.35,length((m-vec2(.135,.5265))/vec2(.078,.040)))*smoothstep(.85,1.25,length((m-vec2(.140,.602))/vec2(.120,.036)))*smoothstep(.95,1.2,length((p-vec2(0.,.285))/vec2(.104,.042)))*smoothstep(1.,1.5,length((m-vec2(.030,.392))/vec2(.034,.018)))*smoothstep(.80,.74,p.y)*smoothstep(.34,.28,m.x)*smoothstep(.04,.10,p.y); }
`;
// Where age shows on a face, and where a shaved-off goatee was. All heads share one layout, so the same place on each is the same place on a face. uShave: 1 when he has shaved off the goatee in his picture. part: 1 in the middle of a feature, 0 outside it.
const KIN = `
 uniform sampler2D tMouth; uniform float uShave,uYoung,uContour;
 float part(vec2 u,vec2 c,vec2 r){ vec2 q=pow(abs(u-c)/r,vec2(2.6)); return 1.-smoothstep(.62,1.,pow(q.x+q.y,1./2.6)); }
 // where the picture of somebody without a goatee covers his own
 float chin(vec2 u){ return uShave*part(u,vec2(.4860,.205),vec2(.200,.215)); }
${CREASED}
`;
// One man's face: the picture of his head with his own beard, eyebrows, freckles and moles on it. src/characters/complexion.js says which.
export const PAINT_FRAG = `
 varying vec2 vUv; uniform sampler2D tBase; uniform vec3 uHair,uMarks,uMole[3],uMore; uniform vec4 uArch; uniform float uClean,uDetail; uniform vec2 uStubble; // uClean: 0 if there is a beard in his picture
 ${NOISE}
 ${BEARD}
 ${KIN}
 // low: the picture without anything small
 vec3 low(sampler2D t,vec2 u){ vec2 h=vec2(32./1216.,32./1024.); return (textureLod(t,u+h,6.).rgb+textureLod(t,u-h,6.).rgb+textureLod(t,u+vec2(h.x,-h.y),6.).rgb+textureLod(t,u+vec2(-h.x,h.y),6.).rgb)*.25; }
 // the skin of his own cheeks, with whatever the other man's has where the goatee was
 vec3 cheeks(sampler2D t){ return pow((low(t,vec2(.2748,.43))+low(t,vec2(.6948,.43)))*.5,vec3(1./2.2)); }
 vec3 cheekLight(){ return (low(tBase,vec2(.2748,.43))+low(tBase,vec2(.6948,.43)))*.5; }
 vec3 shaven(vec3 c,vec2 u,float k){ if(k<=0.) return c; vec3 d=(pow(texture2D(tMouth,u).rgb,vec3(1./2.2))+.008)/(cheeks(tMouth)+.008); float g=dot(d,vec3(1./3.)); d=g+(d-g)*.7; return mix(c,pow(max(vec3(0.),cheeks(tBase)*d),vec3(2.2)),k); }
 // how much darker a place is than the skin round it: 1 is the same
 float lit(sampler2D t,vec2 u){ const vec3 L=vec3(.3,.5,.2); return (dot(low(t,u),L)+.004)/(dot(textureLod(t,u,2.).rgb,L)+.004); }
 // which way the beard grows: down the cheeks and chin, and out to the sides over the lip
 float lie(vec2 p){ return sign(p.x)*1.05*smoothstep(.020,.060,abs(p.x))*smoothstep(.300,.325,p.y)*smoothstep(.17,.12,abs(p.x))-p.x*1.1+(vn(p*11.+uGrow.x)-.5)*.9; }
 // short hairs, one in each cell of a grid at most. n: cells to the height, k: share of them that have one
 float hairs(vec2 p,float n,float k,float s){ float way=lie(p),wide=n*.00105; p=p*n+s; vec2 i=floor(p); float o=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float h=h21(c+s); if(h>k) continue; vec2 d=p-c-vec2(h21(c+s+3.1),h21(c+s+7.7)); float a=way+(h21(c+s+5.3)-.5)*mix(1.5,.9,uGrow.y); d=vec2(d.x*cos(a)-d.y*sin(a),d.x*sin(a)+d.y*cos(a)); o=max(o,smoothstep(wide,wide*.25,abs(d.x+d.y*d.y*.25))*smoothstep(mix(.32,.90,uGrow.y),mix(.12,.40,uGrow.y),abs(d.y))*(.55+.45*h21(c+s+2.2))); } return o; }
 void main(){
  vec3 c=texture2D(tBase,vUv).rgb; float his=chin(vUv); c=shaven(c,vUv,his); vec2 p=vec2((vUv.x-.4848)*1.1875,vUv.y),m=vec2(abs(p.x),p.y),s=vec2(uGrow.x);
  float eye=length((m-vec2(.135,.5265))/vec2(.078,.046)),nose=length((m-vec2(.030,.392))/vec2(.034,.018)),lips=length((p-vec2(0.,.285))/vec2(.112,.042)),open=smoothstep(.95,1.15,eye)*smoothstep(.95,1.2,nose);
  // Fill gaps in scanned stubble with the tone of the adjacent jaw.
  // Retain the lip seam, the nostrils and fine pore detail.
  if(uStubble.x>0. && m.x<.20 && p.y<.39){
   float area=smoothstep(.20,.115,m.x)*smoothstep(.39,.345,p.y)*smoothstep(.02,.10,p.y)*smoothstep(.93,1.19,lips);
   vec3 jaw=textureLod(tBase,vec2(.4848+sign(p.x)*.155,.27),4.).rgb;
   vec3 grain=c-textureLod(tBase,vUv,1.65).rgb;
   c=mix(c,max(vec3(.0),.88*jaw+.30*grain),uStubble.x*area);
  }
  // Fade the square ends of the photographed chin strap into the cheek.
  if(uStubble.y>0. && m.x>.18 && m.x<.43 && p.y<.37){
   float edge=smoothstep(.18,.32,m.x)*(1.-smoothstep(.385,.43,m.x))*smoothstep(.135,.32,p.y);
   vec3 cheek=textureLod(tBase,vec2(.4848+sign(p.x)*.255,.31),3.).rgb;
   c=mix(c,cheek*.78,uStubble.y*edge*(1.-smoothstep(.08,.62,c.g/max(.001,cheek.g))));
  }
  // Light diffuses farther through skin in red than in blue. Soften
  // pigment at pore scale, keeping the sharp relief for reflected light.
  {
   vec3 local=textureLod(tBase,vUv,1.8).rgb;
   vec3 delta=clamp(local-c,-.24*c,.24*c);
   c+=delta*(vec3(.75,.51,.38)-.48*uDetail)*open*(1.-his);
  }
  // Soften lines on younger faces, leaving some of the scan's middle frequencies
  // around the cheeks. Flattening those too erases the shape below the lid.
  { float calm=uYoung*creased(p); if(calm>0.){ float l=lit(tBase,vUv); c*=pow(clamp(l,.72,1.5),calm*(l>1.?.60:.32)); } }
  ${WOMEN ? `// Separate the baked cheek and under-eye shadows from skin detail.
  // Balance just the lower frequencies against the player's own cheeks.
  // The fine residual still carries pores, freckles and the lip texture.
  if(uContour>.5 && p.y<.79 && m.x<.36){
    float calm=uYoung*creased(p);
    vec3 base=textureLod(tBase,vUv,3.1).rgb;
    vec3 broad=textureLod(tBase,vUv,5.3).rgb;
    vec3 target=mix(broad,cheekLight(),.52);
    vec3 gain=clamp((target+.012)/(base+.012),vec3(.72),vec3(1.65));
    c*=1.+.80*calm*(gain-1.);
    // Retain the roll of the lips while taking the white streaks
    // left by the original lamp out of the lower lip.
    float lip=(1.-smoothstep(.76,1.,lips))*smoothstep(.004,.012,abs(p.y-.285));
    c+=lip*.53*(base-textureLod(tBase,vUv,.8).rgb);
  }` : ''}
  // the scans have a dark smudge under each corner of the mouth, which makes every face look sour
  { vec2 q=(m-vec2(.108,.276))/vec2(.034,.026); float k=exp(-dot(q,q)); if(k>.02){ const vec3 L=vec3(.3,.5,.2); vec3 w=cheekLight(); float l=lit(tBase,vUv); c*=pow(clamp(l,1.,1.6),.75*k); c=mix(c,w*dot(c,L)/dot(w,L),.6*k*smoothstep(1.,1.15,lips)); } } // in the color of the cheeks, or an orange speck is left
  // the photographs have shadows in them, in the hollows of the eyes, under the nose and under the lip. The game casts its own, so there the skin is made as light as that of the cheeks
  { float gap=length((m-vec2(.130,.528))/vec2(.060,.027)),inner=exp(-dot((m-vec2(.066,.522))/vec2(.034,.046),(m-vec2(.066,.522))/vec2(.034,.046))),lid=smoothstep(2.5,1.5,gap),lip=exp(-dot((p-vec2(0.,.352))/vec2(.085,.024),(p-vec2(0.,.352))/vec2(.085,.024))),under=exp(-dot((p-vec2(0.,.228))/vec2(.080,.022),(p-vec2(0.,.228))/vec2(.080,.022)));
   float k=max(max(inner,lid*.85)*.80*smoothstep(.95,1.25,gap)*smoothstep(.605,.575,p.y),max(lip*.7*smoothstep(1.,1.2,lips),under*.75*smoothstep(.90,1.08,lips))*uClean*smoothstep(1.,1.25,nose)); if(k>.01){ vec2 h=vec2(3./1216.,3./1024.); vec3 l=(textureLod(tBase,vUv+h,2.8).rgb+textureLod(tBase,vUv-h,2.8).rgb+textureLod(tBase,vUv+vec2(h.x,-h.y),2.8).rgb+textureLod(tBase,vUv+vec2(-h.x,h.y),2.8).rgb)*.25,w=(low(tBase,vec2(.2748,.43))+low(tBase,vec2(.6948,.43)))*.5; const vec3 L=vec3(.3,.5,.2); c*=pow(clamp((dot(w,L)+.003)/(dot(l,L)+.003),1.,1.9),k); c=mix(c,w*dot(c,L)/dot(w,L),.65*k); } } // the light by itself, and then the color: channel by channel it left an orange ring round the eyes
  // eyebrows: more or less of what sets them off from the skin round them
  float brow=smoothstep(1.,.55,length((m-vec2(.140,.602))/vec2(.120,.050)))*smoothstep(1.15,1.35,eye); if(brow>0.){ vec2 o=vec2(.9696-vUv.x,vUv.y); vec3 w=texture2D(tBase,vUv+vec2(0.,.055)).rgb*.5+texture2D(tBase,vUv+vec2(0.,.075),2.).rgb*.5,v=texture2D(tBase,o+vec2(0.,.055),2.).rgb*.5+texture2D(tBase,o+vec2(0.,.075),2.).rgb*.5; w=mix(w,v,smoothstep(.85,.65,(w.g+.002)/(v.g+.002))); /* over one eye there may hang a curl */ vec3 f=min(vec3(1.),(c+.002)/(w+.002)); c=mix(c,c*pow(f,vec3(uMarks.x-1.)),brow);
   // and in the colour of his hair: they came with the photograph, in which his hair may be another
   if(uArch.w>0.){ const vec3 L=vec3(.3,.5,.2); float g=dot(w,L),d=clamp((1.-dot(c,L)/max(g,.002))*1.15,0.,1.),hair=clamp(dot(c,L)/max(dot(textureLod(tBase,vUv,3.2).rgb,L),.002),.55,1.9); /* the single hairs of the picture, or it is a flat patch */ c=mix(c,mix(w,uArch.rgb*hair,d*.82),brow*uArch.w); } }
  float cheek=exp(-dot((m-vec2(.19,.40))/vec2(.10,.09),(m-vec2(.19,.40))/vec2(.10,.09))),tip=exp(-dot((p-vec2(0.,.44))/vec2(.06,.06),(p-vec2(0.,.44))/vec2(.06,.06)));
  c*=mix(vec3(1.),vec3(1.06,.84,.84),uMarks.y*max(cheek,tip*.7)*(.6+.4*vn(p*24.+s))*open);
  if(uMarks.z>.01){ float k=max(exp(-dot((m-vec2(.13,.44))/vec2(.15,.085),(m-vec2(.13,.44))/vec2(.15,.085))),.30*smoothstep(.62,.70,p.y)*smoothstep(.80,.72,p.y))*smoothstep(1.15,1.4,eye)*smoothstep(1.1,1.4,nose)*(1.-smoothstep(.26,.34,m.x)),o=0.; for(int l=0;l<2;l++){ vec2 g=p*(l==0?96.:150.)+s*float(l+1),i=floor(g); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 q=i+vec2(x,y); float h=h21(q+s); if(h>uMarks.z*k*.75) continue; o=max(o,(1.-smoothstep(.05,.24+.20*h21(q+4.4)*h21(q+8.8),length(g-q-vec2(h21(q+1.3),h21(q+2.6)))))*(.4+.6*h21(q+6.1))); } } c*=mix(vec3(1.),vec3(.80,.66,.56),o*.80); }
  for(int i=0;i<3;i++) if(uMole[i].z>0.){ float d=length((p-uMole[i].xy)*vec2(1.,1.12))+(vn(p*260.)-.5)*.0010; c*=mix(vec3(1.),vec3(.52,.38,.33),(1.-smoothstep(uMole[i].z*.45,uMole[i].z,d))*open*smoothstep(1.,1.2,lips)); }
  // under the eyes, the colour of the lips, and patches of more and less pigment
  { vec2 u=(m-vec2(.130,.462))/vec2(.082,.030); c*=mix(vec3(1.),vec3(.74,.68,.72),uMore.y*exp(-dot(u,u))*smoothstep(.95,1.2,eye)); }
  ${WOMEN ? `// The source lighting left a shadow below each eye and
  // a bright patch below the mouth. The new cheek and chin surfaces
  // receive those shadows in the arena. Retain the fine skin texture.
  {
    vec2 lid=(m-vec2(.130,.458))/vec2(.107,.059);
    vec2 chin=(m-vec2(.0,.212))/vec2(.093,.046);
    float rim=exp(-dot(lid,lid))*smoothstep(.65,1.06,eye)*smoothstep(.012,.06,m.x);
    float pad=exp(-dot(chin,chin))*smoothstep(1.,1.32,lips);
    // The eye donor may include lower lashes in the colour map.
    // Soften their dark strokes where the actual hairs grow. Preserve
    // the margin and the wet highlight right against the eyeball.
    float along=(m.x-.141)/.066;
    float fringe=lashPrint(m);
    if(fringe>.001){
      vec3 skin=textureLod(tBase,vUv-vec2(.0,.024),2.4).rgb;
      c+=.64*fringe*max(skin-c,vec3(0.));
    }
    // The fold is highest above the pupil. Its lower edge catches
    // light while the tucked part stays sheltered, also during a blink.
    float width=1.-smoothstep(.56,1.07,abs(along));
    float arc=m.y-.566+.023*along*along+.003*along+.003*(vn(s+4.)-.5);
    float crease=exp(-arc*arc/.000016);
    float roll=exp(-(arc+.006)*(arc+.006)/.000018);
    c*=1.+width*(vec3(.078,.069,.061)*roll-vec3(.19,.24,.23)*crease);
    if(rim+pad>.014){
      vec3 cheek=max(cheekLight(),vec3(.003));
      vec3 patchTone=max(textureLod(tBase,vUv,4.2).rgb,vec3(.003));
      vec3 ratio=cheek/patchTone;
      // Correct the broad colour cast while leaving the lid edge dark.
      c*=1.+rim*(vec3(.034,.131,.151)+.52*clamp(ratio-1.,vec3(-.22),vec3(.68)))
            +.52*pad*clamp(ratio-1.,vec3(-.40),vec3(0.));
    }
  }` : ''}
  // Keep the thin, slightly red skin around the lids after removing the
  // shadow in the scan. The lower lid rolls out into a cooler hollow.
  {
   vec2 q=(m-vec2(.132,.524))/vec2(.078,.041);
   float inner=length(q)-.88,outer=length(q)-1.47;
   float rim=exp(-7.*inner*inner)*(1.-smoothstep(.55,1.28,q.y));
   float trough=exp(-5.*outer*outer)*(1.-smoothstep(-.92,-.36,q.y));
   c*=1.-rim*${WOMEN ? 'vec3(.05,.09,.08)' : 'vec3(.09,.24,.21)'}
         -trough*${WOMEN ? 'vec3(.011,.015,.009)' : 'vec3(.10,.12,.08)'};
  }
  // lips. In the photographs the upper one lies in its own shadow, and the game shades it once more; and both are mauve, or on some men as red as lipstick. So the upper one gets most of its light back, and the color stays near that of his cheeks, with a little more red
  { float in_=smoothstep(1.,.84,lips),rim=smoothstep(1.45,1.05,lips)*smoothstep(1.,1.25,nose); if(rim>0.){ const vec3 L=vec3(.3,.5,.2); vec3 w=cheekLight(),l=(textureLod(tBase,vUv+vec2(.010,0.),3.6).rgb+textureLod(tBase,vUv-vec2(.010,0.),3.6).rgb)*.5; float W=dot(w,L),pale=smoothstep(.10,.34,W),top=smoothstep(.280,.296,p.y+p.x*p.x*.4);
    c*=mix(1.,pow(clamp(mix(.56,.66,top)*W/(dot(l,L)+.002),1.,1.75),.80),in_*top); float g=dot(c,L); vec2 q=vec2(l.r/w.r,l.b/w.b)*w.g/max(l.g,.001),to=vec2(clamp(q.x,1.+.17*pale,mix(1.12,1.42,pale)),min(q.y,1.03)); c*=mix(vec3(1.),vec3(mix(1.,to.x/q.x,in_),1.,to.y/q.y),rim*.85); c*=g/max(dot(c,L),1e-4); } } // the blue goes from a little way round them too, where the picture has a mauve edge
  // A little more blood shows through the thin lower lip. Taper across
  // the corners and keep the upper lip a shade darker than the lower one.
  float lipMask=1.-smoothstep(.68,1.08,lips);
  float upper=smoothstep(.278,.30,p.y+p.x*p.x*.4);
  c*=mix(vec3(1.),mix(${WOMEN ? 'vec3(1.01,.94,.94),vec3(.90,.81,.80)' : 'vec3(1.06,.86,.87),vec3(.95,.78,.78)'},upper),lipMask);
  c*=mix(vec3(1.),uMore.x>0.?vec3(1.12,.99,.98):vec3(.88,.79,.80),abs(uMore.x)*.75*smoothstep(1.02,.86,lips));
  { float a=vn(p*7.+s)*.5+vn(p*17.+s+5.)*.3+vn(p*43.+s+9.)*.2-.5,h=vn(p*12.+s+31.)*.6+vn(p*33.+s+3.)*.4-.5; c*=1.+uMore.z*open*(a*vec3(.20,.28,.32)+h*vec3(.02,-.12,-.09)); }
  // Fine differences in pigment and blood flow, fixed to the face. Keep
  // them off the eyes, nostrils, lips and scalp. The beard goes on last.
  if(uDetail>0.){
   float skin=open*smoothstep(.95,1.2,lips)*(1.-smoothstep(.27,.36,m.x))
             *smoothstep(.10,.21,p.y)*(1.-smoothstep(.71,.79,p.y));
   float pigment=.6*vn(p*84.+s)+.4*vn(p*182.+s)-.5;
   float warmth=.65*vn(p*32.+s)+.35*vn(p*73.+s)-.5;
   float flush=max(cheek,tip)*(.56+warmth);
   c*=1.+skin*uDetail*(pigment*vec3(.16,.21,.25)
       +warmth*vec3(.14,-.16,-.10)+flush*vec3(.06,-.14,-.12));
   vec2 bag=(m-vec2(.135,.464))/vec2(.076,.024);
   c*=1.-vec3(.10,.13,.11)*uDetail*(1.-.84*uYoung)*exp(-dot(bag,bag));
  }
  float b=beard(p); if(b>.004){ float t=uGrow.y,edge=b*mix(.55,1.,vn(p*44.+s)*.6+vn(p*13.+s)*.4+.2),h=max(max(hairs(p,118.,edge*mix(.45,.95,t),uGrow.x),hairs(p,97.,edge*mix(.30,.95,t),uGrow.x+37.)),max(hairs(p,150.,edge*mix(.50,.95,t),uGrow.x+11.),max(hairs(p,82.,edge*mix(.0,.90,t),uGrow.x+23.),hairs(p,131.,edge*mix(.40,.95,t),uGrow.x+53.))));
   float shade=smoothstep(.15,.95,edge)*mix(.14,.62,t)*mix(1.,.50,smoothstep(.03,.14,dot(uHair,vec3(.3,.5,.2)))); /* fair hair lets the skin through */ c=mix(c,uHair+c*.06,clamp(1.-(1.-shade)*(1.-h*mix(.62,.85,t)*smoothstep(.0,.25,edge)),0.,.94)*open); c+=uHair*h*shade*.8*h21(floor(p*300.)); }
  // Bake dry roughness into the unused alpha of the colour sheet. The red,
  // green and blue channels use sRGB, alpha stays linear through the mip chain.
  // The nose and centre of the brow are oilier than the cheek and beard.
  vec2 browZone=(p-vec2(0.,.67))/vec2(.155,.10);
  vec2 bridge=(p-vec2(0.,.468))/vec2(.057,.125);
  vec2 underEye=(m-vec2(.132,.465))/vec2(.089,.046);
  float oil=max(exp(-dot(browZone,browZone)),exp(-dot(bridge,bridge)));
  float rough=.53-.092*oil+.058*exp(-dot(underEye,underEye))+.035*cheek;
  rough+=.045*(vn(p*56.+s)-.5)+.065*(vn(p*280.+s)-.5);
  // Keep the wettest part of the lip in the centre. A single value all
  // the way to both corners draws a white line across thin mouths.
  rough=mix(rough,.43+.09*smoothstep(.023,.093,m.x)+.04*max(0.,-uMore.x),lipMask);
  rough=mix(rough,.72,max(brow,b*mix(.45,1.,uGrow.y)));
  gl_FragColor=vec4(c,rough); }`;
// One man's skin: the bumps (red, green) and shine (blue) of his head with his own marks pressed in. Lengths are in heights of the picture, measured from the middle of the face. src/characters/complexion.js says how much of each he has.
export const SKIN_FRAG = `
 varying vec2 vUv; uniform sampler2D tBase; uniform float uSeed,uOil; uniform vec2 uGain,uSpots; uniform vec3 uPore,uBrow,uFace; uniform vec4 uScar;
 ${NOISE}
 ${BEARD}
 ${KIN}
 vec3 base(vec2 u,float lod){ vec3 c=textureLod(tBase,u,lod).xyz; float k=chin(u); if(k>0.) c=mix(c,textureLod(tMouth,u,lod).xyz,k); return c; }
 float blob(vec2 p,vec2 c,vec2 r){ p=(p-c)/r; return exp(-dot(p,p)); }
 // a groove from a to b that thins out towards its ends
 float groove(vec2 p,vec2 a,vec2 b,float w){ vec2 d=b-a; float t=dot(p-a,d)/dot(d,d),k=clamp(t,0.,1.),l=length(p-a-d*k)/w; return exp(-l*l)*smoothstep(-.02,.30,t)*smoothstep(1.02,.70,t); }
 // a dent in some of the cells of a grid, no two alike. n: cells to the height, k: share of them that have one, r: size
 float dents(vec2 p,float n,float k,float r,float s){ p=p*n+s; vec2 i=floor(p); float o=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float h=h21(c+s); if(h>k) continue; vec2 d=p-c-vec2(h21(c+s+3.1),h21(c+s+7.7)); float q=r*(.55+.9*h21(c+s+5.3)); o=max(o,(1.-smoothstep(.15,1.,length(d*vec2(1.,.8+.4*h21(c+s+1.9)))/q))*(.45+.55*h21(c+s+9.4))); } return o; }
 float height(vec2 p){
  vec2 s=vec2(uSeed),w=p+(vec2(vn(p*22.+s),vn(p*22.+s+31.))-.5)*.014+(vec2(vn(p*70.+s),vn(p*70.+s+17.))-.5)*.0014,m=vec2(abs(p.x),p.y),q=vec2(abs(w.x),w.y); float h=0.,side=p.x<0.?0.:1.;
  float cheek=blob(m,vec2(.17,.40),vec2(.12,.13)),jaw=blob(m,vec2(.19,.20),vec2(.20,.13));
  // pores: widest beside the nose, fine on the forehead
  h-=dents(p,uPore.y,.85,.46,uSeed)*uPore.x*(.35+.9*blob(m,vec2(.07,.42),vec2(.10,.11))+.5*cheek+.25*blob(p,vec2(0.,.70),vec2(.2,.08)))*.00031;
  h+=((vn(p*17.+s)-.5)*.0048+(vn(p*41.+s)-.5)*.0020)*uPore.z*(.35+.65*cheek+.4*blob(p,vec2(0.,.70),vec2(.2,.08)));
  // across the forehead, broken up differently on every line
  for(int i=0;i<5;i++){ float f=float(i); if(f>=uBrow.y) break; float y=.652+uBrow.z*(f+.35*h11(uSeed+f))+.10*p.x*p.x+(vn(vec2(p.x*11.+uSeed,f*3.1))-.5)*.012,l=(w.y+(p.y-w.y)*.6-y)/.0046,n=vn(vec2(p.x*9.+uSeed*3.,f*7.3+uSeed)); h-=exp(-l*l)*uBrow.x*smoothstep(.22,.58,n)*(1.-smoothstep(.10,.21,m.x))*(1.-.12*f)*.0017; }
  // between the eyebrows, seldom the same on both sides
  h-=groove(q,vec2(.020,.555),vec2(.026,.632),.0045)*uFace.x*mix(.45,1.,h11(uSeed+side*5.))*.0032;
  // out from the corners of the eyes and under them
  for(int i=0;i<4;i++){ float a=-.62+.36*float(i)+.16*h11(uSeed+float(i)+side*9.); vec2 d=vec2(cos(a),sin(a)); h-=groove(q,vec2(.200,.520)+d*.010,vec2(.200,.520)+d*(.045+.03*h11(uSeed*2.+float(i)+side*4.)),.0034)*uFace.y*.0012; }
  { vec2 e=(q-vec2(.135,.530))/vec2(.088,.072); float l=(length(e)-1.)*.075/.0050; h-=exp(-l*l)*smoothstep(-.35,-.75,e.y)*smoothstep(.95,.35,abs(e.x+.1))*uFace.y*.0018; }
  // from the nose to the corners of the mouth
  h-=(groove(q,vec2(.066,.425),vec2(.122,.335),.0080)+groove(q,vec2(.104,.372),vec2(.136,.262),.0075))*uFace.z*mix(.7,1.,h11(uSeed+side*2.))*.0032;
  h-=dents(p,30.,.42*uSpots.x,.30,uSeed+40.)*cheek*.0021*step(.01,uSpots.x);
  h+=dents(p,60.,.30*uSpots.y,.32,uSeed+70.)*jaw*.0012*step(.01,uSpots.y);
  if(uScar.w>0.){ vec2 d=vec2(cos(uScar.z),sin(uScar.z))*uScar.w*.5; h+=(groove(w,uScar.xy-d,uScar.xy+d,.0085)*.55-groove(w,uScar.xy-d,uScar.xy+d,.0042))*.0036; }
  return h; }
 // the bumps without anything small
 vec3 broad(vec2 u){ vec2 h=vec2(21./1216.,21./1024.); return (base(u+h,5.)+base(u-h,5.)+base(u+vec2(h.x,-h.y),5.)+base(u+vec2(-h.x,h.y),5.))*.25; }
 void main(){
  vec3 b=base(vUv,0.); vec2 p=vec2((vUv.x-.4848)*1.1875,vUv.y),a=vec2(abs(p.x),p.y),e=vec2(.0010,0.); float calm=uYoung*creased(p);
  // a young man keeps the pores of the scan and the shape of its face, and loses what lies between: wrinkles, bags and folds
  if(calm>0.){ vec3 m=base(vUv,2.),l=broad(vUv); b=(b-m)*(1.-.12*calm)+(m-l)*(1.-.40*calm)+mix(l,vec3(.5,.5,l.z),.16*calm); }
  float bare=smoothstep(.10,.24,base(vUv,4.).b),eye=length((a-vec2(.135,.5265))/vec2(.078,.046)),lips=length((p-vec2(0.,.285))/vec2(.108,.050)),nose=length((a-vec2(.030,.392))/vec2(.034,.018)); vec2 c=smoothstep(vec2(0.),vec2(.06),vUv)*smoothstep(vec2(0.),vec2(.06),1.-vUv);
  float k=mix(.25,1.,bare)*smoothstep(.92,1.12,eye)*smoothstep(.95,1.2,lips)*smoothstep(.9,1.2,nose)*(1.-smoothstep(.36,.44,a.x))*c.x*c.y;
  vec2 n=(b.xy*2.-1.)*uGain.x; float cave=0.; if(k>.001){ float r=height(p+e),q=height(p-e),u=height(p+e.yx),d=height(p-e.yx); n-=vec2(r-q,u-d)/(2.*e.x)*k; cave+=(4.*height(p)-r-q-u-d)/e.x*.38*k; }
  // how far each place lies in a hollow (dark) or on a ridge, from how the bumps lean apart round it: pores, then wrinkles, then the folds of the face
  { vec2 o=1./vec2(textureSize(tBase,0)); for(int i=0;i<3;i++){ float w=i==0?1.5:i==1?5.:14.,lod=float(i)*1.6; vec2 x=vec2(o.x*w,0.),y=vec2(0.,o.y*w); cave+=(base(vUv+x,lod).x-base(vUv-x,lod).x+base(vUv+y,lod).y-base(vUv-y,lod).y)*(i==0?.29*(1.-.32*calm):(i==1?.60:.75)*(1.-.54*calm))*uGain.x; } }
  // the bumps make far too much of the groove over the lip, its rim and the line between the lips: a black dot, a white blotch and a black slot. The mouth has its light from its shape and its picture
  { float near=smoothstep(1.35,.80,length((p-vec2(0.,.312))/vec2(.150,.085))),d=p.y-.2855+p.x*p.x*.4; cave=mix(cave,cave*.45/(1.+abs(cave)*4.),near); cave-=.12*exp(-pow(d/.0045,2.))*smoothstep(.108,.070,a.x); }
  ${WOMEN ? `// The same lash strokes are present in the relief map.
  // Suppress their highlights outside the moving rim.
  float fringe=lashPrint(a);
  n*=1.-.55*fringe;
  cave*=1.-.62*fringe;` : ''}
  float l=length(n); if(l>.96) n*=.96/l;
  float g=beard(p)*mix(.25,1.,uGrow.y); n+=(vec2(vn(p*vec2(310.,120.)+uSeed),vn(p*vec2(300.,130.)+uSeed+50.))-.5)*.75*g; float oil=max(max(blob(p,vec2(0.,.70),vec2(.17,.075)),blob(p,vec2(0.,.47),vec2(.050,.10))*.45),max(.75*blob(a,vec2(.175,.455),vec2(.070,.036)),.9*blob(p,vec2(0.,.262),vec2(.075,.018)))); gl_FragColor=vec4(clamp(n,-.96,.96)*.5+.5,b.b*mix(1.,uGain.y,k)*(1.+(1.3*oil-.15)*uOil)*(1.-.65*blob(a,vec2(.140,.602),vec2(.105,.034)))*(1.-.70*blob(p,vec2(0.,.326),vec2(.080,.020)))*(1.-max(.62*g,.80*blob(p,vec2(0.,.334),vec2(.080,.024))*uBeard.x*(.4+.6*uGrow.y))),clamp(cave+.5,0.,1.)); }`; // hair is rough and doesn't shine
// Sitting down. uSeat: the middle of the chair (x), the top of its cushion (y), and how far he is in it (z, 0 to 1). The chairs face -x. Shorts gather under the thigh, and nothing sinks into the cushion or hangs far over its edge.
const SEAT_PARS = 'uniform vec3 uSeat;', SEATED = `if(uSeat.z>0.){ float f=uSeat.x-transformed.x; transformed.y=mix(transformed.y,max(transformed.y,uSeat.y+.003-.035*smoothstep(.20,.30,f)),uSeat.z*(1.-smoothstep(.42,.50,f))*smoothstep(.57,.61,position.y)); }`;
// The tape along a neck, armhole or hem rolls over at the edge, with a
// recessed line of stitching just inside it. vEdge is in metres, independent
// of the way a kit is laid out on the texture. Fade subpixel relief away.
const BINDING = `
  {
    vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
    vec3 across=cross(dy,normal)*dFdx(vEdge)+cross(normal,dx)*dFdy(vEdge);
    across*=sign(dot(dx,cross(dy,normal)))*inversesqrt(max(dot(across,across),1e-24));
    float fw=fwidth(vEdge), roll=1.-smoothstep(.001,.006,fw);
    float stitch=1.-smoothstep(.0004,.0022,fw);
    float seam=vEdge-uTrW-.005, thread=(seam+.0026)/.0008;
    float lip=exp(-seam*seam/5.e-6), groove=exp(-thread*thread);
    float slope=.32*lip-.38*exp(-vEdge*vEdge/6.e-6);
    normal=normalize(normal+across*(roll*slope-stitch*.55*thread*groove));
    diffuseColor.rgb*=1.-.20*roll*smoothstep(0.,.002,seam)*lip-.30*stitch*groove;
    roughnessFactor-=.09*roll*(1.-smoothstep(-.002,.001,seam));
  }`;
// Expression weights follow EX in animation/face.js. The lid and its lashes must
// agree at both ends of a blink, even when one side closes a little sooner.
const LID = `${WOMEN ? 'uniform vec2 uClosure;' : ''}
float lidWeight(float w,float side){
  float travel=w+.12*sign(side)*w*(1.-w);
  ${WOMEN ? 'travel+=smoothstep(.63,1.,w)*(side>0.?uClosure.x:uClosure.y);' : ''}
  return travel;
}`;
const CREASES = `
varying vec4 vExpression; // brow, smile, effort, focus
float furrow(float d){ return exp(-d*d); }
// Millimetres in the undeformed head. Each fold travels with its patch of skin.
float folds(vec3 p){
  float x=abs(p.x),y=p.y-1874.,j=vn(p.xy*.12)-.5;
  vec4 w=clamp(vExpression,0.,1.);
  float arch=y+.003*x*x+1.2*j;
  float brow=(furrow((arch-31.)/1.0)+.65*furrow((arch-39.)/1.2)+.38*furrow((arch-46.)/1.1))
             *(1.-smoothstep(16.,52.,x))*w.x;
  float frown=furrow((x-5.-.16*y+j)/1.25)*furrow((y-16.)/11.)*max(w.w,w.z);
  float corner=x-48.,fan=y+2.+j;
  float eyes=smoothstep(0.,6.,corner)*(1.-smoothstep(7.,21.,corner))
            *(furrow((fan+.45*corner)/.95)+.75*furrow(fan)+.5*furrow(fan-.32*corner));
  float nose=furrow((y+19.+.45*(x-14.)+j)/1.3)*furrow((x-15.)/7.)*w.z;
  float cheek=furrow((x-21.+.48*(y+40.)+.006*(y+40.)*(y+40.)+j)/2.)*furrow((y+52.)/17.);
  return (.60*brow+.78*frown+.55*eyes*max(w.y,w.z)+.65*nose+cheek*max(w.y,w.z))*(.90+.2*j);
}`;
const RELIEF = `
if(uFine>.5 && uFace>0.){
  float detail=1.-smoothstep(.00065,.0025,length(fwidth(vRest)));
  float depth=0.;
  if(detail>0. && vRest.z>.04 && gK>0.)
    depth=folds(vRest*1000.)*(1.-.59*uContour*uYoung)*detail*gK*(1.-hairy)*smoothstep(.04,.075,vRest.z);
  // A shallow depression changes both the highlight and the light in its hollow.
  // Take derivatives outside the per-pixel branch at the edge of the face.
  vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
  vec3 a=cross(py,normal),b=cross(normal,px);
  float det=dot(px,a);
  normal=normalize(normal+.00028*(a*dFdx(depth)+b*dFdy(depth))*sign(det)/max(abs(det),1e-10));
  gCave=max(0.,gCave-.17*depth);
  float wings=1.-smoothstep(.004,.011,length(vec2(abs(vRest.x)-.014,vRest.y-1.835)));
  float lips=1.-smoothstep(.65,1.1,length((vRest.xy-vec2(0.,1.805))/vec2(.027,.011)));
  float thin=gK*max(wings,.7*lips);
  gThin=max(gThin,thin);
  gTransmission=max(gTransmission,.42*thin);
}`;
export function patchSurface(m, kind, u) {
  const CL0 = u.CL0, head = kind === 'head', uni = kind === 'uniform'; delete u.CL0; if (head) kind = 'skin';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    // Whatever is pushed out or in along the surface below goes by `normal`, not objectNormal: by begin_vertex that one has been turned with the player.
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${uni || kind === 'skin' ? SEAT_PARS : ''} attribute float aAO; uniform float uFat; varying float vAO; varying vec3 vRest; ${kind === 'skin' ? WEAR : ''} ${kind === 'skin' && !head ? CUFF + 'attribute float aUn,aJoin; varying float vJoin;' : ''} ${head ? 'attribute vec3 aSkull; uniform sampler2D tEx; uniform int uEx,uExGap; varying float vOpen; varying vec4 vExpression;' + LID : ''} ${uni ? 'varying float vFold;' : ''} ${kind === 'uniform' ? 'attribute float aEdge; varying float vEdge; uniform float uCut,uTrW;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAO=aAO; ${kind === 'skin' && !head ? 'vAO=mix(vAO,max(vAO,.95),saturate(vTight*1.5)*smoothstep(.165,.215,abs(position.x))); /* the shade on the inside of the arm belongs to one that hangs by his side */' : ''} vRest=position${head ? '-aSkull /* where it is on every head, whatever the shape of this one */' : ''}; transformed+=normal*uFat*(1.-smoothstep(1.50,1.66,position.y)); ${kind === 'uniform' ? 'vEdge=aEdge*.08; if(uCut==0.&&uSeat.z>0.){ float z=min(position.z,-.015); float k=uSeat.z*smoothstep(.98,.82,position.y); transformed.z+=(-.015-z)*.66*k; float x=abs(position.x); transformed.x+=sign(position.x)*max(0.,.10-x)*.35*k*smoothstep(.004,.02,x)*smoothstep(.82,.76,position.y); } transformed+=normal*(.0028+(aEdge>.99&&uCut==0.?.002*smoothstep(.925,.95,uv.y):0.)-(uCut<0.?.0046*smoothstep(1.45,1.52,position.y)*(1.-smoothstep(.0,.011,vEdge)):0.)); /* the hem of the armholes and collar rolls in to the skin */' : ''}`);
    if (head) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 exP=vec3(0.); vOpen=0.; vExpression=vec4(0.); if(uEx>0&&position.y>1.60&&position.z>.0){
        int bw=textureSize(boneTexture,0).x, width=textureSize(tEx,0).x;
        int id=gl_VertexID>=3*width?gl_VertexID-uExGap:gl_VertexID;
        ivec2 base=ivec2(id%width,id/width);
        // Four consecutive expressions share a texel. Keep their original summation order.
        vec4 weights;
        for(int i=0;i<uEx;i++){
          if(i%4==0){
            int j=${CL0 - 4}+i/4;
            weights=texelFetch(boneTexture,ivec2(j%bw,j/bw),0);
          }
          float w=weights[i%4];
          if(abs(w)<=.004) continue;
          if(i==0) w=lidWeight(w,position.x);
          if(i==5) vExpression.x=w;
          if(i==2) vExpression.y=w;
          if(i==3) vExpression.z=w;
          if(i==6) vExpression.w=w;
          vOpen+=w*(i==1?3.:i==2?.8:i==3?.8:i==8?.7:0.);
          ivec2 q=base+ivec2(0,i*6);
          exP+=w*texelFetch(tEx,q,0).xyz;
          objectNormal+=w*texelFetch(tEx,q+ivec2(0,3),0).xyz;
        }
        objectNormal=normalize(objectNormal); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed+=exP;`);
    if (kind === 'skin' && !head || kind === 'cloth' || uni) s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + MUSCLE + 'attribute vec3 aPumpN,aFlexN;' + (kind === 'skin' ? ' varying float vTight,vBend;' : ''))
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 load=loading(boneTexture,${CL0});
      objectNormal=normalize(objectNormal+aPumpN*load.x+aFlexN*load.y);
      ${kind === 'skin' ? 'vTight=position.y>1.05?load.z:0.; vBend=position.y>1.05?saturate(load.x):0.;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed+=contraction(load);`);
    if (kind === 'skin' && !head) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { transformed-=normal*mix(.007,.0025,smoothstep(1.52,1.57,position.y))*aUn;
        ${PRESS} }`)
      // skin under the uniform sits a little deeper than it really is, so it never shows through moving cloth. Hardly at all on the shoulders, where the straps lie close: the far strap would show through
      .replace('#include <project_vertex>', `#include <project_vertex>
      { float k=aUn; vJoin=aJoin; float k0=smoothstep(.585,.66,position.y-${HEM_LIFT})*(1.-smoothstep(1.34,1.43,position.y))*(1.-smoothstep(.235,.325,abs(position.x))); k=max(k,k0*(1.-smoothstep(1.20,1.30,position.y))); vec4 q=projectionMatrix*(mvPosition-vec4(0.,0.,mix(.045,.014,smoothstep(1.50,1.58,position.y))*k,0.)); gl_Position.z=q.z/q.w*gl_Position.w; }`);
    if (kind === 'skin' && !head) s.vertexShader = s.vertexShader
      .replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + SUPPORT)
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + BEND(CL0));
    if (uni || kind === 'skin' && !head) s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
      ${SEATED}`);
    if (kind === 'shoe') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SHOE).replace('#include <begin_vertex>', `#include <begin_vertex>
      if(uv.x>2. && uMake.x<.5) transformed.y+=min(0.,lowLine(position)-(uv.x-2.));
    `).replace('#include <skinning_vertex>', `#include <skinning_vertex>
      // Compress the foam above the tread only while this part of the sole is planted.
      float foam=smoothstep(.003,.018,position.y)*(1.-smoothstep(.023,.056,position.y));
      float planted=1.-smoothstep(.016,.048,transformed.y-position.y);
      transformed.y-=foam*planted*.0019;
    `);
    if (kind === 'cloth') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SHOE + SOCK + 'uniform float uCut;').replace('#include <begin_vertex>', `#include <begin_vertex>
      if(uMake.x>1.5) transformed+=normal*.0065*(1.-smoothstep(-.004,.022,position.y-highLine(position)));
      ${GATHER}`);
    // the jersey is tucked in: near its hem it is drawn a little deeper than it is, so the waistband always covers it
    if (kind === 'uniform') s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      if(uCut<0.){ vec4 q=projectionMatrix*(mvPosition-vec4(0.,0.,.012*(1.-smoothstep(1.128,1.150,position.y)),0.)); gl_Position.z=q.z/q.w*gl_Position.w; }`);
    if (uni) s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>
      #define CL0 ${CL0}
      ${CLOTH}${RIPPLE}`).replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
      vec3 clO=vec3(0.); vFold=0.; if(aCl.x>.5&&aCl.z*aCl.w>.01){ vec3 n0=normalize(objectNormal),up=normalize((skinMatrix*vec4(0.,1.,0.,0.)).xyz),e=normalize(cross(n0,up)); float eT=aCl.x>2.5?.006:.018,eV=aCl.x>2.5?.033:.14; float th=aCl.y,v=aCl.z,leg=aCl.x>2.5?0.:1.,R=6.28318*mix(.150,.108,leg),L=mix(.18,${LEG_STEP},leg);
       vec3 d0=clD(th,v,n0); float s=dot(d0,e)*46.,f0=clF(th,v,s); vec3 dT=clD(th+eT,v,n0)-d0+n0*(clF(th+eT,v,s)-f0),dV=clD(th,v+eV,n0)-d0+n0*(clF(th,v+eV,s)-f0);
       vec3 tT=e*R+dT/eT*aCl.w,tU=up*L-dV/eV*aCl.w; vec3 b=cross(up,e); vec3 nn=normalize(cross(tU,tT)); objectNormal=normalize(n0+(nn-b)); clO=(d0+n0*f0)*aCl.w; if(leg>.5) clO*=1.-.8*uSeat.z*smoothstep(.02,-.05,position.z); vFold=(leg>.5?f0/.0068:dot(d0,n0)*49.)*aCl.w; }`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
      transformed+=clO;`);
    let f = s.fragmentShader;
    f = f.replace('#include <common>', `#include <common>
      ${PANEL_LIGHT}${LOWER_LIGHT}
      ${kind === 'skin' ? '#define FACES_LAMP(d) (max(dot(geometryNormal,d),dot(gSoft,d))>-mix(.29,.32,gThin))' : ''}
      varying float vAO; varying vec3 vRest; uniform vec3 uRim; uniform float uFace; uniform float uWet; uniform float uAO; uniform float uClay; uniform float uCut; uniform vec3 uTone,uTr,uPi; uniform float uTrW; ${kind === 'skin' || kind === 'eye' ? 'uniform float uFine;' : ''} ${kind === 'eye' ? 'uniform vec3 uIris,uRing; uniform vec4 uEye; uniform float uInset;' : ''} ${uni ? 'varying float vEdge,vFold; uniform sampler2D tWr; uniform vec3 uLay;' : ''} ${kind === 'skin' ? WEAR + 'uniform float uGive,uCourtFill,uBanks,uComplexion,uContour; uniform vec4 uBoards; uniform vec3 uArmC[2],uLegC[2],uBandC; float gLoad=0.,gW=0.,gSw=0.,gSh=1.,gThin=0.,gTransmission=0.,gCave=.5,gLip=0.,gSeam=0.; vec3 gSoft; float nape(vec3 p){ return max(smoothstep(.050,.070,abs(p.x)),1.-smoothstep(-.03,0.,p.z)); }' + (head ? 'varying float vOpen; uniform float uYoung;' + CLOSE + INKED + CREASED : `uniform vec3 uJoin[${ROUND.length}]; varying float vJoin; vec3 joinAt(vec3 p){ float a=atan(abs(p.x),-p.z); vec3 c=uJoin[0]; ${ROUND.slice(1).map((r, i) => `c=mix(c,uJoin[${i + 1}],smoothstep(${ROUND[i].toFixed(4)},${r.toFixed(4)},a));`).join(' ')} return c; }`) : ''} ${NOISE}${head ? CREASES + BARBER + 'float gCut=0.,gBare=0.,gFw=0.;' : kind === 'skin' ? TATTOO + TENSE + CUFF : ''}${kind === 'skin' ? BEADS + 'float grain(vec3 p){ return 1.-abs(vn3(p)*2.-1.)*.7-abs(vn3(p*vec3(1.9,.8,1.9)+9.)*2.-1.)*.5; }' : ''}`);
    f = f.replace('#include <aomap_fragment>', AO_FRAG);
    if (kind === 'cloth') f = f.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + SHOE + HIGH_TOP + SOCK);
    if (kind === 'skin') {
      // Coloured wrap lighting stands in for light scattering under the skin.
      f = f.replace('#include <lights_physical_pars_fragment>', THREE_CHUNK.lights_physical_pars_fragment.replace('void RE_Direct_Physical(', 'PhysicalMaterial gDull; vec3 gLamp=vec3(0.);\nvoid RE_Direct_Physical(').replace(
        'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );',
        `vec3 wr=mix(mix(mix(vec3(.160,.112,.090),vec3(.150,.082,.056),uFine),vec3(.230,.185,.170),smoothstep(.10,.34,dot(material.diffuseColor,vec3(.3,.5,.2)))),vec3(.310,.170,.115),gThin); /* FACES_LAMP goes by the widest of these. Fair skin lets all colors through, not only red, or every curve of a face gets an orange edge */ vec3 ndl=vec3(dot(normalize(mix(geometryNormal,gSoft,.65)),directLight.direction),dot(normalize(mix(geometryNormal,gSoft,.35)),directLight.direction),dot(geometryNormal,directLight.direction));
         ${head ? `// Preserve fine specular detail while softening diffuse light across the terminator.
         float scatter=uFine*smoothstep(0.,.12,uFace)*(1.-smoothstep(.1,.6,abs(ndl.z)));
         wr+=scatter*(1.-gThin)*vec3(.055,.033,.018);` : ''}
         vec3 wi=clamp((ndl+wr)/((1.+wr)*(1.+wr)),0.,1.);
         // The thinnest skin catches warm backlight around the ear rim and nostrils.
         float back=saturate(-dot(gSoft,directLight.direction));
         vec3 through=gTransmission*back*(vec3(.066,.015,.007)
           +vec3(.135,.035,.018)*smoothstep(.15,.94,back)*(.65+.35*uHeat.x));
         reflectedLight.directDiffuse += (wi*mix(directLight.color,vec3(dot(directLight.color,vec3(.2126,.7152,.0722))),.45)+gLamp*through)*diffuseBRDF*(1.-F);`)
        // Only the oil film resolves the pores. Let the broad lobe
        // follow the muscle plane, retaining the knit normal on sleeves.
        // Each lobe needs its own incident cosine. Using the pore
        // normal for both creates bright pinpoints along silhouettes.
        .replace('reflectedLight.directSpecular += irradiance * specularBRDF *', `
          vec3 broadN=normalize(mix(geometryNormal,gSoft,.68*(1.-gW)));
          float broadNL=saturate(dot(broadN,directLight.direction));
          vec3 broad=directLight.color*broadNL*BRDF_GGX(directLight.direction,geometryViewDir,broadN,gDull);
          reflectedLight.directSpecular += mix(irradiance*specularBRDF,broad,.62-.24*gSw) *`));
      // The broad reflection under a film of sweat stays soft on shoulders and arms.
      // Red light goes furthest through skin, so the soft edge of a shadow is warm.
      f = f.replace('#include <lights_fragment_begin>', 'gDull=material; gDull.roughness=clamp(material.roughness*1.9,.52,1.);\n' + THREE_CHUNK.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow && FACES_LAMP\( directLight\.direction \) \) \? getShadow\( directionalShadowMap.*? : 1\.0);/, 'gLamp=directLight.color; directLight.color *= pow(vec3($1),mix(vec3(.80,.97,1.04),vec3(.90,.98,1.02),smoothstep(.10,.34,dot(diffuseColor.rgb,vec3(.3,.5,.2)))));'));
      // The bare floor sends up light so yellow that skin in shadow turned orange; taken as mostly neutral, the way a camera set for the lamps shows it.
      // Bumps too fine for a pixel would sparkle, so they make the skin rougher there instead.
      f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n{ vec3 dn=fwidth(normal); material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(dot(dn,dn)*.30,.16)*uFine)); }');
      f = f.replace('#include <lights_fragment_end>', `iblIrradiance=mix(iblIrradiance,vec3(dot(iblIrradiance,vec3(.2126,.7152,.0722))),.65);
        { vec3 rw=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix); radiance=mix(radiance,vec3(dot(radiance,vec3(.2126,.7152,.0722))),.65)*mix(1.,mix(.30,1.,smoothstep(-.55,.15,rw.y)),uFine); } // and what shines from below, on his jaw and neck, would look like a glow in the skin
        #include <lights_fragment_end>`);
      f = f.replace('#include <roughnessmap_fragment>', `
        float sp=texture2D(uSpec,vMapUv).g; ${head ? '{ vec4 q=texture2D(tRelief,gQ); sp=mix(sp,q.b,gK); gCave=mix(.5,q.a,gK*uFine); } gSh=mix(1.,clamp(sp/.31,.30,1.8),gK)*(1.-.60*uFine*smoothstep(.070,.077,abs(vRest.x))*smoothstep(1.815,1.825,vRest.y)); /* not the ears */ { vec2 le=(vec2(abs(gQ.x-.4848)-.1140,gQ.y-.5265))*vec2(1216.,1024.)/vec2(78.,40.); gSh*=mix(.30,1.,smoothstep(.75,1.25,length(le))); gSh=mix(gSh,min(gSh,1.35)*(1.-.55*exp(-dot((le+vec2(0.,1.75))/vec2(1.05,1.),(le+vec2(0.,1.75))/vec2(1.05,1.)))),uFine*gK); }' /* the thin skin under the eyes is dull */ : ''}
        ${head ? `// Soften the broad reflection below each lower lid. The tear line is drawn separately.
        {
          vec2 zone=vec2((abs(gQ.x-.4848)-.108)/.096,(gQ.y-.465)/.058);
          float under=1.-smoothstep(.28,1.18,length(zone));
          gSh*=1.-.72*under*max(uFine*gK,calm);
        }` : ''}
        // Rest coordinates keep the skin grain fixed through a pose. Fade each scale before it aliases.
        float pixelSkin=length(fwidth(vRest)),skinMask=(1.-gW)*(1.-hairy)*(1.-uClay);
        // On the face the scan already carries fine pigmentation and pores.
        // Keep their relief in the highlights without doubling the colour noise.
        float pore=.5;
        if(pixelSkin<.003 && skinMask>.0){
          float fineSkin=1.-smoothstep(.00035,.0014,pixelSkin);
          float mottling=vn3(vRest*75.)-.5;
          pore+=(vn3(vRest*380.)-.5)*.72*(1.-smoothstep(.0007,.003,pixelSkin));
          pore+=(vn3(vRest*1100.)-.5)*.55*fineSkin;
          diffuseColor.rgb*=1.+skinMask${head ? '*(1.-.64*gK)' : ''}*((pore-.5)*.23+mottling*vec3(.04,.14,.18)*(1.-smoothstep(.001,.003,pixelSkin)));
        }
        float sn=vn3(vRest*vec3(16.,9.,16.))*.62+vn3(vRest*58.)*.38; float sweat=smoothstep(.48,.80,sn);
        // Sweat collects first on the shoulders, brow and temples.
        float brow=smoothstep(1.86,1.90,vRest.y)*(1.-smoothstep(1.92,1.96,vRest.y));
        float shoulder=smoothstep(1.37,1.56,vRest.y)*(1.-smoothstep(1.60,1.72,vRest.y));
        float temple=smoothstep(.052,.08,abs(vRest.x))*smoothstep(1.80,1.88,vRest.y);
        float pool=max(brow*smoothstep(.015,.060,vRest.z),max(temple,shoulder));
        float film=smoothstep(.56-.32*uWet,.87-.27*uWet,sn+.22*pool);
        gSw=skinMask*uWet*mix(film,1.,.38*pool*uHeat.x);
        ${head ? '' : 'gLoad=saturate(vTight+.28*vBend)*shoulder;'}
        ${FLUSH}
        diffuseColor.rgb*=1.-gSw*vec3(.06,.09,.11);
        gSh*=1.+.38*pool*gSw;
        float dry=roughness-(sp-.32)*.30;
        ${head ? 'dry=mix(dry,nearSkin.a-(sp-.32)*.13,gK*uFine);' : ''}
        float roughnessFactor=clamp(dry+(pore-.5)*.24-sweat*(.04+.04*uWet)-gSw*(.17+.055*pool),.215,.72); roughnessFactor=mix(roughnessFactor,.9,max(hairy,smoothstep(mix(1.885,1.900,uFine),mix(1.905,1.942,uFine),vRest.y)*mix(.75,.88,uFine))) /* the top of the forehead leans back and would glare under the lamps */; roughnessFactor=mix(roughnessFactor,.82,gW); ${head ? '{ vec2 l=(gQ-vec2(.4848,.266))*vec2(1.1875,1.)/vec2(.070,.017); float k=gK*uFine*exp(-dot(l,l)); roughnessFactor=mix(roughnessFactor,.30,.55*k); gSh*=1.+.35*k; } // lips are moist' : ''}`)
        .replace('#include <common>', '#include <common>\nuniform sampler2D uSpec;')
        .replace('#include <map_fragment>', `${head ? `vec4 sampledDiffuseColor=texture2D(map,vMapUv); closeUp(vMapUv);
        vec4 nearSkin=texture2D(tNear,gQ);
        sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,nearSkin.rgb,gK);
        // With only the small map, use its next mip to soften the grooves
        // of the shared scan. Keep the brows, eyes, nostrils and lips sharp.
        float calm=0.;
        if(uClose<.5){
          calm=uYoung*creased(vec2((gQ.x-.4848)*1.1875,gQ.y));
          vec2 face=(gQ-vec2(.485,.45))/vec2(.29,.40);
          float skin=1.-smoothstep(.70,1.,length(face));
          vec3 c=sampledDiffuseColor.rgb;
          vec3 low=texture2D(map,vMapUv,1.6).rgb;
          sampledDiffuseColor.rgb+=skin*(.38-.96*calm)*clamp(c-low,-.30*c,.30*c);
          ${WOMEN ? `// The regular map covers twice the height of the close-up.
          // Sample below the lashes, leaving the inner lid edge dark.
          float fringe=lashPrint(vec2(abs(gQ.x-.4848)*1.1875,gQ.y));
          if(fringe>.001){
            vec3 lid=textureLod(map,vMapUv-vec2(0.,.012),1.4).rgb;
            sampledDiffuseColor.rgb+=.84*fringe*max(lid-sampledDiffuseColor.rgb,vec3(0.));
          }` : ''}
        }
        float inkAt=scalpAt(vRest),inkK=massed(inked(sampledDiffuseColor.rgb,vRest,inkAt),texture2D(map,vMapUv,4.).rgb,vRest,inkAt);
        if(uTrim.x>.5&&vRest.y>1.715){ // hair as it is cut, over the skin there would be without any
         gFw=length(fwidth(vRest)); vec3 bald=bareAt(vRest); const vec3 L=vec3(.3,.5,.2); float own=dot(sampledDiffuseColor.rgb,L),wide=thick(vRest),back=behind(vRest),dark=1.-smoothstep(.45,.88+.14*max(wide,back),(min(own,mix(own,dot(texture2D(map,vMapUv,3.5).rgb,L),.8))-uInk.y)/max(dot(bald,L)-uInk.y,.004)); /* next to his skin just there, or the shade on a dark man's temple counts as hair. Softened, so that it takes in the thin edge of the hair */ gCut=barbered(vRest,gFw); float ra=roundAt(vRest); dark=max(dark,smoothstep(84.,108.,ra)); /* there the skin between the hairs is blotchy too */ float un=(vn3(vRest*55.)-.5)*.7+(vn3(vRest*170.)-.5)*.5,past=smoothstep(79.,85.,ra),low=mix(1.838-.045*min(uWave.z,1.),1.722,past)+un*mix(.016,.006,back); /* by the temples it reaches as far as there is hair in the picture, and thins out over the skin in front of it. No straight edges */
         // In the photo a second, dark outline runs around the back of the ear.
         // Follow the rim in texture space inside the wider ear guard of the cut.
         float ear=onEar(vRest);
         if(ear>0.){
          float rim=smoothstep(.509,.55,abs(vMapUv.x-.5)*2.+.16*max(0.,.35-gQ.y));
          rim=max(rim,smoothstep(.473,.517,gQ.y));
          ear*=1.-rim;
          // Some cuts expose the upper ear for the first time. Shade that
          // part with the temple colour and let the mesh supply the folds.
          if(uTrim.x>1.5){
           float cover=smoothstep(.369,.442,gQ.y);
           sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,bald*.78,ear*cover*dark);
          }
         }
         gBare=clamp(max(min(1.,dark*2.2*max(max(smoothstep(1.908,1.922,vRest.y),smoothstep(1.897,1.906,vRest.y)*smoothstep(27.,34.,ra)),max(smoothstep(47.,67.,ra+un*13.)*(1.-smoothstep(84.,100.,ra+un*13.)),min(1.,dark*2.2)*smoothstep(40.-11.*wide,48.-10.*wide,ra+un*8.))*smoothstep(low-.004,low+mix(.026,.020,back),vRest.y))*(1.-ear))*mix(1.,smoothstep(80.,112.,ra+un*8.),smoothstep(75.,79.,ra)*(1.-smoothstep(1.790,1.825,vRest.y))),gCut*2.),0.,1.);
         // A full sideburn also leaves a hard edge in front of the ear.
         // Blend across that entire strip where the clippers exposed it.
         if(uTrim.x>1.5) gBare=max(gBare,(1.-ear)*smoothstep(32.,49.,ra)*smoothstep(1.827,1.865,vRest.y));
         sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,bald,gBare); inkK=0.; }
        { vec3 c=sampledDiffuseColor.rgb; float g=max(c.g,1e-4),q=c.r/g; if(q>2.35){ float l=dot(c,vec3(.3,.5,.2)); vec3 n=vec3(g*(2.35+.42*(1.-exp((2.35-q)/.42))),c.g,c.b); n*=l/max(1e-5,dot(n,vec3(.3,.5,.2))); sampledDiffuseColor.rgb=mix(c,n,.9*(1.-smoothstep(.14,.32,uInk.x))); } } // some dark faces were photographed redder than any skin is
        if(uTrim.x<.5&&uInk.x>0.){ const vec3 L=vec3(.3,.5,.2); float l=dot(sampledDiffuseColor.rgb,L)/max(dot(uBare,L),.002),k=smoothstep(.0,.30,inkAt)*(1.-uInk.z)*smoothstep(1.02,.80,l); if(k>0.) sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,uBare*l,.85*k); } // skin seen between dark hairs is darker, not orange
        diffuseColor.rgb*=sampledDiffuseColor.rgb;` : '#include <map_fragment>'}
        diffuseColor.rgb=min(pow(diffuseColor.rgb,vec3(.93))*vec3(1.08,1.07,1.07)*mix(uTone,min(uTone,vec3(1.)),smoothstep(.10,.30,sampledDiffuseColor.g)),vec3(.78,.62,.54)); ${head ? '{ float y=vRest.y,f=smoothstep(1.75,1.15,abs(atan(vRest.x,vRest.z+.020))),d=(y-1.752)/.027; diffuseColor.rgb*=1.+f*((.40-.65*smoothstep(.07,.25,diffuseColor.g))*exp(-d*d)+.10*smoothstep(1.64,1.70,y)*(1.-smoothstep(1.765,1.785,y))); } // the photographs have a shadow under the chin, and the game throws one of its own' : 'diffuseColor.rgb*=mix(vec3(1.),joinAt(vRest),vJoin);'}
        ${head ? `inkK=max(inkK,(1.-uInk.z)*(1.-smoothstep(.04,.14,dot(sampledDiffuseColor.rgb,vec3(.3,.5,.2))/uInk.x))*smoothstep(1.805,1.825,vRest.y)*(1.-smoothstep(.052+.022*smoothstep(1.885,1.868,vRest.y),.066+.022*smoothstep(1.885,1.868,vRest.y),vRest.z))*smoothstep(.050,.060,abs(vRest.x))); /* and hair that hangs over the ears, and sideburns */ if(uTrim.x>.5) inkK*=.5*(1.-gBare); diffuseColor.rgb=dye(diffuseColor.rgb,sampledDiffuseColor.rgb,inkK,vRest);
        if(gBare>0.){ // shaved close, each hair is a dot in the skin; where it is longer they close up
         float back=behind(vRest),near=1.-smoothstep(.0003,.0012,gFw),dots=vn3(vRest*1500.)*.6+vn3(vRest*3100.)*.4,k=mix(gCut,smoothstep(dots*.75-.10,dots*.75+.22,gCut),near),curl=mix(.5,vn3(vRest*430.)*.55+vn3(vRest*980.)*.45,near); inkK=clamp(k*1.15,0.,1.); float stub=smoothstep(uTrim.y-.035,uTrim.y+.004,vRest.y+uTrim.w*smoothstep(82.,150.,roundAt(vRest)))*smoothstep(-.002-.020*back,.003+.020*back,hairEdge(vRest))*(1.-onEar(vRest)); diffuseColor.rgb=mix(diffuseColor.rgb*mix(vec3(1.),vec3(.66,.69,.72),max(stub*smoothstep(.0,.60,gBare)*(.74+.50*dots),sqrt(gCut))),hairTone(vRest)*(.45+1.1*curl)*(1.+.45*waves(vRest)),inkK); }` : ''} float hairy=1.-smoothstep(.005,.017,dot(diffuseColor.rgb,vec3(.33))); ${head ? 'hairy=max(hairy,inkK);' : ''}
        ${head ? `if(uBand>.5){ float t=headT(vRest),a=fwidth(t)*.8+1e-5; gW=band(t,vec2(1.922,1.952),a); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.45*band(t,vec2(1.916,1.958),.004)),uBandC,gW); }` : `{ float k=inkOn(vRest); if(k>0.) diffuseColor.rgb*=mix(vec3(1.),vec3(.055,.068,.082),pow(k,.72)*uTat*(.93+.14*vn3(vRest*210.))); } /* ink lies under the skin, so it is stained rather than painted, and turns a little blue */
        ${SLEEVE}`}
        ${WOMEN && !head ? `// Roll off the very light highlights baked into the knuckles.
        float hand=smoothstep(.53,.65,abs(vRest.x))*(1.-gW);
        float value=dot(diffuseColor.rgb,vec3(.23,.62,.15));
        diffuseColor.rgb*=1.-.32*hand*smoothstep(.07,.32,value);` : ''}
        if(uFine>.5&&hairy<1.){ float g=dot(diffuseColor.rgb,vec3(.3,.5,.2)),n=1.-smoothstep(.0004,.0014,length(fwidth(vRest))); vec3 c=mix(vec3(g),diffuseColor.rgb,.76)*vec3(1.,.985,1.03); c*=1.+(vn3(vRest*46.)-.5)*.07*vec3(.5,1.1,1.)+(n>0.?n*((vn3(vRest*1300.)-.5)*.10+(vn3(vRest*420.)-.5)*.07):0.); diffuseColor.rgb=mix(c,diffuseColor.rgb,max(hairy,gW)); } // less orange, and never quite even
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42),uClay);`)
        .replace('#include <normal_fragment_maps>', `${head ? 'vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; vec2 fine=texture2D(tRelief,gQ).xy*2.-1.; mapN=mix(mapN,vec3(fine,sqrt(saturate(1.-dot(fine,fine)))),gK); mapN.xy*=normalScale*(1.+.23*gK-.34*calm)*(1.-nape(vRest)*smoothstep(1.750,1.725,vRest.y)); /* the picture is stretched so unevenly at the sides and back of the neck that bumps would show its triangles */ mapN.xy*=1.-.85*gBare; normal=normalize(tbn*mapN);' : '#include <normal_fragment_maps>\n{ float t=armT(vRest),arm=smoothstep(.17,.22,abs(vRest.x))*step(1.05,vRest.y)*mix(.85,.45,smoothstep(.28,.42,t))*(1.-smoothstep(.52,.60,t)); /* the picture of the bumps is drawn out so far round the arm that it looks scratched */ normal=normalize(mix(normal,nonPerturbedNormal,max(arm,nape(vRest)*smoothstep(.60,.95,vJoin)))); } // and the body does the same, so the two meet\n' + ARM_DETAIL}
        normal=normalize(mix(normal,nonPerturbedNormal,gW*.6));
        ${head ? '' : KNIT_NORMAL}
        gSoft=nonPerturbedNormal; ${head ? 'gTransmission=smoothstep(.073,.080,abs(vRest.x))*smoothstep(1.825,1.835,vRest.y)*(1.-smoothstep(1.905,1.915,vRest.y))*(1.-hairy); gThin=max(gTransmission,smoothstep(.022,.008,abs(vRest.x))*smoothstep(.118,.134,vRest.z)*smoothstep(1.815,1.835,vRest.y)*(1.-smoothstep(1.865,1.885,vRest.y))); // the ears and the nose let the most light through' : ''}

        ${head ? RELIEF + `
        // Broad contact shade below the orbital rim and at the wings
        // of the nose. The UV landmarks follow the moving scan.
        vec2 faceUV=vec2(abs(gQ.x-.4848)*1.1875,gQ.y);
        vec2 socket=(faceUV-vec2(.134,.548))/vec2(.103,.055);
        vec2 wing=(faceUV-vec2(.047,.389))/vec2(.038,.023);
        vec2 mouth=(faceUV-vec2(.0,.284))/vec2(.092,.039);
        float shelter=gK*(${WOMEN ? '.13' : '.19'}*exp(-dot(socket,socket))+.25*exp(-dot(wing,wing)));
        diffuseColor.rgb*=1.-shelter*vec3(.82,1.04,1.12);
        diffuseColor.rgb*=1.-gK*${WOMEN ? 'vec3(.028,.112,.085)' : 'vec3(.035,.23,.18)'}*exp(-dot(mouth,mouth));
        gSh*=1.+.22*gK*(1.-hairy);
        ` : ''}
        ${head ? EPIDERMIS : ''}
        ${head ? LIP_SURFACE : ''}
        if(uFine>.5){ float nr=(1.-smoothstep(.00012,.00045,length(fwidth(vRest))))*(1.-gW)*(1.-hairy); if(nr>.01){ vec3 q=vRest*1500.,e=vec3(.35,0.,0.); float h=grain(q); vec3 bg=(vec3(grain(q+e.xyy),grain(q+e.yxy),grain(q+e.yyx))-h)/e.x; float dx=dot(bg,dFdx(vRest)),dy=dot(bg,dFdy(vRest)); vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 g=(r1*dx+r2*dy)*sign(dt)/max(abs(dt),1e-9); normal=normalize(normal-g*.09*nr); } } // the finest lines of the skin, smaller than the pictures can hold
        ${droplets(head)}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${head ? '{ vec2 tu=fract(vMapUv); float mo=step(tu.x,.21)*step(tu.y,.30); diffuseColor.rgb*=1.-.94*mo*smoothstep(.55,.05,vOpen); /* no light gets in while his lips are closed */ totalEmissiveRadiance+=diffuseColor.rgb*mo*smoothstep(.10,.30,min(diffuseColor.g,diffuseColor.b))*.42; /* and when they open, his tongue and gums catch a little */ totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.05,.62,.60)*mo*smoothstep(.35,1.,vOpen)*(1.-smoothstep(.05,.2,diffuseColor.g)); }' : ''}`);
      if (head) f = f.replace('#include <opaque_fragment>', `
        // Light reaches the front teeth through the opening between
        // the lips. Keep the gums and recesses at the sides in shadow.
        vec2 toothUV=fract(vMapUv);
        float toothPixel=min(.003,fwidth(toothUV.y));
        float grin=smoothstep(.20,.80,vExpression.y)*smoothstep(.23,.78,vOpen);
        if(grin>0. && toothUV.x>.10 && toothUV.x<.145 && toothUV.y>.13 && toothUV.y<.245){
          // The arch is vertical on the UV sheet. Its height falls
          // away on either side of the two central incisors.
          float t=abs(toothUV.y-.1876);
          float u=toothUV.x+.005*smoothstep(.005,.036,t);
          float rim=smoothstep(.117,.123,u)*(1.-smoothstep(.131,.137,u));
          float tooth=smoothstep(.035,.22,sampledDiffuseColor.g);
          float arch=1.-smoothstep(.009,.044,t);
          float light=grin*arch*rim*smoothstep(.085,.111,vRest.z);
          // Between teeth the crown turns away from the light.
          // Use the measured interdental spaces on the shared mesh.
          float gap=min(min(t,abs(t-.0109)),min(abs(t-.0204),abs(t-.0296)));
          float soft=.00043+.43*toothPixel;
          float join=exp(-gap*gap/(soft*soft))*.00043/soft;
          float neck=smoothstep(.125,.135,u);
          float enamel=(.26+.29*tooth)*(1.-.31*neck);
          vec3 crown=vec3(1.,.961,.902)*enamel+outgoingLight*.45;
          crown*=1.-.16*join-.12*(1.-smoothstep(0.,.0027,gap));
          // The thinner biting edges transmit cooler light. Let the
          // lateral incisors fall back progressively under the lip.
          float tip=1.-smoothstep(.119,.125,u+.0007*sin(toothUV.y*640.));
          float side=smoothstep(.010,.022,t);
          crown*=1.-uComplexion*(vec3(.112,.062,.012)*tip+vec3(.14,.16,.19)*side);
          // Strongest reflection on the central incisors. Let the
          // edges turn back into shadow individually along the arch.
          // Follow the individual curved surfaces across the arch.
          // The underside of the lifted lip shades the roots more
          // than the translucent enamel along the biting edge.
          float faceLight=smoothstep(.0004,.0046,gap);
          crown*=1.+uContour*(arch*(.11+.21*faceLight)*(1.-.78*neck)-.26*neck-.06*join);
          crown+=uContour*arch*faceLight*exp(-pow(abs(u-.124)*430.,2.))*vec3(.062,.058,.052);
          outgoingLight=mix(outgoingLight,crown,light);
        }
        // Warm light through the lips just inside the mouth. Keep it
        // off the teeth as the jaw opens.
        vec2 lipUV=fract(vMapUv);
        float lining=step(lipUV.x,.21)*step(lipUV.y,.30)*(1.-smoothstep(.09,.51,vOpen));
        outgoingLight+=lining*vec3(.022,.005,.0038);
        outgoingLight+=lipBounce*diffuseColor.rgb*vec3(.115,.060,.056);
        // Soft reflection of the same courtside lamp as COURT_SKIN.
        vec3 lipHalf=normalize(geometryViewDir+normalize(vec3(-.64,.57,.63)));
        float lipLight=saturate(dot(normalize(mix(gSoft,geometryNormal,.46)),lipHalf));
        outgoingLight+=vec3(.345,.283,.251)*(.3+.70*pow(lipLight,8.))*lipSheen
          *smoothstep(.015,.32,uFace)*ao*(1.-gSeam);
        #include <opaque_fragment>`);
    } else if (kind === 'cloth' || kind === 'uniform') {
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        float in0=gl_FrontFacing?1.:vRest.y>1.2?.10:.42; diffuseColor.rgb*=in0; // the inside: hardly any light gets between a shirt and the man in it
        if(uCut>0.&&vRest.y>uCut) discard; ${uni ? 'if(uCut<0.&&!gl_FrontFacing&&vRest.y>1.53) discard; /* the inside of a strap: the shoulder it lies on is drawn a little deeper, and would let the far one show through */' : ''} ${kind === 'cloth' ? 'highTop(diffuseColor.rgb);' : ''} ${kind === 'uniform' ? 'if(uCut<0.&&vMapUv.y<-uCut) discard;' : ''}
        ${kind === 'uniform' ? `{float a=fwidth(vEdge)*.8+1e-5; float t=1.-smoothstep(uTrW-a,uTrW+a,vEdge); float o=smoothstep(uTrW-a,uTrW+a,vEdge)*(1.-smoothstep(uTrW+.005-a,uTrW+.005+a,vEdge));
        diffuseColor.rgb=mix(diffuseColor.rgb,uTr*in0,t); diffuseColor.rgb=mix(diffuseColor.rgb,uPi,o);}` : ''}
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46),uClay);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${uni ? '' : RIBS}
        ${uni ? BINDING + `{ vec2 cu=vNormalMapUv/vec2(215.,169.); /* the shorts are .8 of the picture round, so these go round them a whole number of times and meet at the seam in front */ vec2 go=uCut==0.?vec2(2.5,1.25):vec2(1.7,1.6), cv=cu*vec2(go.x,1.15); vec3 q=texture2D(tWr,vec2(cv.x+uLay.z*cv.y,cv.y)+uLay.xy).xyz*2.-1.,q2=texture2D(tWr,cu.yx*vec2(2.3,go.y)+.37+uLay.yx).xyz*2.-1.; q.y+=uLay.z*q.x; normal=normalize(normal+tbn*vec3(${WOMEN ? 'q.xy*.29+q2.yx*.12' : 'q.xy*.53+q2.yx*.18'},0.)); diffuseColor.rgb*=.94+.14*clamp(vFold,-1.,1.);
          // Stagger the ventilation holes in the knit. Leave the binding solid.
          vec2 knit=vNormalMapUv*vec2(1.0,1.2);
          float meshDetail=1.-smoothstep(.26,.95,length(fwidth(knit)));
          if(meshDetail>0. && uCut<0.){
            knit.x+=.5*mod(floor(knit.y),2.);
            vec2 cell=fract(knit)-.5;
            float radius=length(cell*vec2(1.18,.93));
            float panel=smoothstep(uTrW+.005,uTrW+.009,vEdge);
            float hole=(1.-smoothstep(.10,.31,radius))*panel*meshDetail;
            diffuseColor.rgb*=1.-.56*hole;
            normal=normalize(normal-tbn*vec3(cell*hole*1.7,0.));
            roughnessFactor+=.11*hole;
          }
          if(uCut<=0.&&uWet>0.&&vRest.y>=.9){ float dn=vn3(vRest*vec3(13.,8.,13.))*.65+vn3(vRest*44.)*.35, up=smoothstep(1.16,1.48,vRest.y)*(1.-.5*smoothstep(.06,.17,abs(vRest.x))); float damp=uWet*smoothstep(.69-.36*uWet,.89-.30*uWet,dn*.75+up*.32);
            diffuseColor.rgb*=1.-.40*damp;
            roughnessFactor-=.14*damp; } }` : ''}`)
        .replace('#include <opaque_fragment>', `
        float fz=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.5);
        ${WOMEN ? `// Diffuse return from the arena is nearly neutral on knit.
        // The floor of the environment map is very warm and its three
        // direct lights can saturate even the sides of a white fold.
        if(gl_FrontFacing){
          vec3 n=normalize(mix(normal,nonPerturbedNormal,.64));
          float bank=saturate(dot(n,normalize(vec3(-.64,.51,.58)))*.5+.5);
          float light=(.49+.38*bank+.13*saturate(n.y))*(.31+.69*vAO);
          vec3 bounce=diffuseColor.rgb*light*vec3(.98,1.,1.035);
          vec3 direct=outgoingLight;
          float strength=max(max(direct.r,direct.g),direct.b);
          direct/=1.+.46*max(0.,strength-.70);
          outgoingLight=mix(direct,bounce,.44);
        }` : ''}
        outgoingLight+=diffuseColor.rgb*fz*.10*vAO;
        #include <opaque_fragment>`);
    } else {
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        ${kind === 'shoe' ? 'shoePaint(diffuseColor.rgb);' : ''}
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46),uClay);`);
      if (kind === 'shoe') f = f.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + SHOE + SHOE_PAINT).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=shoeNormal(normalize(mix(nonPerturbedNormal,normal,gBump)),-vViewPosition);');
    }
    if (kind === 'eye') {
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        {
         // The photographed pupils sit at +/-34.6 mm. The joints are at
         // +/-32.6 mm. Measure the inset in iris radii (6.2 mm). Each sculpt
         // can centre its gaze within its own eyelid opening.
         // The centre texel is 0.7 mm above the rotation axis. Centre the
         // iris vertically on the joint so the upper lid covers its rim.
         vec2 e=(fract(vMapUv)-vec2(.26355,.0664))/.0172;
         e.x+=uInset*sign(vRest.x);
         // Keep the eye joint and gaze offset fixed. The visible iris is
         // about 11.7 mm across, a little smaller than the one in the map.
         e*=6.2/(5.85*uEye.x);
         float r=length(e),w=fwidth(r)+.02;
         if(uFine>.5){ // the iris lies behind the bulge of the cornea, so it shifts as he is seen from the side
          vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec2 ex=dFdx(e),ey=dFdy(e); float d=ex.x*ey.y-ex.y*ey.x; d=abs(d)<1e-9?1e-9:d; gTu=(px*ey.y-py*ex.y)/d; gTv=(py*ex.x-px*ey.x)/d; gTu/=max(1e-6,length(gTu)); gTv/=max(1e-6,length(gTv)); gE=e; vec3 V=normalize(vViewPosition); e-=vec2(dot(V,gTu),dot(V,gTv))*.16*(1.-smoothstep(.5,1.1,r)); r=length(e); }
         // Sample around a continuous circle so there is no seam at the angular wrap.
         vec2 radial=e/max(r,.001);
         float resolved=1.-smoothstep(.04,.26,w);
         float fib=mix(.5,vn(radial*13.+r*2.5),resolved); vec3 white,iris;
         if(uFine>.5){
          ${IRIS}
          // Keep the pupil dark while showing the lower iris in deep brown eyes.
          float irisRing=smoothstep(pu,pu+.15,r)*(1.-smoothstep(.77,.98,r));
          diffuseColor.rgb+=irisRing*(1.-smoothstep(-.56,.24,e.y))
            *min(.97*uIris+vec3(.026,.011,.004),vec3(.046,.025,.011));
          // Light irises pick up a little of the cool reflection from
          // the arena. Preserve the darker ring at the limbus.
          float irisLight=dot(diffuseColor.rgb,vec3(.22,.67,.11));
          diffuseColor.rgb*=1.-.20*irisRing*smoothstep(.058,.21,irisLight);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(irisLight),.34*irisRing*smoothstep(.05,.20,irisLight));
         }
         else {
          gE=e;
          // The small head map includes the old iris. Keep it out of the whites.
          white=mix(vec3(.56,.57,.58),vec3(.50,.38,.34),smoothstep(1.25,2.6,abs(e.x)))*mix(.72,1.,smoothstep(1.,1.4,r));
          iris=uIris*(.8+1.8*fib)*mix(1.5,.75,smoothstep(.42,.80,r))*(1.-.80*smoothstep(.74,1.,r)); iris=mix(vec3(.0025),iris,smoothstep(.40-w,.40+w,r)); diffuseColor.rgb=mix(iris,white,smoothstep(1.-w*1.5,1.+w*1.5,r)); } }`)
        .replace('#include <common>', '#include <common>\nvec3 gTu=vec3(0.),gTv=vec3(0.); vec2 gE=vec2(9.);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 ball=normal; if(uFine>.5) normal=normalize(normal+(gTu*gE.x+gTv*gE.y)*.30*(1.-smoothstep(.90,1.35,length(gE))));`)
        .replace('#include <opaque_fragment>', `{
         vec3 V=normalize(vViewPosition),r=reflect(-V,normal);
         // The brow shelters the top of the eye and the lids meet in shade
         // at its edges. Use the round globe here, before the corneal bulge.
         float high=inverseTransformDirection(ball,viewMatrix).y;
         float side=1.-smoothstep(.45,.93,dot(V,ball));
         // The brow often blocks the arena lamps completely. Bounce the
         // same soft light as the face into the exposed part of the eye.
         // Only lift shaded pigment, leaving the pupil and glints alone.
         float bounce=smoothstep(.0,.24,uFace)*(1.-.71*side);
         vec3 floorLight=diffuseColor.rgb*${WOMEN ? 'vec3(1.23,1.26,1.29)' : 'vec3(.84,.88,.92)'};
         outgoingLight+=bounce*max(vec3(0.),floorLight-outgoingLight);
         outgoingLight*=mix(vec3(1.),vec3(.72,.61,.58),side)
                        *(1.-.49*smoothstep(-.11,.32,high));
         ${CORNEA}
         ${EYE_LIGHT}
         // A white sclera occupies only a fraction of a pixel at court
         // distance. Keep the shadow from the lid on both levels of detail.
         float margin = smoothstep(.85,1.4,length(gE));
         float distant = smoothstep(.13,.70,length(fwidth(gE)));
         outgoingLight *= (1.-.46*distant)*(1.-margin*mix(.45,.085,uFine));
        }
        #include <opaque_fragment>`); }
    // The eye has its own reflections. A second rim light brightens the corners and pupil.
    if (kind !== 'eye') f = f.replace('#include <opaque_fragment>', RIM('diffuseColor.rgb*.85+.045', 'vAO') + '#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'surf-' + kind + (head ? 'h' : '');
  return m;
}
// A shooting shirt or a towel: skin and jersey pushed outward by aOff and trimmed where the garment ends. Places are measured on the body at rest.
export function patchShell(m, kind, u) {
  const towel = kind === 'towel';
  // how far inside the towel a point is, in metres: two ends down the chest joined behind the neck
  // (three has turned objectNormal with the bones by the time begin_vertex runs, so the push outward uses the plain normal)
  const SHAPE = `float inside(vec3 p){ float ax=abs(p.x),a=.043-abs(ax-mix(.112,.098,smoothstep(1.3,1.6,p.y))-.012*step(p.x,0.)); a=min(a,(p.y-(p.x>0.?uLong:uLong+.055))); a=min(a,p.z+.075); float b=min(.052-abs(p.y-1.632),min(.150-ax,-.035-p.z)); return max(a,b); }`;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aAO,aOff; varying float vAO; varying vec3 vRest,vRn; uniform float ${towel ? 'uLong' : 'uSleeve'}; ${towel ? SHAPE : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAO=aAO; vRest=position; vRn=normal; ${towel ? 'transformed+=normal*(aOff+.004+.011*smoothstep(0.,.022,inside(position)))+vec3(0.,0.,.004*sin(position.y*70.)*step(0.,position.z));' : 'transformed+=normal*(aOff+.006*smoothstep(.05,.0,abs(uSleeve-dot(vec3(abs(position.x),position.yz)-vec3(.2335,1.598,-.027),vec3(.694,-.704,.153))))*step(uSleeve,.4)*step(.25,abs(position.x)));'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${PANEL_LIGHT}${LOWER_LIGHT}
      varying float vAO; varying vec3 vRest,vRn; uniform vec3 uRim,uCol,uTrim; uniform float uFace; uniform float uClay; uniform sampler2D tWr; ${towel ? `uniform float uLong; ${SHAPE}` : 'uniform float uSleeve; uniform sampler2D tPrint;'} ${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 p=vRest; ${towel ? `float d=inside(p); if(d<0.) discard; vec3 k=uCol; float e=p.y-(p.x>0.?uLong:uLong+.055); if(p.z>0.) k=mix(k,uTrim,step(.022,e)*step(e,.034)+step(.040,e)*step(e,.066)); k*=.82+.30*vn(p.xy*vec2(620.,620.))*vn(p.zy*410.+7.)+.06; k*=mix(.62,1.,smoothstep(0.,.008,d));`
    : `float t=dot(vec3(abs(p.x),p.yz)-vec3(.2335,1.598,-.027),vec3(.694,-.704,.153)),neck=length((p-vec3(0.,1.690,-.030))*vec3(.96,1.,1.))-.112; bool arm=abs(p.x)>.25; if(arm&&t>uSleeve||neck<0.||p.y<1.052) discard; vec3 k=uCol*(.93+.10*vn(p.xy*900.)); float hem=max(step(neck,.016),max(arm?step(uSleeve-.014,t):0.,step(p.y,1.066))); k=mix(k,uTrim,step(neck,.013)); k*=1.-.22*hem*step(.013,neck); bool back=p.z<-.02; vec2 q=vec2(back?-p.x:p.x,p.y-1.20)/vec2(.42,.42)+vec2(.5,0.); if(abs(vRn.z)>.15&&q.x>.02&&q.x<.98&&q.y>.02&&q.y<.98){ vec4 b=texture2D(tPrint,vec2(q.x*.5+(back?.5:0.),q.y)); k=mix(k,b.rgb,b.a*step(.25,abs(vRn.z))); }`}
       if(!gl_FrontFacing) k*=.45; diffuseColor.rgb=mix(k,vec3(.46),uClay); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 c=vec2(atan(vRest.x,vRest.z+.02)*.55,vRest.y*1.9); vec3 a=texture2D(tWr,c*1.25).xyz*2.-1.,b=texture2D(tWr,c.yx*2.6+.3).xyz*2.-1.; vec3 t=normalize(dFdx(-vViewPosition)),w=normalize(cross(normal,t)); normal=normalize(normal+(t*(a.x*.62+b.x*.22)+w*(a.y*.62+b.y*.22))*${towel ? '.55' : '.8'}); }`)
      .replace('#include <aomap_fragment>', LED_FILL + 'reflectedLight.indirectDiffuse*=mix(.55,1.,vAO); reflectedLight.indirectSpecular*=.6*vAO;')
      .replace('#include <opaque_fragment>', RIM('diffuseColor.rgb*.85+.045', 'vAO') + '#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'shell-' + kind; return m;
}
let THREE_CHUNK;
export function setChunks(c) {
  THREE_CHUNK = c;
  // Players, warm-ups and suits all bind detached at the identity. Let the
  // compiler drop both bind transforms for positions, normals and tangents.
  c.skinning_pars_vertex = `
#ifdef USE_SKINNING
  const mat4 bindMatrix = mat4(1.0), bindMatrixInverse = mat4(1.0);
  uniform highp sampler2D boneTexture;
  ${READ_BONE}
  mat4 getBoneMatrix(float i){return readBone(boneTexture,i);}
#endif
`;
  // Every use of these matrices is weighted, including joint and cloth
  // corrections. Each unused influence saves three bone texture reads.
  c.skinbase_vertex = `
#ifdef USE_SKINNING
  mat4 boneMatX = getBoneMatrix( skinIndex.x );
  mat4 boneMatY = skinWeight.y == 0.0 ? mat4(0.0) : getBoneMatrix( skinIndex.y );
  mat4 boneMatZ = skinWeight.z == 0.0 ? mat4(0.0) : getBoneMatrix( skinIndex.z );
  mat4 boneMatW = skinWeight.w == 0.0 ? mat4(0.0) : getBoneMatrix( skinIndex.w );
#endif
`;
  c.shadowmap_pars_fragment += SOFT_SHADOW;
  c.lights_fragment_begin = c.lights_fragment_begin.replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', '( directLight.visible && receiveShadow && FACES_LAMP( directLight.direction ) ) ? getShadow( directionalShadowMap');
}

// Shadows that soften with distance, like those of a wide rig of lamps: crisp under a shoe, a blur three metres below the rim.
// First look towards the lamp for whatever is in the way, then blur by how far off it is. shadowRadius is the width of the lamp:
// how far a shadow's edge spreads across the shadow map for each unit of depth behind what casts it.
// It takes the place of three's getShadow and reads plain depths, so the renderer's shadow map type has to be BasicShadowMap.
const SOFT_SHADOW = `
#ifdef SKIN // on a face the samples showed as a pattern of dots
#define SHADOW_SEEK 24
#define SHADOW_TAPS 36
#else
#define SHADOW_SEEK 14
#define SHADOW_TAPS 20
#endif
#define SHADOW_REACH .1
float softShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
  vec3 p=shadowCoord.xyz/shadowCoord.w; p.z+=shadowBias; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
  float phi=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,c=cos(phi),s=sin(phi); mat2 turn=mat2(c,s,-s,c);
  const mat2 GOLD=mat2(-.7373688,.6754903,-.6754903,-.7373688); vec2 d=vec2(1.,0.); float least=3./shadowMapSize.x,reach=max(shadowRadius*SHADOW_REACH,least),sum=0.,n=0.;
  // something off to the side only counts if it is high enough for its blur to reach here, so a curved arm doesn't shade itself
  for(int i=0;i<SHADOW_SEEK;i++){ float r=reach*(float(i)+.25)/float(SHADOW_SEEK),h=p.z-texture2D(shadowMap,p.xy+turn*d*r).r; if(h>0.&&max(h*shadowRadius,least)>r){ sum+=h; n+=1.; } d=GOLD*d; }
  if(n<.5) return 1.;
  float wide=clamp(sum/n*shadowRadius,least,reach),lit=0.; d=vec2(1.,0.);
  for(int i=0;i<SHADOW_TAPS;i++){ lit+=step(p.z,texture2D(shadowMap,p.xy+turn*d*wide*sqrt((float(i)+.5)/float(SHADOW_TAPS))).r); d=GOLD*d; }
  #ifdef SKIN
  lit=mix(float(SHADOW_TAPS),lit,min(1.,n/6.)); // where only a few of them find anything, neighboring pixels don't agree whether there is a shadow at all
  #endif
  return mix(1.,lit/float(SHADOW_TAPS),shadowIntensity);
}
#define getShadow softShadow
// Whether a surface turned this way takes any light from a lamp in direction d. If not, nobody has to look for its shadow. A material that lets light creep round its edges says so with a definition of its own.
#ifndef FACES_LAMP
  #ifdef USE_CLEARCOAT
    #define FACES_LAMP(d) (max(dot(geometryNormal,d),dot(geometryClearcoatNormal,d))>0.)
  #else
    #define FACES_LAMP(d) (dot(geometryNormal,d)>0.)
  #endif
#endif
`;

// A headband: soft towelling, with the light catching its rounded edge
export function patchBand(m, u) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClay; uniform vec3 uRim; uniform float uFace;')
    .replace('#include <map_fragment>', 'float e=smoothstep(0.,.22,vNormalMapUv.y)*(1.-smoothstep(.78,1.,vNormalMapUv.y)); diffuseColor.rgb=mix(diffuseColor.rgb*mix(.45,1.,e),vec3(.46),uClay);')
    .replace('#include <opaque_fragment>', RIM('diffuseColor.rgb*.85+.045', '1.') + '#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'headband'; return m;
}
// Lashes: the ribbon follows the lid it grows on (aPair: two vertices of the head and how far between them) and is cut into hairs.
export function patchLash(m, u) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aAt; attribute vec3 aPair; varying vec4 vAt; uniform sampler2D tEx; uniform float uW[11]; uniform vec4 uBall[2]; ${LID}
      vec3 moved(float v,int e){ int i=int(v+.5),width=textureSize(tEx,0).x; return texelFetch(tEx,ivec2(i%width,i/width+e*6),0).xyz; }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=aAt; vec3 mv=vec3(0.); for(int e=0;e<11;e++) if(abs(uW[e])>.004) mv+=(e==0?lidWeight(uW[e],position.x):uW[e])*mix(moved(aPair.x,e),moved(aPair.y,e),aPair.z); transformed+=mv;
      if(aAt.w>.5){ // shade: from the lid's edge across the eyeball, lying on it
       vec4 b=position.x>0.?uBall[0]:uBall[1]; float t=aAt.y; transformed.y+=t*(aAt.z>.5?${WOMEN ? '-.0048' : '-.0066'}:.0029); vec2 d=transformed.xy-b.xy; float r=b.w+.0005; transformed.z=mix(transformed.z,b.z+sqrt(max(1e-8,r*r-dot(d,d))),smoothstep(0.,.24,t)); }
      else if(aAt.z>.5) transformed.y+=mv.y*.75*aAt.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vAt; uniform float uContour; ${NOISE}
      float hairs(float x,float t,float seed){ float i=floor(x),f=fract(x)-.5,h=h11(i+seed),l=.55+.45*h11(i+seed+5.); float w=mix(.13,${WOMEN ? '.26' : '.20'},vAt.z)*(1.-t/l),a=fwidth(x)*.75+1e-4; return t>l||h11(i+seed+9.)>mix(.72,.94,vAt.z)?0.:smoothstep(w+a,w-a,abs(f+(h-.5)*.45))*min(1.,2.2*w/max(a,.3)+.15); }`)
      .replace('#include <map_fragment>', `
      if(vAt.w>.5){ float t=vAt.y,up=vAt.z,k=1.-t,end=smoothstep(.02,.16,vAt.x)*smoothstep(.98,.84,vAt.x);
        // A narrow meniscus on the lower lid. Average it over
        // the width of a pixel so a blink doesn't turn it on and off.
        float width=.018+.17*pow(min(fwidth(t),2.),2.);
        float offset=t-.225;
        float wet=(1.-up)*end*exp(-offset*offset/width)*sqrt(.018/width)
          *(.26+.74*smoothstep(.38,.72,vn(vec2(vAt.x*21.,2.))));
        diffuseColor=vec4(mix(vec3(.042,.014,.012),vec3(.87,.92,.96),wet),
          max(mix(.29*k*k,.75*pow(k,1.35),up),wet*.78)); }
      else { float up=vAt.z,n=up>.5?${WOMEN ? '(43.+19.*uContour)' : '62.'}:44.,t=vAt.y,bend=(h11(floor(vAt.x*9.))-.5)*.10*t; float a=max(hairs((vAt.x+bend*.12)*n,t,3.),hairs(vAt.x*n*.77+t*.9,t,41.)*.9); float root=(1.-smoothstep(.0,.16,t))*.55*up; diffuseColor.a=max(a*${WOMEN ? 'mix(.32,.80+.16*uContour,up)' : 'mix(.55,.92,up)'},root)*smoothstep(0.,.05,vAt.x)*smoothstep(1.,.96,vAt.x); if(diffuseColor.a<.02) discard; }`);
  };
  m.customProgramCacheKey = () => 'lash'; return m;
}
// The ball: pebbled leather, eight panels, black channels.
export function patchBall(m, u) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    const coords = 'varying vec4 vBall; flat varying mat3 vBallToView; varying vec3 vRadius;';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + coords)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 point=vec4(position,1.);
      vBallToView=normalMatrix;
      #ifdef USE_INSTANCING
        point=instanceMatrix*point;
        vBallToView*=mat3(instanceMatrix);
        vRadius=vec3(0.);
      #else
        vRadius=mat3(modelMatrix)*position;
      #endif
      vBall=vec4(normal,(modelMatrix*point).y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${coords} uniform float uClay; ${NOISE}
      // Only the vertex shader knows about instancing. A zero radius
      // marks the practice rack, which shares this material.
      uniform vec4 uGrip[${SEGMENTS * 2}];
      uniform int uGripCount;
      float fingerShade(vec3 n){
        vec3 at=n*${CT.B};
        float shade=0.;
        for(int i=0;i<uGripCount;i++){
          vec4 a=uGrip[2*i],b=uGrip[2*i+1];
          vec3 axis=b.xyz-a.xyz;
          float t=clamp(dot(at-a.xyz,axis)/max(dot(axis,axis),1.e-8),0.,1.);
          vec4 finger=mix(a,b,t);
          vec3 d=finger.xyz-at;
          float r=finger.w, gap=max(length(finger.xyz)-${CT.B}-r,0.);
          // A touching pad blocks a wide angle of the light. As the
          // hand opens, the patch widens and loses its dark centre.
          float width=1.18*r+.45*gap;
          float coverage=width*width/(width*width+max(dot(d,d)-r*r,0.));
          float close=1.-smoothstep(.001,${REACH},gap);
          float above=smoothstep(-r,.45*r,dot(d,n));
          shade=max(shade,coverage*coverage*close*above);
        }
        return shade;
      }
      // Tangent pointing away from the nearest channel, and distance in ball radii.
      vec4 channel(vec3 p){
        vec3 g=vec3(sign(p.x),-.92*p.y,0.);
        g-=p*dot(p,g);
        float bow=abs(p.x)-.44-.46*p.y*p.y;
        vec4 line=vec4(g*sign(bow),abs(bow))/max(.01,length(g));
        if(abs(p.x)<line.w) line=vec4(sign(p.x),0.,0.,abs(p.x));
        if(abs(p.y)<line.w) line=vec4(0.,sign(p.y),0.,abs(p.y));
        return line;
      }
      // The closest point shapes the raised pebble. Where two points are
      // nearly as close, cut a shallow crease and tilt the surface into it.
      vec4 leather(vec3 p){
        vec3 q=p*56., cell=floor(q), f=fract(q);
        vec4 first=vec4(4.), second=first;
        for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
          vec3 g=vec3(x,y,z), i=cell+g;
          vec3 r=vec3(h31(i),h31(i+7.),h31(i+13.));
          vec3 d=g+.12+.76*r-f;
          vec4 site=vec4(d,dot(d,d));
          if(site.w<first.w){ second=first; first=site; }
          else if(site.w<second.w) second=site;
        }
        vec3 across=second.xyz-first.xyz;
        float t=clamp((second.w-first.w)*2.1/length(across),0.,1.);
        float dome=1.-smoothstep(.02,.53,first.w);
        vec3 slope=normalize(across)*1.55*t*(1.-t)-first.xyz*1.65*dome;
        return vec4(slope-p*dot(p,slope),mix(dome,smoothstep(0.,1.,t),.34));
      }`)
      .replace('#include <map_fragment>', `
      vec3 p=normalize(vBall.xyz), dx=dFdx(p), dy=dFdy(p);
      float pixel=max(length(dx),length(dy));
      vec4 line=channel(p);
      // Project the pixel onto the channel's cross section. Differentiating
      // the absolute distance itself would miss pixels straddling the centre.
      float aa=max(.001,length(vec2(dot(line.xyz,dx),dot(line.xyz,dy))));
      float width=clamp(.39*aa,.020,.06);
      float rubber=(1.-smoothstep(width-.62*aa,width+.62*aa,line.w))*min(1.,.16/aa);
      float edge=1.-smoothstep(.020,.054,line.w);
      float relief=1.-smoothstep(.012,.045,pixel);
      float detail=(1.-smoothstep(.003,.016,pixel))*(1.-edge);
      vec4 grain=vec4(0.);
      if(detail>0.) grain=leather(p);
      // Uneven dye, scuffed high spots and darker leather down in the folds.
      float dye=(vn3(p*6.)-.5)*(1.-smoothstep(.06,.18,pixel));
      float wear=(vn3(p*24.)-.5)*(1.-smoothstep(.016,.065,pixel));
      float pores=(vn3(p*94.)-.5)*(1.-smoothstep(.004,.016,pixel));
      float crest=(grain.w-.60)*detail;
      vec3 hide=vec3(.383,.084,.028)*(1.+vec3(.19,.26,.31)*dye+.16*wear+.27*pores+.27*crest);
      // Burnished shoulders catch the light just outside the recessed channels.
      float rim=smoothstep(.021,.036,line.w)*(1.-smoothstep(.036,.080,line.w))*relief;
      float polish=smoothstep(.02,.60,wear+.4*dye+.18*rim);
      hide*=1.-.51*edge*relief+vec3(.08,.15,.21)*polish;
      vec2 uvStamp=vec2(-p.z,dot(p.xy,vec2(-.39,.921)))/vec2(1.04,.39)+.5;
      float ink=texture2D(map,uvStamp).a*smoothstep(.65,.76,p.x)*(1.-smoothstep(.04,.12,pixel));
      hide=mix(hide,vec3(.019,.010,.006),ink*(.90-.16*pores-.08*crest-.06*polish));
      // Recessed inflation valve on the panel below the stamp.
      vec3 fromValve=p-vec3(.96,-.28,0.);
      float valveDist=length(fromValve);
      float valve=(1.-smoothstep(.034-pixel,.034+pixel,valveDist))*relief;
      hide=mix(hide,vec3(.044,.027,.021)*smoothstep(.004,.017,valveDist),valve);
      diffuseColor.rgb=mix(mix(hide,vec3(.012,.009,.008),rubber),vec3(.42),uClay);`)
      .replace('#include <roughnessmap_fragment>', `
      float roughnessFactor=mix(.61-.10*crest-.045*polish-.07*rim-.09*pores,.74,max(rubber,valve));`)
      .replace('#include <normal_fragment_maps>', `
      float bevel=smoothstep(.010,.028,line.w)*edge*relief;
      vec3 slope=grain.xyz*.21*detail*(1.-.46*ink-valve)-line.xyz*.47*bevel;
      slope-=fromValve*9.*relief*(1.-smoothstep(.029,.051,valveDist));
      normal=normalize(normal+vBallToView*slope);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      // Only the underside loses its reflected light at floor contact.
      float clearance=smoothstep(0.,.055,vBall.w);
      reflectedLight.indirectDiffuse*=mix(.08,1.,clearance);
      reflectedLight.indirectSpecular*=clearance;
      float resolve=1.-smoothstep(.065,.18,pixel);
      if(uGripCount>0&&resolve>0.&&dot(vRadius,vRadius)>0.){
        float shade=resolve*fingerShade(normalize(vRadius));
        reflectedLight.directDiffuse*=1.-.64*shade;
        reflectedLight.indirectDiffuse*=1.-.86*shade;
        reflectedLight.directSpecular*=1.-.94*shade;
        reflectedLight.indirectSpecular*=1.-.94*shade;
      }`);
  };
  return m;
}

export const COURT_PARS = `
 ${PANEL_LIGHT}${LOWER_LIGHT}
 uniform int uHardwood; // 7 full, 3 medium, 1 low
 uniform ivec4 uBlobBands[16];
 uniform vec3 uHeel[20]; uniform sampler2D uWear,uWood,uLogo,uArt,uRefl,uSoft,uReflD; uniform vec2 uReach; uniform vec3 uTint; uniform mat4 uReflM; uniform vec3 uBlob[34]; uniform float uBlobR[34],uBlobFar[10]; uniform vec4 uSpot; uniform float uRimZ,uClay,uReflOn,uArena; varying vec3 vW;
 #ifdef OPEN
 uniform vec3 uLine; uniform float uWorn,uPool;
 // asphalt or concrete: how light it is, about 1. x: every grain, y: only what is broad enough to be seen from afar
 #ifdef STONE
 uniform sampler2D uStone,uStoneN; uniform float uStoneK; // the same from a photograph, with bumps
 vec2 stone(vec2 p){ vec3 k=vec3(.30,.59,.11); float g=dot(texture2D(uStone,p*uStoneK).rgb,k)/.30,b=dot(textureLod(uStone,p*uStoneK*.37,4.).rgb,k)/.30,c=.74+.30*vn(p*.23+7.)+.16*vn(p*.9)+(vn(p*3.7)-.5)*.10; float n=vn(p*.42+vec2(vn(p*1.9),vn(p*1.9+5.))*.42),w=abs(n-.5),aa=length(fwidth(p)),e=w/(.42*1.6); float crack=(1.-smoothstep(.004,.010+aa*.8,e))*smoothstep(.42,.62,vn(p*.19+21.))*clamp(.010/(aa+.004),.0,1.); // where the ground has moved
  float stain=smoothstep(.60,.86,vn(p*.55+31.)*.7+vn(p*2.9)*.3); float scuffs=smoothstep(.56,.80,vn(p*vec2(1.1,7.)+3.))*smoothstep(.45,.7,vn(p*.7+11.)); c*=(1.-.78*crack)*(1.-.34*stain)*(1.-.16*scuffs)*(.92+.16*vn(floor(p/vec2(7.7,6.3)+.5)*9.1)); return vec2(g*c,b*c); }
 #else
 vec2 stone(vec2 p){ float fw=length(fwidth(p)),near=smoothstep(.030,.004,fw),mid=smoothstep(.25,.03,fw); float broad=.80+.24*vn(p*.31+7.)+.16*vn(p*1.3)+(vn(p*5.)-.5)*.16*mid; return vec2(broad+near*((vn(p*52.)-.5)*.34+(vn(p*131.)-.5)*.46),broad); }
 #endif
 #endif
 float ln(float d,float w){float a=fwidth(d)*.75+1e-5;return 1.-smoothstep(w-a,w+a,abs(d));}
 float fill(float d){float a=fwidth(d)*.75+1e-5;return 1.-smoothstep(-a,a,d);}
 float bx(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
 // half-court markings, measured from the baseline (y) and the centre line of the hoop (x), in metres
 vec2 marks(vec2 p){ // x: painted line, y: painted key
  const float w=.0254; float L=0.; vec2 h=vec2(0.,1.6); float key=bx(p-vec2(0.,2.895),vec2(2.44,2.895));
  L=max(L,ln(key,w)); vec2 f=p-vec2(0.,5.79); float c=length(f)-1.83;
  float up=step(0.,f.y); float ang=atan(f.x,-f.y); L=max(L,ln(c,w)*max(up,step(.5,fract(ang*3.2+.25))));
  float r=length(p-h); float y0=1.6+sqrt(7.24*7.24-6.71*6.71); L=max(L,ln(r-7.24,w)*step(y0,p.y)); L=max(L,ln(abs(p.x)-6.71,w)*step(p.y,y0)*step(0.,p.y));
  L=max(L,ln(r-1.22,w)*step(1.6,p.y)); L=max(L,ln(abs(p.x)-1.22,w)*step(p.y,1.6)*step(1.22,p.y));
  for(int i=0;i<4;i++){float yy=2.13+(i>0?.30:0.)+float(i)*.91-(i>0?.30:0.);L=max(L,(1.-step(.05,abs(p.y-yy)*(i==0?.33:1.)))*step(2.44,abs(p.x))*step(abs(p.x),2.62));}
  return vec2(L,fill(key));}
`;
// The floor's material. With OPEN among its defines it is bare ground with paint on it: uTint is then the ground's colour, uLine that of the lines, uWorn how far the paint has gone, and uPool 1 where lamps leave the edges dark.
export function patchCourt(m, u) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}${COURT_PARS}`)
      .replace('#include <map_fragment>', `
      float base=uRimZ+1.6; float zc=base-14.325; vec2 q=vec2(vW.x,vW.z-zc); float sgn=q.y>0.?1.:-1.; vec2 p=vec2(q.x*sgn,14.325-abs(q.y));
      #ifdef OPEN
      // paint on the bare ground, thin where it has been played on
      vec2 st=stone(vW.xz); vec2 mk=marks(p); float inC=fill(bx(q,vec2(7.62,14.325))); vec3 col=uTint*st.x; float lum=st.x;
      float worn=smoothstep(.50,.98,vn(vW.xz*.33+3.)*.36+vn(vW.xz*1.7)*.14+vn(vW.xz*11.)*.18+vn(vW.xz*47.)*.32)*uWorn; vec2 au=vec2(.5-p.x/20.,max(.0009,1.-(p.y+3.2)/17.525)); vec4 ar=texture2D(uArt,au);
      if(abs(p.x)<9.98&&p.y>-3.18) col=mix(col,ar.rgb*(.42+.55*st.x)*.86,ar.a*(1.-worn)); vec3 white=uLine*(.45+.55*st.x);
      #else
      // The photograph has 60 strips of 57 mm maple. Stagger the lengths
      // and starting points without letting jumps between strips affect mip choice.
      vec2 wuv=q/3.42;
      float strip=wuv.x*60., row=floor(strip), footprint=fwidth(strip);
      float nearBoard=1.-smoothstep(.32,1.,footprint);
      float timber=h11(row+57.), run=.78+.28*h11(row+311.);
      vec2 scaleUV=vec2(1.,run), plankUV=wuv*scaleUV+vec2(0.,timber);
      vec3 wood=textureGrad(uWood,plankUV,dFdx(wuv)*scaleUV,dFdy(wuv)*scaleUV).rgb;
      vec3 wl=textureLod(uWood,plankUV,6.).rgb;
      float grain=textureLod(uWood,vec2((row+.5)/60.,plankUV.y),4.).g;
      float board=nearBoard*clamp((grain-.40)*3.6+.32*(h11(row)-.5),-.65,.65);
      float edgeWidth=max(.026,.66*footprint);
      float joint=(1.-smoothstep(0.,edgeWidth,.5-abs(fract(strip)-.5)))*(.026/edgeWidth)*nearBoard;
      bool fullWood=uHardwood==7, lowWood=uHardwood==1;
      // Traffic dulls the finish near the lane, elbows and perimeter.
      // Keep the texture fixed to the floor as the camera pans.
      float lane=1.-smoothstep(0.,1.65,bx(p-vec2(0.,3.4),vec2(2.25,2.45)));
      float arc=1.-smoothstep(.15,1.7,abs(length(p-vec2(0.,1.6))-7.25));
      float traffic=max(lane,.76*arc)*fill(bx(q,vec2(7.62,14.325)));
      vec3 wear=vec3(0.);
      if(fullWood) wear=texture2D(uWear,q/6.).rgb;
      else if(!lowWood) wear=texture2D(uWear,q/6.,1.).rgb;
      wear*=.48+1.55*traffic;
      float macro=lowWood?1.:.91+.18*vn(q*vec2(.55,.16)+3.);
      // Keep the club stain and let the lighter and darker boards differ
      // slightly in warmth. The paint covers most of this grain.
      vec3 stain=vec3(.535,.476,.435)*uTint;
      wood*=stain*macro*(1.+vec3(.10,.16,.23)*board);
      vec2 mk=marks(p); float inC=fill(bx(q,vec2(7.62,14.325)));
      float lum=dot(wood,vec3(.33))/max(1e-4,dot(wl*stain,vec3(.33))); vec3 col=wood; vec2 au=vec2(.5-p.x/20.,max(.0009,1.-(p.y+3.2)/17.525)); vec4 ar=texture2D(uArt,au);
      if(abs(p.x)<9.98&&p.y>-3.18) col=mix(col,ar.rgb*(.70+.40*lum)*.86,ar.a); else col=texture2D(uArt,vec2(.004,.995)).rgb*.55;
      vec3 white=vec3(.80,.80,.77)*(.86+.14*lum);
      #endif
      float L=mk.x*inC; L=max(L,ln(bx(q,vec2(7.645,14.35)),.025)); L=max(L,ln(q.y,.0254)*inC); L=max(L,ln(length(q)-1.83,.0254));
      vec4 lg=texture2D(uLogo,vec2(-q.x,q.y)/7.2+.5); if(abs(q.y)<3.55&&abs(q.x)<3.55) col=mix(col,lg.rgb*(.75+.3*lum)*.92,lg.a);
      #ifdef OPEN
      L*=1.-.75*worn;
      #endif
      col=mix(col,white,L);
      #ifndef OPEN
      float ink=max(L,max(ar.a,lg.a));
      float fleck=fullWood?.08*(vn(vW.xz*90.)-.5)*nearBoard:0.;
      col*=1.+ink*(.075*board+fleck);
      col*=1.-.26*joint*(1.-.68*ink)-min(.36,.40*wear.g+.14*wear.b);
      col+=vec3(.115)*wear.r;
      #endif
      diffuseColor.rgb=mix(col,vec3(.13),uClay);`)
      .replace('#include <roughnessmap_fragment>', `#ifdef OPEN
      float roughnessFactor=.84;
      #else
      float polish=.5;
      if(!lowWood) polish=.66*vn(q*vec2(1.4,.6))+.34*(fullWood?vn(q*vec2(12.,2.)):.5);
      float scuff=clamp(.13+.52*polish-.24*board+.12*traffic+.055*ink+.28*joint
                        +dot(wear,vec3(.85,1.25,1.45)),0.,1.);
      float roughnessFactor=lowWood?.5:.135+.285*scuff;
      #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef STONE
      { vec3 b=texture2D(uStoneN,vW.xz*uStoneK).xyz*2.-1.; normal=normalize((viewMatrix*vec4(normalize(vec3(b.x*.9,b.z,-b.y*.9)),0.)).xyz); }
      #endif`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      float occ=1.; float tight=1.; // the ball, then the men: two feet and the hips of each, unless he is too far off for any of them to count; then one for each referee
      // Intersect the two strips and visit their set bits in the original order.
      ivec2 stripXZ=clamp(ivec2(floor(vW.xz))+16,ivec2(0),ivec2(31));
      int casters=uBlobBands[stripXZ.x>>2][stripXZ.x&3] & uBlobBands[8+(stripXZ.y>>2)][stripXZ.y&3];
      while(casters!=0){
        int m=int(log2(float(casters & -casters))+.5);
        casters &= casters-1;
        bool man=m>0&&m<11;
        if(man){
          vec2 h=uBlob[20+m].xz-vW.xz;
          if(dot(h,h)>uBlobFar[m-1]) continue;
        }
        for(int k=man?0:2;k<3;k++){
          int i=m>0?(k<2?m*2-1+k:20+m):0;
          vec3 d=uBlob[i]-vW;
          float q2=dot(d.xz,d.xz);
          if(q2>2.2)continue;
          float l=length(d),o=clamp(max(d.y,.02)/l*uBlobR[i]*uBlobR[i]/(l*l)*1.05,0.,.95);
          occ*=1.-o;
          if(i==0 && q2<.04){
            float lift=max(0.,d.y-${CT.B});
            float radius=.078+.38*lift;
            tight*=1.-.94*(1.-smoothstep(0.,radius*radius,q2))*(1.-smoothstep(0.,.12,lift));
          }
          if(i<21 && i>0 && q2<.25){
            vec3 heel=uHeel[i-1]-vW;
            vec2 axis=d.xz-heel.xz;
            float t=clamp(-dot(heel.xz,axis)/max(dot(axis,axis),.0001),-.10,1.15);
            float lift=max(0.,mix(heel.y,d.y-.05,clamp(t,0.,1.)));
            float dist=length(heel.xz+t*axis);
            float contact=1.-smoothstep(.024,.087+.42*lift,dist);
            tight*=1.-.93*contact*(1.-smoothstep(.0,.16,lift));
          }
        }
      }
      reflectedLight.indirectDiffuse*=occ; occ*=mix(1.,tight,.6); float oc=max(abs(vW.x)-8.4,abs(vW.z-uZc)-15.1),pool=1.-.55*smoothstep(0.,4.5,oc);
      #ifdef OPEN
      pool=mix(1.,1.-.8*smoothstep(-1.,8.,oc),uPool);
      #endif
      // The edges of the overhead light banks fall across the apron.
      // Keep an even exposure between the two baskets.
      pool*=1.-.45*uArena*smoothstep(6.1,9.7,max(abs(vW.x),abs(vW.z-uZc)-6.6));
      reflectedLight.indirectDiffuse*=pool; pool*=mix(1.,.07+.93*smoothstep(uSpot.z,uSpot.z*.72,length(vW.xz-uSpot.xy)),uSpot.w); reflectedLight.indirectDiffuse*=mix(1.,.35,uSpot.w); reflectedLight.directDiffuse*=mix(1.,occ,.60)*tight*pool*mix(1.,.76,smoothstep(.34,.66,dot(diffuseColor.rgb,vec3(.30,.55,.15)))); reflectedLight.directSpecular*=.42;
      #ifdef OPEN
      // painted ground only shines a little, and only seen from low down
      { vec3 V=normalize(cameraPosition-vW); vec4 rp=uReflM*vec4(vW,1.); reflectedLight.indirectSpecular=texture2D(uSoft,rp.xy/rp.w).rgb*pow(1.-clamp(V.y,0.,1.),3.)*uReflOn*occ*tight; }
      #else
      if(uLedOn>0.){
        // The lacquer reflection is separate. Diffuse spill goes under
        // the finish and respects the shadows at shoes and the ball.
        vec3 spill=courtsideLight(vW,vec3(0.,1.,0.));
        reflectedLight.indirectDiffuse+=(diffuseColor.rgb+vec3(.055))*spill*occ*tight*3.;
      }
      if(lowWood){
        // Keep the rough, prefiltered venue lighting. Small bright lamps alias in the low-resolution mirror.
        reflectedLight.indirectSpecular*=uReflOn*mix(.14,1.,occ*tight);
      }else{
        vec3 V=normalize(cameraPosition-vW); float ndv=clamp(V.y,.02,1.);
        float F=.16+.78*pow(1.-ndv,2.65);
        vec4 rp=uReflM*vec4(vW,1.); vec2 uv=rp.xy/rp.w;
        // Sample depth before distorting the mirror. The reflected camera is
        // the same distance below the floor as the eye is above it. Recover
        // height in metres so soles stay sharp even on a very low camera.
        float depth=texture2D(uReflD,uv).r;
        float ratio=vViewPosition.z*(uReach.x+(1.-depth)*(uReach.y-uReach.x))/(uReach.x*uReach.y);
        float height=max(0.,cameraPosition.y*(1.-ratio)/max(.001,ratio));
        float blur=smoothstep(.025,.63,height);
        // The finish spreads reflected players more on worn strips.
        // Keep a sharp contact at the sole even at a grazing angle.
        float varnish=uArena*(1.-scuff);
        float spread=blur*(.6+.85*scuff+uArena*.38*(scuff-.48));
        // Small variations in the finish run along the boards. Suppress
        // the ripple at contact and as individual strips become subpixel.
        vec2 ripple=vec2(board*.0012,(polish-.5)*.0016);
        if(fullWood) ripple+=nearBoard*(vec2(vn(q*vec2(17.5,3.)),vn(q*vec2(17.5,3.)+9.))-.5)*.0024;
        uv+=ripple*blur;
        // The broad pass carries averaged depth in alpha. Ease across
        // reflected silhouettes without spreading the crowd over a shoe.
        vec4 far4=texture2D(uSoft,uv);
        float away=clamp(1.-vViewPosition.z*(uReach.x+far4.a*(uReach.y-uReach.x))/(uReach.x*uReach.y),0.,1.);
        float meanHeight=cameraPosition.y*away/max(.001,1.-away);
        // Use filtered depth for the silhouette too. Hard depth leaves
        // a stair-step outline around an otherwise soft reflected leg.
        float nearby=1.-smoothstep(.10,2.25,meanHeight);
        float soft=blur*mix(smoothstep(.10,.70,away),1.-nearby,.58);
        soft=mix(soft,soft*soft,.58*varnish*nearby);
        float lod=.06+.48*scuff+spread;
        vec2 px=1./vec2(textureSize(uRefl,0));
        float stride=.32+2.25*spread;
        vec3 r=far4.rgb;
        if(soft<1.){
          int radius=uHardwood/2;
          r=vec3(0.); float wsum=0.;
          for(int i=-radius;i<=radius;i++){
            float w=exp(-float(i*i)*.16);
            r+=min(textureLod(uRefl,uv+vec2(0.,float(i)*stride*px.y),lod).rgb,vec3(3.))*w;
            wsum+=w;
          }
          r=mix(r,far4.rgb*wsum,soft)/wsum;
        }
        // Reflected light replaces some of the light from the wood. This
        // lets a dark jersey read against pale maple as well as the paint.
        // At court level the lacquer reflects much more of the stands.
        // Seen from above, preserve the wood beneath the ceiling lights.
        float grazing=1.-smoothstep(.08,.62,ndv);
        float finish=1.+varnish*(.42*nearby+.18*grazing)-.18*uArena*(1.-nearby)*(1.-grazing);
        float coat=min(.95,F*(1.35-.78*scuff)*finish)*uReflOn;
        float through=1.-coat*(.37+.48*nearby)*(1.-.36*ink);
        reflectedLight.indirectDiffuse*=through;
        reflectedLight.directDiffuse*=through;
        reflectedLight.indirectSpecular=r*coat*mix(.14,1.,occ*tight); }
      #endif`);
  };
  return m;
}

export const FS_VERT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const BACK = `uniform mat4 uIV; uniform float uBg,uZc,uSteady; float beyond(vec2 u,float d){ vec4 p=uIV*vec4(u*2.-1.,d*2.-1.,1.); vec3 w=p.xyz/p.w; // Soften the flat upper crowd while keeping the first rows and lighting rig in focus.
 float o=max(abs(w.x)-12.5,abs(w.z-uZc)-19.6);
 float stands=smoothstep(0.,9.,o);
 return d>=.99999?1.:max(stands,.065*smoothstep(9.,16.,w.y)); }`;
export const COC = `
uniform float uNear,uFar,uFocus,uAper,uMaxC; 
float lin(float d){return uNear*uFar/(uFar-d*(uFar-uNear));}
float coc(float z){return clamp(uAper*(z-uFocus)/max(z,.05),-uMaxC,uMaxC);}
`;
// Spread the sharp reflection vertically at the mip level that keeps the
// lamps between steps visible. Alpha carries one minus depth. The second
// pass reads the already limited colours and depth together (see Gloss).
export const SPREAD_FRAG = `varying vec2 vUv;uniform sampler2D tC,tD;uniform vec2 px;
uniform float uLod,uStep,uArena,uWeights[10];
uniform vec2 uPairs[3];
void main(){
 vec4 s=vec4(0.);
 if(uStep>0.){
   float peak=mix(3.4,9.,uArena);
   for(int i=-9;i<=9;i++){
     vec2 u=vUv+vec2(0.,float(i)*uStep);
     vec3 c=textureLod(tC,u,uLod).rgb;
     s+=vec4(min(c,vec3(peak)),1.-texture2D(tD,u).r)*uWeights[abs(i)];
   }
 }else{
   for(int i=0;i<3;i++){
     vec2 o=vec2(uPairs[i].x*px.x,0.);
     s+=(texture2D(tC,vUv-o)+texture2D(tC,vUv+o))*uPairs[i].y;
   }
 }
 gl_FragColor=s;
}`;
// Contact shading: how much of the light around it something close by takes from each spot, worked out from the depths of the finished picture, at half its size. It darkens where men press together, under a chin and between an arm and a chest.
// Red: the light that is left. Green: how far off this is, so that nothing spreads over an edge. uSpan: a metre at a distance of a metre, in shares of the picture. uTurn: turns the pattern from frame to frame.
export const SHADE_FRAG = `varying vec2 vUv;uniform sampler2D tD;uniform vec2 px,uSpan;uniform float uTurn,uArena;${COC}${BACK}
const float R=.42; const int N=14;
vec3 place(vec2 u,float d){vec4 p=uIV*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}
vec3 spot(ivec2 i){return place((vec2(i)+.5)*px,texelFetch(tD,i,0).r);}
void main(){ivec2 at=ivec2(gl_FragCoord.xy)*2,last=textureSize(tD,0)-1;vec2 u=(vec2(at)+.5)*px;float d=texelFetch(tD,at,0).r,z=lin(d),off=smoothstep(26.,38.,z);vec3 P=place(u,d);
 float o=max(max(abs(P.x)-10.,abs(P.z-uZc)-17.2),P.y-7.5);off=max(off,clamp(o*.7,0.,1.));if(d>=.99999||off>=1.){gl_FragColor=vec4(1.,z,0.,1.);return;}
 // which way the surface faces, from whichever neighbour on each side is on it too
 vec3 a=spot(min(at+ivec2(1,0),last))-P,b=P-spot(max(at-ivec2(1,0),ivec2(0))),c=spot(min(at+ivec2(0,1),last))-P,e=P-spot(max(at-ivec2(0,1),ivec2(0)));vec3 n=cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(e,e)?c:e);n/=max(length(n),1e-12);
 float turn=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTurn),sum=0.;vec2 r=min(uSpan*R/z,vec2(.22));
 for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N),t=turn+float(i)*2.3999632;ivec2 q=clamp(ivec2((u+vec2(cos(t),sin(t))*f*r)/px),ivec2(0),last);vec3 v=spot(q)-P;float vv=dot(v,v),k=max(1.-vv/(R*R),0.);// A close blocker above the surface cuts off more of the overhead
   // light than one beside it. Keep the same fourteen depth samples.
   float sky=smoothstep(.0,.10,v.y)*(1.-smoothstep(.02,.11,vv));
   float shelter=1.+.56*uArena*sky*smoothstep(.06,.55,P.y);
   sum+=shelter*k*k*max(dot(v,n)-.012-.0009*z,0.)/sqrt(vv+1e-4);
 }
 float left=clamp(1.-sum/float(N)*4.2,0.,1.);left*=sqrt(left); // deeper than the light alone would say, or the tone curve hides it
 ${WOMEN ? `// At close range a tight crease can fill the sample disk.
 // Keep some indirect light in it, fading to the court setting by 4 m.
 float tight=1.-left;
 left+=.24*tight*tight*(1.-smoothstep(1.45,4.,z));` : ''}
 if(P.y<.03)left=mix(1.,left,.45); // the floor has soft dark spots of its own under everybody
 gl_FragColor=vec4(mix(left,1.,off),z,0.,1.);}`;
// smooth it along one direction, but not over an edge
export const EVEN_FRAG = `uniform sampler2D tC;uniform vec2 px,uWay;
void main(){ivec2 at=ivec2(gl_FragCoord.xy),go=ivec2(uWay),last=textureSize(tC,0)-1;vec2 c=texelFetch(tC,at,0).rg;float s=c.r,w=1.;for(int i=-4;i<=4;i++){if(i==0)continue;vec2 t=texelFetch(tC,clamp(at+go*i,ivec2(0),last),0).rg;float k=exp(-float(i*i)*.10)*max(0.,1.-abs(t.g-c.g)/(.04+.012*c.g));s+=t.r*k;w+=k;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`;
// Laying it over the picture. Needs tD, px (one pixel of the full picture) and COC. What shines by itself isn't darkened.
export const SHADED = `uniform sampler2D tS;uniform float uShade;
float shadeAt(vec2 u){if(uShade<=0.)return 1.;float z=lin(texture2D(tD,u).r),s=0.,w=0.;vec2 p=u/px*.5-.25,f=fract(p);ivec2 i=ivec2(floor(p)),last=textureSize(tS,0)-1;for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);vec2 t=texelFetch(tS,clamp(i+o,ivec2(0),last),0).rg,g=mix(1.-f,f,vec2(o));float q=(g.x*g.y+1e-3)/(.01+.004*z+abs(t.g-z));s+=t.r*q;w+=q;}return mix(1.,s/w,uShade);}
vec3 shaded(vec3 c,float a){return c*mix(a,1.,smoothstep(4.,10.,max(c.r,max(c.g,c.b))));}
`;
// Motion blur. How far what is at u moves while the shutter is open, in pixels. tV: the moving things, from MOTION_FRAG; the camera's own movement covers the rest, as in STEADY_FRAG.
// Use the moving surface's velocity only when it matches the visible depth.
// Otherwise reproject that point using the previous camera.
const VELOCITY = `uniform sampler2D tV;uniform vec2 uShift;uniform mat4 uBack;
vec2 velocity(vec2 u,float d,float z){
 vec3 v=texture2D(tV,u).xyz;
 if(v.z>0.&&v.z>z-.15&&v.z<z+.06+z*.003)return v.xy;
 vec4 p=uBack*vec4(vec3(u,d)*2.-1.,1.);
 return p.xy/p.w*.5+.5-(u-uShift*px);
}`;
const WENT = `uniform sampler2D tD;uniform vec2 px;uniform float uOpen,uMost;
${VELOCITY}
vec2 trail(vec2 u,float d,float z){vec2 g=velocity(u,d,z);g*=uOpen/px;float l=length(g);return l>uMost?g*uMost/l:g;}
vec2 went(vec2 u,out float z){float d=texture2D(tD,u).r;z=lin(d);return trail(u,d,z);}`;
// the fastest thing in each tile of TILE pixels, and then in each tile and those around it: how far to look for something that may blur over a pixel
export const TILE = 32;
export const FAST_FRAG = `${COC}${WENT}
void main(){vec2 o=(gl_FragCoord.xy-.5)*${TILE}.,m=vec2(0.);float l=0.,z;for(int i=0;i<64;i++){vec2 g=went(min((o+vec2(i&7,i>>3)*4.+2.)*px,1.-.5*px),z);float k=dot(g,g);if(k>l){l=k;m=g;}}gl_FragColor=vec4(m,0.,1.);}`;
export const FASTEST_FRAG = `uniform sampler2D tC;
void main(){ivec2 at=ivec2(gl_FragCoord.xy),last=textureSize(tC,0)-1;vec2 m=vec2(0.);float l=-1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=texelFetch(tC,clamp(at+ivec2(x,y),ivec2(0),last),0).rg;float k=dot(g,g);if(k>l){l=k;m=g;}}gl_FragColor=vec4(m,0.,1.);}`;
// Each pixel gathers along the fastest movement near it. Something counts if it is in front and its own blur reaches here, or behind and this pixel's own blur uncovers it.
export const SMEAR_FRAG = `varying vec2 vUv;uniform sampler2D tC,tF;${COC}${WENT}
void main(){vec4 c=texture2D(tC,vUv);float dice=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec2 g=texelFetch(tF,clamp(ivec2(gl_FragCoord.xy/${TILE}.+(vec2(dice,fract(dice*7.13))-.5)*.5),ivec2(0),textureSize(tF,0)-1),0).rg;float l=length(g);if(l<.6){gl_FragColor=c;return;}dice=mix(.5,dice,smoothstep(10.,26.,l)); // thirteen looks are enough for a short way
 
 // a pixel on the outline of something belongs to it, or its smooth edge would be lost
 float z=1e9,depth=1.,own;vec2 me=vUv;for(int i=0;i<5;i++){vec2 u=vUv+(i==0?vec2(0.):vec2(i<3?i*2-3:0,i<3?0:i*2-7))*px;float d=texture2D(tD,u).r,q=lin(d);if(q<z-.05){z=q;depth=d;me=u;}}own=max(length(trail(me,depth,z)),.5);float w=1./own;vec3 s=c.rgb*w;
 for(int i=0;i<13;i++){if(i==6)continue;float t=(float(i)+dice)/13.-.5,far=abs(t)*l,q;vec2 u=clamp(vUv+g*t*px,.5*px,1.-.5*px);float m=max(length(went(u,q)),.5),soft=.03+.01*z,front=clamp(1.-(q-z)/soft,0.,1.),back=clamp(1.-(z-q)/soft,0.,1.);
  float k=front*clamp(1.-far*2./m,0.,1.)/m*2.+back*clamp(1.-far*2./own,0.,1.)/own*2.;s+=texture2D(tC,u).rgb*k;w+=k;}
 gl_FragColor=vec4(s/w,c.a);}`;
// Temporal anti-aliasing, first half: how far each thing has moved, in shares of the picture, and how far away it is (0: nothing here). CL0: where the cloth's control points start in the bones' texture.
export const MOTION_FRAG = `varying vec4 vNow,vOld;void main(){gl_FragColor=vec4((vOld.xy/vOld.w-vNow.xy/vNow.w)*.5,vNow.w,1.);}`;
export function motionVert(kind, CL0) {
  const cloth = kind === 'player', pose = (bones, n) => `
  ${cloth ? SWING(bones, n) : ''}
  vec4 pose${n}(){
    vec4 p=vec4(position,1.),r=vec4(0.);
    ${cloth ? `p.xyz+=displacement(${bones},CL0); vec3 radius=vec3(0.),posedNormal=vec3(0.); float squareRadius=0.;` : ''}
    for(int i=0;i<4;i++)if(skinWeight[i]>0.){
      mat4 b=readBone(${bones},skinIndex[i]);
      r+=b*p*skinWeight[i];
      ${cloth ? 'if(dot(aSupport,aSupport)>0.){vec3 v=mat3(b)*aSupport; radius+=v*skinWeight[i]; squareRadius+=dot(v,v)*skinWeight[i];} if(abs(position.x)>.455||aCl.x>.5)posedNormal+=mat3(b)*normal*skinWeight[i];' : ''}
    }
    ${cloth ? `if(squareRadius>0.)r.xyz+=restoreRadius(radius,squareRadius);
    if(abs(position.x)>.455)r.xyz=contact(r.xyz,posedNormal,${bones},CL0);
    if(aCl.x>.5)r.xyz+=clD${n}(aCl.y,aCl.z,posedNormal)*aCl.w;` : ''}return modelMatrix*vec4(r.xyz,1.);}`;
  const stiff = `vec4 p=vec4(position${kind === 'hair' ? '+aT' : ''},1.),now=modelMatrix*p,old=uWas*p;`, boned = cloth || kind === 'coach';
  return `varying vec4 vNow,vOld;uniform mat4 uNow,uOld;${boned ? `attribute vec4 skinIndex,skinWeight;uniform highp sampler2D tNow,tOld;${READ_BONE}${cloth ? `${SUPPORT}${MUSCLE}attribute vec4 aCl;\n#define CL0 ${CL0}\n` : ''}${pose('tNow', '1')}${pose('tOld', '0')}` : `uniform mat4 uWas;${kind === 'hair' ? 'attribute vec3 aT;' : ''}`}
void main(){${boned ? 'vec4 now=pose1(),old=pose0();' : stiff}vNow=uNow*now;vOld=uOld*old;gl_Position=projectionMatrix*viewMatrix*now;}`;
}
// The second half: find where this bit of the picture was in the last one (tH) and blend the two. What was there counts only as far as it looks like something near here now, so nothing leaves a trail.
// The steadied picture's alpha is how blurred each pixel should be, as in DOWN_FRAG: taken from the depth of a shifted frame, it would flicker round every edge.
export const STEADY_FRAG = `varying vec2 vUv;uniform sampler2D tC,tD,tH;uniform vec2 px;uniform float uFresh,uWeights[9];${VELOCITY}${COC}${BACK}${SHADED}
// brightness squeezed below 1, so that one glaring pixel doesn't outweigh the rest, as brightness and two colours
vec3 squeeze(vec3 c){c=clamp(c,0.,60.);c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),c.r-c.b,dot(c,vec3(-.25,.5,-.25)));}
vec3 release(vec3 c){float t=c.x-c.z;c=max(vec3(t+c.y*.5,c.x+c.z,t-c.y*.5),0.);return c/max(1.-max(c.r,max(c.g,c.b)),.016);}
// the last picture between its pixels, without softening it
vec3 before(vec2 u){vec2 at=u/px,c=floor(at-.5)+.5,f=at-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),m=b+d,p0=(c-1.)*px,p1=(c+d/m)*px,p2=(c+2.)*px;
 vec4 s=vec4(texture2D(tH,p1).rgb,1.)*m.x*m.y+vec4(texture2D(tH,vec2(p1.x,p0.y)).rgb,1.)*m.x*a.y+vec4(texture2D(tH,vec2(p0.x,p1.y)).rgb,1.)*a.x*m.y+vec4(texture2D(tH,vec2(p2.x,p1.y)).rgb,1.)*e.x*m.y+vec4(texture2D(tH,vec2(p1.x,p2.y)).rgb,1.)*m.x*e.y;return s.rgb/s.a;}
void main(){vec3 now=vec3(0.),mean=vec3(0.),sq=vec3(0.);float w=0.,front=1e9,depth=1.,blur=0.,b0=1e9,b1=-1e9,dim=shadeAt(vUv);vec2 nearest=vUv;
 // The current frame and history target have identical pixel centres.
 ivec2 at=ivec2(gl_FragCoord.xy),last=textureSize(tC,0)-1;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 tap=clamp(at+ivec2(x,y),ivec2(0),last);
  vec2 u=vUv+vec2(x,y)*px;
  vec3 c=squeeze(shaded(texelFetch(tC,tap,0).rgb,dim));
  mean+=c;sq+=c*c;float k=uWeights[(y+1)*3+x+1];now+=c*k;w+=k;
  // the nearest thing around here decides which way to look, so edges move with whatever is in front
  float d=texelFetch(tD,tap,0).r,z=lin(d);if(z<front){front=z;depth=d;nearest=u;}
   float q=uBg>0.?beyond(u,d):coc(z);b0=min(b0,q);b1=max(b1,q);if(x==0&&y==0)blur=q;}
 // Only the nearest of the nine samples needs a motion lookup.
 vec2 go=uFresh<.5?velocity(nearest,depth,front):vec2(0.);
 now/=w;mean/=9.;vec2 u=vUv+go;float speed=min(length(go/px)*.25,1.);
 if(uFresh<.5&&all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){vec3 far=sqrt(max(sq/9.-mean*mean,0.))*mix(1.5,.8,speed)+1e-4,h=squeeze(before(u))-mean,r=abs(h/far);h=mean+h/max(1.,max(r.x,max(r.y,r.z)));
  float same=1.-abs(now.x-h.x)/max(max(now.x,h.x),.1),k=mix(.05,.12,same*same)*(1.+2.*speed);now=mix(h,now,k);blur=mix(clamp(texture2D(tH,u).a,b0,b1),blur,k);}
 gl_FragColor=vec4(release(now),blur);}`;
export const DOWN_FRAG = `varying vec2 vUv;uniform sampler2D tC,tD;uniform vec2 px;${COC}${BACK}${SHADED}
uniform float uDof;
void main(){
 vec3 s=vec3(0.);float w=0.,blur=0.;
 for(int i=0;i<4;i++){
  vec2 o=(vec2(i&1,i>>1)-.5)*px;
  vec4 sampleColor=texture2D(tC,vUv+o);
  vec3 c=min(sampleColor.rgb,vec3(24.));float k=1./(1.+max(c.r,max(c.g,c.b)));s+=c*k;w+=k;
  // The last tap is already at the position of the steadied blur value.
  if(i==3&&uSteady>0.)blur=sampleColor.a;
 }
 if(uSteady==0.&&(uBg>0.||uDof>0.)){
  float d=texture2D(tD,vUv).r;
  blur=uBg>0.?beyond(vUv,d):coc(lin(d));
 }
 gl_FragColor=vec4(shaded(s/w,shadeAt(vUv)),blur);
}`;
export const DOF_FRAG = `uniform int uTaps;varying vec2 vUv;uniform sampler2D tC;uniform vec2 px;uniform float uMaxC;
void main(){vec4 c0=texture2D(tC,vUv);vec3 a=c0.rgb;float w=1.;float cc=abs(c0.a);float r=.6;float mx=0.;
 for(int i=0;i<uTaps;i++){float fi=float(i)+.5;float rad=sqrt(fi/float(uTaps));float th=fi*2.39996;vec2 o=vec2(cos(th),sin(th))*rad*uMaxC;vec4 s=texture2D(tC,vUv+o*px);
  float sc=s.a>c0.a+.6?min(abs(s.a),max(cc*1.6,s.a<0.?abs(s.a):cc)):abs(s.a);float d=rad*uMaxC;float k=smoothstep(d-1.,d+1.,sc);
  k*=1./(.35+sc*sc*.045); float hi=max(s.r,max(s.g,s.b));k*=1.+min(hi*.35,1.8);a+=s.rgb*k;w+=k;if(s.a<0.)mx=max(mx,k>0.05?abs(s.a):0.);}
 gl_FragColor=vec4(a/w,max(cc,mx));}`;
export const FILL_FRAG = `varying vec2 vUv;uniform sampler2D tC;uniform vec2 px;
void main(){vec4 c=texture2D(tC,vUv);float r=c.a*.30;vec3 s=c.rgb;float w=1.;for(int i=0;i<12;i++){float a=float(i)*.5236+.26;float k=(i&1)==0?1.:.55;vec4 t=texture2D(tC,vUv+vec2(cos(a),sin(a))*r*k*px);float g=step(c.a*.5,t.a);s+=t.rgb*g;w+=g;}gl_FragColor=vec4(s/w,c.a);}`;
export const BDOWN = `varying vec2 vUv;uniform sampler2D tC;uniform vec2 px;uniform float uFirst;
void main(){vec3 s=texture2D(tC,vUv).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2((i&1)*2-1,(i>>1)*2-1);s+=texture2D(tC,vUv+o*px).rgb*.125;s+=texture2D(tC,vUv+vec2(i==0?2.:i==1?-2.:0.,i==2?2.:i==3?-2.:0.)*px).rgb*.0625;}
 if(uFirst>.5){float l=max(s.r,max(s.g,s.b));s*=smoothstep(.8,2.6,l);s=min(s,vec3(14.));}gl_FragColor=vec4(s,1.);}`;
export const BUP = `varying vec2 vUv;uniform sampler2D tC,tB;uniform vec2 px;uniform float uMix;
void main(){
 // At fraction f between texels, the bilinear 1:2:1 filter gives four
 // weights (1-f, 2-f, 1+f, f)/4. Sample each pair together, even when
 // an odd-sized level means the scale is not exactly two.
 vec2 p=vUv/px-.5,f=fract(p),centre=floor(p)+.5;
 vec2 a=3.-2.*f,b=1.+2.*f;
 vec2 lo=(centre-(1.-f)/a)*px,hi=(centre+1.+f/b)*px;
 vec3 lower=mix(texture2D(tC,lo).rgb,texture2D(tC,vec2(hi.x,lo.y)).rgb,b.x*.25);
 vec3 upper=mix(texture2D(tC,vec2(lo.x,hi.y)).rgb,texture2D(tC,hi).rgb,b.x*.25);
 gl_FragColor=vec4(texture2D(tB,vUv).rgb+mix(lower,upper,b.y*.25)*uMix,1.);
}`;
// One pixel holds exposure compensation in stops. Meter the centre of the
// court before bloom, limiting the influence of dark seats and lamp glints.
export const METER_FRAG = `uniform sampler2D tC,tLast;
uniform float uExp,uDt,uArena;
void main(){
 float sum=0.,weight=0.;
 for(int y=0;y<10;y++)for(int x=0;x<16;x++){
   vec2 uv=vec2(.125,.20)+(vec2(x,y)+.5)*vec2(.75/16.,.60/10.);
   float l=dot(texture2D(tC,uv).rgb,vec3(.2126,.7152,.0722))*uExp;
   // Favour the play over the dark stands along the top of the frame.
   vec2 offset=(uv-vec2(.5,.46))*vec2(2.,2.8);
   float w=1.-.72*uArena*smoothstep(.06,.92,dot(offset,offset));
   sum+=w*log2(clamp(l,.06,1.6));
   weight+=w;
 }
 float want=clamp((log2(mix(.38,.36,uArena))-sum/weight)*.30,-.22,.22);
 float last=texture2D(tLast,vec2(.5)).r;
 float ev=uDt<0.?want:mix(last,want,1.-exp(-uDt*(want<last?2.4:1.2)));
 gl_FragColor=vec4(ev,0.,0.,1.);
}`;
export const FINAL_FRAG = `uniform bool uCRT,uSprites;varying vec2 vUv;uniform sampler2D tC,tD,tB,tH,tMeter;uniform float uBroadcast;uniform vec2 px;uniform float uT,uExp,uArena,uFlash,uDof;${COC}${BACK}${SHADED}${NOISE}
vec3 aces(vec3 v){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);v=a*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(b*v,0.,1.);}
void main(){vec2 c=vUv-.5;float r2=dot(c,c);vec2 ca=c*r2*.0045;
 vec2 uv=uCRT?.5+c*(1.+4.*${CRT_BEND}*r2):vUv;
 // Keep the tube's scanlines and rim at output resolution.
 vec2 glass=uv;
 float outline=0.;
 if(uSprites){
   vec2 grid=floor(240.*max(px.x,px.y)/px+.5);
   uv=(floor(uv*grid)+.5)/grid;
   ca=vec2(0.);
   // Ink the far side of depth breaks to preserve thin limbs and the ball.
   float z=lin(texture2D(tD,uv).r),nearest=z;
   for(int i=0;i<4;i++){
     vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
     nearest=min(nearest,lin(texture2D(tD,uv+o/grid).r));
   }
   outline=smoothstep(.035,.095,(z-nearest)/z);
   r2=dot(uv-.5,uv-.5);
 }
 // CRT and sprites can sample between texels. Use exact fetches for the standard view.
 vec4 s0; vec3 n=vec3(0.);
 if(uCRT||uSprites){
   s0=texture2D(tC,uv);
   for(int i=0;i<4;i++){
     vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
     n+=min(texture2D(tC,uv+o*px).rgb,vec3(6.));
   }
 }else{
   ivec2 at=ivec2(gl_FragCoord.xy),last=textureSize(tC,0)-1;
   s0=texelFetch(tC,at,0);
   n+=min(texelFetch(tC,min(at+ivec2(1,0),last),0).rgb,vec3(6.));
   n+=min(texelFetch(tC,max(at-ivec2(1,0),ivec2(0)),0).rgb,vec3(6.));
   n+=min(texelFetch(tC,min(at+ivec2(0,1),last),0).rgb,vec3(6.));
   n+=min(texelFetch(tC,max(at-ivec2(0,1),ivec2(0)),0).rgb,vec3(6.));
 }
 vec3 s=s0.rgb;
 // Use a neutral broadcast grade in play. Keep some of the film
 // treatment on shallow-focus shots and the full grade in practice.
 float broadcast=uArena*(1.-.45*uDof);
 float crisp=uSteady>0.?1.8:1.;vec3 sh=max(s+clamp((s-n*.25)*mix(.55,.10,broadcast)*crisp,-.25*crisp*s-.02,.25*crisp*s+.02),0.);
 if(uCRT)sh=mix(s,n*.25,.32);
 float occlusion=shadeAt(uv);
 sh=shaded(sh,occlusion);
 vec3 col=sh;
 if(uDof>0.){
   vec4 d=texture2D(tH,uv);
   float cz=0.,coverage=0.;
   // Ultra already carries the radius. Close portraits still need coverage.
   if(uSteady==0.${WOMEN ? '||uFocus<4.' : ''}){
     for(int i=0;i<4;i++){
       vec2 o=(vec2(i&1,i>>1)-.5)*1.7*px;
       float radius=abs(coc(lin(texture2D(tD,uv+o).r)));
       cz+=radius*.25;
       coverage+=smoothstep(.55,1.9,radius)*.25;
     }
   }
   if(uSteady>0.)cz=abs(s0.a);
   float fg=smoothstep(1.2,3.,d.a);
   float k=max(smoothstep(.55,1.9,cz),fg)*uDof;
   ${WOMEN ? `// At the edge of a portrait, a single distant sample can
   // make the mean radius cover the entire pixel. Keep the MSAA
   // colour and blend the four samples by their in-focus coverage.
   if(uFocus<4.){
     float close=1.-smoothstep(3.,4.,uFocus);
     float centre=uSteady>0.?abs(s0.a):abs(coc(lin(texture2D(tD,uv).r)));
     // The half-resolution blur also carries the far stands. Keep
     // it from eating into the edge of a focused ear or jaw.
     float edge=mix(coverage,smoothstep(.55,1.9,centre),.42);
     k=mix(k,uDof*smoothstep(.12,1.,edge),close);
     sh=mix(sh,shaded(s,occlusion),close*4.*coverage*(1.-coverage));
   }` : ''}
 vec3 dc=vec3(texture2D(tH,uv+ca).r,d.g,texture2D(tH,uv-ca).b);col=mix(sh,dc,k); }
 if(uBg>0.){ float o=uSteady>0.?s0.a:beyond(uv,texture2D(tD,uv).r); if(o>.03){ float r=uBg*sqrt(o); vec3 q=texture2D(tH,uv).rgb*.6; float w=.6; for(int i=0;i<10;i++){ float a=float(i)*2.39996+.4,m=sqrt((float(i)+.7)/10.7)*r; vec4 t=texture2D(tH,uv+vec2(cos(a),sin(a))*m*px); float g=smoothstep(.0,.55,t.a/o); float hi=max(t.r,max(t.g,t.b)); g*=1.+min(hi*.5,2.); q+=t.rgb*g; w+=g; } col=mix(col,q/w,smoothstep(.03,.14,o)); } }
 col+=texture2D(tB,uv).rgb*(uCRT?.105:mix(.052,.026,broadcast));col*=uExp*(1.+uFlash);
 if(uBroadcast>.5)col*=exp2(texture2D(tMeter,vec2(.5)).r);
 col*=1.-smoothstep(.12,.62,r2)*mix(.52,.18,max(broadcast,uBroadcast));
 // Ease all three channels together into the highlight shoulder. A
 // white jersey and the red channel of warm skin keep their gradation.
 float peak=max(col.r,max(col.g,col.b));
 float excess=max(peak-1.05,0.);
 col*=1.-uArena*.42*excess/(1.64+excess);
 col=aces(col);
 col=mix(col,col*.99+vec3(.003,.0035,.004),broadcast);
 float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,mix(1.10,1.,broadcast));
 col=mix(col,col*vec3(.965,1.0,1.045)+vec3(0.,.003,.007),(1.-l)*mix(.75,.35,broadcast));
 col=mix(col,col*mix(vec3(1.02,1.,.97),vec3(1.01,1.,.99),broadcast),l);
 // Deepen the stands and separate midtones while preserving both
 // endpoints. Keep the warmth off white jerseys and the court lines.
 if(uArena>.5){
   float y=dot(col,vec3(.2126,.7152,.0722));
   float shadow=1.-smoothstep(.015,.21,y);
   float middle=4.*y*(1.-y);
   col*=1.+.075*middle-.18*shadow;
   col*=vec3(1.)+vec3(-.055,.008,.092)*shadow+vec3(.022,.003,-.019)*middle;
   col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),.17*smoothstep(.67,.99,y));
 }
 col=mix(col*12.92,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col));
 float grain=h21(gl_FragCoord.xy+fract(uT*7.13)*311.)-.5;
 if(uSprites){
   float light=dot(col,vec3(.299,.587,.114));
   col=(mix(vec3(light),col,1.24)-.5)*1.10+.5;
   col=mix(col,vec3(.055,.045,.12),.78*outline);
   col=floor(clamp(col,0.,1.)*15.+.5)/15.;
 }
 if(!uSprites||uCRT)col+=grain*(uCRT?.092:mix(.022,.007,broadcast)*(1.-.5*l));
 if(uCRT){
   uv=glass;
   // Bright phosphors spread into the gaps between scanlines.
   float pitch=max(3.,1./(360.*px.y));
   float scan=cos(6.2831853*uv.y/(px.y*pitch));
   // Occasional bright specks in the signal, underneath the phosphor mask.
   col+=.16*smoothstep(.477,.5,grain);
   vec3 mask=cos(2.0943951*(floor(gl_FragCoord.x)-vec3(0.,1.,2.)));
   col=(col*1.035+.012)*(1.+.065*mask)*(1.-(.17-.09*l)*scan);
   // Rounded glass with a darker rim, in units of the shorter side.
   vec2 edge=(.5-abs(uv-.5))*max(px.x,px.y)/px;
   float rim=.085-length(max(.085-edge,vec2(0.)));
   col+=vec3(.055,.065,.075)*exp(-130.*abs(rim-.009));
   col*=smoothstep(0.,.006,rim)*(1.-.33*smoothstep(.13,.5,r2));
 }
 gl_FragColor=vec4(col,1.);}`;
