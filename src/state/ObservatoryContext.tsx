import { getParesDivisores } from "../math/divisor";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  CameraFramingMode,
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
export type GeometryView = ArithmeticRepresentation | "radii" | "layers" | "triangles" | "efficiency" | "trapezoids" | "rightTriangles";
import type { ArithmeticRepresentation } from "../math/arithmeticTransformations";
import type { Grid as ContinuousGrid } from "../math/continuousLayers";
import { supportsUniversalOrigin } from "../math/trigOrigin";
import type {
  TrigLabMode,
  TrigPointerSnapshot,
  TrigPointerSource,
  TrigRadiusMode,
  TrigReferenceFrame,
} from "../math/trigonometryLab";
import { KNOWN_ZEROS } from "../math/specialFunctions";
import {
  type ComplexCameraState,
  type PlotSurfaceMetrics,
  convertCameraKind,
  createConformalCamera,
  createSurfaceMetrics,
  fitRegionConformal,
  fitRegionFree,
  getCameraViewport,
} from "../math/complexCamera";

const STORAGE_PREFS_KEY = "rzo_prefs_v1";
const STORAGE_PINS_KEY = "rzo_pins_v1";
const STORAGE_EXPERIMENTS_KEY = "rzo_experiments_v1";
const PREFS_SCHEMA_VERSION = 2;

export interface ObservatoryOverlays {
  strip: boolean;
  zeros: boolean;
  trivial: boolean;
  gram: boolean;
  grid: boolean;
}

export interface ReturnOriginSnapshot {
  layerA?: number;
  fromEnv: WorkspaceEnv;
  activeFunction: FunctionId;
  camera: ComplexCameraState;
  cameraMode: CameraFramingMode;
  selectedPoint: Complex;
  selectedNatural: number;
  selectedPairIndex: number;
}

export type ContinuousMotionModel = "harmonic" | "synced" | "perpendicular";
export type ContinuousLengthMode =
  | "unit"
  | "normalized_radius"
  | "euclidean_radius"
  | "normalized_euclidean_radius"
  | "base"
  | "semibase"
  | "height"
  | "normalized_area";

export interface ZetaPendulumOrigin {
  fromEnv: "arithmetic";
  hash: string;
  arithmeticRep: ArithmeticRepresentation;
  selectedNatural: number;
  x: number;
  sigma: number;
  continuousModel: ContinuousMotionModel;
  focusLayer: number;
}

export interface PerpendicularOverlayFlags {
  showZeroRef: boolean;
  showLocalFrames: boolean;
  showLocalAxes: boolean;
  showRelativeAngles: boolean;
  showAbsoluteAngles: boolean;
  showBirthArcs: boolean;
  showPerpMarks: boolean;
  compareOriginal: boolean;
}

export interface ContinuousDynamicsSharedState {
  x: number;
  playing: boolean;
  speed: number;
  grid: ContinuousGrid;
  resolution: number;
  continuousModel: ContinuousMotionModel;
  lengthMode: ContinuousLengthMode;
  zetaSigma: number;
  lockTurns: boolean;
  showDelta: boolean;
  trail: boolean;
  compareDiscrete: boolean;
  movingChain: boolean;
  focusLayer: number;
  syncWithTable: boolean;
  perpOverlays: PerpendicularOverlayFlags;
}

export interface TrigOriginContext {
  fromEnv: WorkspaceEnv;
  hash: string;
  arithmeticRep: ArithmeticRepresentation;
  euclideanSubMode?: "plane" | "radii" | "layers" | "triangles" | "efficiency" | "trapezoids" | "rightTriangles";
  layersContinuous?: boolean;
  selectedNatural: number;
  continuousX: number;
  layerA: number;
  labelPt: string;
  labelEn: string;
}

