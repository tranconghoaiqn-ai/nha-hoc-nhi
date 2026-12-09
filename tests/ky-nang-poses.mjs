// Pretend children for Sân Kỹ Năng: screen landmarks (mirrored, as Motion gives them) of a child doing each move that
// Cú bảo asks for, built from segment angles (PoseCore.fromAngles) with the hands put where the move needs them.
import { PoseCore as P, KNContent as C } from "./helpers.mjs";
export const ASPECT = 4 / 3;
const I = P.I;
const T = 0.22;
export const stand = () => P.fromAngles({}, { aspect: ASPECT, T });
/* puts a hand (wrist + finger) at a point given in torso units from the middle of the hips (x right, y down) */
function hand(lm, side, x, y) {
  const hipM = { x: (lm[I.hipL].x + lm[I.hipR].x) / 2 * ASPECT, y: (lm[I.hipL].y + lm[I.hipR].y) / 2 };
  const px = (hipM.x + x * T) / ASPECT, py = hipM.y + y * T;
  for (const i of side === "L" ? [I.wrL, I.ixL, 17, 21] : [I.wrR, I.ixR, 18, 22]) lm[i] = { x: px, y: py, z: 0, visibility: 0.99 };
  return lm;
}
const at = (lm, i) => ({ x: (lm[i].x * ASPECT - (lm[I.hipL].x + lm[I.hipR].x) / 2 * ASPECT) / T, y: (lm[i].y - (lm[I.hipL].y + lm[I.hipR].y) / 2) / T });
export function pose(det) {
  const A = (spec, o) => P.fromAngles(spec, Object.assign({ aspect: ASPECT, T }, o));
  const s = stand();
  const both = (lm, a, b) => { hand(lm, "L", a.x, a.y); return hand(lm, "R", b.x, b.y); };
  switch (det) {
    case "stand": return s;
    case "handsUp": return A(C.POSES.up);
    case "armsOut": return A(C.POSES.out);
    case "leftUp": return A(C.POSES.leftUp);
    case "rightUp": return A(C.POSES.rightUp);
    case "hips": return A(C.POSES.hips);
    case "jump": return A({}, { jump: 0.35 });
    case "squat": return A({ tL: 80, sL: -20, tR: 80, sR: -20 });
    case "oneLeg": case "leftLeg": return A({ tL: 85, sL: 0 });
    case "rightLeg": return A({ tR: 85, sR: 0 });
    case "turn": { const lm = s; const m = (lm[I.shL].x + lm[I.shR].x) / 2; lm[I.shL] = Object.assign({}, lm[I.shL], { x: m - 0.01 }); lm[I.shR] = Object.assign({}, lm[I.shR], { x: m + 0.01 }); lm[I.nose] = Object.assign({}, lm[I.nose], { visibility: 0.1 }); return lm; }
    case "nose": { const n = at(s, I.nose); return hand(s, "R", n.x + 0.05, n.y + 0.05); }
    case "head": { const n = at(s, I.nose); return both(s, { x: n.x - 0.15, y: n.y - 0.4 }, { x: n.x + 0.15, y: n.y - 0.4 }); }
    case "ears": return both(s, at(s, I.earL), at(s, I.earR));
    case "shoulders": return both(s, at(s, I.shL), at(s, I.shR));
    case "tummy": return both(s, { x: -0.1, y: -0.3 }, { x: 0.1, y: -0.3 });
    case "knees": return both(s, at(s, I.knL), at(s, I.knR));
    case "toes": return both(s, at(s, I.anL), at(s, I.anR));
    case "clap": return both(s, { x: -0.04, y: -0.7 }, { x: 0.04, y: -0.7 });
    default: throw new Error("no pose for " + det);
  }
}
