// Restrict both coordinates to [1, ∞). Count the half below the diagonal
// by reflection, subtracting the square counted in both halves.
export function region(t: number) {
  const k = Math.floor(Math.sqrt(t));
  let points = -k * k;
  for (let a = 1; a <= k; a++) points += 2 * Math.floor(t / a);
  return { area: t * Math.log(t) - t + 1, points };
}

export function frontier(n: number) {
  const hits: number[] = [];
  for (let a = 1; a * a <= n; a++) {
    if (n % a) continue;
    hits.push(a);
    if (a * a !== n) hits.push(n / a);
  }
  return hits.sort((a, b) => a - b);
}

export function connections(n: number, a: number) {
  const b = n / a;
  const r = Math.sqrt((n + 1) / n);
  return [
    [a, (n + 1) / a],
    [(n + 1) / b, b],
    [a * r, b * r],
  ];
}
