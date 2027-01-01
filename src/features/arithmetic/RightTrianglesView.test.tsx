import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { getCanonicalDivisorPairs } from "../../math/arithmeticGeometry";
import { RightTrianglesView } from "./RightTrianglesView";

const plot = (n: number, selected: number) => renderToStaticMarkup(
  <RightTrianglesView n={n} pairs={getCanonicalDivisorPairs(n)} selected={selected}
    onSelect={() => {}} en={false} />
);

it("uses the mirrored chord as hypotenuse with a right angle at (a,a)", () => {
  const html = plot(12, 1);
  expect(html).toContain("A(2, 6) B(6, 2) C(2, 2) · AB = 4√2");
  expect(html).toContain("AB² = 4² + 4² = 32");
  expect(html).toContain("k² / 2 = 8");
  expect(html).toContain("x, y ≥ 1");
});

it("collapses the square pair to one point, including n=1", () => {
  for (const [n,i] of [[1,0], [9,1]]) {
    const html = plot(n,i);
    expect(html).toContain("Ponto único");
    expect(html).not.toMatch(/NaN|Infinity|∠C = 90°/);
  }
});
