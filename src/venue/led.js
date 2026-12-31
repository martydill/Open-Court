// Each painted strip has eight panels. Keep a logo still long enough to
// read it, then stagger the wipe by panel around the bowl.
import * as THREE from 'three';

export function boardMaterial(map, brightness, repeats, accent, { uT, uGoal, uShow }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      map: { value: map }, panels: { value: Math.round(8 * repeats) }, brightness: { value: brightness },
      accent: { value: new THREE.Vector3(...accent) }, uT, uGoal, uShow
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float uT,uGoal,uShow,panels,brightness;
      uniform vec3 accent;
      varying vec2 vUv;
      void main(){
        vec2 uv=vUv*vec2(panels,1.);
        float slot=floor(uv.x);
        vec2 p=vec2(fract(uv.x),uv.y);
        float clock=uT*uShow + .11*mod(slot,8.);
        float cycle=floor(clock/5.);
        float t=mod(clock,5.);
        float line=p.x+.18*(p.y-.5);
        float sweep=(t-4.)*1.34-line-.17;
        float page=slot+cycle;
        // Sample both sides of the seam with the same gradients so text
        // doesn't smear at the cut. Leave a small gutter between panels.
        vec2 dx=dFdx(uv)*vec2(.125,1.),dy=dFdy(uv)*vec2(.125,1.);
        vec2 cell=vec2(clamp(p.x,.005,.995)*.125,clamp(p.y,.01,.99));
        vec3 a=textureGrad(map,cell+vec2(page*.125,0.),dx,dy).rgb;
        vec3 b=textureGrad(map,cell+vec2((page+1.)*.125,0.),dx,dy).rgb;
        vec3 c=mix(a,b,smoothstep(-.025,.025,sweep));
        c+=accent*1.4*(1.-smoothstep(.015,.065,abs(sweep)));
        float shine=1.-smoothstep(.0,.15,abs(line-(t-1.)*.76));
        c+=uShow*shine*(.035+.23*c);
        // After a home basket the club takes over all boards for two seconds.
        float goal=uShow*smoothstep(0.,.32,uGoal)*(1.-smoothstep(1.85,2.35,uGoal));
        if(goal>0.){
          vec3 badge=textureGrad(map,cell+vec2(mod(slot,4.)*.25,0.),dx,dy).rgb;
          float chase=fract(p.x*5.-abs(p.y-.5)*.62-uGoal*2.);
          float stripe=1.-smoothstep(.05,.13,abs(chase-.5));
          c=mix(c,badge+accent*(.09+.38*stripe),goal);
        }
        vec2 grid=uv*vec2(256.,64.);
        float dots=1.-smoothstep(.22,.53,length(fract(grid)-.5));
        float resolve=1.-smoothstep(.32,.9,max(fwidth(grid.x),fwidth(grid.y)));
        float trim=smoothstep(.0,.035,min(p.y,1.-p.y));
        gl_FragColor=vec4(c*brightness*mix(1.,dots*1.95,resolve)*trim,1.);
      }`
  });
}
