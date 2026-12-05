// @vitest-environment jsdom
// Garde-fou : AUCUN élément de l'interface ne doit être « mort » (bouton sans action, champ sans gestionnaire).
// Ce test n'a pas besoin du backend (l'API est simulée) : il tourne en CI avec `npm test`.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import App from "../src/App";

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const trip = (id: number, driver: number, name: string) => ({ id, driver_id: driver, driver_name: name, from_city: "Casablanca", to_city: "Rabat", detail_from: "Gare", detail_to: "Agdal", date: day(1), depart_time: "08:00", arrival_time: "09:30", price: "45", seats_available: 3, car_name: "Dacia", has_image: false });
const bk = (id: number) => ({ id, trip_id: 10, user_id: 1, user_name: "Passager", driver_id: 2, adults: 1, children: 0, total_price: "45", from_city: "Casablanca", to_city: "Rabat", trip_date: day(1), depart_time: "08:00", created_at: new Date().toISOString() });
const DATA: Record<string, unknown> = {
  "/users/me": { id: 1, name: "Test User", email: "t@ex.ma", phone: "+212611223344", city: "Rabat", job: "Dev", bio: "Bio", car_name: "Clio", email_verified: true, phone_verified: true, google: false, created_at: "2026-01-01T00:00:00Z" },
  "/users/config": { googleClientId: null, devCodes: true },
  "/trips?upcoming=1": [trip(10, 2, "Autre Conducteur")], "/trips/mine": [trip(11, 1, "Test User")],
  "/bookings/me": [{ ...bk(5), trip_id: 99, status: "confirmed" }], "/bookings/received": [{ ...bk(6), status: "pending" }],
  "/notifications": [{ id: 1, type: "booking.created", text: "Hello", read: false, created_at: new Date().toISOString() }],
  "/notifications/conversations": [{ id: 1, route: "Casablanca → Rabat", other_id: 2, other_name: "Autre", last_text: "hi", unread: 1 }],
  "/notifications/conversations/1/messages": [{ id: 1, sender_id: 2, text: "hi", created_at: new Date().toISOString() }],
};
beforeEach(() => {
  globalThis.fetch = (async (u: string) => ({ ok: true, status: 200, json: async () => DATA[u.replace("/api", "")] ?? {} })) as unknown as typeof fetch;
  const tok = "x." + btoa(JSON.stringify({ id: 1, name: "Test User", exp: Date.now() / 1000 + 3600 })) + ".y";
  localStorage.clear(); localStorage.setItem("rafiq_token", tok); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {};
});
afterEach(cleanup);

const propsOf = (el: Element): Record<string, any> => (el as any)[Object.keys(el).find(k => k.startsWith("__reactProps"))!] || {};
/** Retourne la liste des éléments interactifs sans aucune action. */
function dead(): string[] {
  const out: string[] = [];
  document.querySelectorAll("button, a, select, input, textarea, [role=button]").forEach(el => {
    const p = propsOf(el); const t = el as HTMLInputElement;
    if (t.disabled || t.hidden || (el as HTMLElement).closest("[hidden]") || t.type === "hidden") return;
    const label = `<${el.tagName.toLowerCase()}> « ${(el.textContent || t.placeholder || el.getAttribute("aria-label") || "").trim().slice(0, 40)} »`;
    if (el.tagName === "BUTTON") {
      const form = el.closest("form"); const submit = t.type !== "button" && form && propsOf(form).onSubmit;
      if (!p.onClick && !submit) out.push(label);
    } else if (el.tagName === "A") { if (!p.onClick && !p.href) out.push(label); }
    else if (el.getAttribute("role") === "button") { if (!p.onClick) out.push(label); }
    else if (!p.onChange && !p.readOnly) out.push(label);
  });
  return out;
}
const nav = async (t: string | RegExp) => fireEvent.click((await screen.findAllByRole("button", { name: t }))[0]);
const check = (where: string) => expect(dead(), `éléments sans action sur « ${where} »`).toEqual([]);

describe("aucun élément mort dans l'interface", () => {
  it("pages principales", async () => {
    render(<App/>);
    await screen.findAllByText("Explorer");
    for (const [label, where] of [[/^Accueil/, "Accueil"], [/^Explorer/, "Explorer"], [/^Mes trajets/, "Mes trajets"], [/^Messages/, "Messages"], [/^Réservations/, "Réservations"], [/Profil de/, "Profil"]] as [RegExp, string][]) {
      await nav(label); await waitFor(() => expect(document.querySelector("main")).toBeTruthy()); check(where);
    }
  });
  it("fenêtres : trajet, proposer un trajet, profil, infos", async () => {
    render(<App/>);
    await nav(/^Explorer/);
    fireEvent.click((await screen.findAllByRole("article"))[0]); await screen.findByText(/Envoyer la demande/, { selector: "button" }); check("fenêtre d'un trajet");
    fireEvent.click(screen.getAllByLabelText(/Fermer/)[0]);
    await nav(/^Mes trajets/); fireEvent.click((await screen.findAllByText("Proposer un trajet"))[0]); await screen.findByText("Publier le trajet"); check("Proposer un trajet");
    fireEvent.click(screen.getAllByLabelText(/Fermer/)[0]);
    await nav(/Profil de/); fireEvent.click(await screen.findByText("Modifier le profil")); await screen.findByText("Enregistrer"); check("Modifier le profil");
    fireEvent.click(screen.getAllByLabelText(/Fermer/)[0]);
    await nav(/^Accueil/);
    for (const k of ["À propos", "Sécurité", "Aide", "Conditions"]) { fireEvent.click(await screen.findByText(k, { selector: "a" })); check(k); fireEvent.click(screen.getAllByLabelText(/Fermer/)[0]); }
  });
  it("menus : notifications et langue", async () => {
    render(<App/>);
    fireEvent.click(await screen.findByLabelText("Notifications")); check("Notifications");
    fireEvent.click(screen.getByText("FR")); check("Langue");
  });
  it("écrans de connexion et d'inscription", async () => {
    localStorage.clear(); render(<App/>);
    await screen.findByText("Bon retour parmi nous"); check("Connexion");
    fireEvent.click(screen.getByText("S’inscrire")); await screen.findByText("Créez votre compte"); check("Inscription — étape 1");
  });
  it("le détecteur repère bien un bouton mort", () => {
    const b = document.createElement("button"); b.textContent = "Bouton mort"; document.body.appendChild(b);
    expect(dead().some(x => x.includes("Bouton mort"))).toBe(true); b.remove();
  });
});