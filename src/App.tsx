import React, { Suspense, useEffect } from "react";
import { ObservatoryProvider, useObservatory } from "./state/ObservatoryContext";
import type { WorkspaceEnv } from "./types/math";
import { t as tr } from "./i18n/translations";

// Lazy-loaded environments for clean code splitting & fast startup
const ComplexObservatoryEnv = React.lazy(() =>
  import("./features/observatory/ComplexObservatoryEnv").then((m) => ({
    default: m.ComplexObservatoryEnv,
  }))
);
const ArithmeticGeometryEnv = React.lazy(() =>
  import("./features/arithmetic/ArithmeticGeometryEnv").then((m) => ({
    default: m.ArithmeticGeometryEnv,
  }))
);
const PrimeObservatoryEnv = React.lazy(() =>
  import("./features/primes/PrimeObservatoryEnv").then((m) => ({
    default: m.PrimeObservatoryEnv,
  }))
);
const TrigSpinMode = React.lazy(() =>
  import("./components/TrigSpinMode").then((m) => ({
    default: m.TrigSpinMode,
  }))
);
const TrigonometryLabEnv = React.lazy(() =>
  import("./features/trigonometry/TrigonometryLabEnv").then((m) => ({
    default: m.TrigonometryLabEnv,
  }))
);
const ResearchLabEnv = React.lazy(() =>
  import("./features/research/ResearchLabEnv").then((m) => ({
    default: m.ResearchLabEnv,
  }))
);
const ArithmeticPhaseEnv = React.lazy(() =>
  import("./features/phases/ArithmeticPhaseEnv").then((m) => ({
    default: m.ArithmeticPhaseEnv,
  }))
);

const ModularGeometryEnv = React.lazy(() => import("./features/modular/ModularGeometryEnv"));

const PrimeDynamics = React.lazy(() => import("./features/dynamics/PrimeDynamics"));

const MultiplicativeHelicalFieldEnv = React.lazy(
  () => import("./features/helical/MultiplicativeHelicalFieldEnv")
);

const NAV_ITEMS: { id: WorkspaceEnv; icon: string; key: Parameters<typeof tr>[1] }[] = [
  { id: "observatory", icon: "ζ", key: "navObservatory" },
  { id: "arithmetic", icon: "◎", key: "navArithmetic" },
  { id: "primes", icon: "ℙ", key: "navPrimes" },
  { id: "trigonometry", icon: "∿", key: "navTrigonometry" },
  { id: "circular", icon: "◌", key: "navCircular" },
  { id: "research", icon: "❖", key: "navResearch" },
  { id: "phases", icon: "φ", key: "navPhases" },
  { id: "modular", icon: "▦", key: "navModular" },
  { id: "helical", icon: "ℋ", key: "navHelical" },
];

