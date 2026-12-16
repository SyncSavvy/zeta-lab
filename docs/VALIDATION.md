# Validation & Test Report

Automated mathematical and camera validation runs via **Vitest** (`npm test`) across 3 suites (29 tests):
- [src/math/__tests__/mathCore.test.ts](../src/math/__tests__/mathCore.test.ts) (17 tests)
- [src/math/__tests__/arithmeticPhase.test.ts](../src/math/__tests__/arithmeticPhase.test.ts) (7 tests)
- [src/math/__tests__/complexCamera.test.ts](../src/math/__tests__/complexCamera.test.ts) (5 tests)

## 1. Automated Unit & Regression Matrix

| Category | Verified Properties |
|---|---|
| **Riemann Zeta & Special Functions** | $\zeta(0)=-\frac{1}{2}$, $\zeta(-1)=-\frac{1}{12}$, $\zeta(2)=\frac{\pi^2}{6}$, $\zeta(4)=\frac{\pi^4}{90}$; trivial zeros $\zeta(-2n)=0$ ($n=1..6$); simple pole at $s=1$ with residue $1$; first 10 non-trivial zeros evaluated analytically; conjugate symmetry & functional equation residual $< 10^{-9}$; $\Gamma, \xi, \eta, \zeta'$; $\arg(0) = \text{null}$ |
| **Arithmetic Phase Engine** | 12-point 50-digit `mpmath` reference mesh across $\mathbb{C}$ (adapted from `SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f`) + cross-check agreement with `zetaRaw`; exact pole only at $s=1$ vs. finite Stieltjes–Laurent punctured neighborhood; removable $\eta$-quotient singularity at $1 + 2\pi i/\ln 2$ ($\eta = 0$, $\zeta \approx 1.34658 + 0.10988i \neq 0$); certified remainder bound disabled outside DLMF §25.2.9 hypotheses ($\sigma = -10$); all 6 Euler–Maclaurin spiral regimes with exact boundary tests; non-vanishing raw partial sum $S_N(\rho_1)$ at $\rho_1$; multiplicative composition $12^{-s} = (2^{-s})^2 \cdot 3^{-s}$ contrasted with vector sum; $\Omega=1,2$ counts (squares $p^2$ once) + $P^-(n) > y$ cutoff; exact `BigInt` neighbor comparison $12\to 13$ (prime) vs. $20\to 21 = 3\cdot 7$ (composite) and Mersenne $2^{61}-1$ |
| **Unified 1:1 Complex Camera** | Exact 1:1 conformal circle roundness (0.00% axis scale difference, well below 1%); exact `worldToScreen` ↔ `screenToWorld` inversion ($<10^{-11}$); anchor-preserving wheel zoom & two-finger pinch drift $< 10^{-9}$ CSS px; immediate distortion-free reflow across inspector resize & fullscreen; `deltaMode` (0/1/2) wheel normalization; `fitPointsConformal` output walk auto-fit with 13–14% margin |
| **Arithmetic Geometry & Number Theory** | Canonical divisor pairs, Jacobi $k(R)$ for $R \in [1, 500]$, Brahmagupta–Fibonacci composition, `BigInt` bridge solvers beyond $2^{53}$, deterministic Miller–Rabin, $\pi(x), \mu, \Lambda, \operatorname{Li}, R, \psi_0(x)$, Argument Principle |

## 2. End-to-End Browser Verification Matrix (Headless Chromium / Edge via Playwright)

Executed against the served production build (`npm run build` → `dist/`) with zero console/page errors and zero horizontal overflow across all tested viewports:

| Resolution | DPR | Complex Observatory (1:1 Distortion & Size) | Arithmetic Phases (`Alt+6`) | Verified Interactions |
|---|---|---|---|---|
| **1920×1080** | 1 | Ratio `1.000000` (was ~15.4× before), inner `1046×547 px` | Walk coverage `88.5%` at $\rho_1$, output ratio `1.000000` | Wheel zoom anchor drift `0.62 px` ($\le 1$ px), inspector close/reopen, preset, fullscreen + `Esc`, pan, `Shift+drag` box zoom, double-click pin, Zero Panorama strip, non-$\zeta$ (`η`) bridge & return preservation, 3-stop guided trail, `12→13` vs `20→21`, pole `∞ (polo)`, removable $\eta$ singularity, rapid $N$ changes, Play/Pause, `PT ↔ EN` |
| **1920×1080** | 2 | Ratio `1.000000`, inner `1046×547 px`, zero overflow | Zero overflow, zero console errors | HiDPI canvas backing store scaling |
| **1366×768** | 1 | Ratio `1.000000`, inner `492×379 px`, zero overflow | Zero overflow, zero console errors | All 6 navbar entries fit cleanly without clipping |
| **768×1024** | 2 | Ratio `1.000000`, inner `684×517 px`, zero overflow | Zero overflow, zero console errors | Responsive drawer sidebars on tablet |
| **390×844** | 2 | Ratio `1.000000`, inner `306×420 px` (was crushed to 0 px before), zero overflow | Synchronized mobile tabs, zero overflow | Two-finger touch pinch zooms smoothly in 1:1 (`u: 0.01259 → 0.00630`) |
