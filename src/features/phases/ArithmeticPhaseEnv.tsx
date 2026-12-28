import { RelativePhases } from "./RelativePhases";
import { entry, nearest, windowZeros, MAX_HEIGHT, loadHeights } from "./phaseCatalog";
import { PhaseGeometry } from "./PhaseGeometry";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Complex } from "../../types/math";
import { useObservatory } from "../../state/ObservatoryContext";
import { FUNCTION_REGISTRY } from "../../math/functionRegistry";
import {
  findGramPointsInRange,
  hardyZ,
  KNOWN_ZEROS,
  thetaRS,
  zetaRaw,
} from "../../math/specialFunctions";
import { cAbs } from "../../math/complex";
import {
  type ArithmeticKind,
  type PhaseObservatoryMode,
  REMOVABLE_PERIOD_T,
  buildEulerMaclaurinSpiral,
  buildOscillators,
  buildPrimeSemiprimeDecomposition,
  buildTipToTailWalk,
  evaluateZetaAnalytic,
  formatPhaseComplex,
} from "../../math/arithmeticPhase";
import {
  type PhaseFrameMode,
  type PhaseInitialCondition,
  type PhaseLengthMode,
  type PhaseRotationLaw,
  buildRotationLawWalk,
} from "../../math/phaseRotationLaws";
import { maxTime as CONTINUOUS_MAX_TIME } from "../../math/continuousLayers";
import {
  type ComplexCameraState,
  type PlotSurfaceMetrics,
  clamp,
  createSurfaceMetrics,
  fitRegionConformal,
  getCameraViewport,
} from "../../math/complexCamera";
import { DomainCanvas2D } from "../observatory/DomainCanvas2D";
import { ZeroPanoramaStrip } from "../observatory/ZeroPanoramaStrip";
import { PhaseInputPlane } from "./PhaseInputPlane";
import { PhaseWalkCanvas } from "./PhaseWalkCanvas";
import { FactorCompositionPanel } from "./FactorCompositionPanel";
import { ScientificChart, type ChartSeries } from "../../components/ScientificChart";
import { MathView } from "../../components/MathView";

type DesktopFocusLayout = "compare" | "input" | "output";
type MobileTab = "input" | "output" | "oscillators" | "critical" | "factors";

const KIND_COLOR: Record<ArithmeticKind, string> = {
  unit: "#94a3b8",
  prime: "#38bdf8",
  semiprime: "#fbbf24",
  higher: "#a78bfa",
};

const MODE_INFO: Record<
  PhaseObservatoryMode,
  {
    labelPt: string;
    labelEn: string;
    latex: string;
    meaningPt: string;
    meaningEn: string;
  }
> = {
  dirichlet: {
    labelPt: "Dirichlet parcial",
    labelEn: "Partial Dirichlet",
    latex: "S_N(s) = \\sum_{n=1}^{N} n^{-s}",
    meaningPt: "Soma finita direta. Convergência ordinária somente em Re(s) > 1.",
    meaningEn: "Direct finite sum. Ordinary convergence ONLY in Re(s) > 1.",
  },
  eta: {
    labelPt: "Eta alternada η(s)",
    labelEn: "Alternating Eta η(s)",
    latex: "\\eta_N(s) = \\sum_{n=1}^{N} (-1)^{n-1} n^{-s},\\quad \\zeta(s)=\\frac{\\eta(s)}{1-2^{1-s}}",
    meaningPt:
      "Convergência ordinária em Re(s) > 0. Quociente degenera em s = 1 (polo) e em 1 + 2πik/ln 2 (sing. removível).",
    meaningEn:
      "Ordinary convergence in Re(s) > 0. Quotient degenerates at s = 1 (pole) and 1 + 2πik/ln 2 (removable).",
  },
  zeta: {
    labelPt: "ζ(s) continuação analítica",
    labelEn: "ζ(s) analytic continuation",
    latex: "\\zeta(s) = \\sum_{n=1}^{N-1} n^{-s} + \\text{corr}_{\\text{EM}}(N,M) + R_{N,M}(s)",
    meaningPt:
      "Separa soma finita, correção de Euler–Maclaurin, cota analítica certificada (quando hipóteses valem) e erro Float64.",
    meaningEn:
      "Separates finite head, Euler–Maclaurin correction, certified analytic bound (when hypotheses hold), and Float64 rounding.",
  },
  "prime-semiprime": {
    labelPt: "Primos e semiprimos",
    labelEn: "Primes & semiprimes",
    latex: "S_P(s)=\\sum_{\\Omega(n)=1} n^{-s},\\quad S_B(s)=\\sum_{\\Omega(n)=2} n^{-s}",
    meaningPt:
      "Somas em frequência logarítmica ln n (quadrados p² contados uma vez). Distinta do contraste aditivo normalizado F da QST-0009.",
    meaningEn:
      "Log-frequency sums in ln n (squares p² counted once). Distinct from the normalized additive contrast F in QST-0009.",
  },
};

function formatSci(v: number | null): string {
  if (v === null) return "N/A";
  if (!Number.isFinite(v)) return "∞";
  if (v === 0) return "0";
  if (v >= 1e-3 && v < 1e4) return v.toFixed(4);
  return v.toExponential(2);
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

const ROTATION_LAW_OPTIONS: { id: PhaseRotationLaw; pt: string; en: string }[] = [
  { id: "logarithmic", pt: "Logarítmica original · θₐ(t) = −t ln(a)", en: "Original logarithmic · θₐ(t) = −t ln(a)" },
  { id: "harmonic_individual", pt: "Harmônica individual · θₐ(t) = πt/(2a)", en: "Individual harmonic · θₐ(t) = πt/(2a)" },
  { id: "harmonic_accumulated", pt: "Harmônica acumulada · θₐ(t) = (π/2)Hₐt", en: "Accumulated harmonic · θₐ(t) = (π/2)Hₐt" },
  { id: "perpendicular", pt: "Referenciais perpendiculares", en: "Perpendicular reference frames" },
  { id: "mirror_continuous", pt: "Espelhar Dinâmica Contínua", en: "Mirror Continuous Dynamics" },
];

const INITIAL_COND_OPTIONS: { id: PhaseInitialCondition; pt: string; en: string }[] = [
  { id: "model_original", pt: "Original do modelo", en: "Model original" },
  { id: "aligned_zero", pt: "Todas alinhadas em 0°", en: "All aligned at 0°" },
  { id: "perpendicular_birth", pt: "Nascimento perpendicular", en: "Perpendicular birth" },
];

const ANIM_SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4] as const;

