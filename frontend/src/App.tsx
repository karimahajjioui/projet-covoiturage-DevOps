import { FormEvent, ReactNode, useState } from "react";
import AuthPage from "./AuthPage";
import { getUser, logout, type User } from "./api";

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

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

const rides = [
  {
    id: 1, from: "Casablanca", to: "Rabat", detailFrom: "Maarif", detailTo: "Agdal",
    day: "Aujourd’hui", time: "17:30", arrival: "18:45", price: 45, seats: 3,
    driver: "Yassine El M.", rating: "4,9", trips: 87,
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80",
    image: "https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=900&q=85",
    car: "Volkswagen Golf · Gris",
  },
  {
    id: 2, from: "Marrakech", to: "Casablanca", detailFrom: "Guéliz", detailTo: "Aïn Diab",
    day: "Demain", time: "08:00", arrival: "10:45", price: 95, seats: 2,
    driver: "Sara B.", rating: "4,8", trips: 42,
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80",
    image: "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=900&q=85",
    car: "Renault Clio · Blanc",
  },
  {
    id: 3, from: "Tanger", to: "Tétouan", detailFrom: "Gare Tanger Ville", detailTo: "Centre-ville",
    day: "Ven. 12 juin", time: "16:15", arrival: "17:20", price: 40, seats: 1,
    driver: "Amine A.", rating: "5,0", trips: 31,
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80",
    image: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=85",
    car: "Peugeot 208 · Bleu",
  },
];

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

function CityOptions() {
  return <>{cityGroups.map(group => <optgroup key={group.region} label={group.region}>{group.cities.map(city => <option key={city} value={city}>{city}</option>)}</optgroup>)}</>;
}

function Logo() {
  return <button className="logo" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><span className="logo-mark"><Icon name="logo" size={22}/></span><span>rafiq<span>.</span></span></button>;
}

function Header({ page, onNavigate, user, onLogout }: { page: Page; onNavigate: (p: Page) => void; user: User; onLogout: () => void }) {
  const [mobile, setMobile] = useState(false);
  return <header className="header">
    <div className="header-inner">
      <Logo />
      <nav className={mobile ? "main-nav open" : "main-nav"}>
        {navItems.map(item => <button key={item.id} onClick={() => { onNavigate(item.id); setMobile(false); }} className={page === item.id ? "active" : ""}><Icon name={item.icon} size={17}/>{item.label}{item.id === "messages" && <i>2</i>}</button>)}
      </nav>
      <div className="header-actions">
        <button className="language">FR <Icon name="chevron" size={14}/></button>
        <button className="notification" aria-label="Notifications"><Icon name="bell" size={20}/><span/></button>
        <button className="profile-chip" onClick={() => onNavigate("profil")}>
          <img src="https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=100&q=80" alt={`Profil de ${user.name}`}/>
          <span>{user.name.split(" ")[0]}</span>
        </button>
        <button className="logout" onClick={onLogout}>Déconnexion</button>
        <button className="mobile-menu" onClick={() => setMobile(!mobile)} aria-label="Menu"><Icon name={mobile ? "close" : "menu"}/></button>
      </div>
    </div>
  </header>;
}

function SearchBox({ compact = false, onSubmit }: { compact?: boolean; onSubmit: () => void }) {
  const [from, setFrom] = useState("Casablanca");
  const [to, setTo] = useState("Rabat");
  const swap = () => { const value = from; setFrom(to); setTo(value); };
  return <form className={compact ? "search-box compact" : "search-box"} onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }}>
    <label><span>Départ</span><div><Icon name="pin" size={18}/><select value={from} onChange={e => setFrom(e.target.value)}><CityOptions/></select></div></label>
    <button className="swap" type="button" onClick={swap} aria-label="Inverser départ et destination"><Icon name="swap" size={18}/></button>
    <label><span>Destination</span><div><Icon name="pin" size={18}/><select value={to} onChange={e => setTo(e.target.value)}><CityOptions/></select></div></label>
    <label><span>Date</span><div><Icon name="calendar" size={18}/><input type="date" defaultValue="2026-06-10"/></div></label>
    <label className="passengers"><span>Passagers</span><div><Icon name="users" size={18}/><select defaultValue="1"><option>1 place</option><option>2 places</option><option>3 places</option><option>4 places</option></select></div></label>
    <button className="search-button" type="submit"><Icon name="search" size={19}/><span>Rechercher</span></button>
  </form>;
}

