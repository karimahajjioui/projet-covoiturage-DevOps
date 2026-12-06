import { useEffect, useRef, useState } from "react";

type L = "fr" | "en" | "ar";
const LOC: Record<L, string> = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" };
const TXT: Record<L, { pick: string; clear: string; prev: string; next: string }> = {
  fr: { pick: "Choisir une date", clear: "Effacer", prev: "Mois précédent", next: "Mois suivant" },
  en: { pick: "Pick a date", clear: "Clear", prev: "Previous month", next: "Next month" },
  ar: { pick: "اختر تاريخا", clear: "مسح", prev: "الشهر السابق", next: "الشهر التالي" },
};
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function CalendarPick({ value, onChange, min, lang, clearable = true }: { value: string; onChange: (v: string) => void; min: string; lang: L; clearable?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [minY, minM] = min.split("-").map(Number); // minM : 1 à 12
  const start = value ? new Date(value + "T12:00:00") : new Date(minY, minM - 1, 1);
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const loc = LOC[lang]; const t = TXT[lang];

  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h);
  }, []);

  const monthName = (m: number) => new Intl.DateTimeFormat(loc, { month: "long" }).format(new Date(2026, m, 1));
  const years = [minY, minY + 1, minY + 2];
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: "short" }).format(new Date(2026, 0, 5 + i))); // lundi en premier
  const offset = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const count = new Date(view.y, view.m + 1, 0).getDate();
  const atMin = view.y === minY && view.m <= minM - 1;
  const atMax = view.y === years[years.length - 1] && view.m === 11;
  const go = (delta: number) => setView(v => { const d = new Date(v.y, v.m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const setYear = (y: number) => setView(v => ({ y, m: y === minY ? Math.max(v.m, minM - 1) : v.m }));
  const label = value ? new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric" }).format(new Date(value + "T12:00:00")) : t.pick;

  return <div className="cal-wrap" ref={ref}>
    <button type="button" className={value ? "cal-trigger set" : "cal-trigger"} onClick={() => setOpen(!open)}>{label}</button>
    {open && <div className="cal-pop">
      <div className="cal-head">
        <button type="button" aria-label={t.prev} disabled={atMin} onClick={() => go(-1)}>‹</button>
        <select className="cal-sel" value={view.m} onChange={e => setView(v => ({ ...v, m: +e.target.value }))}>
          {Array.from({ length: 12 }, (_, m) => <option key={m} value={m} disabled={view.y === minY && m < minM - 1}>{monthName(m)}</option>)}
        </select>
        <select className="cal-sel" value={view.y} onChange={e => setYear(+e.target.value)}>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <button type="button" aria-label={t.next} disabled={atMax} onClick={() => go(1)}>›</button>
      </div>
      <div className="cal-grid">
        {weekdays.map(w => <span key={w} className="cal-wd">{w}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={"e" + i}/>)}
        {Array.from({ length: count }, (_, i) => {
          const d = iso(view.y, view.m, i + 1);
          return <button type="button" key={d} disabled={d < min} className={d === value ? "cal-day on" : "cal-day"} onClick={() => { onChange(d); setOpen(false); }}>{i + 1}</button>;
        })}
      </div>
      {value && clearable && <button type="button" className="cal-clear" onClick={() => { onChange(""); setOpen(false); }}>{t.clear}</button>}
    </div>}
  </div>;
}