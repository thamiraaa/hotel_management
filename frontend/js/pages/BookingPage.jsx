import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, localDate } from "../api.js";
import { bookingSchema } from "../schemas.js";

export default function BookingPage() {
  const { roomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dates, setDates] = useState(location.state?.dates || { checkIn: localDate(1), checkOut: localDate(2), guests: "1" });

  useEffect(() => {
    if (!roomId) return;
    api("/rooms").then(({ rooms }) => setRoom(rooms.find((candidate) => candidate._id === roomId) || null))
      .catch((issue) => setError(issue.message));
  }, [roomId]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const specialRequests = event.currentTarget.elements.namedItem("specialRequests").value;
      const parsed = bookingSchema.safeParse({
        roomId, checkIn: dates.checkIn, checkOut: dates.checkOut,
        guests: Number(dates.guests), specialRequests,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0].message);
        return;
      }
      await api("/bookings", { method: "POST", body: parsed.data });
      navigate("/customer-dashboard", { replace: true });
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  if (!roomId) return <main className="page"><h1>Choose a room to book</h1><Link to="/rooms">Browse rooms</Link></main>;
  if (!room) return <main className="page"><p>{error || "Loading your room…"}</p></main>;
  return <main className="page booking-page">
    <Link to="/rooms" className="back-link">← Back to rooms</Link>
    <div className="booking-layout"><section className="booking-summary">
      <p className="eyebrow">YOUR NEXT STAY</p><h1>{room.category}<br /><em>Room {room.roomNumber}</em></h1>
      <p>{room.description || "A quiet place to settle in and feel at home."}</p>
      <p className="booking-price">${Number(room.nightlyRate).toFixed(2)} <span>per night · 12% local tax applies</span></p>
      <div className="amenities">{room.amenities.map((amenity) => <span key={amenity}>{amenity}</span>)}</div>
    </section><form className="booking-form form-stack" onSubmit={submit}>
      <h2>Stay details</h2>
      <label>Check in<input type="date" min={localDate()} value={dates.checkIn} onChange={(event) => setDates({ ...dates, checkIn: event.target.value })} required /></label>
      <label>Check out<input type="date" min={dates.checkIn} value={dates.checkOut} onChange={(event) => setDates({ ...dates, checkOut: event.target.value })} required /></label>
      <label>Number of guests<input type="number" min="1" max={room.maxOccupancy} value={dates.guests} onChange={(event) => setDates({ ...dates, guests: event.target.value })} required /></label>
      <label>Anything we should know? <span className="optional">(optional)</span><textarea name="specialRequests" maxLength="1000" rows="3" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-dark" disabled={busy}>{busy ? "Confirming…" : "Confirm reservation"}</button>
      <small>No card details are collected in this demo. Payment is recorded by hotel staff.</small>
    </form></div>
  </main>;
}
