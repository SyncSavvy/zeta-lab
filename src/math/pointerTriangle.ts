export type PointerSource = {
  origin: "arithmetic" | "phases";
  entries: { label: string; angle: number }[];
  index: number;
};

export function pointerTriangle(radians: number) {
  if (!Number.isFinite(radians))
    throw new RangeError("Expected finite radians");
  const tau = 2 * Math.PI;
  let angle = ((radians % tau) + tau) % tau;
  const quarter = Math.round(angle / (Math.PI / 2));
  if (Math.abs(angle - (quarter * Math.PI) / 2) < 1e-12)
    angle = ((quarter % 4) * Math.PI) / 2;
  const exact = angle === ((quarter % 4) * Math.PI) / 2;
  const cos = exact ? [1, 0, -1, 0][quarter % 4] : Math.cos(angle);
  const sin = exact ? [0, 1, 0, -1][quarter % 4] : Math.sin(angle);
  return {
    angle,
    degrees: (angle * 180) / Math.PI,
    cos,
    sin,
    tan: cos === 0 ? null : sin / cos,
    cot: sin === 0 ? null : cos / sin,
    sec: cos === 0 ? null : 1 / cos,
    csc: sin === 0 ? null : 1 / sin,
    area: Math.abs(sin * cos) / 2,
    axis: cos === 0 || sin === 0,
  };
}
