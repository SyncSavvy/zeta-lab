# Architecture — Riemann Zeta Observatory

## 1. Module Boundaries

```text
src/
├── App.tsx                       # Unified SPA shell, Alt+1..6 nav, lazy loading, telemetry footer
├── types/math.ts                 # Shared contracts (Complex, ComplexEvalResult, FunctionMeta, etc.)
├── state/ObservatoryContext.tsx  # Shared state + localStorage persistence + cross-env bridges
├── i18n/translations.ts          # PT / EN localization dictionary
├── math/                         # Pure UI-independent mathematical core
│   ├── complex.ts                # Smith-scaled complex ops, safe arg(0) = null, formatters
│   ├── specialFunctions.ts       # Euler–Maclaurin ζ, Lanczos Γ, χ reflection, η, ξ, Λ, ζ′, Z(t), θ(t)
│   ├── functionRegistry.ts       # 11-function metadata registry + standardized & fast evaluators
│   ├── domainColoring.ts         # Perceptual HSL/Magma shading, isolines, relief lighting, legend wheel
│   ├── arithmeticGeometry.ts     # Canonical divisor pairs, PAIR_COLORS, Jacobi k(R), BigInt bridge solvers
│   ├── numberTheory.ts           # Sieve, deterministic Miller–Rabin, μ, Λ, Li, R, Euler product, ψ₀(x)
│   ├── dynamics.ts               # Orbit tracer, Newton/Mandelbrot/Julia step, fixed points, Argument Principle
│   ├── zeta.ts                   # Exact integer ζ(n) metadata delegating complex eval to specialFunctions
│   ├── divisor.ts                # Core divisor utilities, triangle metrics, interprimes, factor trees
│   ├── engine.ts                 # NumberProfile & TrigPoint generators
│   └── __tests__/mathCore.test.ts# Vitest mathematical validation suite (18 test suites)
├── workers/
│   ├── complexField.worker.ts    # Vite ES module worker (complex fields + dynamics grids)
│   └── workerPool.ts             # Cancellable multi-core worker pool with Transferable buffers
├── components/                   # Shared & preserved visual components
│   ├── ScientificChart.tsx       # High-DPI Canvas 2D scientific plotting engine
│   ├── MathView.tsx              # Safe KaTeX renderer
│   └── ...                       # Preserved zeta-lab components (TrigSpinMode, PairTriangleVisualizer, etc.)
├── features/
│   ├── observatory/              # 2D Domain, 3D Landscape, Inspector, Mapping & Arg, Riemann Sphere
│   ├── arithmetic/               # Reference-layout Arithmetic Geometry, 2D SVG, 3D Orbital, Shared Circles
│   ├── primes/                   # Prime Observatory (Explicit Formula, Counting, Euler Product, Zeros, Explorer)
│   ├── dynamics/                 # Complex Dynamics, Newton Basins, Orbit Explorer, Fixed Points
│   └── research/                 # Reproducible Research Lab with epistemological tagging & export
└── render/canvas.ts              # Fixed & cached Trigonometry/Spin Canvas renderer
```

## 2. Rendering & State Separation

- **Numerical field vs. visual shading:** `ComplexWorkerPool` returns raw `Float64Array` (`re`, `im`) grids. Palette switching, modulus $2^k$ contours, phase $\pi/6$ rays, relief lighting, and contrast re-paint directly from the cached field with zero mathematical recomputation.
- **High-frequency interaction isolation:** Pointer hover and pan offsets in `DomainCanvas2D` and `DivisorGeometry2D` are stored in refs and drawn directly onto the overlay canvas at 60fps without triggering global context re-renders.
- **Native WebGL & Canvas replacing CDN Plotly:** Three.js (already in `package.json`) powers the 3D Complex Landscape, Riemann Sphere, and 3D Orbital Representation, while `ScientificChart.tsx` powers all 2D analytical plots — eliminating external CDN dependencies and saving ~4 MB of bundle weight.
