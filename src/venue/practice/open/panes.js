// Window glass. Behind each pane there is a room of its own, worked out in the shader: walls, a ceiling, something against the back wall, blinds or curtains, and a lamp if anybody is in. In front of it is the sky, reflected.
import * as THREE from 'three';
// kinds of window: how the frame divides it, across and up
export const SASH = 0, SHOP = 1, OFFICE = 2, DOOR = 3;
// night: how much brighter a lit room is than one by day. on: how many are lit, 0 to 1. frame: colour of the frames, [r, g, b]
export function glass(light, { night = 0, on = .1, frame = [.62, .60, .56], power = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .07, metalness: 0, envMapIntensity: 1.5 }); m.userData.u = { uNight: { value: new THREE.Vector3(night, on, power) }, uFrame: { value: new THREE.Vector3(...frame) } };
  // win: width and height in metres, a number of its own from 0 to 1, and the kind. uv runs from 0 to 1 over the pane
  return light.dress(m, {
    name: 'pane', vhead: 'attribute vec4 win; flat varying vec4 vWin; varying vec2 vPane; flat varying vec3 vOut;', vertex: 'vWin=win; vPane=uv; vOut=normalize(mat3(modelMatrix)*normal);',
    head: `flat varying vec4 vWin; varying vec2 vPane; flat varying vec3 vOut; uniform vec3 uNight,uFrame; float hs(float n){return fract(sin(n*127.1)*43758.5453);} float frameAt,roomLit; vec3 roomGlow;
     vec3 hue(float h){ return h<.3?vec3(.72,.66,.55):h<.5?vec3(.62,.64,.62):h<.66?vec3(.70,.55,.42):h<.8?vec3(.48,.55,.58):vec3(.76,.73,.68); }
     void inside(){ vec2 s=vWin.xy,p=vPane*s; float id=vWin.z*997.,kind=vWin.w; float aa=length(fwidth(p))*.7+.002; vec2 n=kind<.5?vec2(1.,2.):kind<1.5?vec2(max(1.,floor(s.x/1.6)),1.):kind<2.5?vec2(max(1.,floor(s.x/1.3)),1.):vec2(1.,1.); float w=kind<.5?.045:kind<1.5?.05:.035;
      vec2 e=min(p,s-p),c=abs(fract(p/s*n+.5)-.5)*s/n; float f=min(e.x,e.y)-w; if(n.x>1.5) f=min(f,c.x-w*.55); if(n.y>1.5) f=min(f,c.y-w*.6); if(kind>.5&&kind<1.5&&s.y>2.4) f=min(f,abs(p.y-(s.y-.62))-w*.6); frameAt=1.-smoothstep(-aa,aa,f);
      // look into a box behind the pane
      vec3 v=normalize(vOW-cameraPosition),R=normalize(cross(vec3(0.,1.,0.),vOut)); vec3 d=vec3(dot(v,R),v.y,max(.02,-dot(v,vOut))); vec3 size=kind>.5&&kind<2.5?vec3(max(s.x,5.),3.1,6.):vec3(max(3.6,s.x+1.6),2.75,4.2); vec3 o=vec3(p.x+(size.x-s.x)*hs(id+1.),p.y+(kind>.5?.15:.72),0.); vec3 t=vec3(d.x>0.?(size.x-o.x)/d.x:-o.x/min(d.x,-1e-4),d.y>0.?(size.y-o.y)/d.y:-o.y/min(d.y,-1e-4),size.z/d.z); float q=min(t.x,min(t.y,t.z)); vec3 h=o+d*q;
      vec3 wall=hue(hs(id+2.)),col=wall; float deep=h.z/size.z; if(q==t.y) col=d.y>0.?vec3(.80):mix(vec3(.34,.22,.13),vec3(.30,.31,.33),step(.5,hs(id+3.))); else { vec2 g=q==t.z?h.xy:h.zy; float a=hs(id+4.+(q==t.z?0.:3.)); float x=.15+a*.5; float wide=.9+a*1.1; // shelves, a cupboard, a picture
        if(g.x>x&&g.x<x+wide&&g.y<1.1+a*1.2){ col=mix(vec3(.30,.19,.11),vec3(.16,.18,.21),step(.55,a)); float sh=fract(g.y*2.6); if(a>.3&&sh>.12) { float b=hs(floor(g.x*17.)+floor(g.y*2.6)*31.+id); col=mix(vec3(b*.5,.16+.2*hs(b*9.),.30*hs(b*5.)),col,step(.86,b)); } }
        if(kind>.5&&kind<1.5){ float sh=fract(g.y*2.2); float b=hs(floor(g.x*9.)+floor(g.y*2.2)*17.+id); if(g.y<2.1) col=sh<.1?vec3(.55):mix(vec3(.62*b,.45*hs(b*3.),.42*hs(b*7.)),vec3(.5),.15); }
        vec2 pic=abs(g-vec2(size.x*.62,1.65))-vec2(.35,.26); if(q==t.z&&max(pic.x,pic.y)<0.) col=max(pic.x,pic.y)>-.03?vec3(.08):mix(vec3(.2,.35,.42),vec3(.72,.45,.28),hs(id+floor(g.x*3.)+9.)); }
      float lit=step(hs(id+6.),uNight.y),warm=hs(id+7.); vec3 lamp=warm<.62?vec3(1.,.70,.38):warm<.85?vec3(1.,.83,.60):vec3(.72,.86,1.); vec3 at=vec3(size.x*(.3+.4*hs(id+8.)),kind>.5?2.9:1.9,size.z*.6); float near=1./(.55+dot(h-at,h-at)*.55);
      float day=.16*exp(-h.z*.42); roomGlow=col*(vec3(.85,.95,1.10)*day+lamp*near*lit*(.34+.9*uNight.x)); if(lit>.5) roomGlow+=lamp*smoothstep(.17,.13,length((h-vec3(at.x,at.y,h.z)).xy))*step(q,t.z+.001)*step(t.z-.001,q)*(.5+uNight.x*2.2); 
      // blinds, curtains, or nothing
      float how=hs(id+10.),down=kind>.5&&kind<1.5?0.:hs(id+11.); vec3 cloth=mix(vec3(.72,.69,.62),hue(hs(id+12.)),.5); float back=lit*(.16+.42*uNight.x); float y=1.-p.y/s.y;
      if(how<.38&&y<down*.85){ float sl=how<.2?.72+.28*sin(p.y*118.*clamp(1.-aa*14.,0.,1.)):1.; roomGlow=cloth*sl*(vec3(.13,.145,.165)+lamp*back); } else if(how<.72&&kind<.5){ float x=abs(p.x/s.x-.5)*2.,edge=.46+.34*down; if(x>edge){ float fold=.78+.22*sin(p.x*62.+sin(p.y*2.)*1.5); roomGlow=cloth*fold*(vec3(.11,.125,.14)+lamp*back*.8); } }
      roomGlow*=uNight.z; roomLit=lit; }`,
    body: 'inside(); diffuseColor.rgb=mix(vec3(.004,.006,.008),uFrame*vColor.rgb,frameAt);', extra: 'outgoingLight+=roomGlow*(1.-frameAt);'
  }), m.onBeforeCompile = (was => (s, R) => { was(s, R); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.55,frameAt);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(vec3(hs(vWin.z*71.),hs(vWin.z*37.),0.)-.5)*.035*(1.-frameAt));'); })(m.onBeforeCompile), m; // old glass is never quite flat
}
/* The skin of a tall building seen from afar: floors, panes that each reflect a little differently, and rooms with their lights on at night. uv in metres. */
export function curtain(light, { night = 0, on = .1, power = 1, name = 'tower' } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .0, envMapIntensity: 1.25 }); m.userData.u = { uNight: { value: new THREE.Vector3(night, on, power) } }; light.dress(m, {
    name, vhead: 'attribute vec4 win; flat varying vec4 vWin; varying vec2 vPane; flat varying vec3 vOut;', vertex: 'vWin=win; vPane=uv; vOut=normalize(mat3(modelMatrix)*normal);',
    // win: the size of a pane, [across, up], a number of its own, and how much of it is wall
    head: `flat varying vec4 vWin; varying vec2 vPane; flat varying vec3 vOut; uniform vec3 uNight; float hs2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float paneIs; vec2 paneAt; vec3 lamps;
     void skin(){ vec2 s=vWin.xy,g=vPane/s,c=floor(g),f=fract(g); vec2 aa=fwidth(g)*.7+1e-4; float wall=vWin.w; vec2 lo=vec2(.06+.20*wall,.10+.24*wall),hi=1.-vec2(.06+.20*wall,.06+.10*wall); vec2 q=smoothstep(lo-aa,lo+aa,f)*(1.-smoothstep(hi-aa,hi+aa,f)); float whole=(hi.x-lo.x)*(hi.y-lo.y); paneIs=mix(q.x*q.y,whole,smoothstep(.5,1.6,max(aa.x,aa.y))); paneAt=c;
      float seed=vWin.z*57.,r=hs2(c+seed),fl=hs2(vec2(floor(c.x/6.),c.y)+seed+3.); float lit=step(r*.72+fl*.28,uNight.y); vec3 k=hs2(c+seed+5.)<.70?vec3(1.,.60,.27):hs2(c+seed+7.)<.62?vec3(1.,.80,.55):vec3(.62,.80,1.); float dimmed=.25+.9*hs2(c+seed+9.); dimmed*=.72+.28*step(.3,f.x+hs2(c+2.)*.6); float mean=smoothstep(.6,2.,max(aa.x,aa.y)); lamps=mix(k*lit*dimmed,vec3(1.,.76,.48)*uNight.y*.62,mean)*paneIs; }`,
    body: 'skin(); { float r=hs2(paneAt+vWin.z*91.); float pier=vWin.w>.3?smoothstep(.30,.36,abs(fract(vPane.x/vWin.x/3.)-.5))*.16:0.; diffuseColor.rgb*=(.80-pier)*(.82+.30*vn(vPane*vec2(.16,.03)+vWin.z*40.)); diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.2*hs2(vec2(floor(vPane.y/vWin.y),vWin.z))),vec3(.012,.018,.024)*(.6+r*1.2)+step(.80,r)*vec3(.10,.10,.095)*(1.-uNight.x),paneIs); }', extra: 'outgoingLight+=lamps*uNight.z*(.02+uNight.x);'
  }); const was = m.onBeforeCompile; m.onBeforeCompile = (s, R) => { was(s, R); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.82,.10,paneIs);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float near=smoothstep(2.,.4,length(fwidth(vPane/vWin.xy))); normal=normalize(normal+(vec3(hs2(paneAt+1.),hs2(paneAt+2.),0.)-.5)*.05*paneIs*near); }'); }; return m;
}
