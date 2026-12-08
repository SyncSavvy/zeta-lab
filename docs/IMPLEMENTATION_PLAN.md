# Riemann Zeta Observatory — Audit & Implementation Plan

> **Project:** `zeta-lab` -> **Riemann Zeta Observatory**
> **Subtitle:** *An Interactive Laboratory for Complex Analysis and Analytic Number Theory*
> **Audit Date:** 2026-12-01
> **Baseline Build Status:** `npm run build` (`tsc && vite build`) **PASSES** (2.40s, 39 modules, 1,148.63 kB single bundle warning due to unsplit Three.js + KaTeX).

---

## 1. Comprehensive Codebase Audit (Stage 0)

### 1.1 Existing Stack & Tooling
- **Runtime / UI:** React 19.3.1, React DOM 19.3.1, TypeScript ~6.0.2, Vite 8.3.0
- **Styling:** Tailwind CSS 4.3.3 (`@tailwindcss/vite`), Sass 1.105.2
- **Visualization & Math Rendering:** Three.js 0.186.1 (`@types/three`), KaTeX 0.19.1 (`@types/katex`)
- **Testing:** None configured initially (will add `vitest` for mathematical validation & unit/integration tests).

### 1.2 Inventory of Existing Files & Classification

| Source | File / Feature | Current Responsibility | Known Issues / Limitations | Action |
|---|---|---|---|---|
| `zeta-lab` | `src/App.tsx` | 3-mode nav (`divisors`, `trig`, `sets`), no shared state | Local mode state only; no workspace panels, no Observatory/Primes/Dynamics/Lab | **Refactor & Expand** |
| `zeta-lab` | `src/math/zeta.ts` | Exact $\zeta(2k)$ table, `evaluateZetaComplex` (16-term Euler-Borwein eta), `complexToRGB` | 16-term eta breaks for $|\operatorname{Im}(s)| > 10$ or $\operatorname{Re}(s) < 0$; naive $1 - 2^{1-s}$ division causes spurious poles at $s = 1 + 2\pi ik/\ln 2$; duplicates `older.html` engine | **Consolidate & Upgrade** |
| `zeta-lab` | `src/math/divisor.ts` | Divisors, divisor pairs, `getCircles`, `getIntegerPoints`, triangle metrics, interprimes, twin primes, factor tree | `getIntegerPoints` is $O(R)$ double loop; no `BigInt` exact bridge algorithm; mixes $R$ and $r^2$ terminology | **Refactor & Expand** |
| `zeta-lab` | `src/math/engine.ts` | `isPrime`, `sieve`, `getDivisors`, `eulerTotient`, `profileNumber`, `generateTrigPoints`, `spiralPoint`, `getDivisorLinks` | Duplicates `getDivisors`/`getDivisores`; `countPrimesBelow` is $O(n)$ per call; no $\mu(n), \Lambda(n), \pi(x), \operatorname{Li}(x), \psi(x)$ | **Consolidate & Expand** |
| `zeta-lab` | `src/render/canvas.ts` | Imperative HTML5 Canvas renderer for `circle`, `spiral`, `complex` modes | `window.addEventListener('resize', ...)` never removed on unmount (listener leak!); recalculates `getDivisorLinks` inside every `requestAnimationFrame` | **Fix & Refactor** |
| `zeta-lab` | `src/components/AllNumbersAnalyze.tsx` | Search/filter list of $n \in [1, 1000]$ with badges, interprime theory box, opens `NumberDetailsOverlay` | `showZetaFloating` declared but never wired; no shared circles explorer; non-virtualized 1000-row list; uses modal instead of integrated workspace | **Refactor & Expand** |
| `zeta-lab` | `src/components/NumberDetailsOverlay.tsx` | Modal inspector for $n$ with 4 tabs (`trig`, `zeta`, `circles`, `all`), 3D atom, resume, solutions, factor tree | Visual clutter (nested cards, gradients); pair selection not synchronized between 2D plot, 3D orbital, and triangle; needs redesign matching reference layout | **Refactor & Consolidate** |
| `zeta-lab` | `src/components/CircleDivisorPlot.tsx` | Interactive SVG of $x^2+y^2=R$, hyperbola $xy=n$, lattice points, draggable point $A$, fullscreen | Pair colors not synchronized externally; no right-triangle overlay for selected pair; no button to send Gaussian integer $z = d + i\bar{d}$ to Observatory | **Preserve & Expand** |
| `zeta-lab` | `src/components/CircleDivisorAtom.tsx` | Three.js tilted orbital rings with lattice point spheres | Labeled as "Modelo Atômico" (must clarify as geometric orbital model, not physical atomic model); no visibility toggles or selected-pair highlight | **Preserve & Refactor** |
| `zeta-lab` | `src/components/PairTriangleVisualizer.tsx` | Right triangle metrics, trig ratios, Pythagorean triple detection | Uses its own `COLORS` palette inconsistent with `CircleDivisorPlot` & `CircleDivisorAtom`; lacks unit-circle normalization $u = z/|z|$ | **Refactor & Expand** |
| `zeta-lab` | `src/components/NumberDetailsOverlayResume.tsx` | KPI metrics, divisor chips, Gaussian integer note, interprime & twin prime cards | Mixes `r^2` and `R`; can be streamlined cleanly | **Preserve & Refine** |
| `zeta-lab` | `src/components/SolutionsCards.tsx` & `FractionVisual.tsx` | Reduced fractions $a/b$, hypotenuse, proportion bars | Works cleanly; synchronize pair color & click selection | **Preserve & Refine** |
| `zeta-lab` | `src/components/PrimeFactorTree.tsx` | Recursive factor tree & canonical prime factorization | Works cleanly; preserve intact | **Preserve** |
| `zeta-lab` | `src/components/RiemannZetaCard.tsx` | Exact $\zeta(n)$ card with KaTeX, Dirichlet series, Euler product | Preserve & connect directly to Complex Observatory | **Preserve & Integrate** |
| `zeta-lab` | `src/components/RiemannZetaFloatingWindow.tsx` | Draggable mini domain-coloring popup using weak `evaluateZetaComplex` | Uses main-thread blocking loop & 16-term eta; upgrade to consolidated engine or replace with link to full Observatory | **Fix & Preserve** |
| `zeta-lab` | `src/components/TrigSpinMode.tsx` | Side panel + full canvas for Trigonometry & Spin | Stale closure bug in `handleClick` (`hoveredProfile` captured as `null` in `useEffect(..., [])`!) | **Fix & Preserve** |
| `zeta-lab` | `src/components/VonNeumannMode.tsx` | Von Neumann ordinal set builder ($0 \dots 6$) | Works cleanly; preserve inside Arithmetic / Foundations area | **Preserve** |
| `zeta-lab` | `src/components/MathView.tsx` | Safe KaTeX wrapper (inline & display) | Works cleanly; reuse everywhere | **Preserve** |
| `older.html` | `initZetaMath` (Euler-Maclaurin + Lanczos + Reflection + Hardy $Z$ + Gram + Zero scanner) | High-accuracy $\zeta(s)$ evaluation across $\mathbb{C}$ | `chiFactor` overflow guard truncates phase; `arg(0)` returned as `0°`; duplicated inline in Blob worker | **Migrate, Fix & Expand** |
| `older.html` | Domain Colouring & 5 Shading Styles (`wegert`, `relief`, `spectrum`, `phase`, `magma`) + isolines + relief lighting | Perceptual HSL domain coloring with anti-aliased modulus $2^k$ & phase $\pi/6$ contours | Decoupled from field evaluation (good!); migrate to modular TypeScript renderer | **Migrate** |
| `older.html` | Multi-core Web Worker pool + progressive preview->full render | Parallel row-striped `Float64Array` evaluation | Inline Blob string hack; migrate to native Vite TS Worker pool with cancellation & function selection | **Migrate & Refactor** |
| `older.html` | 3D Landscape (`render3DLandscape`) | 3D $\operatorname{asinh}|f(s)|$ heightfield with vertex RGB + zeros + wave ribbon | **Syntax error on line 2247** (`hovertemplate` duplicated without comma); CDN Plotly dependency. Migrate natively to Three.js WebGL `BufferGeometry` + `OrbitControls` | **Migrate & Fix** |
| `older.html` | Critical Line Explorer (`#zetaPlot`) + Wave Superposition (`#wavePlot`) + Output Trajectory (`#spiralPlot`) | Synchronized 2D scientific charts | Unclosed `div.card-header`, duplicated `critTraces` key, CDN Plotly dependency. Migrate natively to high-DPI interactive Canvas/SVG charts with synchronized hover & selection | **Migrate & Fix** |
| `older.html` | Complex Inspector HUD, Mirror $1-s$, Presets, Zero Catalogue, Color Legend Wheel, PNG Export, EN/PT i18n | Interactive exploration tools | Imperative DOM manipulation; single-point pin only; expand into Advanced Complex Inspector with multi-pin, comparison, $\zeta', \xi$, functional residual, JSON/CSV/LaTeX export | **Migrate & Expand** |

