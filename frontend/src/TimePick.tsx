const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

export function TimePick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [h, m] = (value || "08:00").split(":");
  return <div className="time-pick">
    <select aria-label="Heure" value={h} onChange={e => onChange(`${e.target.value}:${m}`)}>
      {HOURS.map(x => <option key={x} value={x}>{x}</option>)}
    </select>
    <b>:</b>
    <select aria-label="Minutes" value={m} onChange={e => onChange(`${h}:${e.target.value}`)}>
      {MINUTES.map(x => <option key={x} value={x}>{x}</option>)}
    </select>
  </div>;
}