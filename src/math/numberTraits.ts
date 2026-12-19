import { isPrime } from "./engine";
import { getInterprimeInfo, getTwinPrimeInfo, isCubic, isSquare } from "./divisor";
import { getPythagoreanDivisorTriples } from "./arithmeticGeometry";

/** Properties can coexist. "Pythagorean" follows the lab's divisor-pair filter. */
export function getNumberTraits(n: number) {
  const prime = isPrime(n);
  const twinInfo = getTwinPrimeInfo(n);
  const interprime = getInterprimeInfo(n);
  const triples = getPythagoreanDivisorTriples(n);
  return {
    n, twinInfo, interprime, triples,
    flags: {
      prime,
      twin: twinInfo.isTwinPrime,
      pythagorean: triples.length > 0,
      square: isSquare(n),
      cubic: isCubic(n),
      interprime: interprime.isInterprime,
      composite: n > 1 && !prime,
    },
  };
}

export type NumberTraits = ReturnType<typeof getNumberTraits>;
