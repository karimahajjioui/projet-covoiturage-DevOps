import { ChangeEvent, createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, ApiError, getToken, logout, setToken, type User } from "./api";
import { CityOptions, Icon, RideCard, RideModal } from "./App";
import { todayISO } from "./DateSelect";
import { pl, translate, tx } from "./i18n";
import { CalendarPick } from "./CalendarPick";
import { TimePick } from "./TimePick";
import React from 'react';

export type Lang = "fr" | "en" | "ar";
export type Ride = { id: number; driverId: number; from: string; to: string; detailFrom: string; detailTo: string; date: string; day: string; time: string; arrival: string; price: number; seats: number; driver: string; avatar: string; image: string; car: string; mine: boolean };
export type Query = { from: string; to: string; seats: string; date: string };
export type Booking = { id: number; trip_id: number; status: "pending" | "confirmed" | "rejected" | "cancelled"; user_id: number; user_name: string | null; driver_id: number | null; adults: number; children: number; total_price: string | null; from_city: string | null; to_city: string | null; trip_date: string | null; depart_time: string | null; created_at: string };
type Notif = { id: number; text: string; created_at: string; read: boolean };
type Conv = { id: number; route: string; other_id: number; other_name: string; last_text: string | null; unread: number };
type Msg = { id: number; sender_id: number; text: string; created_at: string; deleted_all?: boolean };
export type Profile = { photo: string; carPhoto: string; carName: string; bio: string; city: string; job: string; phone: string; email: string; memberSince: string; role: "passenger" | "driver" | "both"; verified: { email: boolean; phone: boolean; google: boolean } };
type Modal = null | "ride" | "profile" | { info: string } | { user: { id: number; name: string } } | { booking: Booking };
type PublicProfile = { id: number; name: string; city: string | null; job: string | null; bio: string | null; car_name: string | null; email_verified: boolean; phone_verified: boolean; google: boolean; created_at: string };

