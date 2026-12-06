import { ChangeEvent, createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, ApiError, getToken, logout, setToken, type User } from "./api";
import { CityOptions, Icon, RideCard, RideModal } from "./App";
import { DateSelect, todayISO } from "./DateSelect";

export type Lang = "fr" | "en" | "ar";
export type Ride = { id: number; driverId: number; from: string; to: string; detailFrom: string; detailTo: string; date: string; day: string; time: string; arrival: string; price: number; seats: number; driver: string; avatar: string; image: string; car: string; mine: boolean };
export type Query = { from: string; to: string; seats: string; date: string };
export type Booking = { id: number; trip_id: number; status: "pending" | "confirmed" | "rejected"; user_id: number; user_name: string | null; driver_id: number | null; adults: number; children: number; total_price: string | null; from_city: string | null; to_city: string | null; trip_date: string | null; depart_time: string | null; created_at: string };
type Notif = { id: number; text: string; created_at: string; read: boolean };
type Conv = { id: number; route: string; other_id: number; other_name: string; last_text: string | null; unread: number };
type Msg = { id: number; sender_id: number; text: string; created_at: string };
export type Profile = { photo: string; carPhoto: string; carName: string; bio: string; city: string; job: string; phone: string; email: string; memberSince: string; verified: { email: boolean; phone: boolean; google: boolean } };
type Modal = null | "ride" | "profile" | { info: string } | { user: { id: number; name: string } };
type PublicProfile = { id: number; name: string; city: string | null; job: string | null; bio: string | null; car_name: string | null; email_verified: boolean; phone_verified: boolean; google: boolean; created_at: string };

