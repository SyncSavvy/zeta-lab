# Changelog — Riemann Zeta Observatory

## [3.1.0] — 2026-12-16
### Added
- **Unified Complex Camera (`src/math/complexCamera.ts`):** Single world ↔ screen transform shared by domain maps, axes/ticks, overlays, box zoom, pointer pan, anchor-preserving wheel zoom (`deltaMode` normalized), two-finger pinch, and calibration circles.
- **Persistent Camera Framing Modes & Zero Panorama (`ZeroPanoramaStrip.tsx`):**
  - Default **`Explorar · 1:1`** mode starting at the first positive non-trivial zero $\rho_1$ with critical-strip context, short scale ruler, optional 1:1 calibration circle, view history (`Alt+[` / `Alt+]`), and immediate resize/inspector/fullscreen reflow.
  - Dedicated vertical **`Panorama dos zeros`** strip with draggable camera footprint rectangle, explicit *Independent scales* warning, dual Re/Im rulers, and one-click navigation to any catalogued zero or pole.
  - Preserved **`Livre`** (free independent-scales) framing mode with dual scale bars.
- **Restored Arithmetic Geometry Enhancements (`src/features/arithmetic/`, `src/math/arithmeticTransformations.ts`):**
  - Color-coded natural number explorer sidebar with `★ Pitag.` (Pythagorean divisor triples), `Primos`, `Gêmeos`, `Quad.`, `Cubos`, and `Inter.` filters, high-visibility color legend, colored badges, golden Pythagorean highlights on 2D/3D rings and Shared Circles.
  - Multi-representation Arithmetic Geometry switcher + synchronized dual-view comparison (`Comparar 2 vistas`): Euclidean Divisor Geometry, Trigonometric Unit Circle ($S^1$, $R\sin 2\theta = 2n$), Gaussian Squaring & Double-Angle Homotopy ($z \mapsto z^2 \mapsto w = e^{2i\theta}$ in exact `BigInt`), and Hyperbolic/Logarithmic Plane ($\ln a + \ln b = \ln n$, $\cosh t$, Multiplicative Equilibrium $E(n)$).
- **Arithmetic Phase Observatory (`Alt+6`, `src/features/phases/`, `src/math/arithmeticPhase.ts`):**
  - Adapted from `SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f` while reusing `zeta-lab`'s math core, Web Worker pool, and single `ObservatoryContext`.
  - Clean graphite scientific input plane (`PhaseInputPlane.tsx`) showing the full vertical zero sequence $\rho_1\dots\rho_{50}$ along $\sigma = 1/2$, subtle $|\zeta(s)|$ shading, pole $s=1$, trivial zero $-2$, removable singularities $1 + 2\pi ik/\ln 2$, dual Re/Im rulers & explicit *Independent scales* badge, plus 1-click toggle to conformal **`Explorar · 1:1`** (`DomainCanvas2D` + `ZeroPanoramaStrip`).
  - Independent output vector-sum plane (`PhaseWalkCanvas.tsx`) with labeled concentric $|z|$ rings, glowing resultant arrow, highlighted active oscillator, dashed Euler–Maclaurin spiral, auto-fit (+13% margin, frozen during animation and suspended on manual pan/zoom), local lens, center on $\zeta(s)$, fixed scale, and camera lock.
  - Four modes (Dirichlet partial sum, Alternating Eta $\eta(s)$ with quotient-denominator diagnostics, Analytic Continuation $\zeta(s)$ separating finite head, Euler–Maclaurin correction, certified DLMF §25.2.9 / Cauchy remainder bounds vs. heuristic Float64 rounding, and Primes $\Omega=1$ vs. Semiprimes $\Omega=2$ with $P^-(n)>y$ cutoff and explicit distinction from `QST-0009`).
  - 3-stop optional guided trail (`s=2 vs π²/6`, `ρ₁ & correction`, `n=12 & prime phases`), composite multiplicative rotation inspector (`n=12 = 2²·3`, $\Phi(12)$, divisor pairs, product vs. vector sum), exact `BigInt` neighbor comparison (`12→13` vs `20→21`), inline `PrimeFactorTree` and `SharedCirclesExplorer` reuse, and cross-environment bridges with full return state preservation.
