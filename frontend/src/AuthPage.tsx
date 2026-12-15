import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { api, checkCode, getConfig, getUser, forgotPassword, resetPassword, googleAuth, login, register, sendCode, setToken, type User } from "./api";
import { PhotoPick } from "./features";
import { CityOptions } from "./App";
import { DateSelect, todayISO, yearsFromNow } from "./DateSelect";
import { AuthLang } from "./i18n";

const STEPS = ["Compte", "Identité", "Téléphone", "E-mail", "Profil", "Validation"];
const msg = (e: unknown) => (e instanceof Error ? e.message : "Erreur");

function Code({ kind, target, onProof }: { kind: "email" | "phone"; target: string; onProof: (p: string) => void }) {
  const [sent, setSent] = useState(false); const [dev, setDev] = useState(""); const [v, setV] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const send = async () => { setErr(""); setBusy(true); try { const r = await sendCode(kind, target); setSent(true); setDev(r.devCode || ""); } catch (e) { setErr(msg(e)); } finally { setBusy(false); } };
  const check = async () => { setErr(""); setBusy(true); try { onProof((await checkCode(kind, target, v)).proof); } catch (e) { setErr(msg(e)); } finally { setBusy(false); } };
  return <div className="code-box">
    {!sent ? <button type="button" className="pp-btn" disabled={busy} onClick={send}>{busy ? "Envoi…" : `Envoyer le code ${kind === "phone" ? "par SMS" : "par e-mail"} à ${target}`}</button> : <>
      {dev && <div className="demo-note">Mode développement : aucun message réel envoyé. Votre code est <b>{dev}</b>.</div>}
      <div className="code-row"><input inputMode="numeric" maxLength={6} value={v} onChange={e => setV(e.target.value.replace(/\D/g, ""))} placeholder="Code à 6 chiffres"/>
        <button type="button" className="auth-submit" disabled={busy || v.length < 6} onClick={check}>Vérifier</button></div>
      <button type="button" className="logout" onClick={send}>Renvoyer le code</button></>}
    {err && <div className="auth-error">{err}</div>}
  </div>;
}
const Done = ({ text }: { text: string }) => <div className="ok-box">✓ {text}</div>;
function ForgotForm({ email: initial, onBack }: { email: string; onBack: () => void }) {
  const [email, setEmail] = useState(initial);
  const [sent, setSent] = useState(false); const [dev, setDev] = useState("");
  const [code, setCode] = useState(""); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { const r = await forgotPassword(email); setSent(true); setDev(r.devCode || ""); } catch (x) { setErr(msg(x)); } finally { setBusy(false); }
  };
  const reset = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    if (pw !== pw2) { setErr("Les mots de passe ne correspondent pas."); return; }
    setBusy(true);
    try { await resetPassword(email, code, pw); setDone(true); } catch (x) { setErr(msg(x)); } finally { setBusy(false); }
  };
  const L = (label: string, child: ReactNode) => <label><span>{label}</span>{child}</label>;
  return <form className="auth-card" onSubmit={done ? (e: FormEvent) => { e.preventDefault(); onBack(); } : sent ? reset : send}>
    <div className="auth-logo">rafiq<span>.</span></div><h2>Mot de passe oublié ?</h2>
    {done ? <>
      <Done text="Mot de passe modifié. Vous pouvez vous connecter."/>
      <button className="auth-submit">Retour à la connexion</button>
    </> : !sent ? <>
      <p className="auth-sub">Saisissez l’e-mail de votre compte : nous vous enverrons un code pour choisir un nouveau mot de passe.</p>
      {L("E-mail", <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.ma"/>)}
      {err && <div className="auth-error" role="alert">{err}</div>}
      <button className="auth-submit" disabled={busy}>{busy ? "Envoi…" : "Envoyer le code"}</button>
    </> : <>
      <p className="auth-sub">Si un compte existe avec cet e-mail, un code vient d’être envoyé.</p>
      {dev && <div className="demo-note">Mode développement : aucun message réel envoyé. Votre code est <b>{dev}</b>.</div>}
      <input required inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} placeholder="Code à 6 chiffres"/>
      {L("Nouveau mot de passe", <input required type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="••••••••"/>)}
      {L("Confirmer le nouveau mot de passe", <input required type="password" value={pw2} onChange={e => setPw2(e.target.value)} placeholder="••••••••"/>)}
      {err && <div className="auth-error" role="alert">{err}</div>}
      <button className="auth-submit" disabled={busy || code.length < 6}>{busy ? "Patientez…" : "Changer le mot de passe"}</button>
    </>}
    {!done && <p className="auth-switch"><button type="button" onClick={onBack}>Retour à la connexion</button></p>}
  </form>;
}

declare global { interface Window { google?: any } }
function GoogleBtn({ clientId, onCredential }: { clientId: string; onCredential: (c: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const init = () => { window.google.accounts.id.initialize({ client_id: clientId, callback: (r: { credential: string }) => onCredential(r.credential) }); window.google.accounts.id.renderButton(ref.current, { theme: "outline", size: "large", text: "continue_with", width: 380 }); };
    if (window.google?.accounts) return init();
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = init; document.head.appendChild(s);
  }, [clientId]); // eslint-disable-line
  return <div ref={ref} style={{ display: "flex", justifyContent: "center" }}/>;
}