// Notifications : enregistrées en français par le serveur, traduites à l'affichage (modèles de phrases)
type NT = { re: RegExp; en: (m: RegExpExecArray) => string; ar: (m: RegExpExecArray) => string };
const NOTIF_T: NT[] = [
  { re: /^(.+) demande à réserver votre trajet(.*?)(?: — (\d+) place\(s\)(, aller-retour)?)?$/,
    en: m => `${m[1]} wants to book your ride${m[2]}${m[3] ? ` — ${m[3]} seat(s)${m[4] ? ", round trip" : ""}` : ""}`,
    ar: m => `${m[1]} يطلب حجز رحلتك${m[2]}${m[3] ? ` — ${m[3]} مقعد${m[4] ? "، ذهاب وإياب" : ""}` : ""}` },
  { re: /^Votre demande est envoyée, le conducteur doit la confirmer(.*)$/,
    en: m => `Your request was sent, the driver must confirm it${m[1]}`,
    ar: m => `تم إرسال طلبك، يجب على السائق تأكيده${m[1]}` },
  { re: /^(.+) a confirmé votre réservation(.*)$/,
    en: m => `${m[1]} confirmed your booking${m[2]}`, ar: m => `${m[1]} أكد حجزك${m[2]}` },
  { re: /^(.+) a refusé votre demande(.*)$/,
    en: m => `${m[1]} declined your request${m[2]}`, ar: m => `${m[1]} رفض طلبك${m[2]}` },
  { re: /^(.+) a annulé sa réservation(.*)$/,
    en: m => `${m[1]} cancelled their booking${m[2]}`, ar: m => `${m[1]} ألغى حجزه${m[2]}` },
  { re: /^Le conducteur a annulé le trajet(.*) : votre réservation est annulée$/,
    en: m => `The driver cancelled the ride${m[1]}: your booking is cancelled`, ar: m => `ألغى السائق الرحلة${m[1]}: تم إلغاء حجزك` },
];
export function trNotif(text: string, lang: Lang): string {
  if (lang === "fr") return text;
  for (const n of NOTIF_T) { const m = n.re.exec(text); if (m) return n[lang](m); }
  return text;
}
const svg = (s: string) => `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;
export const PERSON = svg('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#dcebe6"/><circle cx="60" cy="46" r="22" fill="#74d8b4"/><path d="M18 120c4-30 26-42 42-42s38 12 42 42z" fill="#74d8b4"/></svg>');
export const CAR = svg('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#173d5f"/><stop offset="1" stop-color="#74d8b4"/></linearGradient></defs><rect width="900" height="500" fill="url(#g)"/><g fill="#fff" fill-opacity=".9"><path d="M230 300l70-100h260l100 100z"/><rect x="150" y="290" width="600" height="100" rx="30"/></g><g fill="#102a43"><circle cx="290" cy="393" r="48"/><circle cx="620" cy="393" r="48"/></g></svg>');
export const avatarOf = (_n: string, p?: string) => p || PERSON;
const photoUrl = (id: number) => `/api/users/photo/${id}`;

const dayLabel = (date: string) => {
  const iso = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  return date === iso(0) ? "Aujourd’hui" : date === iso(1) ? "Demain" : new Date(date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" });
};
type TripDTO = { id: number; driver_id: number; driver_name: string; from_city: string; to_city: string; detail_from: string | null; detail_to: string | null; date: string; depart_time: string; arrival_time: string | null; price: string; seats_available: number; car_name: string | null; has_image: boolean };
let imgRev = 0;
const toRide = (t: TripDTO, uid: number): Ride => ({ id: t.id, driverId: t.driver_id, from: t.from_city, to: t.to_city, detailFrom: t.detail_from || t.from_city, detailTo: t.detail_to || t.to_city, date: t.date, day: dayLabel(t.date), time: t.depart_time, arrival: t.arrival_time || "—", price: Number(t.price), seats: t.seats_available, driver: t.driver_name, avatar: photoUrl(t.driver_id), image: t.has_image ? `/api/trips/${t.id}/image?v=${imgRev}` : CAR, car: t.car_name || "Véhicule non précisé", mine: t.driver_id === uid });
const toProfile = (u: any): Profile => ({ photo: u.photo || "", carPhoto: u.car_photo || "", carName: u.car_name || "", bio: u.bio || "", city: u.city || "Casablanca", job: u.job || "", phone: u.phone || "", email: u.email, memberSince: String(u.created_at || "").slice(0, 4) || "2026", role: u.role === "passenger" || u.role === "driver" ? u.role : "both", verified: { email: !!u.email_verified, phone: !!u.phone_verified, google: !!u.google } });

type Ctx = {
  user: User; profile: Profile; rides: Ride[]; mine: Ride[]; bookings: Booking[]; requests: Booking[]; notifs: Notif[]; convs: Conv[]; unread: number; lang: Lang;
  focusConv: number | null; viewProfile: (id: number, name: string) => void; startChat: (id: number, name: string) => Promise<void>;
  query: Query | null; setQuery: (q: Query | null) => void; modal: Modal; setModal: (m: Modal) => void;
  book: (r: Ride, passengers: number) => Promise<void>; decide: (id: number, accept: boolean) => Promise<void>; cancelBooking: (id: number) => Promise<void>;
  addRide: (b: Record<string, unknown>) => Promise<void>; delRide: (id: number) => Promise<void>;
  readConv: (id: number) => Promise<void>; readNotifs: () => Promise<void>; refresh: () => Promise<void>;
  setLang: (l: Lang) => void; setProfile: (p: Partial<Profile>) => Promise<void>; toast: (t: string) => void;
};
const C = createContext<Ctx>(null as unknown as Ctx);
export const useS = () => useContext(C);

export function Provider({ user, children }: { user: User; children: ReactNode }) {
  const [profile, setProf] = useState<Profile | null>(null);
  const [trips, setTrips] = useState<TripDTO[]>([]);
  const [mineT, setMineT] = useState<TripDTO[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [requests, setRequests] = useState<Booking[]>([]);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [convs, setConvs] = useState<Conv[]>([]);
  const [lang, setLangS] = useState<Lang>(() => (localStorage.getItem("rafiq_lang") as Lang) || "fr");
  const [query, setQuery] = useState<Query | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [focusConv, setFocusConv] = useState<number | null>(null);
  const [tmsg, setTmsg] = useState("");
  const [fatal, setFatal] = useState("");
  const toast = (t: string) => { setTmsg(t); setTimeout(() => setTmsg(""), 3500); };

  const refresh = useCallback(async () => {
    const r = await Promise.allSettled([api("/users/me"), api("/trips?upcoming=1"), api("/trips/mine"), api("/bookings/me"), api("/bookings/received"), api("/notifications"), api("/notifications/conversations")]);
    if (r[0].status === "fulfilled") { setProf(toProfile(r[0].value)); setFatal(""); }
    else if (r[0].status === "rejected" && !(r[0].reason instanceof ApiError && r[0].reason.status === 401)) setFatal(r[0].reason?.message || "Erreur");
    const ok = <T,>(i: number, f: (v: T) => void) => { const x = r[i]; if (x.status === "fulfilled" && Array.isArray(x.value)) f(x.value as T); };
    ok<TripDTO[]>(1, setTrips); ok<TripDTO[]>(2, setMineT); ok<Booking[]>(3, setBookings); ok<Booking[]>(4, setRequests); ok<Notif[]>(5, setNotifs); ok<Conv[]>(6, setConvs);
  }, []);
  useEffect(() => {
    refresh();
    // Temps réel : le serveur « pousse » un signal (SSE) ; l'interrogation périodique ne sert que de filet de sécurité.
    const live = typeof EventSource !== "undefined";
    let n = 0;
    let es: EventSource | null = null;
    const t = setInterval(() => { n++; if (document.hidden) return; if (!(es && es.readyState === 1) || n % 4 === 0) refresh(); }, 8000);
    if (live) {
      es = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(getToken() || "")}`);
      es.addEventListener("notification", () => refresh());
      es.addEventListener("message", () => { refresh(); window.dispatchEvent(new Event("rafiq-message")); });
    }
    return () => { clearInterval(t); es?.close(); };
 }, [refresh]);

  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    translate(lang);
    const mo = new MutationObserver(() => translate(lang));
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [lang]);
  useEffect(() => { // image absente (pas de photo / pas d'image de voiture) -> illustration par défaut
    const h = (e: Event) => { const t = e.target; if (t instanceof HTMLImageElement && !t.dataset.fb) { t.dataset.fb = "1"; t.src = t.src.includes("/api/trips/") ? CAR : PERSON; } };
    document.addEventListener("error", h, true); return () => document.removeEventListener("error", h, true);
  }, []);

  const guard = async (f: () => Promise<unknown>, okMsg?: string) => {
    try { await f(); await refresh(); if (okMsg) toast(okMsg); } catch (e) { toast(e instanceof Error ? e.message : "Erreur"); throw e; }
  };
  if (!profile) return <div className="boot">{fatal ? <><p>{fatal}</p><button className="auth-submit" onClick={refresh}>Réessayer</button><button className="logout" onClick={() => { logout(); window.dispatchEvent(new Event("rafiq-logout")); }}>Déconnexion</button></> : "Chargement…"}</div>;

  const api2: Ctx = {
        user, profile, lang, query, setQuery, modal, setModal, toast, refresh, focusConv,
    viewProfile: (id, name) => setModal({ user: { id, name } }),
    startChat: async (id, name) => {
      try {
        const c = await api<{ id: number }>("/notifications/conversations", "POST", { user_id: id, name });
        await refresh(); setModal(null); setFocusConv(c.id);
        window.dispatchEvent(new CustomEvent("rafiq-nav", { detail: "messages" }));
      } catch (e) { toast(e instanceof Error ? e.message : "Erreur"); }
    }, bookings, requests, notifs, convs,
    rides: trips.map(t => toRide(t, user.id)), mine: mineT.map(t => toRide(t, user.id)),
    unread: convs.reduce((a, c) => a + c.unread, 0),
    book: (r, passengers) => guard(() => api("/bookings", "POST", { trip_id: r.id, adults: passengers, children: 0 }), "Demande envoyée au conducteur ✓"),
    decide: (id, accept) => guard(() => api(`/bookings/${id}/${accept ? "confirm" : "reject"}`, "PATCH"), accept ? "Réservation confirmée ✓" : "Demande refusée"),
    cancelBooking: id => guard(() => api(`/bookings/${id}`, "DELETE"), "Réservation annulée"),
    addRide: b => guard(() => api("/trips", "POST", b), "Trajet publié ✓"),
    delRide: id => guard(() => api(`/trips/${id}`, "DELETE"), "Trajet supprimé"),
    readConv: async id => { await api(`/notifications/conversations/${id}/read`, "POST"); setConvs(c => c.map(x => x.id === id ? { ...x, unread: 0 } : x)); },
    readNotifs: async () => { await api("/notifications/read", "POST"); setNotifs(n => n.map(x => ({ ...x, read: true }))); },
    setLang: l => { localStorage.setItem("rafiq_lang", l); setLangS(l); },
    setProfile: async p => {
      const body: Record<string, unknown> = {};
      if (p.role !== undefined) body.role = p.role;
      if (p.photo !== undefined) body.photo = p.photo; if (p.carPhoto !== undefined) body.car_photo = p.carPhoto; if (p.carName !== undefined) body.car_name = p.carName;
      if (p.bio !== undefined) body.bio = p.bio; if (p.city !== undefined) body.city = p.city; if (p.job !== undefined) body.job = p.job;
      const carChanged = p.carPhoto !== undefined && p.carPhoto !== profile.carPhoto;
const nameChanged = p.carName !== undefined && p.carName !== profile.carName;
await guard(async () => {
  const r = await api<{ token?: string }>("/users/me", "PUT", body); if (r.token) setToken(r.token);
  if (carChanged || nameChanged) {
    const car: Record<string, unknown> = {};
    if (carChanged) car.car_image = p.carPhoto || null;
    if (nameChanged) car.car_name = p.carName;
    await api("/trips/mine/car", "PUT", car).catch(() => {});
    imgRev = Date.now();
  }
}, "Profil mis à jour ✓");
    },
  };
  return <C.Provider value={api2}>{children}{tmsg && <div className="toast">{tmsg}</div>}</C.Provider>;
}

