import { Link } from "react-router-dom";
import { Heart, ShieldCheck, Sparkles } from "lucide-react";

export default function AboutPage() {
  return (
    <main className="public-content-page">
      <section className="public-content-hero">
        <p className="eyebrow">THE HOTEL EASE PROMISE</p>
        <h1>Hospitality, with a little more heart.</h1>
        <p>HotelEase brings thoughtful stays, clear booking information and attentive hotel operations together in one calm experience.</p>
      </section>
      <section className="public-content-grid">
        <article><Heart size={22} /><h2>Guest-first by design</h2><p>Every stay should feel easy—from discovering a room to checking out with a clear invoice.</p></article>
        <article><ShieldCheck size={22} /><h2>Secure and transparent</h2><p>Authentication, permissions, booking rules and payment records are verified on the server.</p></article>
        <article><Sparkles size={22} /><h2>Thoughtful technology</h2><p>Smart search, concierge assistance and live hotel updates support people without replacing warm hospitality.</p></article>
      </section>
      <section className="public-content-callout">
        <div><p className="eyebrow">READY FOR YOUR NEXT STAY?</p><h2>Find a room that feels like yours.</h2></div>
        <Link className="button button-dark" to="/rooms">Explore rooms</Link>
      </section>
    </main>
  );
}