const D: [string, string, string][] = [
  ["Accueil", "Home", "الرئيسية"], ["Explorer", "Explore", "استكشاف"], ["Mes trajets", "My trips", "رحلاتي"], ["Messages", "Messages", "الرسائل"], ["Réservations", "Bookings", "الحجوزات"],
  ["Proposer un trajet", "Offer a ride", "اقترح رحلة"], ["Trouver un trajet", "Find a ride", "ابحث عن رحلة"], ["Rechercher", "Search", "بحث"], ["Départ", "From", "المغادرة"], ["Destination", "To", "الوجهة"], ["Date", "Date", "التاريخ"], ["Passagers", "Passengers", "الركاب"],
  ["Chaque route", "Every road", "كل طريق"], ["rapproche", "brings", "يقرّب"], ["le Maroc.", "Morocco closer.", "المغرب."], ["Le covoiturage, version Maroc", "Carpooling, Moroccan style", "التنقل المشترك بنكهة مغربية"],
  ["Les départs près de chez vous", "Rides leaving near you", "رحلات قريبة منك"], ["Sur la route aujourd’hui", "On the road today", "على الطريق اليوم"], ["Voir tous les trajets", "See all rides", "عرض كل الرحلات"], ["Explorer les régions", "Explore regions", "استكشف الجهات"],
  ["Voyagez l’esprit léger", "Travel with peace of mind", "سافر مطمئنا"], ["Profils vérifiés", "Verified profiles", "ملفات موثقة"], ["À propos", "About", "من نحن"], ["Sécurité", "Safety", "الأمان"], ["Aide", "Help", "المساعدة"], ["Conditions", "Terms", "الشروط"],
  ["Déconnexion", "Log out", "تسجيل الخروج"], ["Notifications", "Notifications", "الإشعارات"], ["Aucune notification", "No notifications", "لا توجد إشعارات"], ["Tout marquer comme lu", "Mark all as read", "تحديد الكل كمقروء"],
  ["Explorer le Maroc", "Explore Morocco", "استكشف المغرب"], ["Où souhaitez-vous aller ?", "Where do you want to go?", "إلى أين تريد الذهاب؟"], ["Demander à réserver", "Request to book", "اطلب الحجز"], ["Demande envoyée", "Request sent", "تم إرسال الطلب"],
  ["Modifier le profil", "Edit profile", "تعديل الملف"], ["Modifier", "Edit", "تعديل"], ["Profil vérifié", "Verified profile", "ملف موثق"], ["Mon véhicule", "My vehicle", "سيارتي"],
  ["Publier le trajet", "Publish ride", "نشر الرحلة"], ["Annuler", "Cancel", "إلغاء"], ["Enregistrer", "Save", "حفظ"], ["Supprimer", "Delete", "حذف"], ["Confirmer", "Accept", "قبول"], ["Refuser", "Decline", "رفض"],
  ["À venir", "Upcoming", "القادمة"], ["En attente", "Pending", "قيد الانتظار"], ["Terminés", "Completed", "المنتهية"], ["Annulés", "Cancelled", "الملغاة"], ["Aucune réservation pour le moment", "No bookings yet", "لا توجد حجوزات"],
  ["Votre communauté", "Your community", "مجتمعك"], ["Échangez avec vos conducteurs et passagers.", "Chat with your drivers and passengers.", "تواصل مع السائقين والركاب."], ["Le covoiturage qui rapproche le Maroc.", "Carpooling that brings Morocco closer.", "التنقل المشترك الذي يقرّب المغرب."],
  ["Votre prochain trajet commence ici", "Your next ride starts here", "رحلتك القادمة تبدأ هنا"], ["Aucun trajet trouvé", "No rides found", "لم يتم العثور على رحلات"], ["Carte des trajets", "Ride map", "خريطة الرحلات"], ["Ouvrir la carte", "Open the map", "افتح الخريطة"],
  ["Demandes de réservation", "Booking requests", "طلبات الحجز"],
  ["Des trajets simples, humains et vérifiés entre toutes les villes du Royaume.", "Simple, human and verified rides between all the cities of the Kingdom.", "رحلات بسيطة وإنسانية وموثقة بين جميع مدن المملكة."],
  ["trajets disponibles maintenant", "rides available now", "رحلات متاحة الآن"],
  ["Visualisez les départs disponibles autour de vous et explorez les itinéraires les plus actifs, de Tanger à Dakhla.", "See the departures available around you and explore the busiest routes, from Tangier to Dakhla.", "اطلع على الرحلات المتاحة حولك واكتشف أنشط المسارات من طنجة إلى الداخلة."],
  ["villes au départ", "departure cities", "مدن المغادرة"], ["départs disponibles", "available departures", "رحلات متاحة"],
  ["Départs disponibles", "Available departures", "الرحلات المتاحة"], ["Carte de démonstration", "Demo map", "خريطة تجريبية"],
  ["Partout au Royaume", "All across the Kingdom", "في كل أنحاء المملكة"],
  ["Retrouvez des départs quotidiens dans les 12 régions du Maroc. Une communauté locale, une portée nationale.", "Find daily departures in the 12 regions of Morocco. A local community with national reach.", "اعثر على رحلات يومية في جهات المغرب الاثنتي عشرة. مجتمع محلي بامتداد وطني."],
  ["La confiance à chaque kilomètre", "Trust at every kilometre", "الثقة في كل كيلومتر"],
  ["Des outils simples pour que chaque trajet soit une bonne expérience.", "Simple tools to make every ride a good experience.", "أدوات بسيطة لتكون كل رحلة تجربة جيدة."],
  ["Échangez en toute simplicité", "Chat with ease", "تواصل بسهولة"], ["Une communauté locale", "A local community", "مجتمع محلي"],
  ["Identité, téléphone et avis de la communauté pour mieux connaître votre conducteur.", "Identity, phone and community reviews to get to know your driver.", "الهوية والهاتف وآراء المجتمع لتعرف سائقك أكثر."],
  ["Discutez des détails du trajet directement dans une messagerie sécurisée.", "Discuss ride details directly in a secure messaging space.", "ناقش تفاصيل الرحلة مباشرة في مراسلة آمنة."],
  ["Une plateforme pensée pour tous les citoyens, dans toutes les régions du Maroc.", "A platform designed for everyone, in every region of Morocco.", "منصة مصممة لجميع المواطنين في كل جهات المغرب."],
  ["Trouvez le trajet qui vous ressemble parmi les départs disponibles.", "Find the ride that suits you among the available departures.", "اعثر على الرحلة التي تناسبك بين الرحلات المتاحة."],
  ["Départ le plus tôt", "Earliest departure", "أبكر مغادرة"], ["Prix le plus bas", "Lowest price", "أقل سعر"],
  ["sur tout le Maroc", "all over Morocco", "في كل المغرب"],
  ["Essayez une autre ville, ou proposez ce trajet vous-même.", "Try another city, or offer this ride yourself.", "جرب مدينة أخرى أو اقترح هذه الرحلة بنفسك."],
  ["places restantes", "seats left", "مقاعد متبقية"],
  ["1 place", "1 seat", "مقعد واحد"], ["2 places", "2 seats", "مقعدان"], ["3 places", "3 seats", "3 مقاعد"], ["4 places", "4 seats", "4 مقاعد"],
  ["Espace conducteur", "Driver area", "فضاء السائق"], ["Publiez, gérez et retrouvez tous vos départs.", "Publish, manage and find all your departures.", "انشر وأدر واعثر على جميع رحلاتك."],
  ["Réservations reçues", "Bookings received", "الحجوزات المستلمة"], ["Créer un trajet", "Create a ride", "إنشاء رحلة"],
  ["Partagez votre route avec des passagers qui vont dans la même direction.", "Share your route with passengers going the same way.", "شارك طريقك مع ركاب يسلكون الاتجاه نفسه."],
  ["Vos voyages", "Your trips", "رحلاتك"], ["Mes réservations", "My bookings", "حجوزاتي"],
  ["Suivez vos demandes et vos prochains départs.", "Follow your requests and your upcoming departures.", "تابع طلباتك ورحلاتك القادمة."],
  ["Refusées", "Declined", "المرفوضة"], ["Confirmée", "Confirmed", "مؤكدة"], ["Refusée", "Declined", "مرفوضة"],
  ["Explorer les trajets", "Browse rides", "استكشف الرحلات"],
  ["Trouvez un trajet et envoyez votre demande en quelques secondes.", "Find a ride and send your request in seconds.", "اعثر على رحلة وأرسل طلبك في ثوان."],
  ["Aucune conversation", "No conversations", "لا توجد محادثات"],
  ["Une conversation s’ouvre dès qu’une demande de réservation est envoyée.", "A conversation opens as soon as a booking request is sent.", "تفتح المحادثة بمجرد إرسال طلب حجز."],
  ["Membre", "Member", "عضو"], ["Langues", "Languages", "اللغات"], ["Profession", "Occupation", "المهنة"], ["Confiance & sécurité", "Trust & safety", "الثقة والأمان"],
  ["Vérifié", "Verified", "موثق"], ["Téléphone vérifié", "Phone verified", "الهاتف موثق"], ["Adresse e-mail confirmée", "E-mail confirmed", "البريد الإلكتروني مؤكد"], ["Compte Google lié", "Google account linked", "حساب جوجل مرتبط"],
  ["Aucun véhicule", "No vehicle", "لا توجد سيارة"], ["Véhicule enregistré", "Vehicle saved", "السيارة مسجلة"], ["Ajoutez-le via Modifier le profil", "Add it via Edit profile", "أضفها عبر تعديل الملف"],
  ["Places", "Seats", "المقاعد"],
  ["Le conducteur doit confirmer votre demande ; vous serez notifié.", "The driver must confirm your request; you will be notified.", "يجب على السائق تأكيد طلبك وسيتم إشعارك."],
  ["C’est votre trajet : vous ne pouvez pas le réserver.", "This is your ride: you cannot book it.", "هذه رحلتك ولا يمكنك حجزها."],
  ["Arrivée", "Arrival", "الوصول"], ["Lieu de départ", "Departure point", "مكان المغادرة"], ["Lieu d’arrivée", "Arrival point", "مكان الوصول"], ["Heure de départ", "Departure time", "وقت المغادرة"],
  ["Prix par personne (MAD)", "Price per person (MAD)", "السعر للفرد (درهم)"], ["Places disponibles", "Available seats", "المقاعد المتاحة"], ["Véhicule", "Vehicle", "السيارة"], ["Photo de la voiture", "Car photo", "صورة السيارة"],
  ["Le Maroc à portée", "Morocco within reach", "المغرب في متناول"],
  ["de trajet", "of a ride", "رحلة"],
  ["Du nord au sud,", "From north to south,", "من الشمال إلى الجنوب،"],
  ["on avance ensemble.", "we move forward together.", "نتقدّم معًا."],
  ["Régions couvertes", "Regions covered", "المناطق المغطاة"],
  ["départ disponible", "departure available", "رحلة متاحة"],
];
const T: Record<string, { en: string; ar: string }> = {};
D.forEach(([f, en, ar]) => (T[f] = { en, ar }));
const seen = new WeakMap<Node, { fr: string; tr: string }>();
function translate(lang: Lang) {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = w.nextNode())) {
    const v = n.nodeValue || "";
    let r = seen.get(n);
    if (!r || v !== r.tr) r = { fr: v, tr: v };
    const k = r.fr.trim();
    const nv = lang === "fr" || !k ? r.fr : r.fr.replace(k, T[k]?.[lang] ?? k);
    if (nv !== v) n.nodeValue = nv;
    seen.set(n, { fr: r.fr, tr: nv });
  }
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
const toRide = (t: TripDTO, uid: number): Ride => ({ id: t.id, driverId: t.driver_id, from: t.from_city, to: t.to_city, detailFrom: t.detail_from || t.from_city, detailTo: t.detail_to || t.to_city, date: t.date, day: dayLabel(t.date), time: t.depart_time, arrival: t.arrival_time || "—", price: Number(t.price), seats: t.seats_available, driver: t.driver_name, avatar: photoUrl(t.driver_id), image: t.has_image ? `/api/trips/${t.id}/image` : CAR, car: t.car_name || "Véhicule non précisé", mine: t.driver_id === uid });
const toProfile = (u: any): Profile => ({ photo: u.photo || "", carPhoto: u.car_photo || "", carName: u.car_name || "", bio: u.bio || "", city: u.city || "Casablanca", job: u.job || "", phone: u.phone || "", email: u.email, memberSince: String(u.created_at || "").slice(0, 4) || "2026", verified: { email: !!u.email_verified, phone: !!u.phone_verified, google: !!u.google } });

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
      if (p.photo !== undefined) body.photo = p.photo; if (p.carPhoto !== undefined) body.car_photo = p.carPhoto; if (p.carName !== undefined) body.car_name = p.carName;
      if (p.bio !== undefined) body.bio = p.bio; if (p.city !== undefined) body.city = p.city; if (p.job !== undefined) body.job = p.job;
      await guard(async () => { const r = await api<{ token?: string }>("/users/me", "PUT", body); if (r.token) setToken(r.token); }, "Profil mis à jour ✓");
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