function useOpen() {
  const [o, s] = useState(false); const r = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = (e: MouseEvent) => { if (!r.current?.contains(e.target as Node)) s(false); }; document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, []);
  return { o, s, r };
}
const hhmm = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** Vrai si le membre peut publier des trajets (conducteur ou « les deux »). Faux pour un simple passager. */
export function useCanDrive() { return useS().profile.role !== "passenger"; }
export function NotifMenu() {
  const { notifs, readNotifs, refresh } = useS(); const { o, s, r } = useOpen(); const n = notifs.filter(x => !x.read).length;
  const delNotif = async (id: number) => { try { await api(`/notifications/${id}`, "DELETE"); refresh(); } catch { /* ignore */ } };
  const clearAll = async () => { if (!confirm(tx("Tout effacer ?"))) return; try { await api("/notifications/all", "DELETE"); refresh(); } catch { /* ignore */ } };
  const [menu, setMenu] = useState(false); const [selMode, setSelMode] = useState(false); const [picked, setPicked] = useState<number[]>([]);
  const [fresh, setFresh] = useState<number[]>([]);
  const stopSel = () => { setSelMode(false); setPicked([]); };
  const delPicked = async () => { if (!picked.length) return; try { await api("/notifications/batch-delete", "POST", { ids: picked }); refresh(); } catch { /* ignore */ } stopSel(); };
  // Cloche ouverte : tout est marqué comme lu automatiquement (les nouvelles restent surlignées le temps de la lecture)
  useEffect(() => {
    if (!o) { setFresh([]); return; }
    const ids = notifs.filter(x => !x.read).map(x => x.id);
    if (ids.length) { setFresh(f => f.concat(ids.filter(i => !f.includes(i)))); readNotifs().catch(() => {}); }
  }, [o, notifs]); // eslint-disable-line
  return <div className="pop-wrap" ref={r}>
    <button className="notification" aria-label="Notifications" onClick={() => s(!o)}><Icon name="bell" size={20}/>{n > 0 && <span/>}</button>
    {o && <div className="pop"><div className="pop-head"><strong>Notifications</strong>{selMode ? <><button onClick={delPicked} disabled={!picked.length}>{tx("Supprimer")} ({picked.length})</button><button onClick={stopSel}>Annuler</button></> : <div className="kebab"><button type="button" aria-label="Plus d'options" onClick={() => setMenu(!menu)}>⋮</button>{menu && <div className="kebab-menu">{notifs.length > 0 && <button onClick={() => { setSelMode(true); setMenu(false); }}>Sélectionner</button>}{notifs.length > 0 && <button className="danger" onClick={() => { setMenu(false); clearAll(); }}>Tout effacer</button>}</div>}</div>}</div>
    {notifs.length === 0 ? <p className="pop-empty">Aucune notification</p> : notifs.map(x => <div key={x.id} className={fresh.includes(x.id) ? "pop-item new" : "pop-item"} onClick={selMode ? () => setPicked(p => p.includes(x.id) ? p.filter(i => i !== x.id) : [...p, x.id]) : undefined}>{selMode && <input type="checkbox" checked={picked.includes(x.id)} readOnly/>}<span>{x.text}</span><small>{hhmm(x.created_at)}</small>{!selMode && <button type="button" className="pop-x" aria-label="Supprimer" onClick={() => delNotif(x.id)}>×</button>}</div>)}</div>}
  </div>;
}
export function LangMenu() {
  const { lang, setLang } = useS(); const { o, s, r } = useOpen();
  return <div className="pop-wrap" ref={r}>
    <button className="language" onClick={() => s(!o)}>{lang.toUpperCase()} <Icon name="chevron" size={14}/></button>
    {o && <div className="pop small">{([["fr", "Français"], ["en", "English"], ["ar", "العربية"]] as [Lang, string][]).map(([k, l]) => <button key={k} className={k === lang ? "pop-opt on" : "pop-opt"} onClick={() => { setLang(k); s(false); }}>{l}</button>)}</div>}
  </div>;
}

