import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { api, localDate } from "../api.js";
import { bookingSchema } from "../schemas.js";
import { CurrencyContext, formatCurrency } from "../currencyContext.js";

export default function BookingPage() {
  const currency = useContext(CurrencyContext);
  const { roomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [room, setRoom] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [serverError, setServerError] = useState("");
  const initialDates = location.state?.dates || {
    checkIn: localDate(1),
    checkOut: localDate(2),
    adults: "1",
    guests: "1",
  };

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      roomId: roomId || "",
      checkIn: initialDates.checkIn || localDate(1),
      checkOut: initialDates.checkOut || localDate(2),
      guests: Number(initialDates.guests || initialDates.adults || 1),
      specialRequests: "",
    },
  });

  useEffect(() => {
    if (!roomId) return;
    api(`/rooms/${encodeURIComponent(roomId)}`)
      .then(({ room: found }) => setRoom(found))
      .catch((issue) => setLoadError(issue.message));
  }, [roomId]);

  const checkIn = watch("checkIn");
  const checkOut = watch("checkOut");

  const estimate = useMemo(() => {
    if (!room || !checkIn || !checkOut || checkOut <= checkIn) return null;
    const nights = Math.round((new Date(`${checkOut}T00:00:00Z`) - new Date(`${checkIn}T00:00:00Z`)) / 86400000);
    if (nights <= 0) return null;
    const subtotal = nights * room.nightlyRate;
    const tax = subtotal * 0.12;
    return { nights, subtotal, tax, total: subtotal + tax };
  }, [room, checkIn, checkOut]);

  async function onSubmit(values) {
    setServerError("");
    try {
      await api("/bookings", { method: "POST", body: values });
      navigate("/customer-dashboard", { replace: true });
    } catch (issue) {
      setServerError(issue.message);
    }
  }

  if (!roomId) return <main className="page"><h1>Choose a room to book</h1><Link to="/rooms">Browse rooms</Link></main>;
  if (!room) return <main className="page"><p>{loadError || "Loading your room…"}</p></main>;

  const displayError = serverError || Object.values(errors)[0]?.message;

  return (
    <main className="page booking-page">
      <Link to={`/rooms/${room._id}`} className="back-link">← Back to room details</Link>
      <div className="booking-layout">
        <section className="booking-summary">
          <p className="eyebrow">YOUR NEXT STAY</p>
          <h1>{room.category}<br /><em>Room {room.roomNumber}</em></h1>
          <p>{room.description || "A quiet place to settle in and feel at home."}</p>
          <p className="booking-price">{formatCurrency(room.nightlyRate, currency)} <span>per night · 12% local tax applies</span></p>
          <div className="amenities">{room.amenities.map((amenity) => <span key={amenity}>{amenity}</span>)}</div>
          {estimate && (
            <div className="mt-6 p-4 bg-white border border-[#e4e5e0] rounded-[4px] text-xs space-y-1.5 max-w-sm">
              <div className="flex justify-between text-[#52636d]">
                <span>{estimate.nights} night{estimate.nights === 1 ? "" : "s"} × {formatCurrency(room.nightlyRate, currency)}</span>
                <span>{formatCurrency(estimate.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-[#52636d]">
                <span>Local hospitality tax (12%)</span>
                <span>{formatCurrency(estimate.tax, currency)}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#173446] border-t border-[#eee] pt-2">
                <span>Estimated total (server-verified)</span>
                <span>{formatCurrency(estimate.total, currency)}</span>
              </div>
            </div>
          )}
        </section>

        <form className="booking-form form-stack" onSubmit={handleSubmit(onSubmit)} noValidate>
          <input type="hidden" {...register("roomId")} />
          <h2>Stay details</h2>
          <label>
            Check in
            <input type="date" min={localDate()} {...register("checkIn")} />
          </label>
          <label>
            Check out
            <input type="date" min={checkIn || localDate(1)} {...register("checkOut")} />
          </label>
          <label>
            Number of guests <span className="optional">(max {room.maxOccupancy})</span>
            <input type="number" min={1} max={room.maxOccupancy} {...register("guests", { valueAsNumber: true })} />
          </label>
          <label>
            Anything we should know? <span className="optional">(optional)</span>
            <textarea maxLength={1000} rows={3} {...register("specialRequests")} />
          </label>
          {displayError && <p className="form-error" role="alert">{displayError}</p>}
          <button className="button button-dark" disabled={isSubmitting}>
            {isSubmitting ? "Confirming…" : "Confirm reservation"}
          </button>
          <small>No card details are collected in this demo. Final pricing is calculated on the server and payment is recorded by hotel staff.</small>
        </form>
      </div>
    </main>
  );
}
