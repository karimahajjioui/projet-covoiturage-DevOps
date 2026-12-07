// @vitest-environment jsdom
// Réservations : « Terminés » dépend de l'heure, point sur l'onglet, annulations conservées.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import App from "../src/App";

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const bk = (id: number, status: string, date: string, time: string, to: string) => ({ id, trip_id: 10 + id, status, user_id: 1, user_name: "Ikram", driver_id: 2, adults: 1, children: 0, total_price: "50", from_city: "Fès", to_city: to, trip_date: date, depart_time: time, created_at: new Date().toISOString() });
const DATA: Record<string, unknown> = {
  "/users/me": { id: 1, name: "Ikram", email: "i@ex.ma", city: "Rabat", role: "passenger", email_verified: true, phone_verified: true, google: false, created_at: "2026-01-01T00:00:00Z" },
  "/users/config": { googleClientId: null, devCodes: true }, "/trips?upcoming=1": [], "/trips/mine": [],
  "/bookings/me": [bk(1, "confirmed", day(-1), "08:00", "Sefrou"), bk(2, "confirmed", day(1), "08:00", "Azrou"), bk(3, "pending", day(1), "09:00", "Taza"), bk(4, "cancelled", day(1), "10:00", "Ifrane")],
  "/bookings/received": [], "/notifications": [], "/notifications/conversations": [],
};
beforeEach(() => {
  globalThis.fetch = (async (u: string) => ({ ok: true, status: 200, json: async () => DATA[u.replace("/api", "")] ?? {} })) as unknown as typeof fetch;
  const tok = "x." + btoa(JSON.stringify({ id: 1, name: "Ikram", exp: Date.now() / 1000 + 3600 })) + ".y";
  localStorage.clear(); localStorage.setItem("rafiq_token", tok); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {};
});
afterEach(cleanup);
const tab = (t: string) => fireEvent.click(screen.getByText(t, { selector: ".tabs button" }));

describe("réservations", () => {
  it("classe les réservations selon la date, l'heure et le statut", async () => {
    render(<App/>);
    fireEvent.click((await screen.findAllByText("Réservations"))[0]);
    expect(await screen.findByText("Fès → Azrou")).toBeTruthy();            // À venir
    expect(screen.queryByText("Fès → Sefrou")).toBeNull();                  // passée
    tab("Terminés"); expect(await screen.findByText("Fès → Sefrou")).toBeTruthy();
    tab("En attente"); expect(await screen.findByText("Fès → Taza")).toBeTruthy();
    tab("Refusées / annulées"); expect(await screen.findByText("Fès → Ifrane")).toBeTruthy();
    expect(screen.getAllByText(/Annulée/).length).toBeGreaterThan(0);
  });
  it("affiche un point sur l'onglet En attente, et sur Refusées/annulées tant qu'on ne l'a pas ouvert", async () => {
    render(<App/>);
    fireEvent.click((await screen.findAllByText("Réservations"))[0]);
    await screen.findByText("Fès → Azrou");
    const btn = (t: string) => screen.getByText(t, { selector: ".tabs button" });
    expect(btn("En attente").querySelector(".tab-dot")).toBeTruthy();
    expect(btn("Refusées / annulées").querySelector(".tab-dot")).toBeTruthy();
    tab("Refusées / annulées");
    expect(btn("Refusées / annulées").querySelector(".tab-dot")).toBeNull();
    expect(btn("En attente").querySelector(".tab-dot")).toBeTruthy();
  });
});