import { useEffect, useState } from "react";

// Sélecteur de date en 3 listes (Jour / Mois / Année) : impossible de saisir un mois > 12,
// un jour > 31, un 31 février, ou une date hors des bornes min / max.
// La valeur est toujours une chaîne « AAAA-MM-JJ » (ou « » tant que la date n'est pas complète).

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const pad = (n: number) => String(n).padStart(2, "0");
export const daysIn = (y: number, m: number) => new Date(y, m, 0).getDate(); // m = 1..12 (tient compte des années bissextiles)
const parse = (v: string) => { const [y, m, d] = (v || "").split("-").map(Number); return { y: y || 0, m: m || 0, d: d || 0 }; };
const fmt = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Date locale (et non UTC) au format AAAA-MM-JJ, décalée de `offsetDays` jours. */
export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return fmt(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
/** Date locale AAAA-MM-JJ décalée de `years` années (ex. -110 pour une borne de naissance). */
export function yearsFromNow(years: number): string {
  const d = new Date();
  return fmt(d.getFullYear() + years, d.getMonth() + 1, Math.min(d.getDate(), daysIn(d.getFullYear() + years, d.getMonth() + 1)));
}

/** Corrige une sélection : jour ramené à la fin du mois, mois et date ramenés dans [min, max]. */
export function clampParts(p: { y: number; m: number; d: number }, min: string, max: string) {
  const lo = parse(min), hi = parse(max);
  let { y, m, d } = p;
  if (y && m) {
    m = Math.min(Math.max(m, y === lo.y ? lo.m : 1), y === hi.y ? hi.m : 12);
    if (d) d = Math.min(d, daysIn(y, m));
  }
  if (y && m && d) {
    const iso = fmt(y, m, d);
    const c = iso < min ? min : iso > max ? max : iso;
    return parse(c);
  }
  return { y, m, d };
}

type Props = {
  value: string;
  onChange: (v: string) => void;
  min?: string;          // date minimale incluse (AAAA-MM-JJ)
  max?: string;          // date maximale incluse (AAAA-MM-JJ)
  desc?: boolean;        // années du plus récent au plus ancien (utile pour une date de naissance)
  required?: boolean;
};

export function DateSelect({ value, onChange, min = "1900-01-01", max = "2100-12-31", desc = false, required = true }: Props) {
  const lo = parse(min), hi = parse(max);
  const [p, setP] = useState(() => parse(value));
  useEffect(() => { if (value) setP(parse(value)); }, [value]);

  const apply = (next: { y: number; m: number; d: number }) => {
    const c = clampParts(next, min, max);
    setP(c);
    onChange(c.y && c.m && c.d ? fmt(c.y, c.m, c.d) : "");
  };

  const years: number[] = [];
  for (let y = lo.y; y <= hi.y; y++) years.push(y);
  if (desc) years.reverse();

  const mLo = p.y === lo.y ? lo.m : 1, mHi = p.y === hi.y ? hi.m : 12;
  const dim = p.m ? daysIn(p.y || 2000, p.m) : 31;
  const dLo = p.y === lo.y && p.m === lo.m ? lo.d : 1;
  const dHi = p.y === hi.y && p.m === hi.m ? Math.min(hi.d, dim) : dim;

  const box = { display: "grid", gridTemplateColumns: "0.8fr 1.5fr 1fr", gap: 6 } as const;
  const sel = { width: "100%", minWidth: 0 } as const;
  return (
    <div style={box}>
      <select style={sel} aria-label="Jour" required={required} value={p.d || ""} onChange={e => apply({ ...p, d: +e.target.value })}>
        <option value="">Jour</option>
        {Array.from({ length: Math.max(0, dHi - dLo + 1) }, (_, i) => dLo + i).map(d => <option key={d} value={d}>{d}</option>)}
      </select>
      <select style={sel} aria-label="Mois" required={required} value={p.m || ""} onChange={e => apply({ ...p, m: +e.target.value })}>
        <option value="">Mois</option>
        {Array.from({ length: mHi - mLo + 1 }, (_, i) => mLo + i).map(m => <option key={m} value={m}>{MONTHS[m - 1]}</option>)}
      </select>
      <select style={sel} aria-label="Année" required={required} value={p.y || ""} onChange={e => apply({ ...p, y: +e.target.value })}>
        <option value="">Année</option>
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
    </div>
  );
}
