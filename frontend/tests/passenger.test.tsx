// @vitest-environment jsdom
// Un simple passager ne voit aucune option pour publier un trajet ; un conducteur (ou « les deux ») la voit.
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import App from "../src/App";

const trip = { id: 10, driver_id: 2, driver_name: "Karim", from_city: "Casablanca", to_city: "Rabat", detail_from: "Gare", detail_to: "Agdal", date: new Date(Date.now() + 864e5).toISOString().slice(0, 10), depart_time: "08:00", arrival_time: "10:00", price: "45", seats_available: 3, car_name: "Clio", has_image: false };
const me = (role?: string) => ({ id: 1, name: "Test User", email: "t@ex.ma", phone: "+212611223344", city: "Rabat", role, email_verified: true, phone_verified: true, google: false, created_at: "2026-01-01" });
function setup(role?: string) {
  const DATA: Record<string, unknown> = { "/users/me": me(role), "/trips?upcoming=1": [trip], "/trips/mine": [], "/bookings/me": [], "/bookings/received": [], "/notifications": [], "/notifications/conversations": [] };
  globalThis.fetch = (async (u: string) => ({ ok: true, status: 200, json: async () => DATA[u.replace("/api", "")] ?? [] })) as never;
  localStorage.clear(); localStorage.setItem("rafiq_token", "x." + btoa(JSON.stringify({ id: 1, name: "Test User", exp: Date.now() / 1000 + 3600 })) + ".y");
  window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {};
}
afterEach(cleanup);

describe("rôle : passager / conducteur", () => {
  it("passager : ni bouton « Proposer un trajet », ni onglet « Mes trajets »", async () => {
    setup("passenger"); render(<App/>);
    await screen.findAllByRole("article");
    expect(screen.queryAllByText(/Proposer un trajet/).length).toBe(0);
    expect(screen.queryAllByRole("button", { name: /Mes trajets/ }).length).toBe(0);
    expect(screen.getAllByRole("button", { name: /Réservations/ }).length).toBeGreaterThan(0); // le reste du menu est là
  });
  for (const role of ["driver", "both", undefined]) {
    it(`${role ?? "rôle absent"} : bouton « Proposer un trajet » et onglet « Mes trajets » visibles`, async () => {
      setup(role); render(<App/>);
      await screen.findAllByRole("article");
      expect(screen.getAllByText(/Proposer un trajet/).length).toBeGreaterThan(0);
      expect(screen.getAllByRole("button", { name: /Mes trajets/ }).length).toBeGreaterThan(0);
      fireEvent.click(screen.getAllByText(/Proposer un trajet/)[0].closest("button")!);
      expect(await screen.findByText("Publier le trajet")).toBeTruthy();
    });
  }
});