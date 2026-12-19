import { expect, it } from "vitest";
import { getNumberTraits } from "../numberTraits";

it("marks 29 as both prime and twin, using the divisor-pair definition for triples", () => {
  const t = getNumberTraits(29);
  expect(t.flags).toEqual({
    prime: true, twin: true, pythagorean: false, composite: false,
    square: false, cubic: false, interprime: false,
  });
  expect(t.twinInfo.twinsOfN).toEqual([31]);
  expect(getNumberTraits(5).twinInfo.twinsOfN).toEqual([3, 7]);
});

it("keeps independent properties and their witnesses for 12", () => {
  const t = getNumberTraits(12);
  expect(t.flags).toMatchObject({ composite: true, pythagorean: true, interprime: true, twin: false });
  expect(t.triples[0]).toMatchObject({ a: 3, b: 4, c: 5 });
  expect(t.interprime).toMatchObject({ p1: 11, p2: 13 });
});

it("distinguishes the unit from a composite sixth power", () => {
  expect(getNumberTraits(1).flags).toMatchObject({ prime: false, composite: false, square: true, cubic: true });
  expect(getNumberTraits(64).flags).toMatchObject({ composite: true, square: true, cubic: true });
  expect(getNumberTraits(16).flags).toMatchObject({ square: true, cubic: false, composite: true });
});
