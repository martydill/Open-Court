// A defender reads the trunk to anticipate a drive. His eyes can dart
// towards a change of hand while his head stays on the handler.
import { mix, sm } from '../math.js';

export function guardTarget(G, p, eyes = false) {
  const b = G.ball, h = b.own;
  if (!h || G.phase !== 'live' || h.team === p.team || p.A?.ctx !== 'onBall' || p.act || p.emo || p.reel) return null;
  const gather = h.act?.name === 'shot' || h.act?.name === 'layup';
  if (!gather && b.st !== 'drib' && b.st !== 'hold') return null;
  const t = h.cr ? h.cr.t / h.cr.d : 0;
  const glance = sm(.10, .38, t) * (1 - sm(.52, .83, t));
  const lift = sm(1.1, 1.65, b.y / h.s);
  const weight = gather ? mix(.42, 1, lift) : b.st === 'hold' ? .28 + .58 * lift : (eyes ? .68 : .16) * glance;
  // A small lead keeps the defender looking into the cut during a slide.
  const y = h.s * (b.st === 'drib' ? 1.15 : 1.32);
  return [mix(h.x + h.vx * .06, b.x, weight), mix(y, b.y, weight), mix(h.z + h.vz * .06, b.z, weight)];
}