export function resize(file: File, max = 640): Promise<string> {
  return new Promise(res => { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)); const c = document.createElement("canvas"); c.width = i.width * k; c.height = i.height * k; c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", .8)); }; i.src = r.result as string; }; r.readAsDataURL(file); });
}
export function PhotoPick({ value, onChange, label, round }: { value: string; onChange: (v: string) => void; label: string; round?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return <div className="pp"><div className={round ? "pp-img round" : "pp-img"} style={value ? { backgroundImage: `url(${value})` } : undefined}>{!value && "+"}</div>
    <div><button type="button" className="pp-btn" onClick={() => ref.current?.click()}>{label}</button>{value && <button type="button" className="pp-x" onClick={() => onChange("")}>Retirer</button>}</div>
    <input ref={ref} hidden type="file" accept="image/*" onChange={async (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) onChange(await resize(f)); e.target.value = ""; }}/></div>;
}

function Shell({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}><div className="fm"><button className="modal-close" onClick={close} aria-label="Fermer"><Icon name="close"/></button><h2>{title}</h2>{children}</div></div>;
}
const pad2 = (n: number) => String(n).padStart(2, "0");
// Heures proposées toutes les 15 minutes ; si la date est aujourd'hui, seules les heures à venir
const timeSlots = (date: string) => {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: string[] = [];
  for (let m = 0; m < 1440; m += 15) {
    if (date === todayISO(0) && m <= nowMin) continue;
    out.push(`${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`);
  }
  return out;
};
function RideForm({ close }: { close: () => void }) {
  const { profile, addRide, lang } = useS();
  const iso = (n: number) => todayISO(n);
  const [f, setF] = useState({ from: "Casablanca", to: "Rabat", detailFrom: "", detailTo: "", date: iso(1), time: "08:00", arrival: "10:00", price: 50, seats: 3, car: profile.carName, image: profile.carPhoto });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string | number) => setF(x => ({ ...x, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (f.from === f.to) return setErr("Le départ et la destination doivent être différents.");
    if (!f.date) return setErr("Choisissez une date complète.");
    if (new Date(`${f.date}T${f.time}:00`).getTime() < Date.now()) return setErr("La date et l’heure de départ doivent être dans le futur.");
    setBusy(true);
    try { await addRide({ from_city: f.from, to_city: f.to, detail_from: f.detailFrom, detail_to: f.detailTo, departure_time: `${f.date} ${f.time}:00`, arrival_time: f.arrival, price: Number(f.price), seats: Number(f.seats), car_name: f.car, car_image: f.image || null }); close(); }
    catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); } finally { setBusy(false); }
  };
  return <Shell title="Proposer un trajet" close={close}><form className="fm-form" onSubmit={submit}>
    <div className="fm-row"><label><span>Départ</span><select value={f.from} onChange={e => set("from", e.target.value)}><CityOptions/></select></label><label><span>Destination</span><select value={f.to} onChange={e => set("to", e.target.value)}><CityOptions/></select></label></div>
    <div className="fm-row"><label><span>Lieu de départ</span><input value={f.detailFrom} onChange={e => set("detailFrom", e.target.value)} placeholder="Gare, quartier…"/></label><label><span>Lieu d’arrivée</span><input value={f.detailTo} onChange={e => set("detailTo", e.target.value)} placeholder="Centre-ville…"/></label></div>
    <div className="fm-field"><span className="fm-lab">Date</span><CalendarPick lang={lang} clearable={false} value={f.date} min={todayISO(0)} onChange={v => set("date", v)}/></div>
    <div className="fm-row"><div className="fm-field"><span className="fm-lab">Heure de départ</span><TimePick value={f.time} onChange={v => set("time", v)}/></div><div className="fm-field"><span className="fm-lab">Arrivée</span><TimePick value={f.arrival} onChange={v => set("arrival", v)}/></div></div>
    <div className="fm-row"><label><span>Prix par personne (MAD)</span><input type="number" min={5} max={2000} required value={f.price} onChange={e => set("price", e.target.value)}/></label><label><span>Places disponibles</span><select value={f.seats} onChange={e => set("seats", e.target.value)}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label></div>
    <label><span>Véhicule</span><input value={f.car} onChange={e => set("car", e.target.value)} placeholder="Renault Clio · Blanc"/></label>
    <PhotoPick value={f.image} onChange={v => set("image", v)} label="Photo de la voiture"/>
    {err && <div className="auth-error">{err}</div>}
    <button className="auth-submit" disabled={busy}>{busy ? "Publication…" : "Publier le trajet"}</button></form></Shell>;
}

function ProfileForm({ close }: { close: () => void }) {
  const { profile, setProfile } = useS(); const [p, setP] = useState(profile); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: keyof Profile, v: string) => setP(x => ({ ...x, [k]: v }));
  return <Shell title="Modifier le profil" close={close}><form className="fm-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await setProfile({ photo: p.photo, carPhoto: p.carPhoto, carName: p.carName, bio: p.bio, city: p.city, job: p.job, role: p.role }); close(); } catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); } finally { setBusy(false); } }}>
    <PhotoPick round value={p.photo} onChange={v => set("photo", v)} label="Changer ma photo"/>
    <div className="fm-row"><label><span>Ville</span><select value={p.city} onChange={e => set("city", e.target.value)}><CityOptions/></select></label><label><span>Profession</span><input value={p.job} onChange={e => set("job", e.target.value)}/></label></div>
    <label><span>Je suis</span>
  <select value={p.role} onChange={e => set("role", e.target.value)}>
    {profile.role === "passenger" && <option value="passenger">Passager</option>}
    <option value="driver">Conducteur</option>
    <option value="both">Les deux</option>
  </select>
  {profile.role !== "passenger" && (
    <small className="modal-note">Un conducteur ne peut pas redevenir passager.</small>
  )}
</label>
    <label><span>Téléphone (vérifié, non modifiable)</span><input value={profile.phone} disabled/></label>
    <label><span>À propos de moi</span><textarea rows={3} value={p.bio} onChange={e => set("bio", e.target.value)}/></label>
    {p.role !== "passenger" && (
    <>
    <label><span>Mon véhicule</span><input value={p.carName} onChange={e => set("carName", e.target.value)} placeholder="Volkswagen Golf · Gris"/></label>
    <PhotoPick value={p.carPhoto} onChange={v => set("carPhoto", v)} label="Photo de ma voiture"/></>)}
    {err && <div className="auth-error">{err}</div>}
    <button className="auth-submit" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button></form></Shell>;

  }
