import { PendulumZeta } from "./PendulumZeta";
import {LayerDials} from "./LayerDials";
import {rotations,type RotationMode} from "../../math/layerRotation";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  buildArithmeticLayersCsv,
  evaluateLayerCell,
  formatLayerCellValue,
  getColumnSummary,
  getConstantKCells,
  getLayerColor,
  getMaxLayerForRange,
  type ArithmeticColumnSummary,
  type LayerDisplayMode,
} from "../../math/arithmeticLayers";
import {
  INTEGER_LIMIT, INTEGER_LAYERS, buildIntegerLayersCsv, integerTableCell, formatIntegerLayerCell, integerLayerFormula,
} from "../../math/integerLayers";
import { IntegerLayersInspector } from "./IntegerLayersInspector";
import { isPrime } from "../../math/engine";
import { ArithmeticLayersInspector } from "./ArithmeticLayersInspector";
import { ArithmeticLayersWavePanel } from "./ArithmeticLayersWavePanel";

type RangePreset = "30" | "100" | "500" | "1000" | "10000" | "custom";
type CellDensity = "compact" | "normal" | "comfortable";
type SubViewMode = "table" | "waves" | "split" | "integers" | "pendulum";
type PatternHighlight =
  | "none"
  | "births"
  | "progression"
  | "no_internal"
  | "high_occupancy"
  | "simultaneous"
  | "constant_k"
  | "first_last"
  | "empty_runs";

interface ArithmeticLayersViewProps {
  globalN: number;
  initialLayer: number;
  onSelectGlobalN: (n: number, layer?: number) => void;
  en: boolean;
}

const LEFT_COL_W = 92;
const HEADER_MAX_ROW_H = 34;
const HEADER_NAT_ROW_H = 34;

const DENSITY_BASE: Record<CellDensity, { w: number; h: number; font: number }> = {
  compact: { w: 48, h: 28, font: 10.5 },
  normal: { w: 66, h: 34, font: 11.5 },
  comfortable: { w: 84, h: 42, font: 12.5 },
};

const DISPLAY_MODES: { id: LayerDisplayMode; pt: string; en: string }[] = [
  { id: "radical", pt: "Radical (14√2)", en: "Radical (14√2)" },
  { id: "logRatio", pt: "Fases · ln(b/a)", en: "Phases · ln(b/a)" },
  { id: "arc", pt: "Arco (π/2)", en: "Arc (π/2)" },
  { id: "degrees", pt: "Graus", en: "Degrees" },
  { id: "rotation", pt: "Rotação", en: "Rotation" },
  { id: "complex", pt: "Complexo", en: "Complex" },
  { id: "spiral", pt: "Espiral", en: "Spiral" },
  { id: "coeff", pt: "Coeficiente (14)", en: "Coeff (14)" },
  { id: "decimal", pt: "Decimal", en: "Decimal" },
  { id: "pair", pt: "Par (a×b)", en: "Pair (a×b)" },
  { id: "binary", pt: "Binária", en: "Binary" },
  { id: "heatmap", pt: "Mapa de calor", en: "Heatmap" },
  { id: "dots", pt: "Apenas pontos", en: "Dots only" },
];

