import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PrimeSimplex } from "./PrimeSimplex";

function draw(n: number, count: 3 | 4, support: [number, number][], en = false) {
  const factors = support.map(([prime, exponent]) => ({ prime, exponent }));
  return renderToStaticMarkup(
    <PrimeSimplex
      n={n}
      factors={factors}
      count={count}
      en={en}
      onCount={() => {}}
      onSelectNatural={() => {}}
    />,
  );
}

it("distinguishes two occupancies of one axis from two distinct axes", () => {
  expect(draw(4, 3, [[2, 2]])).toContain("Dois passos no eixo 2.");
  const view = draw(6, 3, [
    [2, 1],
    [3, 1],
  ]);
  expect(view).toContain("Ponto médio entre Φ(4) e Φ(9).");
  expect(view.match(/data-point=/g)).toHaveLength(10);
});

it("fits the prime support in a triangle and a tetrahedron", () => {
  expect(
    draw(14, 3, [
      [2, 1],
      [7, 1],
    ]),
  ).toContain("Triângulo · Eixos 2, 3, 7");
  const view = draw(
    14,
    4,
    [
      [2, 1],
      [7, 1],
    ],
    true,
  );
  expect(view.match(/data-point=/g)).toHaveLength(15);
  expect(view).toContain("14 = 2 × 7 · Φ = (1, 0, 0, 1)");
  expect(view).toContain("Midpoint between Φ(4) and Φ(49).");
});

it("includes 11, 121 and the midpoint 77 on demand", () => {
  const eleven = draw(11, 4, [[11, 1]]);
  expect(eleven).toContain('data-point="11"');
  expect(eleven).toContain("11 · Φ = (0, 0, 0, 1)");
  expect(eleven).toContain('data-point="121"');
  expect(draw(121, 4, [[11, 2]])).toContain("Dois passos no eixo 11.");
  expect(
    draw(77, 4, [
      [7, 1],
      [11, 1],
    ]),
  ).toContain("Ponto médio entre Φ(49) e Φ(121).");
});

it("explains higher layers and missing axes without plotting a false point", () => {
  const view = draw(2310, 4, [
    [2, 1],
    [3, 1],
    [5, 1],
    [7, 1],
    [11, 1],
  ]);
  expect(view).toContain("Ω(2310) = 5");
  expect(view).toContain("Fora da vista");
  expect(view).not.toContain('data-point="2310"');
});

it("does not offer oversized products as global selections", () => {
  const view = draw(999983, 4, [[999983, 1]]);
  expect(view).toContain('data-point="999983"');
  expect(view).toContain("999966000289");
  expect(view).toMatch(/<button[^>]*disabled[^>]*>999966000289<\/button>/);
});
