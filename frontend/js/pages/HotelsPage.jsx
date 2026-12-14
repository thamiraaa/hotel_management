import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MapPin, Search, Star } from "lucide-react";
import { api } from "../api.js";

export default function HotelsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [hotels, setHotels] = useState([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setBusy(true);
    api(`/hotels/search?q=${encodeURIComponent(searchParams.get("q") || "")}`)
      .then(({ hotels: results }) => { if (active) setHotels(results); })
      .catch((issue) => { if (active) setError(issue.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [searchParams]);

  function submit(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    if (query.trim()) next.set("q", query.trim());
    setSearchParams(next);
  }

  return (
    <main className="hotel-listing-page">
      <section className="hotel-listing-hero">
        <p className="eyebrow">HOTELS &amp; HOMES · STAY IN GOOD HANDS</p>
        <h1>Find a place that feels like yours.</h1>
        <p>Thoughtful stays, welcoming hosts, and the details that make a trip easy.</p>
        <form className="hotel-listing-search" onSubmit={submit}>
          <label htmlFor="hotel-list-search">Destination or hotel</label>
          <div><Search size={18} aria-hidden="true" /><input id="hotel-list-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a city or hotel" maxLength={100} /><button className="button hotel-search-button">Search stays</button></div>
        </form>
      </section>
      <section className="hotel-listing-results" aria-live="polite">
        <div className="section-heading"><div><p className="eyebrow">CURATED FOR YOUR NEXT STAY</p><h2>{searchParams.get("q") ? `Stays for “${searchParams.get("q")}”` : "Places to stay"}</h2></div><span className="muted">{hotels.length} properties</span></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {busy ? <div className="hotel-listing-grid">{Array.from({ length: 6 }, (_, index) => <div className="hotel-card-skeleton" key={index} />)}</div>
          : hotels.length ? <div className="hotel-listing-grid">{hotels.map((hotel) => (
            <article className="hotel-listing-card" key={hotel._id}>
              <Link to={`/hotels/${hotel._id}`} className="hotel-listing-image">
                <img src={hotel.images?.[0]?.url} alt={hotel.images?.[0]?.alt || `${hotel.name} exterior`} loading="lazy" />
                <span>{hotel.stars} <Star size={12} fill="currentColor" aria-hidden="true" /></span>
              </Link>
              <div className="hotel-listing-copy">
                <p className="eyebrow">{hotel.city} · {hotel.country}</p>
                <h3><Link to={`/hotels/${hotel._id}`}>{hotel.name}</Link></h3>
                <p><MapPin size={14} aria-hidden="true" /> {hotel.address}</p>
                <div className="hotel-listing-bottom"><span>{hotel.countryHotelCount} stays in {hotel.country}</span><Link className="button button-outline" to={`/hotels/${hotel._id}`}>Explore hotel</Link></div>
              </div>
            </article>
          ))}</div>
            : <div className="empty-state">No hotels matched that search. Try another city or destination.</div>}
      </section>
    </main>
  );
}