### 1.3 Architectural & Technical Decisions
1. **Consolidated Mathematical Core (`src/math/`):**
   - Single source of truth for complex arithmetic, special functions ($\zeta, \eta, \Gamma, \xi, \zeta', \zeta'/\zeta, 1/\zeta, \pi^{-s/2}\Gamma(s/2)\zeta(s), \exp, \sin, \cos$, and real Hardy $Z(t)$ + Riemann-Siegel $\theta(t)$), function registry, arithmetic geometry (including `BigInt` exact divisor-bridge solver from `INVESTIGACAO_MATEMATICA.md`), analytic number theory (primes, $\pi(x), \operatorname{Li}(x), R(x), \theta(x), \psi(x), \mu(n), M(x), \Lambda(n)$, Euler product, Riemann explicit formula $\psi_0(x)$, zero spacing & $N(T)$), complex dynamics (iteration, Newton basins, Mandelbrot/Julia, fixed points), and argument principle contour integration.
   - Standardized `ComplexEvalResult` contract distinguishing `valid`, `known_zero`, `near_zero`, `pole`, `removable_singularity`, `indeterminate`, `overflow`, `non_convergent`, `out_of_domain`, and `error`, carrying method metadata and undefined-argument handling at $w = 0$.
2. **Native Visualization without CDN Plotly:**
   - Replace CDN Plotly with native Three.js WebGL (already installed) for the 3D Complex Landscape and Riemann Sphere, and crisp high-DPI interactive Canvas/SVG components for Critical Line, Wave Superposition, Output Trajectory, Prime Counting, and Domain-to-Codomain Mapping. This eliminates the ~4 MB Plotly dependency and external CDN requirement while providing smoother 60fps interaction, exact visual consistency, and clean PNG/SVG export.
