import { WOMEN } from '../mode.js';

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
    ${WOMEN ? `// The scan already contains the colour change below the lower lid.
    vec3 tone=vec3(1.,1.,.994)+vec3(.065,-.043,-.048)*flush
      +vec3(-.028,-.013,.024)*orbital+vec3(.042,-.031,-.052)*(blood-.5);
    // Keep the warmer cheeks and slightly cooler jaw distinct without
    // baking a shadow under the cheekbone. Spread pigment at pore scale.
    float jaw=1.-smoothstep(.16,.39,p.y);
    tone+=vec3(.018,.086,.156)*jaw*(1.-lip);
    // Preserve the hollows above and below the eye when the rim of
    // the socket and the planes of the cheek are similarly bright.
    vec2 socket=vec2(abs(vRest.x)-.032,vRest.y-1.873);
    vec2 lid=socket/vec2(.025,.014);
    vec2 temple=(socket-vec2(.016,-.044))/vec2(.027,.026);
    float shadow=exp(-dot(lid,lid));
    tone*=1.-uComplexion*(vec3(.114,.15,.132)*shadow
      +vec3(.018,.067,.086)*exp(-dot(temple,temple)));
    // The narrow roll of the lower lid catches light just above
    // the orbital crease. Follow the arc out towards the temple.
    float along=(q.x-.130)/.071;
    float rim=q.y-.505-.018*along*along-.004*along;
    float lidArc=(1.-smoothstep(.48,1.,abs(along)))*detail*uComplexion;
    float roll=exp(-pow(abs(rim+.006)*180.,2.));
    float fold=exp(-pow(abs(rim+.015)*134.,2.));
    tone+=lidArc*(vec3(.23,.118,.091)*roll-vec3(.10,.156,.143)*fold);
    // Blend the thin skin under the eye into the cheek. Keep the
    // colour on the high cheek as it moves up in a smile.
    vec2 pad=(socket-vec2(.008,-.033))/vec2(.024,.017);
    float warmth=uContour*exp(-dot(pad,pad))*pigmentFlow;
    tone+=vec3(.15,.019,.029)*warmth;
    // The source skins include the original socket shadow. Reduce its
    // contrast over the new orbital rim, leaving the lash roots dark.
    vec2 socketPad=(socket-vec2(.0,.004))/vec2(.032,.022);
    float socketSkin=uContour*exp(-dot(socketPad,socketPad));
    tone+=vec3(.14,.19,.19)*socketSkin;
    tone+=uContour*uYoung*(vec3(.077,.066,.075)*shadow
      +vec3(.035,.056,.066)*exp(-dot(temple,temple)));
    tone+=lidArc*uContour*vec3(.096,.14,.11)*fold;
    gCave=mix(gCave,.5,.30*socketSkin);
    pigment=mix(pigment,.5,.27*(1.-uComplexion));` :
    `vec3 tone=vec3(1.,.99,.985)+vec3(.057,-.127,-.093)*flush
      +vec3(-.145,-.168,-.104)*orbital+vec3(.055,-.094,-.112)*(blood-.5);`}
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
    roughnessFactor=clamp(roughnessFactor-face*oil*(${WOMEN ? '.096' : '.070'}+.047*(pigment-.5)),.225,.92);
    gSh*=1.+face*(.46*oil-.15*orbital${WOMEN ? '-.39*nose' : ''});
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
  float pu=clamp(uEye.y+${WOMEN ? '.047' : '.052'}-.15*smoothstep(4.,21.,lightLevel),.25,.50);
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
  // The pigmented rim widens and softens as it merges
  // with the sclera, especially near the shadow from the upper lid.
  float boundary=r+.036*(strand-.5)*resolved;
  iris*=1.-.78*smoothstep(.80+.062*sector,.99,boundary);
  white*=mix(vec3(.88,.89,.94),vec3(1.10,1.09,1.06),smoothstep(.98,1.37,r));
  iris=mix(vec3(.0013,.0009,.00075),iris,smoothstep(pu-width,pu+width,r));
  diffuseColor.rgb=mix(iris,white,smoothstep(.968-width,1.085+width,boundary));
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
  outgoingLight+=glint*mix(1.,.24,smoothstep(.01,.30,uFace))*smoothstep(.23,.76,r.z)*(1.-.87*side)
    *mix(1.,(.24+.76*cornea)*(1.-.38*smoothstep(-.19,.30,high)),uFine);