export interface TrigLabSharedState {
  source: TrigPointerSource;
  mode: TrigLabMode;
  referenceFrame: TrigReferenceFrame;
  layerA: number;
  manualAngleDeg: number;
  radiusMode: TrigRadiusMode;
  customRadius: number;
  synced: boolean;
  pinnedSnapshot: TrigPointerSnapshot | null;
  origin: TrigOriginContext | null;
}

/** Default initial region around the first positive zero ρ₁ with full critical strip context. */
export const DEFAULT_EXPLORE_REGION: ComplexViewport = {
  reMin: -1.1,
  reMax: 2.1,
  imMin: 11.7,
  imMax: 16.6,
};

const INITIAL_SURFACE_METRICS = createSurfaceMetrics(1040, 520);
const DEFAULT_CAMERA: ComplexCameraState = fitRegionConformal(
  DEFAULT_EXPLORE_REGION,
  INITIAL_SURFACE_METRICS,
  1.06
);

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

interface StoredPrefs {
  schemaVersion?: number;
  lang?: Language;
  colorStyle?: ColorStyle;
  resolution?: number;
  inspectorOpen?: boolean;
  inspectorWidth?: number;
  cameraMode?: CameraFramingMode;
  showCalibrationCircle?: boolean;
  showPanoramaDock?: boolean;
}

interface ObservatoryContextValue {
  env: WorkspaceEnv;
  setEnv: (env: WorkspaceEnv) => void;
  lang: Language;
  setLang: (lang: Language) => void;

  // Complex Observatory unified camera & viewport state
  activeFunction: FunctionId;
  setActiveFunction: (id: FunctionId, applyDefaultPreset?: boolean) => void;
  compareFunction: FunctionId | null;
  setCompareFunction: (id: FunctionId | null) => void;

  camera: ComplexCameraState;
  setCamera: (next: ComplexCameraState, options?: { pushHistory?: boolean }) => void;
  cameraMode: CameraFramingMode;
  setCameraMode: (mode: CameraFramingMode) => void;
  surfaceMetrics: PlotSurfaceMetrics;
  reportSurfaceMetrics: (metrics: PlotSurfaceMetrics) => void;
  fitRegion: (region: ComplexViewport, options?: { margin?: number; pushHistory?: boolean }) => void;
  resetCameraToDefault: () => void;
  canGoBackView: boolean;
  canGoForwardView: boolean;
  goBackView: () => void;
  goForwardView: () => void;
  showCalibrationCircle: boolean;
  setShowCalibrationCircle: (v: boolean) => void;
  showPanoramaDock: boolean;
  setShowPanoramaDock: (v: boolean) => void;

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

  // Arithmetic Geometry & Phases shared state
  selectedNatural: number;
  setSelectedNatural: (n: number) => void;
  selectedPairIndex: number;
  setSelectedPairIndex: (idx: number) => void;
  selectedSharedR: number;
  setSelectedSharedR: (R: number) => void;
  arithmeticRep: ArithmeticRepresentation;
  setArithmeticRep: (rep: ArithmeticRepresentation) => void;
  arithmeticCompareRep: GeometryView | null;
  setArithmeticCompareRep: (rep: GeometryView | null) => void;
  phasesSelectedN: number;
  setPhasesSelectedN: (n: number) => void;

  // Shared Continuous Dynamics & Real-Time Trigonometry Pointer State
  continuousDynamics: ContinuousDynamicsSharedState;
  patchContinuousDynamics: (
    patch:
      | Partial<ContinuousDynamicsSharedState>
      | ((prev: ContinuousDynamicsSharedState) => ContinuousDynamicsSharedState)
  ) => void;
  trigLab: TrigLabSharedState;
  patchTrigLab: (
    patch:
      | Partial<TrigLabSharedState>
      | ((prev: TrigLabSharedState) => TrigLabSharedState)
  ) => void;
  openTrigonometryFromPointer: (
    snapshot: TrigPointerSnapshot,
    origin: TrigOriginContext,
    initialMode?: TrigLabMode
  ) => void;
  returnFromTrigonometry: () => void;

