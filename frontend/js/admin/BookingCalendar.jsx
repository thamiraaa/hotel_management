import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

function dayKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthTitle(date) {
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export default function BookingCalendar() {
  const [bookings, setBookings] = useState([]);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(dayKey(new Date()));
  const [error, setError] = useState("");

  useEffect(() => {
    api("/bookings?limit=100&sort=check-in")
      .then((result) => setBookings(result.bookings || []))
      .catch((issue) => setError(issue.message));
  }, []);

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);

  function bookingsForDay(date) {
    const key = dayKey(date);
    return bookings.filter((booking) => {
      const checkIn = dayKey(booking.checkIn);
      const checkOut = dayKey(booking.checkOut);
      return key >= checkIn && key < checkOut && booking.status !== "Cancelled";
    });
  }

  const selectedBookings = bookingsForDay(new Date(`${selected}T12:00:00`));

  return (
    <div className="management-page">
      <AdminPageHeader title="Booking calendar" subtitle="A date-based view of arrivals, stays and departures." />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}

      <div className="calendar-layout">
        <AdminCard noPadding>
          <div className="calendar-toolbar">
            <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
            <strong>{monthTitle(month)}</strong>
            <button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
          </div>
          <div className="calendar-weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}</div>
          <div className="calendar-grid">
            {days.map((date) => {
              const key = dayKey(date);
              const dayBookings = bookingsForDay(date);
              return (
                <button
                  type="button"
                  key={key}
                  className={`${date.getMonth() !== month.getMonth() ? "muted-day" : ""} ${selected === key ? "selected" : ""}`}
                  onClick={() => setSelected(key)}
                >
                  <span>{date.getDate()}</span>
                  {dayBookings.slice(0, 2).map((booking) => (
                    <small key={booking._id}>{booking.room?.roomNumber || "Room"} · {booking.customer?.name?.split(" ")[0] || "Guest"}</small>
                  ))}
                  {dayBookings.length > 2 && <em>+{dayBookings.length - 2} more</em>}
                </button>
              );
            })}
          </div>
        </AdminCard>

        <AdminCard title={`Bookings · ${new Date(`${selected}T12:00:00`).toLocaleDateString("en-IN", { dateStyle: "long" })}`}>
          {selectedBookings.length ? (
            <div className="calendar-day-list">
              {selectedBookings.map((booking) => (
                <article key={booking._id}>
                  <div><strong>{booking.customer?.name || "Guest"}</strong><small>Room {booking.room?.roomNumber || "—"} · {booking.bookingRef}</small></div>
                  <AdminStatusBadge status={booking.status} />
                </article>
              ))}
            </div>
          ) : <p className="management-empty-copy">No active reservations for this date.</p>}
        </AdminCard>
      </div>
    </div>
  );
}