function RideCard({ ride, onOpen }: { ride: typeof rides[number]; onOpen: () => void }) {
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
        <img src={ride.avatar} alt=""/>
        <div><strong>{ride.driver} <b><Icon name="shield" size={13}/></b></strong><span><Icon name="star" size={12}/> {ride.rating} · {ride.trips} trajets</span></div>
        <em>{ride.seats} place{ride.seats > 1 ? "s" : ""}</em>
      </div>
    </div>
  </article>;
}

function MoroccoDemoMap({ onExplore }: { onExplore: () => void }) {
  const points = [
    { name: "Tanger", count: 18, className: "tanger" },
    { name: "Rabat", count: 36, className: "rabat" },
    { name: "Casablanca", count: 52, className: "casa" },
    { name: "Marrakech", count: 29, className: "marrakech" },
    { name: "Agadir", count: 21, className: "agadir" },
    { name: "Fès", count: 24, className: "fes" },
    { name: "Oujda", count: 14, className: "oujda" },
    { name: "Dakhla", count: 8, className: "dakhla" },
  ];
  return <section className="section map-showcase">
    <div className="demo-map-copy">
      <span className="eyebrow">Carte des trajets</span>
      <h2>Le Maroc à portée<br/>de trajet.</h2>
      <p>Visualisez les départs disponibles autour de vous et explorez les itinéraires les plus actifs, de Tanger à Dakhla.</p>
      <div className="map-stats"><div><strong>120+</strong><span>villes desservies</span></div><div><strong>480</strong><span>départs aujourd’hui</span></div></div>
      <button className="button button-dark" onClick={onExplore}>Ouvrir la carte <Icon name="arrow" size={18}/></button>
    </div>
    <div className="morocco-map">
      <div className="map-grid"/>
      <div className="morocco-shape">
        <svg viewBox="0 0 340 570" aria-label="Carte de démonstration du Maroc">
          <path d="M99 17 219 31l35 36-10 60 34 51-39 66-18 117-35 58-17 119-65 15-35-55 26-86-8-92 37-84-32-75 25-58-18-43 20-43Z" fill="currentColor"/>
          <path d="M116 55c37 57 87 102 113 178-32 55-57 110-65 176M88 167c48 22 88 34 146 12M89 315c41-2 75 14 109 49" fill="none" stroke="white" strokeOpacity=".72" strokeWidth="3" strokeDasharray="7 7"/>
        </svg>
        {points.map(point => <button key={point.name} className={`city-point ${point.className}`} title={`${point.count} trajets au départ de ${point.name}`} onClick={onExplore}><i/><span><strong>{point.name}</strong><small>{point.count} trajets</small></span></button>)}
      </div>
      <div className="map-legend"><span><i/>Départs disponibles</span><small>Carte de démonstration</small></div>
    </div>
  </section>;
}

function Home({ go, openRide }: { go: (p: Page) => void; openRide: (id: number) => void }) {
  return <>
    <main>
      <section className="hero">
        <div className="hero-image"><img src="/assets/covoit-hero.png" alt="Covoiturage sur la corniche de Casablanca"/></div>
        <div className="hero-overlay"/>
        <div className="hero-content">
          <div className="hero-pill"><span/><span>Le covoiturage, version Maroc</span></div>
          <h1>Chaque route<br/>rapproche <em>le Maroc.</em></h1>
          <p>Des trajets simples, humains et vérifiés entre toutes les villes du Royaume.</p>
          <div className="hero-actions">
            <button className="button button-light" onClick={() => go("explorer")}>Trouver un trajet <Icon name="arrow" size={18}/></button>
            <button className="button button-ghost"><Icon name="plus" size={18}/> Proposer un trajet</button>
          </div>
        </div>
        <div className="social-proof">
          <div className="avatar-stack">{rides.map(r => <img key={r.id} src={r.avatar} alt=""/>)}</div>
          <div><strong>4,9 <Icon name="star" size={13}/></strong><span>plus de 12 000 voyageurs</span></div>
        </div>
      </section>
      <div className="search-wrap"><SearchBox onSubmit={() => go("explorer")}/></div>

      <section className="section routes-section">
        <div className="section-heading">
          <div><span className="eyebrow">Sur la route aujourd’hui</span><h2>Les départs près de chez vous</h2></div>
          <button className="text-button" onClick={() => go("explorer")}>Voir tous les trajets <Icon name="arrow" size={17}/></button>
        </div>
        <div className="ride-grid">{rides.map(ride => <RideCard key={ride.id} ride={ride} onOpen={() => openRide(ride.id)}/>)}</div>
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
          {[
            ["Casablanca – Settat", "2 840 trajets"],
            ["Rabat – Salé – Kénitra", "1 960 trajets"],
            ["Marrakech – Safi", "1 420 trajets"],
            ["Tanger – Tétouan – Al Hoceïma", "1 180 trajets"],
          ].map((r, i) => <button key={r[0]}><span>0{i + 1}</span><strong>{r[0]}</strong><em>{r[1]}</em><Icon name="arrow"/></button>)}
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
    <footer><Logo/><p>Le covoiturage qui rapproche le Maroc.</p><div><a>À propos</a><a>Sécurité</a><a>Aide</a><a>Conditions</a></div><span>© 2026 Rafiq Maroc</span></footer>
  </>;
}

