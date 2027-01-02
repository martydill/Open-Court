// Distant rows use a single instanced draw. Keep the props in the same
// plane and frame as the hands, including in reflections and camera cuts.
import * as THREE from 'three';
import { canvas, ctex } from '../art/canvas.js';
import { logo } from '../art/logos.js';
import { lum } from '../game/league.js';
import { PALETTE } from '../shaders.js';
import { PANEL_LIGHT, UPPER_LIGHT } from './spill.js';
import { seatRows } from './rows.js';
import { HOUSE_LIGHT } from './sections.js';

function signs(home, away) {
  return ctex(canvas(768, 256, g => {
    for (const [row, team] of [home, away].entries()) {
      const ink = lum(team.col[0]) < .44 ? team.col[0] : '#131820';
      const accent = team.col[1];
      for (let i = 0; i < 3; i++) {
        g.save();
        g.translate(i * 256, row * 128);
        g.fillStyle = i === 1 ? ink : '#fff7de';
        g.fillRect(0, 0, 256, 128);
        g.strokeStyle = i === 1 ? accent : ink;
        g.lineWidth = 7;
        g.strokeRect(6, 6, 244, 116);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = i === 1 ? '#fff7de' : ink;
        g.font = '90px Anton, Impact, sans-serif';
        if (i === 0) {
          logo(g, team, 65, 64, 94);
          g.fillText(team.abbr, 176, 68, 118);
        } else if (i === 1) {
          g.fillText(team.nick.toUpperCase(), 128, 68, 218);
        } else {
          logo(g, team, 128, 64, 104);
          for (const x of [15, 181]) for (const y of [39, 59, 79]) {
            g.fillStyle = y === 59 ? accent : ink;
            g.fillRect(x, y, 60, 11);
          }
        }
        g.restore();
      }
    }
  }));
}

export function crowdRows(scene, data, material) {
  const plane = new THREE.PlaneGeometry(1.6, 2.4), count = data.length / 12;
  // Allow for the tallest standing pose, hop, sway and lean in the shader.
  const centre = (v, i) => v.set(data[12 * i], data[12 * i + 1] + 1.2, data[12 * i + 2]);
  return seatRows(scene, count, centre, new THREE.Vector3(1.2, 1.6, 1.2), [data], () => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    g.setAttribute('uv', plane.attributes.uv);
    const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(data.length), 12);
    for (const [i, name] of ['iP', 'iA', 'iT'].entries()) {
      g.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4));
    }
    return { mesh: new THREE.Mesh(g, material), buffers: [buffer] };
  });
}

