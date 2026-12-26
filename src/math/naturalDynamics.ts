import { layerDials, turnsAtBirth, compareLayerChains } from "./layerRotation";

// Keep whole turns so multiple simultaneous rotations animate in the correct direction.
export function naturalFrame(n: number) {
  let turns = 1 - n;
  return layerDials(n).dials.map((d) => {
    turns += d.k;
    return { ...d, q: turns - turnsAtBirth(d.a) };
  });
}
export function energy(n: number) {
  return compareLayerChains(n)?.D ?? null;
}
export function vertices(turns: number[]) {
  const points = [[0, 0]];
  for (const q of turns) {
    const [x, y] = points[points.length - 1],
      theta = ((q % 4) * Math.PI) / 2;
    const dx = Math.cos(theta),
      dy = Math.sin(theta);
    points.push([
      x + (Number.isInteger(q) ? Math.round(dx) : dx),
      y + (Number.isInteger(q) ? Math.round(dy) : dy),
    ]);
  }
  return points;
}
