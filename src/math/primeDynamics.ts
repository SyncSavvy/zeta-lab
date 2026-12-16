import { factorizePositiveInt } from "./arithmeticPhase";
import type { Complex } from "../types/math";

export const phase = (n: number, t: number) => -t * Math.log(n);
export const norm = (z: Complex) => Math.hypot(z.re, z.im);
export const distance = (a: Complex, b: Complex) =>
  Math.hypot(a.re - b.re, a.im - b.im);

export function compose(n: number, t: number) {
  return factorizePositiveInt(n).reduce(
    (angle, f) => angle + f.exp * phase(f.p, t),
    0,
  );
}

// Midpoint interpolation cancels the leading divergent term without evaluating zeta.
// UI domain keeps the extra partial sums cheap even during animation.
export function dynamics(sigma: number, t: number, N: number) {
  if (
    !Number.isInteger(N) ||
    N < 1 ||
    N > 4096 ||
    !(sigma > 0 && sigma <= 2) ||
    !(Math.abs(t) >= 2 && Math.abs(t) <= 100)
  )
    throw new RangeError("Outside the dynamics experiment domain");
  const q = Math.exp(Math.PI / Math.abs(t)),
    r = q ** (1 - sigma);
  const target = q * (N + 0.5) - 0.5,
    m = Math.floor(target),
    u = target - m;
  const weights = [r / (1 + r), (1 - u) / (1 + r), u / (1 + r)];
  const path: Complex[] = [{ re: 0, im: 0 }];
  let energy = 0,
    mass = 0,
    re = 0,
    im = 0;
  for (let n = 1; n <= m + 1; n++) {
    const a = n ** -sigma,
      theta = phase(n, t);
    re += a * Math.cos(theta);
    im += a * Math.sin(theta);
    path.push({ re, im });
    if (n <= N) {
      energy += a * a;
      mass += a;
    }
  }
  const tips = [path[N], path[m], path[m + 1]];
  const weighted = (k: keyof Complex) =>
    tips.reduce((v, z, i) => v + weights[i] * z[k], 0);
  const center = { re: weighted("re"), im: weighted("im") };
  const power = norm(path[N]) ** 2;
  return {
    path,
    energy,
    power,
    interference: power - energy,
    coherence: Math.sqrt(power) / mass,
    center,
    m,
    weights,
    tips,
  };
}

// Mean of |S_N|² over [-T,T]. The kernel is a Gram matrix of exponentials.
export function windowPower(sigma: number, N: number, T: number) {
  if (
    !(T > 0 && Number.isFinite(T)) ||
    !Number.isInteger(N) ||
    N < 1 ||
    N > 512
  )
    throw new RangeError();
  let sum = 0;
  for (let n = 1; n <= N; n++) {
    const a = n ** -sigma;
    sum += a * a;
    for (let m = 1; m < n; m++) {
      const x = T * Math.log(n / m);
      sum += (2 * a * m ** -sigma * Math.sin(x)) / x;
    }
  }
  return sum;
}
