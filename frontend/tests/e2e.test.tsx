// @vitest-environment jsdom
// Intégration frontend ↔ backend réel (gateway sur http://localhost:8080, DEV_CODES=true, REQUIRE_VERIFICATION=true).
// Lancer la pile (docker compose up -d) puis : npm run test:e2e
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import App from "../src/App";

const GW = process.env.GATEWAY || "http://localhost:8080";
const realFetch = globalThis.fetch;
globalThis.fetch = ((u: any, i?: any) => realFetch(typeof u === "string" && u.startsWith("/") ? GW + u : u, i)) as typeof fetch;
const call = async (path: string, method = "GET", body?: unknown, token?: string) => {
  const r = await fetch("/api" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const stamp = Date.now().toString().slice(-7);
const CAR = "Logan" + stamp;
async function signup(name: string, n: number) {
  const email = `${name.toLowerCase()}${stamp}@ex.ma`, phone = `06${stamp}${n}`.slice(0, 10);
  const proof = async (kind: string, target: string) => { const s = await call("/users/verify/send", "POST", { kind, target }); return (await call("/users/verify/check", "POST", { kind, target, code: s.data.devCode })).data.proof; };
  const r = await call("/users/register", "POST", { name: `${name} Test`, email, password: "Motdepasse1", phone, birth: "1990-01-01", city: "Rabat", emailProof: await proof("email", email), phoneProof: await proof("phone", "+212" + phone.slice(-9)) });
  expect(r.status).toBe(201);
  return { token: (await call("/users/login", "POST", { email, password: "Motdepasse1" })).data.token as string, name: `${name} Test` };
}
let A: Awaited<ReturnType<typeof signup>>, B: Awaited<ReturnType<typeof signup>>;
beforeAll(async () => { A = await signup("Driver", 1); B = await signup("Rider", 2); });
afterEach(cleanup);
const open = (token: string) => { localStorage.clear(); localStorage.setItem("rafiq_token", token); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {}; globalThis.confirm = () => true; render(<App/>); };
const nav = async (t: string) => fireEvent.click((await screen.findAllByRole("button", { name: new RegExp(t) }))[0]);

describe("frontend ↔ backend", () => {
  it("le conducteur publie un trajet depuis l'interface (stocké en base)", async () => {
    open(A.token);
    fireEvent.click((await screen.findAllByText("Proposer un trajet"))[0]);
    fireEvent.change(screen.getByPlaceholderText("Renault Clio · Blanc"), { target: { value: CAR } });
    fireEvent.submit(screen.getByText("Publier le trajet").closest("form")!);
    await waitFor(async () => expect((await call("/trips/mine", "GET", undefined, A.token)).data.length).toBe(1));
    expect((await call("/trips?upcoming=1")).data.some((t: any) => t.car_name === CAR)).toBe(true);
  });
  it("réservation avec prix, places décomptées, notification du conducteur, messagerie", async () => {
    const trip = (await call("/trips/mine", "GET", undefined, A.token)).data[0];
    open(B.token);
    await nav("Explorer");
    await waitFor(() => expect(screen.getAllByRole("article").length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole("article").find(a => a.querySelector(`img[alt*="${CAR}"]`))!);
    fireEvent.click(await screen.findByText(/^Envoyer la demande/, { selector: "button" }));
    await waitFor(async () => expect((await call("/bookings/me", "GET", undefined, B.token)).data[0]?.status).toBe("pending"));
    expect((await call(`/trips/${trip.id}`)).data.seats_available).toBe(trip.seats_available); // pas encore décompté
    // le conducteur : notification (RabbitMQ) puis confirmation depuis « Mes trajets »
    cleanup(); open(A.token);
    fireEvent.click(await screen.findByLabelText("Notifications"));
    expect(await screen.findByText(/Rider Test demande à réserver votre trajet/, {}, { timeout: 8000 })).toBeTruthy();
    await nav("Mes trajets");
    fireEvent.click(await screen.findByText("Confirmer", { selector: "button" }));
    await waitFor(async () => expect((await call(`/trips/${trip.id}`)).data.seats_available).toBe(trip.seats_available - 1));
    expect((await call("/bookings/me", "GET", undefined, B.token)).data[0].status).toBe("confirmed");
    // le passager : message du conducteur non lu, puis réponse
    cleanup(); open(B.token);
    await waitFor(() => expect(screen.getAllByText("1", { selector: "i" }).length).toBeGreaterThan(0), { timeout: 8000 });
    await nav("Messages");
    expect(await screen.findByText(/Votre réservation est confirmée/, { selector: ".bubble" })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Écrire un message…"), { target: { value: "Merci, à demain !" } });
    fireEvent.submit(screen.getByPlaceholderText("Écrire un message…").closest("form")!);
    await waitFor(async () => { const c = (await call("/notifications/conversations", "GET", undefined, A.token)).data[0]; expect((await call(`/notifications/conversations/${c.id}/messages`, "GET", undefined, A.token)).data.at(-1).text).toBe("Merci, à demain !"); });
  }, 30000);
  it("refus d'une demande puis suppression d'un trajet : réservations annulées et passager prévenu", async () => {
    const mk = async () => (await call("/trips", "POST", { from_city: "Fès", to_city: "Meknès", departure_time: `${new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10)} 09:00:00`, price: 30, seats: 2 }, A.token)).data;
    const t1 = await mk(), t2 = await mk();
    const b1 = (await call("/bookings", "POST", { trip_id: t1.id, adults: 1, children: 0 }, B.token)).data;
    expect((await call(`/bookings/${b1.id}/reject`, "PATCH", undefined, A.token)).data.status).toBe("rejected");
    expect((await call(`/trips/${t1.id}`)).data.seats_available).toBe(2); // refus : places intactes
    await call("/bookings", "POST", { trip_id: t2.id, adults: 1, children: 0 }, B.token);
    await call(`/bookings/${(await call("/bookings/received", "GET", undefined, A.token)).data.find((x: any) => x.trip_id === t2.id).id}/confirm`, "PATCH", undefined, A.token);
    expect((await call(`/trips/${t2.id}`)).data.seats_available).toBe(1);
    expect((await call(`/trips/${t2.id}`, "DELETE", undefined, A.token)).status).toBe(200);
    await waitFor(async () => expect((await call("/bookings/me", "GET", undefined, B.token)).data.some((x: any) => x.trip_id === t2.id)).toBe(false), { timeout: 5000 });
    await waitFor(async () => expect((await call("/notifications", "GET", undefined, B.token)).data.some((n: any) => /annulé le trajet/.test(n.text))).toBe(true), { timeout: 8000 });
  }, 20000);
  it("temps réel : la gateway transmet les notifications en direct (SSE)", async () => {
    const t = (await call("/trips", "POST", { from_city: "Agadir", to_city: "Marrakech", departure_time: `${new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)} 10:00:00`, price: 80, seats: 2 }, A.token)).data;
    const ctrl = new AbortController();
    const res = await fetch(`/api/notifications/stream?token=${A.token}`, { signal: ctrl.signal });
    expect(res.headers.get("content-type")).toMatch(/text\/event-stream/);
    const reader = res.body!.getReader(); let text = ""; let sent = false;
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline && !text.includes("event: notification")) {
      if (!sent) { sent = true; call("/bookings", "POST", { trip_id: t.id, adults: 1, children: 0 }, B.token); }
      const { value } = await Promise.race([reader.read(), new Promise<any>(r => setTimeout(() => r({ value: undefined }), 1000))]);
      if (value) text += new TextDecoder().decode(value);
    }
    ctrl.abort();
    expect(text).toContain("event: notification");
  }, 15000);
  it("annulation d'une réservation depuis l'interface", async () => {
    open(B.token);
    await nav("Réservations");
    fireEvent.click(await screen.findByText("Annuler", { selector: "button" })); /* confirm() = true */
    const trip = (await call("/trips/mine", "GET", undefined, A.token)).data.find((t: any) => t.car_name === CAR);
    await waitFor(async () => expect((await call("/bookings/me", "GET", undefined, B.token)).data.some((x: any) => x.trip_id === trip.id)).toBe(false));
    expect((await call(`/trips/${trip.id}`)).data.seats_available).toBe(trip.seats_total); // places rendues
  });
  it("le profil est enregistré en base et survit à la reconnexion", async () => {
    open(B.token);
    await nav("Rider");
    fireEvent.click(await screen.findByText("Modifier le profil"));
    fireEvent.change(screen.getByPlaceholderText("Volkswagen Golf · Gris"), { target: { value: "Peugeot 208" } });
    fireEvent.submit(screen.getByText("Enregistrer").closest("form")!);
    await waitFor(async () => expect((await call("/users/me", "GET", undefined, B.token)).data.car_name).toBe("Peugeot 208"));
    fireEvent.click(await screen.findByText("Déconnexion"));
    expect(await screen.findByText("Bon retour parmi nous")).toBeTruthy();
    cleanup(); open(B.token); await nav("Rider");
    expect((await screen.findAllByText("Peugeot 208")).length).toBeGreaterThan(0);
  });
});