function ProfileView({ id, name, close }: { id: number; name: string; close: () => void }) {
  const { user, startChat } = useS(); const [p, setP] = useState<PublicProfile | null>(null); const [err, setErr] = useState("");
  useEffect(() => { api<PublicProfile>(`/users/profile/${id}`).then(setP).catch(e => setErr(e instanceof Error ? e.message : "Erreur")); }, [id]);
  const badges = p ? ([["Téléphone vérifié", p.phone_verified], ["E-mail vérifié", p.email_verified], ["Compte Google lié", p.google]] as [string, boolean][]).filter(b => b[1]) : [];
  return <Shell title={p?.name || name} close={close}>
    <div className="pv-head"><img src={photoUrl(id)} alt=""/><div><strong>{p?.name || name}</strong><span>{[p?.job, p?.city].filter(Boolean).join(" · ") || "Membre rafiq."}</span>{p && <small>Membre depuis {String(p.created_at).slice(0, 4)}</small>}</div></div>
    {err && <div className="auth-error">{err}</div>}
    {badges.length > 0 && <div className="pv-badges">{badges.map(b => <span key={b[0]}><Icon name="check" size={13}/> {b[0]}</span>)}</div>}
    {p?.bio && <p className="fm-p">{p.bio}</p>}
    {p?.car_name && <p className="fm-p"><Icon name="car" size={15}/> {p.car_name}</p>}
    {id !== user.id && <button className="auth-submit" onClick={() => startChat(id, p?.name || name)}>Envoyer un message</button>}
  </Shell>;
}

// Un trajet est « parti » dès que sa date ET son heure de départ sont passées
const departed = (b: Booking) => !!b.trip_date && !!b.depart_time && new Date(`${b.trip_date}T${b.depart_time}:00`).getTime() < Date.now();

