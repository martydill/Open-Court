// The crowd atlas has 24 people, with three seated frames followed by
// nine standing frames. Only two poses hold both hands apart overhead.
import { dice, sm } from '../math.js';

// Use a separate stream so a change of props never recasts the front rows.
// The sign of the role is the side supported. 1 = ordinary, 2–4 = signs,
// 5 = filming. The fourth component packs this into the existing seat data.
export function sections() {
  const roll = dice(1739);
  let lastSign = -Infinity, lastRow = -1, group = -1, visitors = false;
  return (row, seat, model) => {
    if (row !== lastRow) {
      lastRow = row;
      group = -1;
      lastSign = -Infinity;
    }
    if (group !== Math.floor(seat / 4)) {
      group = Math.floor(seat / 4);
      visitors = roll() < .07;
    }
    const side = visitors || roll() < .024 ? -1 : 1;
    const choice = roll();
    if (choice < .047 && seat - lastSign > 2 && seat > 1) {
      lastSign = seat;
      return [roll() < .5 ? 14 : 20, side * (2 + Math.floor(3 * roll()))];
    }
    if (choice > .95) return [roll() < .5 ? 1 : 7, side * 5];
    return [model, side];
  };
}

// A fanfare can only follow a home score. The sweep starts at the
// scoring end and dies before the next possession builds up. At low
// house light, slower moving pools of colour follow the introductions.
export function showCue(out, dim, goal, strength, calm) {
  const intro = sm(.38, .16, dim);
  const basket = sm(0, .25, goal) * (1 - sm(1.8, 2.65, goal)) * sm(.4, 1, strength);
  out.set(calm ? 0 : intro, calm ? 0 : basket);
}

// Shared by the seated figures, the upper decks and the aisle lights.
// Position is in world metres, including the offset of the arena.
export const HOUSE_LIGHT = `
  uniform vec2 uCue;
  uniform vec3 uClub;
  uniform float uGoal;
  vec3 houseLight(vec3 at, float time, float endZ){
    if(uCue.x+uCue.y==0.) return vec3(0.);
    vec2 q=at.xz-vec2(0.,uZc);
    float fromEnd=length(at.xz-vec2(0.,endZ));
    float edge=abs(fromEnd+at.y*.36-25.*(uGoal-.08));
    float wave=uCue.y*(.23+.92*(1.-smoothstep(1.,12.,edge)));
    vec2 axis=vec2(cos(time*.67),sin(time*.67));
    float beam=smoothstep(.80,.995,abs(dot(normalize(q),axis)));
    float sweep=uCue.x*(.17+.83*beam);
    return (uClub+vec3(.11,.13,.17))*(wave+sweep)+vec3(.25,.26,.28)*beam*beam*uCue.x;
  }
`;
