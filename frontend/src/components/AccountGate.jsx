import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../useLang";
import { authenticate, getSession, signOut } from "../api";
import { ErrorState, LoadingState } from "./ui";

export default function AccountGate({ role, children }) {
  const { t, errorText } = useLang();
  const [account, setAccount] = useState(undefined);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [register, setRegister] = useState(false);

  useEffect(() => {
    let active = true;
    function onSessionChange(event) {
      if (event.key === "kisanpool-session-change") window.location.reload();
    }
    window.addEventListener("storage", onSessionChange);
    getSession().then((user) => { if (active) setAccount(user); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; window.removeEventListener("storage", onSessionChange); };
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const user = await authenticate(register, { username: form.get("username"), password: form.get("password"), role });
      window.localStorage.setItem("kisanpool-session-change", String(Date.now()));
      setAccount(user);
      setRegister(false);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (account === undefined) return error
    ? <ErrorState message={error} onRetry={() => window.location.reload()} />
    : <LoadingState label={t.checkingAccount} />;
  if (account?.role === role) return <>
    <div className="account-strip"><span>{t.signedIn} <strong>{account.username}</strong></span>
      <button className="button button-quiet" onClick={async () => {
        try {
          await signOut();
          window.localStorage.setItem("kisanpool-session-change", String(Date.now()));
          setAccount(null);
          setError("");
        } catch (err) { setError(err.message); }
      }}>{t.signOut}</button>
    </div>
    {error && <p role="alert">{errorText(error)}</p>}{children}
  </>;
  const label = { farmer: t.farmer, buyer: t.buyer, agent: t.deliveryAgent }[role];
  return <form className="panel account-form" onSubmit={submit}>
    <h2>{label} · {register ? t.createAccount : t.signIn}</h2>
    <p>{role === "agent" ? t.agentLoginHint : role === "farmer" ? t.farmerLoginHint : t.buyerLoginHint}</p>
    <label className="field-label">{t.username}<input className="form-control" name="username" autoComplete="username" pattern="[A-Za-z0-9_.\-]{3,40}" title={t.usernameHint} required /></label>
    <label className="field-label">{t.password}<input className="form-control" name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={12} maxLength={128} required /></label>
    {register && <small>{t.passwordHint}</small>}
    {error && <p className="inline-error" role="alert">{errorText(error)}</p>}
    <button className="button button-primary" disabled={busy}>{register ? t.createAccount : t.signIn}</button>
    {role !== "agent" && <button type="button" className="button button-secondary" onClick={() => { setRegister(!register); setError(""); }}>{register ? t.existingAccount : t.createAccount}</button>}
    <Link className="back-link" to="/">{t.chooseRole}</Link>
  </form>;
}
