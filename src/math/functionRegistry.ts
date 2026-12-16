/**
 * Extensible Complex Function Registry
 *
 * Centralizes metadata, mathematical properties, presets, overlays,
 * fast inner-loop evaluators (for Web Workers), and classified evaluators
 * (for the Advanced Complex Inspector).
 */

import type {
  Complex,
  ComplexEvalResult,
  ComplexFunctionMeta,
  FunctionId,
} from "../types/math";
import {
  classifyComplexResult,
  completedZetaRaw,
  cosRaw,
  etaRaw,
  expRaw,
  gammaRaw,
  logDerivZetaRaw,
  recipZetaRaw,
  sinRaw,
  xiRaw,
  zetaPrimeRaw,
  zetaRaw,
} from "./specialFunctions";
import { cCos, cExp, cSin } from "./complex";

const ZETA_PRESETS = [
  {
    id: "rho1-explore",
    labelEn: "Explore ρ₁ (1:1)",
    labelPt: "Explorar ρ₁ (1:1)",
    subtitle: "ρ₁ ≈ ½ + 14.135i",
    viewport: { reMin: -1.1, reMax: 2.1, imMin: 11.7, imMax: 16.6 },
    aspectLock: true,
    focusKind: "local" as const,
  },
  {
    id: "rho1",
    labelEn: "Vortex ρ₁",
    labelPt: "Vórtice ρ₁",
    subtitle: "t ≈ 14.1347",
    viewport: { reMin: 0.0, reMax: 1.0, imMin: 13.63, imMax: 14.63 },
    aspectLock: true,
    focusKind: "local" as const,
  },
  {
    id: "pole",
    labelEn: "Pole at s = 1",
    labelPt: "Polo em s = 1",
    subtitle: "Re[-1.5,3.5] Im[-2.5,2.5]",
    viewport: { reMin: -1.5, reMax: 3.5, imMin: -2.5, imMax: 2.5 },
    aspectLock: true,
    focusKind: "local" as const,
  },
  {
    id: "zeros",
    labelEn: "First Zeros",
    labelPt: "Primeiros Zeros",
    subtitle: "Re[-1,2] Im[11,27]",
    viewport: { reMin: -1.0, reMax: 2.0, imMin: 11, imMax: 27 },
    aspectLock: true,
    focusKind: "region" as const,
  },
  {
    id: "overview",
    labelEn: "Critical Panorama",
    labelPt: "Panorama Crítico",
    subtitle: "Re[-3,4] Im[-24,28]",
    viewport: { reMin: -3.0, reMax: 4.0, imMin: -24, imMax: 28 },
    aspectLock: true,
    focusKind: "region" as const,
  },
  {
    id: "strip",
    labelEn: "Critical Strip",
    labelPt: "Faixa Crítica",
    subtitle: "Re[-0.5,1.5] Im[-32,32]",
    viewport: { reMin: -0.5, reMax: 1.5, imMin: -32, imMax: 32 },
    aspectLock: true,
    focusKind: "region" as const,
  },
  {
    id: "trivial",
    labelEn: "Trivial Zeros",
    labelPt: "Zeros Triviais",
    subtitle: "Re[-14,2] Im[-4,4]",
    viewport: { reMin: -14.0, reMax: 2.0, imMin: -4.0, imMax: 4.0 },
    aspectLock: true,
    focusKind: "region" as const,
  },
  {
    id: "gram",
    labelEn: "Gram & Zeros",
    labelPt: "Gram e Zeros",
    subtitle: "Re[-0.4,1.4] Im[28,52]",
    viewport: { reMin: -0.4, reMax: 1.4, imMin: 28, imMax: 52 },
    aspectLock: true,
    focusKind: "region" as const,
  },
  {
    id: "high",
    labelEn: "High Strip t≈100",
    labelPt: "Faixa Alta t≈100",
    subtitle: "Re[-0.4,1.4] Im[90,112]",
    viewport: { reMin: -0.4, reMax: 1.4, imMin: 90, imMax: 112 },
    aspectLock: true,
    focusKind: "region" as const,
  },
];

