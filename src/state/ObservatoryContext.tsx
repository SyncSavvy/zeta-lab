import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  ColorStyle,
  Complex,
  ComplexViewport,
  ComputeMetrics,
  FunctionId,
  Language,
  PinnedPoint,
  ResearchExperiment,
  WorkspaceEnv,
} from "../types/math";
import { FUNCTION_REGISTRY } from "../math/functionRegistry";
import type { ArithmeticRepresentation } from "../math/arithmeticTransformations";

const STORAGE_PREFS_KEY = "rzo_prefs_v1";
const STORAGE_PINS_KEY = "rzo_pins_v1";
const STORAGE_EXPERIMENTS_KEY = "rzo_experiments_v1";

export interface ObservatoryOverlays {
  strip: boolean;
  zeros: boolean;
  trivial: boolean;
  gram: boolean;
  grid: boolean;
}

const DEFAULT_VIEWPORT: ComplexViewport = {
  reMin: -3.0,
  reMax: 4.0,
  imMin: -24,
  imMax: 28,
};

const SEED_EXPERIMENTS: ResearchExperiment[] = [
  {
    id: "exp-shared-circles-ia",
    title: "Pontes Geométricas entre Áreas via Circunferências Compartilhadas (R = a² + b²)",
    description:
      "Investigação originada em ia.md e docs/matemática/INVESTIGACAO_MATEMATICA.md sobre inteiros distintos n e m que compartilham o mesmo raio ao quadrado R.",
    motivation:
      "Determinar diretamente a partir de n e m quando existe uma circunferência comum x² + y² = R contendo pares de divisores positivos de ambos.",
    question:
      "Como caracterizar aritmeticamente n ~ m e quantas circunferências distintas podem conectar um mesmo par (n, m)?",
    conjecture:
      "Teorema verificado: n ~ m ⟺ ∃ s, t ∈ ℕ⁺ tais que (s − t)(s + t) = 2(n − m) com discriminantes s² − 4n e t² − 4m quadrados perfeitos de mesma paridade. Em aberto: estrutura das componentes conexas do grafo de pontes G(V, E).",
    epistemology: "theorem",
    environment: "arithmetic",
    naturalNumber: 28,
    sharedR: 65,
    parameters: { R: 65, n1: 8, n2: 28, factor1: 5, factor2: 13 },
    interval: "R ∈ [2, 500]",
    method: "Fatoração da diferença h = |n − m|/2 em BigInt exato + fórmula exata k(R)",
    precisionNote: "Aritmética inteira exata via BigInt (sem perda de precisão acima de 2⁵³).",
    resultsSummary:
      "Exemplos canônicos confirmados: R=50 ↔ {7, 25}; R=65 ↔ {8, 28}; R=145 ↔ {12, 72}. Contraexemplo certificado de não-transitividade: 8 ~ 28 (R=65) e 28 ~ 100 (R=200), porém 8 ≁ 100.",
    observations:
      "Para R fixo, a diferença entre áreas satisfaz n − m = (s_n² − s_m²)/2 = (δ_m² − δ_n²)/2: dependência quadrática na distância à diagonal y = x.",
    counterexamples:
      "Multiplicar R por primo p ≡ 1 (mod 4) não garante aumento estrito de k(R): R=50 tem k(50)=2 e pR=250 também tem k(250)=2 ({75, 117}).",
    references: [
      "ia.md (Registro de Continuidade Matemática)",
      "docs/matemática/INVESTIGACAO_MATEMATICA.md",
      "Teorema de Fermat–Euler e Fórmula de Jacobi r₂(R)",
    ],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: "exp-explicit-formula-psi",
    title: "Reconstrução Espectral da Função de Chebyshev ψ₀(x) pelos Zeros de ζ(s)",
    description:
      "Experimento numérico investigando como a superposição de pares conjugados de zeros não triviais ρ = ½ ± iγ reconstrói os degraus nos números primos e potências de primos.",
    motivation:
      "Observar concretamente o papel de cada frequência γₙ na fórmula explícita de Riemann e quantificar o erro de truncamento.",
    question:
      "Qual a taxa empírica de redução do erro RMS entre a soma truncada de K pares de zeros e ψ₀(x) no intervalo [2, 60]?",
    conjecture:
      "Cada novo par de zeros afina os saltos em x = pᵏ, exibindo oscilações de Gibbs nas descontinuidades e aproximando o valor médio ψ₀(pᵏ).",
    epistemology: "numerical_approximation",
    environment: "primes",
    functionId: "zeta",
    parameters: { xMin: 2, xMax: 60, zeroCount: 30, includeCorrectionTerms: true },
    interval: "x ∈ [2, 60], K ≤ 50 zeros verificados",
    method: "Fórmula explícita truncada com soma simétrica de pares conjugados ρ, ρ̄",
    precisionNote: "Float64 com 50 zeros verificados (Odlyzko / LMFDB, 11 casas decimais). Aproximação truncada, não igualdade exata.",
    resultsSummary:
      "Com K = 30 pares de zeros, o erro RMS cai em mais de 60% frente à tendência linear x − ln(2π), revelando saltos nítidos em 2, 3, 4, 5, 7, 8, 9, 11, 13...",
    observations:
      "Sem o termo constante −ln(2π) − ½ln(1 − x⁻²), observa-se um deslocamento vertical sistemático próximo de +1.84.",
    counterexamples: "N/A (propriedade assintótica convergente pontualmente para x > 1).",
    references: ["Edwards (1974), Riemann's Zeta Function, Ch. 3", "NIST DLMF §25.17"],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
];

const PIN_PALETTE = ["#57f2c4", "#38bdf8", "#fbbf24", "#fb7185", "#a78bfa", "#b6db00"];

interface ObservatoryContextValue {
  env: WorkspaceEnv;
  setEnv: (env: WorkspaceEnv) => void;
  lang: Language;
  setLang: (lang: Language) => void;

  // Complex Observatory state
  activeFunction: FunctionId;
  setActiveFunction: (id: FunctionId, applyDefaultPreset?: boolean) => void;
  compareFunction: FunctionId | null;
  setCompareFunction: (id: FunctionId | null) => void;
  viewport: ComplexViewport;
  setViewport: React.Dispatch<React.SetStateAction<ComplexViewport>>;
  aspectLock: boolean;
  setAspectLock: (v: boolean) => void;
  showMirror: boolean;
  setShowMirror: (v: boolean) => void;
  colorStyle: ColorStyle;
  setColorStyle: (s: ColorStyle) => void;
  modContours: boolean;
  setModContours: (v: boolean) => void;
  phaseRays: boolean;
  setPhaseRays: (v: boolean) => void;
  reliefLighting: boolean;
  setReliefLighting: (v: boolean) => void;
  contrast: number;
  setContrast: (v: number) => void;
  resolution: number;
  setResolution: (v: number) => void;
  overlays: ObservatoryOverlays;
  toggleOverlay: (key: keyof ObservatoryOverlays) => void;

  // Synchronized Complex Point & Multi-Pins
  selectedPoint: Complex;
  setSelectedPoint: (s: Complex) => void;
  pinnedPoints: PinnedPoint[];
  pinPoint: (s: Complex, label?: string) => void;
  updatePinnedPoint: (id: string, patch: Partial<Pick<PinnedPoint, "label" | "color" | "notes">>) => void;
  removePinnedPoint: (id: string) => void;
  flyToComplex: (re: number, im: number, halfRe?: number, halfIm?: number) => void;

  // Arithmetic Geometry shared state
  selectedNatural: number;
  setSelectedNatural: (n: number) => void;
  selectedPairIndex: number;
  setSelectedPairIndex: (idx: number) => void;
  selectedSharedR: number;
  setSelectedSharedR: (R: number) => void;
  arithmeticRep: ArithmeticRepresentation;
  setArithmeticRep: (rep: ArithmeticRepresentation) => void;
  arithmeticCompareRep: ArithmeticRepresentation | null;
  setArithmeticCompareRep: (rep: ArithmeticRepresentation | null) => void;

  // Cross-environment bridges
  sendGaussianToObservatory: (d: number, dBar: number, fn?: FunctionId) => void;
  sendNumberToArithmetic: (n: number) => void;

  // Workspace chrome
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;
  inspectorWidth: number;
  setInspectorWidth: (w: number) => void;
  computeMetrics: ComputeMetrics;
  setComputeMetrics: React.Dispatch<React.SetStateAction<ComputeMetrics>>;

  // Research Lab experiments
  experiments: ResearchExperiment[];
  saveExperiment: (exp: ResearchExperiment) => void;
  deleteExperiment: (id: string) => void;
  duplicateExperiment: (id: string) => void;
  restoreExperiment: (exp: ResearchExperiment) => void;
}

const ObservatoryContext = createContext<ObservatoryContextValue | null>(null);

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const ObservatoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const savedPrefs = useMemo(
    () =>
      loadJSON<Partial<{
        lang: Language;
        colorStyle: ColorStyle;
        resolution: number;
        inspectorOpen: boolean;
        inspectorWidth: number;
      }>>(STORAGE_PREFS_KEY, {}),
    []
  );

  const [env, setEnv] = useState<WorkspaceEnv>("observatory");
  const [lang, setLang] = useState<Language>(savedPrefs.lang ?? "pt");

  const [activeFunction, setActiveFunctionState] = useState<FunctionId>("zeta");
  const [compareFunction, setCompareFunction] = useState<FunctionId | null>(null);
  const [viewport, setViewport] = useState<ComplexViewport>(DEFAULT_VIEWPORT);
  const [aspectLock, setAspectLock] = useState(false);
  const [showMirror, setShowMirror] = useState(false);
  const [colorStyle, setColorStyle] = useState<ColorStyle>(savedPrefs.colorStyle ?? "wegert");
  const [modContours, setModContours] = useState(true);
  const [phaseRays, setPhaseRays] = useState(true);
  const [reliefLighting, setReliefLighting] = useState(false);
  const [contrast, setContrast] = useState(1.0);
  const [resolution, setResolution] = useState(savedPrefs.resolution ?? 360);
  const [overlays, setOverlays] = useState<ObservatoryOverlays>({
    strip: true,
    zeros: true,
    trivial: true,
    gram: false,
    grid: true,
  });

  const [selectedPoint, setSelectedPoint] = useState<Complex>({
    re: 0.5,
    im: 14.13472514173,
  });

  const [pinnedPoints, setPinnedPoints] = useState<PinnedPoint[]>(() =>
    loadJSON<PinnedPoint[]>(STORAGE_PINS_KEY, [
      {
        id: "pin-rho1",
        label: "ρ₁ (1º zero)",
        color: "#57f2c4",
        s: { re: 0.5, im: 14.13472514173 },
        functionId: "zeta",
      },
    ])
  );

  const [selectedNatural, setSelectedNaturalState] = useState<number>(10);
  const [selectedPairIndex, setSelectedPairIndex] = useState<number>(1);
  const [selectedSharedR, setSelectedSharedR] = useState<number>(50);
  const [arithmeticRep, setArithmeticRep] = useState<ArithmeticRepresentation>("euclidean");
  const [arithmeticCompareRep, setArithmeticCompareRep] =
    useState<ArithmeticRepresentation | null>(null);

  const [inspectorOpen, setInspectorOpen] = useState<boolean>(savedPrefs.inspectorOpen ?? true);
  const [inspectorWidth, setInspectorWidth] = useState<number>(savedPrefs.inspectorWidth ?? 348);

  const [computeMetrics, setComputeMetrics] = useState<ComputeMetrics>({
    taskName: "Observatory",
    status: "ready",
    elapsedMs: 0,
    resolution: "360px",
    workersUsed: Math.min(Math.max(navigator.hardwareConcurrency || 4, 2), 8),
    sampleCount: 0,
    method: "Euler–Maclaurin + Reflection",
    precisionNote: "Float64 (~13 digits)",
  });

  const [experiments, setExperiments] = useState<ResearchExperiment[]>(() =>
    loadJSON<ResearchExperiment[]>(STORAGE_EXPERIMENTS_KEY, SEED_EXPERIMENTS)
  );

  // Persist user preferences
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_PREFS_KEY,
        JSON.stringify({ lang, colorStyle, resolution, inspectorOpen, inspectorWidth })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [lang, colorStyle, resolution, inspectorOpen, inspectorWidth]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PINS_KEY, JSON.stringify(pinnedPoints));
    } catch {
      // ignore
    }
  }, [pinnedPoints]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXPERIMENTS_KEY, JSON.stringify(experiments));
    } catch {
      // ignore
    }
  }, [experiments]);

  const setSelectedNatural = useCallback((n: number) => {
    const safe = Math.max(1, Math.min(1000000, Math.floor(n)));
    setSelectedNaturalState(safe);
    setSelectedPairIndex(0);
  }, []);

  const setActiveFunction = useCallback((id: FunctionId, applyDefaultPreset = false) => {
    setActiveFunctionState(id);
    if (applyDefaultPreset) {
      const meta = FUNCTION_REGISTRY[id];
      if (meta.presets.length > 0) {
        setViewport(meta.presets[0].viewport);
        setAspectLock(meta.presets[0].aspectLock);
      }
    }
  }, []);

  const toggleOverlay = useCallback((key: keyof ObservatoryOverlays) => {
    setOverlays((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const pinPoint = useCallback(
    (s: Complex, label?: string) => {
      setPinnedPoints((prev) => [
        ...prev,
        {
          id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: label ?? `P${prev.length + 1}`,
          color: PIN_PALETTE[prev.length % PIN_PALETTE.length],
          s: { ...s },
          functionId: activeFunction,
        },
      ]);
    },
    [activeFunction]
  );

  const updatePinnedPoint = useCallback(
    (id: string, patch: Partial<Pick<PinnedPoint, "label" | "color" | "notes">>) => {
      setPinnedPoints((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
      );
    },
    []
  );

  const removePinnedPoint = useCallback((id: string) => {
    setPinnedPoints((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const flyToComplex = useCallback(
    (re: number, im: number, halfRe = 0.85, halfIm = 1.1) => {
      setViewport({
        reMin: re - halfRe,
        reMax: re + halfRe,
        imMin: im - halfIm,
        imMax: im + halfIm,
      });
      setSelectedPoint({ re, im });
    },
    []
  );

  const sendGaussianToObservatory = useCallback(
    (d: number, dBar: number, fn?: FunctionId) => {
      if (fn) setActiveFunctionState(fn);
      const half = Math.max(2.5, Math.hypot(d, dBar) * 0.45);
      setViewport({
        reMin: d - half,
        reMax: d + half,
        imMin: dBar - half,
        imMax: dBar + half,
      });
      setSelectedPoint({ re: d, im: dBar });
      pinPoint({ re: d, im: dBar }, `z = ${d} + ${dBar}i`);
      setEnv("observatory");
      setInspectorOpen(true);
    },
    [pinPoint]
  );

  const sendNumberToArithmetic = useCallback(
    (n: number) => {
      setSelectedNatural(n);
      setEnv("arithmetic");
    },
    [setSelectedNatural]
  );

  const saveExperiment = useCallback((exp: ResearchExperiment) => {
    setExperiments((prev) => {
      const idx = prev.findIndex((e) => e.id === exp.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...exp, updatedAt: new Date().toISOString() };
        return next;
      }
      return [exp, ...prev];
    });
  }, []);

  const deleteExperiment = useCallback((id: string) => {
    setExperiments((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const duplicateExperiment = useCallback((id: string) => {
    setExperiments((prev) => {
      const orig = prev.find((e) => e.id === id);
      if (!orig) return prev;
      const now = new Date().toISOString();
      return [
        {
          ...orig,
          id: `exp-${Date.now()}`,
          title: `${orig.title} (Cópia)`,
          createdAt: now,
          updatedAt: now,
        },
        ...prev,
      ];
    });
  }, []);

  const restoreExperiment = useCallback((exp: ResearchExperiment) => {
    if (exp.functionId) setActiveFunctionState(exp.functionId);
    if (exp.naturalNumber) setSelectedNaturalState(exp.naturalNumber);
    if (exp.sharedR) setSelectedSharedR(exp.sharedR);
    const validEnvs: WorkspaceEnv[] = ["observatory", "arithmetic", "primes", "trigonometry", "research"];
    setEnv(validEnvs.includes(exp.environment) ? exp.environment : "observatory");
  }, []);

  const value: ObservatoryContextValue = {
    env,
    setEnv,
    lang,
    setLang,
    activeFunction,
    setActiveFunction,
    compareFunction,
    setCompareFunction,
    viewport,
    setViewport,
    aspectLock,
    setAspectLock,
    showMirror,
    setShowMirror,
    colorStyle,
    setColorStyle,
    modContours,
    setModContours,
    phaseRays,
    setPhaseRays,
    reliefLighting,
    setReliefLighting,
    contrast,
    setContrast,
    resolution,
    setResolution,
    overlays,
    toggleOverlay,
    selectedPoint,
    setSelectedPoint,
    pinnedPoints,
    pinPoint,
    updatePinnedPoint,
    removePinnedPoint,
    flyToComplex,
    selectedNatural,
    setSelectedNatural,
    selectedPairIndex,
    setSelectedPairIndex,
    selectedSharedR,
    setSelectedSharedR,
    arithmeticRep,
    setArithmeticRep,
    arithmeticCompareRep,
    setArithmeticCompareRep,
    sendGaussianToObservatory,
    sendNumberToArithmetic,
    inspectorOpen,
    setInspectorOpen,
    inspectorWidth,
    setInspectorWidth,
    computeMetrics,
    setComputeMetrics,
    experiments,
    saveExperiment,
    deleteExperiment,
    duplicateExperiment,
    restoreExperiment,
  };

  return (
    <ObservatoryContext.Provider value={value}>
      {children}
    </ObservatoryContext.Provider>
  );
};

export function useObservatory(): ObservatoryContextValue {
  const ctx = useContext(ObservatoryContext);
  if (!ctx) throw new Error("useObservatory must be used inside ObservatoryProvider");
  return ctx;
}
