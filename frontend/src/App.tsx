import { FormEvent, ReactNode, useEffect, useState } from "react";
import AuthPage from "./AuthPage";
import { pl, tx } from "./i18n";
import { Bookings, BookBox, LangMenu, MessagesPage, MyTrips, NotifMenu, Overlay, Provider, avatarOf, useCanDrive, useS, type Query, type Ride } from "./features";
import { getUser, logout, type User } from "./api";
import { DateSelect, todayISO } from "./DateSelect";
import { CalendarPick } from "./CalendarPick";

type Page = "accueil" | "explorer" | "trajets" | "messages" | "reservations" | "profil";
type IconName =
  | "logo" | "home" | "compass" | "car" | "message" | "calendar" | "plus"
  | "pin" | "arrow" | "swap" | "search" | "users" | "star" | "shield"
  | "clock" | "check" | "chevron" | "bell" | "menu" | "send" | "close";

const paths: Record<IconName, ReactNode> = {
  logo: <><path d="M5 12.5 19.5 5l-5.2 14-3.1-5.1L5 12.5Z"/><path d="m11.2 13.9 3.2-3.4"/></>,
  home: <><path d="m4 11 8-7 8 7"/><path d="M6.5 10v10h11V10M10 20v-6h4v6"/></>,
  compass: <><circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z"/></>,
  car: <><path d="m5 11 1.6-4h10.8l1.6 4"/><path d="M4 11h16v7H4zM7 18v2m10-2v2M7 14h.1m9.9 0h.1"/></>,
  message: <path d="M4 5h16v11H9l-5 4V5Z"/>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>,
  swap: <path d="m7 7 3-3m-3 3 3 3M17 17l-3 3m3-3-3-3M8 7h9v5m-1 5H7v-5"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 20c.5-4 2.5-6 6-6s5.5 2 6 6M16 6a3 3 0 0 1 0 5.5M17 14.5c2.3.7 3.6 2.5 4 5.5"/></>,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z"/>,
  shield: <><path d="M12 3 5 6v5c0 5 2.8 8 7 10 4.2-2 7-5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  chevron: <path d="m8 10 4 4 4-4"/>,
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 6-3 7-3 7h18s-3-1-3-7M10 20h4"/></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
  send: <><path d="m4 4 17 8-17 8 3-8-3-8Z"/><path d="M7 12h14"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
};

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}



const navItems: { id: Page; label: string; icon: IconName }[] = [
  { id: "accueil", label: "Accueil", icon: "home" },
  { id: "explorer", label: "Explorer", icon: "compass" },
  { id: "trajets", label: "Mes trajets", icon: "car" },
  { id: "messages", label: "Messages", icon: "message" },
  { id: "reservations", label: "Réservations", icon: "calendar" },
];

