import { useEffect, useMemo, useRef, useState } from "react";
import type { CanonicalDivisorPair as Pair } from "../../math/arithmeticGeometry";
import { diagonalCircles, type DiagonalCircle as Circle } from "../../math/diagonalCircles";
import { Icon, Tool } from "./GeometryControls";
import { RadiusPlot } from "./RadiusPlot";

interface Props {
  n: number;
  pairs: Pair[];
  selectNatural: (n: number) => void;
  en: boolean;
}

const PAGE = 5;
const pairText = (p: Pair) => `${p.d} × ${p.dBar}`;
const both = (c: Circle) => `${pairText(c.a)}  |  ${pairText(c.b)}`;

export function RadiusExplorer({ n, pairs, selectNatural, en }: Props) {
  // A pinned circle survives changing n. Selection and filter belong to just one n.
  const [pinned, setPinned] = useState<Circle | null>(null);
  const [solo, setSolo] = useState(false);
  const [labels, setLabels] = useState(true);
  const [curve, setCurve] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [selection, setSelection] = useState({ n, filter: -1, index: 0 });
  const current = selection.n === n ? selection : { n, filter: -1, index: 0 };
  if (current !== selection) setSelection(current);
  const { filter, index } = current;
  const full = useMemo(() => diagonalCircles(pairs), [pairs]);
  const family = useMemo(() => filter < 0 ? full : full.filter(c =>
    c.a.index === filter || c.b.index === filter), [full, filter]);
  const circle = family[index];
  const isPinned = !!pinned && !!circle && pinned.a.n === n &&
    pinned.a.index === circle.a.index && pinned.b.index === circle.b.index;
  const reference = isPinned ? null : pinned;
  const plot = useRef<SVGSVGElement>(null);
  const start = Math.floor(index / PAGE) * PAGE;
  const t = (pt: string, english: string) => en ? english : pt;
  const fmt = useMemo(() => new Intl.NumberFormat(en ? "en-US" : "pt-BR", {
    useGrouping: false, maximumFractionDigits: 3,
  }), [en]);
  const show = (num: number) => fmt.format(num);
  const centre = (c: Circle) => `(${show(c.h)}${!en && c.h % 1 ? ";" : ","} ${show(c.h)})`;
  const select = (index: number) => setSelection({ n, filter, index });
  const largest = family[family.length - 1];
  const profile = useMemo(() => {
    if (family.length <= PAGE) return "";
    const max = family[family.length - 1].r;
    return family.map((c, i) => {
      const x = (i * 300 / (family.length - 1)).toFixed(3);
      const y = (46 - 42 * c.r / max).toFixed(3);
      return `${i ? "L" : "M"}${x},${y}`;
    }).join("");
  }, [family]);
  const sampled = !solo && family.length > 120;
  const displayed = useMemo(() => {
    if (solo) return circle ? [circle] : [];
    if (!sampled) return family;
    // Thin the background only. Keep both extrema, and always draw the selection.
    return Array.from({ length: 120 }, (_, i) => family[Math.round(i * (family.length - 1) / 119)]);
  }, [sampled, circle, family, solo]);
  useEffect(() => {
    if (!expanded) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [expanded]);

  function save() {
    if (!plot.current) return;
    const svg = plot.current.cloneNode(true) as SVGSVGElement;
    svg.setAttribute("width", String(plot.current.viewBox.baseVal.width));
    svg.setAttribute("height", String(plot.current.viewBox.baseVal.height));
    const xml = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `raios-n${n}-${circle.a.d}-${circle.b.d}.svg`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!circle) return (
    <div className="rx-empty">
      <Icon name="plot" size={34} />
      <h3>{t("Um único par de fatores", "Only one factor pair")}</h3>
      <p>{t(`Para ${n}, só temos 1 × ${n}. A circunferência diagonal precisa de dois pares distintos.`,
        `For ${n}, there is only 1 × ${n}. A diagonal circle requires two distinct pairs.`)}</p>
      <div>{[10, 16, 60].map(k => <button type="button" key={k} onClick={() => selectNatural(k)}>
        {t("Explorar", "Explore")} {k}</button>)}</div>
      {pinned && <button type="button" onClick={() => setPinned(null)}>{t("Desafixar", "Unpin")} n = {pinned.a.n}</button>}
    </div>
  );

  const pinLabel = pinned ? t("Desafixar", "Unpin") : t("Fixar", "Pin");
  const selected = t("Circunferência selecionada", "Selected circle");
  const digits = (c: Circle) => `√${show(c.r2)}`;
  const graphTitle = `n = ${n} · ${both(circle)} · C = ${centre(circle)} · r = ${digits(circle)}`;
  return (
    <div className={`rx${expanded ? " rx-expanded" : ""}`}>
      <section className="rx-stage" aria-label={t("Circunferências diagonais", "Diagonal circles")}>
        <div className="rx-tools">
          <div className="geo-switch">
            <button type="button" aria-pressed={!solo} onClick={() => setSolo(false)}>{t("Família", "Family")}</button>
            <button type="button" aria-pressed={solo} onClick={() => setSolo(true)}>{t("Isolar", "Isolate")}</button>
          </div>
          <div className="rx-actions">
            <Tool icon="pin" label={pinned ? t("Desafixar referência", "Unpin reference") : t("Fixar para comparar", "Pin to compare")}
              pressed={!!pinned} onClick={() => setPinned(pinned ? null : circle)}><span>{pinLabel}</span></Tool>
            <Tool icon="save" label={t("Exportar gráfico em SVG", "Export SVG plot")} onClick={save} />
            <Tool icon={expanded ? "collapse" : "expand"} label={expanded ? t("Recolher", "Collapse") : t("Expandir", "Expand")}
              onClick={() => setExpanded(!expanded)} />
          </div>
        </div>
        <RadiusPlot circles={displayed} selected={circle} reference={reference} svgRef={plot}
          labels={labels} curve={curve} en={en} title={graphTitle} onSelect={c => select(family.indexOf(c))} />
        <div className="rx-legend">
          <span className="rx-centre">C = {centre(circle)}</span>
          <span><i />r = {digits(circle)}</span>
          <label><input type="checkbox" checked={curve} onChange={e => setCurve(e.target.checked)} /> xy = {n}</label>
          <label><input type="checkbox" checked={labels} onChange={e => setLabels(e.target.checked)} /> {t("Rótulos", "Labels")}</label>
          {sampled && <span className="rx-sample">{t("Amostra de fundo", "Background sample")} · 120 / {family.length}</span>}
        </div>
        {pinned && <div className="rx-reference">
          <span>n = {pinned.a.n} · C = {centre(pinned)} · r = {digits(pinned)}</span>
          <span>{isPinned ? t("Escolha outro raio ou número para comparar.", "Choose another radius or number to compare.") :
            `${pinned.h === circle.h ? t("Mesmo centro · ", "Same centre · ") : ""}Δr ≈ ${show(circle.r - pinned.r)}`}</span>
        </div>}
      </section>
      <div className="rx-side">
        <section className="rx-distribution" aria-label={t("Distribuição dos raios", "Radius distribution")}>
          <div className="rx-heading">
            <h3><Icon name="bars" size={17} />{t("Raios em ordem", "Radii in order")}</h3>
            <span>{family.length} {family.length === 1 ? t("círculo", "circle") : t("círculos", "circles")}</span>
          </div>
          {full.length > PAGE && <label className="rx-filter">
            {t("Filtrar por par", "Filter by pair")}
            <select value={filter} onChange={e => setSelection({ n, filter: +e.target.value, index: 0 })}>
              <option value={-1}>{t("Todos os pares", "All pairs")}</option>
              {pairs.map(p => <option key={p.index} value={p.index}>{pairText(p)}</option>)}
            </select>
          </label>}
          {profile && <div className="rx-profile">
            <svg viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true">
              <path d={`${profile}V48H0Z`} fill="#889bff" opacity=".12" />
              <path d={profile} stroke="#90a8fb" strokeWidth="1.6" fill="none" />
              <path d={`M${300*index/(family.length-1)} 0v50`} stroke="#58e2eb" strokeWidth="2" />
            </svg>
            <input type="range" min={0} max={family.length-1} value={index}
              aria-label={t("Escolher pela ordem do raio", "Choose by radius rank")}
              aria-valuetext={`${index+1} / ${family.length}, r ≈ ${show(circle.r)}`}
              onChange={e => select(Number(e.target.value))} />
            <div><span>{t("Mín.", "Min.")} {show(family[0].r)}</span>
              <span>{t("Máx.", "Max.")} {show(largest.r)}</span></div>
          </div>}
          <div className="rx-bars">
            {family.slice(start, start + PAGE).map((c, i) =>
              <button type="button" key={start+i} aria-pressed={c === circle}
                title={`C = ${centre(c)} · r = ${digits(c)}`}
                onClick={() => select(start+i)}>
                <span>{both(c)}</span><b>{show(c.r)}</b>
                <i><i style={{width: `${c.r * 100 / largest.r}%`}} /></i>
              </button>
            )}
          </div>
          {family.length > PAGE && <div className="rx-pager">
            <Tool label={t("Página anterior", "Previous page")} icon="left" disabled={!start} onClick={() => select(start - PAGE)} />
            <span>{start + 1}–{Math.min(start + PAGE, family.length)} / {family.length}</span>
            <Tool label={t("Próxima página", "Next page")} icon="right" disabled={start+PAGE >= family.length} onClick={() => select(start + PAGE)} />
          </div>}
        </section>
        <section className="rx-detail" aria-label={selected}>
          <div className="rx-heading">
            <h3>{t("Raio selecionado", "Selected radius")}</h3>
            <div className="rx-actions">
              <Tool label={t("Raio anterior", "Previous radius")} icon="left" disabled={!index} onClick={() => select(index-1)} />
              <Tool label={t("Próximo raio", "Next radius")} icon="right" disabled={index >= family.length-1} onClick={() => select(index+1)} />
            </div>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <div className="rx-value"><strong>{digits(circle)}</strong>
              <span>{Number.isInteger(circle.r) ? "=" : "≈"} {show(circle.r)}</span>
            </div>
            <div className="rx-pairs">{both(circle)}</div>
            <dl>
              <div><dt>{t("Centro", "Centre")}</dt><dd>{centre(circle)}</dd></div>
              <div><dt>{t("Diâmetro", "Diameter")}</dt><dd>{Number.isInteger(circle.r*2) ? "" : "≈ "}{show(2*circle.r)}</dd></div>
            </dl>
          </div>
          <details className="rx-proof">
            <summary>{t("Como o raio é calculado?", "How is the radius calculated?")}<Icon name="down" /></summary>
            <p>{t("Para dois pares (a, b) e (c, d) de produto n, o centro é (h, h).",
              "For two pairs (a, b) and (c, d) with product n, the centre is (h, h).")}</p>
            <div>h = (a + b + c + d) / 2 = {show(circle.h)}</div>
            <div>r² = (a² + b² + c² + d²) / 2</div>
            <div>r² = ({circle.a.R} + {circle.b.R}) / 2 = {show(circle.r2)}</div>
            <p>{t("A mesma conta também mostra como o raio depende da diferença entre os fatores.",
              "The same calculation shows how the radius depends on the differences between factors.")}</p>
            <div>r² = 2n + [(b − a)² + (d − c)²] / 2</div>
            <div>r² = {2*n} + ({circle.a.diff}² + {circle.b.diff}²) / 2</div>
            <p>{t("Para o mesmo n, o raio aumenta com a soma dos quadrados dessas diferenças.",
              "For a fixed n, the radius increases with the sum of these squared differences.")}</p>
          </details>
        </section>
      </div>
    </div>
  );
}