  // Normalized-Radius Pendulum <-> Complex Observatory ζ(σ) bidirectional bridge
  zetaPendulumOrigin: ZetaPendulumOrigin | null;
  openZetaGraphFromPendulum: (sigma: number) => void;
  openPendulumFromObservatory: (sigma: number) => void;
  clearZetaPendulumOrigin: () => void;

  // Cross-environment bridges & return preservation
  returnOrigin: ReturnOriginSnapshot | null;
  openPhasesFromObservatory: () => void;
  openPhasesFromArithmetic: (n: number, layerA?: number) => void;
  returnToOrigin: () => void;
  clearReturnOrigin: () => void;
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
    const parsed = JSON.parse(raw);
    return parsed !== null && typeof parsed === "object" ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function migrateStoredPrefs(raw: StoredPrefs): Required<StoredPrefs> {
  const validModes: CameraFramingMode[] = ["explore_1to1", "panorama", "free"];
  const validLangs: Language[] = ["pt", "en"];
  const validStyles: ColorStyle[] = ["wegert", "relief", "spectrum", "phase", "magma"];
  const isNarrow = typeof window !== "undefined" && window.innerWidth < 1024;

  return {
    schemaVersion: PREFS_SCHEMA_VERSION,
    lang: raw.lang && validLangs.includes(raw.lang) ? raw.lang : "pt",
    colorStyle: raw.colorStyle && validStyles.includes(raw.colorStyle) ? raw.colorStyle : "wegert",
    resolution:
      typeof raw.resolution === "number" && raw.resolution >= 140 && raw.resolution <= 840
        ? raw.resolution
        : 360,
    inspectorOpen: typeof raw.inspectorOpen === "boolean" ? raw.inspectorOpen : !isNarrow,
    inspectorWidth:
      typeof raw.inspectorWidth === "number" && raw.inspectorWidth >= 260 && raw.inspectorWidth <= 540
        ? raw.inspectorWidth
        : 348,
    // Always default new sessions (or pre-v2 stored prefs) to "explore_1to1"
    cameraMode:
      raw.schemaVersion === PREFS_SCHEMA_VERSION &&
      raw.cameraMode &&
      validModes.includes(raw.cameraMode)
        ? raw.cameraMode
        : "explore_1to1",
    showCalibrationCircle:
      typeof raw.showCalibrationCircle === "boolean" ? raw.showCalibrationCircle : false,
    showPanoramaDock:
      typeof raw.showPanoramaDock === "boolean" ? raw.showPanoramaDock : !isNarrow,
  };
}

export const ObservatoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const savedPrefs = useMemo(
    () => migrateStoredPrefs(loadJSON<StoredPrefs>(STORAGE_PREFS_KEY, {})),
    []
  );

  const [env, setEnv] = useState<WorkspaceEnv>("observatory");
  const [lang, setLang] = useState<Language>(savedPrefs.lang);

  const [activeFunction, setActiveFunctionState] = useState<FunctionId>("zeta");
  const [compareFunction, setCompareFunction] = useState<FunctionId | null>(null);
  const [cameraMode, setCameraModeState] = useState<CameraFramingMode>(savedPrefs.cameraMode);
  const [surfaceMetrics, setSurfaceMetrics] = useState<PlotSurfaceMetrics>(INITIAL_SURFACE_METRICS);
  const [camera, setCameraState] = useState<ComplexCameraState>(() =>
    savedPrefs.cameraMode === "free"
      ? convertCameraKind(DEFAULT_CAMERA, "free")
      : DEFAULT_CAMERA
  );
  const hasFittedInitialSurfaceRef = useRef(false);
  const pendingInitialRegionRef = useRef<{ region: ComplexViewport; margin: number } | null>(null);

  // Bounded view history for Back / Forward navigation
  const [history, setHistory] = useState<{ stack: ComplexCameraState[]; index: number }>({
    stack: [DEFAULT_CAMERA],
    index: 0,
  });