const cityGroups = [
  {
    region: "Aéroports et grandes gares",
    cities: ["Aéroport Mohammed V", "Aéroport Marrakech-Ménara", "Aéroport Agadir-Al Massira", "Aéroport Fès-Saïss", "Aéroport Tanger-Ibn Battouta", "Gare Casa Voyageurs", "Gare Rabat Agdal", "Gare Marrakech", "Gare Tanger Ville", "Gare Kénitra"],
  },
  {
    region: "Casablanca–Settat",
    cities: ["Casablanca", "Mohammédia", "Aïn Harrouda", "Benslimane", "Berrechid", "Bouskoura", "Dar Bouazza", "El Jadida", "Médiouna", "Nouaceur", "Settat", "Sidi Bennour"],
  },
  {
    region: "Rabat–Salé–Kénitra",
    cities: ["Rabat", "Salé", "Témara", "Skhirat", "Kénitra", "Sidi Kacem", "Sidi Slimane", "Khémisset", "Tiflet"],
  },
  {
    region: "Marrakech–Safi",
    cities: ["Marrakech", "Safi", "Essaouira", "El Kelâa des Sraghna", "Ben Guerir", "Chichaoua", "Youssoufia"],
  },
  {
    region: "Fès–Meknès",
    cities: ["Fès", "Meknès", "Ifrane", "Azrou", "Sefrou", "Taza", "El Hajeb", "Boulemane", "Taounate"],
  },
  {
    region: "Tanger–Tétouan–Al Hoceïma",
    cities: ["Tanger", "Tétouan", "Al Hoceïma", "Chefchaouen", "Larache", "Asilah", "Ksar El Kébir", "Fnideq", "M'diq"],
  },
  {
    region: "Souss–Massa",
    cities: ["Agadir", "Inezgane", "Aït Melloul", "Taroudant", "Tiznit", "Tata", "Biougra"],
  },
  {
    region: "L'Oriental",
    cities: ["Oujda", "Nador", "Berkane", "Taourirt", "Jerada", "Driouch", "Saïdia", "Guercif"],
  },
  {
    region: "Béni Mellal–Khénifra",
    cities: ["Béni Mellal", "Khénifra", "Khouribga", "Fquih Ben Salah", "Azilal", "Oued Zem"],
  },
  {
    region: "Drâa–Tafilalet",
    cities: ["Errachidia", "Ouarzazate", "Zagora", "Tinghir", "Midelt", "Merzouga"],
  },
  {
    region: "Guelmim–Oued Noun",
    cities: ["Guelmim", "Sidi Ifni", "Tan-Tan", "Assa"],
  },
  {
    region: "Laâyoune–Sakia El Hamra",
    cities: ["Laâyoune", "Boujdour", "Tarfaya", "Es-Semara"],
  },
  {
    region: "Dakhla–Oued Ed-Dahab",
    cities: ["Dakhla", "Aousserd"],
  },
];

export function CityOptions() {
  return <>{cityGroups.map(group => <optgroup key={group.region} label={group.region}>{group.cities.map(city => <option key={city} value={city}>{city}</option>)}</optgroup>)}</>;
}

function Logo() {
  return <button className="logo" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span className="logo-mark"><Icon name="logo" size={22}/></span><span>rafiq<span>.</span></span></button>;
}

function Header({ page, onNavigate, user, onLogout }: { page: Page; onNavigate: (p: Page) => void; user: User; onLogout: () => void }) {
  const [mobile, setMobile] = useState(false);
  const { unread, profile, requests } = useS();
  const canDrive = useCanDrive();
  return <header className="header">
    <div className="header-inner">
      <Logo />
      <nav className={mobile ? "main-nav open" : "main-nav"}>
        {navItems.filter(item => canDrive || item.id !== "trajets").map(item => <button key={item.id} onClick={() => { onNavigate(item.id); setMobile(false); }} className={page === item.id ? "active" : ""}><Icon name={item.icon} size={17}/>{item.label}{item.id === "messages" && unread > 0 && <i>{unread}</i>}{item.id === "trajets" && requests.some(b => b.status === "pending") && <span className="tab-dot"/>}</button>)}
      </nav>
      <div className="header-actions">
        <LangMenu/>
        <NotifMenu/>
        <button className="profile-chip" onClick={() => onNavigate("profil")}>
          <img src={avatarOf(user.name, profile.photo)} alt={`Profil de ${user.name}`}/>
          <span>{user.name.split(" ")[0]}</span>
        </button>
        <button className="logout" onClick={onLogout}>Déconnexion</button>
        <button className="mobile-menu" onClick={() => setMobile(!mobile)} aria-label="Menu"><Icon name={mobile ? "close" : "menu"}/></button>
      </div>
    </div>
  </header>;
}

function SearchBox({ compact = false, onSubmit }: { compact?: boolean; onSubmit: (q: Query) => void }) {
  const [seats, setSeats] = useState("1 place");
  const { lang } = useS();
  const [date, setDate] = useState("");
  const [from, setFrom] = useState("Casablanca");
  const [to, setTo] = useState("Rabat");
  const swap = () => { const value = from; setFrom(to); setTo(value); };
   return <form className={compact ? "search-box compact" : "search-box"} onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit({ from, to, seats, date }); }}>
    <label><span>Départ</span><div><Icon name="pin" size={18}/><select value={from} onChange={e => setFrom(e.target.value)}><CityOptions/></select></div></label>
    <button className="swap" type="button" onClick={swap} aria-label="Inverser départ et destination"><Icon name="swap" size={18}/></button>
    <label><span>Destination</span><div><Icon name="pin" size={18}/><select value={to} onChange={e => setTo(e.target.value)}><CityOptions/></select></div></label>
    <label className="date-field"><span>Date</span><div><Icon name="calendar" size={18}/><CalendarPick lang={lang} value={date} min={todayISO(0)} onChange={setDate}/></div></label>
    <label className="passengers"><span>Passagers</span><div><Icon name="users" size={18}/><select value={seats} onChange={e => setSeats(e.target.value)}><option>1 place</option><option>2 places</option><option>3 places</option><option>4 places</option></select></div></label>
    <button className="search-button" type="submit"><Icon name="search" size={19}/><span>Rechercher</span></button>
  </form>;
}

