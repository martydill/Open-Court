// The upper 576 rows hold the regular scoreboard. Keep the score and
// clock visible below the live feed with a second layout on the same map.
import * as THREE from 'three';
import { canvas, ctex } from '../art/canvas.js';
import { logo } from '../art/logos.js';

export function videoBoard(home, away) {
  const surface = canvas(1024, 720, () => {}), map = ctex(surface);
  const g = surface.getContext('2d');
  const feed = { value: null }, aspect = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { board: { value: map }, feed, aspect },
    vertexShader: `
      attribute float panelRatio;
      varying float ratio;
      varying vec2 vUv;
      void main(){
        ratio=panelRatio/.8;
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D board,feed;
      uniform float aspect;
      varying float ratio;
      varying vec2 vUv;
      void main(){
        vec2 sheet=vec2(vUv.x,aspect>0.?vUv.y:.2+.8*vUv.y);
        vec3 c=texture2D(board,sheet).rgb*1.5;
        if(aspect>0. && vUv.y>.2){
          // Crop to the screen instead of stretching the players.
          vec2 st=vec2(vUv.x,(vUv.y-.2)/.8)-.5;
          st*=min(vec2(1.),vec2(ratio/aspect,aspect/ratio));
          vec3 video=texture2D(feed,st+.5).rgb;
          // Limit the return from the board if it is in its own shot.
          c=.014+video*.94/(1.+.52*video);
        }
        gl_FragColor=vec4(c,1.);
      }`
  });
  function board(h, v, clock) {
    g.fillStyle = '#05090c';
    g.fillRect(0, 0, 1024, 720);
    const q = g.createLinearGradient(0, 0, 1024, 0);
    q.addColorStop(0, home.court.paint);
    q.addColorStop(1, away.court.paint);
    g.fillStyle = q;
    g.fillRect(0, 0, 1024, 116);
    g.fillRect(0, 576, 1024, 8);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.font = `62px "${home.kit.font}", Anton, Impact, sans-serif`;
    g.fillText(home.arena.name.toUpperCase(), 512, 62, 940);
    for (const [team, score, side] of [[home, h, -1], [away, v, 1]]) {
      logo(g, team, 512 + side * 362, 262, 210);
      g.fillStyle = '#fff';
      g.font = '176px Anton, Impact, sans-serif';
      g.fillText(score, 512 + side * 160, 278, 190);
      g.font = '94px Anton, Impact, sans-serif';
      g.fillText(score, 512 + side * 256, 654, 148);
      g.fillStyle = '#c9d4da';
      g.font = '58px Anton, Impact, sans-serif';
      g.fillText(team.abbr, 512 + side * 362, 440);
      g.fillText(team.abbr, 512 + side * 417, 654, 145);
    }
    g.fillStyle = '#ffb347';
    g.font = '104px Anton, Impact, sans-serif';
    g.fillText(clock, 512, 478, 490);
    g.font = '70px Anton, Impact, sans-serif';
    g.fillText(clock, 512, 654, 322);
    map.needsUpdate = true;
  }
  function panel(geometry, ratio) {
    const count = geometry.attributes.position.count;
    geometry.setAttribute('panelRatio', new THREE.BufferAttribute(new Float32Array(count).fill(ratio), 1));
    return new THREE.Mesh(geometry, material);
  }
  return { panel, board, feed, aspect };
}
