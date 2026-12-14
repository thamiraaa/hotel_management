import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, localDate } from "../api.js";
import { useAuth } from "../useAuth.js";
import StaySearchForm from "../components/StaySearchForm.jsx";
import { CurrencyContext, formatCurrency } from "../currencyContext.js";

function initialCriteria() {
  const params = new URLSearchParams(window.location.search);
  return {
    destination: params.get("destination") || "Aurelia House, Bengaluru",
    checkIn: params.get("checkIn") || localDate(1),
    checkOut: params.get("checkOut") || localDate(2),
    adults: params.get("guests") || "1",
    rooms: params.get("rooms") || "1",
  };
}

export default function RoomsPage({ compact = false }) {
  const currency = useContext(CurrencyContext);
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [criteria, setCriteria] = useState(initialCriteria);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const search = useCallback(async (values) => {
    setBusy(true);
    setError("");
    try {
      const params = new URLSearchParams({
        destination: values.destination,
        checkIn: values.checkIn,
        checkOut: values.checkOut,
        guests: values.adults,
        rooms: values.rooms,
        status: "Available",
      });
      const result = await api(`/rooms?${params}`);
      setRooms(compact ? result.rooms.slice(0, 3) : result.rooms);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }, [compact]);

  useEffect(() => { search(criteria); }, [criteria, search]);

  return <section className={`rooms-section ${compact ? "rooms-compact" : "page"}`}>
    <div className="section-heading"><div><p className="eyebrow">ROOMS WITH ROOM TO BREATHE</p><h2>{compact ? "Find your kind of comfortable." : "Choose your room."}</h2></div>
      {compact && <Link className="text-link" to="/rooms">Explore all rooms →</Link>}</div>
    {!compact && <><StaySearchForm initial={criteria} onSearch={setCriteria} />
      {Number(criteria.rooms) > 1 && <p className="muted">Group search: each room is reserved separately.</p>}</>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {busy && rooms.length === 0 ? <p className="muted">Finding a room for you…</p> : rooms.length === 0 ? <p className="empty-state">No rooms are available for those dates. Try another destination or stay.</p> :
      <div className="room-grid">{rooms.map((room) => {
        const image = room.imageUrls?.[0] || room.imageUrl;
        return <article className="room-card" key={room._id}>
          <Link className={`room-image room-tone-${Math.abs(room.roomNumber.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 4}`} to={`/rooms/${room._id}`} aria-label={`View details for ${room.category}`}>
            {image ? <img src={image} alt={`${room.category} room`} /> : <span aria-hidden="true">✳</span>}
            <span className="room-category">{room.category}</span>
          </Link>
          <div className="room-details"><div className="room-title"><h3>{room.roomNumber}</h3><span>Up to {room.maxOccupancy} guests</span></div>
            <p>{room.description || "A calm, considered space with all the essentials for a restful stay."}</p>
            <div className="amenities">{room.amenities.slice(0, 4).map((amenity) => <span key={amenity}>{amenity}</span>)}</div>
            <div className="room-bottom"><strong>{formatCurrency(room.nightlyRate, currency)} <small>/ night</small></strong>
              <span className="room-actions"><Link className="text-link" to={`/rooms/${room._id}`}>Details</Link><Link className="button button-outline" to={`/booking/${room._id}`} state={{ dates: criteria }}>{user ? "Book room" : "Sign in to book"}</Link></span></div>
          </div>
        </article>;
      })}</div>}
  </section>;
}