export function RideCard({ ride, onOpen }: { ride: Ride; onOpen: () => void }) {
  const { viewProfile } = useS();
  return <article className="ride-card" onClick={onOpen}>
    <div className="ride-photo">
      <img src={ride.image} alt={`${ride.car} pour le trajet ${ride.from} vers ${ride.to}`}/>
      <span className="ride-day">{ride.day} · {ride.time}</span>
      <span className="ride-price">{ride.price} <small>MAD</small></span>
    </div>
    <div className="ride-body">
      <div className="route">
        <div className="route-line"><i/><span/></div>
        <div className="route-copy">
          <p><strong>{ride.from}</strong><span>{ride.detailFrom}</span><time>{ride.time}</time></p>
          <p><strong>{ride.to}</strong><span>{ride.detailTo}</span><time>{ride.arrival}</time></p>
        </div>
      </div>
      <div className="driver">
        <button type="button" className="driver-link" onClick={e => { e.stopPropagation(); viewProfile(ride.driverId, ride.driver); }}>
          <img src={ride.avatar} alt=""/>
          <div><strong>{ride.driver} <b><Icon name="shield" size={13}/></b></strong><span>{ride.car}</span></div>
        </button>
        <em>{pl(ride.seats, "place")}</em>
      </div>
    </div>
  </article>;
}

function MoroccoDemoMap({ onExplore }: { onExplore: () => void }) {
  const { rides: all } = useS();
  const cnt = (c: string) => all.filter(r => r.from === c).length;
  const points = [
    { name: "Tanger", count: cnt("Tanger"), className: "tanger" },
    { name: "Rabat", count: cnt("Rabat"), className: "rabat" },
    { name: "Casablanca", count: cnt("Casablanca"), className: "casa" },
    { name: "Marrakech", count: cnt("Marrakech"), className: "marrakech" },
    { name: "Agadir", count: cnt("Agadir"), className: "agadir" },
    { name: "Fès", count: cnt("Fès"), className: "fes" },
    { name: "Oujda", count: cnt("Oujda"), className: "oujda" },
    { name: "Dakhla", count: cnt("Dakhla"), className: "dakhla" },
  ];
  return <section className="section map-showcase">
    <div className="demo-map-copy">
      <span className="eyebrow">Carte des trajets</span>
      <h2>Le Maroc à portée<br/>de trajet.</h2>
      <p>Visualisez les départs disponibles autour de vous et explorez les itinéraires les plus actifs, de Tanger à Dakhla.</p>
       <div className="map-stats"><div><strong>{new Set(all.map(r => r.from)).size}</strong><span>villes au départ</span></div><div><strong>{all.length}</strong><span>départs disponibles</span></div></div>
    </div>
    <div className="morocco-map">
      <div className="map-grid"/>
      <div className="morocco-shape">
        <svg viewBox="0 0 340 570" aria-label="Carte de démonstration du Maroc">
          <path d="M99 17 219 31l35 36-10 60 34 51-39 66-18 117-35 58-17 119-65 15-35-55 26-86-8-92 37-84-32-75 25-58-18-43 20-43Z" fill="currentColor"/>
          <path d="M116 55c37 57 87 102 113 178-32 55-57 110-65 176M88 167c48 22 88 34 146 12M89 315c41-2 75 14 109 49" fill="none" stroke="white" strokeOpacity=".72" strokeWidth="3" strokeDasharray="7 7"/>
        </svg>
        {points.map(point => <button key={point.name} className={`city-point ${point.className}`} title={`${point.count} trajet(s) au départ de ${point.name}`} onClick={onExplore}><i/><span><strong>{point.name}</strong><small>{pl(point.count, "trajet")}</small></span></button>)}
      </div>
      <div className="map-legend"><span><i/>Départs disponibles</span><small>Carte de démonstration</small></div>
    </div>
  </section>;
}

