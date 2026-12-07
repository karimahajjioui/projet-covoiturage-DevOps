// @vitest-environment jsdom
// Cliquer sur une réservation ouvre la fiche : détails du trajet + profil du conducteur.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import App from "../src/App";

const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const DATA: Record<string, unknown> = {
  "/users/me": { id: 1, name: "Ikram", email: "i@ex.ma", city: "Rabat", role: "passenger", email_verified: true, phone_verified: true, google: false, created_at: "2026-01-01T00:00:00Z" },
  "/users/config": { googleClientId: null, devCodes: true },
  "/trips?upcoming=1": [], "/trips/mine": [],
  "/trips/10": { id: 10, driver_id: 2, driver_name: "Kamal", from_city: "Skhirat", to_city: "Mohammédia", detail_from: "Gare de Skhirat", detail_to: "Plage", date: day(1), depart_time: "08:00", arrival_time: "09:10", price: "50", seats_available: 2, car_name: "Dacia Logan", has_image: false },
  "/users/profile/2": { id: 2, name: "Kamal", city: "Casablanca", job: "Ingénieur", bio: "Conducteur prudent", car_name: "Dacia Logan", email_verified: true, phone_verified: true, google: false, created_at: "2026-02-01T00:00:00Z" },
  "/bookings/me": [{ id: 5, trip_id: 10, status: "confirmed", user_id: 1, user_name: "Ikram", driver_id: 2, adults: 3, children: 0, total_price: "150", from_city: "Skhirat", to_city: "Mohammédia", trip_date: day(1), depart_time: "08:00", created_at: new Date().toISOString() }],
  "/bookings/received": [], "/notifications": [], "/notifications/conversations": [],
};
beforeEach(() => {
  globalThis.fetch = (async (u: string) => ({ ok: true, status: 200, json: async () => DATA[u.replace("/api", "")] ?? {} })) as unknown as typeof fetch;
  const tok = "x." + btoa(JSON.stringify({ id: 1, name: "Ikram", exp: Date.now() / 1000 + 3600 })) + ".y";
  localStorage.clear(); localStorage.setItem("rafiq_token", tok); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {};
});
afterEach(cleanup);

describe("détail d'une réservation", () => {
  it("affiche les infos du trajet et du conducteur au clic", async () => {
    render(<App/>);
    fireEvent.click((await screen.findAllByText("Réservations"))[0]);
    fireEvent.click(await screen.findByText("Skhirat → Mohammédia"));
    expect(await screen.findByText("Détails de la réservation")).toBeTruthy();
    expect(await screen.findByText("Gare de Skhirat · 08:00")).toBeTruthy();
    expect(await screen.findByText("Conducteur prudent")).toBeTruthy();
    expect(screen.getAllByText("Kamal").length).toBeGreaterThan(0);
    expect(screen.getByText("Envoyer un message")).toBeTruthy();
  });
  it("le bouton Annuler de la liste n'ouvre pas la fiche", async () => {
    render(<App/>);
    fireEvent.click((await screen.findAllByText("Réservations"))[0]);
    await screen.findByText("Skhirat → Mohammédia");
    globalThis.confirm = (() => false) as never;
    fireEvent.click(screen.getByText("Annuler"));
    await waitFor(() => expect(screen.queryByText("Détails de la réservation")).toBeNull());
  });
});

describe("détail d'une réservation en anglais", () => {
  it("traduit la fenêtre", async () => {
    localStorage.setItem("rafiq_lang", "en");
    render(<App/>);
    fireEvent.click((await screen.findAllByText("Bookings"))[0]);
    fireEvent.click(await screen.findByText(/Skhirat/));
    expect(await screen.findByText("Booking details")).toBeTruthy();
    expect(await screen.findByText("Price per person")).toBeTruthy();
    expect(screen.queryByText("Détails de la réservation")).toBeNull();
  });
});