export function grandstand(U, home, away) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, cards: { value: signs(home, away) } },
    side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `${PANEL_LIGHT}${UPPER_LIGHT}${HOUSE_LIGHT}
      attribute vec4 iP,iA,iT;
      uniform vec4 uPlay;
      uniform vec3 uBall;
      uniform float uT,uHype,uShow,uDim;
      varying vec2 vU,vLocal;
      varying vec3 vLight;
      flat varying vec4 vFan;
      void main(){
        float seed=iT.y, phase=iA.y, role=abs(iT.w);
        vec3 c=iP.xyz;
        float dist=distance(c.xz,uPlay.xy);
        float lag=.09+.019*dist+.23*seed+.012*c.y;
        float age=uPlay.z-lag;
        float pulse=smoothstep(0.,.36,age)*(1.-smoothstep(1.14+seed,2.42+seed,age));
        float answer=pulse*uShow*abs(uPlay.w);
        float glad=iT.w*uPlay.w>0.?answer:0.;
        float groan=answer-glad;
        float house=iT.w<0.?.08:uHype;
        // Let the nearest blocks stand first, then the seats across
        // the building. Keep the two teams' reactions independent.
        float lift=glad*(.87-.24*smoothstep(5.,36.,dist));
        float up=step(iA.z,.57*house+lift-.28*groan-.055);
        float time=uT*uShow;
        float tt=time*(7.+phase*.42)+phase*3.;
        float f=8.-abs(mod(floor(tt),16.)-8.);
        float sit=floor(mod(time*(.17+.11*seed)+phase,3.));
        float fr=mix(sit,3.+f,up);
        float prop=up*role;
        if(prop>1.5) fr=prop>4.5?6.:3.;
        float cx=mod(iA.x,2.)*12.+fr, cy=floor(iA.x*.5);
        vU=vec2((cx+clamp(uv.x,.01,.99))/24.,1.-(cy+1.-clamp(uv.y,.006,.994))/12.);
        vLocal=uv;
        vFan=vec4(iT.z,up,iT.w,phase);
        vec3 d=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z));
        vec3 n=vec3(-sin(iP.w),0.,-cos(iP.w));
        d=normalize(mix(n,d,.72));
        vec3 r=vec3(d.z,0.,-d.x);
        float watch=smoothstep(2.7,4.6,uBall.y-.68*seed)*(1.-up)*uShow;
        float shoulder=smoothstep(.14,.66,uv.y);
        float hop=up*abs(sin(time*(5.4+seed*2.)+phase*2.))*(.046+.083*glad)*step(.42,seed)*uShow;
        float sway=sin(time*(1.6+seed)+phase)*(.018+.057*glad);
        vec3 w=c+(r*(position.x+shoulder*sway)+vec3(0.,position.y+1.10+hop,0.))*iA.w;
        w+=shoulder*(n*(.16*watch-.08*groan)-vec3(0.,.12*groan+.03*watch,0.));
        vec3 tint=mix(vec3(.80,.92,1.10),vec3(1.12,1.,.86),iT.z);
        vLight=iT.x*tint*uDim+.35*ribbonLight(w)
          +houseLight(c,time,uPlay.y)*(.22+.25*shoulder);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `
      uniform sampler2D map,cards;
      uniform float uClay,uDim,uFl,uT,uShow;
      uniform vec3 uTm,uTa;
      varying vec2 vU,vLocal;
      varying vec3 vLight;
      flat varying vec4 vFan;
      ${PALETTE}
      void main(){
        float seed=vFan.x, up=vFan.y, phase=vFan.w;
        float prop=up*abs(vFan.z);
        vec4 c=texture2D(map,vU);
        vec2 pixel=fwidth(vLocal);
        // The top of the poster extends beyond the cutout. Draw it
        // before rejecting transparent pixels around the spectator.
        if(prop>1.5 && prop<4.5){
          vec2 p=vLocal-vec2(.50,.815);
          p.y+=p.x*(.046*sin(uT*2.2*uShow+phase)+.10*(seed-.5));
          vec2 cell=p/vec2(.54,.18)+.5;
          if(all(lessThan(abs(cell-.5),vec2(.5)))){
            vec2 uv=(clamp(cell,.02,.98)+vec2(prop-2.,step(0.,vFan.z)))/vec2(3.,2.);
            vec3 paper=textureLod(cards,uv,max(0.,log2(pixel.x*474.))).rgb;
            gl_FragColor=vec4(paper*(.08+.52*vLight)*(.91+.09*cell.y),1.);
            return;
          }
        }
        float a=smoothstep(.25,.6,c.a);
        if(a<.3) discard;
        vec3 k=c.rgb*c.rgb*(1.25-.25*c.rgb);
        float y=vLocal.y;
        float head=1.-smoothstep(.055,.11,length(vec2((vLocal.x-.5)*.68,y-mix(.55,.70,up))));
        float skin=head*smoothstep(.012,.10,k.r-k.b);
        k*=1.+skin*vec3(.085,.052,.038);
        float grey=dot(k,vec3(.333));
        float kit=fract(seed*7.31);
        float tee=smoothstep(0.,.015,y-mix(.285,.385,up))
          *(1.-smoothstep(0.,.012,y-mix(.482,.612,up)))*(1.-skin);
        vec3 shirt=vFan.z<0.?uTa:kit>.53?uTm:cloth(fract(seed*31.7));
        shirt*=min(1.,.34/max(.001,max(shirt.r,max(shirt.g,shirt.b))));
        k=mix(k,(shirt+.014)*(.35+grey*3.2),tee*.86*step(.20,kit));
        k=mix(k,vec3(dot(k,vec3(.333))),mix(.14-.09*skin,1.,uClay));
        k*=vLight*mix(.32,1.12,smoothstep(.12,.72,y));
        if(prop>4.5){
          // Both filming poses hold a phone at eye level. A soft lens
          // reflection persists for seconds instead of a random flash.
          vec2 p=vLocal-vec2(.5,.659);
          vec2 size=vec2(.058,.021);
          vec2 cover=1.-smoothstep(size-.5*pixel,size+.5*pixel,abs(p));
          float light=.45+.55*smoothstep(-.65,.85,sin(uT*.96*uShow+phase));
          k=mix(k,vec3(.011,.016,.026),cover.x*cover.y);
          vec2 lens=(p-vec2(.035,.006))/max(pixel,vec2(.013,.009));
          k+=vec3(.74,.89,1.)*exp(-dot(lens,lens)*1.7)*light*uFl*3.;
        }
        gl_FragColor=vec4(k,a);
      }`
  });
}