function Home({ go, openRide }: { go: (p: Page) => void; openRide: (id: number) => void }) {
  const { setQuery, setModal, rides: all } = useS();
  const canDrive = useCanDrive();
  const counts: Record<string, number> = {}; all.forEach(r => { counts[r.from] = (counts[r.from] || 0) + 1; });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, n]) => [c, pl(n, "trajet")]);
  return <>
    <main>
      <section className="hero">
        <div className="hero-image"><img src="/assets/covoit-hero.png" alt="Covoiturage sur la corniche de Casablanca"/></div>
        <div className="hero-overlay"/>
        <div className="hero-content">
          <h1>Au Maroc, chaque ville a son histoire.<br/><em>Écrivez la vôtre, ensemble.</em></h1>
          <p>Des trajets simples et vérifiés entre toutes les villes du Royaume.</p>
          <div className="hero-actions">
            <button className="button button-light" onClick={() => go("explorer")}>Trouver un trajet <Icon name="arrow" size={18}/></button>
            {canDrive && <button className="button button-ghost" onClick={() => setModal("ride")}><Icon name="plus" size={18}/> Proposer un trajet</button>}
          </div>
        </div>
        <div className="social-proof"><div className="avatar-stack">{all.slice(0, 3).map(r => <img key={r.id} src={r.avatar} alt=""/>)}</div><div><strong>{all.length}</strong><span>trajets disponibles maintenant</span></div></div>
      </section>
      <div className="search-wrap"><SearchBox onSubmit={q => { setQuery(q); go("explorer"); }}/></div>

      <section className="section routes-section">
        <div className="section-heading">
          <div><span className="eyebrow">Sur la route aujourd’hui</span><h2>Les départs près de chez vous</h2></div>
          <button className="text-button" onClick={() => { setQuery(null); go("explorer"); }}>Voir tous les trajets <Icon name="arrow" size={17}/></button>
          </div>
          <div className="ride-grid">{all.slice(0, 3).map(ride => <RideCard key={ride.id} ride={ride} onOpen={() => openRide(ride.id)}/>)}</div>
      </section>

      <MoroccoDemoMap onExplore={() => go("explorer")}/>

      <section className="regions">
        <div className="regions-copy">
          <span className="eyebrow light">Partout au Royaume</span>
          <h2>Du nord au sud,<br/>on avance ensemble.</h2>
          <p>Retrouvez des départs quotidiens dans les 12 régions du Maroc. Une communauté locale, une portée nationale.</p>
          <button className="button button-mint" onClick={() => go("explorer")}>Explorer les régions <Icon name="arrow" size={18}/></button>
        </div>
        <div className="region-list">
          {top.map((r, i) => <button key={r[0]} onClick={() => go("explorer")}><span>0{i + 1}</span><strong>{r[0]}</strong><em>{r[1]}</em><Icon name="arrow"/></button>)}
        </div>
      </section>

      <section className="section trust-section">
        <div className="section-heading centered"><div><span className="eyebrow">La confiance à chaque kilomètre</span><h2>Voyagez l’esprit léger</h2><p>Des outils simples pour que chaque trajet soit une bonne expérience.</p></div></div>
        <div className="trust-grid">
          <div><i><Icon name="shield" size={25}/></i><span>01</span><h3>Profils vérifiés</h3><p>Identité, téléphone et avis de la communauté pour mieux connaître votre conducteur.</p></div>
          <div><i><Icon name="message" size={25}/></i><span>02</span><h3>Échangez en toute simplicité</h3><p>Discutez des détails du trajet directement dans une messagerie sécurisée.</p></div>
          <div><i><Icon name="users" size={25}/></i><span>03</span><h3>Une communauté locale</h3><p>Une plateforme pensée pour tous les citoyens, dans toutes les régions du Maroc.</p></div>
        </div>
      </section>
    </main>
    <footer><Logo/><p>Le covoiturage qui rapproche le Maroc.</p><div><a onClick={() => setModal({ info: "À propos" })}>À propos</a><a onClick={() => setModal({ info: "Sécurité" })}>Sécurité</a><a onClick={() => setModal({ info: "Aide" })}>Aide</a><a onClick={() => setModal({ info: "Conditions" })}>Conditions</a></div><span>© 2026 Rafiq Maroc</span></footer>
  </>;
}

