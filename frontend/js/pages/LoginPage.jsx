import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../useAuth.js";
import { loginSchema } from "../schemas.js";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const form = event.currentTarget;
      const parsed = loginSchema.safeParse({
        email: form.elements.namedItem("email").value,
        password: form.elements.namedItem("password").value,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0].message);
        return;
      }
      const user = await login(parsed.data);
      navigate(location.state?.from || (user.role === "Customer" ? "/customer-dashboard" : "/admin-dashboard"), { replace: true });
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page"><section className="auth-card">
    <p className="eyebrow">WELCOME BACK</p><h1>Your stay, just a step away.</h1><p className="muted">Sign in to pick up where you left off.</p>
    <form onSubmit={submit} className="form-stack">
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength="254" /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength="72" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-dark" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="auth-foot">New to HotelEase? <Link to="/register">Create an account</Link></p>
  </section></main>;
}
