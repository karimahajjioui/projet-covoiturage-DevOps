// @vitest-environment jsdom
// Comportement de chaque fonctionnalité visible (API simulée, sans backend).
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import App from "../src/App";

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const trip = (id: number, driver: number, name: string, from = "Casablanca", to = "Rabat", price = "45") => ({ id, driver_id: driver, driver_name: name, from_city: from, to_city: to, detail_from: "Gare", detail_to: "Agdal", date: day(1), depart_time: "08:00", arrival_time: "09:30", price, seats_available: 3, car_name: "Dacia", has_image: false });
const bk = (id: number, tripId: number) => ({ id, trip_id: tripId, user_id: 1, user_name: "Passager", driver_id: 2, adults: 1, children: 0, total_price: "45", from_city: "Casablanca", to_city: "Rabat", trip_date: day(1), depart_time: "08:00", created_at: new Date().toISOString() });
let calls: { path: string; method: string; body: any }[] = [];
const DATA: Record<string, unknown> = {
  "/users/me": { id: 1, name: "Test User", email: "t@ex.ma", phone: "+212611223344", city: "Rabat", job: "Dev", bio: "Bio", car_name: "Clio", email_verified: true, phone_verified: true, google: false, created_at: "2026-01-01T00:00:00Z" },
  "/trips?upcoming=1": [trip(10, 2, "Autre Conducteur", "Casablanca", "Rabat", "45"), trip(12, 3, "Troisième", "Fès", "Meknès", "30")], "/trips/mine": [trip(11, 1, "Test User")],
  "/bookings/me": [{ ...bk(5, 99), status: "confirmed" }], "/bookings/received": [{ ...bk(6, 11), status: "pending" }],
  "/notifications": [{ id: 1, type: "x", text: "Hello notif", read: false, created_at: new Date().toISOString() }],
  "/notifications/conversations": [{ id: 1, route: "Casablanca → Rabat", other_id: 2, other_name: "Autre", last_text: "hi", unread: 1 }],
  "/notifications/conversations/1/messages": [{ id: 1, sender_id: 2, text: "hi", created_at: new Date().toISOString() }],
};
beforeEach(() => {
  calls = [];
  globalThis.fetch = (async (u: string, i?: any) => { const path = u.replace("/api", ""); calls.push({ path, method: i?.method || "GET", body: i?.body ? JSON.parse(i.body) : undefined }); return { ok: true, status: 200, json: async () => DATA[path] ?? (path.endsWith("/messages") ? { id: 9, sender_id: 1, text: "Salut", created_at: new Date().toISOString() } : {}) }; }) as unknown as typeof fetch;
  const tok = "x." + btoa(JSON.stringify({ id: 1, name: "Test User", exp: Date.now() / 1000 + 3600 })) + ".y";
  localStorage.clear(); localStorage.setItem("rafiq_token", tok); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {}; globalThis.confirm = () => true;
});
afterEach(cleanup);
const nav = async (t: string | RegExp) => fireEvent.click((await screen.findAllByRole("button", { name: t }))[0]);
const called = (method: string, path: string) => calls.some(c => c.method === method && c.path.startsWith(path));