3. **Web Workers (`src/workers/`):**
   - Native Vite ES module workers (`new Worker(new URL(..., import.meta.url), { type: 'module' })`) managed by a cancellable `WorkerPool` with job IDs, `Transferable` `Float64Array` buffers, progress reporting, and clean disposal.
4. **Shared State & Persistence (`src/state/`):**
   - Lightweight React Context + `useReducer` with `localStorage` persistence for preferences, pinned complex points, and saved Research Lab experiments. High-frequency pointer hover stays local to avoid global re-renders.
5. **Visual Identity (Reference Layout Alignment):**
   - Dark scientific laboratory palette (`#080a10` canvas, `#0f121b` panels, `#151926` elevated surfaces, crisp `rgba(148, 163, 184, 0.14)` borders, cyan `#38bdf8` / mint `#57f2c4` / chartreuse `#b6db00` / amber `#fbbf24` / rose `#fb7185` semantic accents).
   - Reference Arithmetic Geometry layout directly modeled on the user's target screenshot: compact header, 4 KPI cards (`Divisores`, `Pares`, `φ(n)`, `σ₁(n)`), clean text tabs (`Geometria 2D`, `Trigonometria`, `Zeta`, `Visão completa`), left 2D plot with selected pair triangle highlight + right 3D orbital model + selected divisor pair KaTeX card + clean footer `D(n) = {...}` & classification pill.

---

## 2. Execution Roadmap & Progress

| Phase | Scope | Priority | Status |
|---|---|---|---|
| **Phase 0** | Integral audit, baseline build check, `docs/IMPLEMENTATION_PLAN.md` | P0 | **Completed** |
| **Phase 1** | Mathematical Core (`src/types/`, `src/math/`) + Vitest validation suite | P0 | **Completed** |
| **Phase 2** | Shared State (`src/state/`), i18n (`src/i18n/`), Worker Pool (`src/workers/`), Workspace Shell | P0/P1 | **Completed** |
| **Phase 3** | Complex Observatory (2D Domain Coloring, 3D Three.js Landscape, Function Registry, Compare Mode, Critical Line & Trajectory, Advanced Complex Inspector, Mappings & Argument Principle, Riemann Sphere) | P1/P2/P3 | **Completed** |
| **Phase 4** | Arithmetic Geometry Integration (Refactored reference layout, synchronized pair colors, Shared Circles $R \leftrightarrow n$ bidirectional & `BigInt` bridge explorer, Trig & Spin bugfix, Von Neumann) | P1 | **Completed** |
| **Phase 5** | Prime Observatory (Prime Explorer, $\pi/\operatorname{Li}/R/\theta/\psi/\mu/M/\Lambda$, Interactive Euler Product, Riemann Explicit Formula $\psi_0(x)$, Zero Statistics & $N(T)$) | P1 | **Completed** |
| **Phase 6** | Complex Dynamics (Iterative systems, Newton basins for $\zeta$ & registry functions, Mandelbrot/Julia & $\zeta$-dynamics, Orbit Explorer, Fixed Points) | P1 | **Completed** |
| **Phase 7** | Research Lab (Reproducible experiments, epistemological tags, `ia.md` starter investigations, JSON/Markdown export) | P2 | **Completed** |
| **Phase 8** | Documentation (`README.md`, `docs/*`), final test suite & production build verification | P0 | **Completed** |