const WorkspaceShell: React.FC = () => {
  const { env, setEnv, lang, setLang, computeMetrics, setSelectedNatural, setArithmeticRep, setArithmeticCompareRep } = useObservatory();

  useEffect(() => {
    const openLink = (event?: HashChangeEvent) => {
      const targetHash = event?.newURL ? new URL(event.newURL).hash : window.location.hash;
      let [section, query] = targetHash.split("?");
      if (section === "#naturais") {
        const n = Number(new URLSearchParams(query).get("n"));
        // Keep bookmarks from the retired standalone view working in Layers.
        const target = Number.isInteger(n) && n >= 1 ? Math.min(n, 100_000) : 12;
        section = "#camadas";
        query = `n=${target}&mode=rotation&path=natural`;
        window.history.replaceState(window.history.state, "", `${section}?${query}`);
      }
      if (section === "#dynamics") setEnv("dynamics");
      if (section === "#research") setEnv("research");
      if (section === "#modular") setEnv("modular");
      if (section === "#helicoidal" || section === "#helical") setEnv("helical");
      if (section === "#circular") setEnv("circular");
      if (section === "#trigonometria" || section === "#trig") setEnv("trigonometry");
      if (
        section === "#raios" ||
        section === "#plano" ||
        section === "#camadas" ||
        section === "#triangulos" || section === "#eficiencia" || section === "#semiprimos"
      ) {
        const n = Number(new URLSearchParams(query).get("n"));
        const simplex = section === "#semiprimos";
        setSelectedNatural(Number.isInteger(n) && n >= 1 && n <= 1_000_000 ? n : simplex ? 6 : 16);
        setArithmeticRep(simplex ? "multiplicative" : "euclidean");
        setArithmeticCompareRep(null);
        setEnv("arithmetic");
      }
    };
    openLink();
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, [setEnv, setSelectedNatural, setArithmeticRep, setArithmeticCompareRep]);

  // Keyboard navigation Alt+1..7 between mathematical environments (never while typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < NAV_ITEMS.length) {
        e.preventDefault();
        setEnv(NAV_ITEMS[idx].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setEnv]);

  return (
    <div className="h-dvh w-screen flex flex-col bg-[#080a10] text-slate-100 overflow-hidden font-sans">
      {/* Compact Scientific Top Bar */}
      <header className="h-12 px-2.5 sm:px-3.5 bg-[#0b0e16] border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-mono font-bold text-sm flex items-center justify-center shrink-0">
            ζ
          </div>
          <div className="min-w-0 hidden sm:block xl:hidden min-[1500px]:block">
            <h1 className="text-xs sm:text-sm font-semibold tracking-tight text-white truncate">
              {tr(lang, "appTitle")}
            </h1>
            <p className="text-[10px] text-slate-400 hidden 2xl:block truncate">
              {tr(lang, "appSubtitle")}
            </p>
          </div>
        </div>

        {/* Main Environment Navigation */}
        <nav
          aria-label="Ambientes matemáticos"
          className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-950 border border-slate-800/90 overflow-x-auto max-w-full"
        >
          {NAV_ITEMS.map((item, idx) => {
            const active = env === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setEnv(item.id)}
                aria-label={tr(lang, item.key)}
                aria-pressed={active}
                title={`${tr(lang, item.key)} (Alt+${idx + 1})`}
                className={`px-1.5 sm:px-2 2xl:px-2.5 py-1 rounded-md text-[11.5px] font-mono whitespace-nowrap flex items-center gap-1 cursor-pointer transition ${
                  active
                    ? "bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/35"
                    : "text-slate-400 hover:text-slate-200 border border-transparent"
                }`}
              >
                <span className="opacity-85">{item.icon}</span>
                <span className="hidden xl:inline">{tr(lang, item.key)}</span>
              </button>
            );
          })}
        </nav>

        {/* Language Toggle */}
        <div className="flex items-center p-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] font-mono shrink-0">
          <button
            type="button"
            onClick={() => setLang("pt")}
            className={`px-2 py-0.5 rounded cursor-pointer transition ${
              lang === "pt"
                ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            PT
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`px-2 py-0.5 rounded cursor-pointer transition ${
              lang === "en"
                ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            EN
          </button>
        </div>
      </header>

      {/* Active Mathematical Environment */}
      <main className="flex-1 flex overflow-hidden">
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs font-mono text-slate-400">
              {lang === "pt" ? "Carregando módulo matemático..." : "Loading mathematical module..."}
            </div>
          }
        >
          {env === "observatory" && <ComplexObservatoryEnv />}
          {env === "arithmetic" && <ArithmeticGeometryEnv />}
          {env === "primes" && <PrimeObservatoryEnv />}
          {env === "trigonometry" && <TrigonometryLabEnv />}
          {env === "circular" && <TrigSpinMode />}
          {env === "research" && <ResearchLabEnv />}
          {env === "dynamics" && <PrimeDynamics />}
          {env === "phases" && <ArithmeticPhaseEnv />}
          {env === "modular" && <ModularGeometryEnv />}
          {env === "helical" && <MultiplicativeHelicalFieldEnv />}
        </Suspense>
      </main>

      {/* Discreet Computational Telemetry Bar (ETAPA 11.5) */}
      {env !== "arithmetic" && <footer className="h-6 px-3.5 bg-[#0a0d14] border-t border-slate-800/80 flex items-center justify-between gap-4 text-[10.5px] font-mono text-slate-500 shrink-0 overflow-hidden">
        <div className="flex items-center gap-3 truncate">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                computeMetrics.status === "ready"
                  ? "bg-emerald-400"
                  : computeMetrics.status === "error"
                  ? "bg-rose-400"
                  : "bg-cyan-400 animate-pulse"
              }`}
            />
            <span>{computeMetrics.taskName}</span>
          </span>
          <span className="hidden sm:inline">Res: {computeMetrics.resolution}</span>
          <span className="hidden md:inline">Workers: {computeMetrics.workersUsed}</span>
          {computeMetrics.elapsedMs > 0 && (
            <span className="text-cyan-400/90">{computeMetrics.elapsedMs} ms</span>
          )}
          {computeMetrics.sampleCount > 0 && (
            <span className="hidden lg:inline">
              Amostras: {computeMetrics.sampleCount.toLocaleString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 truncate">
          <span className="hidden md:inline truncate max-w-sm">{computeMetrics.method}</span>
          <span className="text-slate-400">{computeMetrics.precisionNote}</span>
        </div>
      </footer>}
    </div>
  );
};

export function App() {
  return (
    <ObservatoryProvider>
      <WorkspaceShell />
    </ObservatoryProvider>
  );
}