`;

// Camera-facing fill on court. Use the smooth surface for diffuse light
// scattered by the skin and the detailed surface for the oil on top.
// Both head and body pass through this block so the neck has one response.
export const COURT_SKIN = `
{
  float openSkin=(1.-gW)*(1.-hairy)*(1.-gSeam)*(1.-uClay);
  float near=smoothstep(.025,.37,uFace);
  vec3 n=normalize(mix(gSoft,geometryNormal,.27));
  vec3 key=normalize(vec3(-.64,.57,.63));
  float facing=saturate(dot(n,geometryViewDir));
  float sky=saturate(dot(n,key)*.55+.45);
  float through=saturate(dot(n,vec3(.5,-.52,.62))*.5+.5);
  // A second, warm bounce under the brow and jaw. The light reaching
  // cavities falls off with occlusion, preserving nostrils and lip edges.
  // The men's source maps retain more of the original fill light.
  float open=(.12+.88*ao)*openSkin;
  float fillGain=${WOMEN ? '1.' : '.48'};
  // A broad bank at court level fills the frame as the portrait lamp
  // fades. Apply to skin on the face, arms and legs together.
  float arena=(1.-.93*smoothstep(.09,.32,uFace))*open;
  float dark=1.-smoothstep(.06,.34,dot(diffuseColor.rgb,vec3(.25,.60,.15)));
  float wash=.19+.33*dark;
  reflectedLight.indirectDiffuse+=arena*diffuseColor.rgb*wash*fillGain
    *vec3(1.,.975,.966)*(.35+.41*facing+.57*sky);
  reflectedLight.directSpecular*=1.-.29*arena;
  vec3 wrap=vec3(.56,.47,.42)*sky*sky+vec3(.29,.208,.182)*through*through;
  float value=dot(diffuseColor.rgb,vec3(.26,.62,.12));
  float low=1.-smoothstep(.06,.40,value);
  float cavity=1.-smoothstep(.02,.39,gCave);
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*open*fillGain*wrap*(.20+.80*near)
    *(.20+1.16*low)*(1.-.72*cavity);
  // Light reflected by the jersey reaches the underside of the arm.
  // The baked shadow here also includes the rest pose of the upper arm.
  vec3 offset=(vec3(abs(vRest.x),vRest.yz)-vec3(.205,1.484,.026))/vec3(.071,.110,.096);
  float bounce=exp(-dot(offset,offset))*openSkin;
  reflectedLight.indirectDiffuse+=bounce*diffuseColor.rgb*vec3(.21,.18,.16);
  // Broad, softly coloured sheen on the turning planes. Keep the
  // reflection broken where fine pores interrupt the oil film.
  vec3 h=normalize(key+geometryViewDir);
  vec3 surface=normalize(mix(n,geometryNormal,.72));
  float alignment=saturate(dot(surface,h));
  float lobe=pow(alignment,27.);
  // The thin film on the brow, upper cheek, and nose mirrors the
  // near lamp. Its footprint follows the head as the player turns.
  vec2 p=vec2(abs(vRest.x),vRest.y);
  vec2 a=(p-vec2(.048,1.843))/vec2(.027,.021);
  vec2 b=(p-vec2(.014,1.913))/vec2(.038,.023);
  vec2 c=(p-vec2(.004,1.849))/vec2(.011,.032);
  vec2 chin=(p-vec2(.003,1.769))/vec2(.022,.015);
  float oil=saturate(.61*exp(-dot(a,a))+.74*exp(-dot(b,b))
    +.24*exp(-dot(c,c))+.31*exp(-dot(chin,chin)))
    *smoothstep(.043,.090,vRest.z);
  vec3 second=normalize(geometryViewDir+normalize(vec3(.39,.33,.86)));
  float gloss=pow(alignment,51.)+.60*pow(saturate(dot(surface,second)),55.);
  // Broad frontal bank on the vertical planes, broken into smaller
  // highlights by the relief map. Its angle changes across the cheek.
  float frontLight=pow(saturate(dot(surface,geometryViewDir)),35.);
  gloss+=.38*frontLight;
  // Integrate the overhead bank over a wider angle on the cheek.
  vec3 overhead=normalize(geometryViewDir+normalize(vec3(.02,.63,.78)));
  gloss+=.24*pow(saturate(dot(surface,overhead)),48.);
  float peach=pow(1.-facing,3.)*smoothstep(-.20,.74,n.y+.18);
  // Broad reflected light on the zygomatic arch rolls off towards
  // the mouth. Use the smooth skin for the footprint and fine pores
  // to break up the reflection inside it.
  float film=open*(1.-cavity)*near;
  // Diffuse light from the court fills the shadow under the jaw,
  // across the skin join, falling off before the collar.
  float throat=exp(-pow(abs(vRest.y-1.735)/.069,2.))*smoothstep(-.026,.036,vRest.z);
  reflectedLight.indirectDiffuse+=uContour*open*throat*near*diffuseColor.rgb*vec3(.44,.43,.41);
  float turnIn=1.-smoothstep(.22,.94,sky);
  vec2 midFace=(p-vec2(.023,1.842))/vec2(.052,.064);
  float scatter=uContour*film*exp(-dot(midFace,midFace))*smoothstep(.06,.10,vRest.z);
  reflectedLight.indirectDiffuse+=scatter*diffuseColor.rgb*vec3(.34,.25,.23)
    *(.36+turnIn+.54*low);
  // Fill the turn from the cheek to the nostril and down to the
  // mouth corner. Keep the nostril itself and the lip seam occluded.
  vec2 fold=(p-vec2(.024,1.820))/vec2(.017,.027);
  fold.x+=.43*fold.y;
  float wing=exp(-dot(fold,fold))*smoothstep(.013,.021,p.x);
  vec2 orbit=(p-vec2(.029,1.871))/vec2(.034,.016);
  float hollow=exp(-dot(orbit,orbit));
  reflectedLight.indirectDiffuse+=uContour*film*smoothstep(.068,.113,vRest.z)
    *diffuseColor.rgb*(.62*wing+.52*hollow)*vec3(1.,.95,.90);
  gloss*=1.-.65*scatter*exp(-dot(c,c));
  // At high reflectance the court and camera fill can push the whole
  // face into the shoulder of the tone curve. Bring down diffuse fill,
  // keeping the glancing light over the brow, nose and cheek intact.
  float exposure=uComplexion*(.18+.82*near)*openSkin;
  float turn=1.-smoothstep(.26,.97,sky);
  // Keep the last of the bounce inside the sockets and smile folds.
  float fill=exposure*(.58+.42*smoothstep(.35,.85,ao))*(1.-.42*cavity);
  reflectedLight.indirectDiffuse*=1.-fill*(.395+.135*turn);
  reflectedLight.directDiffuse*=1.-fill*(.094+.14*turn);
  // Diffuse the bright stripe on the bridge without losing the
  // narrower highlights on the curved sides of the nose.
  gloss*=1.+uComplexion*(.92-.82*exp(-dot(c,c)));
  reflectedLight.directSpecular*=1.+.41*exposure*oil;
  float arch=exp(-dot(a,a))*smoothstep(.050,.10,vRest.z);
  float sheen=pow(saturate(dot(n,second)),13.)+.72*pow(saturate(dot(n,h)),12.);
  // Soft reflection below the eye and over the rounded chin pad.
  float curved=arch+.47*exp(-dot(chin,chin))*smoothstep(.085,.116,vRest.z);
  // A single broad reflection across the cheek instead of a bright
  // stripe following the orbital ridge into the side of the nose.
  reflectedLight.directSpecular+=uContour*curved*film*sheen*vec3(.024,.021,.020);
  gloss*=1.-uContour*(.48*arch+.46*exp(-dot(c,c)));
  reflectedLight.directSpecular+=vec3(.082,.072,.067)*arch*film*sheen*(1.-.54*uContour)
    *(.5+.5*low)*clamp(gSh,.42,1.5);
  float soften=mix(.39,.12,gSw)*open*(1.-oil);
  reflectedLight.directSpecular*=1.-soften;
  reflectedLight.indirectSpecular*=1.-soften;
  reflectedLight.directSpecular+=film*(lobe*vec3(.029,.025,.022)
    +oil*(.64+.36*low)*gloss*vec3(.22,.21,.203)
    +peach*vec3(.034,.028,.021));
}`;

// The seam on the scan lies between the two inside edges. Its height
// changes towards the corners. Keep the wet strip on the outward roll,
// away from the rim that tucks underneath the other lip.
export const LIP_SURFACE = `
float lipSheen=0., lipBounce=0.;
{
  vec2 p=vec2((gQ.x-${WOMEN ? '.48684' : '.4848'})*1.1875,gQ.y);
  float x=abs(p.x);
  float low=${WOMEN ? '.286-p.y-.66*x*x' : '.2845-p.y-.40*x*x'};
  float pixel=min(.007,length(fwidth(p)));
  float near=skinMask*smoothstep(.063,.104,vRest.z)*(1.-smoothstep(.080,.099,x));
  // As the cheeks rise, the pad outside the mouth casts a soft
  // shadow from the wing of the nose to the corner of the lip.
  float smile=smoothstep(.22,.85,vExpression.y)*skinMask*smoothstep(.077,.108,vRest.z);
  if(smile>0.){
    float h=(vRest.y-1.8035)*1000.;
    float fold=1000.*abs(vRest.x)-32.+h*(.17+.011*h);
    float crease=exp(-pow(abs(fold)*.25,2.)-pow(abs(h-14.)*.054,2.));
    diffuseColor.rgb*=1.-smile*crease*(1.-.44*uComplexion)*(1.-.52*uContour)*vec3(.22,.31,.32);
  }
  // The skin above the bow rolls away from the lamp. Keep it matte
  // even as the lip narrows during a smile.
  float ridge=near*exp(-pow(abs(low+.039)*68.,2.));
  gSh*=1.-.76*ridge;
  diffuseColor.rgb*=1.-(.22+.09*smile)*ridge;
  if(near>0. && abs(low)<.056){
    float fine=gK*(1.-smoothstep(.0004,.0016,pixelSkin));
    float lower=smoothstep(-.005,.003,low);
    float taper=1.-smoothstep(.014,.092,x);
    float bow=exp(-pow(abs(x-.022)*71.,2.))-.60*exp(-x*x*4200.);
    float height=mix(.025+.0042*bow,.036,lower)*(.32+.68*taper);
    float lip=near*(1.-smoothstep(.70,1.10,abs(low)/height));

    // Short, branching grooves fan out from the centre. Vary pigment,
    // roughness and normal with the same pattern so they stay aligned.
    float u=p.x*(1.+low*4.)+.0036*(vn(p*73.)-.5)+.36*vRest.x;
    float furrow=vn(vec2(241.*u,low*43.));
    float ripple=vn(vec2(565.*u,low*118.));
    float crest=(furrow-.5)*.52+(ripple-.5)*.48;
    float dry=vn(vec2(70.*u,low*104.));
    float detail=lip*fine*(1.-.43*uContour);
    vec3 colour=mix(vec3(.98,.97,1.),vec3(1.08,1.12,1.16),lower);
    // The red of the lip thins and warms towards the cheek. Avoid a
    // hard line where the vermilion border turns into the mouth.
    float ends=uContour*smoothstep(.038,.084,x);
    colour+=uContour*(vec3(.17,.045,.082)-lower*vec3(.16,.20,.17))+ends*vec3(.25,.23,.20);
    diffuseColor.rgb*=mix(vec3(1.),colour,lip);
    diffuseColor.rgb*=1.+detail*(.30*crest+.10*(dry-.5));
    normal=normalize(normal+tbn[0]*(.34*detail*crest));
    gSh*=1.+detail*(.68*crest+.30*(dry-.5));
    roughnessFactor=mix(roughnessFactor,.41-.087*lower-.14*crest*fine,lip*gK);
    // A wide, satin reflection follows the lower lip. Suppress the
    // sharp white streak from the shared gloss map at the same place.
    gSh*=1.-uContour*lip*(.22+.31*lower);
    roughnessFactor+=uContour*lip*gK*(.046+.043*lower);

    // The central shadow opens with the jaw. Keep a softer occlusion
    // where the two corners remain in contact. Filter it at game scale.
    float closed=1.-smoothstep(.035,.52,vOpen);
    float corner=smoothstep(.040,.087,x)*uComplexion;
    float width=mix(.0045,.0053,lower)*(1.-.32*corner)+.39*pixel;
    float d=max(0.,abs(low)-.0017)/width;
    float edge=near*exp(-d*d)*(.42+.58*max(closed,1.-taper));
    // Keep the shadow of the touching lips, but fade the occlusion
    // at the ends where the colour of the cheek shows through.
    edge*=1.-.57*corner;
    edge*=1.-.51*ends;
    gSeam=saturate(edge*1.55);
    lipBounce=near*exp(-pow(abs(low+.004)*118.,2.))*(.42+.58*closed);
    gCave=mix(gCave,.30,edge);
    diffuseColor.rgb*=1.-edge*vec3(.32,.45,.41);
    gLip=.56*lip*(1.-lower)*(1.-edge);

    float roll=(low-.015+.85*p.x*p.x)/.0068;
    float wet=vn(vec2(u*182.,low*287.));
    lipSheen=gK*lip*taper*(1.+.44*uComplexion)*exp(-roll*roll)*max(0.,.58+fine*(1.5*crest+1.8*(wet-.5)));
    float rim=(low-.010+.69*x*x+.002*crest)/.004;
    float glint=lip*gK*taper*(.13+.52*fine*wet*wet)*exp(-rim*rim);
    lipSheen=mix(lipSheen,.23*lipSheen+glint,uContour);
    lipBounce+=near*ends*exp(-d*d)*.94;
  }
}`;

// A curved reflection of a pair of courtside lights. Project onto
// the cornea in iris radii. Integrate over the pixel footprint to keep
// the same intensity as the eye turns or recedes from the camera.
export const EYE_LIGHT = `
{
  float front=smoothstep(.34,.96,dot(V,ball));
  vec2 shift=vec2(dot(V,gTu),dot(V,gTv))*.42;
  vec2 pupil=gE-shift;
  float w=min(1.,length(fwidth(gE)));
  vec2 lamp=pupil-vec2(-.351,.267);
  lamp.y+=.26*lamp.x;
  vec2 radius=vec2(.022,.011)+.20*w*w;
  float key=exp(-dot(lamp,lamp/radius))*.0138/sqrt(radius.x*radius.y);
  vec2 fill=pupil-vec2(.423,.142);
  float area=.0064+.27*w*w;
  float pin=exp(-dot(fill,fill)/area)*.0064/area;
  float visible=front*cornea*smoothstep(.02,.36,uFace);
  outgoingLight+=visible*(key*vec3(3.15,3.05,2.9)+pin*vec3(.68,.71,.78));
  // Dim diffuse reflection of the lower bowl, interrupted by the
  // dark, recessed pupil. Keep it much weaker than the two lamps.
  float bowl=exp(-pow(abs(length(pupil)-.81)*7.,2.))*(1.-smoothstep(-.65,-.15,pupil.y));
  // A dim strip of sky in the upper cornea and a broken line of
  // light at the tear film below the iris. Both move with the eye.
  float horizon=exp(-pow(abs(pupil.y-.37+.18*pupil.x*pupil.x)*6.,2.));
  float lower=exp(-pow(abs(length(pupil)-.90)*10.,2.))
    *(1.-smoothstep(-.90,-.55,pupil.y))*(.3+.7*vn(12.*pupil));
  outgoingLight+=visible*(vec3(.011,.014,.018)*bowl+vec3(.023,.034,.048)*horizon
    +vec3(.075,.072,.066)*lower);
}`;