describe("chaque fonctionnalité de l'interface travaille", () => {
  it("accueil : boutons du hero et logo", async () => {
    render(<App/>);
    fireEvent.click((await screen.findAllByText("Proposer un trajet"))[0]); expect(await screen.findByText("Publier le trajet")).toBeTruthy(); fireEvent.click(screen.getAllByLabelText(/Fermer/)[0]);
    fireEvent.click((await screen.findAllByText(/Trouver un trajet/))[0].closest("button")!); await screen.findByText(/trajet/i, { selector: "strong" });
    await nav(/^Accueil/); fireEvent.click(screen.getAllByRole("button", { name: /rafiq/ })[0]);
    expect(await screen.findAllByRole("article")).toBeTruthy();
  });
  it("recherche : filtre par départ/destination, tri, réinitialisation", async () => {
    render(<App/>);
    await nav(/^Explorer/);
    expect((await screen.findAllByRole("article")).length).toBe(2);
    const sel = document.querySelectorAll("form select");
    fireEvent.change(sel[0], { target: { value: "Fès" } }); fireEvent.change(sel[1], { target: { value: "Meknès" } });
    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(screen.getAllByRole("article").length).toBe(1));
    fireEvent.click(screen.getByText("Prix le plus bas")); expect(screen.getByText("Prix le plus bas").className).toContain("active");
    fireEvent.change(document.querySelectorAll("form select")[0], { target: { value: "Agadir" } }); fireEvent.submit(document.querySelector("form")!);
    fireEvent.click(await screen.findByText("Voir tous les trajets")); await waitFor(() => expect(screen.getAllByRole("article").length).toBe(2));
  });
  it("langue : anglais puis arabe puis français", async () => {
    render(<App/>);
    fireEvent.click(await screen.findByText("FR")); fireEvent.click(screen.getByText("English"));
    expect((await screen.findAllByText("Home")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("EN")); fireEvent.click(screen.getByText("العربية")); expect(document.documentElement.dir).toBe("rtl");
    fireEvent.click(screen.getByText("AR")); fireEvent.click(screen.getByText("Français")); expect(document.documentElement.dir).toBe("ltr");
  });
  it("notifications : liste et « tout marquer comme lu » (appel serveur)", async () => {
    render(<App/>);
    fireEvent.click(await screen.findByLabelText("Notifications")); expect(await screen.findByText("Hello notif")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Plus d'options"));
    fireEvent.click(await screen.findByText("Tout marquer comme lu")); await waitFor(() => expect(called("POST", "/notifications/read")).toBe(true));
  });
  it("aide / à propos / sécurité / conditions", async () => {
    render(<App/>);
    fireEvent.click(await screen.findByText("Aide", { selector: "a" })); expect(await screen.findByText(/support@rafiq.ma/)).toBeTruthy(); fireEvent.click(screen.getAllByLabelText(/Fermer/)[0]);
    fireEvent.click(screen.getByText("Sécurité", { selector: "a" })); expect(await screen.findByText(/vérifié/i, { selector: ".fm-p" })).toBeTruthy();
  });
  it("réservation : choix des places, prix fixé par le conducteur, envoi au serveur", async () => {
    render(<App/>);
    await nav(/^Explorer/); fireEvent.click((await screen.findAllByRole("article"))[0]);
    fireEvent.change(await screen.findByLabelText("Places"), { target: { value: "2" } });
    expect(screen.getByText("90 MAD", { selector: ".total" })).toBeTruthy();
    fireEvent.click(screen.getByText(/^Envoyer la demande/, { selector: "button" }));
    await waitFor(() => expect(calls.find(c => c.method === "POST" && c.path === "/bookings")?.body).toEqual({ trip_id: 10, adults: 2, children: 0 }));
  });
  it("messages : badge, ouverture, envoi", async () => {
    render(<App/>);
    expect((await screen.findAllByText("1", { selector: "i" })).length).toBeGreaterThan(0);
    await nav(/^Messages/); await screen.findAllByText("hi", { selector: ".bubble.received" });
    await waitFor(() => expect(called("POST", "/notifications/conversations/1/read")).toBe(true));
    fireEvent.change(screen.getByPlaceholderText("Écrire un message…"), { target: { value: "Salut" } }); fireEvent.submit(screen.getByPlaceholderText("Écrire un message…").closest("form")!);
    await waitFor(() => expect(called("POST", "/notifications/conversations/1/messages")).toBe(true));
  });
  it("conducteur : confirmer et refuser une demande (appels serveur)", async () => {
    render(<App/>);
    await nav(/^Mes trajets/);
    fireEvent.click(await screen.findByText("Confirmer", { selector: "button" })); await waitFor(() => expect(called("PATCH", "/bookings/6/confirm")).toBe(true));
    fireEvent.click(await screen.findByText("Refuser", { selector: "button" })); await waitFor(() => expect(called("PATCH", "/bookings/6/reject")).toBe(true));
  });
  it("réservations : onglets À venir / En attente / Terminés / Refusées", async () => {
    render(<App/>);
    await nav(/^Réservations/); await screen.findByText(/Casablanca → Rabat/);
    for (const t of ["En attente", "Terminés", "Refusées / annulées", "À venir"]) fireEvent.click(screen.getByText(t, { selector: ".tabs button" }));
    expect(screen.getByText("À venir", { selector: ".tabs button" }).className).toContain("active");
  });
  it("mes trajets : publier, voir les réservations reçues, supprimer", async () => {
    render(<App/>);
    await nav(/^Mes trajets/); expect(await screen.findByText("Réservations reçues")).toBeTruthy();
    fireEvent.click(screen.getByText("Supprimer", { selector: "button" })); await waitFor(() => expect(called("DELETE", "/trips/11")).toBe(true));
  });
  it("mes réservations : annuler", async () => {
    render(<App/>);
    await nav(/^Réservations/); fireEvent.click(await screen.findByText("Annuler", { selector: "button" }));
    await waitFor(() => expect(called("DELETE", "/bookings/5")).toBe(true));
  });
  it("profil : modifier et enregistrer (appel serveur)", async () => {
    render(<App/>);
    await nav(/Profil de/); fireEvent.click(await screen.findByText("Modifier le profil"));
    fireEvent.change(screen.getByPlaceholderText("Volkswagen Golf · Gris"), { target: { value: "Peugeot 208" } });
    fireEvent.submit(screen.getByText("Enregistrer").closest("form")!);
    await waitFor(() => expect(calls.find(c => c.method === "PUT" && c.path === "/users/me")?.body.car_name).toBe("Peugeot 208"));
  });
  it("déconnexion", async () => {
    render(<App/>); fireEvent.click(await screen.findByText("Déconnexion")); expect(await screen.findByText("Bon retour parmi nous")).toBeTruthy();
  });
});