import { getParesDivisores } from "./divisor";
import { phase } from "./layerRotation";

export const logRatio = (a: number, b: number) => Math.log(b / a);

/** QST-0004. Difference of Dirichlet arguments arg(a^-s) − arg(b^-s). */
export function relativePhases(n: number, t: number) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 1_000_000 || !Number.isFinite(t))
    throw new RangeError("Invalid relative phase parameters");
  let re = 0, im = 0, discreteRe = 0, discreteIm = 0;
  const pairs = getParesDivisores(n).map(([a, b]) => {
    const u = logRatio(a, b);
    const angle = t * u;
    const x = Math.cos(angle), y = Math.sin(angle);
    const dial = phase(b - a);
    discreteRe += dial.x;
    discreteIm += dial.y;
    re += x;
    im += y;
    return { a, b, u, angle, x, y, dial };
  });
  const diagonal = Number(Number.isInteger(Math.sqrt(n)));
  return {
    pairs, re, im, discreteRe, discreteIm, diagonal,
    ordered: 2 * re - diagonal,
    alignment: Math.hypot(re, im) / pairs.length,
    productAngle: -t * Math.log(n),
  };
}
