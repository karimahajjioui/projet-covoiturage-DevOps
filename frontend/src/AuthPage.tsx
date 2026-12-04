import { FormEvent, useState } from "react";
import { login, register, type User } from "./api";

export default function AuthPage({ onAuth }: { onAuth: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isLogin = mode === "login";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = isLogin ? await login(email, password) : await register(name, email, password);
      onAuth(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="auth-side-img" />
        <div className="auth-side-copy">
          <span className="hero-pill"><span />Le covoiturage, version Maroc</span>
          <h1>Chaque route<br />rapproche <em>le Maroc.</em></h1>
          <p>Des trajets simples, humains et vérifiés entre toutes les villes du Royaume.</p>
        </div>
      </aside>
      <main className="auth-main">
        <form className="auth-card" onSubmit={submit}>
          <div className="auth-logo">rafiq<span>.</span></div>
          <h2>{isLogin ? "Bon retour parmi nous" : "Créer votre compte"}</h2>
          <p className="auth-sub">{isLogin ? "Connectez-vous pour trouver ou proposer un trajet." : "Rejoignez la communauté en quelques secondes."}</p>
          {!isLogin && (
            <label><span>Nom complet</span><input required value={name} onChange={e => setName(e.target.value)} placeholder="Mehdi Alaoui" /></label>
          )}
          <label><span>E-mail</span><input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.ma" /></label>
          <label><span>Mot de passe</span><input required type="password" minLength={4} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" /></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" disabled={loading}>{loading ? "Patientez…" : isLogin ? "Se connecter" : "Créer mon compte"}</button>
          <p className="auth-switch">
            {isLogin ? "Pas encore de compte ?" : "Déjà inscrit ?"}{" "}
            <button type="button" onClick={() => { setMode(isLogin ? "register" : "login"); setError(""); }}>
              {isLogin ? "S’inscrire" : "Se connecter"}
            </button>
          </p>
        </form>
      </main>
    </div>
  );
}
