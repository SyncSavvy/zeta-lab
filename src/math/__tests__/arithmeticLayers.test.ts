import { describe, expect, it } from "vitest";
import {
  buildArithmeticLayersCsv,
  computeLayersLcm,
  evaluateLayerCell,
  evaluateLayerPulses,
  formatLayerCellValue,
  getColumnSummary,
  getConstantKCells,
  getLayerOccupiedPositions,
  getNearestOccupiedInLayer,
} from "../arithmeticLayers";
import { isPrime } from "../engine";

const BENCHMARK_NUMBERS = [
  1, 2, 3, 4, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 28, 29, 30, 36, 49, 60,
  100, 120, 360,
];

describe("Arithmetic Layers (Camadas Aritméticas) — Mathematical Validation", () => {
  it("validates exact identities d²=2(b-a)², n=a²+ak, D_a(a²)=0, and step recurrence across all 24 benchmark integers", () => {
    for (const n of BENCHMARK_NUMBERS) {
      const col = getColumnSummary(n);

      // Occupied layers count MUST equal ceil(τ(n)/2)
      expect(col.occupiedCount).toBe(Math.ceil(col.tau / 2));
      expect(col.occupiedCount).toBe(col.expectedOccupiedCount);

      // For n > 1, absence of internal layers (a >= 2) is strictly equivalent to primality
      if (n > 1) {
        expect(col.internalCount === 0).toBe(isPrime(n));
        expect(col.isPrime).toBe(isPrime(n));
      } else {
        expect(col.isPrime).toBe(false);
        expect(col.occupiedLayers).toEqual([1]);
      }

      // Layer 1 (maximum distance) is always occupied with D_1(n) = (n-1)√2
      const top = evaluateLayerCell(n, 1);
      expect(top.state).toBe("occupied");
      expect(top.k).toBe(n - 1);
      expect(top.d).toBeCloseTo((n - 1) * Math.SQRT2, 12);

      // Inspect every layer a from 1 up to maxLayerA + 2
      for (let a = 1; a <= col.maxLayerA + 2; a++) {
        const cell = evaluateLayerCell(n, a);

        if (n < a * a) {
          expect(cell.state).toBe("before_birth");
          expect(cell.k).toBeNull();
          expect(cell.d).toBeNull();
          expect(cell.exactLabel).toBe("");
          // Empty / before_birth must NEVER be rendered or treated as zero
          expect(formatLayerCellValue(cell, "radical", false)).toBe("");
          expect(formatLayerCellValue(cell, "coeff", false)).toBe("");
        } else if (n % a !== 0) {
          expect(cell.state).toBe("empty");
          expect(cell.k).toBeNull();
          expect(cell.d).toBeNull();
          expect(cell.remainder).toBe(n % a);
          expect(cell.remainder).toBeGreaterThan(0);
          expect(formatLayerCellValue(cell, "radical", false)).toBe("");
          expect(formatLayerCellValue(cell, "coeff", false)).toBe("");
        } else {
          expect(cell.state).toBe("occupied");
          expect(cell.b).toBe(n / a);
          expect(cell.k).toBe(n / a - a);
          expect(cell.positionIdentityExact).toBe(true);
          expect(cell.chordIdentityExact).toBe(true);

          // d² = 2(b - a)²
          const k = cell.k!;
          expect(cell.dSquaredBig).toBe(2n * BigInt(k) * BigInt(k));
          expect(cell.dSquared).toBe(2 * k * k);

          // n = a² + a*k
          expect(a * a + a * k).toBe(n);

          // D_a(a²) = 0
          if (n === a * a) {
            expect(cell.isBirth).toBe(true);
            expect(cell.k).toBe(0);
            expect(cell.d).toBe(0);
            expect(cell.exactLabel).toBe("0");
          } else {
            expect(cell.isBirth).toBe(false);
          }

          // Step recurrence: D_a(n + a) = D_a(n) + √2
          const nextInLayer = evaluateLayerCell(n + a, a);
          expect(nextInLayer.state).toBe("occupied");
          expect(nextInLayer.k).toBe(k + 1);
          expect(nextInLayer.d! - cell.d!).toBeCloseTo(Math.SQRT2, 12);
        }
      }
    }
  });

  it("matches all mandatory manuscript table examples (n=12, 15, 16, 28, 30) exactly", () => {
    // n = 12: Max 11√2, a=2 -> 4√2, a=3 -> √2, a=4 -> before_birth
    expect(evaluateLayerCell(12, 1).exactLabel).toBe("11√2");
    expect(evaluateLayerCell(12, 2).exactLabel).toBe("4√2");
    expect(evaluateLayerCell(12, 3).exactLabel).toBe("√2");
    expect(evaluateLayerCell(12, 4).state).toBe("before_birth");

    // n = 15: Max 14√2, a=2 -> empty (15/2=7.5, mod=1), a=3 -> 2√2
    expect(evaluateLayerCell(15, 1).exactLabel).toBe("14√2");
    const c15_2 = evaluateLayerCell(15, 2);
    expect(c15_2.state).toBe("empty");
    expect(c15_2.quotient).toBe(7.5);
    expect(c15_2.remainder).toBe(1);
    expect(evaluateLayerCell(15, 3).exactLabel).toBe("2√2");
    expect(getNearestOccupiedInLayer(15, 2)).toEqual({ prev: 14, next: 16 });

    // n = 16: Max 15√2, a=2 -> 6√2, a=3 -> empty, a=4 -> 0 (occupied birth!)
    expect(evaluateLayerCell(16, 1).exactLabel).toBe("15√2");
    expect(evaluateLayerCell(16, 2).exactLabel).toBe("6√2");
    expect(evaluateLayerCell(16, 3).state).toBe("empty");
    const c16_4 = evaluateLayerCell(16, 4);
    expect(c16_4.state).toBe("occupied");
    expect(c16_4.isBirth).toBe(true);
    expect(c16_4.k).toBe(0);
    expect(c16_4.d).toBe(0);
    expect(c16_4.exactLabel).toBe("0");

    // n = 28: Max 27√2, a=2 -> 12√2, a=3 -> empty, a=4 -> 3√2, a=5 -> empty
    expect(evaluateLayerCell(28, 1).exactLabel).toBe("27√2");
    expect(evaluateLayerCell(28, 2).exactLabel).toBe("12√2");
    expect(evaluateLayerCell(28, 3).state).toBe("empty");
    expect(evaluateLayerCell(28, 4).exactLabel).toBe("3√2");
    expect(evaluateLayerCell(28, 5).state).toBe("empty");

    // n = 30: Max 29√2, a=2 -> 13√2, a=3 -> 7√2, a=4 -> empty, a=5 -> √2
    expect(evaluateLayerCell(30, 1).exactLabel).toBe("29√2");
    expect(evaluateLayerCell(30, 2).exactLabel).toBe("13√2");
    expect(evaluateLayerCell(30, 3).exactLabel).toBe("7√2");
    expect(evaluateLayerCell(30, 4).state).toBe("empty");
    expect(evaluateLayerCell(30, 5).exactLabel).toBe("√2");
  });

  it("generates exact constant-k families n = a² + a·k for k = 0, 1, 2, 3", () => {
    expect(getConstantKCells(0, 1, 50).map((c) => c.n)).toEqual([
      1, 4, 9, 16, 25, 36, 49,
    ]);
    expect(getConstantKCells(1, 1, 60).map((c) => c.n)).toEqual([
      2, 6, 12, 20, 30, 42, 56,
    ]);
    expect(getConstantKCells(2, 1, 65).map((c) => c.n)).toEqual([
      3, 8, 15, 24, 35, 48, 63,
    ]);
    expect(getConstantKCells(3, 1, 75).map((c) => c.n)).toEqual([
      4, 10, 18, 28, 40, 54, 70,
    ]);
  });

  it("computes layer occupation progressions, wave pulses, exact LCM, and non-zero-conflated CSV", () => {
    // Layer 3 starts at 9 and steps by 3
    expect(getLayerOccupiedPositions(3, 1, 22)).toEqual([9, 12, 15, 18, 21]);

    // LCM of layers {2, 3, 4} = 12
    expect(computeLayersLcm([2, 3, 4])).toBe(12n);
    expect(computeLayersLcm([3, 5, 6])).toBe(30n);

    // Pulses for layers {2, 3} over 1..18:
    // Full coincidences occur at multiples of lcm(2,3)=6 that are >= 3²=9 -> 12, 18
    const pulses = evaluateLayerPulses([2, 3], 1, 18);
    const fullCoincidences = pulses
      .filter((p) => p.isFullCoincidence)
      .map((p) => p.n);
    expect(fullCoincidences).toEqual([12, 18]);

    // CSV must keep empty cells blank "" and zero distance as "0"
    const csv = buildArithmeticLayersCsv(15, 16, 4, "radical", true);
    const rows = csv.split("\n");
    // Row for n=15: a=2 is empty "", a=3 is "2√2", a=4 is before_birth ""
    expect(rows[1]).toBe("15,4,2,0,0,14√2,,2√2,");
    // Row for n=16: a=2 is "6√2", a=3 is empty "", a=4 is "0" (NOT blank!)
    expect(rows[2]).toBe("16,5,3,0,1,15√2,6√2,,0");
  });
});

describe("Quarter-circle display", () => {
  const arc = (n: number, a: number) => formatLayerCellValue(evaluateLayerCell(n, a), "arc", false);

  it("reduces multiples of π/2 in the top row", () => {
    expect(Array.from({ length: 12 }, (_, i) => arc(i + 1, 1))).toEqual([
      "0", "π/2", "π", "3π/2", "2π", "5π/2", "3π", "7π/2", "4π", "9π/2", "5π", "11π/2",
    ]);
  });

  it("preserves pre-birth and empty cells while distinguishing zero", () => {
    expect([3, 4, 5, 6, 8, 10, 12].map(n => arc(n, 2))).toEqual(["", "0", "", "π/2", "π", "3π/2", "2π"]);
    expect(arc(9, 3)).toBe("0");
    expect(arc(12, 3)).toBe("π/2");
  });

  it("exports the same arc lengths to CSV", () => {
    expect(buildArithmeticLayersCsv(12, 12, 3, "arc", false)).toContain("11π/2,2π,π/2");
  });
});