  const [showCalibrationCircle, setShowCalibrationCircle] = useState<boolean>(
    savedPrefs.showCalibrationCircle
  );
  const [showPanoramaDock, setShowPanoramaDock] = useState<boolean>(savedPrefs.showPanoramaDock);

  const [showMirror, setShowMirror] = useState(false);
  const [colorStyle, setColorStyle] = useState<ColorStyle>(savedPrefs.colorStyle);
  const [modContours, setModContours] = useState(true);
  const [phaseRays, setPhaseRays] = useState(true);
  const [reliefLighting, setReliefLighting] = useState(false);
  const [contrast, setContrast] = useState(1.0);
  const [resolution, setResolution] = useState(savedPrefs.resolution);
  const [overlays, setOverlays] = useState<ObservatoryOverlays>({
    strip: true,
    zeros: true,
    trivial: true,
    gram: false,
    grid: true,
  });

  const [selectedPoint, setSelectedPoint] = useState<Complex>({
    re: 0.5,
    im: KNOWN_ZEROS[0],
  });

  const [pinnedPoints, setPinnedPoints] = useState<PinnedPoint[]>(() =>
    loadJSON<PinnedPoint[]>(STORAGE_PINS_KEY, [
      {
        id: "pin-rho1",
        label: "ρ₁ (1º zero)",
        color: "#57f2c4",
        s: { re: 0.5, im: KNOWN_ZEROS[0] },
        functionId: "zeta",
      },
    ])
  );

  const [selectedNatural, setSelectedNaturalState] = useState<number>(12);
  const [selectedPairIndex, setSelectedPairIndex] = useState<number>(1);
  const [selectedSharedR, setSelectedSharedR] = useState<number>(50);
  const [arithmeticRep, setArithmeticRep] = useState<ArithmeticRepresentation>("euclidean");
  const [arithmeticCompareRep, setArithmeticCompareRep] =
    useState<GeometryView | null>(null);
  const [phasesSelectedN, setPhasesSelectedN] = useState<number>(12);
  const [returnOrigin, setReturnOrigin] = useState<ReturnOriginSnapshot | null>(null);

  const [continuousDynamics, setContinuousDynamics] = useState<ContinuousDynamicsSharedState>({
    x: 12,
    playing: false,
    speed: 1,
    grid: "integer",
    resolution: 2,
    continuousModel: "harmonic",
    lengthMode: "unit",
    zetaSigma: 2,
    lockTurns: false,
    showDelta: false,
    trail: true,
    compareDiscrete: false,
    movingChain: true,
    focusLayer: 1,
    syncWithTable: true,
    perpOverlays: {
      showZeroRef: false,
      showLocalFrames: true,
      showLocalAxes: false,
      showRelativeAngles: false,
      showAbsoluteAngles: true,
      showBirthArcs: true,
      showPerpMarks: true,
      compareOriginal: false,
    },
  });

  const [zetaPendulumOrigin, setZetaPendulumOrigin] = useState<ZetaPendulumOrigin | null>(null);

  const [trigLab, setTrigLab] = useState<TrigLabSharedState>({
    source: "continuous_dynamics",
    mode: "triangle",
    referenceFrame: "universal",
    layerA: 1,
    manualAngleDeg: 45,
    radiusMode: "unit",
    customRadius: 2,
    synced: true,
    pinnedSnapshot: null,
    origin: null,
  });

  const patchContinuousDynamics = useCallback(
    (
      patch:
        | Partial<ContinuousDynamicsSharedState>
        | ((prev: ContinuousDynamicsSharedState) => ContinuousDynamicsSharedState)
    ) => {
      setContinuousDynamics((prev) =>
        typeof patch === "function" ? patch(prev) : { ...prev, ...patch }
      );
    },
    []
  );

  const patchTrigLab = useCallback(
    (
      patch:
        | Partial<TrigLabSharedState>
        | ((prev: TrigLabSharedState) => TrigLabSharedState)
    ) => {
      setTrigLab((prev) =>
        typeof patch === "function" ? patch(prev) : { ...prev, ...patch }
      );
    },
    []
  );

