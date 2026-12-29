# Changelog — Riemann Zeta Observatory

## [3.6.0] — 2026-12-28
### Added
- **Symmetric Triangles (`Triângulos simétricos`, `#triangulos` — `src/math/symmetricTriangles.ts`, `SymmetricTrianglesView.tsx`, `SymmetricTrianglesInspector.tsx`):**
  - Interactive 1:1 visualization of nested isosceles triangles $O=(0,0), A=(a,b), B=(b,a)$ for all complementary divisor pairs $ab=n$ ($a \le b$) inside `Arithmetic Geometry → Geometria euclidiana`.
  - Computes and verifies exact simplified & decimal sides $R=\sqrt{a^2+b^2}$, base $D=(b-a)\sqrt{2}$, semibase $r=(b-a)/\sqrt{2}$, height $h=(a+b)/\sqrt{2}$, midpoint $M$, area $A=(b^2-a^2)/2$, perimeter $P$, apex angle $\theta=\arccos(2n/(a^2+b^2))$, hyperbolic phase $u=\ln(b/a)$, inradius/circumradius (with clean degenerate handling for squares), and all 7 elementary/hyperbolic identities in KaTeX.
  - 17 independent layer toggles (fill, outlines, hyperbola, diagonal, bases, semibases, altitudes, midpoints, radii, origin circles, diagonal circles from `Raios`, apex angles, vertex coordinates, segment values, individual areas, disjoint consecutive regions via `evenodd`, and grid/axes), opacity control, 1:1 cursor-centered wheel/pinch zoom & pan, triangle isolation (single/pair), animation, and SVG/PNG export.
  - Special mathematical classifications: Pythagorean divisor triangles ($a^2+b^2=c^2$, e.g. $n=48, (6,8)$), integer $\sqrt{2}$-multiple sides ($a^2+b^2=2m^2$) distinguished from negative Pell cases ($a=1, n^2-2m^2=-1$, e.g. $n=7, 41, 239$) with altitude half-decomposition, and degenerate square collapse ($a=b$).
  - Synchronized area/region panel distinguishing overlapping individual area sum $S(n)=\sum A_i$ from geometric union area $A_1$, comparative mode ($n_1$ vs $n_2$ with $\div\sqrt{n}$ normalization and shared invariant detection, highlighting `60=5×12` vs `120=8×15`), and direct transport to Continuous Dynamics pendulums (`Explorar nos pêndulos`) with experimental geometric arrow lengths (`R`, `R/x`, `D`, `r`, `h`, `A/x`) reusing `evaluateWeightedPendulum`.

## [3.5.0] — 2026-12-28
### Added
- **Centralized Trigonometry & Spin Laboratory (`src/math/trigonometryLab.ts`, `src/features/trigonometry/`):**
  - New centralized trigonometric and angular pointer laboratory with four modes: **Círculo trigonométrico**, **Triângulo trigonométrico**, **Análise de ponteiros**, and **Rotações e Spin**.
  - Extensible source adapters pulling full-precision angles directly from **Dinâmica contínua**, **Dinâmica discreta**, **Camadas aritméticas**, **Sistema orbital**, **Caminho vetorial**, **Pares divisores** (reusing `PairTriangleVisualizer`), and **Ângulo manual**.
  - Interactive 1:1 trigonometric circle and right triangle (`TrigUnitCircleSvg.tsx`) with unit (`r = 1`), original, and custom radius switching, explicit separation of signed projections `(X, Y)` from geometric leg lengths `(|X|, |Y|, r)`, exact symbolic values (`π/6`, `π/4`, `π/3`, `π/2`, `π`, `3π/2`, `2π`, `√2/2`, `√3/2`), clean `"Indefinida"` handling on cardinal axes without `NaN`/`Infinity`, and explicit degenerate-triangle rendering on `0°, 90°, 180°, 270°`.
  - Rotations, reference frames, complex representation `z = r e^(iθ)`, interactive 2×2 rotation matrix `R(θ)` visualizer, and separate mathematical **Spin-1/2 (`SU(2)`, period 4π)** mode (`TrigRotationsSpinPanel.tsx`).
  - Synchronized `sin(θ)` / `cos(θ)` graph and comparative pointer table (`TrigSineCosineChart.tsx`), plus real-time shared synchronization controls (`Sincronizar`, `Animar/Pausar`, `Fixar ponteiro`, `Voltar à origem`).