export const FUNCTION_REGISTRY: Record<FunctionId, ComplexFunctionMeta> = {
  zeta: {
    id: "zeta",
    nameEn: "Riemann Zeta",
    namePt: "Zeta de Riemann",
    symbol: "ζ(s)",
    latex: "\\zeta(s)",
    descriptionEn:
      "Analytic continuation of ∑ n⁻ˢ to ℂ \\ {1}, linking prime distribution to complex zeros.",
    descriptionPt:
      "Continuação analítica de ∑ n⁻ˢ para ℂ \\ {1}, conectando a distribuição dos primos aos zeros complexos.",
    domainDescription: "ℂ \\ {1}",
    methodDescription: "Euler–Maclaurin (Re ≥ 0) + Functional Equation χ(s)ζ(1−s) (Re < 0)",
    zerosDescription: "Trivial at s = −2n (n ∈ ℕ⁺); non-trivial in 0 < Re(s) < 1 (RH: Re = 1/2).",
    polesDescription: "Simple pole at s = 1 with residue 1.",
    singularities: [
      { location: "s = 1", type: "simple_pole", description: "Simple pole with residue 1." },
    ],
    symmetries: ["ζ(s̄) = ζ̄(s)", "ζ(s) = χ(s)ζ(1 − s)"],
    hasDerivative: true,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: true,
    supportsGramPointsOverlay: true,
    supportsFunctionalMirror: true,
    poleMarkers: [{ re: 1, im: 0 }],
    presets: ZETA_PRESETS,
    numericalLimitations:
      "Double-precision Float64; accuracy degrades for |Im(s)| > 350 or deep left half-plane Re(s) < −40 due to Γ growth.",
    references: ["NIST DLMF §25.2", "Edwards (1974), Riemann's Zeta Function"],
  },
  eta: {
    id: "eta",
    nameEn: "Dirichlet Eta",
    namePt: "Eta de Dirichlet",
    symbol: "η(s)",
    latex: "\\eta(s)",
    descriptionEn:
      "Alternating zeta function η(s) = (1 − 2¹⁻ˢ)ζ(s); entire on ℂ with removable cancellation at s = 1 (η(1) = ln 2).",
    descriptionPt:
      "Função zeta alternada η(s) = (1 − 2¹⁻ˢ)ζ(s); inteira em ℂ com cancelamento removível em s = 1 (η(1) = ln 2).",
    domainDescription: "ℂ (entire)",
    methodDescription: "(1 − 2¹⁻ˢ)ζ(s) with analytic Taylor resolution near s = 1",
    zerosDescription: "All zeros of ζ(s) plus vertical zeros at s = 1 + 2πik/ln(2) (k ∈ ℤ \\ {0}).",
    polesDescription: "None (entire function).",
    singularities: [
      {
        location: "s = 1",
        type: "removable",
        description: "Removable singularity in product representation: lim_{s→1} η(s) = ln 2.",
      },
    ],
    symmetries: ["η(s̄) = η̄(s)"],
    hasDerivative: false,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: true,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [],
    presets: [
      {
        id: "eta-overview",
        labelEn: "Eta Strip & Line Re=1",
        labelPt: "Faixa Eta & Reta Re=1",
        subtitle: "Re[-3,4] Im[-20,25]",
        viewport: { reMin: -3, reMax: 4, imMin: -20, imMax: 25 },
        aspectLock: false,
      },
      {
        id: "eta-one",
        labelEn: "Regularity at s = 1",
        labelPt: "Regularidade em s = 1",
        subtitle: "η(1) = ln 2",
        viewport: { reMin: -1, reMax: 3, imMin: -10, imMax: 10 },
        aspectLock: false,
      },
    ],
    numericalLimitations: "Float64 precision inherited from Euler–Maclaurin ζ(s).",
    references: ["NIST DLMF §25.2.3"],
  },
  gamma: {
    id: "gamma",
    nameEn: "Gamma",
    namePt: "Gama",
    symbol: "Γ(s)",
    latex: "\\Gamma(s)",
    descriptionEn:
      "Meromorphic extension of the factorial Γ(n) = (n − 1)! with simple poles at non-positive integers.",
    descriptionPt:
      "Extensão meromorfa do fatorial Γ(n) = (n − 1)! com polos simples nos inteiros não positivos.",
    domainDescription: "ℂ \\ {0, −1, −2, …}",
    methodDescription: "Lanczos (g = 7, 9 terms) for Re(s) ≥ 1/2 + Euler reflection for Re(s) < 1/2",
    zerosDescription: "Nowhere zero (1/Γ(s) is entire).",
    polesDescription: "Simple poles at s = −n (n ∈ ℕ₀) with residue (−1)ⁿ/n!.",
    singularities: [
      {
        location: "s = 0, −1, −2, …",
        type: "simple_pole",
        description: "Simple poles at all non-positive integers.",
      },
    ],
    symmetries: ["Γ(s̄) = Γ̄(s)", "Γ(s + 1) = s Γ(s)", "Γ(s)Γ(1 − s) = π / sin(πs)"],
    hasDerivative: false,
    supportsCriticalStripOverlay: false,
    supportsZetaZerosOverlay: false,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: true,
    poleMarkers: [
      { re: 0, im: 0 },
      { re: -1, im: 0 },
      { re: -2, im: 0 },
      { re: -3, im: 0 },
      { re: -4, im: 0 },
    ],
    presets: [
      {
        id: "gamma-poles",
        labelEn: "Poles & Right Plane",
        labelPt: "Polos & Semiplano Dir.",
        subtitle: "Re[-4.5,4.5] Im[-4,4]",
        viewport: { reMin: -4.5, reMax: 4.5, imMin: -4, imMax: 4 },
        aspectLock: true,
      },
      {
        id: "gamma-origin",
        labelEn: "Origin & s = 1/2",
        labelPt: "Origem & s = 1/2",
        subtitle: "Re[-2.5,2.5] Im[-2.5,2.5]",
        viewport: { reMin: -2.5, reMax: 2.5, imMin: -2.5, imMax: 2.5 },
        aspectLock: true,
      },
    ],
    numericalLimitations:
      "Overflows Float64 for Re(s) > 170; decays exponentially as |Im(s)| grows.",
    references: ["NIST DLMF §5.2", "Lanczos (1964)"],
  },
  xi: {
    id: "xi",
    nameEn: "Riemann Xi",
    namePt: "Xi de Riemann",
    symbol: "ξ(s)",
    latex: "\\xi(s)",
    descriptionEn:
      "Entire completed zeta function ξ(s) = ½s(s−1)π^(−s/2)Γ(s/2)ζ(s), strictly symmetric under s ↔ 1 − s.",
    descriptionPt:
      "Função zeta completada inteira ξ(s) = ½s(s−1)π^(−s/2)Γ(s/2)ζ(s), estritamente simétrica sob s ↔ 1 − s.",
    domainDescription: "ℂ (entire)",
    methodDescription: "Log-space Lanczos + Euler–Maclaurin + reflection symmetry ξ(s) = ξ(1 − s)",
    zerosDescription: "Exactly the non-trivial zeros of ζ(s).",
    polesDescription: "None (entire function; ξ(0) = ξ(1) = 1/2).",
    singularities: [
      {
        location: "s = 0, 1",
        type: "removable",
        description: "Poles of Γ(s/2) and ζ(s) cancel s(s−1), yielding ξ(0) = ξ(1) = 1/2.",
      },
    ],
    symmetries: ["ξ(s) = ξ(1 − s)", "ξ(s̄) = ξ̄(s)", "ξ(½ + it) ∈ ℝ"],
    hasDerivative: false,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: true,
    poleMarkers: [],
    presets: [
      {
        id: "xi-strip",
        labelEn: "Symmetric Strip",
        labelPt: "Faixa Simétrica",
        subtitle: "Re[-3,4] Im[-18,18]",
        viewport: { reMin: -3, reMax: 4, imMin: -18, imMax: 18 },
        aspectLock: false,
      },
      {
        id: "xi-zeros",
        labelEn: "First Zeros",
        labelPt: "Primeiros Zeros",
        subtitle: "Re[-1,2] Im[10,28]",
        viewport: { reMin: -1, reMax: 2, imMin: 10, imMax: 28 },
        aspectLock: false,
      },
    ],
    numericalLimitations:
      "Decays rapidly as exp(−π|t|/4) along the critical line; underflows Float64 near |t| > 800.",
    references: ["NIST DLMF §25.4.4", "Edwards (1974), Ch. 1"],
  },
  zeta_prime: {
    id: "zeta_prime",
    nameEn: "Zeta Derivative",
    namePt: "Derivada da Zeta",
    symbol: "ζ′(s)",
    latex: "\\zeta'(s)",
    descriptionEn:
      "First complex derivative of ζ(s), with a double pole at s = 1 and Speiser's theorem linking zeros to RH.",
    descriptionPt:
      "Primeira derivada complexa de ζ(s), com polo duplo em s = 1 e teorema de Speiser ligando zeros à HR.",
    domainDescription: "ℂ \\ {1}",
    methodDescription: "4th-order central difference over Euler–Maclaurin / reflection ζ(s)",
    zerosDescription: "Zeros lie in Re(s) ≥ 1/2 (if RH holds, by Speiser's theorem) and on negative real axis.",
    polesDescription: "Double pole at s = 1: ζ′(s) ~ −1/(s − 1)².",
    singularities: [
      { location: "s = 1", type: "pole", description: "Double pole with leading term −(s − 1)⁻²." },
    ],
    symmetries: ["ζ′(s̄) = ζ̄′(s)"],
    hasDerivative: false,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [{ re: 1, im: 0 }],
    presets: ZETA_PRESETS.slice(0, 5),
    numericalLimitations: "Finite-difference step limits effective precision to ~11–12 significant digits.",
    references: ["Speiser (1934)", "NIST DLMF §25.2"],
  },
  log_deriv_zeta: {
    id: "log_deriv_zeta",
    nameEn: "Logarithmic Derivative",
    namePt: "Derivada Logarítmica",
    symbol: "ζ′(s)/ζ(s)",
    latex: "\\frac{\\zeta'(s)}{\\zeta(s)}",
    descriptionEn:
      "Generates the von Mangoldt function −∑ Λ(n)n⁻ˢ for Re(s) > 1; poles at every zero and pole of ζ(s).",
    descriptionPt:
      "Gera a função de von Mangoldt −∑ Λ(n)n⁻ˢ para Re(s) > 1; polos em todos os zeros e no polo de ζ(s).",
    domainDescription: "ℂ \\ ({1} ∪ Zeros(ζ))",
    methodDescription: "Quotient ζ′(s)/ζ(s) with pole detection at zeros and s = 1",
    zerosDescription: "Zeros of ζ′(s) away from zeros of ζ(s).",
    polesDescription: "Simple pole at s = 1 (residue −1) and at each zero ρ of ζ (residue = multiplicity).",
    singularities: [
      { location: "s = 1 & zeros of ζ", type: "simple_pole", description: "Simple poles at s = 1 and all zeros of ζ." },
    ],
    symmetries: ["f(s̄) = f̄(s)"],
    hasDerivative: false,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: true,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [{ re: 1, im: 0 }],
    presets: ZETA_PRESETS.slice(0, 5),
    numericalLimitations: "Sensitive near high-order cancellation close to zeros of ζ.",
    references: ["Titchmarsh §1.1", "NIST DLMF §25.2"],
  },
  recip_zeta: {
    id: "recip_zeta",
    nameEn: "Reciprocal Zeta",
    namePt: "Recíproca da Zeta",
    symbol: "1/ζ(s)",
    latex: "\\frac{1}{\\zeta(s)}",
    descriptionEn:
      "Dirichlet generating function of the Möbius function ∑ μ(n)n⁻ˢ for Re(s) > 1; simple zero at s = 1.",
    descriptionPt:
      "Função geradora de Dirichlet da função de Möbius ∑ μ(n)n⁻ˢ para Re(s) > 1; zero simples em s = 1.",
    domainDescription: "ℂ \\ Zeros(ζ)",
    methodDescription: "Reciprocal of Euler–Maclaurin / reflection ζ(s)",
    zerosDescription: "Simple zero at s = 1.",
    polesDescription: "Poles at all trivial and non-trivial zeros of ζ(s).",
    singularities: [
      { location: "Zeros of ζ", type: "pole", description: "Poles wherever ζ(s) = 0." },
    ],
    symmetries: ["f(s̄) = f̄(s)"],
    hasDerivative: false,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: true,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [],
    presets: ZETA_PRESETS.slice(0, 5),
    numericalLimitations: "Large spikes near all zeros of ζ(s).",
    references: ["NIST DLMF §27.2"],
  },
  completed_zeta: {
    id: "completed_zeta",
    nameEn: "Completed Zeta",
    namePt: "Zeta Completada",
    symbol: "Λ(s)",
    latex: "\\pi^{-s/2}\\Gamma(s/2)\\zeta(s)",
    descriptionEn:
      "Meromorphic completed zeta Λ(s) = π^(−s/2)Γ(s/2)ζ(s) satisfying Λ(s) = Λ(1 − s) with poles at s = 0, 1.",
    descriptionPt:
      "Zeta completada meromorfa Λ(s) = π^(−s/2)Γ(s/2)ζ(s) satisfazendo Λ(s) = Λ(1 − s) com polos em s = 0, 1.",
    domainDescription: "ℂ \\ {0, 1}",
    methodDescription: "Symmetry reduction Re(s) ≥ 1/2 + Lanczos Γ(s/2) + Euler–Maclaurin ζ(s)",
    zerosDescription: "Non-trivial zeros of ζ(s).",
    polesDescription: "Simple poles at s = 0 (residue −1) and s = 1 (residue +1).",
    singularities: [
      { location: "s = 0", type: "simple_pole", description: "Simple pole with residue −1." },
      { location: "s = 1", type: "simple_pole", description: "Simple pole with residue +1." },
    ],
    symmetries: ["Λ(s) = Λ(1 − s)", "Λ(s̄) = Λ̄(s)"],
    hasDerivative: false,
    supportsCriticalStripOverlay: true,
    supportsZetaZerosOverlay: true,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: true,
    poleMarkers: [
      { re: 0, im: 0 },
      { re: 1, im: 0 },
    ],
    presets: [
      {
        id: "comp-poles",
        labelEn: "Twin Poles s = 0, 1",
        labelPt: "Polos Gêmeos s = 0, 1",
        subtitle: "Re[-2.5,3.5] Im[-4,4]",
        viewport: { reMin: -2.5, reMax: 3.5, imMin: -4, imMax: 4 },
        aspectLock: true,
      },
      {
        id: "comp-strip",
        labelEn: "Critical Strip",
        labelPt: "Faixa Crítica",
        subtitle: "Re[-2,3] Im[-18,18]",
        viewport: { reMin: -2, reMax: 3, imMin: -18, imMax: 18 },
        aspectLock: false,
      },
    ],
    numericalLimitations: "Decays exponentially along vertical lines like ξ(s).",
    references: ["NIST DLMF §25.4.4"],
  },
  exp: {
    id: "exp",
    nameEn: "Complex Exponential",
    namePt: "Exponencial Complexa",
    symbol: "exp(s)",
    latex: "e^{s}",
    descriptionEn:
      "Periodic entire function exp(σ + it) = e^σ (cos t + i sin t) with period 2πi.",
    descriptionPt:
      "Função inteira periódica exp(σ + it) = e^σ (cos t + i sin t) com período 2πi.",
    domainDescription: "ℂ (entire)",
    methodDescription: "Direct trigonometric evaluation e^σ(cos t + i sin t)",
    zerosDescription: "Nowhere zero.",
    polesDescription: "None (essential singularity at ∞).",
    singularities: [],
    symmetries: ["exp(s + 2πi) = exp(s)", "exp(s̄) = exp(s)̄"],
    hasDerivative: true,
    supportsCriticalStripOverlay: false,
    supportsZetaZerosOverlay: false,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [],
    presets: [
      {
        id: "exp-std",
        labelEn: "Standard Period",
        labelPt: "Período Padrão",
        subtitle: "Re[-4,4] Im[-8,8]",
        viewport: { reMin: -4, reMax: 4, imMin: -8, imMax: 8 },
        aspectLock: true,
      },
    ],
    numericalLimitations: "Overflows Float64 for Re(s) > 709.",
    references: ["NIST DLMF §4.2"],
  },
  sin: {
    id: "sin",
    nameEn: "Complex Sine",
    namePt: "Seno Complexo",
    symbol: "sin(s)",
    latex: "\\sin(s)",
    descriptionEn:
      "Entire trigonometric function sin(σ + it) = sin σ cosh t + i cos σ sinh t.",
    descriptionPt:
      "Função trigonométrica inteira sin(σ + it) = sin σ cosh t + i cos σ sinh t.",
    domainDescription: "ℂ (entire)",
    methodDescription: "Direct hyperbolic decomposition",
    zerosDescription: "Simple zeros at s = kπ (k ∈ ℤ).",
    polesDescription: "None.",
    singularities: [],
    symmetries: ["sin(−s) = −sin(s)", "sin(s + 2π) = sin(s)"],
    hasDerivative: true,
    supportsCriticalStripOverlay: false,
    supportsZetaZerosOverlay: false,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [],
    presets: [
      {
        id: "sin-std",
        labelEn: "Real Zeros kπ",
        labelPt: "Zeros Reais kπ",
        subtitle: "Re[-7,7] Im[-4,4]",
        viewport: { reMin: -7, reMax: 7, imMin: -4, imMax: 4 },
        aspectLock: true,
      },
    ],
    numericalLimitations: "Overflows Float64 for |Im(s)| > 709.",
    references: ["NIST DLMF §4.14"],
  },
  cos: {
    id: "cos",
    nameEn: "Complex Cosine",
    namePt: "Cosseno Complexo",
    symbol: "cos(s)",
    latex: "\\cos(s)",
    descriptionEn:
      "Entire trigonometric function cos(σ + it) = cos σ cosh t − i sin σ sinh t.",
    descriptionPt:
      "Função trigonométrica inteira cos(σ + it) = cos σ cosh t − i sin σ sinh t.",
    domainDescription: "ℂ (entire)",
    methodDescription: "Direct hyperbolic decomposition",
    zerosDescription: "Simple zeros at s = (k + ½)π (k ∈ ℤ).",
    polesDescription: "None.",
    singularities: [],
    symmetries: ["cos(−s) = cos(s)", "cos(s + 2π) = cos(s)"],
    hasDerivative: true,
    supportsCriticalStripOverlay: false,
    supportsZetaZerosOverlay: false,
    supportsTrivialZerosOverlay: false,
    supportsGramPointsOverlay: false,
    supportsFunctionalMirror: false,
    poleMarkers: [],
    presets: [
      {
        id: "cos-std",
        labelEn: "Real Zeros (k+½)π",
        labelPt: "Zeros Reais (k+½)π",
        subtitle: "Re[-7,7] Im[-4,4]",
        viewport: { reMin: -7, reMax: 7, imMin: -4, imMax: 4 },
        aspectLock: true,
      },
    ],
    numericalLimitations: "Overflows Float64 for |Im(s)| > 709.",
    references: ["NIST DLMF §4.14"],
  },
};

