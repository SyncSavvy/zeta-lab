import { RegistryPanel } from "./RegistryPanel";
import React, { useState } from "react";
import type { EpistemologicalTag, ResearchExperiment } from "../../types/math";
import { useObservatory } from "../../state/ObservatoryContext";
import { FUNCTION_REGISTRY } from "../../math/functionRegistry";

const EPISTEMOLOGY_META: Record<EpistemologicalTag, { label: string; cls: string }> = {
  definition: { label: "Definição", cls: "bg-slate-800 text-slate-200 border-slate-600" },
  algebraic_identity: { label: "Identidade Algébrica", cls: "bg-blue-500/15 text-blue-300 border-blue-500/35" },
  theorem: { label: "Teorema Estabelecido", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35" },
  corollary: { label: "Corolário", cls: "bg-teal-500/15 text-teal-300 border-teal-500/35" },
  exact_computed: { label: "Resultado Exato Computado", cls: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35" },
  numerical_approximation: { label: "Aproximação Numérica", cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/35" },
  experimental_observation: { label: "Observação Experimental", cls: "bg-amber-500/15 text-amber-300 border-amber-500/35" },
  conjecture: { label: "Conjectura", cls: "bg-violet-500/15 text-violet-300 border-violet-500/35" },
  open_question: { label: "Questão em Aberto", cls: "bg-pink-500/15 text-pink-300 border-pink-500/35" },
  counterexample: { label: "Contraexemplo", cls: "bg-rose-500/15 text-rose-300 border-rose-500/35" },
};

export const ResearchLabEnv: React.FC = () => {
  const {
    experiments,
    saveExperiment,
    deleteExperiment,
    duplicateExperiment,
    restoreExperiment,
    activeFunction,
    selectedPoint,
    selectedNatural,
    selectedSharedR,
    viewport,
  } = useObservatory();

  const [catalog, setCatalog] = useState(window.location.hash === "#research");
  const [selectedId, setSelectedId] = useState<string>(experiments[0]?.id ?? "");
  const activeExp = experiments.find((e) => e.id === selectedId) ?? experiments[0] ?? null;

  const createFromCurrentState = () => {
    const now = new Date().toISOString();
    const id = `exp-${Date.now()}`;
    const newExp: ResearchExperiment = {
      id,
      title: `Experimento: ${FUNCTION_REGISTRY[activeFunction].symbol} & n = ${selectedNatural}`,
      description: "Snapshot reproduzível capturado do estado ativo do laboratório.",
      motivation: "",
      question: "",
      conjecture: "",
      epistemology: "experimental_observation",
      environment: "observatory",
      functionId: activeFunction,
      naturalNumber: selectedNatural,
      sharedR: selectedSharedR,
      parameters: {
        s_re: Number(selectedPoint.re.toFixed(6)),
        s_im: Number(selectedPoint.im.toFixed(6)),
        reMin: Number(viewport.reMin.toFixed(3)),
        reMax: Number(viewport.reMax.toFixed(3)),
        imMin: Number(viewport.imMin.toFixed(3)),
        imMax: Number(viewport.imMax.toFixed(3)),
        n: selectedNatural,
        R: selectedSharedR,
      },
      interval: `Re[${viewport.reMin.toFixed(2)}, ${viewport.reMax.toFixed(2)}], Im[${viewport.imMin.toFixed(2)}, ${viewport.imMax.toFixed(2)}]`,
      method: FUNCTION_REGISTRY[activeFunction].methodDescription,
      precisionNote: "Double-precision Float64; verificação finita não constitui prova universal.",
      resultsSummary: "",
      observations: "",
      counterexamples: "",
      references: FUNCTION_REGISTRY[activeFunction].references,
      createdAt: now,
      updatedAt: now,
    };
    saveExperiment(newExp);
    setSelectedId(id);
  };

  const exportExperiment = (exp: ResearchExperiment, format: "json" | "md") => {
    let content = "";
    let mime = "text/plain";
    if (format === "json") {
      content = JSON.stringify(exp, null, 2);
      mime = "application/json";
    } else {
      content = `# ${exp.title}

- **Classificação Epistemológica:** ${EPISTEMOLOGY_META[exp.epistemology].label}
- **Ambiente:** ${exp.environment}
- **Função:** ${exp.functionId ?? "N/A"} | **Natural n:** ${exp.naturalNumber ?? "N/A"} | **Circunferência R:** ${exp.sharedR ?? "N/A"}
- **Intervalo:** ${exp.interval ?? "N/A"}
- **Método Computacional:** ${exp.method}
- **Nota de Precisão:** ${exp.precisionNote}

## Descrição & Motivação
${exp.description}

${exp.motivation}

## Pergunta Matemática
${exp.question}

## Conjectura / Enunciado
${exp.conjecture}

## Resultados & Observações
${exp.resultsSummary}

${exp.observations}

## Contraexemplos
${exp.counterexamples || "Nenhum registrado."}

## Parâmetros Reproduzíveis
\`\`\`json
${JSON.stringify(exp.parameters, null, 2)}
\`\`\`

## Referências
${exp.references.map((r) => `- ${r}`).join("\n")}
`;
      mime = "text/markdown";
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exp.id}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (catalog) return <RegistryPanel back={() => setCatalog(false)} />;

  const patchActive = (patch: Partial<ResearchExperiment>) => {
    if (!activeExp) return;
    saveExperiment({ ...activeExp, ...patch });
  };

  return (
    <div className="flex-1 flex max-sm:flex-col overflow-hidden bg-[#080a10] text-slate-100">
      {/* Left Experiments Catalogue */}
      <aside className="w-full sm:w-80 shrink-0 max-sm:max-h-[44%] bg-[#0d1018] border-r border-slate-800/90 flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-slate-800/80 space-y-2.5">
          <div>
            <button className="mb-3 w-full rounded-lg p-2 text-left text-xs text-cyan-200 border border-cyan-600/50 bg-cyan-950/40 cursor-pointer hover:bg-cyan-900/50" onClick={() => setCatalog(true)}>Biblioteca do Prime Research Lab →</button>
            <h2 className="text-sm font-semibold text-white">Research Lab</h2>
            <p className="text-[11px] text-slate-400">
              Caderno de experimentos reproduzíveis & taxonomia epistemológica
            </p>
          </div>
          <button
            type="button"
            onClick={createFromCurrentState}
            className="w-full py-1.5 px-3 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-xs font-mono font-semibold cursor-pointer transition"
          >
            + Capturar estado atual do laboratório
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {experiments.map((exp) => {
            const ep = EPISTEMOLOGY_META[exp.epistemology];
            const isSelected = activeExp?.id === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => setSelectedId(exp.id)}
                className={`w-full text-left p-2.5 rounded-lg border cursor-pointer transition space-y-1 ${
                  isSelected
                    ? "bg-slate-900 border-cyan-500/45"
                    : "bg-slate-950/60 border-slate-800/80 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-semibold text-slate-100 line-clamp-2">
                  {exp.title}
                </div>
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${ep.cls}`}>
                    {ep.label}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{exp.environment}</span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Experiment Editor & Scientific Sheet */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeExp ? (
          <div className="max-w-4xl mx-auto bg-[#0e121b] border border-slate-800/90 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
              <div className="flex-1 min-w-[260px] space-y-2">
                <input
                  type="text"
                  value={activeExp.title}
                  onChange={(e) => patchActive({ title: e.target.value })}
                  className="w-full bg-transparent text-base font-semibold text-white outline-none border-b border-transparent focus:border-cyan-500 pb-0.5"
                />
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <select
                    value={activeExp.epistemology}
                    onChange={(e) =>
                      patchActive({ epistemology: e.target.value as EpistemologicalTag })
                    }
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-cyan-300"
                  >
                    {(Object.keys(EPISTEMOLOGY_META) as EpistemologicalTag[]).map((tag) => (
                      <option key={tag} value={tag} className="bg-slate-950">
                        {EPISTEMOLOGY_META[tag].label}
                      </option>
                    ))}
                  </select>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">Método: {activeExp.method}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => restoreExperiment(activeExp)}
                  className="px-2.5 py-1 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 hover:bg-cyan-500/25 cursor-pointer"
                >
                  Restaurar →
                </button>
                <button
                  type="button"
                  onClick={() => duplicateExperiment(activeExp.id)}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600 cursor-pointer"
                >
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => exportExperiment(activeExp, "md")}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600 cursor-pointer"
                >
                  MD
                </button>
                <button
                  type="button"
                  onClick={() => exportExperiment(activeExp, "json")}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600 cursor-pointer"
                >
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => deleteExperiment(activeExp.id)}
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-rose-400 hover:border-rose-500/50 cursor-pointer"
                >
                  Excluir
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <FieldArea
                label="Pergunta Matemática"
                value={activeExp.question}
                onChange={(v) => patchActive({ question: v })}
              />
              <FieldArea
                label="Conjectura / Enunciado"
                value={activeExp.conjecture}
                onChange={(v) => patchActive({ conjecture: v })}
              />
              <FieldArea
                label="Resultados Obtidos"
                value={activeExp.resultsSummary}
                onChange={(v) => patchActive({ resultsSummary: v })}
              />
              <FieldArea
                label="Observações & Contraexemplos"
                value={activeExp.counterexamples}
                onChange={(v) => patchActive({ counterexamples: v })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs font-mono">
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Parâmetros Reproduzíveis
                </div>
                <pre className="text-[11px] text-cyan-300 overflow-x-auto">
                  {JSON.stringify(activeExp.parameters, null, 2)}
                </pre>
              </div>
              <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-3 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">
                  Precisão & Referências
                </div>
                <div className="text-[11px] text-amber-300/90 font-sans">
                  {activeExp.precisionNote}
                </div>
                <ul className="text-[11px] text-slate-400 list-disc list-inside space-y-0.5 font-sans">
                  {activeExp.references.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-950/40 border border-slate-800/70 rounded-lg px-3 py-2">
              <strong className="text-slate-300">Princípio epistemológico:</strong> Visualizações e verificações em intervalos finitos oferecem evidência computacional ou contraexemplos, mas nunca substituem uma demonstração formal universal.
            </div>
          </div>
        ) : (
          <div className="text-center text-slate-500 py-20 text-sm">
            Crie ou selecione um experimento para começar.
          </div>
        )}
      </div>
    </div>
  );
};

const FieldArea: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
}> = ({ label, value, onChange }) => (
  <label className="block space-y-1">
    <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
      {label}
    </span>
    <textarea
      rows={3}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 text-slate-200 leading-relaxed outline-none focus:border-cyan-500/60 resize-y"
    />
  </label>
);
