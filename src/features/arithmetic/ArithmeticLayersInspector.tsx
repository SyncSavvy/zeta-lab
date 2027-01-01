import { RelativePhases } from "../phases/RelativePhases";
import {type RotationMode} from "../../math/layerRotation";
import React, { useMemo } from "react";
import { MathView } from "../../components/MathView";
import {
  evaluateLayerCell,
  formatDecimal6,
  formatLayerCellValue,
  getColumnSummary,
  getLayerColor,
  getNearestOccupiedInLayer,
  type ArithmeticLayerCell,
} from "../../math/arithmeticLayers";

interface ArithmeticLayersInspectorProps {
  origin?: number | null;
  mode: RotationMode | null;
  arc: boolean;
  selectedCell: { n: number; a: number } | null;
  selectedColumn: number | null;
  selectedLayer: number | null;
  pinnedLayer: number | null;
  hideClassification: boolean;
  en: boolean;
  onSelectCell: (n: number, a: number) => void;
  onSelectColumn: (n: number) => void;
  onSyncGlobalN: (n: number) => void;
  onPinLayer: (a: number | null) => void;
  onHighlightK: (k: number) => void;
}

const MiniChordDiagram: React.FC<{ cell: ArithmeticLayerCell; en: boolean; arc: boolean }> = ({
  cell,
  arc,
  en,
}) => {
  if (cell.state !== "occupied" || cell.b === null || cell.c === null) return null;
  const { n, a, b, c, exactLabel, isBirth } = cell;
  const maxCoord = Math.max(b, 2) * 1.16;
  const pad = 22;
  const size = 180;
  const inner = size - pad * 2;
  const toX = (v: number) => pad + (v / maxCoord) * inner;
  const toY = (v: number) => size - pad - (v / maxCoord) * inner;

  const hyperbolaPath = useMemo(() => {
    const pts: string[] = [];
    const xMin = Math.max(n / maxCoord, 0.15);
    const xMax = maxCoord;
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = xMin * Math.pow(xMax / xMin, t);
      const y = n / x;
      if (y <= maxCoord) {
        pts.push(`${pts.length === 0 ? "M" : "L"}${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
      }
    }
    return pts.join(" ");
  }, [n, maxCoord]);

  const ax = toX(a);
  const ay = toY(b);
  const bx = toX(b);
  const by = toY(a);
  const mx = toX(c);
  const my = toY(c);

  return (
    <div className="bg-[#080d17] border border-slate-800/90 rounded-lg p-2">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1 px-1">
        <span>{arc ? (en ? "90° arc and chord" : "Arco de 90° e corda") : en ? "Symmetric chord (1:1)" : "Corda simétrica (1:1)"}</span>
        <span className="text-amber-300">d = {exactLabel}</span>
      </div>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[188px] mx-auto block"
        role="img"
        aria-label={en ? `Chord for n=${n}, pair (${a},${b})` : `Corda para n=${n}, par (${a},${b})`}
      >
        {/* Axes */}
        <line x1={pad} y1={size - pad} x2={size - 8} y2={size - pad} stroke="#334155" strokeWidth="1" />
        <line x1={pad} y1={size - pad} x2={pad} y2={8} stroke="#334155" strokeWidth="1" />
        {/* Diagonal y = x */}
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(maxCoord)}
          y2={toY(maxCoord)}
          stroke="#475569"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        {/* Hyperbola xy = n */}
        {hyperbolaPath && (
          <path d={hyperbolaPath} fill="none" stroke="#38bdf8" strokeOpacity="0.6" strokeWidth="1.2" />
        )}
        {arc && !isBirth && (
          <g>
            <path d={`M ${ax} ${ay} V ${by} H ${bx}`} stroke="#64748b" strokeDasharray="3 3" fill="none" />
            <path d={`M ${ax} ${ay} A ${bx-ax} ${bx-ax} 0 0 1 ${bx} ${by}`} stroke="#5eead4" strokeWidth="2.2" fill="none" />
          </g>
        )}
        {/* Symmetric chord */}
        {!isBirth && (
          <line
            x1={ax}
            y1={ay}
            x2={bx}
            y2={by}
            stroke="#fbbf24"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}
        {/* Endpoints A=(a,b) & B=(b,a) */}
        <circle cx={ax} cy={ay} r={isBirth ? 4.5 : 3.4} fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.4" />
        {!isBirth && (
          <circle cx={bx} cy={by} r={3.4} fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.4" />
        )}
        {/* Midpoint M=(c,c) */}
        <rect
          x={mx - 3}
          y={my - 3}
          width={6}
          height={6}
          transform={`rotate(45 ${mx} ${my})`}
          fill="#a78bfa"
          stroke="#0f172a"
          strokeWidth="0.9"
        />
        {/* Crisp non-overlapping labels */}
        <text x={Math.min(ax + 6, size - 44)} y={Math.max(ay - 5, 13)} fill="#fde68a" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          ({a},{b})
        </text>
        {!isBirth && (
          <text x={Math.min(bx - 16, size - 44)} y={Math.min(by + 13, size - 4)} fill="#fde68a" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
            ({b},{a})
          </text>
        )}
        <text x={Math.max(pad + 3, mx - 26)} y={Math.min(my + 13, size - 6)} fill="#c4b5fd" fontSize="9" fontFamily="JetBrains Mono, monospace">
          M({Number.isInteger(c) ? c : c.toFixed(1)})
        </text>
      </svg>
    </div>
  );
};

export const ArithmeticLayersInspector: React.FC<ArithmeticLayersInspectorProps> = ({
  mode,
  origin = null,
  arc,
  selectedCell,
  selectedColumn,
  selectedLayer,
  pinnedLayer,
  hideClassification,
  en,
  onSelectCell,
  onSelectColumn,
  onSyncGlobalN,
  onPinLayer,
  onHighlightK,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  const cell = useMemo(
    () => (selectedCell ? evaluateLayerCell(selectedCell.n, selectedCell.a) : null),
    [selectedCell]
  );

  const colN = selectedCell?.n ?? selectedColumn;
  const colSummary = useMemo(
    () => (colN !== null ? getColumnSummary(colN) : null),
    [colN]
  );

  const fmtNum = (v: number) => {
    const s = Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
    return en ? s : s.replace(".", ",");
  };

  return (
    <aside className="bg-[#0e1521] border border-[#233044] rounded-xl p-3.5 space-y-3.5 text-xs">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
        <div className="font-semibold text-slate-100 text-[13px]">
          {t("Inspetor da Tabela", "Table Inspector")}
        </div>
        {colN !== null && (
          <button
            type="button"
            onClick={() => onSyncGlobalN(colN)}
            className="px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 font-mono text-[11px] cursor-pointer transition"
            title={t("Definir como número global no Zeta Lab", "Set as global number in Zeta Lab")}
          >
            {t(`Sincronizar n=${colN}`, `Sync n=${colN}`)}
          </button>
        )}
      </div>

      {/* Cell details */}
      {cell ? (
        cell.state === "occupied" && cell.b !== null && cell.k !== null && cell.d !== null && cell.c !== null ? (
          <div className="space-y-2.5">
            <RelativePhases n={cell.n} layer={cell.a} inspector />
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 font-mono">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: cell.isBirth ? "#fbbf24" : getLayerColor(cell.a) }}
                />
                <span className="text-white font-semibold">
                  n = {cell.n} · a = {cell.a}
                </span>
                {cell.isBirth && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-semibold">
                    {t("Nascimento", "Birth")} ({arc && origin === null ? "L" : "d"} = 0)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onHighlightK(cell.k!)}
                className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 font-mono text-[10px] cursor-pointer"
              >
                {t(`Destacar família k=${cell.k}`, `Highlight family k=${cell.k}`)}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-slate-500">{t("Produto a·b = n", "Product a·b = n")}</div>
                <div className="text-slate-100 font-semibold">
                  {cell.a} × {cell.b} = {cell.n}
                </div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-slate-500">{t("Diferença k = b − a", "Difference k = b − a")}</div>
                <div className="text-amber-300 font-semibold">
                  k = {cell.k}
                </div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-slate-500">{t("Distância exata", "Exact distance")}</div>
                <div className="text-cyan-300 font-semibold">d = {cell.exactLabel}</div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-slate-500">{t("Distância decimal", "Decimal distance")}</div>
                <div className="text-slate-200">{formatDecimal6(cell.d, en)}</div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-slate-500">{t("Coordenadas", "Coordinates")}</div>
                <div className="text-slate-200">
                  ({cell.a},{cell.b}) ↔ ({cell.b},{cell.a})
                </div>
              </div>
              <div className="bg-slate-950/70 border border-slate-800 rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-slate-500">{t("Ponto médio M=(c,c)", "Midpoint M=(c,c)")}</div>
                <div className="text-violet-300">
                  ({fmtNum(cell.c)}; {fmtNum(cell.c)})
                </div>
              </div>
            </div>

            {mode && (
              <div className="bg-cyan-950/30 p-2 rounded-md font-mono text-cyan-200">
                <p>θ = {formatLayerCellValue(cell, "degrees", en, origin)} · {formatLayerCellValue(cell, "rotation", en, origin)}</p>
                <p>eⁱᶿ = {formatLayerCellValue(cell, "complex", en, origin)} · T = {4*cell.a}</p>
                <p>k√2 · eⁱᶿ = {formatLayerCellValue(cell, "spiral", en, origin)}</p>
              </div>
            )}
            {arc && (
              <div className="rounded-md border border-teal-500/30 bg-teal-950/30 px-2.5 py-2 font-mono">
                <div className="text-teal-200">
                  {t("Arco de 90°", "90° arc")} · L = {formatLayerCellValue(cell, "arc", en, origin)}
                  {origin === null && cell.k > 0 && ` ≈ ${formatDecimal6(cell.k * Math.PI / 2, en)}`}
                </div>
                <div className="text-[11px] text-slate-300">
                  {t("Centro", "Center")} ({cell.a},{cell.a}) · {t("raio", "radius")} k = {cell.k}
                </div>
              </div>
            )}

            {/* Fundamental identity n = c² - d²/8 */}
            <div className="bg-[#090f1a] border border-slate-800/90 rounded-lg p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{t("Identidade fundamental", "Fundamental identity")}</span>
                <span className="text-emerald-400 font-mono">
                  {cell.chordIdentityExact && cell.positionIdentityExact ? "✓ BigInt" : "—"}
                </span>
              </div>
              <div className="overflow-x-auto">
                <MathView
                  math={`n = c^2 - \\frac{d^2}{8} \\implies ${cell.n} = ${cell.c}^2 - \\frac{(${cell.latexLabel})^2}{8} = ${cell.cSquared} - ${cell.dSquaredOver8} = ${cell.n}`}
                  className="text-amber-200 text-xs"
                />
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                {t(
                  `Posição na camada: n = ${cell.a}² + ${cell.a}·${cell.k} = ${cell.n}. Distância d é distinta do raio de circunferência.`,
                  `Layer position: n = ${cell.a}² + ${cell.a}·${cell.k} = ${cell.n}. Chord distance d is distinct from circle radii.`
                )}
              </div>
            </div>

            <MiniChordDiagram arc={arc} cell={cell} en={en} />
          </div>
        ) : cell.state === "empty" ? (
          (() => {
            const nearest = getNearestOccupiedInLayer(cell.n, cell.a);
            const qText = Number.isInteger(cell.quotient)
              ? String(cell.quotient)
              : cell.quotient.toFixed(4).replace(/\.?0+$/, "");
            const qDisplay = en ? qText : qText.replace(".", ",");
            return (
              <div className="space-y-2.5 bg-[#0a101c] border border-slate-800 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-slate-200 font-semibold">
                    n = {cell.n} · a = {cell.a}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                    {t("Célula vazia", "Empty cell")}
                  </span>
                </div>
                <div className="font-mono text-[12px] space-y-1 text-slate-300 bg-slate-950/70 rounded p-2 border border-slate-800/80">
                  <div>
                    {cell.n} / {cell.a} = <span className="text-rose-300">{qDisplay}</span>
                  </div>
                  <div>
                    {cell.n} mod {cell.a} = <span className="text-amber-300">{cell.remainder}</span>
                  </div>
                </div>
                <p className="text-slate-400 leading-relaxed">
                  {t(
                    "Não existe um par inteiro nessa camada (a não divide n). Espaço vazio é estrutural e nunca equivale a distância zero.",
                    "No integer factor pair exists in this layer (a does not divide n). An empty slot is structural and never equals zero distance."
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {nearest.prev !== null && (
                    <button
                      type="button"
                      onClick={() => onSelectCell(nearest.prev!, cell.a)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-[11px] cursor-pointer"
                    >
                      ← {t("Anterior na camada", "Prev in layer")}: n={nearest.prev}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectCell(nearest.next, cell.a)}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-[11px] cursor-pointer"
                  >
                    {t("Próxima na camada", "Next in layer")}: n={nearest.next} →
                  </button>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="space-y-2.5 bg-[#090d16] border border-slate-800/80 rounded-lg p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-slate-200 font-semibold">
                n = {cell.n} · a = {cell.a}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-400 text-[10px] font-mono">
                {t("Anterior ao nascimento", "Before birth")}
              </span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              {t(
                `A camada a = ${cell.a} nasce apenas em n = a² = ${cell.birthN} (pois ${cell.n} < ${cell.birthN}). Faltam ${cell.birthN - cell.n} unidade(s).`,
                `Layer a = ${cell.a} is born at n = a² = ${cell.birthN} (since ${cell.n} < ${cell.birthN}), ${cell.birthN - cell.n} step(s) ahead.`
              )}
            </p>
            <button
              type="button"
              onClick={() => onSelectCell(cell.birthN, cell.a)}
              className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-mono text-[11px] cursor-pointer"
            >
              {t(`Ir para nascimento (${cell.birthN}, a=${cell.a}) →`, `Jump to birth (${cell.birthN}, a=${cell.a}) →`)}
            </button>
          </div>
        )
      ) : (
        <div className="text-slate-400 bg-[#0a101c] border border-slate-800/80 rounded-lg p-3 leading-relaxed">
          {t(
            "Clique em qualquer célula (ocupada, vazia ou pré-nascimento), no cabeçalho de um número n ou no rótulo de uma camada a para inspecionar sua estrutura exata.",
            "Click any cell (occupied, empty, or before birth), a natural number n header, or a layer a label to inspect its exact structure."
          )}
        </div>
      )}

      {/* Selected Column Summary */}
      {colSummary && (
        <div className="border-t border-slate-800/80 pt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-200 font-semibold">
              {t(`Coluna n = ${colSummary.n}`, `Column n = ${colSummary.n}`)}
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {colSummary.occupiedCount} {t("camadas", "layers")} = ⌈τ({colSummary.n})/2⌉ (τ={colSummary.tau})
            </span>
          </div>

          {!hideClassification && (
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {colSummary.isPrime && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-300">
                  {t("Primo (0 camadas internas)", "Prime (0 internal layers)")}
                </span>
              )}
              {colSummary.isPerfectSquare && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300">
                  {t(`Quadrado (${colSummary.birthLayer}²)`, `Square (${colSummary.birthLayer}²)`)}
                </span>
              )}
              {colSummary.n === 1 && (
                <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                  {t("Unidade (nascimento de a=1)", "Unit (birth of a=1)")}
                </span>
              )}
            </div>
          )}

          <div className="space-y-1 max-h-[180px] overflow-y-auto pr-1">
            {colSummary.occupiedLayers.map((a) => {
              const oc = evaluateLayerCell(colSummary.n, a);
              const active = selectedCell?.n === colSummary.n && selectedCell?.a === a;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => onSelectCell(colSummary.n, a)}
                  className={`w-full flex items-center justify-between px-2 py-1 rounded border text-left font-mono text-[11px] cursor-pointer transition ${
                    active
                      ? "bg-amber-500/15 border-amber-400/50 text-amber-100"
                      : "bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: oc.isBirth ? "#fbbf24" : getLayerColor(a) }}
                    />
                    <span>
                      a={a} ({oc.pairLabel})
                    </span>
                  </span>
                  <span className={oc.isBirth ? "text-amber-300 font-semibold" : "text-cyan-300"}>
                    {mode || arc ? formatLayerCellValue(oc, mode ?? "arc", en, origin) : oc.exactLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Layer Progression Info */}
      {selectedLayer !== null && (
        <div className="border-t border-slate-800/80 pt-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-200 flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: getLayerColor(selectedLayer) }}
              />
              {t(`Camada a = ${selectedLayer}`, `Layer a = ${selectedLayer}`)}
            </span>
            {selectedLayer >= 2 && (
              <button
                type="button"
                onClick={() => onPinLayer(pinnedLayer === selectedLayer ? null : selectedLayer)}
                className={`px-2 py-0.5 rounded border font-mono text-[10px] cursor-pointer ${
                  pinnedLayer === selectedLayer
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                    : "bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
                }`}
              >
                {pinnedLayer === selectedLayer
                  ? t("Desafixar", "Unpin")
                  : t("Fixar camada", "Pin layer")}
              </button>
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-400 space-y-0.5">
            <div>
              {t("Nascimento", "Birth")}: n = {selectedLayer}² = {selectedLayer * selectedLayer} ({arc && origin === null ? "L" : "d"} = 0)
            </div>
            <div>
              {t("Progressão", "Progression")}: n = {selectedLayer * selectedLayer} + {selectedLayer}k ·{" "}
              {t("Vazios entre ocupações", "Empty gap")}: {selectedLayer - 1}
            </div>
            <div>
              {t("Recorrência", "Recurrence")}: {arc ? "L" : "D"}_{selectedLayer}(n + {selectedLayer}) = {arc ? "L" : "D"}_{selectedLayer}(n) + {arc ? "π/2" : "√2"}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectColumn(selectedLayer * selectedLayer)}
            className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            {t(`Ir para n = ${selectedLayer * selectedLayer} →`, `Jump to n = ${selectedLayer * selectedLayer} →`)}
          </button>
        </div>
      )}
    </aside>
  );
};