  const openTrigonometryFromPointer = useCallback(
    (
      snapshot: TrigPointerSnapshot,
      origin: TrigOriginContext,
      initialMode: TrigLabMode = "triangle"
    ) => {
      setTrigLab((prev) => ({
        ...prev,
        source: snapshot.source,
        mode: initialMode,
        referenceFrame: supportsUniversalOrigin(snapshot.source) ? "universal" : "global",
        layerA: snapshot.layerA,
        synced: true,
        pinnedSnapshot: null,
        origin,
      }));
      setEnv("trigonometry");
    },
    []
  );

  const returnFromTrigonometry = useCallback(() => {
    const origin = trigLab.origin;
    if (!origin) return;
    setSelectedNaturalState(origin.selectedNatural);
    setArithmeticRep(origin.arithmeticRep);
    setContinuousDynamics((prev) => ({
      ...prev,
      x: origin.continuousX,
      focusLayer: origin.layerA >= 1 ? origin.layerA : prev.focusLayer,
    }));
    if (origin.hash && typeof window !== "undefined") {
      window.history.replaceState(window.history.state, "", origin.hash);
    }
    setEnv(origin.fromEnv);
  }, [trigLab.origin]);

  const [inspectorOpen, setInspectorOpen] = useState<boolean>(savedPrefs.inspectorOpen);
  const [inspectorWidth, setInspectorWidth] = useState<number>(savedPrefs.inspectorWidth);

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

  // Derived geometrically exact viewport from (camera, surfaceMetrics)
  const viewport = useMemo(
    () => getCameraViewport(camera, surfaceMetrics),
    [camera, surfaceMetrics]
  );
  const aspectLock = cameraMode !== "free";

