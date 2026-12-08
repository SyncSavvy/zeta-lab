# Changelog — Riemann Zeta Observatory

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