- **Validation Suites:** Ported `arithmeticPhase.test.ts` (7 tests), added `complexCamera.test.ts` (5 regression tests), and merged Arithmetic Transformations & Pythagorean tests in `mathCore.test.ts` (20 tests), totaling 32 passing Vitest tests, plus 60-assertion Playwright verification across both live Vite `dev` (React 19 StrictMode) and `dist/` builds at 1920×1080 (DPR 1 & 2), 1366×768, 768×1024, and 390×844.

### Fixed
- Fixed blank `PhaseWalkCanvas` under React 19 `StrictMode` (`npm run dev`) caused by un-reset `rafRef.current` in cleanup and unconditional `canvas.width` buffer clearing in `ResizeObserver`.
- Eliminated ~15–17× aspect-ratio deformation in `DomainCanvas2D` by replacing post-hoc `applyConformal` viewport patching with a single conformal camera `(center, unitsPerPx)`.
- Fixed mobile/tablet layout crushing in `ComplexObservatoryEnv` and top navigation overflow across narrow viewports.
- Added safe versioned migration (`schemaVersion: 2`) in `ObservatoryContext` preserving existing user pins, experiments, and language preferences.

## [3.0.0] — 2026-12-01
### Added
- **Unified Mathematical Core (`src/math/`):** Consolidated Euler–Maclaurin + reflection $\zeta(s)$, Lanczos $\Gamma(s)$, $\eta(s)$, $\xi(s)$, $\Lambda(s)$, $\zeta'(s)$, $\zeta'/\zeta$, $1/\zeta$, $\exp, \sin, \cos$, Hardy $Z(t)$, Riemann–Siegel $\theta(t)$, and standardized `ComplexEvalResult` status classification.
- **Native Complex Observatory (`src/features/observatory/`):** Native React/TS migration of `older.html` featuring multi-core Web Worker progressive domain coloring, Three.js 3D Complex Landscape, side-by-side Function Compare mode, Advanced Complex Inspector with multi-pin & JSON/CSV/LaTeX export, Domain-to-Codomain Mapping + Argument Principle estimator, and Three.js Riemann Sphere.
- **Refactored Arithmetic Geometry (`src/features/arithmetic/`):** Redesigned around the target laboratory layout (4 KPI cards, clean tab navigation, 2D divisor geometry SVG with selected right triangle & hyperbola, synchronized Three.js 3D geometric orbital model, KaTeX pair card, and exact `BigInt` Shared-Circles explorer).
- **Prime Observatory (`src/features/primes/`):** Riemann Explicit Formula $\psi_0(x)$, prime counting & approximations ($\pi, \operatorname{Li}, R, \theta, \psi, M$), Interactive Euler Product, Zero Statistics ($N(T)$, GUE Wigner vs Poisson), and deterministic `BigInt` Miller–Rabin explorer.
- **Complex Dynamics (`src/features/dynamics/`):** Web Worker Newton attraction basins, Mandelbrot/Julia sets, experimental transcendental iterations, animated Orbit Explorer, and Fixed-Point stability analyzer.
- **Research Lab (`src/features/research/`):** Persistent reproducible experiment notebook with epistemological taxonomy and JSON/Markdown export.
- **Validation Suite (`src/math/__tests__/mathCore.test.ts`):** 18 Vitest suites validating all core numerical and algebraic algorithms.

### Fixed
- Replaced `src/math/zeta.ts`'s inaccurate 16-term eta approximation with the consolidated Euler–Maclaurin + reflection engine.
- Fixed `older.html` syntax/logic defects during migration (duplicate `hovertemplate`, duplicate `critTraces`, unclosed `.card-header`, undefined `arg(0)` reported as `0°`).
- Fixed `TrigSpinMode.tsx` stale closure bug on canvas click and `src/render/canvas.ts` `window.resize` listener leak + per-frame divisor link recomputation.
