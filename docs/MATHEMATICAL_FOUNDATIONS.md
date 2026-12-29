# Mathematical Foundations

## 1. Complex Special Functions (NIST DLMF Chapters 5 & 25)

- **Riemann Zeta:** $\zeta(s) = \sum_{n=1}^\infty n^{-s}$ for $\operatorname{Re}(s) > 1$, analytically continued to $\mathbb{C}\setminus\{1\}$ via the functional equation $\zeta(s) = \chi(s)\zeta(1-s)$ with $\chi(s) = 2^s \pi^{s-1}\sin(\frac{\pi s}{2})\Gamma(1-s)$. Simple pole at $s=1$ with residue $1$.
- **Dirichlet Eta:** $\eta(s) = (1 - 2^{1-s})\zeta(s)$, entire on $\mathbb{C}$ with removable cancellation $\eta(1) = \ln 2$.
- **Completed Zeta & Riemann Xi:** $\Lambda(s) = \pi^{-s/2}\Gamma(s/2)\zeta(s)$ satisfies $\Lambda(s)=\Lambda(1-s)$; $\xi(s) = \frac{1}{2}s(s-1)\Lambda(s)$ is entire with $\xi(0)=\xi(1)=1/2$ and $\xi(s)=\xi(1-s)$.
- **Hardy's $Z$-function:** $Z(t) = e^{i\theta(t)}\zeta(\frac{1}{2}+it) \in \mathbb{R}$ is a real-analytic function of $t \in \mathbb{R}$, where $\theta(t) = \operatorname{Im}\ln\Gamma(\frac{1}{4}+\frac{it}{2}) - \frac{t}{2}\ln\pi$. Sign changes of $Z(t)$ locate non-trivial zeros on the critical line.
- **Argument Principle:** For a simple closed counterclockwise contour $\gamma$ avoiding zeros and poles of meromorphic $f$,
  $$\frac{1}{2\pi i}\oint_\gamma \frac{f'(s)}{f(s)}\,ds = N - P.$$

## 2. Analytic Number Theory

- **Euler Product:** $\zeta(s) = \prod_{p \in \mathbb{P}}(1 - p^{-s})^{-1}$ converges absolutely for $\operatorname{Re}(s) > 1$.
- **Logarithmic Integral Convention:** We adopt the offset logarithmic integral $\operatorname{Li}(x) = \int_2^x \frac{dt}{\ln t}$ ($\operatorname{Li}(2)=0$) and $\operatorname{li}(x) = \operatorname{Li}(x) + \operatorname{li}(2)$ for Riemann's $R(x) = \sum_{k \ge 1}\frac{\mu(k)}{k}\operatorname{li}(x^{1/k})$.
- **Riemann Explicit Formula for Chebyshev's $\psi_0(x)$:** For $x > 1$ (taking the midpoint value $\frac{1}{2}(\psi(x^+) + \psi(x^-))$ at prime powers),
  $$\psi_0(x) = x - \sum_{\rho}\frac{x^\rho}{\rho} - \ln(2\pi) - \frac{1}{2}\ln(1 - x^{-2}),$$
  summed symmetrically over conjugate pairs $\rho, \bar{\rho}$.

## 3. Arithmetic Geometry (Preserved from `ia.md` & `INVESTIGACAO_MATEMATICA.md`)

- For $n \in \mathbb{N}^+$, $D(n) = \{d \in \mathbb{N}^+ : d \mid n\}$, complementary divisor $\bar{d} = n/d$, canonical pairs $P(n) = \{(d,\bar{d}) : d \mid n, d \le \sqrt{n}\}$.
- Squared radius / Gaussian norm: $R = d^2 + \bar{d}^2 = N(d + i\bar{d})$; geometric radius $r = \sqrt{R}$.
- Identities: $R = (d+\bar{d})^2 - 2n$, $R - 2n = (d-\bar{d})^2 \ge 0$ (equality iff $d=\bar{d}$, i.e., $n$ is a square).
- Distinct canonical pairs of fixed $n$ yield distinct $R$, hence $|\mathcal{R}(n)| = \lceil \tau(n)/2 \rceil$.
- Exact strictly-positive representation count: $k(R) = (r_2(R) - 4I_{\square}(R) + 4I_{2\square}(R))/8$.
- **Difference-Factorization Theorem:** Distinct $n, m$ share a circle $R$ iff $\exists s, t \in \mathbb{N}^+$ with $(s-t)(s+t) = 2(n-m)$, $\Delta_n = s^2 - 4n$ and $\Delta_m = t^2 - 4m$ non-negative squares, and $s \equiv \sqrt{\Delta_n} \pmod 2$, $t \equiv \sqrt{\Delta_m} \pmod 2$.

## 4. Unified Euclidean, Hyperbolic & Multiplicative Geometry (`src/math/unifiedArithmeticGeometry.ts`)

- **Orthogonal Circle Family:** For each canonical divisor pair $(a, b)$ of $n$ with $ab = n$ and $1 \le a \le b$:
  $$c = \frac{a+b}{2}, \qquad r = \frac{b-a}{2}, \qquad (x - c)^2 + y^2 = r^2 \iff x^2 + y^2 - 2cx + n = 0, \qquad c^2 - r^2 = n.$$
  Every non-degenerate circle ($a < b$) intersects the reference circle $x^2 + y^2 = n$ orthogonally ($90^\circ$) at $(x_{\text{int}}, \pm y_{\text{int}}) = \left(\frac{n}{c}, \pm\frac{\sqrt{n}\,r}{c}\right)$, since $(x_{\text{int}}, y_{\text{int}})\cdot(x_{\text{int}}-c, y_{\text{int}}) = n - c(n/c) = 0$. When $a = b = \sqrt{n}$, the circle degenerates to the point $(\sqrt{n}, 0)$ on $x^2+y^2=n$. Geometric inversion $I_n(x, y) = \frac{n}{x^2+y^2}(x, y)$ swaps $(a, 0) \leftrightarrow (b, 0)$ while preserving each orthogonal circle.
- **Synchronized Hyperbolic Geometry & Distinct Centers:**
  - Factor hyperbola $xy = n$ in $(a, b)$ coordinates vs. center–radius hyperbola $c^2 - r^2 = n$ in $(c, r)$ coordinates, with vertex $(\sqrt{n}, 0)$, foci $(\pm\sqrt{2n}, 0)$, asymptotes $r = \pm c$, and parameter $t = \frac{1}{2}\ln(b/a) = \frac{\ln n}{2} - \ln a \ge 0$ yielding $c = \sqrt{n}\cosh(t)$ and $r = \sqrt{n}\sinh(t)$.
  - **Non-equivalence of centers:** the vertex $\sqrt{n}$ is attained by an integer pair iff $n$ is a perfect square; the focus $\sqrt{2n}$ is never attained by integer pairs ($b/a = 3+2\sqrt{2} \notin \mathbb{Q}$); the mean center $\bar{c}(n)$ satisfies $\bar{c}(n) \ge \sqrt{n}$; the logarithmic center $\frac{1}{2}\ln n$ maps to $\sqrt{n}$ under $\exp$; and existing diagonal circle centers (`diagonalCircles.ts`) satisfy $h = c_1 + c_2 \ge 2\sqrt{n} > \sqrt{2n}$.
- **Canonical Multiplicative Lattice $\Phi(n)$ & Arithmetic Matrices $M[n, p]$:**
  - $\Phi(n) = (v_2(n), v_3(n), v_5(n), \dots)$ turns multiplication into vector addition, exact division into subtraction, exponentiation into scalar multiplication, $\gcd$ into coordinatewise $\min$, $\operatorname{lcm}$ into coordinatewise $\max$, and divisibility into the product partial order.
  - Projections onto finite prime subsets always flag omitted prime factors explicitly; a 4th prime-exponent control steps over a discrete coordinate $v_{p_4} \in \mathbb{N}$ (not physical time).
- **Verifiable Scientific Bridge:** For every $d \mid n$ and $z \in \mathbb{C}$,
  $$t_d = \frac{\ln n}{2} - \ln d = \sum_p \left(\frac{\alpha_p}{2} - \beta_p\right)\ln p, \qquad \sum_{d \mid n} e^{z \cdot t_d} = n^{-z/2}\,\sigma_z(n).$$
  This is an exact classical algebraic identity (verified numerically in Float64) linking multiplicative divisor boxes to divisor-sum functions and phase observatories; it is not presented as a new conjecture or a proof of the Riemann Hypothesis.

## 5. Symmetric Factor Chords, $\sqrt{2}$ Representation & Exploratory Interference (`src/math/symmetricChords.ts`)

- **Symmetric Chords & Primes without Empty States:**
  For every unordered divisor pair $(a, b)$ with $a \cdot b = n$ and $a \le b$, the symmetric chord connects $A = (a, b)$ and $B = (b, a)$ on the hyperbola $xy = n$ perpendicularly across the diagonal $y = x$, with midpoint $M = (c, c)$, $c = \frac{a+b}{2}$, integer coefficient $k = b - a$, and exact Euclidean length:
  $$d = \sqrt{(b-a)^2 + (a-b)^2} = |b-a|\sqrt{2} = k\sqrt{2}.$$
  For prime $n$, the single canonical pair $(1, n)$ yields the visible symmetric segment $(1, n) \leftrightarrow (n, 1)$ of length $(n-1)\sqrt{2}$ with midpoint $M = \left(\frac{n+1}{2}, \frac{n+1}{2}\right)$ and no invented diagonal circle radius. For $n = 1$, $(1, 1)$ has $k = 0$ and $d = 0$; for every perfect square $n = m^2$, the diagonal pair $(m, m)$ likewise has $k = 0$, $d = 0$.
- **Fundamental Chord Identity (Exact `BigInt` Verified):**
  $$n = c^2 - \frac{d^2}{8} \iff 8n = 2(a+b)^2 - d^2, \qquad d^2 = 2(b-a)^2.$$
  Crucially, the chord midpoint $M = (c, c)$ is distinct from the diagonal circle center $C = (h, h)$ constructed by two distinct factor pairs $(a_1, b_1)$ and $(a_2, b_2)$ in `diagonalCircles.ts`, where $h = c_1 + c_2 > \max(c_1, c_2)$.
- **Pythagorean Isosceles Right Triangle:**
  For any non-degenerate chord ($a < b$), $A = (a, b)$, $B = (b, a)$, and $P = (a, a)$ (or mirrored $P' = (b, b)$) form a right isosceles triangle with legs $|b-a| = k$ and hypotenuse $k\sqrt{2}$.
- **Natural Numbers in Units of $\sqrt{2}$:**
  The maximal chord $D(n) = (n-1)\sqrt{2}$ satisfies $D(n+1) = D(n) + \sqrt{2}$ and $n = 1 + D(n)/\sqrt{2}$. Constant-length families satisfy $n = a(a+k)$ ($k=0$ perfect squares, $k=1$ pronic numbers $2, 6, 12, 20, 30, \dots$, $k=2$: $3, 8, 15, 24, \dots$, $k=3$: $4, 10, 18, 28, \dots$).
- **Exploratory Chord Interference Model (`ChordInterferenceView.tsx`):**
  Defined as the unit-amplitude complex superposition over unordered factor pairs:
  $$\Psi_n(t) = \sum_{\substack{ab=n \\ a \le b}} e^{i k \sqrt{2}\, t} = \sum_{\substack{ab=n \\ a \le b}} e^{i k \theta}, \qquad k = |b-a|,\quad \theta = \sqrt{2}\,t.$$
  Here $\sqrt{2}$ acts purely as a common angular-frequency scale (distinct from the geometric chord length $k\sqrt{2}$ and from the unit oscillator amplitude); any $k = 0$ term is a static vector $+1$. The common period is $T_{\mathrm{common}} = 2\pi/\sqrt{2}$ and the fundamental period is $T_{\mathrm{fund}} = 2\pi / (g\sqrt{2})$ where $g = \gcd\{k > 0\}$. This view is explicitly labeled an **exploratory mathematical model** and does not claim to explain primality or the distribution of prime numbers.

## 6. Arithmetic Layers (`src/math/arithmeticLayers.ts`)

- **Fixed-Layer Chord Organization:**
  For every positive integer $n \ge 1$ and layer index $a \ge 1$, the table classifies $(n, a)$ into three mutually exclusive states without automatic compaction:
  1. **Before birth** ($n < a^2$): layer $a$ has not started yet.
  2. **Empty** ($n \ge a^2$ and $a \nmid n$): available position with no integer factor pair ($n \bmod a \neq 0$); strictly distinguished from zero distance.
  3. **Occupied** ($a \mid n$ and $a^2 \le n$): with $b = n/a$, $k = b - a \ge 0$, and symmetric chord distance
     $$D_a(n) = \left(\frac{n}{a} - a\right)\sqrt{2} = k\sqrt{2}, \qquad n = a^2 + ak.$$
- **Exact Structural Invariants (`BigInt` Verified):**
  - Layer $a$ is born at $n = a^2$ with $D_a(a^2) = 0$ (valid mathematical value, distinct from empty slots).
  - Successive occupations in layer $a$ advance by step $a$ with $a - 1$ consecutive empty cells between hits and satisfy $D_a(n + a) = D_a(n) + \sqrt{2}$.
  - For every $n \ge 1$, the number of occupied layers across $a \ge 1$ equals $\lceil \tau(n) / 2 \rceil$.
  - For $n > 1$, the absence of internal occupied layers ($a \ge 2$) is equivalent to $n$ being prime.
  - Constant-length families $d = k\sqrt{2}$ follow the quadratic-linear loci $n = a^2 + ak$ across layers.
  - Chord distances $D_a(n)$ are strictly distinguished from diagonal circle radii.
- **Periodicity vs. Linear Growth (Exploratory Pulse Mode):**
  The occupation indicators $P_a(n) = \mathbf{1}_{a \mid n,\, n \ge a^2}$ are periodic with period $a$ after $n = a^2$ (with full coincidences among selected layers governed by $\operatorname{lcm}$), whereas the chord distances $D_a(a^2 + ak) = k\sqrt{2}$ grow linearly without periodicity. The pulse/wave visualization is presented strictly as an exploratory analogy on classical divisibility and not as a proven discovery about the origin of primes.

## 7. Perpendicular Reference Frames (`src/math/perpendicularFrames.ts`) & Trigonometry Laboratory (`src/math/trigonometryLab.ts`)

- **Experimental Geometric Hypothesis (Integer Layers $a \ge 1$):**
  Each born integer layer $a$ ($b_a = a^2 \le x$) develops its own local phase $\varphi_a(x) = \frac{\pi}{2a}(x - a^2)$ with own angular velocity $\omega_a = \frac{\pi}{2a}$ ($\omega_a / \omega_1 = 1/a$), while its angular zero at birth is offset by $+\pi/2$ relative to the preceding layer's reference frame:
  $$\Theta_0(x) = -\frac{\pi}{2}, \qquad \Theta_a(x) = \Theta_{a-1}(x) + \frac{\pi}{2} + \varphi_a(x), \qquad v_a = (\cos\Theta_a, \operatorname{sen}\Theta_a), \qquad P_a = P_{a-1} + v_a.$$
- **Harmonic Accumulated Velocity & Exact Birth Orthogonality:**
  Differentiating with respect to $x$ yields the accumulated angular velocity $\Omega_a = \frac{d\Theta_a}{dx} = \frac{\pi}{2} H_a$, where $H_a = \sum_{j=1}^{a} \frac{1}{j}$ is the $a$-th harmonic number. At every exact birth $x = a^2$ ($a \ge 1$), $\varphi_a(a^2) = 0$ implies $\Theta_a(a^2) - \Theta_{a-1}(a^2) = \frac{\pi}{2}$, hence $v_a \cdot v_{a-1} = 0$ and $\det(v_{a-1}, v_a) = +1$.
- **Auxiliary Reference Zero (Layer 0):**
  $\Theta_0 = -\frac{\pi}{2}$ ($\downarrow$) is treated strictly as an experimental geometric boundary condition so layer $1$ at $x = 1$ ($\Theta_1 = 0$, $\rightarrow$) can be read as a $+90^\circ$ turn from $\Theta_0$. It is excluded from arithmetic layer counts, resultant tip coordinates $P_m$, and divisibility calculations.
- **Comparison Against Original Harmonic Chain:**
  For $a \in \{1, 2\}$, $\Theta_a(x) \equiv \theta_{\mathrm{orig}, a}(x) \pmod{2\pi}$ because $\Theta_2(4) = 2\pi \equiv 0$. Starting at $x = 9$ ($a = 3$), layer $3$ is born perpendicular to layer $2$ ($315^\circ + 90^\circ = 45^\circ$) rather than along $+X$ ($0^\circ$), introducing a persistent birth offset $\Theta_a(a^2) \pmod{2\pi}$ and distinct tip trajectories ($|\Delta(9)| \approx 0.765$). Both models share $\Omega_a = \frac{\pi}{2} H_a$, but are not geometrically equivalent for $a \ge 3$.
- **Trigonometry & Spin Conventions:**
  The centralized laboratory evaluates all six trigonometric functions directly from full IEEE-754 radians with exact symbolic matching on special angles, explicit `"Undefined"` reporting on axis singularities, separation of signed projections $(X, Y)$ from geometric leg lengths $(|X|, |Y|, r)$, explicit degenerate-triangle reporting on cardinal axes, and a separate mathematical $SU(2)$ spin-1/2 ($4\pi$ period) mode distinct from $SO(2)$ geometric rotations ($2\pi$ period).


## 8. Symmetric Triangles of Complementary Divisors (`src/math/symmetricTriangles.ts`)

For each positive integer $n \ge 1$ and each complementary divisor pair $ab = n$ ($1 \le a \le b$), the vertices $O=(0,0)$, $A=(a,b)$, and $B=(b,a)$ form a nested family of isosceles triangles symmetric across $y = x$:

$$R = \sqrt{a^2+b^2}, \quad D = (b-a)\sqrt{2}, \quad r = \frac{b-a}{\sqrt{2}}, \quad h = \frac{a+b}{\sqrt{2}}, \quad A = \frac{b^2-a^2}{2} = h\cdot r,$$
$$\theta = \arccos\!\left(\frac{2n}{a^2+b^2}\right), \quad u = \ln\!\left(\frac{b}{a}\right), \quad h^2 - r^2 = 2n, \quad h^2 + r^2 = R^2,$$
$$h = \sqrt{2n}\cosh(u/2), \quad r = \sqrt{2n}\sinh(u/2), \quad A = n\sinh(u).$$

- **Nesting & Area Separation:** Ordered by increasing $a$, the triangles satisfy $T_1 \supset T_2 \supset \dots$, so the geometric union area equals $A_1 = (n^2-1)/2$, strictly distinct from the overlapping sum of individual areas $S(n) = \sum A_i$. Disjoint regions between consecutive triangles have exact area $\Delta A_i = A_i - A_{i+1}$.
- **Special Elementary Classifications:**
  - *Pythagorean divisor pairs:* $a^2 + b^2 = c^2$ ($c \in \mathbb{Z}$, e.g. $n=48, (6,8), R=10$).
  - *Integer $\sqrt{2}$-multiple sides:* general condition $a^2 + b^2 = 2m^2$ ($m \in \mathbb{Z}$), distinguished from the specific negative Pell equation when $a=1$ ($n^2 - 2m^2 = -1$, e.g. $n=7, 41, 239$), where the altitude splits $OAB$ into two right triangles with legs $p\sqrt{2}, q\sqrt{2}$ and hypotenuse $m\sqrt{2}$ satisfying $p^2 + q^2 = m^2$ and $q^2 - p^2 = n$.
  - *Degenerate pairs:* when $a = b = \sqrt{n}$, the triangle collapses onto $y = x$ with $D = 0, A = 0, \theta = 0$ and undefined inradius/circumradius.
- All identities above are classical elementary Euclidean and hyperbolic relations verified numerically and symbolically; they are not presented as novel discoveries.