export const FUNCTION_LIST: ComplexFunctionMeta[] = Object.values(FUNCTION_REGISTRY);

/**
 * Fast raw evaluator [re, im] for Web Workers and high-density grids.
 */
export function evaluateFunctionFast(
  id: FunctionId,
  sr: number,
  si: number
): [number, number] {
  switch (id) {
    case "zeta":
      return zetaRaw(sr, si);
    case "eta":
      return etaRaw(sr, si);
    case "gamma":
      return gammaRaw(sr, si);
    case "xi":
      return xiRaw(sr, si);
    case "zeta_prime":
      return zetaPrimeRaw(sr, si);
    case "log_deriv_zeta":
      return logDerivZetaRaw(sr, si);
    case "recip_zeta":
      return recipZetaRaw(sr, si);
    case "completed_zeta":
      return completedZetaRaw(sr, si);
    case "exp":
      return expRaw(sr, si);
    case "sin":
      return sinRaw(sr, si);
    case "cos":
      return cosRaw(sr, si);
  }
}

/**
 * Standardized evaluation with full mathematical status classification.
 */
export function evaluateFunction(id: FunctionId, s: Complex): ComplexEvalResult {
  const meta = FUNCTION_REGISTRY[id];
  const raw = evaluateFunctionFast(id, s.re, s.im);

  let isPole = false;
  let isRemovable = false;
  let warning: string | undefined;

  if (id === "zeta" || id === "zeta_prime") {
    if (Math.hypot(s.re - 1, s.im) < 1e-12) isPole = true;
    if (Math.abs(s.im) > 350) {
      warning = "High |Im(s)| > 350: Euler–Maclaurin truncation N capped at 600.";
    }
  } else if (id === "eta") {
    if (Math.hypot(s.re - 1, s.im) < 1e-10) isRemovable = true;
  } else if (id === "xi") {
    if (Math.hypot(s.re - 1, s.im) < 1e-10 || Math.hypot(s.re, s.im) < 1e-10) {
      isRemovable = true;
    }
  } else if (id === "completed_zeta") {
    if (Math.hypot(s.re - 1, s.im) < 1e-12 || Math.hypot(s.re, s.im) < 1e-12) {
      isPole = true;
    }
  } else if (id === "gamma") {
    const nearest = Math.round(s.re);
    if (nearest <= 0 && Math.hypot(s.re - nearest, s.im) < 1e-12) {
      isPole = true;
    }
  }

  return classifyComplexResult(raw, meta.methodDescription, {
    isPole,
    isRemovable,
    warning,
    precisionDigits: id === "zeta_prime" || id === "log_deriv_zeta" ? 11 : 13,
  });
}

