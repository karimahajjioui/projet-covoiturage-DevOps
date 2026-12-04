const BASE = "/api/users";
const KEY = "rafiq_token";

export type User = { id: number; name: string; card: string };

function decode(token: string): (User & { exp: number }) | null {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(escape(atob(part)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function getToken() {
  return localStorage.getItem(KEY);
}

export function getUser(): User | null {
  const token = getToken();
  if (!token) return null;
  const payload = decode(token);
  if (!payload || payload.exp * 1000 < Date.now()) {
    localStorage.removeItem(KEY);
    return null;
  }
  return { id: payload.id, name: payload.name, card: payload.card };
}

export function logout() {
  localStorage.removeItem(KEY);
}

async function post(path: string, body: object) {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Serveur injoignable. Vérifiez que users-service est démarré.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Une erreur est survenue");
  return data;
}

export async function login(email: string, password: string): Promise<User> {
  const { token } = await post("/login", { email, password });
  localStorage.setItem(KEY, token);
  return getUser()!;
}

export async function register(name: string, email: string, password: string): Promise<User> {
  await post("/register", { name, email, password });
  return login(email, password);
}