export const ArithmeticLayersView: React.FC<ArithmeticLayersViewProps> = ({
  globalN,
  initialLayer,
  onSelectGlobalN,
  en,
}) => {
  const t = (pt: string, eng: string) => (en ? eng : pt);

  // The global selection is positive. Keep the sign and zero local to ℤ.
  const [subView, setSubView] = useState<SubViewMode>(() => {
    const path = new URLSearchParams(window.location.hash.split("?")[1]).get("path");
    return path === "pendulum" || path === "integers" ? path : "table";
  });
  const pendulum = subView === "pendulum";
  const integers = subView === "integers";
  const [limit, setLimit] = useState(12);
  const [layerCount, setLayerCount] = useState(12);
  const [inverted, setInverted] = useState(false);
  const [reference, setReference] = useState<"layer" | "zero" | "custom">("layer");
  const [initialAngle, setInitialAngle] = useState("0");
  const origin = reference === "layer" ? null : reference === "zero" ? 0 : Number(initialAngle) % 360 || 0;
  const [integerCell, setIntegerCell] = useState({ n: 0, a: 1 });
  const [focusRequest, setFocusRequest] = useState(0);

  // Range configuration (default 1–30 so mandatory examples 12,15,16,28,30 are immediately visible)
  const [rangePreset, setRangePreset] = useState<RangePreset>("30");
  const [naturalStart, setStartN] = useState(1);
  const [naturalEnd, setEndN] = useState(30);
  const startN = integers ? -limit : naturalStart;
  const endN = integers ? limit : naturalEnd;
  const [customStart, setCustomStart] = useState("1");
  const [customEnd, setCustomEnd] = useState("60");

  // Display & Navigation state
  const [continuous, setContinuous] = useState(() => new URLSearchParams(window.location.hash.split("?")[1]).get("path") === "continuous");
  const [naturalPath, setNaturalPath] = useState(() =>
    new URLSearchParams(window.location.hash.split("?")[1]).get("path") === "natural"
  );
  const modeFromLink = (): LayerDisplayMode => {
    const param = new URLSearchParams(window.location.hash.split("?")[1]).get("mode");
    return DISPLAY_MODES.find(m => m.id === param)?.id ?? "radical";
  };
  const [displayMode, setDisplayMode] = useState<LayerDisplayMode>(modeFromLink);
  useEffect(() => {
    const openLink = () => {
      const [section, query] = window.location.hash.split("?");
      if (section !== "#camadas") return;
      const path = new URLSearchParams(query).get("path");
      if (path === "pendulum") setSubView("pendulum");
      else if (path === "integers") {
        setDisplayMode(modeFromLink());
        setSubView("integers");
      } else if (integers || pendulum) {
        setDisplayMode(modeFromLink());
        setNaturalPath(path === "natural");
        setContinuous(path === "continuous");
        setSubView("table");
      }
    };
    window.addEventListener("hashchange", openLink);
    return () => window.removeEventListener("hashchange", openLink);
  }, [integers, pendulum]);
  useEffect(() => {
    if (window.location.hash.split("?")[0] !== "#camadas" && !integers && !pendulum) return;
    const suffix = displayMode === "radical" ? "" : `&mode=${displayMode}`;
    window.history.replaceState(window.history.state, "", `#camadas?n=${globalN}${suffix}${pendulum ? "&path=pendulum" : integers ? "&path=integers" : continuous ? "&path=continuous" : naturalPath ? "&path=natural" : ""}`);
  }, [displayMode, globalN, naturalPath, continuous, integers, pendulum]);
  const arc = displayMode === "arc";
  const mode = displayMode in rotations ? displayMode as RotationMode : null;
  const logMode = displayMode === "logRatio";
  const formula = integers ? integerLayerFormula(displayMode, origin) : logMode ? "u = ln(b/a) · θ = tu" : mode ? rotations[mode] : arc ? "L_a(n) = (n/a − a)π/2" : "D_a(n) = (n/a − a)√2";
  const [density, setDensity] = useState<CellDensity>("normal");
  const [zoomX, setZoomX] = useState(1);
  const [zoomY, setZoomY] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  // Blind exploration / classification & prime toggles
  const [hideClassification, setHideClassification] = useState(false);
  const [hidePrimes, setHidePrimes] = useState(false);
  const [syncGlobal, setSyncGlobal] = useState(true);

  // Interactive selection & hover
  const [naturalCell, setSelectedCell] = useState<{ n: number; a: number } | null>({
    n: globalN,
    a: initialLayer,
  });
  const [naturalColumn, setSelectedColumn] = useState<number | null>(globalN);
  const [naturalLayer, setSelectedLayer] = useState<number | null>(initialLayer);
  const selectedCell = integers ? integerCell : naturalCell;
  const selectedColumn = integers ? integerCell.n : naturalColumn;
  const selectedLayer = integers ? integerCell.a : naturalLayer;
  const [pinnedLayer, setPinnedLayer] = useState<number | null>(null);
  const [hovered, setHovered] = useState<{ n: number; a: number } | null>(null);
  const [jumpInput, setJumpInput] = useState("");

  // Pattern Explorer state
  const [patternsOpen, setPatternsOpen] = useState(false);
  const [patternMode, setPatternMode] = useState<PatternHighlight>("none");
  const [constantK, setConstantK] = useState(1);
  const [showKCurves, setShowKCurves] = useState(true);
  const [simLayers, setSimLayers] = useState<number[]>([2, 3]);

  // Scroll & virtualization state
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollPos, setScrollPos] = useState({ left: 0, top: 0 });
  const [viewport, setViewport] = useState({ w: 960, h: 460 });
  const rafScrollRef = useRef<number | null>(null);

  // Drag-to-pan ref
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  // Measure scroll viewport
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const updateSize = () => {
      setViewport({ w: el.clientWidth || 960, h: el.clientHeight || 460 });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullscreen, subView]);

  // Compute dimensions
  const baseDims = DENSITY_BASE[density];
  const cellW = Math.round(Math.max(24, Math.min(140, baseDims.w * zoomX)));
  const cellH = Math.round(Math.max(20, Math.min(68, baseDims.h * zoomY)));
  const fontSize = Math.max(9, Math.min(14, baseDims.font * Math.min(zoomX, zoomY)));

  // Active columns (never compacted when hidePrimes === false!)
  const visibleNaturals = useMemo(() => {
    if (!hidePrimes) return null; // Fast O(1) arithmetic indexing: startN + colIndex
    const arr: number[] = [];
    for (let n = startN; n <= endN; n++) {
      if (!isPrime(Math.abs(n))) arr.push(n);
    }
    return arr;
  }, [startN, endN, hidePrimes]);

  const totalCols = visibleNaturals ? visibleNaturals.length : Math.max(0, endN - startN + 1);
  const colToN = useCallback(
    (idx: number) => (visibleNaturals ? visibleNaturals[idx] : startN + idx),
    [visibleNaturals, startN]
  );

  const nToColIndex = useCallback(
    (n: number): number => {
      if (!visibleNaturals) {
        if (n < startN || n > endN) return -1;
        return n - startN;
      }
      // Binary search in sorted visibleNaturals
      let lo = 0;
      let hi = visibleNaturals.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const val = visibleNaturals[mid];
        if (val === n) return mid;
        if (val < n) lo = mid + 1;
        else hi = mid - 1;
      }
      return -1;
    },
    [visibleNaturals, startN, endN]
  );

  // Layers a = 2 .. maxLayer
  const maxLayer = integers ? layerCount : getMaxLayerForRange(endN, 5);
  const totalBodyRows = Math.max(1, maxLayer - 1); // layers a = 2..maxLayer
  const pinnedOffsetH = pinnedLayer !== null && pinnedLayer >= 2 && pinnedLayer <= maxLayer ? cellH : 0;
  const stickyHeaderH = HEADER_MAX_ROW_H + HEADER_NAT_ROW_H + pinnedOffsetH;

  // Virtualized slice bounds
  const colOverscan = 4;
  const rowOverscan = 3;
  const startCol = Math.max(0, Math.floor(scrollPos.left / cellW) - colOverscan);
  const endCol = Math.min(
    totalCols - 1,
    Math.ceil((scrollPos.left + Math.max(200, viewport.w - LEFT_COL_W)) / cellW) + colOverscan
  );
  const startRow = Math.max(0, Math.floor(scrollPos.top / cellH) - rowOverscan);
  const endRow = Math.min(
    totalBodyRows - 1,
    Math.ceil((scrollPos.top + Math.max(160, viewport.h - stickyHeaderH)) / cellH) + rowOverscan
  );

  const visibleColIndices = useMemo(() => {
    const arr: number[] = [];
    for (let i = startCol; i <= endCol; i++) arr.push(i);
    return arr;
  }, [startCol, endCol]);

  const visibleLayers = useMemo(() => {
    const arr: number[] = [];
    for (let r = startRow; r <= endRow; r++) arr.push(r + 2);
    return arr;
  }, [startRow, endRow]);

  // Cache column summaries ONLY for the currently visible columns (<= ~40 columns at a time!)
  const visibleSummaries = useMemo(() => {
    const map = new Map<number, ArithmeticColumnSummary>();
    for (const ci of visibleColIndices) {
      const n = colToN(ci);
      if (n !== undefined && n !== 0) map.set(n, getColumnSummary(Math.abs(n)));
    }
    return map;
  }, [visibleColIndices, colToN, integers]);

  // Constant-k family cells in range (for pattern highlighting + SVG curve overlay)
  const constantKCells = useMemo(() => {
    if (patternMode !== "constant_k") return [];
    const positive = getConstantKCells(constantK, startN, endN, maxLayer);
    return integers ? [...positive.map(c => ({ ...c, n: -c.n, b: -c.b })), ...positive] : positive;
  }, [patternMode, constantK, startN, endN, maxLayer, integers]);

  const constantKKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const c of constantKCells) set.add(`${c.n}:${c.a}`);
    return set;
  }, [constantKCells]);

  // First & last visible occupation in [startN, endN] for each visible layer
  const firstLastByLayer = useMemo(() => {
    if (patternMode !== "first_last") return new Map<number, { first: number; last: number }>();
    const map = new Map<number, { first: number; last: number }>();
    const layersToCheck = [1, ...visibleLayers];
    for (const a of layersToCheck) {
      if (integers) {
        const last = !inverted && endN < a*a ? 0 : Math.floor(endN / a) * a;
        map.set(a, {first: -last, last});
        continue;
      }
      const birth = a * a;
      if (endN < birth) continue;
      const first = startN <= birth ? birth : birth + Math.ceil((startN - birth) / a) * a;
      const last = Math.floor(endN / a) * a;
      if (first <= endN && last >= first) {
        map.set(a, { first, last });
      }
    }
    return map;
  }, [patternMode, visibleLayers, startN, endN, integers, inverted]);

  const prevGlobalRef = useRef(globalN);
  const updateGlobal = (n: number, a: number) => {
    if (n === 0) return;
    prevGlobalRef.current = Math.abs(n);
    onSelectGlobalN(Math.abs(n), a);
  };

  // Keep a positive counterpart even when the user explores the left half.
  // Zero has no counterpart, so it never overwrites the natural selection.
  const selectInteger = (n: number, a: number, notify = true) => {
    setIntegerCell({ n, a });
    if (n === 0) return;
    const magnitude = Math.abs(n);
    setSelectedColumn(magnitude);
    const counterpart = inverted && a * a > magnitude && magnitude % a === 0 ? magnitude / a : a;
    setSelectedCell({ n: magnitude, a: counterpart });
    setSelectedLayer(counterpart);
    if (notify && syncGlobal) updateGlobal(n, counterpart);
  };
  const goToInteger = (n: number, a = 1, notify = true) => {
    if (!Number.isInteger(n) || Math.abs(n) > INTEGER_LIMIT) return;
    const radius = Math.max(limit, Math.abs(n));
    if (hidePrimes && isPrime(Math.abs(n))) setHidePrimes(false);
    setLimit(radius);
    setLayerCount(old => Math.max(old, a, radius > limit ? getMaxLayerForRange(radius) : 1));
    selectInteger(n, a, notify);
    setFocusRequest(id => id + 1);
  };
  const resizeIntegers = (radius: number, layers: number) => {
    setLimit(radius);
    setLayerCount(layers);
    if (pinnedLayer !== null && pinnedLayer > layers) setPinnedLayer(null);
    const n = Math.abs(integerCell.n) <= radius ? integerCell.n : 0;
    selectInteger(n, Math.min(integerCell.a, layers), false);
    setFocusRequest(id => id + 1);
  };
  // Use the filtered column index for both tables. A raw n offset is wrong
  // whenever primes on either side of zero have been removed.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !selectedCell) return;
    const { n, a } = selectedCell;
    let index = nToColIndex(n);
    if (index < 0 && hidePrimes && isPrime(Math.abs(n))) {
      index = nToColIndex(n + 1);
      if (index < 0) index = nToColIndex(n - 1);
    }
    if (index < 0) return;
    el.scrollLeft = (index + 0.5) * cellW - (el.clientWidth - LEFT_COL_W) / 2;
    el.scrollTop = Math.max(0, (a - 1.5) * cellH - (el.clientHeight - stickyHeaderH) / 2);
    setScrollPos({ left: el.scrollLeft, top: el.scrollTop });
  }, [subView, focusRequest, nToColIndex, cellW, cellH, viewport.w, fullscreen]);

  // Apply range preset
  const applyPreset = (preset: RangePreset) => {
    setRangePreset(preset);
    if (preset === "custom") return;
    const cap = Number(preset);
    setStartN(1);
    setEndN(cap);
    setCustomStart("1");
    setCustomEnd(String(cap));
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = 0;
      scrollRef.current.scrollTop = 0;
      setScrollPos({ left: 0, top: 0 });
    }
  };

  const applyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    const s = Math.max(1, Math.min(100_000, Math.floor(Number(customStart) || 1)));
    const enVal = Math.max(s, Math.min(100_000, Math.floor(Number(customEnd) || s + 29)));
    setRangePreset("custom");
    setStartN(s);
    setEndN(enVal);
    setCustomStart(String(s));
    setCustomEnd(String(enVal));
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = 0;
      scrollRef.current.scrollTop = 0;
      setScrollPos({ left: 0, top: 0 });
    }
  };

  // Smooth jump to natural number n (auto-expanding range if necessary)
  const jumpToNatural = useCallback(
    (targetN: number, targetLayer?: number, notify = true) => {
      const safe = Math.max(1, Math.min(100_000, Math.floor(targetN)));
      let nextStart = startN;
      let nextEnd = endN;
      if (safe < startN || safe > endN) {
        if (safe <= 30) {
          nextStart = 1;
          nextEnd = 30;
          setRangePreset("30");
        } else if (safe <= 100) {
          nextStart = 1;
          nextEnd = 100;
          setRangePreset("100");
        } else if (safe <= 500) {
          nextStart = 1;
          nextEnd = 500;
          setRangePreset("500");
        } else if (safe <= 1000) {
          nextStart = 1;
          nextEnd = 1000;
          setRangePreset("1000");
        } else if (safe <= 10000) {
          nextStart = 1;
          nextEnd = 10000;
          setRangePreset("10000");
        } else {
          nextStart = Math.max(1, safe - 100);
          nextEnd = Math.min(100_000, safe + 100);
          setRangePreset("custom");
        }
        setStartN(nextStart);
        setEndN(nextEnd);
        setCustomStart(String(nextStart));
        setCustomEnd(String(nextEnd));
      }

      if (hidePrimes && isPrime(safe)) {
        setHidePrimes(false);
      }

      setSelectedColumn(safe);
      if (targetLayer !== undefined) {
        setSelectedCell({ n: safe, a: targetLayer });
        setSelectedLayer(targetLayer);
      } else {
        setSelectedCell({ n: safe, a: 1 });
        setSelectedLayer(1);
      }
      if (syncGlobal && notify) {
        prevGlobalRef.current = safe;
        onSelectGlobalN(safe, targetLayer);
      }

      setFocusRequest(id => id + 1);
    },
    [startN, endN, hidePrimes, syncGlobal, onSelectGlobalN]
  );

  // Transfer the range, layer and selected number on a view change. Local
  // navigation still works across tabs with global synchronization disabled.
  const previousView = useRef<SubViewMode | null>(null);
  // Preserve a zero or reversed pair across a round trip, unless a new
  // natural selection has replaced the exact cell we left behind.
  const lastCounterpart = useRef<typeof naturalCell>(null);
  useLayoutEffect(() => {
    const previous = previousView.current;
    previousView.current = subView;
    if (previous === subView) return;
    if (integers) {
      const n = previous === null ? globalN : naturalColumn ?? globalN;
      const restore = previous !== null && lastCounterpart.current === naturalCell;
      const a = restore ? integerCell.a : Math.min(INTEGER_LAYERS, naturalLayer ?? 1);
      const radius = Math.min(INTEGER_LIMIT, n <= naturalEnd ? naturalEnd
        : [30, 100, 500, 1000, 10000].find(cap => n <= cap) ?? n);
      setLimit(radius);
      const layers = radius === limit ? layerCount : getMaxLayerForRange(radius);
      setLayerCount(Math.max(layers, a, pinnedLayer ?? 1));
      const signed = restore ? integerCell.n : n;
      selectInteger(n <= INTEGER_LIMIT ? signed : 0, a, false);
    } else if (previous === "integers") {
      lastCounterpart.current = naturalCell;
      const n = naturalColumn ?? globalN;
      const end = Math.max(limit, Math.min(INTEGER_LIMIT, n));
      if (end !== naturalEnd || n < naturalStart) {
        setStartN(1);
        setEndN(end);
        setCustomStart("1");
        setCustomEnd(String(end));
        setRangePreset(([30,100,500,1000,10000].includes(end) ? String(end) : "custom") as RangePreset);
      }
    } else if (previous === null && globalN <= 100_000) {
      jumpToNatural(globalN, initialLayer, false);
    }
  }, [subView]);

  useEffect(() => {
    if (globalN === prevGlobalRef.current) return;
    prevGlobalRef.current = globalN;
    if (!syncGlobal || globalN > INTEGER_LIMIT) return;
    if (integers) goToInteger(globalN, initialLayer ?? 1, false);
    else jumpToNatural(globalN, initialLayer, false);
  }, [globalN, syncGlobal, integers, initialLayer]);

  // Scroll listener (rAF throttled)
  const handleScroll = () => {
    if (rafScrollRef.current !== null) return;
    rafScrollRef.current = requestAnimationFrame(() => {
      rafScrollRef.current = null;
      const el = scrollRef.current;
      if (el) setScrollPos({ left: el.scrollLeft, top: el.scrollTop });
    });
  };

  // Drag-to-pan handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollRef.current;
    if (!el) return;
    // Do not hijack clicks on interactive inputs/buttons inside sticky controls
    if ((e.target as HTMLElement).closest("input, select")) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: el.scrollLeft,
      origTop: el.scrollTop,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    const el = scrollRef.current;
    if (!st || !st.active || !el) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 5) {
      st.moved = true;
      el.setPointerCapture(st.pointerId);
    }
    if (st.moved) {
      el.scrollLeft = st.origLeft - dx;
      el.scrollTop = st.origTop - dy;
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st) return;
    if (st.moved) {
      suppressNextClickRef.current = true;
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
      try {
        scrollRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
    dragStateRef.current = null;
  };

  // Cell click handler
  const onCellClick = (n: number, a: number) => {
    if (suppressNextClickRef.current) return;
    if (integers) return selectInteger(n, a);
    setSelectedCell({ n, a });
    setSelectedColumn(n);
    setSelectedLayer(a);
    if (syncGlobal) {
      prevGlobalRef.current = n;
      onSelectGlobalN(n, a);
    }
  };

  const onColumnHeaderClick = (n: number) => {
    if (suppressNextClickRef.current) return;
    if (integers) return selectInteger(n, 1);
    setSelectedLayer(1);
    setSelectedColumn(n);
    setSelectedCell({ n, a: 1 });
    if (syncGlobal) {
      prevGlobalRef.current = n;
      onSelectGlobalN(n);
    }
  };

  const onLayerHeaderClick = (a: number) => {
    if (suppressNextClickRef.current) return;
    if (integers) return selectInteger(integerCell.n, a);
    setSelectedLayer(a);
    if (naturalColumn !== null) setSelectedCell({n: naturalColumn, a});
  };

  const readCell = (n: number, a: number) => integers
    ? integerTableCell(n, a, inverted, origin)
    : evaluateLayerCell(n, a);
  const formatCell = (cell: ReturnType<typeof readCell>) => "turns" in cell
    ? formatIntegerLayerCell(cell, displayMode, en, origin)
    : formatLayerCellValue(cell, displayMode, en);

  // CSV export
  const handleExportCsv = () => {
    // Cap CSV range safely if user asks for huge range, warn or export current up to 2000 rows cleanly
    const csvEnd = integers ? endN : Math.min(endN, startN + 1999);
    const csv = integers ? buildIntegerLayersCsv(limit, maxLayer, displayMode, en, origin, inverted, hidePrimes ? n => !isPrime(Math.abs(n)) : undefined)
      : buildArithmeticLayersCsv(startN, csvEnd, Math.min(maxLayer, 60), displayMode, en);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = integers ? `camadas-Z-${limit}-a${maxLayer}.csv` : `camadas-aritmeticas-${startN}-${csvEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // HiDPI 2× PNG export of the currently visible table viewport
  const handleExportPng = () => {
    const cols = visibleColIndices.slice(0, 36);
    const rows = visibleLayers.slice(0, 24);
    if (cols.length === 0) return;

    const scale = 2;
    const padX = 16;
    const titleH = 38;
    const w = padX * 2 + LEFT_COL_W + cols.length * cellW;
    const h = titleH + HEADER_MAX_ROW_H + HEADER_NAT_ROW_H + rows.length * cellH + 22;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(scale, scale);
    ctx.fillStyle = "#080d16";
    ctx.fillRect(0, 0, w, h);

    // Title bar
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 13px Inter, system-ui, sans-serif";
    const firstN = colToN(cols[0]);
    const lastN = colToN(cols[cols.length - 1]);
    ctx.fillText(
      `${t("Camadas Aritméticas", "Arithmetic Layers")} · ${formula} · n = ${firstN}..${lastN}`,
      padX,
      24,
      w - 2 * padX
    );

    const x0 = padX;
    const y0 = titleH;

    // Row 1: Max distance (a=1) in cyan
    ctx.fillStyle = "#0c1828";
    ctx.fillRect(x0, y0, LEFT_COL_W + cols.length * cellW, HEADER_MAX_ROW_H);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 11px JetBrains Mono, monospace";
    ctx.fillText(integers ? "a=1" : "a=1 (máx)", x0 + 8, y0 + 21);

    // Row 2: Naturals n in white
    const yNat = y0 + HEADER_MAX_ROW_H;
    ctx.fillStyle = "#111b2d";
    ctx.fillRect(x0, yNat, LEFT_COL_W + cols.length * cellW, HEADER_NAT_ROW_H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 11px JetBrains Mono, monospace";
    ctx.fillText(integers ? t("Inteiros", "Integers") : "n ∈ ℕ⁺", x0 + 8, yNat + 21);

    ctx.textAlign = "center";
    cols.forEach((ci, idx) => {
      const n = colToN(ci);
      const cx = x0 + LEFT_COL_W + idx * cellW;
      const topCell = readCell(n, 1);
      const colSum = n === 0 ? undefined : getColumnSummary(Math.abs(n));

      if (integers && n === 0) {
        ctx.fillStyle = "#124053";
        ctx.fillRect(cx, y0, cellW, HEADER_MAX_ROW_H + HEADER_NAT_ROW_H);
      }
      // Cell border
      ctx.strokeStyle = "#1e293b";
      ctx.strokeRect(cx, y0, cellW, HEADER_MAX_ROW_H);
      ctx.fillStyle = topCell.isBirth ? "#fbbf24" : "#38bdf8";
      ctx.font = "600 10.5px JetBrains Mono, monospace";
      ctx.fillText(
        displayMode === "dots" ? "•" : formatCell(topCell) || topCell.exactLabel,
        cx + cellW / 2,
        y0 + 21, cellW - 4
      );

      ctx.strokeRect(cx, yNat, cellW, HEADER_NAT_ROW_H);
      ctx.fillStyle = integers && n === 0 ? "#58e2eb" : !hideClassification && colSum?.isPerfectSquare ? "#fbbf24" : "#ffffff";
      ctx.font = "700 11.5px JetBrains Mono, monospace";
      ctx.fillText(String(n), cx + cellW / 2, yNat + 21);
      if (!hideClassification && colSum?.isPrime) {
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.arc(cx + cellW - 5, yNat + 5, 3, 0, 2 * Math.PI);
        ctx.fill();
      }
    });

    // Body rows a >= 2
    rows.forEach((a, rIdx) => {
      const ry = yNat + HEADER_NAT_ROW_H + rIdx * cellH;
      const color = getLayerColor(a);
      ctx.textAlign = "left";
      ctx.fillStyle = "#0e1521";
      ctx.fillRect(x0, ry, LEFT_COL_W, cellH);
      ctx.strokeStyle = "#1e293b";
      ctx.strokeRect(x0, ry, LEFT_COL_W, cellH);
      ctx.fillStyle = color;
      ctx.font = "600 11px JetBrains Mono, monospace";
      ctx.fillText(`a=${a} (${integers ? "±" : ""}${a * a})`, x0 + 8, ry + cellH / 2 + 4, LEFT_COL_W - 12);

      ctx.textAlign = "center";
      cols.forEach((ci, idx) => {
        const n = colToN(ci);
        const cx = x0 + LEFT_COL_W + idx * cellW;
        const cell = readCell(n, a);

        if (integers && n === 0) {
          ctx.fillStyle = "#124053";
        } else if (cell.state === "before_birth") {
          ctx.fillStyle = "#060911";
        } else if (cell.state === "empty") {
          ctx.fillStyle = "#0b111d";
        } else if (cell.isBirth) {
          ctx.fillStyle = "rgba(245, 158, 11, 0.24)";
        } else {
          ctx.fillStyle = `${color}22`;
        }
        ctx.fillRect(cx, ry, cellW, cellH);
        ctx.strokeStyle = cell.isBirth ? "#f59e0b" : "#1a2538";
        ctx.strokeRect(cx, ry, cellW, cellH);

        if (cell.state === "occupied") {
          if (displayMode === "dots") {
            ctx.beginPath();
            ctx.arc(cx + cellW / 2, ry + cellH / 2, cell.isBirth ? 4.5 : 3.4, 0, Math.PI * 2);
            ctx.fillStyle = cell.isBirth ? "#fbbf24" : color;
            ctx.fill();
          } else {
            ctx.fillStyle = cell.isBirth ? "#fde68a" : "#e2e8f0";
            ctx.font = `${cell.isBirth ? "700" : "500"} 10.5px JetBrains Mono, monospace`;
            ctx.fillText(formatCell(cell), cx + cellW / 2, ry + cellH / 2 + 4, cellW - 4);
          }
        }
      });
    });

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = `camadas-${integers ? "Z" : "aritmeticas"}-${firstN}-${lastN}.png`;
    link.click();
  };

  // Helper to evaluate whether a cell is highlighted by the active pattern
  const isPatternHighlighted = (
    n: number,
    a: number,
    state: "before_birth" | "empty" | "occupied",
    isBirth: boolean,
    colSum: ArithmeticColumnSummary | undefined
  ): "strong" | "empty_run" | "none" => {
    switch (patternMode) {
      case "births":
        return isBirth ? "strong" : "none";
      case "progression":
        return selectedLayer !== null && a === selectedLayer && state === "occupied"
          ? "strong"
          : "none";
      case "no_internal":
        return colSum && colSum.n > 1 && colSum.internalCount === 0 ? "strong" : "none";
      case "high_occupancy":
        return colSum && colSum.occupiedCount >= 4 ? "strong" : "none";
      case "simultaneous":
        if (simLayers.length < 2 || (!integers && !colSum)) return "none";
        return simLayers.every((la) => ((integers && (inverted || n === 0)) || Math.abs(n) >= la * la) && n % la === 0) &&
          (a === 1 || simLayers.includes(a))
          ? "strong"
          : "none";
      case "constant_k":
        return constantKKeySet.has(`${n}:${a}`) ? "strong" : "none";
      case "first_last": {
        const fl = firstLastByLayer.get(a);
        return fl && (n === fl.first || n === fl.last) ? "strong" : "none";
      }
      case "empty_runs":
        return state === "empty" ? "empty_run" : "none";
      default:
        return "none";
    }
  };

  // Max k in current range for heatmap scaling
  const maxLogK = Math.log1p(Math.max(integers && inverted ? maxLayer : 1, endN - 1));

  // Render a single table body cell (shared by pinned row and virtualized body rows)
  const renderLayerCell = (n: number, a: number, colIndex: number, rowTopPx: number | null) => {
    const cell = readCell(n, a);
    const colSum = visibleSummaries.get(n);
    const color = getLayerColor(a);
    const isSelected = selectedCell?.n === n && selectedCell?.a === a;
    const isColActive = selectedColumn === n;
    const isRowActive = selectedLayer === a;
    const isHoverRow = hovered?.a === a;
    const isHoverCol = hovered?.n === n;
    const isHoverExact = isHoverRow && isHoverCol;
    const pat = isPatternHighlighted(n, a, cell.state, cell.isBirth, colSum);

    let bg = "#0b111d";
    let borderCol = "#162133";
    let textCol = "#cbd5e1";

    if (cell.state === "before_birth") {
      bg = "#060911";
      borderCol = "#101827";
      textCol = "#334155";
    } else if (cell.state === "empty") {
      bg = pat === "empty_run" ? "rgba(148, 163, 184, 0.14)" : "#0b111d";
      borderCol = pat === "empty_run" ? "rgba(148, 163, 184, 0.35)" : "#172336";
    } else {
      // Occupied
      if (cell.isBirth) {
        bg = "rgba(245, 158, 11, 0.22)";
        borderCol = "rgba(251, 191, 36, 0.65)";
        textCol = "#fde68a";
      } else if (displayMode === "heatmap" && cell.k !== null) {
        const ratio = Math.min(1, Math.log1p(Math.abs(cell.k)) / maxLogK);
        const hue = 205 - ratio * 165; // cool cyan -> warm amber/coral
        const alpha = 0.2 + ratio * 0.45;
        bg = `hsla(${hue.toFixed(0)}, 82%, 52%, ${alpha.toFixed(2)})`;
        textCol = "#f8fafc";
      } else {
        bg = `${color}1d`;
        textCol = "#e2e8f0";
      }
    }

    if (integers && n === 0) {
      if (displayMode !== "heatmap") bg = "#103343";
      borderCol = "#206074";
      textCol = "#8cf6ff";
    }

    // Crosshair & selection tinting
    if (isColActive || isRowActive) {
      if (cell.state !== "occupied") {
        bg = cell.state === "before_birth" ? "#090f1d" : "#111c2f";
      }
    }
    if (isHoverRow || isHoverCol) {
      if (cell.state === "empty") bg = "#142238";
      else if (cell.state === "before_birth") bg = "#0a1120";
    }

    const patternDim =
      patternMode !== "none" &&
      patternMode !== "empty_runs" &&
      pat === "none" &&
      !isSelected;

    const ringShadow = isSelected
      ? "inset 0 0 0 2px #fbbf24"
      : pat === "strong"
      ? "inset 0 0 0 1.5px #38bdf8"
      : isHoverExact
      ? "inset 0 0 0 1px rgba(255,255,255,0.45)"
      : undefined;

    const valText = formatCell(cell);
    const measurement = integers ? `D=${cell.exactLabel} · ${valText}` : logMode ? `u≈${valText}` : mode ? valText : arc ? `L=${valText}` : `d=${cell.exactLabel}`;

    const style: React.CSSProperties = {
      position: "absolute",
      left: LEFT_COL_W + colIndex * cellW,
      top: rowTopPx !== null ? rowTopPx : 0,
      width: cellW,
      height: cellH,
      backgroundColor: bg,
      backgroundImage:
        cell.state === "before_birth"
          ? "repeating-linear-gradient(-45deg, rgba(30,41,59,0.22) 0px, rgba(30,41,59,0.22) 2px, transparent 2px, transparent 7px)"
          : undefined,
      borderRight: `1px solid ${borderCol}`,
      borderBottom: `1px solid ${borderCol}`,
      color: textCol,
      fontSize: integers || arc || mode || logMode ? Math.min(fontSize, (cellW - 5) / (0.65 * Math.max(1, valText.length))) : fontSize,
      boxShadow: ringShadow,
      opacity: patternDim ? 0.28 : 1,
    };

    return (
      <button
        key={`${a}-${n}`}
        type="button"
        onClick={() => onCellClick(n, a)}
        onMouseEnter={() => setHovered({ n, a })}
        className="flex items-center justify-center font-mono leading-none select-none cursor-pointer transition-opacity duration-100 px-0.5 truncate"
        style={style}
        aria-label={`n=${n}, a=${a}, ${
          cell.state === "occupied"
            ? measurement
            : cell.state === "empty"
            ? t("vazia", "empty")
            : t("antes do nascimento", "before birth")
        }`}
        title={
          cell.state === "occupied"
            ? `n=${n} · a=${a} · ${cell.pairLabel} · ${measurement}`
            : cell.state === "empty"
            ? `n=${n} · a=${a} · ${n} mod ${a} = ${cell.remainder} (${t("vazia", "empty")})`
            : `${integers ? `|n|=${Math.abs(n)}` : `n=${n}`} < ${a}²=${cell.birthN} (${t("pré-nascimento", "before birth")})`
        }
      >
        {cell.state === "before_birth" ? (
          <span className="text-[9px] opacity-20">·</span>
        ) : cell.state === "empty" ? (
          displayMode === "binary" ? (
            <span className="text-[10px] text-slate-600">○</span>
          ) : pat === "empty_run" ? (
            <span className="text-[9px] text-slate-400">–</span>
          ) : null
        ) : displayMode === "dots" ? (
          <span
            className="rounded-full block"
            style={{
              width: cell.isBirth ? Math.max(7, fontSize * 0.72) : Math.max(5, fontSize * 0.56),
              height: cell.isBirth ? Math.max(7, fontSize * 0.72) : Math.max(5, fontSize * 0.56),
              backgroundColor: cell.isBirth ? "#fbbf24" : color,
              boxShadow: cell.isBirth ? "0 0 6px rgba(251,191,36,0.7)" : undefined,
            }}
          />
        ) : displayMode === "binary" ? (
          <span style={{ color: cell.isBirth ? "#fbbf24" : color }}>■</span>
        ) : (
          <span className={cell.isBirth ? "font-bold text-amber-300" : "font-medium"}>
            {valText}
          </span>
        )}
      </button>
    );
  };

  // Compute SVG curve path connecting constant-k cells (n = a² + a·k) within the visible viewport window
  const curveSvgOverlay = useMemo(() => {
    if (patternMode !== "constant_k" || !showKCurves || constantKCells.length < 2) return null;
    if (visibleColIndices.length === 0 || visibleLayers.length === 0) return null;

    const originX = LEFT_COL_W + startCol * cellW;
    const originY = startRow * cellH;
    const overlayW = Math.max(1, (endCol - startCol + 1) * cellW);
    const overlayH = Math.max(1, (endRow - startRow + 1) * cellH);

    const bodyPts: { x: number; y: number; n: number; a: number }[] = [];
    for (const c of constantKCells) {
      if (c.a < 2) continue;
      const ci = nToColIndex(c.n);
      if (ci < 0) continue;
      bodyPts.push({
        x: LEFT_COL_W + ci * cellW + cellW / 2 - originX,
        y: (c.a - 2) * cellH + cellH / 2 - originY,
        n: c.n,
        a: c.a,
      });
    }
    if (bodyPts.length < 2) return null;
    const dPath = bodyPts
      .map((p, i) => `${i === 0 || Math.sign(bodyPts[i-1].n) !== Math.sign(p.n) ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    return { originX, originY, overlayW, overlayH, pts: bodyPts, dPath };
  }, [
    patternMode,
    showKCurves,
    constantKCells,
    visibleColIndices.length,
    visibleLayers.length,
    startCol,
    endCol,
    startRow,
    endRow,
    nToColIndex,
    cellW,
    cellH,
  ]);

  const totalCanvasW = LEFT_COL_W + totalCols * cellW;
  const totalBodyH = totalBodyRows * cellH;

  const toggleSimLayer = (a: number) => {
    setSimLayers((prev) =>
      prev.includes(a)
        ? prev.length > 2
          ? prev.filter((x) => x !== a)
          : prev
        : [...prev, a].sort((x, y) => x - y)
    );
  };

  // Natural-only diagrams and the chord identity use the canonical pair of |n|.
  // The signed inspector always retains the original cell and its actual phase.
  const magnitude = Math.abs(selectedColumn ?? startN);
  const mirrored = integers && integerCell.n < 0;
  const beforeSquare = integers && magnitude > 0 && integerCell.a ** 2 > magnitude;
  const reversed = beforeSquare && inverted;
  const canonicalA = reversed && magnitude % integerCell.a === 0 ? magnitude / integerCell.a : integerCell.a;
  const inspectNatural = integers ? { n: magnitude, a: canonicalA } : selectedCell;
  const navigate = integers
    ? (target: number, a?: number) => goToInteger(mirrored ? -target : target, a)
    : jumpToNatural;
  const signedFirst = integers && (magnitude === 0 || mirrored || reversed || origin !== null);
  const signedDetails = beforeSquare && !inverted
    ? <div className="text-xs text-slate-400 p-3 rounded-lg border border-slate-700">
        n = {integerCell.n} · a = {integerCell.a} · {t("Pré-nascimento", "Before birth")} (|n| &lt; a²)
        <button type="button" className="block mt-2 text-cyan-300 cursor-pointer"
          onClick={() => goToInteger((mirrored ? -1 : 1) * integerCell.a ** 2, integerCell.a)}>
          {t("Ir para", "Go to")} {(mirrored ? -1 : 1) * integerCell.a ** 2}
        </button>
      </div>
    : integers && <IntegerLayersInspector origin={origin} {...integerCell}
    hideClassification={hideClassification} en={en} go={goToInteger} />;

  return (
    <section
      className={
        fullscreen
          ? "fixed inset-0 z-[70] bg-[#080d16] p-3 md:p-4 overflow-auto space-y-3"
          : "space-y-3"
      }
      aria-label={t("Camadas Aritméticas", "Arithmetic Layers")}
    >
      {/* Top Control Toolbar */}
      <div className="bg-[#0e1521] border border-[#233044] rounded-xl p-3 space-y-2.5">
        {/* Row 1: Title, Sub-View Switcher, Range Presets, Exports & Fullscreen */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-white tracking-tight">
              {t("Camadas Aritméticas", "Arithmetic Layers")}
            </h2>
            <span className="font-mono text-[11px] text-cyan-300 bg-cyan-500/10 border border-cyan-500/25 rounded px-2 py-0.5">
              {pendulum ? "ωₐ = π / (2a)" : <>{formula} · {integers ? "a ∣ n" : "n = a² + ak"}</>}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <div className="inline-flex flex-wrap rounded-lg bg-[#080e19] border border-[#233044] p-0.5 font-medium">
              {(
                [
                  ["table", t("Tabela", "Table")],
                  ["waves", t("Ondas & Periodicidade", "Waves & Periodicity")],
                  ["split", t("Tabela + Ondas", "Table + Waves")],
                  ["integers", t("Tabela estendida em ℤ", "Extended table over ℤ")],
                  ["pendulum", t("Pêndulos e ζ", "Pendulums & ζ")],
                ] as [SubViewMode, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={subView === id}
                  onClick={() => {
                    setHovered(null);
                    setJumpInput("");
                    setSubView(id);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] cursor-pointer transition ${
                    subView === id
                      ? "bg-[#124053] text-[#8cf6ff]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {!pendulum && <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[11px] cursor-pointer"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[11px] cursor-pointer"
            >
              PNG
            </button>
            </>}
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[11px] cursor-pointer"
            >
              {fullscreen ? t("Sair tela cheia", "Exit fullscreen") : t("Tela cheia", "Fullscreen")}
            </button>
          </div>
        </div>

        {!pendulum && <>
        {/* Row 2: Range Presets + Custom Range + Jump to n + Zoom & Density */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono pt-1 border-t border-slate-800/70">
          {integers ? (
            <>
              <span className="text-slate-400">{t("Intervalo:", "Range:")}</span>
              {[4, 12, 30, 100, 500, 1000, 10000].map((radius) => (
                <button key={radius} type="button" aria-pressed={limit === radius}
                  onClick={() => resizeIntegers(radius, getMaxLayerForRange(radius))}
                  className={`px-2 py-0.5 rounded border cursor-pointer transition ${limit === radius
                    ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                    : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white"}`}>
                  ±{radius}
                </button>
              ))}
              <form key={`${limit}-${layerCount}`} className="inline-flex flex-wrap items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  resizeIntegers(Number(data.get("limit")), Number(data.get("layers")));
                }}>
                <label className="text-slate-400">|n| ≤{" "}
                  <input type="number" name="limit" required min={1} max={INTEGER_LIMIT} defaultValue={limit}
                    className="w-16 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100" />
                </label>
                <label className="text-slate-400">a ≤{" "}
                  <input type="number" name="layers" required min={2} max={INTEGER_LAYERS} defaultValue={layerCount}
                    className="w-14 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100" />
                </label>
                <button type="submit" className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 cursor-pointer">OK</button>
              </form>
              <button type="button" onClick={() => goToInteger(0, integerCell.a)}
                className="px-2 py-0.5 rounded border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer">
                {t("Centralizar zero", "Center zero")}
              </button>
            </>
          ) : (
          <>
          <span className="text-slate-400">{t("Intervalo:", "Range:")}</span>
          {(
            [
              ["30", "1–30"],
              ["100", "1–100"],
              ["500", "1–500"],
              ["1000", "1–1.000"],
              ["10000", "1–10.000"],
              ["custom", t("Personalizado", "Custom")],
            ] as [RangePreset, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                rangePreset === id
                  ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                  : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}

          {rangePreset === "custom" && (
            <form onSubmit={applyCustomRange} className="inline-flex items-center gap-1">
              <input
                type="text"
                inputMode="numeric"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                aria-label={t("Início do intervalo", "Range start")}
                className="w-14 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
              <span className="text-slate-500">–</span>
              <input
                type="text"
                inputMode="numeric"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                aria-label={t("Fim do intervalo", "Range end")}
                className="w-16 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 cursor-pointer"
              >
                OK
              </button>
            </form>
          )}

          </>
          )}
          <span className="text-slate-700 hidden md:inline">|</span>

          {/* Jump to n */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = Math.floor(Number(jumpInput));
              if (integers) {
                goToInteger(val);
                setJumpInput("");
              } else if (Number.isFinite(val) && val >= 1) {
                jumpToNatural(val);
                setJumpInput("");
              }
            }}
            className="inline-flex items-center gap-1"
          >
            <input
              type={integers ? "number" : "text"}
              inputMode={integers ? "text" : "numeric"}
              min={integers ? -INTEGER_LIMIT : undefined}
              max={integers ? INTEGER_LIMIT : undefined}
              required={integers}
              value={jumpInput}
              onChange={(e) => setJumpInput(e.target.value)}
              placeholder={t("Ir para n...", "Go to n...")}
              aria-label={t("Ir para número", "Go to number")}
              className="w-24 px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="submit"
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              →
            </button>
          </form>

          {/* Zoom X & Y + Density */}
          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            <span className="text-slate-500">X</span>
            <button
              type="button"
              onClick={() => setZoomX((z) => Math.max(0.55, +(z - 0.15).toFixed(2)))}
              aria-label={t("Reduzir zoom horizontal", "Zoom out horizontally")}
              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoomX((z) => Math.min(1.9, +(z + 0.15).toFixed(2)))}
              aria-label={t("Ampliar zoom horizontal", "Zoom in horizontally")}
              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
            >
              +
            </button>
            <span className="text-slate-500 ml-1">Y</span>
            <button
              type="button"
              onClick={() => setZoomY((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
              aria-label={t("Reduzir zoom vertical", "Zoom out vertically")}
              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoomY((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
              aria-label={t("Ampliar zoom vertical", "Zoom in vertically")}
              className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
            >
              +
            </button>
            <select
              value={density}
              onChange={(e) => setDensity(e.target.value as CellDensity)}
              aria-label={t("Densidade das células", "Cell density")}
              className="ml-1 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-200"
            >
              <option value="compact">{t("Compacta", "Compact")}</option>
              <option value="normal">{t("Padrão", "Normal")}</option>
              <option value="comfortable">{t("Ampla", "Spacious")}</option>
            </select>
          </div>
        </div>

        {/* Row 3: 7 Representations + Visibility Toggles + Pattern Explorer Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70 text-[11px]">
          <div className="flex flex-wrap items-center gap-1 font-mono">
            {DISPLAY_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={displayMode === m.id}
                onClick={() => {
                  setDisplayMode(m.id);
                  if ((m.id === "logRatio" || m.id === "arc" || m.id in rotations) && subView === "waves") setSubView("table");
                }}
                className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                  displayMode === m.id
                    ? "bg-indigo-500/20 border-indigo-400/50 text-indigo-200 font-semibold"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {integers && m.id === "logRatio" ? t("Fases · ln(|b|/a)", "Phases · ln(|b|/a)") : en ? m.en : m.pt}
              </button>
            ))}
          </div>

          {integers && (
            <div className="order-last flex flex-wrap items-center gap-2 text-slate-300">
              <label className="inline-flex items-center gap-2">
                {t("Referencial angular", "Angular reference")}
                <select className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  value={reference} onChange={e => setReference(e.target.value as typeof reference)}>
                  <option value="layer">{t("Original · por camada", "Original · per layer")}</option>
                  <option value="zero">{t("Origem universal · 0° (+1)", "Universal origin · 0° (+1)")}</option>
                  <option value="custom">{t("Personalizado", "Custom")}</option>
                </select>
              </label>
              {reference === "custom" && <label>
                θ(0) = <input type="number" step="any" value={initialAngle}
                  className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  onChange={e => setInitialAngle(e.target.value)} />°
              </label>}
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={inverted} className="accent-cyan-400"
                  onChange={e => {
                    setInverted(e.target.checked);
                    if (!e.target.checked && reversed) goToInteger(integerCell.n, canonicalA);
                  }} />
                {t("Mostrar pares invertidos", "Show reversed pairs")}
              </label>
              {!hideClassification && <span className="text-rose-300">● {t("|n| primo", "Prime |n|")}</span>}
              <span className="text-slate-400">
                {syncGlobal && t("O laboratório acompanha |n|. Zero fica em ℤ.", "The lab follows |n|. Zero stays in ℤ.")}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5 text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hideClassification}
                onChange={(e) => setHideClassification(e.target.checked)}
                className="accent-cyan-400"
              />
              <span>{t("Ocultar classificação", "Hide classification")}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hidePrimes}
                onChange={(e) => setHidePrimes(e.target.checked)}
                className="accent-rose-400"
              />
              <span>{t("Ocultar primos", "Hide primes")}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={syncGlobal}
                onChange={(e) => {
                  setSyncGlobal(e.target.checked);
                  if (e.target.checked && selectedCell) updateGlobal(selectedCell.n, inspectNatural?.a ?? selectedCell.a);
                }}
                className="accent-amber-400"
              />
              <span>{t("Sincronizar n", "Sync global n")}</span>
            </label>
            <button
              type="button"
              onClick={() => setPatternsOpen((o) => !o)}
              aria-expanded={patternsOpen}
              className={`px-2.5 py-1 rounded-md border font-medium cursor-pointer transition ${
                patternsOpen || patternMode !== "none"
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-slate-900 border-slate-700 text-slate-200 hover:text-white"
              }`}
            >
              ✦ {t("Explorar padrões", "Explore patterns")}
            </button>
          </div>
        </div>

        {/* Expandable Pattern Explorer Bar (Section 5) */}
        {patternsOpen && (
          <div className="bg-[#090f1a] border border-slate-800 rounded-lg p-2.5 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["none", t("Nenhum", "None")],
                  ["births", integers ? t("Zeros (±a²)", "Zeros (±a²)") : t("Nascimento (n=a²)", "Births (n=a²)")],
                  ["progression", t("Progressão da camada", "Layer progression")],
                  ["no_internal", t("Sem camadas internas", "No internal layers")],
                  ["high_occupancy", t("Muitas ocupações (≥4)", "High occupancy (≥4)")],
                  ["simultaneous", t("Camadas simultâneas", "Simultaneous layers")],
                  ["constant_k", integers ? t("Coeficiente k", "Coefficient k") : arc ? t("Arco kπ/2", "Arc kπ/2") : t("Comprimento k√2", "Constant length k√2")],
                  ["first_last", t("1ª e última ocupação", "First & last hit")],
                  ["empty_runs", t("Espaços vazios", "Empty gaps")],
                ] as [PatternHighlight, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPatternMode(id)}
                  className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                    patternMode === id
                      ? "bg-amber-500/20 border-amber-400/60 text-amber-200 font-semibold"
                      : "bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {patternMode === "constant_k" && (
              <div className="flex flex-wrap items-center gap-2 font-mono pt-1 border-t border-slate-800/80">
                <span className="text-amber-300">n = a² + ak · {arc ? "L = kπ/2" : "d = k√2"}:</span>
                {[0, 1, 2, 3, 4, 5].map((kv) => (
                  <button
                    key={kv}
                    type="button"
                    onClick={() => setConstantK(kv)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      constantK === kv
                        ? "bg-amber-500/25 border-amber-400 text-amber-200"
                        : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    k={kv}
                  </button>
                ))}
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={constantK}
                  onChange={(e) => setConstantK(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                  aria-label={t("Coeficiente k", "Coefficient k")}
                  className="w-16 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-200"
                />
                <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={showKCurves}
                    onChange={(e) => setShowKCurves(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>{t("Conectar com curvas", "Connect with curves")}</span>
                </label>
                <span className="text-slate-400 ml-auto">
                  {constantKCells.slice(0, 8).map((c) => c.n).join(", ")}
                  {constantKCells.length > 8 ? "…" : ""} ({constantKCells.length})
                </span>
              </div>
            )}

            {patternMode === "simultaneous" && (
              <div className="flex flex-wrap items-center gap-1.5 font-mono pt-1 border-t border-slate-800/80">
                <span className="text-cyan-300">{t("Camadas simultâneas:", "Simultaneous layers:")}</span>
                {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((la) => (
                  <button
                    key={la}
                    type="button"
                    onClick={() => toggleSimLayer(la)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      simLayers.includes(la)
                        ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-200"
                        : "bg-slate-950 border-slate-800 text-slate-500"
                    }`}
                  >
                    a={la}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        </>}
      </div>
      {pendulum && <PendulumZeta en={en} />}

      {/* Main Table + Inspector Grid */}
      {!pendulum && subView !== "waves" && (
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] gap-3.5 items-start">
          <div className="min-w-0 space-y-3.5">
            {/* Virtualized Scientific Table Card */}
            <div className="bg-[#0e1521] border border-[#233044] rounded-xl overflow-hidden min-w-0">
              {/* Compact Status Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80 text-[11px] font-mono text-slate-400">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    {t("Intervalo", "Range")}: <strong className="text-slate-200">{startN}{integers ? " … " : "–"}{endN}</strong> ({totalCols} {t("colunas", "cols")})
                  </span>
                  <span>
                    {t("Camadas", "Layers")}: <strong className="text-slate-200">a = 1..{maxLayer}</strong>
                  </span>
                  {pinnedLayer !== null && (
                    <span className="text-cyan-300 flex items-center gap-1">
                      📌 a={pinnedLayer}
                      <button
                        type="button"
                        onClick={() => setPinnedLayer(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        ✕
                      </button>
                    </span>
                  )}
                  {hidePrimes && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px]">
                      {t("Colunas primas ocultas", "Prime columns hidden")}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[10px]">
                  {integers ? (
                    <span className="inline-flex items-center gap-1.5 text-cyan-300">
                      <span className="w-3 h-3 rounded-[3px] bg-[#103343] border border-cyan-400 inline-block" />
                      {t("n = 0 · todas as camadas", "n = 0 · all layers")}
                    </span>
                  ) : null}
                  {(!integers || !inverted) && <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-3 h-3 rounded-[3px] border border-slate-600 inline-block"
                      style={{
                        backgroundColor: "#060911",
                        backgroundImage:
                          "repeating-linear-gradient(-45deg, rgba(100,116,139,0.45) 0px, rgba(100,116,139,0.45) 2px, transparent 2px, transparent 5px)",
                      }}
                    />
                    {integers ? t("0 < |n| < a² (pré-nascimento)", "0 < |n| < a² (before birth)") : t("n < a² (pré-nascimento)", "n < a² (before birth)")}
                  </span>}
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-[3px] bg-[#0b111d] border border-slate-500 inline-block" />
                    {t("Vazia (a ∤ n)", "Empty (a ∤ n)")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <span className="w-3 h-3 rounded-[3px] bg-amber-500/30 border border-amber-400 inline-block" />
                    {integers ? "D = 0 (n = ±a²)" : logMode ? "u = 0 (n = a²)" : mode ? "k = 0 (n = a²)" : arc ? "L = 0 (n = a²)" : "d = 0 (n = a²)"}
                  </span>
                </div>
              </div>

              {/* 2D Virtualized Scroll Container with Drag-to-Pan */}
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onMouseLeave={() => setHovered(null)}
                className="relative overflow-auto select-none cursor-grab active:cursor-grabbing"
                style={{
                  maxHeight: fullscreen
                    ? "calc(100dvh - 250px)"
                    : subView === "split"
                    ? "360px"
                    : "clamp(340px, 56dvh, 560px)",
                  minHeight: Math.min(stickyHeaderH + totalBodyH + 16, 260),
                  backgroundColor: "#080d16",
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: totalCanvasW,
                    marginInline: integers ? "auto" : undefined,
                    height: stickyHeaderH + totalBodyH,
                  }}
                >
                  {/* STICKY HEADER BLOCK (Row 1: Max a=1 Cyan, Row 2: Naturals n White, Optional Pinned Layer) */}
                  <div
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 20,
                      width: totalCanvasW,
                      height: stickyHeaderH,
                      backgroundColor: "#0c1422",
                    }}
                  >
                    {/* Row 1: Maximum Distance D_1(n) = (n-1)√2 (CYAN) */}
                    <div
                      style={{
                        position: "relative",
                        height: HEADER_MAX_ROW_H,
                        borderBottom: "1px solid #1e2d44",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onLayerHeaderClick(1)}
                        style={{
                          position: "sticky",
                          left: 0,
                          zIndex: 30,
                          width: LEFT_COL_W,
                          height: HEADER_MAX_ROW_H,
                        }}
                        className="flex items-center justify-between px-2 bg-[#0c1828] border-r border-[#23354f] text-cyan-300 font-mono text-[11px] font-semibold cursor-pointer hover:bg-[#112238]"
                        title={integers ? "D₁(n) = (|n|−1)√2" : logMode ? "u = ln n" : mode ? "a = 1 · k = n − 1" : arc ? "L₁(n) = (n−1)π/2" : t("Camada a = 1: comprimento máximo D₁(n) = (n−1)√2", "Layer a = 1: maximum chord D₁(n) = (n−1)√2")}
                      >
                        <span>{integers ? "a=1" : t("Máx (a=1)", "Max (a=1)")}</span>
                      </button>

                      {visibleColIndices.map((ci) => {
                        const n = colToN(ci);
                        const cell = readCell(n, 1);
                        const colSum = visibleSummaries.get(n);
                        const isSel = selectedCell?.n === n && selectedCell?.a === 1;
                        const isCol = selectedColumn === n || hovered?.n === n;
                        const pat = isPatternHighlighted(n, 1, "occupied", cell.isBirth, colSum);
                        const val =
                          displayMode === "dots"
                            ? "•"
                            : displayMode === "binary"
                            ? "■"
                            : formatCell(cell);

                        return (
                          <button
                            key={`max-${n}`}
                            type="button"
                            aria-label={integers ? `n=${n}, a=1, D=${cell.exactLabel} · ${val}` : undefined}
                            onClick={() => onCellClick(n, 1)}
                            onMouseEnter={() => setHovered({ n, a: 1 })}
                            className="flex items-center justify-center font-mono leading-none cursor-pointer px-0.5 truncate"
                            style={{
                              position: "absolute",
                              top: 0,
                              left: LEFT_COL_W + ci * cellW,
                              width: cellW,
                              height: HEADER_MAX_ROW_H,
                              fontSize: integers || arc || mode || logMode ? Math.min(fontSize, (cellW - 5) / (0.65 * val.length)) : fontSize,
                              backgroundColor: integers && n === 0
                                ? "#103343"
                                : cell.isBirth
                                ? "rgba(245, 158, 11, 0.24)"
                                : isCol
                                ? "#11243a"
                                : "#0c1828",
                              color: cell.isBirth ? "#fde68a" : "#58e2eb",
                              borderRight: "1px solid #1a2940",
                              boxShadow: isSel
                                ? "inset 0 0 0 2px #fbbf24"
                                : pat === "strong"
                                ? "inset 0 0 0 1.5px #fbbf24"
                                : undefined,
                              fontWeight: cell.isBirth ? 700 : 500,
                            }}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>

                    {/* Row 2: Natural Numbers n (WHITE) */}
                    <div
                      style={{
                        position: "relative",
                        height: HEADER_NAT_ROW_H,
                        borderBottom: "2px solid #2a3c57",
                      }}
                    >
                      <div
                        style={{
                          position: "sticky",
                          left: 0,
                          zIndex: 30,
                          width: LEFT_COL_W,
                          height: HEADER_NAT_ROW_H,
                        }}
                        className="flex items-center justify-between px-2 bg-[#111b2d] border-r border-[#23354f] text-white font-mono text-[11px] font-bold"
                      >
                        <span>{integers ? "n ∈ ℤ" : "n ∈ ℕ⁺"}</span>
                        <span className="text-[9px] text-slate-400 font-normal">{integers ? "±a²" : "a²"}</span>
                      </div>

                      {visibleColIndices.map((ci) => {
                        const n = colToN(ci);
                        const colSum = visibleSummaries.get(n);
                        const isColSel = selectedColumn === n;
                        const isHoverCol = hovered?.n === n;
                        const showSquare = !hideClassification && colSum?.isPerfectSquare;
                        const showPrime = !hideClassification && colSum?.isPrime;
                        const noInternalPat =
                          patternMode === "no_internal" &&
                          colSum &&
                          colSum.n > 1 &&
                          colSum.internalCount === 0;
                        const highOccPat =
                          patternMode === "high_occupancy" &&
                          colSum &&
                          colSum.occupiedCount >= 4;

                        return (
                          <button
                            key={`nat-${n}`}
                            type="button"
                            onClick={() => onColumnHeaderClick(n)}
                            onMouseEnter={() => setHovered({ n, a: 0 })}
                            className="flex items-center justify-center gap-1 font-mono font-bold cursor-pointer px-0.5"
                            style={{
                              position: "absolute",
                              top: 0,
                              left: LEFT_COL_W + ci * cellW,
                              width: cellW,
                              height: HEADER_NAT_ROW_H,
                              fontSize: integers
                                ? Math.min(13, fontSize + 1, (cellW - 5) / (0.65 * String(n).length))
                                : Math.min(13, fontSize + 1),
                              backgroundColor: integers && n === 0
                                ? "#155268"
                                : isColSel
                                ? "#1c3352"
                                : noInternalPat
                                ? "rgba(244, 63, 94, 0.22)"
                                : highOccPat
                                ? "rgba(56, 189, 248, 0.22)"
                                : isHoverCol
                                ? "#16263f"
                                : "#111b2d",
                              color: integers && n === 0 ? "#8cf6ff" : showSquare ? "#fcd34d" : "#ffffff",
                              borderRight: "1px solid #1e2d44",
                              borderBottom: showSquare ? "2px solid #f59e0b" : undefined,
                            }}
                            title={
                              colSum && !hideClassification
                                ? `n=${n} · τ=${colSum.tau} · ${colSum.occupiedCount} ${t("pares", "pairs")}`
                                : `n=${n}`
                            }
                          >
                            <span>{n}</span>
                            {showPrime && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0"
                                style={cellW < 42 ? { position: "absolute", top: 2, right: 2 } : undefined}
                                aria-label={n < 0 ? t("|n| primo", "Prime |n|") : t("Primo", "Prime")}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Optional Sticky Pinned Layer Row */}
                    {pinnedLayer !== null && pinnedLayer >= 2 && pinnedLayer <= maxLayer && (
                      <div
                        style={{
                          position: "relative",
                          height: cellH,
                          borderBottom: "1px solid #38bdf8",
                          backgroundColor: "#0c1828",
                        }}
                      >
                        <div
                          style={{
                            position: "sticky",
                            left: 0,
                            zIndex: 30,
                            width: LEFT_COL_W,
                            height: cellH,
                          }}
                          className="flex items-center justify-between px-2 bg-[#102033] border-r border-cyan-500/40 font-mono text-[11px]"
                        >
                          <span style={{ color: getLayerColor(pinnedLayer) }} className="font-semibold">
                            📌 a={pinnedLayer}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPinnedLayer(null)}
                            className="text-slate-400 hover:text-white cursor-pointer text-[10px]"
                            title={t("Desafixar camada", "Unpin layer")}
                          >
                            ✕
                          </button>
                        </div>
                        {visibleColIndices.map((ci) =>
                          renderLayerCell(colToN(ci), pinnedLayer, ci, 0)
                        )}
                      </div>
                    )}
                  </div>

                  {/* VIRTUALIZED BODY AREA (Layers a = 2..maxLayer) */}
                  <div
                    style={{
                      position: "relative",
                      width: totalCanvasW,
                      height: totalBodyH,
                    }}
                  >
                    {/* Virtualized Grid Cells */}
                    {visibleLayers.map((a) => {
                      const rowTop = (a - 2) * cellH;
                      return visibleColIndices.map((ci) =>
                        renderLayerCell(colToN(ci), a, ci, rowTop)
                      );
                    })}

                    {/* Optional Discrete Curve Overlay connecting n = a² + a·k (bounded to visible window) */}
                    {curveSvgOverlay && (
                      <svg
                        width={curveSvgOverlay.overlayW}
                        height={curveSvgOverlay.overlayH}
                        className="pointer-events-none"
                        style={{
                          position: "absolute",
                          left: curveSvgOverlay.originX,
                          top: curveSvgOverlay.originY,
                          zIndex: 12,
                          overflow: "hidden",
                        }}
                      >
                        <path
                          d={curveSvgOverlay.dPath}
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="2"
                          strokeOpacity="0.72"
                          strokeDasharray="5 3"
                        />
                        {curveSvgOverlay.pts.map((pt) => (
                          <circle
                            key={`kpt-${pt.a}-${pt.n}`}
                            cx={pt.x}
                            cy={pt.y}
                            r={4}
                            fill="none"
                            stroke="#fbbf24"
                            strokeWidth="1.6"
                          />
                        ))}
                      </svg>
                    )}

                    {/* Single Sticky Left Column Container (sticks horizontally ONLY, zero vertical conflict) */}
                    <div
                      style={{
                        position: "sticky",
                        left: 0,
                        zIndex: 15,
                        width: LEFT_COL_W,
                        height: totalBodyH,
                        pointerEvents: "none",
                      }}
                    >
                      {visibleLayers.map((a) => {
                        const rowTop = (a - 2) * cellH;
                        const color = getLayerColor(a);
                        const isLayerSel = selectedLayer === a;
                        const isHoverRow = hovered?.a === a;
                        return (
                          <div
                            key={`lh-${a}`}
                            style={{
                              position: "absolute",
                              left: 0,
                              top: rowTop,
                              width: LEFT_COL_W,
                              height: cellH,
                              pointerEvents: "auto",
                            }}
                            className={`flex items-center justify-between ${integers && a >= 32 ? "px-1" : "px-2"} border-r border-b font-mono text-[11px] ${
                              isLayerSel
                                ? "bg-[#162740] border-r-cyan-400/50 border-b-slate-800"
                                : isHoverRow
                                ? "bg-[#132033] border-r-[#23354f] border-b-slate-800"
                                : "bg-[#0e1521] border-r-[#23354f] border-b-[#172336]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onLayerHeaderClick(a)}
                              className="flex items-center gap-1.5 cursor-pointer text-left flex-1 min-w-0"
                              title={integers ? `a=${a} · D=0 ↔ n=±${a * a}` : t(`Camada a=${a} · nasce em n=${a * a}`, `Layer a=${a} · born at n=${a * a}`)}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: color }}
                              />
                              <span className="font-semibold text-slate-200 truncate">a={a}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPinnedLayer(pinnedLayer === a ? null : a)}
                              className={`text-[10px] cursor-pointer px-1 rounded ${
                                pinnedLayer === a
                                  ? "text-cyan-300"
                                  : "text-slate-600 hover:text-slate-300"
                              }`}
                              title={t(`Fixar camada a=${a}`, `Pin layer a=${a}`)}
                            >
                              {pinnedLayer === a ? "📌" : `${integers ? "±" : ""}${a * a}`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {integers && magnitude > 0 && <div className="text-xs text-slate-400">
              {t("Osciladores naturais de", "Natural oscillators for")} |n| = {magnitude}
            </div>}
            {magnitude > 0 && <LayerDials
              continuous={continuous}
              setContinuous={setContinuous}
              naturalPath={naturalPath}
              setNaturalPath={setNaturalPath}
              n={magnitude}
              start={integers ? 1 : startN}
              end={endN}
              en={en}
              go={navigate}
              spiral={mode === "spiral"}
            />}
          </div>

          {/* Right Side Inspector */}
          <div className="min-w-0 space-y-3">
          {signedFirst && signedDetails}
          {signedFirst && magnitude > 0 && <p className="text-xs text-slate-400">
            {t("Geometria natural correspondente", "Corresponding natural geometry")} · |n| = {magnitude} · a = {canonicalA}
          </p>}
          {magnitude > 0 &&
          <ArithmeticLayersInspector
            mode={signedFirst ? null : mode}
            arc={!signedFirst && arc}
            selectedCell={inspectNatural}
            selectedColumn={magnitude}
            selectedLayer={integers ? canonicalA : selectedLayer}
            pinnedLayer={pinnedLayer}
            hideClassification={hideClassification}
            en={en}
            onSelectCell={navigate}
            onSelectColumn={navigate}
            onSyncGlobalN={(targetN) => updateGlobal(targetN, inspectNatural?.a ?? 1)}
            onPinLayer={setPinnedLayer}
            onHighlightK={(kv) => {
              setPatternsOpen(true);
              setPatternMode("constant_k");
              setConstantK(kv);
            }}
          />}
          {!signedFirst && signedDetails}
          </div>
        </div>
      )}

      {/* Secondary Optional Wave & Periodicity Panel (Section 6) */}
      {(subView === "waves" || subView === "split") && (
        <ArithmeticLayersWavePanel
          startN={startN}
          endN={endN}
          maxLayer={maxLayer}
          selectedColumn={selectedColumn}
          en={en}
          onSelectNatural={(targetN) => jumpToNatural(targetN)}
        />
      )}
    </section>
  );
};
