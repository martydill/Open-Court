// Close shots. Scan coordinates stay attached to the skin when the jaw
// opens. The eye has its own rotating UVs, in units of the iris radius.

// Called after the scan and expression normals, before sweat beads.
// Keep colour, height and oil coverage correlated at the scale of a pore.
// The gradient is evaluated outside the mask so a quad can cross the crop.
export const EPIDERMIS = `
if(uFine>.5){
  vec2 p=vec2((gQ.x-.4848)*1.1875,gQ.y), q=vec2(abs(p.x),p.y);
  float fine=1.-smoothstep(.00025,.00115,pixelSkin);
  float face=gK*skinMask*(1.-gBare)*smoothstep(.035,.075,vRest.z);
  float pit=0.;
  if(face>.001){
    vec2 t=(q-vec2(.148,.421))/vec2(.119,.085);
    float cheek=exp(-dot(t,t));
    t=(q-vec2(.019,.443))/vec2(.058,.116);
    float nose=exp(-dot(t,t));
    t=(q-vec2(.128,.483))/vec2(.083,.039);
    float orbital=exp(-dot(t,t));
    t=(q-vec2(.0,.282))/vec2(.10,.037);
    float lip=exp(-dot(t,t));
    t=(q-vec2(.05,.677))/vec2(.158,.083);
    float forehead=exp(-dot(t,t));
    float oil=saturate(.96*nose+.75*forehead+.52*cheek+.68*lip);
    // Uneven distribution of pigment and blood below the surface.
    // Keep the local contrast of the scan, especially on dark skin.
    float blood=vn(p*21.)*.57+vn(p*53.+3.)*.43;
    // The scan and the court bounce already warm the cheeks. Keep
    // their small change in colour independent of the reflective film.
    float pigmentFlow=.52+.82*blood;
    float flush=cheek*(.31+.07*uHeat.x)*pigmentFlow
      +(.46*nose+.25*lip)*(pigmentFlow+.26*gSw);
    float pigment=vn(p*87.+blood)*.57+vn(p*165.+11.)*.43;
    float detail=1.-smoothstep(.0009,.0033,pixelSkin);
    vec3 tone=vec3(1.,.99,.985)+vec3(.057,-.127,-.093)*flush
      +vec3(-.145,-.168,-.104)*orbital+vec3(.055,-.094,-.112)*(blood-.5);
    tone+=detail*((pigment-.5)*vec3(.135,.20,.216)
      -smoothstep(.73,.94,pigment)*vec3(.14,.18,.173))*(1.-lip);
    diffuseColor.rgb*=mix(vec3(1.),tone,face);
    // A shallow, jittered follicle with a raised rim. Its compact
    // support ends within the cell even at maximum jitter and radius.
    if(fine>0.){
      vec2 cell=p*vec2(322.,285.)+vec2(blood,pigment)*.70
        +.84*vec2(vn(p*43.),vn(p*62.+15.));
      vec2 id=floor(cell), a=fract(cell)-.5;
      a-=(vec2(h21(id),h21(id+7.1))-.5)*.50;
      float seed=h21(id+3.74);
      float d=length(a*vec2(1.,.90))/(.091+.118*seed);
      float bowl=1.-smoothstep(.0,.84,d), rim=1.-smoothstep(.0,.30,abs(d-.72));
      float density=face*fine*(.25+.75*seed)*(.44+.63*cheek+.49*nose)*(1.-.88*lip);
      pit=(bowl-.18*rim)*density;
      diffuseColor.rgb*=1.-vec3(.19,.225,.248)*density*bowl;
      gSh*=1.-.57*density*bowl;
      roughnessFactor+=.12*density*bowl;
    }
    // The dry parts stay broad while sebum and the lip catch a tighter
    // light. The existing sweat film can still flow over both.
    roughnessFactor=clamp(roughnessFactor-face*oil*(.070+.047*(pigment-.5)),.225,.92);
    gSh*=1.+face*(.46*oil-.15*orbital);
    gTransmission=max(gTransmission,face*(.15*cheek+.32*nose));
  }
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 tx=cross(dy,normal),ty=cross(normal,dx);
  float det=dot(dx,tx);
  vec3 slope=(tx*dFdx(pit)+ty*dFdy(pit))*sign(det)/max(abs(det),1e-10);
  normal=normalize(normal+slope*min(.000050,.18/max(length(slope),.001)));
}`;