function Explorer({ openRide }: { openRide: (id: number) => void }) {
  const { rides: all, query, setQuery } = useS();
  const canDrive = useCanDrive();
  const [sort, setSort] = useState<"time" | "price" | null>(null);
  let list = query ? all.filter(r => r.from === query.from && r.to === query.to && r.seats >= parseInt(query.seats) && (!query.date || r.date === query.date)) : all;
  if (sort) list = [...list].sort(sort === "price" ? (a, b) => a.price - b.price : (a, b) => a.time.localeCompare(b.time));
  return <main className="app-page">
    <section className="page-head">
      <div><span className="eyebrow">Explorer le Maroc</span><h1>Où souhaitez-vous aller ?</h1><p>Trouvez le trajet qui vous ressemble parmi les départs disponibles.</p></div>
      <div className="region-count"><strong>12</strong><span>régions<br/>couvertes</span></div>
    </section>
    <SearchBox compact onSubmit={setQuery}/>
    <section className="explore-layout">
      <div>
        <div className="results-bar"><p><strong>{pl(list.length, "trajet")}</strong>{query ? ` · ${query.from} → ${query.to}` : ""}</p><div>{query && <button onClick={() => setQuery(null)}>← Voir tous les trajets</button>}<button className={sort === "time" ? "active" : ""} onClick={() => setSort(sort === "time" ? null : "time")}>Départ le plus tôt{sort === "time" && <span aria-label="Retirer le filtre"> ×</span>}</button><button className={sort === "price" ? "active" : ""} onClick={() => setSort(sort === "price" ? null : "price")}>Prix le plus bas{sort === "price" && <span aria-label="Retirer le filtre"> ×</span>}</button></div></div>
        {list.length ? <div className="ride-grid list">{list.map(ride => <RideCard key={ride.id} ride={ride} onOpen={() => openRide(ride.id)}/>)}</div> : <div className="empty-state"><h2>Aucun trajet trouvé</h2><p>{canDrive ? "Essayez une autre ville, ou proposez ce trajet vous-même." : "Essayez une autre ville ou une autre date."}</p><button className="button button-dark" onClick={() => setQuery(null)}>Voir tous les trajets</button></div>}
      </div>
      <aside className="map-card">
                <div className="map-label start">{query ? query.from : "Maroc"}</div><div className="map-label end">{query ? query.to : "Maroc"}</div>
        <div className="map-route"><span/><i/><b/></div>
        <div className="map-note"><Icon name="pin" size={18}/><span><strong>{pl(list.length, "départ disponible")}</strong>{query ? `${query.from} → ${query.to}` : "sur tout le Maroc"}</span></div>
      </aside>
    </section>
  </main>;
}



function Profile({ name }: { name: string }) {
  const { profile, setModal, mine, bookings } = useS();
  const isDriver = profile.role !== "passenger";
  return <main className="app-page narrow profile-page">
    <section className="profile-hero">
      <img src={avatarOf(name, profile.photo)} alt={name}/>
      <div><span><Icon name="shield" size={14}/> Profil vérifié</span><h1>{name}</h1><p>{`${profile.city ? profile.city + ", " : ""}Maroc · Membre depuis ${profile.memberSince}`}</p></div>
      <button onClick={() => setModal("profile")}>Modifier le profil</button>
      <footer>
        <strong><Icon name="star" size={15}/> Membre</strong>
        {isDriver && <strong><Icon name="car" size={16}/> {pl(mine.length, "trajet")}</strong>}
        <strong><Icon name="users" size={16}/> {pl(bookings.length, "réservation")}</strong>
      </footer>
    </section>
    <div className="profile-grid">
      <section><header><h2>À propos</h2><button onClick={() => setModal("profile")}>Modifier</button></header><p>{profile.bio}</p>{profile.job && <div className="info-grid"><div><span>Profession</span><strong>{profile.job}</strong></div></div>}
        {isDriver && (
          <>
            <hr/>
            <h3>Mon véhicule</h3>
            <div className="car-info"><i>{profile.carPhoto ? <img src={profile.carPhoto} alt=""/> : <Icon name="car"/>}</i><div><strong>{profile.carName || "Aucun véhicule"}</strong><span>{profile.carName ? "Véhicule enregistré" : "Ajoutez-le via Modifier le profil"}</span></div></div>
          </>
        )}
      </section>
      <aside><h2>Confiance & sécurité</h2>{([["Téléphone vérifié", profile.verified.phone], ["Adresse e-mail confirmée", profile.verified.email], ["Compte Google lié", profile.verified.google]] as [string, boolean][]).filter(x => x[1]).map(x => <div key={x[0]}><i><Icon name="check" size={15}/></i><span><strong>{x[0]}</strong><small>Vérifié</small></span></div>)}</aside>
    </div>
  </main>;
}

