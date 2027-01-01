// Skin, sleeves and socks share the same rest coordinates. Distances
// are in metres. Leave the broad changes of shape to the mesh and pick
// up the finer rolls in the normal, where there are pixels to show them.
import { WOMEN } from '../mode.js';

export const CUFF = `
 uniform float uSock;
 uniform vec4 uFlexion;
 float cuffT(vec3 p){
   float t=armT(p);
   return t+.005*sin(34.*p.z+2.)+.003*sin(49.*(abs(p.x)+p.y)+17.*p.z);
 }`;

export const PRESS = `{
  int sd=position.x>0.?0:1;
  bool up=position.y>1.05;
  float t=up?cuffT(position):position.y;
  vec2 r=up?uArm[sd]:uLeg[sd];
  float d=min(t-r.x,r.y-t);
  float ridge=1.-smoothstep(.001,.012,abs(d-.006));
  float pinch=1.-smoothstep(.002,.022,abs(d+.003));
  float height=.0024*band(t,r,.004)+.0021*ridge-.0027*pinch;
  if(!up) height-=.0023*(1.-smoothstep(.002,.018,abs(t-uSock)));
  ${WOMEN ? `// Keep the lower part of the calf sleeve inside the sock.
  if(!up) height=mix(-.0025,height,smoothstep(uSock-.019,uSock+.006,t));` : ''}
  transformed+=normal*height;
}`;

// Differentiate outside the branches so that a derivative at a hem
// still sees both sides. Use the same view-space basis as the muscles.
export const KNIT_NORMAL = `{
  vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
  vec3 a=cross(py,normal),b=cross(normal,px);
  float det=dot(px,a);
  normal=normalize(normal-(a*dFdx(relief)+b*dFdy(relief))*sign(det)/max(abs(det),1e-9));
}`;

export const SLEEVE = `float relief=0.;
{
  bool up=vRest.y>1.05;
  int side=vRest.x>0.?0:1;
  vec2 r=up?uArm[side]:uLeg[side];
  float t=up?cuffT(vRest):vRest.y,aa=.8*fwidth(t)+.00001;
  float d=min(t-r.x,r.y-t),pixel=length(fwidth(vRest));
  float near=1.-smoothstep(.0035,.011,pixel);
  if(!up) diffuseColor.rgb*=1.-.48*near*hump(vRest.y-uSock,.004);
  gW=band(t,r,aa);
  vec3 dye=up?uArmC[side]:uLegC[side];
  if(near>0. && d>-.022){
    float rim=hump(d-.004,.0035),edge=hump(d-.015,.0026);
    float bind=1.-smoothstep(.012-aa,.016+aa,d);
    float u=up?dot(vec2(abs(vRest.x),vRest.y),vec2(.712,.702)):abs(vRest.x);
    float z=vRest.z,hinge=up?.323:.567;
    float bend=up?uFlexion[side]:.32;
    float across=sin(49.*z+33.*u)+.45*sin(87.*u-22.*z);
    float elbow=hump(t-hinge,.063)*(.18+.82*bend);
    float pull=hump(d-.027,.024);
    float gather=(.42*pull+.73*elbow)*(1.-bind);
    float fold=sin(271.*t+across*2.3+1.2*sin(131.*t+u*24.));
    float fine=1.-smoothstep(.0009,.003,pixel);
    float knit=sin(1420.*u+730.*z+2.*across)*(.65+.35*sin(2100.*t));
    float thread=hump(d-.011,.00083)*(.65+.35*sin(1170.*z+760.*u));
    float weave=knit*fine;
    float shade=1.-.28*bind+.25*rim-.33*edge+.17*fine*thread;
    dye*=1.+near*(shade-1.+.11*weave+.28*fold*gather);
    diffuseColor.rgb*=1.-near*(.6*hump(d+.0006,.0031)+.12*hump(d+.003,.007));
    relief=near*(.00165*rim-.00115*edge-.0017*hump(d+.002,.005)
      +gW*(.00128*gather*fold+.00009*weave));
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,dye,gW);
}`;

export const SOCK = `
 uniform vec4 uFlexion;
 // How far above the shoe, and how tightly the foot closes against
 // the shin on this side. A raised heel gathers fabric at the back.
 vec2 ankle(vec3 p){
   float y=uMake.x>1.5?highLine(p):uMake.x<.5?lowLine(p):.141;
   float bend=p.x>0.?uFlexion.z:uFlexion.w;
   float front=clamp((p.z+.016)*18.,-1.,1.);
   return vec2(p.y-y,clamp(.45+.58*bend*front+.17*abs(bend),.06,1.));
 }`;

export const GATHER = `{
  vec2 q=ankle(position);
  float hem=uCut-position.y;
  float k=smoothstep(.0,.014,q.x)*(1.-smoothstep(.024,.079,q.x))*smoothstep(.0,.018,hem);
  float roll=1.-smoothstep(.0,.013,abs(hem-.007));
  transformed+=normal*(.002*roll+k*(.0016+.0038*q.y));
}`;

export const RIBS = `{
  vec2 q=ankle(vRest);
  float y=q.x,k=q.y,hem=uCut-vRest.y,pixel=length(fwidth(vRest));
  float near=1.-smoothstep(.0035,.013,pixel);
  float relief=0.;
  if(near>0.){
    vec2 p=vec2(abs(vRest.x)-.128,vRest.z+.016);
    float twist=sin(p.x*51.+p.y*34.)+.5*sin(p.y*94.-p.x*30.);
    float dy=y+.006*twist+.003*sin(87.*y+52.*p.x);
    float u=dy*(.83+.33*k);
    float a=(u-.017)/.006,b=(u-.038-.003*twist)/.007,c=(u-.063+.006*twist)/.009;
    float ridges=exp(-a*a)+.78*exp(-b*b)+.48*exp(-c*c);
    float troughs=exp(-pow2(a+1.2))+.82*exp(-pow2(b+1.2))+.52*exp(-pow2(c+1.2));
    float weight=smoothstep(.0,.012,y)*smoothstep(.014,.034,hem)*(.42+.58*k);
    float top=exp(-pow2((hem-.005)/.004)),seam=exp(-pow2((hem-.020)/.0026));
    float shade=1.-.38*(1.-smoothstep(.0,.016,y))-.14*seam-.055*(1.-smoothstep(.016,.021,hem));
    shade+=weight*(.095*ridges-.31*troughs);
    diffuseColor.rgb*=1.+near*smoothstep(-.003,.0,y)*(shade-1.);
    relief=near*smoothstep(.0,.008,y)*(.0015*top-.00085*seam+weight*(.0024*ridges-.0009*troughs));
  }
  ${KNIT_NORMAL}
}`;