// Surround the pupil with a broken collarette. Fibres stretch outward
// as the pupil contracts. Use a unit vector instead of a polar angle
// so there is no wrap seam. Filter each octave by its projected length.
export const IRIS = `
  float seed=uEye.w+step(0.,vRest.x)*5.71;
  float far=smoothstep(1.03,2.35,abs(e.x));
  float cloud=vn(e*3.+seed);
  // Vessels branch in from the corners, fading before the limbus.
  vec2 sclera=e*vec2(1.4,5.9)+seed;
  float vessel=abs(vn(sclera+cloud*.87)-.5);
  float vein=(1.-smoothstep(.012,.066+min(w,.09),vessel))*far*resolved;
  white=vec3(.403,.396,.374)*mix(.53,1.,smoothstep(1.,1.48,r))*(.93+.14*cloud);
  white*=1.-far*vec3(.16,.32,.35)-vein*vec3(.04,.24,.22)*(.40+uEye.z);
  float lightLevel=0.;
  #if NUM_DIR_LIGHTS > 0
  for(int i=0;i<NUM_DIR_LIGHTS;i++) lightLevel+=dot(directionalLights[i].color,vec3(.2126,.7152,.0722));
  #endif
  float pu=clamp(uEye.y+.052-.15*smoothstep(4.,21.,lightLevel),.25,.50);
  float width=.58*fwidth(r)+.006;
  float radialWidth=length(fwidth(radial));
  float sector=vn(radial*5.+seed);
  float frill=pu+.135+.145*(sector-.5)+.075*(vn(radial*16.+seed)-.5);
  float depth=clamp((r-pu)/(1.-pu),0.,1.);
  vec2 across=vec2(-radial.y,radial.x);
  vec2 spoke=radial+across*(sector-.5)*(.18*depth);
  float coarse=vn3(vec3(spoke*11.+seed,depth*2.4));
  float strand=vn3(vec3(spoke*29.-seed,depth*2.+sector));
  float fine=vn3(vec3(spoke*64.+seed,depth*3.2));
  fib=.5+(coarse-.5)*.81*resolved
    +(strand-.5)*.83*(1.-smoothstep(.027,.088,radialWidth))
    +(fine-.5)*.58*(1.-smoothstep(.012,.041,radialWidth));
  float crypt=smoothstep(.58,.89,coarse)*smoothstep(pu+.035,frill+.015,r)*resolved;
  vec3 tint=mix(uRing,uIris,smoothstep(frill-.04,frill+.04,r));
  float ridge=1.-smoothstep(.0,.045+width,abs(r-frill));
  tint*=vec3(1.)+vec3(.62,.41,.19)*ridge*resolved;
  // Entering light gathers on the far side of the recessed iris.
  float transmitted=mix(1.98,.33,smoothstep(-.80,.62,e.y));
  iris=transmitted*tint*max(.20,.16+1.86*fib)*(1.-.69*crypt);
  iris*=1.-.89*smoothstep(.79+.065*sector,.975,r);
  iris=mix(vec3(.0013,.0009,.00075),iris,smoothstep(pu-width,pu+width,r));
  diffuseColor.rgb=mix(iris,white,smoothstep(.994-width,1.047+width,r));
`;

// The reflection stays on the convex cornea as the iris moves beneath
// it. Integrate the strip lights over a pixel instead of flashing white
// when a single sample happens to hit the centre of a lamp.
export const CORNEA = `
  float spread=min(1.,length(fwidth(r)));
  float filterWidth=.014+.56*spread;
  vec2 key=r.xy-vec2(-.32,.14);
  key.y+=.14*key.x;
  vec2 span=vec2(.146,.086);
  vec2 panel=1.-smoothstep(span-filterWidth,span+filterWidth,abs(key));
  float energy=.016/(.016+.22*spread*spread);
  float split=smoothstep(.002,.017+filterWidth,abs(key.x+.015));
  float soft=exp(-dot(key,key)/(.039+spread*spread))*.039/(.039+spread*spread);
  vec3 glint=vec3(1.,.984,.93)*(panel.x*panel.y*(1.05+2.30*split)*energy+.44*soft);
  vec2 fill=r.xy-vec2(.49,.18);
  glint+=vec3(.66,.84,1.)*.46*exp(-dot(fill,fill)/(.005+.5*spread*spread))*energy;
  #if NUM_DIR_LIGHTS > 0
  if(uFine>.5 && uFace>0.){
    for(int i=0;i<NUM_DIR_LIGHTS;i++){
      float alignment=saturate(dot(r,directionalLights[i].direction));
      glint+=directionalLights[i].color*(.31*pow(alignment,320.)+.017*pow(alignment,28.))
        *smoothstep(0.,.12,uFace)/(1.+13.*spread*spread);
    }
  }
  #endif
  float cornea=1.-smoothstep(.8,1.26,length(gE));
  float sky=smoothstep(-.21,.72,r.y)*(1.-smoothstep(.68,.98,r.y));
  outgoingLight+=vec3(.027,.038,.054)*sky*cornea;
  outgoingLight+=glint*smoothstep(.23,.76,r.z)*(1.-.87*side)
    *mix(1.,(.24+.76*cornea)*(1.-.38*smoothstep(-.19,.30,high)),uFine);
`;