export function RideModal({ ride, close }: { ride: Ride; close: () => void }) {
  const { viewProfile } = useS();
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="ride-modal">
      <button className="modal-close" onClick={close} aria-label="Fermer"><Icon name="close"/></button>
      <img className="modal-photo" src={ride.image} alt={ride.car}/>
      <div className="modal-content">
        <div className="modal-title"><div><span>{ride.day}</span><h2>{ride.from} <Icon name="arrow" size={22}/> {ride.to}</h2></div><strong>{ride.price} <small>MAD / pers.</small></strong></div>
        <div className="modal-route"><div><span>Départ</span><strong>{ride.detailFrom} · {ride.time}</strong></div><Icon name="arrow"/><div><span>Arrivée</span><strong>{ride.detailTo} · {ride.arrival}</strong></div></div>
        <div className="modal-driver"><button type="button" className="driver-link" onClick={() => viewProfile(ride.driverId, ride.driver)}><img src={ride.avatar} alt=""/><div><strong>{ride.driver} <Icon name="shield" size={14}/></strong><span>Voir le profil</span></div></button><p>{ride.car}</p></div>
        <div className="modal-meta"><span><Icon name="users" size={18}/>{pl(ride.seats, "place")} restantes</span><span><Icon name="shield" size={18}/>Profil vérifié</span></div>
        <BookBox ride={ride}/>
      </div>
    </div>
  </div>;
}

function MobileNav({ page, go }: { page: Page; go: (p: Page) => void }) {
  const canDrive = useCanDrive();
  return <nav className="mobile-bottom">{navItems.filter(item => canDrive || item.id !== "trajets").slice(0, 5).map(item => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => go(item.id)}><Icon name={item.icon} size={20}/><span>{item.label}</span></button>)}</nav>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(getUser());
  const [page, setPage] = useState<Page>("accueil");
  useEffect(() => { const h = () => setUser(null); const u = () => setUser(getUser()); window.addEventListener("rafiq-logout", h); window.addEventListener("rafiq-user", u); return () => { window.removeEventListener("rafiq-logout", h); window.removeEventListener("rafiq-user", u); }; }, []);
  const [selectedRide, setSelectedRide] = useState<number | null>(null);
  useEffect(() => { const n = (e: Event) => setPage((e as CustomEvent).detail as Page); window.addEventListener("rafiq-nav", n); return () => window.removeEventListener("rafiq-nav", n); }, []);
  const go = (next: Page) => { setPage(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (!user) return <AuthPage onAuth={setUser}/>;
  const content = page === "accueil" ? <Home go={go} openRide={setSelectedRide}/> :
    page === "explorer" ? <Explorer openRide={setSelectedRide}/> :
    page === "trajets" ? <MyTrips openRide={setSelectedRide}/> :
    page === "messages" ? <MessagesPage/> :
    page === "reservations" ? <Bookings go={go}/> : <Profile name={user.name}/>;
        return <Provider user={user}><Header page={page} onNavigate={go} user={user} onLogout={() => { logout(); setUser(null); setPage("accueil"); }}/>{content}<MobileNav page={page} go={go}/><Overlay selected={selectedRide} close={() => setSelectedRide(null)}/></Provider>;
}