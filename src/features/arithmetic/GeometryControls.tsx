import { useState, type ReactNode } from "react";

const icons = {
  list: "M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1",
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  add: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  fit: "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M9 12h6m-3-3v6",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  collapse: "M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4",
  pin: "m14 3 7 7-3 1-4 4-1 5-9-9 5-1 4-4zM8 16l-5 5",
  save: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  close: "M6 6l12 12M6 18 18 6",
  compare: "M3 5h18v14H3zM12 5v14",
  bars: "M4 5h9M4 12h13M4 19h17",
  plot: "M5 3v16h16M2 16h6M9 22v-6M9 9a5 5 0 1 0 10 0 5 5 0 1 0-10 0",
};
export function Icon({ name, size = 16 }: { name: keyof typeof icons; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>;
}

export function Tool({ icon, label, onClick, pressed, disabled, children }: {
  icon: keyof typeof icons; label: string; onClick: () => void;
  pressed?: boolean; disabled?: boolean; children?: ReactNode;
}) {
  return <button type="button" className="geo-tool" aria-label={label} title={label}
    onClick={onClick} aria-pressed={pressed} disabled={disabled}>
    <Icon name={icon} />{children}
  </button>;
}

export function NaturalInput({ n, select, en, max = 1_000_000 }: {
  n: number; select: (value: number) => void; en: boolean; max?: number;
}) {
  const [draft, setDraft] = useState(String(n));
  const valid = /^\d+$/.test(draft) && +draft >= 1 && +draft <= max;
  function commit() {
    if (valid && +draft !== n) select(+draft);
    setDraft(String(valid ? +draft : n));
  }
  return <form className="geo-number" onSubmit={e => { e.preventDefault(); commit(); }}>
    <Tool icon="left" label={en ? "Previous number" : "Número anterior"} disabled={n <= 1} onClick={() => select(n - 1)} />
    <label>n =
      <input aria-label={en ? "Natural number" : "Número natural"} inputMode="numeric" value={draft}
        onFocus={e => e.currentTarget.select()} onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key === "Escape") setDraft(String(n)); }}
        onBlur={commit} aria-invalid={!valid} maxLength={7}
        style={{ width: `${Math.max(2, draft.length)}ch` }} />
    </label>
    <Tool icon="right" label={en ? "Next number" : "Próximo número"} disabled={n >= max} onClick={() => select(n + 1)} />
    {!valid && <span role="alert">{en ? `Enter 1 to ${max.toLocaleString("en-US")}` : `Digite de 1 a ${max.toLocaleString("pt-BR")}`}</span>}
  </form>;
}