/**
 * Evaluates f'(s) where analytically or numerically available.
 */
export function evaluateFunctionDerivative(
  id: FunctionId,
  s: Complex
): ComplexEvalResult | null {
  switch (id) {
    case "zeta":
      return classifyComplexResult(zetaPrimeRaw(s.re, s.im), "4th-order central difference on ζ(s)", {
        isPole: Math.hypot(s.re - 1, s.im) < 1e-10,
        precisionDigits: 11,
      });
    case "exp": {
      const w = cExp(s);
      return classifyComplexResult([w.re, w.im], "Analytic: d/ds exp(s) = exp(s)", {
        precisionDigits: 15,
      });
    }
    case "sin": {
      const w = cCos(s);
      return classifyComplexResult([w.re, w.im], "Analytic: d/ds sin(s) = cos(s)", {
        precisionDigits: 15,
      });
    }
    case "cos": {
      const w = cSin(s);
      return classifyComplexResult([-w.re, -w.im], "Analytic: d/ds cos(s) = −sin(s)", {
        precisionDigits: 15,
      });
    }
    default: {
      // Numerical complex derivative via central difference for Newton & inspector support
      const h = 1e-5;
      const [pR, pI] = evaluateFunctionFast(id, s.re + h, s.im);
      const [mR, mI] = evaluateFunctionFast(id, s.re - h, s.im);
      if (!Number.isFinite(pR) || !Number.isFinite(mR)) return null;
      return classifyComplexResult(
        [(pR - mR) / (2 * h), (pI - mI) / (2 * h)],
        "Central difference approximation f′(s)",
        { precisionDigits: 9 }
      );
    }
  }
}