function Explorer({ openRide }: { openRide: (id: number) => void }) {
  return <main className="app-page">
    <section className="page-head">
      <div><span className="eyebrow">Explorer le Maroc</span><h1>Où souhaitez-vous aller ?</h1><p>Trouvez le trajet qui vous ressemble parmi les départs disponibles.</p></div>
      <div className="region-count"><strong>12</strong><span>régions<br/>couvertes</span></div>
    </section>
    <SearchBox compact onSubmit={() => {}}/>
    <section className="explore-layout">
      <div>
        <div className="results-bar"><p><strong>36 trajets</strong> entre Casablanca et Rabat</p><div><button>Départ aujourd’hui <Icon name="chevron" size={14}/></button><button>Prix le plus bas <Icon name="chevron" size={14}/></button></div></div>
        <div className="ride-grid list">{rides.concat(rides.slice(0, 1)).map((ride, i) => <RideCard key={`${ride.id}-${i}`} ride={{...ride, id: ride.id + i * 10}} onOpen={() => openRide(ride.id)}/>)}</div>
      </div>
      <aside className="map-card">
        <div className="map-label start">Casablanca</div><div className="map-label end">Rabat</div>
        <div className="map-route"><span/><i/><b/></div>
        <div className="map-note"><Icon name="pin" size={18}/><span><strong>36 départs disponibles</strong>sur cet itinéraire aujourd’hui</span></div>
      </aside>
    </section>
  </main>;
}

function EmptyPage({ type }: { type: "trajets" | "reservations" }) {
  const trips = type === "trajets";
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">{trips ? "Espace conducteur" : "Vos voyages"}</span><h1>{trips ? "Mes trajets" : "Mes réservations"}</h1><p>{trips ? "Publiez, gérez et retrouvez tous vos départs." : "Suivez vos demandes et vos prochains départs."}</p></div>{trips && <button className="button button-dark"><Icon name="plus" size={17}/> Proposer un trajet</button>}</section>
    {!trips && <div className="tabs"><button className="active">À venir</button><button>En attente</button><button>Terminés</button><button>Annulés</button></div>}
    <div className="empty-state">
      <i><Icon name={trips ? "car" : "calendar"} size={28}/></i>
      <h2>{trips ? "Votre prochain trajet commence ici" : "Aucune réservation pour le moment"}</h2>
      <p>{trips ? "Partagez votre route avec des passagers qui vont dans la même direction." : "Trouvez un trajet et réservez votre place en quelques secondes."}</p>
      <button className="button button-dark">{trips ? "Créer un trajet" : "Explorer les trajets"} <Icon name="arrow" size={17}/></button>
    </div>
  </main>;
}

function Messages() {
  const [sent, setSent] = useState<string[]>([]);
  const [text, setText] = useState("");
  return <main className="app-page narrow">
    <section className="page-head"><div><span className="eyebrow">Votre communauté</span><h1>Messages</h1><p>Échangez avec vos conducteurs et passagers.</p></div></section>
    <div className="messages-panel">
      <aside><div className="message-search"><Icon name="search" size={16}/>Rechercher</div>
        {[rides[0], rides[1]].map((r, i) => <button key={r.id} className={i === 0 ? "active" : ""}><img src={r.avatar} alt=""/><span><strong>{r.driver}</strong><small>{i === 0 ? "D’accord, à tout à l’heure !" : "Merci pour le trajet."}</small></span>{i === 0 && <i/>}</button>)}
      </aside>
      <section className="conversation">
        <header><img src={rides[0].avatar} alt=""/><div><strong>{rides[0].driver} <Icon name="shield" size={13}/></strong><span>Casablanca → Rabat · Aujourd’hui</span></div></header>
        <div className="chat">
          <div className="bubble received">Salam Mehdi, le point de rendez-vous est devant la gare Casa Voyageurs.<time>10:24</time></div>
          <div className="bubble sent">Parfait, je serai là 10 minutes avant le départ.<time>10:28</time></div>
          {sent.map((m, i) => <div className="bubble sent" key={i}>{m}<time>Maintenant</time></div>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); if (text.trim()) { setSent([...sent, text]); setText(""); } }}><input value={text} onChange={e => setText(e.target.value)} placeholder="Écrire un message…"/><button aria-label="Envoyer"><Icon name="send" size={18}/></button></form>
      </section>
    </div>
  </main>;
}

