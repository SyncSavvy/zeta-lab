import { useEffect, useState } from "react";
import { repo, source, published, type Entry } from "./registry";
const url = "https://github.com/" + repo;
const key = "zeta-lab:public-registry:1";
const types: Record<string, string> = {
  theorem: "Teorema",
  definition: "Definição",
  lemma: "Lema",
  investigation: "Investigação",
  experiment: "Experimento",
  research_question: "Questão",
  open_problem: "Problema aberto",
  conjecture: "Conjectura",
};
const palette: Record<string, string> = {
  theorem: "#6ee7b7", definition: "#67e8f9", lemma: "#c4b5fd",
  investigation: "#93c5fd", experiment: "#fbbf24", research_question: "#f9a8d4",
  open_problem: "#fda4af", conjecture: "#fdba74",
};
const accent = (type: string) => palette[type] ?? "#cbd5e1";
const states: Record<string, string> = {
  VERIFIED_INFORMALLY: "#67e8f9", PROOF_PROPOSED: "#c4b5fd", OPEN: "#fda4af",
  INVESTIGATING: "#93c5fd", UNDER_REVIEW: "#fbbf24", FORMALLY_VERIFIED: "#6ee7b7",
  IN_PROGRESS: "#fbbf24", VERIFIED: "#6ee7b7", NOT_STARTED: "#c4b5fd",
};
function badge(state: string) {
  const color = states[state] ?? "#cbd5e1";
  return {color, backgroundColor: color + "12", borderColor: color + "50"};
}
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
function readCache() {
  try {
    return published(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return [];
  }
}
export function RegistryPanel({ back }: { back: () => void }) {
  const [items, setItems] = useState(readCache);
  const [query, search] = useState("");
  const [type, filter] = useState("");
  const [id, select] = useState("");
  const [refresh, reload] = useState(0);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    let current = true;
    setStatus("loading");
    fetch(source, {
      signal: ctrl.signal,
      credentials: "omit",
      cache: "no-cache",
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!current) return;
        const entries = published(data);
        setItems(entries);
        setStatus("ok");
        try {
          localStorage.setItem(
            key,
            JSON.stringify({ repository: repo, items: entries }),
          );
        } catch {
          /* storage is optional */
        }
      })
      .catch(() => {
        if (current) setStatus("error");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      current = false;
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [refresh]);
  const counts = new Map<string, number>();
  for (const e of items) counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
  const q = fold(query.trim());
  const visible = items.filter(
    (e) =>
      (!type || type === e.type) &&
      fold([e.id, e.title, e.statement, e.domain].join(" ")).includes(q),
  );
  const active = visible.find((e) => e.id === id) ?? visible[0];
  const button =
    "cursor-pointer px-3 py-2 rounded-lg border border-cyan-500/30 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-900/50";
  return (
    <div className="flex-1 min-w-0 overflow-auto p-3 sm:p-6 text-xs text-slate-300 bg-[#080a10]">
      <div className="max-w-6xl mx-auto space-y-4">
        <header className="flex flex-wrap gap-3 items-center">
          <button onClick={back} className={button}>
            ← Caderno local
          </button>
          <h2 className="text-base text-white font-semibold">
            Prime Research Lab
          </h2>
          <a
            className="text-cyan-300 hover:underline"
            target="_blank"
            rel="noreferrer"
            href={url + "/blob/main/research/registry.json"}
          >
            registry.json ↗
          </a>
          <button
            className={button + " ml-auto"}
            onClick={() => reload((x) => x + 1)}
            disabled={status === "loading"}
          >
            Atualizar
          </button>
        </header>
        <p role="status">
          {status === "loading"
            ? "Consultando o GitHub…"
            : status === "ok"
              ? `${items.length} registros publicados · Somente leitura`
              : items.length
                ? "GitHub indisponível. Exibindo a última cópia salva."
                : "Não foi possível consultar o GitHub. Tente atualizar."}
        </p>
        {items.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
          {[...counts].map(([key, count]) => {
            const color = accent(key);
            return <button key={key} type="button" aria-pressed={type === key}
              onClick={() => filter(type === key ? "" : key)}
              className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 cursor-pointer hover:brightness-125"
              style={{ color, borderColor: type === key ? color : color + "42",
                backgroundColor: color + (type === key ? "26" : "0c") }}>
              {types[key] ?? key}
              <span className="font-mono text-[11px] font-semibold">{count}</span>
            </button>;
          })}
        </div>}
        <div className="grid md:grid-cols-[minmax(280px,34%)_1fr] gap-4 items-start">
          <div className="space-y-2 min-w-0">
            <input
              aria-label="Buscar registros"
              className="w-full rounded-lg p-2.5 bg-slate-900 border border-slate-700"
              placeholder="Buscar por ID, título ou enunciado"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div className="flex items-center justify-between">
              <select
                aria-label="Tipo de registro"
                className="bg-slate-900 p-2 rounded"
                value={type}
                onChange={(e) => filter(e.target.value)}
              >
                <option value="">Todos os tipos</option>
                {[...new Set(items.map((e) => e.type))].map((t) => (
                  <option key={t} value={t}>
                    {types[t] ?? t}
                  </option>
                ))}
              </select>
              <span>
                {visible.length} de {items.length}
              </span>
            </div>
            <div
              key={query + type}
              className="space-y-1 overflow-y-auto max-h-48 md:max-h-[58vh]"
            >
              {visible.map((e) => (
                <button
                  key={e.id}
                  aria-pressed={e === active}
                  onClick={() => select(e.id)}
                  className="w-full text-left cursor-pointer border border-l-[3px] rounded-lg p-3 border-slate-800 bg-[#0e1521] hover:bg-slate-900"
                  style={{ borderLeftColor: accent(e.type), ...(e === active && {
                    borderColor: accent(e.type), backgroundColor: accent(e.type) + "14",
                  }) }}
                >
                  <span className="block font-mono mb-1" style={{color:accent(e.type)}}>
                    {e.id} · {types[e.type] ?? e.type}
                  </span>
                  {e.title}
                </button>
              ))}
            </div>
          </div>
          {active ? (
            <article style={{borderTopColor:accent(active.type), backgroundImage:`linear-gradient(135deg, ${accent(active.type)}0e, transparent 55%)`}}
              className="border-t-2 bg-[#0e1521] rounded-xl p-5 space-y-4 border border-slate-800 min-w-0 [overflow-wrap:anywhere]">
              <div className="font-mono" style={{color:accent(active.type)}}>
                {active.id} · {types[active.type] ?? active.type} · {active.domain}
              </div>
              <h3 className="text-lg font-semibold text-white">
                {active.title}
              </h3>
              <div className="flex gap-2 flex-wrap font-mono text-[11px]">
                <span className="border rounded px-2 py-1" style={badge(active.status)}>
                  Status · {active.status}
                </span>
                {active.formalizationStatus && (
                  <span className="border rounded px-2 py-1" style={badge(active.formalizationStatus)}>
                    Formalização · {active.formalizationStatus}
                  </span>
                )}
              </div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed">
                {active.statement}
              </p>
              {active.docPath.startsWith("src/content/docs/") && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-cyan-300 hover:underline"
                  href={
                    url +
                    "/blob/main/" +
                    active.docPath.split("/").map(encodeURIComponent).join("/")
                  }
                >
                  Abrir documento no GitHub ↗
                </a>
              )}
            </article>
          ) : (
            items.length > 0 && <p>Nenhum registro encontrado.</p>
          )}
        </div>
      </div>
    </div>
  );
}