  // Persist user preferences safely with versioned schema
  useEffect(() => {
    try {
      const payload: StoredPrefs = {
        schemaVersion: PREFS_SCHEMA_VERSION,
        lang,
        colorStyle,
        resolution,
        inspectorOpen,
        inspectorWidth,
        cameraMode,
        showCalibrationCircle,
        showPanoramaDock,
      };
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    lang,
    colorStyle,
    resolution,
    inspectorOpen,
    inspectorWidth,
    cameraMode,
    showCalibrationCircle,
    showPanoramaDock,
  ]);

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

  const pushCameraHistory = useCallback((cam: ComplexCameraState) => {
    setHistory((prev) => {
      const current = prev.stack[prev.index];
      if (
        current &&
        current.kind === cam.kind &&
        Math.abs(current.center.re - cam.center.re) < 1e-9 &&
        Math.abs(current.center.im - cam.center.im) < 1e-9 &&
        Math.abs(current.unitsPerPxRe - cam.unitsPerPxRe) < 1e-9 &&
        Math.abs(current.unitsPerPxIm - cam.unitsPerPxIm) < 1e-9
      ) {
        return prev;
      }
      const nextStack = prev.stack.slice(0, prev.index + 1);
      nextStack.push(cam);
      if (nextStack.length > 40) nextStack.shift();
      return { stack: nextStack, index: nextStack.length - 1 };
    });
  }, []);

  const setCamera = useCallback(
    (next: ComplexCameraState, options?: { pushHistory?: boolean }) => {
      const normalized =
        cameraMode === "free" ? convertCameraKind(next, "free") : convertCameraKind(next, "conformal");
      setCameraState(normalized);
      if (options?.pushHistory !== false) {
        pushCameraHistory(normalized);
      }
    },
    [cameraMode, pushCameraHistory]
  );

  const reportSurfaceMetrics = useCallback((metrics: PlotSurfaceMetrics) => {
    setSurfaceMetrics((prev) => {
      if (
        prev.cssWidth === metrics.cssWidth &&
        prev.cssHeight === metrics.cssHeight &&
        prev.width === metrics.width &&
        prev.height === metrics.height
      ) {
        return prev;
      }
      return metrics;
    });
    // On the very first real canvas measurement, fit pending target region (e.g. from pendulum bridge) or default ρ₁
    if (!hasFittedInitialSurfaceRef.current && metrics.width > 40 && metrics.height > 40) {
      hasFittedInitialSurfaceRef.current = true;
      const target = pendingInitialRegionRef.current ?? {
        region: DEFAULT_EXPLORE_REGION,
        margin: 1.06,
      };
      pendingInitialRegionRef.current = null;
      const fitted = fitRegionConformal(target.region, metrics, target.margin);
      setCameraState((prev) =>
        prev.kind === "free" ? convertCameraKind(fitted, "free") : fitted
      );
      setHistory({ stack: [fitted], index: 0 });
    }
  }, []);

  const fitRegion = useCallback(
    (region: ComplexViewport, options?: { margin?: number; pushHistory?: boolean }) => {
      const margin = options?.margin ?? 1.08;
      const next =
        cameraMode === "free"
          ? fitRegionFree(region, surfaceMetrics)
          : fitRegionConformal(region, surfaceMetrics, margin);
      setCameraState(next);
      if (options?.pushHistory !== false) {
        pushCameraHistory(next);
      }
    },
    [cameraMode, surfaceMetrics, pushCameraHistory]
  );

  const setCameraMode = useCallback(
    (mode: CameraFramingMode) => {
      setCameraModeState(mode);
      if (mode === "panorama") {
        setShowPanoramaDock(true);
      }
      setCameraState((prev) => {
        const next = mode === "free" ? convertCameraKind(prev, "free") : convertCameraKind(prev, "conformal");
        pushCameraHistory(next);
        return next;
      });
    },
    [pushCameraHistory]
  );

  const setAspectLock = useCallback(
    (v: boolean) => {
      setCameraMode(v ? (cameraMode === "panorama" ? "panorama" : "explore_1to1") : "free");
    },
    [cameraMode, setCameraMode]
  );

  const setViewport: React.Dispatch<React.SetStateAction<ComplexViewport>> = useCallback(
    (updater) => {
      const currentVp = getCameraViewport(camera, surfaceMetrics);
      const target = typeof updater === "function" ? updater(currentVp) : updater;
      if (target.reMax <= target.reMin + 1e-9 || target.imMax <= target.imMin + 1e-9) return;
      const next =
        cameraMode === "free"
          ? fitRegionFree(target, surfaceMetrics)
          : fitRegionConformal(target, surfaceMetrics, 1.0);
      setCameraState(next);
      pushCameraHistory(next);
    },
    [camera, surfaceMetrics, cameraMode, pushCameraHistory]
  );

  const resetCameraToDefault = useCallback(() => {
    const fnMeta = FUNCTION_REGISTRY[activeFunction];
    const preset = fnMeta.presets[0];
    if (preset) {
      fitRegion(preset.viewport, { margin: 1.06, pushHistory: true });
      if (activeFunction === "zeta") {
        setSelectedPoint({ re: 0.5, im: KNOWN_ZEROS[0] });
      }
    }
  }, [activeFunction, fitRegion]);

  const goBackView = useCallback(() => {
    setHistory((prev) => {
      if (prev.index <= 0) return prev;
      const nextIdx = prev.index - 1;
      setCameraState(prev.stack[nextIdx]);
      return { ...prev, index: nextIdx };
    });
  }, []);

  const goForwardView = useCallback(() => {
    setHistory((prev) => {
      if (prev.index >= prev.stack.length - 1) return prev;
      const nextIdx = prev.index + 1;
      setCameraState(prev.stack[nextIdx]);
      return { ...prev, index: nextIdx };
    });
  }, []);

  const setSelectedNatural = useCallback((n: number) => {
    const safe = Math.max(1, Math.min(1000000, Math.floor(n)));
    setSelectedNaturalState(safe);
    setSelectedPairIndex(0);
  }, []);

  const setActiveFunction = useCallback(
    (id: FunctionId, applyDefaultPreset = false) => {
      setActiveFunctionState(id);
      if (applyDefaultPreset) {
        const meta = FUNCTION_REGISTRY[id];
        if (meta.presets.length > 0) {
          fitRegion(meta.presets[0].viewport, { margin: 1.08, pushHistory: true });
        }
      }
    },
    [fitRegion]
  );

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
    (re: number, im: number, halfRe = 1.6, halfIm = 2.4) => {
      const region: ComplexViewport = {
        reMin: re - halfRe,
        reMax: re + halfRe,
        imMin: im - halfIm,
        imMax: im + halfIm,
      };
      fitRegion(region, { margin: 1.04, pushHistory: true });
      setSelectedPoint({ re, im });
    },
    [fitRegion]
  );

