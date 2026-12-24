// Dunk choreography. The legs and take-off are captured; the ball path, palm, body lean, leg shape, spin and hang are drawn here.
// Times are seconds in the base clip. Ball keys are measured from the middle of the shoulders, in metres:
// [time, out toward the dunking hand, up, forward, palm angle (0 forward, -90 down, -180 back, -270 up).
// The palm must never point along the arm, or the hand flips over
// lean is [time, radians forward]; legs is [time, thigh, knee]. spin: when he turns in the air, and how many half turns; an odd number
// leaves his back to the rim. stand: metres short of the rim he finishes. hang: how much less often he hangs on it
export const DUNKS = {
  one: { rel: .93, say: n => `${n} throws it down`, ball: [[.58, .08, .10, .36, -40], [.73, .18, .46, .18, -20], [.84, .19, .58, -.02, -10]], lean: [[.55, 0], [.80, -.14], [.95, .20], [1.3, 0]], legs: [[.6, 0, 0], [.80, -.1, .75], [.98, .25, .45], [1.28, 0, 0]] },
  two: { rel: .93, two: 1, say: n => `${n} with two hands`, ball: [[.58, 0, .12, .36, -30], [.72, 0, .50, .16, -20], [.83, 0, .56, -.12, -10]], lean: [[.55, 0], [.82, -.28], [.95, .30], [1.3, 0]], legs: [[.6, 0, 0], [.82, -.15, .95], [.97, .45, .55], [1.28, 0, 0]] },
  tomahawk: { rel: .96, say: n => `Tomahawk by ${n}`, ball: [[.54, .08, .02, .36, 0], [.67, .18, .40, .16, 0], [.78, .17, .40, -.15, 0], [.86, .17, .44, -.17, -5]], lean: [[.5, 0], [.68, -.20], [.84, -.44], [.97, .38], [1.16, .16], [1.34, 0]], legs: [[.6, 0, 0], [.82, -.35, 1.25], [.98, .55, .60], [1.28, 0, 0]] },
  windmill: { rel: .98, gather: .40, say: n => `Windmill by ${n}`, hang: .4, ball: [[.42, .16, -.26, .34, -60], [.54, .34, -.50, .04, -165], [.65, .36, -.28, -.32, -255], [.76, .30, .18, -.36, -310], [.87, .20, .58, -.08, -362]], lean: [[.42, .08], [.65, -.12], [.82, -.28], [.98, .30], [1.34, 0]], legs: [[.6, 0, 0], [.80, .20, 1.0], [.99, .40, .50], [1.28, 0, 0]] },
  reverse: { rel: .95, two: 1, stand: .56, spin: [.56, .90, 1], hang: .5, say: n => `Reverse dunk by ${n}`, ball: [[.58, 0, .08, .36, -20], [.74, 0, .46, .24, -50], [.86, 0, .60, .02, -90]], lean: [[.55, 0], [.80, -.12], [.96, -.42], [1.12, -.20], [1.34, 0]], legs: [[.6, 0, 0], [.80, .35, 1.05], [.98, .10, .60], [1.28, 0, 0]] },
  double: { rel: 1.0, two: 1, say: n => `Double clutch by ${n}`, ball: [[.56, 0, .28, .36, -20], [.67, 0, .50, .26, -10], [.79, 0, -.16, .40, -40], [.90, 0, .44, .28, -20]], lean: [[.55, 0], [.67, -.18], [.80, .34], [.91, -.04], [1.01, .26], [1.34, 0]], legs: [[.6, 0, 0], [.80, 1.05, 1.55], [.95, .30, .85], [1.05, .30, .45], [1.30, 0, 0]] },
  // he gathers it in close, turns all the way round and puts it down as he comes to face the rim
  spin360: { rel: 1.0, spin: [.52, .97, 2], hang: .4, say: n => `${n} with the 360`, ball: [[.52, .06, -.06, .34, -65], [.66, .12, -.10, .34, -75], [.79, .22, .28, .26, -40], [.90, .20, .60, .04, -10]], lean: [[.5, 0], [.70, .10], [.88, -.14], [1.0, .28], [1.34, 0]], legs: [[.6, 0, 0], [.80, .30, 1.05], [1.0, .30, .55], [1.28, 0, 0]] },
  // the ball swings low across him, lying in his palm, then out and up on the dunking side
  cradle: { rel: 1.0, hang: .6, say: n => `${n} rocks the cradle`, ball: [[.48, .10, -.06, .36, 45], [.63, -.20, -.36, .36, 55], [.72, .10, -.52, .34, 80], [.80, .54, -.24, .18, 70], [.86, .62, .20, .06, 35], [.93, .34, .56, -.02, 0]], lean: [[.42, .08], [.70, .20], [.88, -.22], [1.0, .30], [1.34, 0]], legs: [[.6, 0, 0], [.82, .30, 1.0], [1.01, .35, .50], [1.28, 0, 0]] },
  // up past his ear with one hand and back over his head
  reverse1: { rel: .97, stand: .52, spin: [.56, .92, 1], hang: .4, say: n => `One-handed reverse by ${n}`, ball: [[.56, .08, -.04, .36, 60], [.70, .22, .10, .32, 100], [.80, .26, .46, .22, 150], [.89, .16, .62, .04, 178]], lean: [[.55, 0], [.80, -.10], [.97, -.38], [1.12, -.20], [1.34, 0]], legs: [[.6, 0, 0], [.80, .30, 1.15], [.98, .10, .70], [1.28, 0, 0]] },
  stand: { base: 'shot', rel: .70, two: 1, t0: .04, air: .66, off: .41, land: .965, end: 1.2, arc: [.40, .99], say: n => `${n} with the power dunk`, ball: [[.06, 0, -.28, .36, 0], [.30, 0, -.20, .38, 0], [.45, 0, .40, .32, -10], [.58, 0, .58, -.02, -10]], lean: [[0, 0], [.25, .16], [.56, -.20], [.71, .28], [.95, 0]], legs: [[.4, 0, 0], [.58, -.05, .80], [.74, .35, .45], [.93, 0, 0]] }
};
// smooth curve through keys, component i
export function curve(K, t, i) { const n = K.length; if (t <= K[0][0]) return K[0][i]; if (t >= K[n - 1][0]) return K[n - 1][i]; let k = 0; while (t > K[k + 1][0]) k++; const a = K[k], b = K[k + 1], h = b[0] - a[0], u = (t - a[0]) / h, tan = j => j <= 0 || j >= n - 1 ? 0 : (K[j + 1][i] - K[j - 1][i]) / (K[j + 1][0] - K[j - 1][0]), m0 = tan(k) * h, m1 = tan(k + 1) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[i] + (u3 - u2) * m1; }
// which dunk fits: free = metres to the nearest defender, d = distance out, big = post player, jmp = how well he jumps
const LONG = ['windmill', 'cradle', 'spin360'], BACK = ['reverse', 'reverse1'];
export function chooseDunk(r, { free, d, big, stand, last, jmp = 99 }) {
  if (stand) return 'stand';
  const w = free < 1.35 ? { two: 4, one: 3, double: 2 } : free < 2.1 ? { one: 3, two: 3, tomahawk: 2.4, double: 2.2, reverse: .6, reverse1: .6 } : { tomahawk: 3, windmill: 3, cradle: 2.4, reverse: 2, reverse1: 2, spin360: 1.8, double: 1.8, two: 1.4, one: .8 };
  const cut = (l, k) => { for (const n of l) if (w[n]) w[n] *= k; }; if (jmp < 75) delete w.spin360; if (d < 2.7) for (const n of LONG) delete w[n]; if (d < 2.2) for (const n of [...BACK, 'double']) delete w[n];
  if (big) { cut(['two'], 1.8); cut(LONG, .5); cut(BACK, .6); } cut([last], .08); let t = 0; for (const k in w) t += w[k]; let x = r() * t; for (const k in w) if ((x -= w[k]) <= 0) return k; return 'two';
}