export default function AuthPage({ onAuth }: { onAuth: (u: User) => void }) {
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [step, setStep] = useState(0);
  const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  const [cfg, setCfg] = useState<{ googleClientId: string | null }>({ googleClientId: null });
  const [f, setF] = useState({ email: "", password: "", confirm: "", first: "", last: "", birth: "", gender: "", city: "Casablanca", phone: "", role: "both", carName: "", carPhoto: "", photo: "", bio: "", terms: false, charter: false });
  const [proof, setProof] = useState({ email: "", phone: "" }); const [google, setGoogle] = useState(false);
  useEffect(() => { getConfig().then(setCfg).catch(() => {}); }, []);
  const set = (k: string, v: string | boolean) => { setF(x => ({ ...x, [k]: v })); if (k === "email") { setProof(p => ({ ...p, email: "" })); setGoogle(false); } if (k === "phone") setProof(p => ({ ...p, phone: "" })); };
  const isLogin = mode === "login";
  const age = f.birth ? Math.floor((Date.now() - new Date(f.birth).getTime()) / 31557600000) : 0;
  const strength = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(r => r.test(f.password)).length;
  const phoneOk = /^(\+212|0)[5-7]\d{8}$/.test(f.phone.replace(/[\s.-]/g, ""));

  function next(e: FormEvent) {
    e.preventDefault(); setError("");
    if (step === 0) {
      if (!google) { if (strength < 3) return setError("Mot de passe trop faible : 8 caractères, une majuscule et un chiffre au minimum."); if (f.password !== f.confirm) return setError("Les mots de passe ne correspondent pas."); }
    }
    if (step === 1 && (age < 18 || age > 100)) return setError("Vous devez avoir au moins 18 ans pour utiliser rafiq.");
    if (step === 2 && !proof.phone) return setError("Vérifiez votre numéro de téléphone pour continuer.");
    if (step === 3 && !proof.email) return setError("Vérifiez votre adresse e-mail pour continuer.");
    if (step === 4 && f.role !== "passenger" && !f.carName) return setError("Indiquez votre véhicule pour proposer des trajets.");
    if (step < 5) return setStep(step + 1);
    if (!f.terms || !f.charter) return setError("Veuillez accepter les conditions et la charte de sécurité.");
    finish();
  }
  async function finish() {
    setLoading(true);
    try {
      const u = await register({ name: `${f.first.trim()} ${f.last.trim()}`, email: f.email, password: google ? undefined : f.password, phone: f.phone, birth: f.birth, gender: f.gender, city: f.city, role: f.role, car_name: f.carName, car_photo: f.carPhoto, photo: f.photo, bio: f.bio, emailProof: proof.email, phoneProof: proof.phone }, f.email, google ? "" : f.password);
      onAuth(u);
    } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }
  async function doLogin(e: FormEvent) {
    e.preventDefault(); setError(""); setLoading(true);
    try { onAuth(await login(f.email, f.password)); } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }
  async function onGoogle(credential: string) {
    setError("");
    try {
      const r = await googleAuth(credential);
      if (r.token) { setToken(r.token); const u = getUser(); if (u) return onAuth(u); }
      if (r.needsSignup) {
        const [first, ...rest] = (r.name || "").split(" ");
        setMode("register"); setGoogle(true); setStep(1);
        setF(x => ({ ...x, email: r.email || "", first: first || "", last: rest.join(" ") }));
        setProof(p => ({ ...p, email: r.proof || "" }));
      }
    } catch (err) { setError(msg(err)); }
  }
  const L = (label: string, child: ReactNode) => <label><span>{label}</span>{child}</label>;
  const gbtn = cfg.googleClientId && <><GoogleBtn clientId={cfg.googleClientId} onCredential={onGoogle}/><div className="or"><span>ou</span></div></>;

  return <div className="auth">
    <AuthLang/>
    <aside className="auth-side"><div className="auth-side-img"/><div className="auth-side-copy">
      <span className="hero-pill"><span/>Le covoiturage, version Maroc</span>
      <h1>Au Maroc, chaque ville a son histoire.<br/><em>Écrivez la vôtre, ensemble.</em></h1><p>Des trajets simples et vérifiés entre toutes les villes du Royaume.</p></div></aside>
    <main className="auth-main">
      {mode === "forgot" ? <ForgotForm email={f.email} onBack={() => { setMode("login"); setError(""); }}/> : isLogin ? <form className="auth-card" onSubmit={doLogin}>
        <div className="auth-logo">rafiq<span>.</span></div><h2>Bon retour parmi nous</h2><p className="auth-sub">Connectez-vous pour trouver ou proposer un trajet.</p>
        {gbtn}
        {L("E-mail", <input required type="email" value={f.email} onChange={e => set("email", e.target.value)} placeholder="vous@exemple.ma"/>)}
        {L("Mot de passe", <input required type="password" value={f.password} onChange={e => set("password", e.target.value)} placeholder="••••••••"/>)}
        <p className="auth-switch"><button type="button" onClick={() => { setMode("forgot"); setError(""); }}>Mot de passe oublié ?</button></p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="auth-submit" disabled={loading}>{loading ? "Patientez…" : "Se connecter"}</button>
        <p className="auth-switch">Pas encore de compte ? <button type="button" onClick={() => { setMode("register"); setError(""); }}>S’inscrire</button></p>
      </form> : <form className="auth-card wide" onSubmit={next}>
        <div className="auth-logo">rafiq<span>.</span></div>
        <div className="stepper">{STEPS.map((s, i) => <div key={s} className={i === step ? "st on" : i < step ? "st done" : "st"}><i>{i < step ? "✓" : i + 1}</i><span>{s}</span></div>)}</div>
        {step === 0 && <>
          <h2>Créez votre compte</h2>{gbtn}
          {L("E-mail", <input required type="email" value={f.email} onChange={e => set("email", e.target.value)} placeholder="vous@exemple.ma"/>)}
          {L("Mot de passe", <input required type="password" value={f.password} onChange={e => set("password", e.target.value)}/>)}
          <div className="meter"><i className={`s${strength}`}/></div>
          {L("Confirmer le mot de passe", <input required type="password" value={f.confirm} onChange={e => set("confirm", e.target.value)}/>)}</>}
        {step === 1 && <><h2>Qui êtes-vous ?</h2>{google && <Done text={`Compte Google : ${f.email}`}/>}
          <div className="fm-row">{L("Prénom", <input required value={f.first} onChange={e => set("first", e.target.value)}/>)}{L("Nom", <input required value={f.last} onChange={e => set("last", e.target.value)}/>)}</div>
          {L("Date de naissance", <DateSelect desc value={f.birth} min={yearsFromNow(-110)} max={todayISO(0)} onChange={v => set("birth", v)}/>)}
          <div className="fm-row">{L("Genre", <select required value={f.gender} onChange={e => set("gender", e.target.value)}><option value="">Choisir</option><option>Femme</option><option>Homme</option></select>)}</div>
          {L("Ville", <select value={f.city} onChange={e => set("city", e.target.value)}><CityOptions/></select>)}</>}
        {step === 2 && <><h2>Vérifiez votre téléphone</h2><p className="auth-sub">Un numéro vérifié rassure les autres membres.</p>
          {L("Numéro marocain", <input required value={f.phone} disabled={!!proof.phone} onChange={e => set("phone", e.target.value)} placeholder="+212 6 12 34 56 78"/>)}
          {proof.phone ? <Done text="Téléphone vérifié"/> : phoneOk ? <Code kind="phone" target={f.phone} onProof={p => setProof(x => ({ ...x, phone: p }))}/> : <p className="auth-sub">Format attendu : +212 6… ou 06…</p>}</>}
        {step === 3 && <><h2>Confirmez votre e-mail</h2>
          {proof.email ? <Done text={google ? "E-mail confirmé via Google" : "E-mail vérifié"}/> : <Code kind="email" target={f.email} onProof={p => setProof(x => ({ ...x, email: p }))}/>}</>}
        {step === 4 && <><h2>Votre profil</h2>
          <PhotoPick round value={f.photo} onChange={v => set("photo", v)} label="Ajouter une photo de profil"/>
          {L("Je souhaite", <select value={f.role} onChange={e => set("role", e.target.value)}><option value="passenger">Voyager comme passager</option><option value="driver">Conduire et proposer des trajets</option><option value="both">Les deux</option></select>)}
          {f.role !== "passenger" && <>{L("Mon véhicule", <input value={f.carName} onChange={e => set("carName", e.target.value)} placeholder="Renault Clio · Blanc"/>)}<PhotoPick value={f.carPhoto} onChange={v => set("carPhoto", v)} label="Photo de ma voiture"/></>}
          {L("À propos de vous (facultatif)", <textarea rows={3} value={f.bio} onChange={e => set("bio", e.target.value)}/>)}</>}
        {step === 5 && <><h2>Dernière étape</h2>
          <div className="recap"><strong>{f.first} {f.last}</strong><span>{f.email} · {f.phone} · {f.city}</span><span>Téléphone et e-mail vérifiés ✓</span></div>
          <label className="chk"><input type="checkbox" checked={f.terms} onChange={e => set("terms", e.target.checked)}/>J’accepte les conditions d’utilisation</label>
          <label className="chk"><input type="checkbox" checked={f.charter} onChange={e => set("charter", e.target.checked)}/>Je m’engage à respecter la charte de sécurité et de respect</label></>}
        {error && <div className="auth-error" role="alert">{error}</div>}
        <div className="step-btns">{step > 0 && <button type="button" className="pp-btn" onClick={() => { setStep(step - 1); setError(""); }}>Retour</button>}
          <button className="auth-submit" disabled={loading}>{loading ? "Création…" : step === 5 ? "Créer mon compte" : "Continuer"}</button></div>
        <p className="auth-switch">Déjà inscrit ? <button type="button" onClick={() => { setMode("login"); setError(""); }}>Se connecter</button></p>
      </form>}
    </main>
  </div>;
}
void api;