function Profile({ name }: { name: string }) {
  return <main className="app-page narrow profile-page">
    <section className="profile-hero">
      <img src="https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=180&q=85" alt={name}/>
      <div><span><Icon name="shield" size={14}/> Profil vérifié</span><h1>{name}</h1><p>Casablanca, Maroc · Membre depuis 2023</p></div>
      <button>Modifier le profil</button>
      <footer><strong><Icon name="star" size={15}/> 4,9 <small>(28 avis)</small></strong><strong><Icon name="car" size={16}/> 34 trajets</strong><strong><Icon name="users" size={16}/> 76 passagers</strong></footer>
    </section>
    <div className="profile-grid">
      <section><header><h2>À propos</h2><button>Modifier</button></header><p>Ingénieur passionné par les voyages et les belles rencontres. Ponctuel et toujours partant pour une bonne playlist.</p><div className="info-grid"><div><span>Langues</span><strong>Français · العربية · English</strong></div><div><span>Profession</span><strong>Ingénieur logiciel</strong></div></div><hr/><h3>Mon véhicule</h3><div className="car-info"><i><Icon name="car"/></i><div><strong>Volkswagen Golf 8</strong><span>Gris · 4 places · Climatisation</span></div></div></section>
      <aside><h2>Confiance & sécurité</h2>{["Identité vérifiée", "Téléphone validé", "Adresse e-mail confirmée"].map(x => <div key={x}><i><Icon name="check" size={15}/></i><span><strong>{x}</strong><small>Information contrôlée</small></span></div>)}</aside>
    </div>
  </main>;
}

function RideModal({ ride, close }: { ride: typeof rides[number]; close: () => void }) {
  const [requested, setRequested] = useState(false);
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="ride-modal">
      <button className="modal-close" onClick={close}><Icon name="close"/></button>
      <img className="modal-photo" src={ride.image} alt={ride.car}/>
      <div className="modal-content">
        <div className="modal-title"><div><span>{ride.day}</span><h2>{ride.from} <Icon name="arrow" size={22}/> {ride.to}</h2></div><strong>{ride.price} <small>MAD / pers.</small></strong></div>
        <div className="modal-route"><div><span>Départ</span><strong>{ride.detailFrom} · {ride.time}</strong></div><Icon name="arrow"/><div><span>Arrivée</span><strong>{ride.detailTo} · {ride.arrival}</strong></div></div>
        <div className="modal-driver"><img src={ride.avatar} alt=""/><div><strong>{ride.driver} <Icon name="shield" size={14}/></strong><span><Icon name="star" size={12}/> {ride.rating} · {ride.trips} trajets</span></div><p>{ride.car}</p></div>
        <div className="modal-meta"><span><Icon name="users" size={18}/>{ride.seats} places restantes</span><span><Icon name="shield" size={18}/>Profil vérifié</span></div>
        <button className={requested ? "booking-button success" : "booking-button"} onClick={() => setRequested(true)}>{requested ? <><Icon name="check"/> Demande envoyée</> : "Demander à réserver"}</button>
        <small className="modal-note">Vous pourrez échanger avec le conducteur après sa confirmation.</small>
      </div>
    </div>
  </div>;
}

export default function App() {
  const [user, setUser] = useState<User | null>(getUser());
  const [page, setPage] = useState<Page>("accueil");
  const [selectedRide, setSelectedRide] = useState<number | null>(null);
  const go = (next: Page) => { setPage(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  if (!user) return <AuthPage onAuth={setUser}/>;
  const content = page === "accueil" ? <Home go={go} openRide={setSelectedRide}/> :
    page === "explorer" ? <Explorer openRide={setSelectedRide}/> :
    page === "trajets" ? <EmptyPage type="trajets"/> :
    page === "messages" ? <Messages/> :
    page === "reservations" ? <EmptyPage type="reservations"/> : <Profile name={user.name}/>;
  return <><Header page={page} onNavigate={go} user={user} onLogout={() => { logout(); setUser(null); setPage("accueil"); }}/>{content}<nav className="mobile-bottom">{navItems.slice(0, 5).map(item => <button key={item.id} className={page === item.id ? "active" : ""} onClick={() => go(item.id)}><Icon name={item.icon} size={20}/><span>{item.label}</span></button>)}</nav>{selectedRide !== null && <RideModal ride={rides.find(r => r.id === selectedRide) || rides[0]} close={() => setSelectedRide(null)}/>}</>;
}
