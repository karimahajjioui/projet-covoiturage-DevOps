// @vitest-environment jsdom
// Vérifie qu'en anglais et en arabe il ne reste plus de texte français à l'écran.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import App from "../src/App";
import { pl } from "../src/i18n";

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const trip = (id: number, driver: number, name: string, from = "Casablanca", to = "Rabat") => ({ id, driver_id: driver, driver_name: name, from_city: from, to_city: to, detail_from: "Gare", detail_to: "Agdal", date: day(1), depart_time: "08:00", arrival_time: "10:00", price: "45", seats_available: 3, car_name: "Clio", has_image: false });
const bk = (id: number, tripId: number) => ({ id, trip_id: tripId, user_id: 1, user_name: "Passager", driver_id: 2, adults: 2, children: 0, total_price: "45", from_city: "Casablanca", to_city: "Rabat", trip_date: day(1), depart_time: "08:00", created_at: new Date().toISOString() });
const DATA: Record<string, unknown> = {
  "/users/me": { id: 1, name: "Test User", email: "t@ex.ma", phone: "+212611223344", city: "Rabat", job: "Dev", bio: "Bio", car_name: "Clio", email_verified: true, phone_verified: true, google: false, created_at: "2026-01-01" },
  "/trips?upcoming=1": [trip(10, 2, "Karim", "Casablanca", "Rabat"), trip(12, 3, "Sara", "Fès", "Meknès")], "/trips/mine": [trip(11, 1, "Test User")],
  "/bookings/me": [{ ...bk(5, 99), status: "confirmed" }], "/bookings/received": [{ ...bk(6, 11), status: "pending" }],
  "/notifications": [], "/notifications/conversations": [], "/users/config": { googleClientId: null, devCodes: false },
};
beforeEach(() => {
  globalThis.fetch = (async (u: string) => { const p = u.replace("/api", ""); return { ok: true, status: 200, json: async () => DATA[p] ?? [] }; }) as never;
  localStorage.clear(); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {}; globalThis.confirm = () => true;
});
afterEach(cleanup);

const FR = /[éèêàçôûîïÉÀ]|\b(le|la|les|des|vous|votre|vos|pour|une?|du|de|et|sur|dans|avec|ce|cette|trajets?|réserv\w*|départs?|places?|passagers?|mot de passe|compte|connect\w+|jour|mois|année)\b/i;
const ALLOWED = /^(rafiq\.?|Test User|Karim|Sara|Passager|Bio|Dev|Clio|Rabat|Casablanca|Fès|Meknès|Gare|Agdal|FR|EN|AR|Français|English|العربية|Français · العربية · English|Menu)$/;
function leftovers() {
  const out = new Set<string>(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n: Node | null;
  while ((n = w.nextNode())) { const t = (n.nodeValue || "").trim(); if (t && FR.test(t) && !ALLOWED.test(t) && !/^[\d\s·→×–—:.,/+€-]+$/.test(t)) out.add(t); }
  document.body.querySelectorAll("[placeholder],[title],[alt],[aria-label]").forEach(e => ["placeholder", "title", "alt", "aria-label"].forEach(a => { const t = e.getAttribute(a); if (t && FR.test(t) && !ALLOWED.test(t) && !/^(Jour|Mois|Année)$/.test(t)) out.add(`[${a}] ${t}`); }));
  return [...out];
}
const nav = async (t: string | RegExp) => fireEvent.click((await screen.findAllByRole("button", { name: t }))[0]);

describe("traductions", () => {
  it("pl() construit les pluriels", () => { expect(pl(1, "place")).toBe("1 place"); expect(pl(3, "place")).toBe("3 places"); expect(pl(2, "départ disponible")).toBe("2 départs disponibles"); });
  for (const lang of ["en", "ar"] as const) {
    it(`connexion + inscription entièrement en ${lang}`, async () => {
      localStorage.setItem("rafiq_lang", lang);
      render(<App/>);
      await waitFor(() => expect(document.documentElement.lang).toBe(lang));
      expect(document.documentElement.dir).toBe(lang === "ar" ? "rtl" : "ltr");
      const bad: string[] = leftovers();
      fireEvent.click(Array.from(document.querySelectorAll(".auth-switch button")).pop()!);
      await waitFor(() => expect(document.querySelector("form.wide")).toBeTruthy());
      bad.push(...leftovers());
      expect([...new Set(bad)]).toEqual([]);
    });
    it(`application connectée entièrement en ${lang}`, async () => {
      const tok = "x." + btoa(JSON.stringify({ id: 1, name: "Test User", exp: Date.now() / 1000 + 3600 })) + ".y";
      localStorage.setItem("rafiq_token", tok); localStorage.setItem("rafiq_lang", lang);
      render(<App/>);
      await screen.findAllByRole("article"); const bad: string[] = [];
      for (const l of ["Explorer", "Mes trajets", "Messages", "Réservations"]) { await nav(new RegExp(`^${lang === "en" ? ({ Explorer: "Explore", "Mes trajets": "My trips", Messages: "Messages", "Réservations": "Bookings" } as any)[l] : ({ Explorer: "استكشاف", "Mes trajets": "رحلاتي", Messages: "الرسائل", "Réservations": "الحجوزات" } as any)[l]}`)); await new Promise(r => setTimeout(r, 60)); bad.push(...leftovers()); }
      // fenêtres : publier un trajet, infos du pied de page, profil, détail d'un trajet, notifications, menu de langue
      const close = () => { const c = document.querySelector(".modal-close, [aria-label]") as HTMLElement | null; document.querySelectorAll("button").forEach(b => { if (/^(Close|إغلاق|Fermer)$/.test(b.getAttribute("aria-label") || "")) fireEvent.click(b); }); };
      await nav(lang === "en" ? /^Home/ : /^الرئيسية/); await screen.findAllByRole("article");
      fireEvent.click(document.querySelector(".button-ghost")!); await new Promise(r => setTimeout(r, 60)); bad.push(...leftovers()); close();
      for (const a of Array.from(document.querySelectorAll("footer a"))) { fireEvent.click(a); await new Promise(r => setTimeout(r, 40)); bad.push(...leftovers()); close(); }
      fireEvent.click(document.querySelector(".profile-chip")!); await new Promise(r => setTimeout(r, 80)); bad.push(...leftovers());
      const edit = Array.from(document.querySelectorAll("button")).find(b => b.closest(".profile-page") && b.textContent && /^(Edit|تعديل)/.test(b.textContent.trim())); if (edit) { fireEvent.click(edit); await new Promise(r => setTimeout(r, 60)); bad.push(...leftovers()); close(); }
      for (const sel of [".language", ".notif", "[aria-label*=otif]"]) { const b = document.querySelector(sel); if (b) { fireEvent.click(b); await new Promise(r => setTimeout(r, 40)); bad.push(...leftovers()); } }
      await nav(lang === "en" ? /^Explore/ : /^استكشاف/); const art = (await screen.findAllByRole("article"))[0]; fireEvent.click(art); await new Promise(r => setTimeout(r, 60)); bad.push(...leftovers());
      expect([...new Set(bad)]).toEqual([]);
    });
  }
});