  const openPhasesFromObservatory = useCallback(() => {
    setReturnOrigin({
      fromEnv: "observatory",
      activeFunction,
      camera,
      cameraMode,
      selectedPoint: { ...selectedPoint },
      selectedNatural,
      selectedPairIndex,
    });
    setEnv("phases");
  }, [activeFunction, camera, cameraMode, selectedPoint, selectedNatural, selectedPairIndex]);

  const openPhasesFromArithmetic = useCallback(
    (n: number, layerA?: number) => {
      setReturnOrigin({
        fromEnv: "arithmetic",
        activeFunction,
        camera,
        cameraMode,
        selectedPoint: { ...selectedPoint },
        selectedNatural: n,
        layerA,
        selectedPairIndex: layerA ? getParesDivisores(n).findIndex(([a]) => a === layerA) : selectedPairIndex,
      });
      if (!layerA || n <= 80) setPhasesSelectedN(Math.max(1, Math.min(120, Math.floor(n))));
      setEnv("phases");
    },
    [activeFunction, camera, cameraMode, selectedPoint, selectedPairIndex]
  );

  const returnToOrigin = useCallback(() => {
    if (!returnOrigin) return;
    setActiveFunctionState(returnOrigin.activeFunction);
    setCameraModeState(returnOrigin.cameraMode);
    setCameraState(returnOrigin.camera);
    setSelectedPoint(returnOrigin.selectedPoint);
    setSelectedNaturalState(returnOrigin.selectedNatural);
    setSelectedPairIndex(returnOrigin.selectedPairIndex);
    setEnv(returnOrigin.fromEnv);
    setReturnOrigin(null);
  }, [returnOrigin]);

  const clearReturnOrigin = useCallback(() => {
    setReturnOrigin(null);
  }, []);

  const sendGaussianToObservatory = useCallback(
    (d: number, dBar: number, fn?: FunctionId) => {
      if (fn) setActiveFunctionState(fn);
      const half = Math.max(2.5, Math.hypot(d, dBar) * 0.45);
      fitRegion(
        {
          reMin: d - half,
          reMax: d + half,
          imMin: dBar - half,
          imMax: dBar + half,
        },
        { margin: 1.08, pushHistory: true }
      );
      setSelectedPoint({ re: d, im: dBar });
      pinPoint({ re: d, im: dBar }, `z = ${d} + ${dBar}i`);
      setEnv("observatory");
      setInspectorOpen(true);
    },
    [fitRegion, pinPoint]
  );

  const sendNumberToArithmetic = useCallback(
    (n: number) => {
      setSelectedNatural(n);
      setEnv("arithmetic");
    },
    [setSelectedNatural]
  );

