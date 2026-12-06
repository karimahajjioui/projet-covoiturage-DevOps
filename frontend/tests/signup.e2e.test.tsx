// @vitest-environment jsdom
// Inscription complète en 6 étapes via l'interface, contre le vrai backend (DEV_CODES=true).
import { it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import App from "../src/App";

const GW = process.env.GATEWAY || "http://localhost:8080";
const realFetch = globalThis.fetch;
globalThis.fetch = ((u: any, i?: any) => realFetch(typeof u === "string" && u.startsWith("/") ? GW + u : u, i)) as typeof fetch;
afterEach(cleanup);
const submit = (txt: string) => fireEvent.submit(screen.getByText(txt, { selector: "button" }).closest("form")!);
const inputs = () => Array.from(document.querySelectorAll("form input")) as HTMLInputElement[];
const stamp = Date.now().toString().slice(-7);
const pick = (label: string, v: number) => fireEvent.change(screen.getByLabelText(label), { target: { value: String(v) } });
const setBirth = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); pick("Année", y); pick("Mois", m); pick("Jour", d); };

it("inscription 6 étapes → compte en base → connecté", async () => {
  localStorage.clear(); window.scrollTo = (() => {}) as never; Element.prototype.scrollIntoView = () => {};
  render(<App/>);
  fireEvent.click(screen.getByText("S’inscrire"));
  let [email, pw, cf] = inputs();
  fireEvent.change(email, { target: { value: `new${stamp}@ex.ma` } });
  fireEvent.change(pw, { target: { value: "Faible" } }); fireEvent.change(cf, { target: { value: "Faible" } });
  submit("Continuer"); expect(screen.getByText(/trop faible/)).toBeTruthy();
  fireEvent.change(pw, { target: { value: "Motdepasse1" } }); fireEvent.change(cf, { target: { value: "Motdepasse1" } }); submit("Continuer");
  const t = inputs();
  fireEvent.change(t[0], { target: { value: "Nadia" } }); fireEvent.change(t[1], { target: { value: "Idrissi" } }); setBirth("2012-01-01");
  fireEvent.change(document.querySelectorAll("select")[3], { target: { value: "Femme" } });
  submit("Continuer"); expect(screen.getByText(/au moins 18 ans/)).toBeTruthy();
  setBirth("1998-05-10"); submit("Continuer");
  submit("Continuer"); expect(screen.getByText(/Vérifiez votre numéro/)).toBeTruthy();
  fireEvent.change(screen.getByPlaceholderText(/\+212 6/), { target: { value: `06${stamp}9`.slice(0, 10) } });
  fireEvent.click(await screen.findByText(/Envoyer le code par SMS/));
  const code = (await screen.findByText(/Votre code est/)).querySelector("b")!.textContent!;
  fireEvent.change(screen.getByPlaceholderText("Code à 6 chiffres"), { target: { value: "000000" } }); fireEvent.click(screen.getByText("Vérifier"));
  expect(await screen.findByText(/code incorrect/)).toBeTruthy();
  fireEvent.change(screen.getByPlaceholderText("Code à 6 chiffres"), { target: { value: code } }); fireEvent.click(screen.getByText("Vérifier"));
  await screen.findByText("✓ Téléphone vérifié"); submit("Continuer");
  fireEvent.click(await screen.findByText(/Envoyer le code par e-mail/));
  const c2 = (await screen.findByText(/Votre code est/)).querySelector("b")!.textContent!;
  fireEvent.change(screen.getByPlaceholderText("Code à 6 chiffres"), { target: { value: c2 } }); fireEvent.click(screen.getByText("Vérifier"));
  await screen.findByText("✓ E-mail vérifié"); submit("Continuer");
  fireEvent.change(document.querySelector("select")!, { target: { value: "passenger" } }); submit("Continuer");
  submit("Créer mon compte"); expect(screen.getByText(/accepter les conditions/)).toBeTruthy();
  document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach(c => fireEvent.click(c));
  submit("Créer mon compte");
  await waitFor(() => expect(screen.getAllByText("Déconnexion").length).toBeGreaterThan(0), { timeout: 5000 });
  const me = await (await fetch("/api/users/me", { headers: { Authorization: `Bearer ${localStorage.getItem("rafiq_token")}` } })).json();
  expect(me).toMatchObject({ name: "Nadia Idrissi", email_verified: true, phone_verified: true, city: "Casablanca", role: "passenger" });
}, 20000);