export const ArithmeticPhaseEnv: React.FC = () => {
  const {
    lang,
    selectedPoint,
    setSelectedPoint,
    pinnedPoints,
    pinPoint,
    phasesSelectedN,
    setPhasesSelectedN,
    returnOrigin,
    returnToOrigin,
    clearReturnOrigin,
    sendNumberToArithmetic,
    setSelectedNatural,
    setEnv,
    setComputeMetrics,
    continuousDynamics,
    patchContinuousDynamics,
  } = useObservatory();

  const rootRef = useRef<HTMLDivElement>(null);
  const factorPanelRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<PhaseObservatoryMode>("zeta");
  const [rotationLaw, setRotationLaw] = useState<PhaseRotationLaw>("logarithmic");
  const [initialCondition, setInitialCondition] = useState<PhaseInitialCondition>("model_original");
  const [lengthMode, setLengthMode] = useState<PhaseLengthMode>("dirichlet_weight");
  const [frameMode, setFrameMode] = useState<PhaseFrameMode>("accumulated");
  const [animSpeed, setAnimSpeed] = useState<number>(1);
  const [syncContinuous, setSyncContinuous] = useState<boolean>(false);
  const [maxN, setMaxN] = useState<number>(() =>
    returnOrigin?.layerA && phasesSelectedN <= 80 ? Math.max(30, phasesSelectedN) : 30
  );
  const [pinnedLarge, setPinnedLarge] = useState(() =>
    returnOrigin?.layerA && returnOrigin.selectedNatural > 80 ? returnOrigin.selectedNatural : null
  );
  const [minFactorCutoff, setMinFactorCutoff] = useState<number>(0);
  const [showSpiralOverlay, setShowSpiralOverlay] = useState<boolean>(true);
  const [showRawDifference, setShowRawDifference] = useState<boolean>(false);
  const [includeConjugates, setIncludeConjugates] = useState<boolean>(false);
  const [zeroQuery, setZeroQuery] = useState<string>("");
  const [activeTrailStop, setActiveTrailStop] = useState<1 | 2 | 3 | null>(null);
  const [acknowledgedNonZeta, setAcknowledgedNonZeta] = useState<boolean>(false);

  // Layout controls: Desktop Compare / Focus Input / Focus Output + Draggable Splitter; Mobile Tabs
  const [inputViewMode, setInputViewMode] = useState<"sequence" | "conformal">("sequence");
  const [focusLayout, setFocusLayout] = useState<DesktopFocusLayout>("compare");
  const [splitRatio, setSplitRatio] = useState<number>(0.5);
  const [isMobile, setIsMobile] = useState<boolean>(
    () => typeof window !== "undefined" && window.innerWidth < 900
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>("output");
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);
  const [critExpanded, setCritExpanded] = useState<boolean>(false);
  const [showCritPanel, setShowCritPanel] = useState<boolean>(true);

  // Critical line chart trace toggles
  const [traceAbs, setTraceAbs] = useState(true);
  const [traceHardyZ, setTraceHardyZ] = useState(true);
  const [traceReIm, setTraceReIm] = useState(false);
  const [traceGram, setTraceGram] = useState(true);
  const [chartHoverT, setChartHoverT] = useState<number | null>(null);

  // Animation state respecting prefers-reduced-motion + offscreen auto-pause
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const isOnscreenRef = useRef<boolean>(true);

  // Independent 1:1 Input Plane camera (NEVER shares scale with output walk camera!)
  const [inputMetrics, setInputMetrics] = useState<PlotSurfaceMetrics>(() =>
    createSurfaceMetrics(560, 440)
  );
  const [inputCamera, setInputCamera] = useState<ComplexCameraState>(() =>
    fitRegionConformal(
      {
        reMin: selectedPoint.re - 1.5,
        reMax: selectedPoint.re + 1.5,
        imMin: selectedPoint.im - 2.4,
        imMax: selectedPoint.im + 2.4,
      },
      createSurfaceMetrics(560, 440),
      1.06
    )
  );
  const [showCalibCircle, setShowCalibCircle] = useState<boolean>(false);
  const [inputHistory, setInputHistory] = useState<{
    stack: ComplexCameraState[];
    index: number;
  }>(() => ({ stack: [inputCamera], index: 0 }));

  const s = selectedPoint;
  const activeT = syncContinuous ? continuousDynamics.x : s.im;
  const isExperimentalLaw =
    rotationLaw !== "logarithmic" ||
    initialCondition !== "model_original" ||
    lengthMode !== "dirichlet_weight";
  const activeN = Math.min(maxN, Math.max(1, phasesSelectedN));

  const setTimeValue = useCallback(
    (nextT: number) => {
      if (syncContinuous) {
        const clampedX = clamp(nextT, 1, CONTINUOUS_MAX_TIME);
        patchContinuousDynamics({ x: clampedX, playing: false });
        setSelectedPoint({ re: selectedPoint.re, im: clampedX });
      } else {
        setSelectedPoint({ re: selectedPoint.re, im: clamp(nextT, -MAX_HEIGHT, MAX_HEIGHT) });
      }
    },
    [syncContinuous, patchContinuousDynamics, setSelectedPoint, selectedPoint.re]
  );

  const handleRotationLawChange = useCallback(
    (nextLaw: PhaseRotationLaw) => {
      setIsAnimating(false);
      setRotationLaw(nextLaw);
      if (nextLaw === "logarithmic") {
        setInitialCondition("model_original");
        setLengthMode("dirichlet_weight");
        setSyncContinuous(false);
      } else {
        setLengthMode("unit");
        if (nextLaw === "mirror_continuous") {
          setFrameMode(continuousDynamics.movingChain ? "accumulated" : "fixed");
          setInitialCondition("model_original");
        } else if (nextLaw === "harmonic_individual") {
          setFrameMode("fixed");
        } else {
          setFrameMode("accumulated");
        }
      }
    },
    [continuousDynamics.movingChain]
  );

  const handleResetTimeZero = useCallback(() => {
    setIsAnimating(false);
    if (syncContinuous) setSyncContinuous(false);
    setSelectedPoint({ re: selectedPoint.re, im: 0 });
  }, [syncContinuous, setSelectedPoint, selectedPoint.re]);

  // Responsive breakpoint listener
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // prefers-reduced-motion observer
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (ev: MediaQueryListEvent) => {
      setPrefersReducedMotion(ev.matches);
      if (ev.matches) setIsAnimating(false);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Auto-pause animation when offscreen or document hidden
  useEffect(() => {
    const el = rootRef.current;
    const onVis = () => {
      if (document.hidden) setIsAnimating(false);
    };
    document.addEventListener("visibilitychange", onVis);
    let io: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            isOnscreenRef.current = entry.isIntersecting;
            if (!entry.isIntersecting) setIsAnimating(false);
          }
        },
        { threshold: 0.01 }
      );
      io.observe(el);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      io?.disconnect();
    };
  }, []);

  // Animation loop via requestAnimationFrame (cleanly cancelled on pause/unmount)
  useEffect(() => {
    if (!isAnimating) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      if (document.hidden || !isOnscreenRef.current) {
        setIsAnimating(false);
        return;
      }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const step = dt * 0.6 * animSpeed;
      if (syncContinuous) {
        const nextX =
          continuousDynamics.x + step > CONTINUOUS_MAX_TIME
            ? 1
            : Number((continuousDynamics.x + step).toFixed(4));
        patchContinuousDynamics({ x: nextX });
        setSelectedPoint({ re: selectedPoint.re, im: nextX });
      } else {
        setSelectedPoint({
          re: selectedPoint.re,
          im:
            selectedPoint.im + step > MAX_HEIGHT
              ? 0
              : Number((selectedPoint.im + step).toFixed(4)),
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isAnimating,
    animSpeed,
    syncContinuous,
    continuousDynamics.x,
    patchContinuousDynamics,
    selectedPoint.re,
    selectedPoint.im,
    setSelectedPoint,
  ]);

  const updateInputCamera = useCallback(
    (next: ComplexCameraState, options?: { pushHistory?: boolean }) => {
      setInputCamera(next);
      if (options?.pushHistory !== false) {
        setInputHistory((prev) => {
          const stack = prev.stack.slice(0, prev.index + 1);
          stack.push(next);
          if (stack.length > 35) stack.shift();
          return { stack, index: stack.length - 1 };
        });
      }
    },
    []
  );

  const fitInputToPoint = useCallback(
    (pt: Complex, halfRe = 1.5, halfIm = 2.4) => {
      const next = fitRegionConformal(
        {
          reMin: pt.re - halfRe,
          reMax: pt.re + halfRe,
          imMin: pt.im - halfIm,
          imMax: pt.im + halfIm,
        },
        inputMetrics,
        1.06
      );
      updateInputCamera(next, { pushHistory: true });
    },
    [inputMetrics, updateInputCamera]
  );

  // Core synchronized mathematical evaluations
  const analytic = useMemo(() => evaluateZetaAnalytic(s, maxN), [s, maxN]);
  const spiral = useMemo(() => buildEulerMaclaurinSpiral(s, maxN, analytic), [s, maxN, analytic]);
  const oscillators = useMemo(
    () =>
      buildOscillators(maxN, s, mode, {
        minPrimeFactorCutoff: mode === "prime-semiprime" ? minFactorCutoff : 0,
        lang,
      }),
    [maxN, s, mode, minFactorCutoff, lang]
  );
  const mainWalk = useMemo(() => buildTipToTailWalk(oscillators), [oscillators]);
  const psDecomp = useMemo(
    () =>
      buildPrimeSemiprimeDecomposition(
        oscillators,
        mode === "prime-semiprime" ? minFactorCutoff : 0
      ),
    [oscillators, mode, minFactorCutoff]
  );

  // Experimental rotation laws walk (non-logarithmic or aligned/unit experiment)
  const experimentalWalk = useMemo(
    () =>
      isExperimentalLaw
        ? buildRotationLawWalk({
            law: rotationLaw,
            initialCondition,
            lengthMode,
            frameMode,
            countN: maxN,
            t: activeT,
            sigma: s.re,
            mirror: {
              continuousModel: continuousDynamics.continuousModel,
              grid: continuousDynamics.grid,
              resolution: continuousDynamics.resolution,
              movingChain: continuousDynamics.movingChain,
            },
          })
        : null,
    [
      isExperimentalLaw,
      rotationLaw,
      initialCondition,
      lengthMode,
      frameMode,
      maxN,
      activeT,
      s.re,
      continuousDynamics.continuousModel,
      continuousDynamics.grid,
      continuousDynamics.resolution,
      continuousDynamics.movingChain,
    ]
  );

  const displayedOscillators = experimentalWalk ? experimentalWalk.oscillators : oscillators;

  const maxOscAmp = useMemo(
    () => Math.max(1e-9, ...displayedOscillators.map((o) => o.amplitude)),
    [displayedOscillators]
  );

  const [catalog, setCatalog] = useState<readonly number[]>(KNOWN_ZEROS);
  const [failed, setFailed] = useState(false);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    let alive = true;
    loadHeights().then(v => { if (alive) setCatalog(v); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  // Delay expensive chart sampling while dragging through distant heights.
  const [previewIndex, preview] = useState<number | null>(null);
  useEffect(() => {
    if (previewIndex === null) return;
    const timer = window.setTimeout(() => {
      jumpToZeroEntry(entry(catalog,previewIndex));
      preview(null);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [previewIndex,catalog]);
  const current = nearest(catalog, s.im, includeConjugates);
  const activeZeroEntry = entry(catalog, current);
  const move = (dir: number) => {
    let k = current + dir;
    if (current<0 && k>=0) k++;
    else if (current>0 && k<=0) k--;
    if (!includeConjugates) k = Math.max(1,k);
    jumpToZeroEntry(entry(catalog, clamp(k, -catalog.length, catalog.length)));
  };
  const sliderMax = Math.abs(s.im)<=55 ? 55 : MAX_HEIGHT;

  const jumpToZeroEntry = useCallback(
    (entry: { signedIdx: number; gamma: number; label: string }) => {
      setIsAnimating(false);
      preview(null);
      const pt = { re: 0.5, im: entry.gamma };
      setSelectedPoint(pt);
      fitInputToPoint(pt, 1.4, 2.2);
    },
    [setSelectedPoint, fitInputToPoint]
  );

  const handleZeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = zeroQuery.trim();
    if (!q) return;
    setInvalid(false);
    const idxMatch = q.match(/^#?(-?\d+)$/);
    if (idxMatch) {
      const n = parseInt(idxMatch[1], 10);
      if (n !== 0 && Math.abs(n) <= catalog.length) {
        const gamma = Math.sign(n) * catalog[Math.abs(n)-1];
        if (n < 0) setIncludeConjugates(true);
        jumpToZeroEntry({ signedIdx: n, gamma, label: n > 0 ? `ρ${n}` : `ρ̄${-n}` });
        return;
      }
    }
    if (idxMatch || q.startsWith("#")) return setInvalid(true);
    const tNum = Number(q.replace(",", "."));
    if (!Number.isFinite(tNum) || Math.abs(tNum)>MAX_HEIGHT) return setInvalid(true);
    if (Number.isFinite(tNum)) {
      setIsAnimating(false);
      if (tNum < 0) setIncludeConjugates(true);
      const pt = { re: 0.5, im: clamp(tNum, -MAX_HEIGHT, MAX_HEIGHT) };
      setSelectedPoint(pt);
      fitInputToPoint(pt, 1.5, 2.4);
    }
  };

  // Guided Trail (3 Stops — click or keyboard!)
  const applyTrailStop = useCallback(
    (stop: 1 | 2 | 3) => {
      setIsAnimating(false);
      setActiveTrailStop(stop);
      if (stop === 1) {
        setMode("dirichlet");
        setMaxN(30);
        const pt = { re: 2.0, im: 0 };
        setSelectedPoint(pt);
        fitInputToPoint(pt, 1.8, 2.2);
        if (isMobile) setMobileTab("output");
      } else if (stop === 2) {
        setMode("zeta");
        setMaxN(36);
        setShowSpiralOverlay(true);
        const pt = { re: 0.5, im: KNOWN_ZEROS[0] };
        setSelectedPoint(pt);
        fitInputToPoint(pt, 1.4, 2.2);
        if (isMobile) setMobileTab("output");
      } else {
        setMode("zeta");
        setPhasesSelectedN(12);
        if (maxN < 24) setMaxN(30);
        if (Math.abs(s.im) < 1e-6) {
          const pt = { re: 0.5, im: KNOWN_ZEROS[0] };
          setSelectedPoint(pt);
          fitInputToPoint(pt, 1.4, 2.2);
        }
        if (isMobile) {
          setMobileTab("factors");
        } else {
          window.setTimeout(() => {
            factorPanelRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "nearest" });
          }, 40);
        }
      }
    },
    [setSelectedPoint, fitInputToPoint, setPhasesSelectedN, maxN, s.im, isMobile, prefersReducedMotion]
  );

  // Draggable vertical splitter between Input & Output planes on desktop
  const startSplitterDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const onMove = (ev: PointerEvent) => {
      const ratio = clamp((ev.clientX - rect.left) / Math.max(1, rect.width), 0.28, 0.72);
      setSplitRatio(ratio);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  // Critical line chart synchronized with input plane
  const inputViewport = useMemo(
    () => getCameraViewport(inputCamera, inputMetrics),
    [inputCamera, inputMetrics]
  );

  const chartCenter = Math.round(s.im/8)*8;
  const criticalLineSeries = useMemo(() => {
    const mid = chartCenter;
    const span = critExpanded ? 44 : 26;
    const tMin = Math.max(-MAX_HEIGHT, mid - 0.5 * span);
    const tMax = Math.min(MAX_HEIGHT, mid + 0.5 * span);
    const steps = Math.abs(mid)>1000 ? 160 : 320;
    const ts: number[] = [];
    const absPos: (number | null)[] = [];
    const absNeg: (number | null)[] = [];
    const hzVals: (number | null)[] = [];
    const reVals: (number | null)[] = [];
    const imVals: (number | null)[] = [];

    for (let i = 0; i <= steps; i++) {
      const tv = tMin + ((tMax - tMin) * i) / steps;
      ts.push(tv);
      const [zr, zi] = zetaRaw(0.5, tv);
      const mag = Math.hypot(zr, zi);
      const safeMag = Number.isFinite(mag) && mag < 20 ? mag : null;
      absPos.push(safeMag);
      absNeg.push(safeMag !== null ? -safeMag : null);
      reVals.push(Number.isFinite(zr) && Math.abs(zr) < 20 ? zr : null);
      imVals.push(Number.isFinite(zi) && Math.abs(zi) < 20 ? zi : null);
      const th = thetaRS(tv);
      const hz = Math.cos(th) * zr - Math.sin(th) * zi;
      hzVals.push(Number.isFinite(hz) && Math.abs(hz) < 20 ? hz : null);
    }

    const series: ChartSeries[] = [];
    if (traceAbs) {
      series.push(
        { id: "abs-p", label: "+|ζ(½+it)|", color: "#38bdf8", xs: ts, ys: absPos, lineWidth: 1.5 },
        { id: "abs-m", label: "−|ζ(½+it)|", color: "#38bdf8", xs: ts, ys: absNeg, lineWidth: 1.1, opacity: 0.5 }
      );
    }
    if (traceHardyZ) {
      series.push({ id: "hz", label: "Hardy Z(t)", color: "#2dd4bf", xs: ts, ys: hzVals, lineWidth: 1.8 });
    }
    if (traceReIm) {
      series.push(
        { id: "re", label: "Re ζ", color: "#fb7185", xs: ts, ys: reVals, lineWidth: 1.3 },
        { id: "im", label: "Im ζ", color: "#a78bfa", xs: ts, ys: imVals, lineWidth: 1.3 }
      );
    }
    const zeros = windowZeros(catalog,tMin,tMax).map(z=>z.gamma);
    if (zeros.length > 0) {
      series.push({
        id: "z-pts",
        label: "Zeros ρₙ",
        color: "#38bdf8",
        xs: zeros,
        ys: zeros.map(() => 0),
        mode: "markers",
        markerRadius: 4.2,
      });
    }
    if (traceGram) {
      const grams = findGramPointsInRange(tMin, tMax);
      if (grams.length > 0) {
        series.push({
          id: "g-pts",
          label: "Gram",
          color: "#fbbf24",
          xs: grams.map((g) => g.t),
          ys: grams.map((g) => (traceHardyZ ? hardyZ(g.t) : 0)),
          mode: "markers",
          markerShape: "diamond",
          markerRadius: 4,
        });
      }
    }
    return series;
  }, [chartCenter, catalog, critExpanded, traceAbs, traceHardyZ, traceReIm, traceGram]);

  const inputShading = useMemo(
    () => ({
      colorStyle: "wegert" as const,
      modContours: true,
      phaseRays: true,
      reliefLighting: false,
      contrast: 0.95,
    }),
    []
  );

  const inputOverlays = useMemo(
    () => ({
      strip: true,
      zeros: true,
      trivial: true,
      gram: false,
      grid: true,
    }),
    []
  );

  // Update footer telemetry cleanly (never show ζ/DLMF tags during experimental laws!)
  useEffect(() => {
    setComputeMetrics({
      taskName: lang === "pt" ? "Fases Aritméticas" : "Arithmetic Phases",
      status: "ready",
      elapsedMs: 0,
      resolution: `N=${experimentalWalk ? experimentalWalk.activeCount : maxN}`,
      workersUsed: Math.min(Math.max(navigator.hardwareConcurrency || 4, 2), 8),
      sampleCount: experimentalWalk ? experimentalWalk.activeCount : maxN,
      method: isExperimentalLaw
        ? `${lang === "pt" ? "Lei experimental" : "Experimental law"}: ${rotationLaw} (${initialCondition})`
        : `Mode: ${mode} (${analytic.evaluationMethod})`,
      precisionNote: isExperimentalLaw
        ? lang === "pt"
          ? "Experimento geométrico (não é ζ)"
          : "Geometric experiment (not ζ)"
        : analytic.remainderBoundCertified
        ? "DLMF §25.2.9 + Float64"
        : "Functional Eq. + Float64",
    });
  }, [
    maxN,
    mode,
    isExperimentalLaw,
    rotationLaw,
    initialCondition,
    experimentalWalk,
    analytic.evaluationMethod,
    analytic.remainderBoundCertified,
    lang,
    setComputeMetrics,
  ]);

  const showNonZetaTransitionBanner =
    returnOrigin &&
    returnOrigin.fromEnv === "observatory" &&
    returnOrigin.activeFunction !== "zeta" &&
    !acknowledgedNonZeta;

  const inputPane = (
    <div className="flex flex-col gap-2 min-w-0">
      {/* Zero Sequence Navigator + Input Plane View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              move(-1);
            }}
            className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-400 cursor-pointer"
            title={lang === "pt" ? "Zero anterior" : "Previous zero"}
          >
            ←
          </button>
          <span className="px-2 py-1 rounded bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 font-semibold tabular-nums">
            {activeZeroEntry.label} ({activeZeroEntry.gamma.toFixed(3)}i)
          </span>
          <button
            type="button"
            onClick={() => {
              move(1);
            }}
            className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-cyan-400 cursor-pointer"
            title={lang === "pt" ? "Próximo zero" : "Next zero"}
          >
            →
          </button>
        </div>

        <form onSubmit={handleZeroSearchSubmit} className="flex items-center gap-1">
          <input
            type="text"
            value={zeroQuery}
            onChange={(e) => { setInvalid(false); setZeroQuery(e.target.value); }}
            placeholder={lang === "pt" ? "#k ou t..." : "#k or t..."}
            aria-label={lang === "pt" ? "Buscar zero por índice ou altura" : "Search zero by index or height"}
            className="w-24 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] text-slate-200 outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-cyan-300 hover:border-cyan-400 cursor-pointer"
          >
            {lang === "pt" ? "Ir" : "Go"}
          </button>
          <span className="text-slate-400">#1–{catalog.length}</span>
        </form>
        {failed && <span role="alert">{lang==="pt"?"Falha ao carregar catálogo extra":"Extra catalog failed to load"}</span>}
        {invalid && <span role="alert">{lang==="pt"?"Índice ou altura inválida":"Invalid index or height"}</span>}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIncludeConjugates((v) => !v)}
            aria-pressed={includeConjugates}
            className={`px-2 py-1 rounded border cursor-pointer transition ${
              includeConjugates
                ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            ±γ
          </button>
          <div className="flex items-center p-0.5 rounded bg-slate-950 border border-slate-800">
            <button
              type="button"
              onClick={() => setInputViewMode("sequence")}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                inputViewMode === "sequence"
                  ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {lang === "pt" ? "Sequência" : "Sequence"}
            </button>
            <button
              type="button"
              onClick={() => {
                setInputViewMode("conformal");
                fitInputToPoint(s, 1.5, 2.4);
              }}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                inputViewMode === "conformal"
                  ? "bg-teal-500/20 text-teal-300 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {lang === "pt" ? "Explorar · 1:1" : "Explore · 1:1"}
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs font-mono">
        <button type="button" className="rounded bg-slate-800 px-2 py-1" onClick={()=>move(-50)}>−50</button>
        <label className="flex flex-1 min-w-0 items-center gap-2">
          <span className="text-cyan-300">{lang==="pt"?"Catálogo":"Catalog"}</span>
          <input type="range" min={1} max={catalog.length} value={Math.abs(previewIndex ?? current)} step={1}
            className="min-w-0 flex-1 accent-cyan-400"
            onChange={e=>preview(Math.sign(current)*Number(e.target.value))}/>
          {previewIndex !== null && <span>#{previewIndex}</span>}
        </label>
        <button type="button" className="rounded bg-slate-800 px-2 py-1" onClick={()=>move(50)}>+50</button>
      </div>
      {/* Input Plane Stage: Scientific Sequence Plane (default, matching Prime Research Lab) OR Conformal 1:1 Wegert Explorer */}
      {inputViewMode === "sequence" ? (
        <PhaseInputPlane
          catalog={catalog}
          lang={lang}
          selectedPoint={s}
          pinnedPoints={pinnedPoints}
          includeConjugates={includeConjugates}
          chartHoverT={chartHoverT}
          onSelectPoint={(pt) => {
            preview(null);
            setIsAnimating(false);
            setSelectedPoint(pt);
          }}
          onPinPoint={(pt) => pinPoint(pt)}
          onOpenConformalAtPoint={(pt) => {
            setIsAnimating(false);
            setSelectedPoint(pt);
            setInputViewMode("conformal");
            fitInputToPoint(pt, 1.4, 2.2);
          }}
          heightClass="h-[clamp(380px,52vh,540px)]"
        />
      ) : (
        <div className="flex gap-2 items-stretch min-w-0">
          <div className="flex-1 min-w-0">
            <DomainCanvas2D
              phaseCatalog={catalog}
              functionId={mode === "eta" ? "eta" : "zeta"}
              camera={inputCamera}
              onCameraChange={updateInputCamera}
              onMetricsChange={setInputMetrics}
              onResetView={() => {
                const pt = { re: 0.5, im: KNOWN_ZEROS[0] };
                setSelectedPoint(pt);
                fitInputToPoint(pt, 1.5, 2.4);
              }}
              onFitSelection={() => fitInputToPoint(s, 1.5, 2.4)}
              canGoBackView={inputHistory.index > 0}
              canGoForwardView={inputHistory.index < inputHistory.stack.length - 1}
              onGoBackView={() => {
                setInputHistory((prev) => {
                  if (prev.index <= 0) return prev;
                  const nextIdx = prev.index - 1;
                  setInputCamera(prev.stack[nextIdx]);
                  return { ...prev, index: nextIdx };
                });
              }}
              onGoForwardView={() => {
                setInputHistory((prev) => {
                  if (prev.index >= prev.stack.length - 1) return prev;
                  const nextIdx = prev.index + 1;
                  setInputCamera(prev.stack[nextIdx]);
                  return { ...prev, index: nextIdx };
                });
              }}
              showCalibrationCircle={showCalibCircle}
              onToggleCalibrationCircle={() => setShowCalibCircle((v) => !v)}
              showMirror={false}
              shading={inputShading}
              resolution={Math.abs(s.im)>1000 ? 96 : 280}
              overlays={inputOverlays}
              selectedPoint={s}
              onSelectPoint={(pt) => {
                setIsAnimating(false);
                setSelectedPoint(pt);
              }}
              onPinPoint={(pt) => pinPoint(pt)}
              pinnedPoints={pinnedPoints}
              chartHoverT={chartHoverT}
              lang={lang}
              heightClass="h-[clamp(380px,52vh,540px)]"
              showRemovableEtaMarkers
            />
          </div>

          {!isMobile && (
            <ZeroPanoramaStrip
              phaseCatalog={catalog}
              lang={lang}
              camera={inputCamera}
              detailedViewport={inputViewport}
              selectedPoint={s}
              pinnedPoints={pinnedPoints}
              onCameraChange={(next, push) => updateInputCamera(next, { pushHistory: push })}
              onSelectPoint={(pt) => {
                setIsAnimating(false);
                setSelectedPoint(pt);
              }}
              onJumpToPoint={(pt) => fitInputToPoint(pt, 1.4, 2.2)}
              showRemovableEta
              className="h-[clamp(380px,52vh,540px)]"
            />
          )}
        </div>
      )}

      {/* Explicit symbol + color legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono text-slate-400">
        <span className="inline-flex items-center gap-1">
          <span className="text-sky-400">●</span>
          {lang === "pt" ? `Zeros ρ₁…ρ${catalog.length} na reta crítica` : `Zeros ρ₁…ρ${catalog.length} on critical line`}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-rose-400">◎</span>
          {lang === "pt" ? "Polo simples s = 1" : "Simple pole s = 1"}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-amber-400">○</span>
          {lang === "pt"
            ? "Sing. removíveis 1 + i·2πk/ln 2 (não são zeros de ζ)"
            : "Removable 1 + i·2πk/ln 2 (NOT zeros of ζ)"}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="text-violet-400">○</span>
          {lang === "pt" ? "Triviais (−2n)" : "Trivial (−2n)"}
        </span>
      </div>
    </div>
  );

  const activeLawLabel = useMemo(() => {
    const found = ROTATION_LAW_OPTIONS.find((o) => o.id === rotationLaw);
    return found ? (lang === "pt" ? found.pt : found.en) : rotationLaw;
  }, [rotationLaw, lang]);

  const outputPane = (
    <PhaseWalkCanvas
      lang={lang}
      mode={mode}
      maxN={experimentalWalk ? experimentalWalk.activeCount : maxN}
      activeN={activeN}
      isAnimating={isAnimating}
      analytic={analytic}
      spiral={spiral}
      walkVertices={experimentalWalk ? experimentalWalk.vertices : mainWalk.vertices}
      walkResultant={experimentalWalk ? experimentalWalk.resultant : mainWalk.resultant}
      psDecomp={psDecomp}
      showSpiralOverlay={showSpiralOverlay}
      onToggleSpiralOverlay={() => setShowSpiralOverlay((v) => !v)}
      showRawDifference={showRawDifference}
      onSelectN={(nVal) => setPhasesSelectedN(nVal)}
      heightClass="h-[clamp(380px,52vh,540px)]"
      isExperimentalLaw={isExperimentalLaw}
      experimentalLabel={
        lang === "pt"
          ? `Experimento geométrico · ${activeLawLabel.split(" · ")[0]}`
          : `Geometric experiment · ${activeLawLabel.split(" · ")[0]}`
      }
    />
  );

  const controlsStrip = (
    <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-2.5">
      {/* Rotation Law & Initial Condition Experiment Controls */}
      <div className="flex flex-wrap items-center gap-2 pb-2.5 border-b border-slate-800/80 text-xs">
        <div className="inline-flex items-center gap-1.5 text-slate-400">
          <label htmlFor="phase-rotation-law-select" className="font-mono text-[11px] cursor-pointer">
            {lang === "pt" ? "Lei de rotação" : "Rotation law"}
          </label>
          <select
            id="phase-rotation-law-select"
            aria-label={lang === "pt" ? "Lei de rotação" : "Rotation law"}
            value={rotationLaw}
            onChange={(e) => handleRotationLawChange(e.target.value as PhaseRotationLaw)}
            style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
            className="rounded-md border border-slate-600 px-2 py-1 font-mono text-[11px] text-slate-100 cursor-pointer focus:border-cyan-400 focus:outline-none"
          >
            {ROTATION_LAW_OPTIONS.map((opt) => (
              <option
                key={opt.id}
                value={opt.id}
                style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
              >
                {lang === "pt" ? opt.pt : opt.en}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 text-slate-400">
          <label htmlFor="phase-initial-cond-select" className="font-mono text-[11px] cursor-pointer">
            {lang === "pt" ? "Condição inicial" : "Initial condition"}
          </label>
          <select
            id="phase-initial-cond-select"
            aria-label={lang === "pt" ? "Condição inicial" : "Initial condition"}
            value={initialCondition}
            onChange={(e) => {
              const nextCond = e.target.value as PhaseInitialCondition;
              setInitialCondition(nextCond);
              if (nextCond === "aligned_zero" && rotationLaw === "logarithmic") {
                setLengthMode("unit");
              }
            }}
            style={{ backgroundColor: "#090f1a", color: "#f1f5f9" }}
            className="rounded-md border border-slate-600 px-2 py-1 font-mono text-[11px] text-slate-100 cursor-pointer focus:border-cyan-400 focus:outline-none"
          >
            {INITIAL_COND_OPTIONS.map((opt) => (
              <option
                key={opt.id}
                value={opt.id}
                style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
              >
                {lang === "pt" ? opt.pt : opt.en}
              </option>
            ))}
          </select>
        </div>

        {/* Unit length vs Dirichlet weight a^{-σ} */}
        <div className="inline-flex items-center p-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[10.5px]">
          <button
            type="button"
            onClick={() => setLengthMode("unit")}
            className={`px-2 py-0.5 rounded cursor-pointer transition ${
              lengthMode === "unit"
                ? "bg-teal-500/20 text-teal-200 font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {lang === "pt" ? "Unitário (1)" : "Unit (1)"}
          </button>
          <button
            type="button"
            onClick={() => setLengthMode("dirichlet_weight")}
            className={`px-2 py-0.5 rounded cursor-pointer transition ${
              lengthMode === "dirichlet_weight"
                ? "bg-cyan-500/20 text-cyan-200 font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            a⁻σ
          </button>
        </div>

        {/* Fixed vs Accumulated reference frame (when applicable) */}
        {(rotationLaw === "harmonic_individual" ||
          rotationLaw === "harmonic_accumulated" ||
          rotationLaw === "mirror_continuous") && (
          <div className="inline-flex items-center p-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[10.5px]">
            <button
              type="button"
              onClick={() => setFrameMode("fixed")}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                frameMode === "fixed"
                  ? "bg-amber-500/20 text-amber-200 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {lang === "pt" ? "Ref. fixo" : "Fixed frame"}
            </button>
            <button
              type="button"
              onClick={() => setFrameMode("accumulated")}
              className={`px-2 py-0.5 rounded cursor-pointer transition ${
                frameMode === "accumulated"
                  ? "bg-amber-500/20 text-amber-200 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {lang === "pt" ? "Ref. acumulado" : "Accumulated"}
            </button>
          </div>
        )}

        {/* Optional Sync with Continuous Dynamics */}
        <label className="inline-flex items-center gap-1.5 ml-auto font-mono text-[11px] text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            className="accent-cyan-400"
            checked={syncContinuous}
            onChange={(e) => {
              const checked = e.target.checked;
              setSyncContinuous(checked);
              if (checked) {
                setSelectedPoint({ re: s.re, im: continuousDynamics.x });
              }
            }}
          />
          <span>
            {lang === "pt"
              ? `Sincronizar Dinâmica Contínua (x=${continuousDynamics.x.toFixed(2)})`
              : `Sync Continuous Dynamics (x=${continuousDynamics.x.toFixed(2)})`}
          </span>
        </label>
      </div>

      {/* Sliders + Exact numeric inputs */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.75fr)_auto] gap-3 items-end font-mono text-xs tabular-nums">
        <label className="space-y-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>σ = Re(s)</span>
            <input
              type="number"
              step="0.01"
              value={Number(s.re.toFixed(4))}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v)) {
                  setIsAnimating(false);
                  setSelectedPoint({ re: clamp(v, -12, 12), im: s.im });
                }
              }}
              className="w-20 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-right text-cyan-300 outline-none"
            />
          </div>
          <input
            type="range"
            aria-label="sigma"
            min={-2.5}
            max={3.0}
            step={0.01}
            value={clamp(s.re, -2.5, 3.0)}
            onChange={(e) => {
              setIsAnimating(false);
              setSelectedPoint({ re: parseFloat(e.target.value), im: s.im });
            }}
            className="w-full accent-cyan-400"
          />
        </label>

        <label className="space-y-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>{syncContinuous ? "t = x (Din. Contínua)" : "t = Im(s)"}</span>
            <input
              type="number"
              step="0.05"
              value={Number(activeT.toFixed(6))}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v)) {
                  setIsAnimating(false);
                  setTimeValue(v);
                }
              }}
              className="w-24 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-right text-teal-300 outline-none"
            />
          </div>
          <input
            type="range"
            aria-label="imaginary t"
            min={syncContinuous ? 1 : includeConjugates || activeT < 0 ? -sliderMax : 0}
            max={syncContinuous ? Math.max(55, Math.min(CONTINUOUS_MAX_TIME, Math.ceil(activeT + 10))) : sliderMax}
            step={0.01}
            value={clamp(
              activeT,
              syncContinuous ? 1 : includeConjugates || activeT < 0 ? -sliderMax : 0,
              syncContinuous ? CONTINUOUS_MAX_TIME : sliderMax
            )}
            onChange={(e) => {
              setIsAnimating(false);
              setTimeValue(parseFloat(e.target.value));
            }}
            className="w-full accent-teal-400"
          />
        </label>

        <label className="space-y-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              {isExperimentalLaw
                ? lang === "pt"
                  ? "Vetores N"
                  : "Vectors N"
                : lang === "pt"
                ? "Termos N"
                : "Terms N"}
            </span>
            <strong className="text-slate-100">{maxN}</strong>
          </div>
          <input
            type="range"
            aria-label="oscillators N"
            min={isExperimentalLaw ? 1 : 12}
            max={80}
            step={1}
            value={maxN}
            onChange={(e) => setMaxN(parseInt(e.target.value, 10))}
            className="w-full accent-cyan-400"
          />
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetTimeZero}
            className="px-2 py-1 rounded border bg-slate-900 text-teal-300 border-slate-800 hover:border-teal-400 text-[11px] cursor-pointer transition"
            title={lang === "pt" ? "Retornar a t = 0" : "Return to t = 0"}
          >
            t = 0
          </button>
          <button
            type="button"
            onClick={() => setSelectedPoint({ re: 0.5, im: s.im })}
            className={`px-2 py-1 rounded border text-[11px] cursor-pointer transition ${
              Math.abs(s.re - 0.5) < 1e-4
                ? "bg-teal-500/20 text-teal-300 border-teal-500/40 font-semibold"
                : "bg-slate-900 text-slate-300 border-slate-800 hover:border-cyan-400"
            }`}
          >
            σ = ½
          </button>
          <button
            type="button"
            disabled={prefersReducedMotion}
            onClick={() => setIsAnimating((v) => !v)}
            aria-pressed={isAnimating}
            title={
              prefersReducedMotion
                ? lang === "pt"
                  ? "Animação desativada por prefers-reduced-motion"
                  : "Animation disabled by prefers-reduced-motion"
                : undefined
            }
            className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer transition disabled:opacity-40 ${
              isAnimating
                ? "bg-amber-500/20 text-amber-300 border-amber-500/45 font-semibold"
                : "bg-slate-900 text-slate-300 border-slate-800 hover:border-cyan-400"
            }`}
          >
            {isAnimating
              ? lang === "pt"
                ? "⏸ Pausar t"
                : "⏸ Pause t"
              : lang === "pt"
              ? "▶ Animar t"
              : "▶ Animate t"}
          </button>
          <select
            aria-label={lang === "pt" ? "Velocidade da animação" : "Animation speed"}
            value={animSpeed}
            onChange={(e) => setAnimSpeed(Number(e.target.value))}
            style={{ backgroundColor: "#090f1a", color: "#cbd5e1" }}
            className="rounded border border-slate-800 px-1.5 py-1 text-[11px] cursor-pointer"
          >
            {ANIM_SPEED_OPTIONS.map((sp) => (
              <option
                key={sp}
                value={sp}
                style={{ backgroundColor: "#0b1220", color: "#f1f5f9" }}
              >
                {sp}×
              </option>
            ))}
          </select>

          {mode === "prime-semiprime" && (
            <>
              <label className="flex items-center gap-1 text-[10.5px] text-slate-400 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5">
                <span>P⁻(n) &gt;</span>
                <select
                  aria-label={lang === "pt" ? "Corte por menor fator primo" : "Least prime factor cutoff"}
                  value={minFactorCutoff}
                  onChange={(e) => setMinFactorCutoff(parseInt(e.target.value, 10))}
                  className="bg-transparent text-amber-300 outline-none cursor-pointer"
                >
                  <option value={0} className="bg-slate-950">
                    {lang === "pt" ? "0 (sem corte)" : "0 (no cutoff)"}
                  </option>
                  <option value={2} className="bg-slate-950">2</option>
                  <option value={3} className="bg-slate-950">3</option>
                  <option value={5} className="bg-slate-950">5</option>
                  <option value={7} className="bg-slate-950">7</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => setShowRawDifference((v) => !v)}
                className={`px-2 py-1 rounded border text-[10.5px] cursor-pointer ${
                  showRawDifference
                    ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                    : "bg-slate-900 text-slate-400 border-slate-800"
                }`}
              >
                S_P − S_B
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notable point presets */}
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
        <span className="text-slate-500">{lang === "pt" ? "Pontos:" : "Points:"}</span>
        {(
          [
            { id: "s2", label: "s = 2 (π²/6)", re: 2, im: 0, m: "dirichlet" as const },
            { id: "r1", label: "ρ₁ (½+14.135i)", re: 0.5, im: KNOWN_ZEROS[0], m: "zeta" as const },
            { id: "r2", label: "ρ₂ (½+21.022i)", re: 0.5, im: KNOWN_ZEROS[1], m: "zeta" as const },
            { id: "pole", label: lang === "pt" ? "Polo s = 1" : "Pole s = 1", re: 1, im: 0, m: "zeta" as const },
            {
              id: "rem",
              label: lang === "pt" ? "Sing. removível 1+9.065i" : "Removable 1+9.065i",
              re: 1,
              im: REMOVABLE_PERIOD_T,
              m: "eta" as const,
            },
            { id: "neg1", label: "s = −1 (−1/12)", re: -1, im: 0, m: "zeta" as const },
            { id: "con", label: "1.35 + 14.135i (k<1)", re: 1.35, im: KNOWN_ZEROS[0], m: "zeta" as const },
            { id: "b1", label: "1 + 14.135i (k=1)", re: 1.0, im: KNOWN_ZEROS[0], m: "zeta" as const },
          ] as const
        ).map((pr) => (
          <button
            key={pr.id}
            type="button"
            onClick={() => {
              setIsAnimating(false);
              const pt = { re: pr.re, im: pr.im };
              setSelectedPoint(pt);
              fitInputToPoint(pt, 1.5, 2.3);
              if (pr.id === "pole" || pr.id === "rem" || pr.id === "neg1") {
                setMode(pr.m);
              }
            }}
            className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 hover:border-cyan-500/50 text-slate-300 cursor-pointer transition"
          >
            {pr.label}
          </button>
        ))}
      </div>
    </div>
  );

  const oscillatorsStrip = (
    <section
      data-testid="oscillator-grid-panel"
      className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 font-mono">
            {lang === "pt"
              ? `Osciladores Individuais (${displayedOscillators.length} ativos)`
              : `Individual Oscillators (${displayedOscillators.length} active)`}
          </h3>
          {!isExperimentalLaw && mode === "prime-semiprime" && minFactorCutoff > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-mono">
              {lang === "pt"
                ? `Corte ativo: menor fator P⁻(n) > ${minFactorCutoff}`
                : `Active cutoff: smallest factor P⁻(n) > ${minFactorCutoff}`}
            </span>
          )}
        </div>
        <span className="text-[10.5px] font-mono text-slate-400">
          {isExperimentalLaw
            ? lang === "pt"
              ? "Lei experimental ativa · ângulo φ e velocidade angular ω da lei escolhida"
              : "Active experimental law · angle φ and angular speed ω from selected law"
            : lang === "pt"
            ? "Módulo n⁻σ · fase −t ln n mod 2π · velocidade angular −ln n · clique para destacar"
            : "Modulus n⁻σ · phase −t ln n mod 2π · angular velocity −ln n · click to highlight"}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-1.5">
        {displayedOscillators.map((osc) => {
          const isSel = osc.n === activeN;
          const col = KIND_COLOR[osc.kind];
          const dialR = 18;
          const scaledLen = clamp((osc.amplitude / maxOscAmp) * dialR, 4, dialR);
          const px = 24 + scaledLen * Math.cos(osc.effectivePhase);
          const py = 24 - scaledLen * Math.sin(osc.effectivePhase);
          const rawPx = 24 + scaledLen * Math.cos(osc.wrappedPhase);
          const rawPy = 24 - scaledLen * Math.sin(osc.wrappedPhase);

          return (
            <button
              key={osc.n}
              type="button"
              onClick={() => setPhasesSelectedN(osc.n)}
              aria-pressed={isSel}
              className={`flex flex-col items-center p-1.5 rounded-md border text-left cursor-pointer transition font-mono tabular-nums ${
                isSel
                  ? "bg-slate-900 border-white ring-1 ring-cyan-400/70"
                  : "bg-slate-950/75 border-slate-800/80 hover:border-cyan-500/45"
              } ${!osc.activeInMode ? "opacity-35" : ""}`}
            >
              <div className="w-full flex items-center justify-between text-[10px]">
                <span className="font-bold" style={{ color: col }}>
                  n={osc.n}
                </span>
                <span className="text-slate-500 text-[9px]">
                  {osc.kind === "prime"
                    ? "P"
                    : osc.kind === "semiprime"
                    ? "B"
                    : osc.kind === "unit"
                    ? "1"
                    : `Ω${osc.omegaBig}`}
                </span>
              </div>

              <svg viewBox="0 0 48 48" className="w-11 h-11 block my-0.5" aria-hidden="true">
                <circle
                  cx={24}
                  cy={24}
                  r={dialR}
                  fill="rgba(8, 11, 18, 0.7)"
                  stroke={isSel ? "#ffffff" : "rgba(148, 163, 184, 0.25)"}
                  strokeWidth={isSel ? 1.4 : 1}
                />
                <line x1={6} y1={24} x2={42} y2={24} stroke="rgba(148, 163, 184, 0.14)" />
                <line x1={24} y1={6} x2={24} y2={42} stroke="rgba(148, 163, 184, 0.14)" />
                {osc.sign === -1 && (
                  <line
                    x1={24}
                    y1={24}
                    x2={rawPx}
                    y2={rawPy}
                    stroke="rgba(148, 163, 184, 0.4)"
                    strokeWidth={1}
                    strokeDasharray="2 2"
                  />
                )}
                <line
                  x1={24}
                  y1={24}
                  x2={px}
                  y2={py}
                  stroke={col}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
                <circle cx={px} cy={py} r={2.2} fill={col} />
              </svg>

              <div className="w-full text-[9px] text-center space-y-0.5 leading-tight">
                <div className="text-slate-200 truncate">{osc.factorizationLabel}</div>
                <div className="text-slate-400">
                  |·|={osc.amplitude >= 100 ? osc.amplitude.toExponential(1) : osc.amplitude.toFixed(2)}
                </div>
                <div className="text-slate-400">
                  φ={radToDeg(osc.phaseMod2Pi).toFixed(0)}° · ω={osc.angularVelocity.toFixed(2)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );

  const criticalLinePanel = (
    <section className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wide text-slate-200 font-mono">
          {lang === "pt" ? "Linha Crítica ζ(½ + it) & Hardy Z(t)" : "Critical Line ζ(½ + it) & Hardy Z(t)"}
        </h3>
        <div className="flex flex-wrap items-center gap-1 font-mono text-[10.5px]">
          <MiniToggle active={traceAbs} onClick={() => setTraceAbs((v) => !v)}>|ζ|</MiniToggle>
          <MiniToggle active={traceHardyZ} onClick={() => setTraceHardyZ((v) => !v)} tone="teal">
            Hardy Z(t)
          </MiniToggle>
          <MiniToggle active={traceReIm} onClick={() => setTraceReIm((v) => !v)}>Re/Im</MiniToggle>
          <MiniToggle active={traceGram} onClick={() => setTraceGram((v) => !v)} tone="amber">
            Gram
          </MiniToggle>
          <button
            type="button"
            onClick={() => setCritExpanded((v) => !v)}
            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-400 cursor-pointer"
          >
            {critExpanded
              ? lang === "pt"
                ? "Recolher"
                : "Collapse"
              : lang === "pt"
              ? "Expandir"
              : "Expand"}
          </button>
        </div>
      </div>

      <ScientificChart
        height={critExpanded ? 300 : 185}
        xLabel={
          lang === "pt"
            ? "t = Im(s) · Clique para escolher altura · Arraste faixa para navegar nos painéis"
            : "t = Im(s) · Click to pick height · Drag range to navigate panels"
        }
        yLabel="ζ(½+it)"
        series={criticalLineSeries}
        highlightX={s.im}
        onHoverX={setChartHoverT}
        onClickPoint={(tClicked) => {
          setIsAnimating(false);
          setSelectedPoint({ re: 0.5, im: tClicked });
        }}
        onDragRangeX={(tLo, tHi) => {
          setIsAnimating(false);
          const next = fitRegionConformal(
            { reMin: -0.8, reMax: 1.8, imMin: tLo, imMax: tHi },
            inputMetrics,
            1.05
          );
          updateInputCamera(next, { pushHistory: true });
          setSelectedPoint({ re: 0.5, im: 0.5 * (tLo + tHi) });
        }}
      />
    </section>
  );

  return (
    <div
      ref={rootRef}
      data-testid="arithmetic-phase-env"
      className="flex-1 overflow-y-auto overflow-x-hidden bg-[#080a10] text-slate-100"
    >
      <div className="max-w-[1680px] mx-auto p-3 space-y-3">
        {/* Return origin / Non-ζ explicit transition banner */}
        {returnOrigin && (
          <div className="px-3 py-2 rounded-lg bg-[#101624] border border-cyan-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={returnToOrigin}
                className="px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/45 text-cyan-200 font-mono font-semibold cursor-pointer"
              >
                ←{" "}
                {returnOrigin.fromEnv === "observatory"
                  ? lang === "pt"
                    ? `Voltar ao Observatory (${FUNCTION_REGISTRY[returnOrigin.activeFunction].symbol})`
                    : `Back to Observatory (${FUNCTION_REGISTRY[returnOrigin.activeFunction].symbol})`
                  : lang === "pt"
                  ? `Voltar à Geometria (n = ${returnOrigin.selectedNatural})`
                  : `Back to Geometry (n = ${returnOrigin.selectedNatural})`}
              </button>

              {showNonZetaTransitionBanner && (
                <div className="flex flex-wrap items-center gap-2 text-amber-200">
                  <span>
                    {lang === "pt"
                      ? `Função de origem: ${FUNCTION_REGISTRY[returnOrigin.activeFunction].symbol}. Este observatório analisa a série de Dirichlet e ζ(s) no mesmo ponto s.`
                      : `Origin function: ${FUNCTION_REGISTRY[returnOrigin.activeFunction].symbol}. This observatory analyzes the Dirichlet series and ζ(s) at the same point s.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAcknowledgedNonZeta(true)}
                    className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/45 text-amber-200 font-mono text-[11px] cursor-pointer"
                  >
                    {lang === "pt" ? "Continuar com ζ(s) neste s" : "Continue with ζ(s) at this s"}
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={clearReturnOrigin}
              className="text-slate-400 hover:text-slate-200 text-xs font-mono cursor-pointer"
              title={lang === "pt" ? "Dispensar barra de retorno" : "Dismiss return bar"}
            >
              ✕
            </button>
          </div>
        )}

        {/* Top Header: Title + Guided 3-Stop Trail + Desktop Focus Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#0e121c] border border-slate-800/90 rounded-lg px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-semibold text-white tracking-tight">
              {lang === "pt" ? "Observatório de Fases Aritméticas" : "Arithmetic Phase Observatory"}
            </h2>
            <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-teal-300 tabular-nums">
              s = {formatPhaseComplex(s, 4, lang)}
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10.5px] font-mono border ${
                analytic.singularity === "pole_s1"
                  ? "bg-rose-500/15 border-rose-500/45 text-rose-300"
                  : analytic.singularity === "removable_eta_singularity" ||
                    analytic.singularity === "near_pole_s1"
                  ? "bg-amber-500/15 border-amber-500/45 text-amber-300"
                  : "bg-slate-950 border-slate-700 text-slate-300"
              }`}
            >
              {analytic.singularity === "pole_s1"
                ? lang === "pt"
                  ? "Polo simples s = 1"
                  : "Simple pole s = 1"
                : analytic.singularity === "removable_eta_singularity"
                ? lang === "pt"
                  ? "Sing. removível do quociente de η"
                  : "Removable η-quotient singularity"
                : analytic.singularity === "near_pole_s1"
                ? lang === "pt"
                  ? "Vizinhança de s = 1 (ζ finita)"
                  : "Near s = 1 (finite ζ)"
                : lang === "pt"
                ? "Região regular"
                : "Regular region"}
            </span>
          </div>

          {/* Non-mandatory Guided Trail (3 Stops — click & keyboard!) */}
          <div
            role="navigation"
            aria-label={lang === "pt" ? "Trilha guiada opcional (3 paradas)" : "Optional guided trail (3 stops)"}
            className="flex flex-wrap items-center gap-1 font-mono text-[11px]"
          >
            <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">
              {lang === "pt" ? "Trilha:" : "Trail:"}
            </span>
            {(
              [
                [1, lang === "pt" ? "1. s = 2 vs π²/6" : "1. s = 2 vs π²/6"],
                [2, lang === "pt" ? "2. ρ₁ & correção" : "2. ρ₁ & correction"],
                [3, lang === "pt" ? "3. n = 12 & fases" : "3. n = 12 & phases"],
              ] as const
            ).map(([stop, lbl]) => (
              <button
                key={stop}
                type="button"
                aria-current={activeTrailStop === stop ? "step" : undefined}
                onClick={() => applyTrailStop(stop)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") {
                    e.preventDefault();
                    applyTrailStop(stop === 3 ? 1 : ((stop + 1) as 1 | 2 | 3));
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    applyTrailStop(stop === 1 ? 3 : ((stop - 1) as 1 | 2 | 3));
                  }
                }}
                className={`px-2 py-1 rounded border cursor-pointer transition ${
                  activeTrailStop === stop
                    ? "bg-teal-500/20 text-teal-200 border-teal-400/60 font-semibold"
                    : "bg-slate-950 text-slate-300 border-slate-800 hover:border-cyan-500/50"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Desktop Focus Layout Switcher */}
          {!isMobile && (
            <div className="flex items-center p-0.5 rounded-md bg-slate-950 border border-slate-800 font-mono text-[11px]">
              {(
                [
                  ["compare", lang === "pt" ? "Comparar" : "Compare"],
                  ["input", lang === "pt" ? "Foco na entrada" : "Focus input"],
                  ["output", lang === "pt" ? "Foco na soma" : "Focus sum"],
                ] as [DesktopFocusLayout, string][]
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFocusLayout(id)}
                  className={`px-2 py-0.5 rounded cursor-pointer transition ${
                    focusLayout === id
                      ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/35"
                      : "text-slate-400 hover:text-slate-200 border border-transparent"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Four Mathematical Modes + Always-Visible Active Formula & Resultant Meaning */}
        <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-2.5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5" role="tablist">
            {(Object.keys(MODE_INFO) as PhaseObservatoryMode[]).map((mKey) => {
              const info = MODE_INFO[mKey];
              const active = mode === mKey;
              return (
                <button
                  key={mKey}
                  type="button"
                  role="tab"
                  aria-selected={!isExperimentalLaw && active}
                  onClick={() => {
                    if (isExperimentalLaw) handleRotationLawChange("logarithmic");
                    setMode(mKey);
                  }}
                  className={`px-2.5 py-2 rounded-md border text-left cursor-pointer transition ${
                    !isExperimentalLaw && active
                      ? "bg-cyan-500/15 border-cyan-500/45 text-cyan-200"
                      : isExperimentalLaw
                      ? "bg-slate-950/45 border-slate-800/70 text-slate-500 hover:text-slate-200 hover:border-slate-700"
                      : "bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="text-xs font-semibold font-mono">
                    {lang === "pt" ? info.labelPt : info.labelEn}
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 line-clamp-1">
                    {lang === "pt" ? info.meaningPt : info.meaningEn}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active formula + convergence domain + resultant meaning */}
          {experimentalWalk ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-amber-950/25 border border-amber-500/35 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <MathView math={experimentalWalk.formulaLatex} className="text-amber-300 text-sm" />
                <span className="text-slate-200">
                  {lang === "pt" ? experimentalWalk.notePt : experimentalWalk.noteEn}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleRotationLawChange("logarithmic")}
                className="px-2 py-0.5 rounded font-mono text-[10.5px] bg-slate-900 border border-slate-700 hover:border-cyan-400 text-cyan-200 cursor-pointer"
              >
                {lang === "pt" ? "Voltar para lei logarítmica (ζ)" : "Back to logarithmic law (ζ)"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-slate-950/80 border border-slate-800/90 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <MathView math={MODE_INFO[mode].latex} className="text-cyan-300 text-sm" />
                <span className="text-slate-300">
                  {lang === "pt" ? MODE_INFO[mode].meaningPt : MODE_INFO[mode].meaningEn}
                </span>
              </div>
              {mode === "dirichlet" && (
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[10.5px] border ${
                    s.re > 1
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                      : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                  }`}
                >
                  {s.re > 1
                    ? lang === "pt"
                      ? "Convergência ordinária (Re > 1)"
                      : "Ordinary convergence (Re > 1)"
                    : lang === "pt"
                    ? "Fora de Re(s) > 1: S_N diverge (zero de ζ não anula S_N)"
                    : "Outside Re(s) > 1: S_N diverges (zero of ζ does not vanish S_N)"}
                </span>
              )}
              {mode === "eta" && (
                <span
                  className={`px-2 py-0.5 rounded font-mono text-[10.5px] border tabular-nums ${
                    s.re > 0
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                      : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                  }`}
                >
                  |1 − 2^(1−s)| = {formatSci(analytic.etaDenominatorAbs)}{" "}
                  {s.re > 0
                    ? lang === "pt"
                      ? "· Re(s) > 0 convergente"
                      : "· Re(s) > 0 convergent"
                    : lang === "pt"
                    ? "· Re(s) ≤ 0 fora da convergência ordinária"
                    : "· Re(s) ≤ 0 outside ordinary convergence"}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Controls Strip (collapsible on mobile) */}
        {isMobile ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setMobileControlsOpen((v) => !v)}
              className="w-full py-2 px-3 rounded-lg bg-[#0e121c] border border-slate-800 text-xs font-mono text-cyan-300 flex items-center justify-between cursor-pointer"
            >
              <span>
                {lang === "pt"
                  ? `Parâmetros · σ=${s.re.toFixed(2)}, t=${s.im.toFixed(2)}, N=${maxN}`
                  : `Parameters · σ=${s.re.toFixed(2)}, t=${s.im.toFixed(2)}, N=${maxN}`}
              </span>
              <span>{mobileControlsOpen ? "▲" : "▼"}</span>
            </button>
            {mobileControlsOpen && controlsStrip}
          </div>
        ) : (
          controlsStrip
        )}

        {pinnedLarge && (
          <div className="text-xs text-amber-200">
            {lang === "pt" ? "Camadas fixadas fora da soma parcial" : "Layers pinned outside partial sum"} · n = {pinnedLarge} · N = {maxN} ·{" "}
            <button className="underline cursor-pointer" onClick={() => setPinnedLarge(null)}>
              {lang === "pt" ? "Seguir a seleção" : "Follow selection"} (n = {activeN})
            </button>
          </div>
        )}
        <RelativePhases n={pinnedLarge ?? activeN}
          layer={returnOrigin?.selectedNatural === (pinnedLarge ?? activeN) ? returnOrigin?.layerA : undefined} />
        <PhaseGeometry t={s.im} pt={lang==="pt"}/>
        {/* Main Stage: Desktop Draggable Split Two-Plane Stage OR Mobile Synchronized Tabs */}
        {isMobile ? (
          <div className="space-y-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0e121c] border border-slate-800 overflow-x-auto font-mono text-[11px]">
              {(
                [
                  ["output", lang === "pt" ? "Soma w" : "Sum w"],
                  ["input", lang === "pt" ? "Entrada s" : "Input s"],
                  ["oscillators", lang === "pt" ? "Osciladores" : "Oscillators"],
                  ["critical", lang === "pt" ? "Linha Crítica" : "Critical Line"],
                  ["factors", `n = ${activeN}`],
                ] as [MobileTab, string][]
              ).map(([tab, lbl]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setMobileTab(tab)}
                  className={`px-2.5 py-1.5 rounded whitespace-nowrap cursor-pointer ${
                    mobileTab === tab
                      ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/35"
                      : "text-slate-400"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {mobileTab === "input" && (
              <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3">
                {inputPane}
              </div>
            )}
            {mobileTab === "output" && (
              <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3">
                {outputPane}
              </div>
            )}
            {mobileTab === "oscillators" && oscillatorsStrip}
            {mobileTab === "critical" && criticalLinePanel}
            {mobileTab === "factors" && (
              <FactorCompositionPanel
                lang={lang}
                s={s}
                activeN={activeN}
                maxN={maxN}
                onSelectN={setPhasesSelectedN}
                onOpenInArithmetic={sendNumberToArithmetic}
                onOpenInTrigonometry={(nVal) => {
                  setSelectedNatural(nVal);
                  setEnv("trigonometry");
                }}
              />
            )}
          </div>
        ) : (
          <div
            ref={splitContainerRef}
            className="flex items-stretch gap-0 bg-[#0e121c] border border-slate-800/90 rounded-lg p-3"
          >
            {focusLayout !== "output" && (
              <div
                style={{
                  width: focusLayout === "input" ? "100%" : `${(splitRatio * 100).toFixed(2)}%`,
                }}
                className="min-w-0 pr-1.5"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[11px] font-mono font-semibold tracking-wide text-slate-200">
                    {inputViewMode === "sequence"
                      ? lang === "pt"
                        ? "1. Plano Complexo de Entrada (s = σ + it)"
                        : "1. Complex Input Plane (s = σ + it)"
                      : lang === "pt"
                      ? "1. Plano Complexo de Entrada (s = σ + it · Câmera 1:1)"
                      : "1. Complex Input Plane (s = σ + it · 1:1 Camera)"}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {inputViewMode === "sequence"
                      ? lang === "pt"
                        ? "Arraste o ponto ou use as setas"
                        : "Drag point or use arrow keys"
                      : lang === "pt"
                      ? "Geometria conforme 1:1"
                      : "Conformal 1:1 geometry"}
                  </span>
                </div>
                {inputPane}
              </div>
            )}

            {focusLayout === "compare" && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={lang === "pt" ? "Divisor arrastável entre planos" : "Draggable plane splitter"}
                onPointerDown={startSplitterDrag}
                className="w-2.5 mx-0.5 flex items-center justify-center cursor-col-resize group shrink-0 select-none"
              >
                <div className="w-1 h-24 rounded-full bg-slate-700 group-hover:bg-cyan-400 transition" />
              </div>
            )}

            {focusLayout !== "input" && (
              <div
                style={{
                  width: focusLayout === "output" ? "100%" : `${((1 - splitRatio) * 100).toFixed(2)}%`,
                }}
                className="min-w-0 pl-1.5"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-[11px] font-mono font-semibold tracking-wide text-slate-200">
                    {lang === "pt"
                      ? "2. Soma Vetorial Encadeada & Espiral Assintótica"
                      : "2. Chained Vector Sum & Asymptotic Spiral"}
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">
                    {lang === "pt" ? "Escala isotrópica 1:1 independente" : "Independent isotropic 1:1 scale"}
                  </span>
                </div>
                {outputPane}
              </div>
            )}
          </div>
        )}

        {/* Tabular Telemetry Strip: Experimental Geometric Mode vs Classical ζ/η Analytic Telemetry */}
        {experimentalWalk ? (
          <>
            <div
              data-testid="experimental-law-telemetry"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono text-xs tabular-nums"
            >
              <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
                <div className="text-[10.5px] text-slate-400">
                  {lang === "pt" ? `Resultante P(t = ${activeT.toFixed(3)})` : `Resultant P(t = ${activeT.toFixed(3)})`}
                </div>
                <div className="text-sm font-semibold text-teal-300">
                  ({experimentalWalk.resultant.re.toFixed(5)}, {experimentalWalk.resultant.im.toFixed(5)})
                </div>
                <div className="text-[10px] text-slate-500">
                  |P(t)| = {experimentalWalk.magnitude.toFixed(5)} · |P(t)|² ={" "}
                  {(experimentalWalk.magnitude * experimentalWalk.magnitude).toFixed(4)}
                </div>
              </div>

              <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
                <div className="text-[10.5px] text-slate-400">
                  {lang === "pt" ? "Vetores & comprimento" : "Vectors & length"}
                </div>
                <div className="text-sm font-semibold text-cyan-300">
                  {experimentalWalk.activeCount} {lang === "pt" ? "vetores ativos" : "active vectors"}
                </div>
                <div className="text-[10px] text-slate-500">
                  {lengthMode === "unit"
                    ? lang === "pt"
                      ? "Comprimento unitário (1)"
                      : "Unit length (1)"
                    : `Peso a^(-σ), σ = ${s.re.toFixed(2)}`}
                </div>
              </div>

              <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
                <div className="text-[10.5px] text-slate-400">
                  {lang === "pt" ? "Configuração geométrica" : "Geometric configuration"}
                </div>
                <div className="text-xs font-semibold text-amber-300 truncate" title={activeLawLabel}>
                  {activeLawLabel.split(" · ")[0]}
                </div>
                <div className="text-[10px] text-slate-500">
                  {INITIAL_COND_OPTIONS.find((o) => o.id === initialCondition)?.[lang === "pt" ? "pt" : "en"]} ·{" "}
                  {frameMode === "accumulated"
                    ? lang === "pt"
                      ? "Ref. acumulado"
                      : "Accumulated frame"
                    : lang === "pt"
                    ? "Ref. fixo"
                    : "Fixed frame"}
                </div>
              </div>

              <div className="bg-[#0e121c] border border-amber-500/35 rounded-lg p-3 space-y-1">
                <div className="flex items-center justify-between gap-1 text-[10.5px] text-amber-300">
                  <span>{lang === "pt" ? "Estatuto científico" : "Scientific status"}</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] border bg-amber-500/15 border-amber-500/40 text-amber-200">
                    {lang === "pt" ? "Experimental" : "Experimental"}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-100">
                  {lang === "pt" ? "Não representa ζ(s)" : "Not a value of ζ(s)"}
                </div>
                <div className="text-[10px] text-slate-400">
                  {lang === "pt"
                    ? "Cotas analíticas de Dirichlet/E–M não se aplicam."
                    : "Dirichlet/E–M analytic bounds do not apply."}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono text-xs tabular-nums">
          <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
            <div className="text-[10.5px] text-slate-400">
              {mode === "prime-semiprime"
                ? `S_P(s) (Ω=1, ${psDecomp.primeCount})`
                : mode === "eta"
                ? `η_${maxN}(s) (${lang === "pt" ? "soma parcial" : "partial sum"})`
                : `S_${maxN}(s) (${lang === "pt" ? "soma finita" : "finite sum"})`}
            </div>
            <div className="text-sm font-semibold text-teal-300">
              {mode === "prime-semiprime"
                ? formatPhaseComplex(psDecomp.primeSum, 5, lang)
                : formatPhaseComplex(mainWalk.resultant, 5, lang)}
            </div>
            <div className="text-[10px] text-slate-500">
              |·| ={" "}
              {cAbs(mode === "prime-semiprime" ? psDecomp.primeSum : mainWalk.resultant).toFixed(5)}
              {mode === "dirichlet" && Math.abs(s.re - 2) < 1e-6 && Math.abs(s.im) < 1e-6 && (
                <span className="text-cyan-300">
                  {" "}
                  · π²/6 = {((Math.PI * Math.PI) / 6).toFixed(6)}
                </span>
              )}
            </div>
          </div>

          <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
            <div className="text-[10.5px] text-slate-400">
              {mode === "prime-semiprime"
                ? `S_B(s) (Ω=2, ${psDecomp.semiprimeCount}, ${psDecomp.primeSquareCount} p²)`
                : mode === "eta"
                ? "η(s) analítico"
                : lang === "pt"
                ? "ζ(s) analítico · correção E–M"
                : "Analytic ζ(s) · E–M correction"}
            </div>
            <div className="text-sm font-semibold text-rose-300">
              {mode === "prime-semiprime"
                ? formatPhaseComplex(psDecomp.semiprimeSum, 5, lang)
                : mode === "eta"
                ? formatPhaseComplex(analytic.eta, 5, lang)
                : formatPhaseComplex(analytic.zeta, 5, lang)}
            </div>
            <div className="text-[10px] text-slate-500">
              {mode === "prime-semiprime"
                ? `Δφ = ${radToDeg(psDecomp.relativePhaseRad).toFixed(1)}° · cos = ${psDecomp.coherenceCos.toFixed(3)}`
                : analytic.continuationBridge
                ? `${lang === "pt" ? "Ponte" : "Bridge"} |ζ − S_N| = ${formatSci(cAbs(analytic.continuationBridge))}`
                : analytic.singularity === "pole_s1"
                ? `H_${maxN} ≈ ${spiral.harmonicEstimateAtPole?.toFixed(4)}`
                : `|η| = ${cAbs(analytic.eta).toFixed(5)}`}
            </div>
          </div>

          <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
            <div className="flex items-center justify-between gap-1 text-[10.5px] text-slate-400">
              <span>
                {lang === "pt" ? "Cota de erro analítico" : "Analytic remainder bound"}
              </span>
              <span
                className={`px-1.5 py-0.2 rounded text-[9px] border ${
                  analytic.remainderBoundCertified
                    ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                    : "bg-amber-500/15 border-amber-500/35 text-amber-300"
                }`}
              >
                {analytic.remainderBoundCertified
                  ? lang === "pt"
                    ? "Certificada"
                    : "Certified"
                  : lang === "pt"
                  ? "Não certificada"
                  : "Uncertified"}
              </span>
            </div>
            <div className="text-sm font-semibold text-cyan-300">
              {analytic.remainderBoundCertified && analytic.analyticRemainderBound !== null
                ? `≤ ${formatSci(analytic.analyticRemainderBound)}`
                : lang === "pt"
                ? "Fora das hipóteses DLMF"
                : "Outside DLMF hypotheses"}
            </div>
            <div className="text-[10px] text-slate-500">
              Float64 ({lang === "pt" ? "heurística" : "heuristic"}): ~
              {formatSci(analytic.heuristicRoundingEstimate)}
            </div>
          </div>

          <div className="bg-[#0e121c] border border-slate-800/90 rounded-lg p-3 space-y-1">
            <div className="text-[10.5px] text-slate-400">
              {lang === "pt" ? "Espiral E–M (DLMF §25.2)" : "E–M Spiral (DLMF §25.2)"}
            </div>
            <div className="text-xs font-semibold text-amber-300 truncate" title={lang === "pt" ? spiral.regimeTitlePt : spiral.regimeTitleEn}>
              {spiral.theoreticalRadius !== null
                ? `R_th=${formatSci(spiral.theoreticalRadius)} · k=${formatSci(spiral.radialFactorPerTurn)}`
                : `H_${maxN} = ${spiral.partialSum.re.toFixed(4)}`}
            </div>
            <div className="text-[10px] text-slate-500">
              {spiral.deviation !== null
                ? `${lang === "pt" ? "Desvio" : "Dev."} ${formatSci(spiral.deviation)} (${spiral.deviationRatio?.toFixed(2)}·N⁻σ)`
                : lang === "pt"
                ? "Sem rotação / polo"
                : "No rotation / pole"}
            </div>
          </div>
        </div>

        {/* Diagnostic & QST-0009 Distinction Banner */}
        <div
          className={`px-3.5 py-2 rounded-lg border-l-2 bg-[#0e121c] border border-slate-800/90 text-xs text-slate-300 space-y-1 ${
            analytic.singularity === "pole_s1"
              ? "border-l-rose-400"
              : analytic.singularity === "removable_eta_singularity"
              ? "border-l-amber-400"
              : "border-l-cyan-400"
          }`}
        >
          <div>
            <strong className="text-slate-100">
              {lang === "pt" ? "Diagnóstico analítico" : "Analytic diagnostic"} ({analytic.evaluationMethod}):
            </strong>{" "}
            {lang === "pt" ? analytic.singularityNotePt : analytic.singularityNoteEn}{" "}
            <span className="text-slate-400">
              ({lang === "pt" ? analytic.remainderBoundHypothesisPt : analytic.remainderBoundHypothesisEn})
            </span>
          </div>
          {mode === "prime-semiprime" && (
            <div className="text-amber-300/90">
              <strong>{lang === "pt" ? "Distinção frente à QST-0009:" : "Distinction from QST-0009:"}</strong>{" "}
              {lang === "pt"
                ? "As somas S_P(s) e S_B(s) (e S_P − S_B) operam em frequência logarítmica ln n sem normalização de densidade; são distintas do campo de contraste aditivo normalizado F(n) = P(n)/a − B(n)/b estudado em QST-0009 / INV-0010 (proposta em revisão)."
                : "The sums S_P(s) and S_B(s) (and S_P − S_B) operate in logarithmic frequency ln n without density normalization; they are distinct from the normalized additive contrast field F(n) = P(n)/a − B(n)/b studied in QST-0009 / INV-0010 (proposal under review)."}
            </div>
          )}
        </div>
          </>
        )}

        {/* Desktop Oscillator Strip, Critical Line Explorer, and Composite Factor Inspector */}
        {!isMobile && (
          <>
            {oscillatorsStrip}

            {showCritPanel ? (
              criticalLinePanel
            ) : (
              <button
                type="button"
                onClick={() => setShowCritPanel(true)}
                className="px-3 py-1.5 rounded bg-[#0e121c] border border-slate-800 text-xs font-mono text-cyan-300 cursor-pointer"
              >
                + {lang === "pt" ? "Mostrar Linha Crítica" : "Show Critical Line"}
              </button>
            )}

            <div ref={factorPanelRef}>
              <FactorCompositionPanel
                lang={lang}
                s={s}
                activeN={activeN}
                maxN={maxN}
                onSelectN={setPhasesSelectedN}
                onOpenInArithmetic={sendNumberToArithmetic}
                onOpenInTrigonometry={(nVal) => {
                  setSelectedNatural(nVal);
                  setEnv("trigonometry");
                }}
              />
            </div>
          </>
        )}

        {/* Epistemological Taxonomy & Riemann Hypothesis Disclaimer */}
        <footer className="bg-[#0c1018] border border-slate-800/80 rounded-lg px-3.5 py-2.5 text-[11px] text-slate-400 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
              {lang === "pt" ? "Resultado provado" : "Proved result"}: ζ(2)=π²/6, n⁻ˢ=∏p_j⁻ˢ, gcd(n,n+1)=1, DLMF §25.2
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
              {lang === "pt" ? "Proposta em revisão" : "Proposal under review"}: QST-0009
            </span>
            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300">
              {lang === "pt" ? "Modelo" : "Model"}: {lang === "pt" ? "espiral contínua assintótica" : "continuous asymptotic spiral"}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-violet-300">
              {lang === "pt" ? "Evidência experimental" : "Experimental evidence"}: {lang === "pt" ? `${catalog.length} zeros catalogados & coerência finita` : `${catalog.length} catalogued zeros & finite coherence`}
            </span>
          </div>
          <p className="leading-relaxed">
            {lang === "pt"
              ? "Nota epistemológica: o traçado visual dos zeros sobre a reta crítica Re(s) = 1/2 ilustra verificação numérica finita (tabela Odlyzko/LMFDB + busca de Z(t)) e NÃO constitui prova da Hipótese de Riemann. Referência adaptada de SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f."
              : "Epistemological note: plotting zeros along the critical line Re(s) = 1/2 illustrates finite numerical verification (Odlyzko/LMFDB table + Z(t) scan) and does NOT constitute a proof of the Riemann Hypothesis. Reference adapted from SyncSavvy/prime-research-lab@54e18260438baa7e57f814c63d62cd28e3c3980f."}
          </p>
        </footer>
      </div>
    </div>
  );
};

const MiniToggle: React.FC<{
  active: boolean;
  onClick: () => void;
  tone?: "cyan" | "teal" | "amber";
  children: React.ReactNode;
}> = ({ active, onClick, tone = "cyan", children }) => {
  const cls =
    tone === "teal"
      ? "bg-teal-500/15 text-teal-300 border-teal-500/40"
      : tone === "amber"
      ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
      : "bg-cyan-500/15 text-cyan-300 border-cyan-500/40";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2 py-0.5 rounded border cursor-pointer transition ${
        active ? cls : "bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
};