function BookingDetail({ b, close }: { b: Booking; close: () => void }) {
  const { user, bookings, startChat, cancelBooking, lang } = useS();
  const live = bookings.find(x => x.id === b.id) || b;
  const [t, setT] = useState<TripDTO | null>(null);
  const [d, setD] = useState<PublicProfile | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<TripDTO>(`/trips/${b.trip_id}`).then(setT).catch(() => setErr("Trajet introuvable : il a peut-être été supprimé par le conducteur.")); }, [b.trip_id]);
  const driverId = b.driver_id ?? t?.driver_id ?? null;
  useEffect(() => { if (driverId !== null) api<PublicProfile>(`/users/profile/${driverId}`).then(setD).catch(() => {}); }, [driverId]);
  const driverName = d?.name || t?.driver_name || "Conducteur";
  const date = t?.date || live.trip_date;
  const done = departed(live), over = live.status === "rejected" || live.status === "cancelled";
  const badges = d ? ([["Téléphone vérifié", d.phone_verified], ["E-mail vérifié", d.email_verified], ["Compte Google lié", d.google]] as [string, boolean][]).filter(x => x[1]) : [];
  const from = t?.from_city || live.from_city || "", to = t?.to_city || live.to_city || "";
  return <Shell title="Détails de la réservation" close={close}>
    {err && <div className="auth-error">{err}</div>}
    <div className="bd-top"><div><span className={`bd-status ${live.status}`}>{statusFr[live.status]}</span><h3>{from} → {to}</h3><p>{date ? new Date(date + "T12:00:00").toLocaleDateString(lang === "fr" ? "fr-FR" : lang === "en" ? "en-GB" : "ar-MA-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "—"}</p></div><strong>{live.total_price ?? "—"} MAD</strong></div>
    <div className="bd-grid">
      <div><span>Départ</span><strong>{t?.detail_from || from} · {t?.depart_time || live.depart_time || "—"}</strong></div>
      <div><span>Arrivée</span><strong>{t?.detail_to || to} · {t?.arrival_time || "—"}</strong></div>
      <div><span>Passagers</span><strong>{people(live)}</strong></div>
      <div><span>Prix par personne</span><strong>{t ? `${Number(t.price)} MAD` : "—"}</strong></div>
      <div><span>Véhicule</span><strong>{t?.car_name || d?.car_name || "Véhicule non précisé"}</strong></div>
      <div><span>Réservation n°</span><strong>{live.id}</strong></div>
    </div>
    <h4 className="bd-h">Conducteur</h4>
    <div className="pv-head">{driverId !== null && <img src={photoUrl(driverId)} alt=""/>}<div><strong>{driverName}</strong><span>{[d?.job, d?.city].filter(Boolean).join(" · ") || "Membre rafiq."}</span>{d && <small>Membre depuis {String(d.created_at).slice(0, 4)}</small>}</div></div>
    {badges.length > 0 && <div className="pv-badges">{badges.map(x => <span key={x[0]}><Icon name="check" size={13}/> {x[0]}</span>)}</div>}
    {d?.bio && <p className="fm-p">{d.bio}</p>}
    <div className="bd-actions">
      {driverId !== null && driverId !== user.id && <button type="button" className="auth-submit" onClick={() => startChat(driverId, driverName)}>Envoyer un message</button>}
      {(!done || over) && <button type="button" className="bd-cancel" disabled={busy} onClick={async () => { if (!over && !confirm(tx("Annuler cette réservation ?"))) return; setBusy(true); try { await cancelBooking(b.id); close(); } catch { setBusy(false); } }}>{over ? "Supprimer" : "Annuler la réservation"}</button>}
    </div>
  </Shell>;
}

const INFO: Record<string, string[]> = {
  "À propos": ["rafiq. est une plateforme de covoiturage pensée pour tous les citoyens, dans les 12 régions du Maroc.", "Notre mission : rendre les déplacements plus simples, moins chers et plus humains."],
  "Sécurité": ["Chaque profil peut être vérifié : e-mail et téléphone sont confirmés par code à l’inscription.", "Échangez uniquement via la messagerie rafiq.", "En cas de problème, utilisez la rubrique Aide."],
  "Aide": ["Comment réserver ? Ouvrez un trajet, choisissez le nombre de places puis « Envoyer la demande » : le prix est celui fixé par le conducteur, qui confirme ou refuse.", "Comment proposer un trajet ? Cliquez sur « Proposer un trajet » et remplissez le formulaire.", "Comment annuler ? Allez dans Réservations puis « Annuler ».", "Contact : support@rafiq.ma"],
  "Conditions": ["En utilisant rafiq., vous acceptez de fournir des informations exactes et de respecter les autres membres.", "Le partage de frais ne doit pas dépasser le coût réel du trajet."],
};
export function Overlay({ selected, close }: { selected: number | null; close: () => void }) {
  const { modal, setModal, rides } = useS();
  const canDrive = useCanDrive();
  const ride = selected !== null ? rides.find(r => r.id === selected) : null;
  return <>
    {ride && <RideModal ride={ride} close={close}/>}
    {modal === "ride" && canDrive && <RideForm close={() => setModal(null)}/>}
    {modal === "profile" && <ProfileForm close={() => setModal(null)}/>}
    {modal && typeof modal === "object" && "user" in modal && <ProfileView id={modal.user.id} name={modal.user.name} close={() => setModal(null)}/>}
    {modal && typeof modal === "object" && "booking" in modal && <BookingDetail b={modal.booking} close={() => setModal(null)}/>}
    {modal && typeof modal === "object" && "info" in modal && <Shell title={modal.info} close={() => setModal(null)}>{INFO[modal.info]?.map(p => <p key={p} className="fm-p">{p}</p>)}</Shell>}
  </>;
}

export function MessagesPage() {
  const chatRef = useRef<HTMLDivElement>(null);
  const { convs, readConv, refresh, user, focusConv, viewProfile, toast } = useS();
  const [active, setActive] = useState<number | undefined>(focusConv ?? convs[0]?.id); const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState(""); const [q, setQ] = useState("");
  const c = convs.find(x => x.id === active);
  useEffect(() => { if (active === undefined && convs[0]) setActive(convs[0].id); }, [convs, active]);
  useEffect(() => { if (focusConv !== null) setActive(focusConv); }, [focusConv]);
  useEffect(() => {
    if (active === undefined) return; let on = true;
    const f = async () => { try { const m = await api<Msg[]>(`/notifications/conversations/${active}/messages`); if (on) setMsgs(m); } catch { /* ignore */ } };
    f(); window.addEventListener("rafiq-message", f);
    const t = setInterval(f, typeof EventSource !== "undefined" ? 15000 : 3000);
    return () => { on = false; clearInterval(t); window.removeEventListener("rafiq-message", f); };
  }, [active]);
  useEffect(() => { if (active !== undefined) { if (convs.find(x => x.id === active)?.unread) readConv(active).catch(() => {}); } chatRef.current?.scrollIntoView({ block: "end" }); }, [active, msgs.length, convs]); // eslint-disable-line
  const [sel, setSel] = useState<number | null>(null); const [ask, setAsk] = useState<Msg | null>(null); const [kebab, setKebab] = useState(false);
  const [selMode, setSelMode] = useState(false); const [picked, setPicked] = useState<number[]>([]); const [askMany, setAskMany] = useState(false);
  const stopSel = () => { setSelMode(false); setPicked([]); setAskMany(false); };
  useEffect(() => { setSelMode(false); setPicked([]); setAskMany(false); }, [active]);
  useEffect(() => { const h = () => { setSel(null); setKebab(false); }; document.addEventListener("click", h); return () => document.removeEventListener("click", h); }, []);
  // « Supprimer tout » : efface les messages chez moi seulement, l'autre personne garde les siens
  const clearConv = async () => {
    setKebab(false);
    if (!c || !confirm(tx("Effacer tous les messages de cette discussion pour vous ?"))) return;
    try { await api(`/notifications/conversations/${c.id}/clear`, "POST"); setMsgs([]); refresh(); } catch { /* ignore */ }
  };
  const delMsg = async (id: number, mode: "me" | "all") => {
    try {
      await api(`/notifications/conversations/${active}/messages/${id}?for=${mode}`, "DELETE");
      setMsgs(x => mode === "me" ? x.filter(y => y.id !== id) : x.map(y => y.id === id ? { ...y, text: "", deleted_all: true } : y));
      refresh();
    } catch { /* ignore */ }
    setAsk(null); setSel(null);
  };
  // Suppression de plusieurs messages sélectionnés (un appel par message, puis rechargement de la liste)
  const delMany = async (ids: number[], mode: "me" | "all") => {
    await Promise.allSettled(ids.map(id => api(`/notifications/conversations/${active}/messages/${id}?for=${mode}`, "DELETE")));
    try { setMsgs(await api<Msg[]>(`/notifications/conversations/${active}/messages`)); } catch { /* ignore */ }
    refresh(); stopSel();
  };
  const copyMsg = async (m: Msg) => { try { await navigator.clipboard.writeText(m.text); toast("Copié ✓"); } catch { /* ignore */ } setSel(null); };
  const copyPicked = async () => {
    const t = msgs.filter(m => picked.includes(m.id) && !m.deleted_all).map(m => m.text).join("\n");
    try { await navigator.clipboard.writeText(t); toast("Copié ✓"); } catch { /* ignore */ }
    stopSel();
  };
  const togglePick = (id: number) => setPicked(p => p.includes(id) ? p.filter(i => i !== id) : [...p, id]);
  const pickedMsgs = msgs.filter(m => picked.includes(m.id));
  const canAll = pickedMsgs.length > 0 && pickedMsgs.every(m => m.sender_id === user.id && !m.deleted_all);
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr); const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
    if (date.toDateString() === yesterday.toDateString()) return "Hier";
    return date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  };
  const send = async (e: FormEvent) => {
    e.preventDefault(); const t = text.trim(); if (!t || active === undefined) return; setText("");
    const m = await api<Msg>(`/notifications/conversations/${active}/messages`, "POST", { text: t }); setMsgs(x => [...x, m]); refresh();
  };
  return <main className="app-page narrow messages-page">
    <section className="page-head"><div><span className="eyebrow">Votre communauté</span><h1>Messages</h1><p>Échangez avec vos conducteurs et passagers.</p></div></section>
    <div className="messages-panel" >
      <aside><div className="message-search"><Icon name="search" size={16}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher"/></div>
        {convs.filter(x => x.other_name.toLowerCase().includes(q.toLowerCase())).map(x => <button key={x.id} className={x.id === active ? "active" : ""} onClick={() => setActive(x.id)}><img src={photoUrl(x.other_id)} alt=""/><span><strong>{x.other_name}</strong><small>{x.last_text || x.route}</small></span>{x.unread > 0 && <i/>}</button>)}</aside>
      {c ? <section className="conversation">
        <header><button type="button" className="driver-link" onClick={() => viewProfile(c.other_id, c.other_name)}><img src={photoUrl(c.other_id)} alt=""/><div><strong>{c.other_name} <Icon name="shield" size={13}/></strong><span>{c.route}</span></div></button><div className="kebab"><button type="button" aria-label="Plus d'options" onClick={e => { e.stopPropagation(); setKebab(!kebab); }}>⋮</button>{kebab && <div className="kebab-menu" onClick={e => e.stopPropagation()}><button className="danger" onClick={clearConv} disabled={!msgs.length}>Supprimer tout</button><button onClick={() => { setKebab(false); setSelMode(true); setPicked([]); }} disabled={!msgs.length}>Sélectionner</button></div>}</div></header>
        <div className="chat">
          {msgs.map((m, i) => {
            const showDate = i === 0 || new Date(m.created_at).toDateString() !== new Date(msgs[i - 1].created_at).toDateString();
            return <React.Fragment key={m.id}>
              {showDate && <div className="date-separator"><span>{formatDate(m.created_at)}</span></div>}
              <div className={(m.sender_id === user.id ? "bubble sent" : "bubble received") + (m.deleted_all ? " gone" : "") + (picked.includes(m.id) ? " picked" : "")} onClick={e => { e.stopPropagation(); if (selMode) togglePick(m.id); else setSel(sel === m.id ? null : m.id); }}>
                {selMode && <input type="checkbox" checked={picked.includes(m.id)} readOnly/>}
                {m.deleted_all ? <em>Ce message a été supprimé</em> : m.text}
                <time>{new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time>
                {!selMode && sel === m.id && <div className="msg-menu" onClick={e => e.stopPropagation()}>{!m.deleted_all && <button onClick={() => copyMsg(m)}>Copier</button>}<button className="danger" onClick={() => { setAsk(m); setSel(null); }}>Supprimer</button></div>}
              </div>
            </React.Fragment>;
          })}
          <div ref={chatRef}/></div>
        {selMode
          ? <div className="sel-bar"><strong>{picked.length}</strong><span>sélectionné(s)</span><button onClick={copyPicked} disabled={!picked.length}>Copier</button><button className="danger" onClick={() => setAskMany(true)} disabled={!picked.length}>{tx("Supprimer")} ({picked.length})</button><button onClick={stopSel}>Annuler</button></div>
          : <form onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} placeholder="Écrire un message…"/><button aria-label="Envoyer"><Icon name="send" size={18}/></button></form>}
      </section> : <section className="conversation"><div className="empty-state"><h2>Aucune conversation</h2><p>Une conversation s’ouvre dès qu’une demande de réservation est envoyée.</p></div></section>}
    </div>
    {ask && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setAsk(null); }}><div className="del-modal"><h3>Supprimer le message ?</h3>{ask.sender_id === user.id && !ask.deleted_all && <button onClick={() => delMsg(ask.id, "all")}>Supprimer pour tout le monde</button>}<button onClick={() => delMsg(ask.id, "me")}>Supprimer pour moi</button><button className="cancel" onClick={() => setAsk(null)}>Annuler</button></div></div>}
    {askMany && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setAskMany(false); }}><div className="del-modal"><h3>Supprimer les messages sélectionnés ?</h3>{canAll && <button onClick={() => delMany(picked, "all")}>Supprimer pour tout le monde</button>}<button onClick={() => delMany(picked, "me")}>Supprimer pour moi</button><button className="cancel" onClick={() => setAskMany(false)}>Annuler</button></div></div>}
  </main>;
}

