import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../useAuth.js";
import { registerSchema } from "../schemas.js";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    const form = event.currentTarget;
    const value = (name) => form.elements.namedItem(name).value;
    const parsed = registerSchema.safeParse({
      name: value("name"),
      email: value("email"),
      phone: value("phone"),
      password: value("password"),
      confirmPassword: value("confirmPassword"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    try {
      const { confirmPassword: _confirmPassword, ...account } = parsed.data;
      await register(account);
      navigate("/customer-dashboard", { replace: true });
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page"><section className="auth-card">
    <p className="eyebrow">MAKE YOURSELF AT HOME</p><h1>Create your guest account.</h1><p className="muted">Your next lovely stay starts here.</p>
    <form onSubmit={submit} className="form-stack">
      <label>Full name<input name="name" autoComplete="name" required minLength="2" maxLength="100" /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength="254" /></label>
      <label>Phone <span className="optional">(optional)</span><input name="phone" type="tel" autoComplete="tel" maxLength="30" /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" required minLength="12" maxLength="72" /><small>At least 12 characters with uppercase, lowercase, a number, and a symbol.</small></label>
      <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" required maxLength="72" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-dark" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
    </form>
    <p className="auth-foot">Already have an account? <Link to="/login">Sign in</Link></p>
  </section></main>;
}
