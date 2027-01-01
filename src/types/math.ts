/**
 * Core mathematical type contracts for Riemann Zeta Observatory.
 */

export interface Complex {
  re: number;
  im: number;
}

export type EvaluationStatus =
  | "valid"
  | "known_zero"
  | "near_zero"
  | "pole"
  | "removable_singularity"
  | "indeterminate"
  | "overflow"
  | "non_convergent"
  | "out_of_domain"
  | "error";

export interface ComplexEvalResult {
  re: number;
  im: number;
  abs: number;
  /** Principal argument in (-π, π], or null when undefined (e.g., at 0 or poles). */
  arg: number | null;
  status: EvaluationStatus;
  method: string;
  precisionDigits?: number;
  errorEstimate?: number;
  warning?: string;
}

export type FunctionId =
  | "zeta"
  | "eta"
  | "gamma"
  | "xi"
  | "zeta_prime"
  | "log_deriv_zeta"
  | "recip_zeta"
  | "completed_zeta"
  | "exp"
  | "sin"
  | "cos";

export type ColorStyle = "wegert" | "relief" | "spectrum" | "phase" | "magma";

export interface ComplexViewport {
  reMin: number;
  reMax: number;
  imMin: number;
  imMax: number;
}

export interface FunctionPreset {
  id: string;
  labelEn: string;
  labelPt: string;
  subtitle: string;
  viewport: ComplexViewport;
  aspectLock: boolean;
  focusKind?: "local" | "region";
}

export interface SingularityInfo {
  location: string;
  type: "simple_pole" | "pole" | "removable" | "essential" | "branch_point";
  description: string;
}

export interface ComplexFunctionMeta {
  id: FunctionId;
  nameEn: string;
  namePt: string;
  symbol: string;
  latex: string;
  descriptionEn: string;
  descriptionPt: string;
  domainDescription: string;
  methodDescription: string;
  zerosDescription: string;
  polesDescription: string;
  singularities: SingularityInfo[];
  symmetries: string[];
  hasDerivative: boolean;
  supportsCriticalStripOverlay: boolean;
  supportsZetaZerosOverlay: boolean;
  supportsTrivialZerosOverlay: boolean;
  supportsGramPointsOverlay: boolean;
  supportsFunctionalMirror: boolean;
  poleMarkers: Complex[];
  presets: FunctionPreset[];
  numericalLimitations: string;
  references: string[];
}

export interface PinnedPoint {
  id: string;
  label: string;
  color: string;
  s: Complex;
  functionId: FunctionId;
  notes?: string;
}

export type CameraFramingMode = "explore_1to1" | "panorama" | "free";

export type WorkspaceEnv =
  | "observatory"
  | "arithmetic"
  | "primes"
  | "trigonometry"
  | "circular"
  | "research"
  | "phases"
  | "dynamics"
  | "modular"
  | "helical";

export type Language = "pt" | "en";

export type EpistemologicalTag =
  | "definition"
  | "algebraic_identity"
  | "theorem"
  | "corollary"
  | "exact_computed"
  | "numerical_approximation"
  | "experimental_observation"
  | "conjecture"
  | "open_question"
  | "counterexample";

export interface ResearchExperiment {
  id: string;
  title: string;
  description: string;
  motivation: string;
  question: string;
  conjecture: string;
  epistemology: EpistemologicalTag;
  environment: WorkspaceEnv;
  functionId?: FunctionId;
  naturalNumber?: number;
  sharedR?: number;
  parameters: Record<string, string | number | boolean>;
  interval?: string;
  method: string;
  precisionNote: string;
  resultsSummary: string;
  observations: string;
  counterexamples: string;
  references: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ComputeMetrics {
  taskName: string;
  status: "idle" | "preview" | "computing" | "ready" | "error";
  elapsedMs: number;
  resolution: string;
  workersUsed: number;
  sampleCount: number;
  method: string;
  precisionNote: string;
  warning?: string;
}