const dayLabelShort = (d: string | null) => (d ? dayLabel(d) : "—");
const people = (b: Booking) => pl(b.adults + b.children, "passager");

export function BookBox({ ride }: { ride: Ride }) {
  const { bookings, book } = useS();
  const [n, setN] = useState(1); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const mine = bookings.find(b => b.trip_id === ride.id && b.status !== "rejected" && b.status !== "cancelled");
  const max = Math.min(4, ride.seats);
  if (ride.mine) return <small className="modal-note">C’est votre trajet : vous ne pouvez pas le réserver.</small>;
  if (mine) return <button className="booking-button success" disabled><Icon name="check"/> {mine.status === "pending" ? "Demande envoyée — en attente du conducteur" : "Réservation confirmée"}</button>;
  return <>
    <label className="seat-pick"><span>Places</span><select value={n} onChange={e => setN(+e.target.value)}>{Array.from({ length: max }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></label>
    <div className="quote"><div><span>{ride.price} MAD × {pl(n, "place")}</span><b className="total">{ride.price * n} MAD</b></div></div>
    <small className="modal-note">Le conducteur doit confirmer votre demande ; vous serez notifié.</small>
    {err && <div className="auth-error">{err}</div>}
    <button className="booking-button" disabled={busy || max < 1} onClick={async () => { setBusy(true); try { await book(ride, n); } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); } }}>{busy ? "Envoi…" : `Envoyer la demande · ${ride.price * n} MAD`}</button>
  </>;
}

