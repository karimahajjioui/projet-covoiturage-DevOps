const KEY = "rafiq_token";
export type User = { id: number; name: string };

function decode(token: string): (User & { exp: number }) | null {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(part))));
  } catch {
    return null;
  }
}

export const getToken = () => sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
export const setToken = (t: string) => { sessionStorage.setItem(KEY, t); localStorage.setItem(KEY, t); };
export function getUser(): User | null {
  const token = getToken();
  const p = token ? decode(token) : null;
  if (!p || p.exp * 1000 < Date.now()) { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); return null; }
  return { id: p.id, name: p.name };
}
export function logout() { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); }

export class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Appel à la gateway : /api/users/..., /api/trips/..., /api/bookings/... */
export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Serveur injoignable. Vérifiez que les services sont démarrés.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && getToken() && !path.startsWith("/users/login")) { logout(); window.dispatchEvent(new Event("rafiq-logout")); }
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Une erreur est survenue");
  return data as T;
}

export async function login(email: string, password: string): Promise<User> {
  const { token } = await api<{ token: string }>("/users/login", "POST", { email, password });
  setToken(token);
  return getUser()!;
}
export const getConfig = () => api<{ googleClientId: string | null; devCodes: boolean }>("/users/config");
export const sendCode = (kind: "email" | "phone", target: string) => api<{ sent: boolean; devCode?: string }>("/users/verify/send", "POST", { kind, target });
export const checkCode = (kind: "email" | "phone", target: string, code: string) => api<{ proof: string }>("/users/verify/check", "POST", { kind, target, code });
export const forgotPassword = (email: string) => api<{ sent: boolean; devCode?: string }>("/users/password/forgot", "POST", { email });
export const resetPassword = (email: string, code: string, password: string) => api<{ reset: boolean }>("/users/password/reset", "POST", { email, code, password });
export const googleAuth = (credential: string) => api<{ token?: string; needsSignup?: boolean; email?: string; name?: string; proof?: string }>("/users/auth/google", "POST", { credential });
export async function register(payload: Record<string, unknown>, email: string, password: string): Promise<User> {
  const r = await api<{ token?: string }>("/users/register", "POST", payload);
  if (r.token) { setToken(r.token); return getUser()!; }
  return login(email, password);
}