- **Independent Circular Distribution Section (`#circular`):**
  - Separated the existing circular/spiral/complex natural number visualization (`TrigSpinMode.tsx`) into its own independent top-level navigation item **Distribuição Circular dos Naturais** (`Circular Distribution of Natural Numbers`), preserving all modes, divisor links, spin/parity, complex projections, prime highlights, statistics, and overlays.
- **Validation:** Added `src/math/__tests__/trigonometryLab.test.ts` validating `x = 12` layers `a = 1, 2, 3`, non-degenerate special angles, negative/multi-turn angles, fractional `x`, rotation matrix `R(θ)`, spin-1/2 double cover, and null resultant vectors, plus `src/math/__tests__/perpendicularFrames.test.ts` validating `x = 1, 4, 9, 16, 25, 36, 49, 64, 81, 100` (117/117 Vitest tests passing) and multi-resolution Playwright QA (`1920×1080`, `1440×900`, `1366×768`, `390×844`, `360×800`).
- **Experimental Perpendicular Reference Frames Model (`src/math/perpendicularFrames.ts`, `PerpendicularChain.tsx`):**
  - Added optional **Referenciais perpendiculares** (`Perpendicular reference frames`) mode to Continuous Dynamics for integer layers alongside **Harmônico original** and **Sincronizado com os naturais**, with recursive orientation `Θ_0 = -π/2`, `Θ_a(x) = Θ_{a-1}(x) + π/2 + φ_a(x)` and accumulated harmonic velocity `Ω_a = (π/2) H_a`.
  - Added optional auxiliary **Referencial zero** (`Θ_0 = -90°`) dashed visual boundary condition (excluded from layer counts, tip coordinates, and divisibility), local frame/axis overlays, birth 90° arcs, right-angle perpendicularity markers, and live experimental comparison against the original harmonic model (`|Δ|`, per-layer `Δθ`, and trajectory difference curve).
  - Integrated `Referenciais perpendiculares` into **Trigonometria & Spin** with live reference-frame switching (`Referencial global`, `Referencial local`, `Referencial da camada anterior`) synchronized to the 1:1 triangle and a full 12-metric decomposition panel (`φ_a`, `Θ_{a-1}`, `+90°`, `Θ_a`, `ω_a`, `Ω_a`, own/accumulated turns, local/absolute sin & cos, transformation matrix, and `H_a`).

### Changed
- **Standardized Continuous Dynamics (`ContinuousLayers.tsx`, `ContinuousChain.tsx`, `continuousLayers.css`):**
  - Aligned typography, spacing, borders, controls, and surfaces with Discrete Dynamics (`LayerDials.tsx` / `LayerOrbitalPaths.tsx`).
  - Removed the floating counter inside the vector-chain plot and moved integer steppers, `x` real input, Play/Pause, compact preset dropdown (preserving all 24 integer/decimal/constant presets), collapsible formula indicator, and fine slider bar (`±0,01` + speed) to the unified `Osciladores das camadas` header.
  - Unified the orbital and vector-chain charts under a single `"Sistema orbital e caminho vetorial"` panel while preserving all continuous-only models (`Harmônico original`, `Sincronizado com os naturais`, `Comparar com o discreto`, `Comparar as pontas (Δ)`, integer/fractional/sampled real grids, resolution, trails, and halos).
  - Made the continuous phase table angles interactive with direct `"Analisar trigonometria"` navigation into **Trigonometria & Spin**.
- **Navigation De-duplication:** Migrated `Arithmetic Geometry > Trigonometria` into **Trigonometria & Spin** and removed the duplicate tab from `ArithmeticGeometryEnv.tsx` while preserving link compatibility and bridging directly from the properties panel.

## Em revisão · Camadas & Fases

