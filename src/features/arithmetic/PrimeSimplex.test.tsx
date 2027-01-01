import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PrimeSimplex } from "./PrimeSimplex";

const draw = (n: number, count: 3 | 4, en = false) =>
  renderToStaticMarkup(
    <PrimeSimplex n={n} count={count} en={en} onCount={() => {}} onSelectNatural={() => {}} />,
  );

it("distinguishes two occupancies of one axis from two distinct axes", () => {
  expect(draw(4, 3)).toContain("Dois passos no eixo 2.");
  expect(draw(6, 3)).toContain("Ponto médio entre Φ(4) e Φ(9).");
  expect(draw(6, 3).match(/data-point=/g)).toHaveLength(10);
});

it("includes prime factor 7 only on the 4-axis view", () => {
  expect(draw(14, 3)).toContain("fora das camadas");
  const view = draw(14, 4, true);
  expect(view.match(/data-point=/g)).toHaveLength(15);
  expect(view).toContain("14 = 2 × 7 · Φ = (1, 0, 0, 1)");
  expect(view).toContain("Midpoint between Φ(4) and Φ(49).");
});

it("keeps higher layers and unrepresented primes out of the drawing", () => {
  for (const n of [12, 11, 121]) {
    const view = draw(n, 4);
    expect(view).toContain("fora das camadas");
    expect(view).not.toContain(`data-point="${n}"`);
  }
});
