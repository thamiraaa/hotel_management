import { useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { api } from "../api.js";

export default function ContactPage() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());
    setBusy(true);
    try {
      const result = await api("/contact", { method: "POST", body });
      setMessage(result.message);
      form.reset();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="public-content-page">
      <section className="public-content-hero">
        <p className="eyebrow">CONTACT HOTEL EASE</p>
        <h1>How can we help?</h1>
        <p>Send a note about a stay, a room request or a hotel question. Our team will review it.</p>
      </section>
      <section className="contact-layout">
        <aside>
          <h2>HotelEase guest services</h2>
          <p><Mail size={16} /> guest.services@hotelease.example</p>
          <p><Phone size={16} /> +91 80 0000 0000</p>
          <p><MapPin size={16} /> Bengaluru, Karnataka, India</p>
          <small>For urgent arrival support, call the hotel directly.</small>
        </aside>
        <form className="contact-form" onSubmit={submit}>
          <label>Full name<input name="name" required minLength={2} maxLength={100} /></label>
          <label>Email<input name="email" type="email" required maxLength={254} /></label>
          <label>Phone <span>(optional)</span><input name="phone" type="tel" maxLength={30} /></label>
          <label>Subject<input name="subject" required minLength={2} maxLength={120} /></label>
          <label>Message<textarea name="message" required minLength={10} maxLength={2000} rows={5} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="success-message" role="status">{message}</p>}
          <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
        </form>
      </section>
    </main>
  );
}