Modo ln(b/a), painel sincronizado e retorno ao par selecionado. [Protocolo de QST-0004](RESEARCH.md#qst-0004--camadas--fases).

## [3.4.0] — 2026-12-21
### Added
- **Arithmetic Layers (`Camadas Aritméticas` — `src/math/arithmeticLayers.ts`, `ArithmeticLayersView.tsx`, `ArithmeticLayersInspector.tsx`, `ArithmeticLayersWavePanel.tsx`):**
  - Independent section under `Arithmetic Geometry → Geometria 2D → Geometria euclidiana → Camadas Aritméticas` (`#camadas`), preserving `Plano e 3D` as the default primary visualization and all existing views intact.
  - Faithfully reproduces the horizontal manuscript table layout without automatic compaction: sticky cyan maximum-distance row $D_1(n) = (n-1)\sqrt{2}$, sticky white natural-number row $n$, sticky first layer column, optional pinned layer row, and 3 visually distinct cell states (`n < a²` hatched pre-birth, `a ∤ n` empty, and occupied including gold `d = 0` at $n = a^2$).
  - 7 instant representation modes (`Radical 14√2`, `Coeficiente 14`, `Decimal`, `Par a×b`, `Binária`, `Mapa de calor`, `Apenas pontos`) and 2D viewport virtualization supporting `1–30`, `1–100`, `1–500`, `1–1.000`, `1–10.000`, and custom ranges (`~380` DOM cells rendered at `1–10.000`).
  - Interactive inspector for occupied cells (with KaTeX $n = c^2 - d^2/8$ `BigInt` verification and 1:1 mini chord SVG), empty cells (showing exact $n/a$, $n \bmod a$, and adjacent layer hits), pre-birth cells, column multiplicative configurations ($\lceil\tau(n)/2\rceil$), and layer progressions, synced optionally with global Zeta Lab `n`.
  - Pattern Explorer (`Explorar padrões`) highlighting square births, layer progressions, zero-internal-layer columns, high-occupancy columns, simultaneous layers, constant-length families $n = a^2 + ak$ with optional SVG curve overlay, first/last visible hits, and consecutive empty gaps.
  - Secondary optional **Waves & Periodicity** panel visualizing discrete occupation pulses $P_a(n)$ (period $a$ after $a^2$), superposition $\sum P_a(n)$, exact `BigInt` LCM, cursor animation, linear growth contrast $D_a(n)$, and explicit exploratory disclaimer.
  - Horizontal/vertical zoom, cell density presets, drag-to-pan, jump-to-$n$, blind exploration toggles (`Ocultar classificação` keeping all columns intact + optional `Ocultar primos`), fullscreen, RFC-4180 CSV export (keeping `""` distinct from `"0"`), and 2× HiDPI PNG export.
  - Added `src/math/__tests__/arithmeticLayers.test.ts` validating all 24 benchmark integers, mandatory manuscript examples, exact identities, constant-$k$ families, LCM, and CSV non-zero conflation (61/61 Vitest tests passing) plus desktop (`1920×1080`) and mobile (`390×844` DPR 2) Playwright QA.

## [3.3.0] — 2026-12-21
### Added
- **Symmetric Factor Chords & $\sqrt{2}$ Representation (`src/math/symmetricChords.ts`, `RadiusPlot.tsx`, `RadiusExplorer.tsx`):**
  - Eliminated the empty state for prime numbers and $n=1$ in `Geometria euclidiana → Raios`: primes now render the full 1:1 Cartesian plane, hyperbola $xy=n$, diagonal $y=x$, factor endpoints $(1,n)$ and $(n,1)$, golden symmetric segment $d=(n-1)\sqrt{2}$, midpoint $M=((n+1)/2,(n+1)/2)$, and a discrete side-panel explanation without inventing a circle radius; $n=1$ renders $(1,1)$ with $d=0$.
  - Rendered unique golden symmetric chords $A=(a,b) \leftrightarrow B=(b,a)$ ($d = |b-a|\sqrt{2}$) for all natural numbers alongside existing diagonal circles, with zero duplicate segments.
  - Added the fundamental identity card $n = c^2 - d^2/8$ with `BigInt` verification ($8n = 2(a+b)^2 - d^2$), dynamic KaTeX numeric substitution, expandable algebraic proof, and explicit distinction between chord midpoint $M=(c,c)$ and diagonal circle center $C=(h,h)$ ($h = c_1+c_2$).
  - Added optional translucent Pythagorean right-isosceles triangle layer ($P=(a,a)$ and mirrored $P=(b,b)$), 8 independent layer toggles, interactive chord list with hover/click highlighting & individual chord isolation, collision-free labels, and HiDPI 2× PNG export alongside SVG.
  - Added expandable `"Os naturais em unidades de √2"` section with $D(n) = (n-1)\sqrt{2}$, step/animation controls, and constant-$k$ family explorer ($n = a(a+k)$).
- **Experimental Chord Interference View (`ChordInterferenceView.tsx`):**
  - Separate optional exploratory model $\Psi_n(t) = \sum e^{i k \sqrt{2} t}$ ($\theta = \sqrt{2}t$) with unit amplitudes, static $k=0$ vector, 1:1 phasor plane with persistent trail, synchronized $\operatorname{Re}, \operatorname{Im}, |\Psi|, |\Psi|^2$ waveforms, common/fundamental period readout, term toggles, $1/M$ normalization, and second-$n$ comparison, clearly marked as an exploratory mathematical model.
- **Validation:** Added `src/math/__tests__/symmetricChords.test.ts` validating all 18 benchmark integers (`1..360`), exact identities, prime visibility, perfect-square $k=0$ terms, midpoint vs. center distinction, and interference periodicity (totaling 57/57 Vitest tests), plus desktop (`1920×1080`) and mobile (`390×844` DPR 2) Playwright QA.

### Fixed
- Fixed mobile preset buttons (`10 16 60`) overlapping the representation switcher pills in `geometry.css` at `390px` width, and tightened `.rx-legend` spacing so all layer checkboxes fit cleanly without clipping on desktop.

## [3.2.0] — 2026-12-19
### Added
- **Unified Euclidean, Hyperbolic & Multiplicative Geometry (`src/math/unifiedArithmeticGeometry.ts`):**
  - **Orthogonal Circle Family (`OrthogonalCircleFamilyView.tsx` + optional `Ort. (c,r)` layer in `DivisorGeometry2D.tsx`):** $(x-c)^2+y^2=r^2$ with $c=(a+b)/2$, $r=(b-a)/2$, exact `BigInt` check $(2c)^2-(2r)^2=4n$, reference circle $x^2+y^2=n$, orthogonal $90^\circ$ intersections $(n/c, \pm\sqrt{n}\,r/c)$, explicit degenerate treatment when $a=b$, per-layer opacity/visibility controls, 1:1 zoom/pan/fullscreen, and geometric inversion $d \leftrightarrow n/d$ animation.
  - **Synchronized Hyperbolic Geometry (`HyperbolicLogView.tsx`):** Side-by-side factor hyperbola $xy=n$ in $(a,b)$ and center–radius hyperbola $c^2-r^2=n$ in $(c,r)$ with vertex $(\sqrt{n},0)$, foci $(\pm\sqrt{2n},0)$, asymptotes $r=\pm c$, parameterization $c=\sqrt{n}\cosh t, r=\sqrt{n}\sinh t$, and rigorous quantitative comparison against existing diagonal-circle centers $h = c_1+c_2$ and logarithmic centers $\frac{1}{2}\ln n$.
  - **Multiplicative Space $\Phi(n)$, Geometric Operations & Scientific Bridge (`MultiplicativeSpaceView.tsx`):** Interactive 2D/3D divisibility box, dynamic prime axes with explicit omitted-factor warnings, bidirectional `BigInt` exponent editor, $n-1/n/n+1$ navigation with animated coordinate reorganization, experimental discrete 4th-axis slice control, geometric operations ($+$, $-$, scalar $\cdot$, $\min=\gcd$, $\max=\operatorname{lcm}$, partial order $\mid$, $\Omega, \omega, \tau$), and live verification of $t_d = \sum_p (\alpha_p/2 - \beta_p)\ln p$ and $\sum_{d\mid n} e^{z t_d} = n^{-z/2}\sigma_z(n)$.
  - **Virtualized Arithmetic Matrices (`ArithmeticMatrixView.tsx`):** Interactive heatmap $M[n,p] = v_p(n)$ and difference matrix $\Delta M[n,p] = M[n+1,p] - M[n,p]$ with sticky headers, row virtualization, configurable interval & prime columns, trait filters, consecutive comparison, explicit omitted-factor flags (`+p`), and CSV/JSON export.
  - **Quick-Access Navigation:** Preserves `Plano e 3D` and `Raios` as primary Euclidean views while adding direct quick-access switches for `Família (c,r)`, `Hipérboles`, `Espaço Φ(n)`, `Matrizes`, and synchronized `Comparar vistas`.
  - **Validation:** Added `src/math/__tests__/unifiedArithmeticGeometry.test.ts` (6 tests, totaling 53/53 Vitest tests) and desktop/mobile Playwright QA (17/17 assertions, 0 errors, 0 overflow).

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
