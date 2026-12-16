# Architecture — Riemann Zeta Observatory

## 1. Module Boundaries

```text
src/
├── App.tsx                       # Unified SPA shell, Alt+1..6 nav, lazy loading, telemetry footer
├── types/math.ts                 # Shared contracts (Complex, CameraFramingMode, WorkspaceEnv, etc.)
├── state/ObservatoryContext.tsx  # Shared state, versioned localStorage migration, camera history & cross-env return
├── i18n/translations.ts          # Complete PT / EN localization dictionary
├── math/                         # Pure UI-independent mathematical core
│   ├── complex.ts                # Smith-scaled complex ops, safe arg(0) = null, formatters
│   ├── complexCamera.ts          # Unified world <-> screen 1:1 conformal & free camera transform, anchor zoom, pinch
│   ├── specialFunctions.ts       # Euler–Maclaurin ζ, Lanczos Γ, χ reflection, η, ξ, Λ, ζ′, Z(t), θ(t), KNOWN_ZEROS
│   ├── arithmeticPhase.ts        # Isolated phase oscillators, DLMF §25.2.9 bounds/spiral, Ω=1/2 sums, BigInt neighbors
│   ├── functionRegistry.ts       # 11-function metadata registry + standardized & fast evaluators
│   ├── domainColoring.ts         # Perceptual HSL/Magma shading, isolines, relief lighting, legend wheel
│   ├── arithmeticGeometry.ts     # Canonical divisor pairs, PAIR_COLORS, Jacobi k(R), BigInt bridge solvers
│   ├── numberTheory.ts           # Sieve, deterministic Miller–Rabin, μ, Λ, Li, R, Euler product, ψ₀(x)
│   ├── argumentPrinciple.ts      # Adaptive contour winding-number estimator
│   ├── zeta.ts                   # Exact integer ζ(n) metadata delegating complex eval to specialFunctions
│   ├── divisor.ts                # Core divisor utilities, triangle metrics, interprimes, factor trees
│   ├── engine.ts                 # NumberProfile & TrigPoint generators
│   └── __tests__/
│       ├── mathCore.test.ts      # Core special-function, geometry, and number-theory validation (17 tests)
│       ├── arithmeticPhase.test.ts # 12-point mpmath mesh, ζ agreement, spiral regimes, BigInt neighbors (7 tests)
│       └── complexCamera.test.ts # 1:1 roundness, inverse transform, anchor zoom/pinch & reflow regressions (5 tests)
├── workers/
│   ├── complexField.worker.ts    # Vite ES module worker for parallel complex field evaluation
│   └── workerPool.ts             # Cancellable multi-core worker pool with Transferable buffers
├── components/                   # Shared & preserved visual components
│   ├── ScientificChart.tsx       # High-DPI Canvas 2D scientific plotting engine with click & range-drag brush
│   ├── MathView.tsx              # Safe KaTeX renderer
│   └── ...                       # Preserved zeta-lab components (TrigSpinMode, PairTriangleVisualizer, PrimeFactorTree, etc.)
├── features/
│   ├── observatory/              # 2D Domain (1:1 camera), ZeroPanoramaStrip, 3D Landscape, Inspector, Mapping, Sphere
│   ├── arithmetic/               # Reference-layout Arithmetic Geometry, 2D SVG, 3D Orbital, Shared Circles
│   ├── primes/                   # Prime Observatory (Explicit Formula, Counting, Euler Product, Zeros, Explorer)
│   ├── phases/                   # Lazy-loaded Arithmetic Phase Observatory (Alt+6): PhaseWalkCanvas, FactorCompositionPanel
│   └── research/                 # Reproducible Research Lab with epistemological tagging & export
└── render/canvas.ts              # Fixed & cached Trigonometry/Spin Canvas renderer
```

## 2. Unified Camera & World ↔ Screen Transform (`src/math/complexCamera.ts`)

- **Single source of truth:** `worldToScreen` and `screenToWorld` measure the inner usable plot rectangle `(x0, y0, W, H)` after subtracting axis margins so ticks never cover the origin or bitmap.
- **Geometric 1:1 (`explore_1to1`, default for new sessions):** Parameterized strictly by `(center, u)` where `u` is a single uniform scale in complex units per CSS pixel (`ΔRe = W · u`, `ΔIm = H · u`, imaginary axis inverted on screen). Device pixel ratio (`DPR`) scales only the canvas backing store; cached bitmaps project through world coordinates with zero independent `scaleX`/`scaleY` stretching.
- **Zero Panorama (`ZeroPanoramaStrip.tsx`):** Dedicated vertical strip displaying the sequence of non-trivial zeros, critical strip, pole $s = 1$, removable $\eta$-quotient points, and a draggable camera rectangle synced to the detailed 1:1 view. Clearly flags *Independent scales* with dual Re/Im scale bars so angle/distance readings stay on the 1:1 main plane.
- **Anchor-preserving gestures:** Wheel zoom (with normalized `deltaMode` and continuous exponential factor) and two-finger pinch memorize the complex point under the pointer/midpoint, clamp the new uniform scale, and solve for the new center so drift stays under 1 CSS pixel.

## 3. Rendering, State Separation & Provenance

- **Numerical field vs. visual shading:** `ComplexWorkerPool` returns raw `Float64Array` (`re`, `im`) grids guarded by monotonic generation IDs so stale worker frames are discarded. Palette/contour switches re-paint from cache without recomputation.
- **High-frequency interaction isolation:** Hover crosshairs, transient pan/pinch previews, and `requestAnimationFrame`-coalesced redraws stay in refs on the overlay canvas without cascading React tree re-renders; animations pause offscreen (`IntersectionObserver` + `visibilitychange`) and respect `prefers-reduced-motion`.
- **Cross-environment provenance:** `ArithmeticPhaseEnv` (`Alt+6`) is adapted from `SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f`, reusing `zeta-lab`'s single `ObservatoryContext` (`selectedPoint`, `lang`, `pinnedPoints`, `selectedNatural`) and preserving return state (`returnOrigin`) when navigating from Complex Observatory or Arithmetic Geometry. Input and output cameras in `ArithmeticPhaseEnv` remain strictly independent.