export function NotifMenu() {
  const { notifs, readNotifs } = useS(); const { o, s, r } = useOpen(); const n = notifs.filter(x => !x.read).length;
  return <div className="pop-wrap" ref={r}>
    <button className="notification" aria-label="Notifications" onClick={() => s(!o)}><Icon name="bell" size={20}/>{n > 0 && <span/>}</button>
    {o && <div className="pop"><div className="pop-head"><strong>Notifications</strong>{n > 0 && <button onClick={readNotifs}>Tout marquer comme lu</button>}</div>
      {notifs.length === 0 ? <p className="pop-empty">Aucune notification</p> : notifs.map(x => <div key={x.id} className={x.read ? "pop-item" : "pop-item new"}><span>{x.text}</span><small>{hhmm(x.created_at)}</small></div>)}</div>}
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

function RideForm({ close }: { close: () => void }) {
  const { profile, addRide } = useS();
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
    <div className="fm-row three"><label><span>Date</span><DateSelect value={f.date} min={todayISO(0)} max={todayISO(365)} onChange={v => set("date", v)}/></label><label><span>Heure de départ</span><input type="time" required value={f.time} onChange={e => set("time", e.target.value)}/></label><label><span>Arrivée</span><input type="time" required value={f.arrival} onChange={e => set("arrival", e.target.value)}/></label></div>
    <div className="fm-row"><label><span>Prix par personne (MAD)</span><input type="number" min={5} max={2000} required value={f.price} onChange={e => set("price", e.target.value)}/></label><label><span>Places disponibles</span><select value={f.seats} onChange={e => set("seats", e.target.value)}>{[1, 2, 3, 4, 5, 6].map(n => <option key={n}>{n}</option>)}</select></label></div>
    <label><span>Véhicule</span><input value={f.car} onChange={e => set("car", e.target.value)} placeholder="Renault Clio · Blanc"/></label>
    <PhotoPick value={f.image} onChange={v => set("image", v)} label="Photo de la voiture"/>
    {err && <div className="auth-error">{err}</div>}
    <button className="auth-submit" disabled={busy}>{busy ? "Publication…" : "Publier le trajet"}</button></form></Shell>;
}

function ProfileForm({ close }: { close: () => void }) {
  const { profile, setProfile } = useS(); const [p, setP] = useState(profile); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: keyof Profile, v: string) => setP(x => ({ ...x, [k]: v }));
  return <Shell title="Modifier le profil" close={close}><form className="fm-form" onSubmit={async e => { e.preventDefault(); setBusy(true); try { await setProfile({ photo: p.photo, carPhoto: p.carPhoto, carName: p.carName, bio: p.bio, city: p.city, job: p.job }); close(); } catch (x) { setErr(x instanceof Error ? x.message : "Erreur"); } finally { setBusy(false); } }}>
    <PhotoPick round value={p.photo} onChange={v => set("photo", v)} label="Changer ma photo"/>
    <div className="fm-row"><label><span>Ville</span><select value={p.city} onChange={e => set("city", e.target.value)}><CityOptions/></select></label><label><span>Profession</span><input value={p.job} onChange={e => set("job", e.target.value)}/></label></div>
    <label><span>Téléphone (vérifié, non modifiable)</span><input value={profile.phone} disabled/></label>
    <label><span>À propos de moi</span><textarea rows={3} value={p.bio} onChange={e => set("bio", e.target.value)}/></label>
    <label><span>Mon véhicule</span><input value={p.carName} onChange={e => set("carName", e.target.value)} placeholder="Volkswagen Golf · Gris"/></label>
    <PhotoPick value={p.carPhoto} onChange={v => set("carPhoto", v)} label="Photo de ma voiture"/>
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

const INFO: Record<string, string[]> = {
  "À propos": ["rafiq. est une plateforme de covoiturage pensée pour tous les citoyens, dans les 12 régions du Maroc.", "Notre mission : rendre les déplacements plus simples, moins chers et plus humains."],
  "Sécurité": ["Chaque profil peut être vérifié : e-mail et téléphone sont confirmés par code à l’inscription.", "Échangez uniquement via la messagerie rafiq.", "En cas de problème, utilisez la rubrique Aide."],
  "Aide": ["Comment réserver ? Ouvrez un trajet, choisissez le nombre de places puis « Envoyer la demande » : le prix est celui fixé par le conducteur, qui confirme ou refuse.", "Comment proposer un trajet ? Cliquez sur « Proposer un trajet » et remplissez le formulaire.", "Comment annuler ? Allez dans Réservations puis « Annuler ».", "Contact : support@rafiq.ma"],
  "Conditions": ["En utilisant rafiq., vous acceptez de fournir des informations exactes et de respecter les autres membres.", "Le partage de frais ne doit pas dépasser le coût réel du trajet."],
};
export function Overlay({ selected, close }: { selected: number | null; close: () => void }) {
  const { modal, setModal, rides } = useS();
  const ride = selected !== null ? rides.find(r => r.id === selected) : null;
  return <>
    {ride && <RideModal ride={ride} close={close}/>}
    {modal === "ride" && <RideForm close={() => setModal(null)}/>}
    {modal === "profile" && <ProfileForm close={() => setModal(null)}/>}
    {modal && typeof modal === "object" && "user" in modal && <ProfileView id={modal.user.id} name={modal.user.name} close={() => setModal(null)}/>}
    {modal && typeof modal === "object" && "info" in modal && <Shell title={modal.info} close={() => setModal(null)}>{INFO[modal.info]?.map(p => <p key={p} className="fm-p">{p}</p>)}</Shell>}
  </>;
}

export function MessagesPage() {
  const { convs, readConv, refresh, user, focusConv, viewProfile } = useS();
  const [active, setActive] = useState<number | undefined>(focusConv ?? convs[0]?.id); const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState(""); const [q, setQ] = useState(""); const end = useRef<HTMLDivElement>(null);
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
  useEffect(() => { if (active !== undefined) { if (convs.find(x => x.id === active)?.unread) readConv(active).catch(() => {}); } end.current?.scrollIntoView({ block: "end" }); }, [active, msgs.length, convs]); // eslint-disable-line
  const send = async (e: FormEvent) => {
    e.preventDefault(); const t = text.trim(); if (!t || active === undefined) return; setText("");
    const m = await api<Msg>(`/notifications/conversations/${active}/messages`, "POST", { text: t }); setMsgs(x => [...x, m]); refresh();
  };
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">Votre communauté</span><h1>Messages</h1><p>Échangez avec vos conducteurs et passagers.</p></div></section>
    <div className="messages-panel">
      <aside><div className="message-search"><Icon name="search" size={16}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher"/></div>
        {convs.filter(x => x.other_name.toLowerCase().includes(q.toLowerCase())).map(x => <button key={x.id} className={x.id === active ? "active" : ""} onClick={() => setActive(x.id)}><img src={photoUrl(x.other_id)} alt=""/><span><strong>{x.other_name}</strong><small>{x.last_text || x.route}</small></span>{x.unread > 0 && <i/>}</button>)}</aside>
      {c ? <section className="conversation">
        <header><button type="button" className="driver-link" onClick={() => viewProfile(c.other_id, c.other_name)}><img src={photoUrl(c.other_id)} alt=""/><div><strong>{c.other_name} <Icon name="shield" size={13}/></strong><span>{c.route}</span></div></button></header>
        <div className="chat">{msgs.map(m => <div key={m.id} className={m.sender_id === user.id ? "bubble sent" : "bubble received"}>{m.text}<time>{new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</time></div>)}<div ref={end}/></div>
        <form onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} placeholder="Écrire un message…"/><button aria-label="Envoyer"><Icon name="send" size={18}/></button></form>
      </section> : <section className="conversation"><div className="empty-state"><h2>Aucune conversation</h2><p>Une conversation s’ouvre dès qu’une demande de réservation est envoyée.</p></div></section>}
    </div>
  </main>;
}

const dayLabelShort = (d: string | null) => (d ? dayLabel(d) : "—");
const people = (b: Booking) => `${b.adults + b.children} passager${b.adults + b.children > 1 ? "s" : ""}`;

export function BookBox({ ride }: { ride: Ride }) {
  const { bookings, book } = useS();
  const [n, setN] = useState(1); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const mine = bookings.find(b => b.trip_id === ride.id && b.status !== "rejected");
  const max = Math.min(4, ride.seats);
  if (ride.mine) return <small className="modal-note">C’est votre trajet : vous ne pouvez pas le réserver.</small>;
  if (mine) return <button className="booking-button success" disabled><Icon name="check"/> {mine.status === "pending" ? "Demande envoyée — en attente du conducteur" : "Réservation confirmée"}</button>;
  return <>
    <label className="seat-pick"><span>Places</span><select value={n} onChange={e => setN(+e.target.value)}>{Array.from({ length: max }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select></label>
    <div className="quote"><div><span>{ride.price} MAD × {n} place{n > 1 ? "s" : ""}</span><b className="total">{ride.price * n} MAD</b></div></div>
    <small className="modal-note">Le conducteur doit confirmer votre demande ; vous serez notifié.</small>
    {err && <div className="auth-error">{err}</div>}
    <button className="booking-button" disabled={busy || max < 1} onClick={async () => { setBusy(true); try { await book(ride, n); } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); } finally { setBusy(false); } }}>{busy ? "Envoi…" : `Envoyer la demande · ${ride.price * n} MAD`}</button>
  </>;
}

const statusFr: Record<string, string> = { pending: "En attente", confirmed: "Confirmée", rejected: "Refusée" };
export function MyTrips({ openRide }: { openRide: (id: number) => void }) {
  const { mine, delRide, setModal, requests, decide, viewProfile } = useS();
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">Espace conducteur</span><h1>Mes trajets</h1><p>Publiez, gérez et retrouvez tous vos départs.</p></div><button className="button button-dark" onClick={() => setModal("ride")}><Icon name="plus" size={17}/> Proposer un trajet</button></section>
    {requests.length > 0 && <section className="req-box"><h3>Réservations reçues</h3>{requests.map(b => <div key={b.id} className="bk"><div className="bk-d"><b>{dayLabelShort(b.trip_date)}</b><span>{b.depart_time || ""}</span></div><div><button type="button" className="name-link" onClick={() => viewProfile(b.user_id, b.user_name || "Passager")}><strong>{b.user_name || "Passager"}</strong></button><span>{b.from_city} → {b.to_city} · {people(b)} · {statusFr[b.status]}</span></div><b>{b.total_price ?? "—"} MAD</b>
      {b.status === "pending" ? <div className="bk-btns"><button className="ok" onClick={() => decide(b.id, true).catch(() => {})}>Confirmer</button><button onClick={() => decide(b.id, false).catch(() => {})}>Refuser</button></div> : <span/>}</div>)}</section>}
    {mine.length === 0 ? <div className="empty-state"><i><Icon name="car" size={28}/></i><h2>Votre prochain trajet commence ici</h2><p>Partagez votre route avec des passagers qui vont dans la même direction.</p><button className="button button-dark" onClick={() => setModal("ride")}>Créer un trajet <Icon name="arrow" size={17}/></button></div>
      : <div className="ride-grid">{mine.map(r => <div key={r.id} className="mine"><RideCard ride={r} onOpen={() => openRide(r.id)}/><button className="mine-del" onClick={() => { if (confirm("Supprimer ce trajet ? Les réservations seront annulées et les passagers prévenus.")) delRide(r.id).catch(() => {}); }}>Supprimer</button></div>)}</div>}
  </main>;
}

export function Bookings({ go }: { go: (p: "explorer") => void }) {
  const { bookings, cancelBooking } = useS(); const [tab, setTab] = useState<"confirmed" | "pending" | "done" | "rejected">("confirmed");
  const today = new Date().toISOString().slice(0, 10);
  const pick = (b: Booking) => b.status === "rejected" ? "rejected" : b.status === "pending" ? "pending" : (b.trip_date && b.trip_date < today ? "done" : "confirmed");
  const list = bookings.filter(b => pick(b) === tab);
  const tabs: ["confirmed" | "pending" | "done" | "rejected", string][] = [["confirmed", "À venir"], ["pending", "En attente"], ["done", "Terminés"], ["rejected", "Refusées"]];
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">Vos voyages</span><h1>Mes réservations</h1><p>Suivez vos demandes et vos prochains départs.</p></div></section>
    <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>{l}{k === "pending" && bookings.some(b => b.status === "pending") ? " •" : ""}</button>)}</div>
    {list.length === 0 ? <div className="empty-state"><i><Icon name="calendar" size={28}/></i><h2>Aucune réservation pour le moment</h2><p>Trouvez un trajet et envoyez votre demande en quelques secondes.</p><button className="button button-dark" onClick={() => go("explorer")}>Explorer les trajets <Icon name="arrow" size={17}/></button></div>
      : list.map(b => <div key={b.id} className="bk"><div className="bk-d"><b>{dayLabelShort(b.trip_date)}</b><span>{b.depart_time || ""}</span></div><div><strong>{b.from_city ? `${b.from_city} → ${b.to_city}` : `Trajet n°${b.trip_id}`}</strong><span>{people(b)} · {statusFr[b.status]}</span></div><b>{b.total_price ?? "—"} MAD</b>{(tab === "pending" || tab === "confirmed" || tab === "rejected") ? <button onClick={() => { if (tab === "rejected" || confirm("Annuler cette réservation ?")) cancelBooking(b.id).catch(() => {}); }}>{tab === "rejected" ? "Supprimer" : "Annuler"}</button> : <span/>}</div>)}
  </main>;
}