const statusFr: Record<string, string> = { pending: "En attente", confirmed: "Confirmée", rejected: "Refusée", cancelled: "Annulée" };
export function MyTrips({ openRide }: { openRide: (id: number) => void }) {
  const { mine, delRide, setModal, requests, decide, lang, viewProfile } = useS();
  const [open, setOpen] = useState<number | null>(null);
  const pending = requests.filter(b => b.status === "pending");
  const [qf, setQf] = useState(""); const [qt, setQt] = useState(""); const [qd, setQd] = useState("");
  const shown = mine.filter(r => (!qf || r.from === qf) && (!qt || r.to === qt) && (!qd || r.date === qd));
  const clear = () => { setQf(""); setQt(""); setQd(""); };
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">Espace conducteur</span><h1>Mes trajets</h1><p>Publiez, gérez et retrouvez tous vos départs.</p></div><button className="button button-dark" onClick={() => setModal("ride")}><Icon name="plus" size={17}/> Proposer un trajet</button></section>
    {pending.length > 0 && <section className="req-box"><h3>Réservations reçues <span className="count">({pending.length})</span></h3>{pending.map(b => <div key={b.id} className="bk"><div className="bk-d"><b>{dayLabelShort(b.trip_date)}</b><span>{b.depart_time || ""}</span></div><div><button type="button" className="name-link" onClick={() => viewProfile(b.user_id, b.user_name || "Passager")}><strong>{b.user_name || "Passager"}</strong></button><span>{b.from_city} → {b.to_city} · {people(b)} · {statusFr[b.status]}</span></div><b>{b.total_price ?? "—"} MAD</b>
      {b.status === "pending" ? <div className="bk-btns"><button className="ok" onClick={() => decide(b.id, true).catch(() => {})}>Confirmer</button><button onClick={() => decide(b.id, false).catch(() => {})}>Refuser</button></div> : <span/>}</div>)}</section>}
      {mine.length > 0 && <div className="mine-search">
      <select value={qf} onChange={e => setQf(e.target.value)}><option value="">Départ : tous</option><CityOptions/></select>
      <select value={qt} onChange={e => setQt(e.target.value)}><option value="">Arrivée : toutes</option><CityOptions/></select>
      <div className="mine-date"><CalendarPick lang={lang} value={qd} min={todayISO(-365)} onChange={setQd}/></div>
      {(qf || qt || qd) && <button onClick={clear}>Effacer ×</button>}
    </div>}
    {mine.length === 0 ? <div className="empty-state"><i><Icon name="car" size={28}/></i><h2>Votre prochain trajet commence ici</h2><p>Partagez votre route avec des passagers qui vont dans la même direction.</p><button className="button button-dark" onClick={() => setModal("ride")}>Créer un trajet <Icon name="arrow" size={17}/></button></div>
      : <div className="ride-grid">{shown.map(r => <div key={r.id} className="mine"><RideCard ride={r} onOpen={() => openRide(r.id)}/><button className="mine-pax" onClick={() => setOpen(r.id)}>Passagers</button><button className="mine-del" onClick={() => { if (confirm(tx("Supprimer ce trajet ? Les réservations seront annulées et les passagers prévenus."))) delRide(r.id).catch(() => {}); }}>Supprimer</button></div>)}</div>}
    {mine.length > 0 && shown.length === 0 && <p className="pop-empty">{tx("Aucun trajet ne correspond.")}</p>}
    {open !== null && <Shell title="Passagers du trajet" close={() => setOpen(null)}>
      {(["confirmed", "rejected", "cancelled"] as const).map(st => {
        const l = requests.filter(b => b.trip_id === open && b.status === st);
        return l.length ? <div key={st}><h4 className="bd-h">{statusFr[st]}s</h4>{l.map(b => <p key={b.id} className="fm-p">{b.user_name || "Passager"} · {people(b)}</p>)}</div> : null;
      })}
      {requests.filter(b => b.trip_id === open && b.status !== "pending").length === 0 && <p className="fm-p">Aucun passager pour le moment.</p>}
    </Shell>}
  </main>;
}

export function Bookings({ go }: { go: (p: "explorer") => void }) {
  const { bookings, cancelBooking, setModal, user } = useS(); const [tab, setTab] = useState<"confirmed" | "pending" | "done" | "rejected">("confirmed");
  const pick = (b: Booking) => b.status === "rejected" || b.status === "cancelled" ? "rejected" : departed(b) ? "done" : b.status === "pending" ? "pending" : "confirmed";
  // Point de notification sur les onglets : retenu dans le navigateur, par utilisateur
  const SEEN = `rafiq_seen_${user.id}`;
  const readSeen = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(SEEN) || "{}"); } catch { return {}; } };
  const [seen, setSeen] = useState<Record<string, string>>(readSeen);
  const dot = (k: string) => bookings.some(b => pick(b) === k && seen[b.id] !== b.status);
  const openTab = (k: "confirmed" | "pending" | "done" | "rejected") => {
    setTab(k);
    const n = { ...seen }; bookings.filter(b => pick(b) === k).forEach(b => { n[b.id] = b.status; });
    try { localStorage.setItem(SEEN, JSON.stringify(n)); } catch { /* stockage indisponible */ }
    setSeen(n);
  };
  const list = bookings.filter(b => pick(b) === tab);
  const tabs: ["confirmed" | "pending" | "done" | "rejected", string][] = [["confirmed", "À venir"], ["pending", "En attente"], ["done", "Terminés"], ["rejected", "Refusées / annulées"]];
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">Vos voyages</span><h1>Mes réservations</h1><p>Suivez vos demandes et vos prochains départs.</p></div></section>
    <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={tab === k ? "active" : ""} onClick={() => openTab(k)}>{l}{dot(k) && <span className="tab-dot"/>}</button>)}</div>
    {list.length === 0 ? <div className="empty-state"><i><Icon name="calendar" size={28}/></i><h2>Aucune réservation pour le moment</h2><p>Trouvez un trajet et envoyez votre demande en quelques secondes.</p><button className="button button-dark" onClick={() => go("explorer")}>Explorer les trajets <Icon name="arrow" size={17}/></button></div>
      : list.map(b => <div key={b.id} className="bk click" role="button" tabIndex={0} onClick={() => setModal({ booking: b })} onKeyDown={e => { if (e.key === "Enter") setModal({ booking: b }); }}><div className="bk-d"><b>{dayLabelShort(b.trip_date)}</b><span>{b.depart_time || ""}</span></div><div><strong>{b.from_city ? `${b.from_city} → ${b.to_city}` : `Trajet n°${b.trip_id}`}</strong><span>{people(b)} · {statusFr[b.status]}</span></div><b>{b.total_price ?? "—"} MAD</b>{(tab === "pending" || tab === "confirmed" || tab === "rejected") ? <button onClick={e => { e.stopPropagation(); if (tab === "rejected" || confirm(tx("Annuler cette réservation ?"))) cancelBooking(b.id).catch(() => {}); }}>{tab === "rejected" ? "Supprimer" : "Annuler"}</button> : <span/>}</div>)}
  </main>;
}