  // Open main Complex Observatory ζ graph framed cleanly at real point s = σ + 0i (σ > 1)
  const openZetaGraphFromPendulum = useCallback(
    (sigma: number) => {
      if (!Number.isFinite(sigma) || sigma <= 1) return;
      const currentHash =
        typeof window !== "undefined" && window.location.hash.startsWith("#camadas")
          ? window.location.hash
          : `#camadas?n=${Math.max(1, Math.floor(continuousDynamics.x))}&path=continuous`;
      setZetaPendulumOrigin({
        fromEnv: "arithmetic",
        hash: currentHash,
        arithmeticRep,
        selectedNatural,
        x: continuousDynamics.x,
        sigma,
        continuousModel: continuousDynamics.continuousModel,
        focusLayer: continuousDynamics.focusLayer,
      });

      // Reuse setActiveFunction("zeta", false) so NO default preset overwrites s = (σ, 0)
      setActiveFunction("zeta", false);
      setSelectedPoint({ re: sigma, im: 0 });

      const halfRe = Math.max(2.2, Math.min(5, sigma * 0.45));
      const region: ComplexViewport = {
        reMin: Math.min(0.4, sigma - halfRe),
        reMax: sigma + halfRe,
        imMin: -2.6,
        imMax: 2.6,
      };
      if (!hasFittedInitialSurfaceRef.current) {
        pendingInitialRegionRef.current = { region, margin: 1.06 };
      }
      fitRegion(region, { margin: 1.06, pushHistory: true });
      setInspectorOpen(true);
      setEnv("observatory");
    },
    [
      continuousDynamics.x,
      continuousDynamics.continuousModel,
      continuousDynamics.focusLayer,
      arithmeticRep,
      selectedNatural,
      setActiveFunction,
      fitRegion,
    ]
  );

  // Return / explore real point σ > 1 in Continuous Dynamics normalized-radius pendulums
  // Preserves x, continuousModel, focusLayer, and Observatory camera (no sync loop!)
  const openPendulumFromObservatory = useCallback(
    (sigma: number) => {
      if (!Number.isFinite(sigma) || sigma <= 1) return;
      const targetX = continuousDynamics.x;
      const targetNat = Math.max(1, Math.floor(targetX));
      setContinuousDynamics((prev) => ({
        ...prev,
        playing: false,
        grid: "integer",
        lengthMode: "normalized_radius",
        zetaSigma: sigma,
      }));
      setArithmeticRep("euclidean");
      setSelectedNaturalState(targetNat);
      if (typeof window !== "undefined") {
        const preservedHash =
          zetaPendulumOrigin?.hash && zetaPendulumOrigin.hash.includes("path=continuous")
            ? zetaPendulumOrigin.hash
            : `#camadas?n=${targetNat}&path=continuous`;
        window.history.replaceState(window.history.state, "", preservedHash);
      }
      setEnv("arithmetic");
    },
    [continuousDynamics.x, zetaPendulumOrigin]
  );

  const clearZetaPendulumOrigin = useCallback(() => {
    setZetaPendulumOrigin(null);
  }, []);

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
    const validEnvs: WorkspaceEnv[] = [
      "observatory",
      "arithmetic",
      "primes",
      "trigonometry",
      "research",
      "phases",
      "dynamics",
      "modular",
    ];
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
    camera,
    setCamera,
    cameraMode,
    setCameraMode,
    surfaceMetrics,
    reportSurfaceMetrics,
    fitRegion,
    resetCameraToDefault,
    canGoBackView: history.index > 0,
    canGoForwardView: history.index < history.stack.length - 1,
    goBackView,
    goForwardView,
    showCalibrationCircle,
    setShowCalibrationCircle,
    showPanoramaDock,
    setShowPanoramaDock,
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
    phasesSelectedN,
    setPhasesSelectedN,
    continuousDynamics,
    patchContinuousDynamics,
    trigLab,
    patchTrigLab,
    openTrigonometryFromPointer,
    returnFromTrigonometry,
    zetaPendulumOrigin,
    openZetaGraphFromPendulum,
    openPendulumFromObservatory,
    clearZetaPendulumOrigin,
    returnOrigin,
    openPhasesFromObservatory,
    openPhasesFromArithmetic,
    returnToOrigin,
    clearReturnOrigin,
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
