import { useState } from "react";
import { api } from "../api.js";
import { passwordChangeSchema } from "../schemas.js";

export default function ChangePasswordForm() {
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = passwordChangeSchema.safeParse({
      currentPassword: form.elements.namedItem("currentPassword").value,
      newPassword: form.elements.namedItem("newPassword").value,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/auth/password", { method: "PATCH", body: parsed.data });
      form.reset();
      setMessage("Password updated. Other active sessions have been signed out.");
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="form-stack password-change-form" onSubmit={submit}>
    <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength="72" /></label>
    <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength="12" maxLength="72" /><small>12+ characters with uppercase, lowercase, a number, and a symbol.</small></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="success-message" role="status">{message}</p>}
    <button className="button button-dark" disabled={busy}>{busy ? "Updating…" : "Change password"}</button>
  </form>;
}
