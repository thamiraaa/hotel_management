import { useEffect, useMemo, useState } from "react";
import { LogIn, LogOut } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

function localKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function CheckInOut({ canManage = false }) {
  const [bookings, setBookings] = useState([]);
  const [view, setView] = useState("arrivals");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const result = await api("/bookings?limit=100&sort=check-in");
      setBookings(result.bookings || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  const today = localKey(new Date());
  const arrivals = useMemo(() => bookings.filter((booking) => booking.status === "Confirmed" && localKey(booking.checkIn) === today), [bookings, today]);
  const departures = useMemo(() => bookings.filter((booking) => booking.status === "Checked-In" && localKey(booking.checkOut) === today), [bookings, today]);
  const visible = view === "arrivals" ? arrivals : departures;

  async function updateStatus(booking, status) {
    setError("");
    setMessage("");
    try {
      await api(`/bookings/${booking._id}/status`, { method: "PATCH", body: { status } });
      setMessage(`${booking.bookingRef} moved to ${status}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Check-in & check-out" subtitle="Today’s arrivals and departures at a glance." />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}
      <div className="management-status-tabs">
        <button type="button" className={view === "arrivals" ? "active" : ""} onClick={() => setView("arrivals")}><LogIn size={14} /> Arrivals ({arrivals.length})</button>
        <button type="button" className={view === "departures" ? "active" : ""} onClick={() => setView("departures")}><LogOut size={14} /> Departures ({departures.length})</button>
      </div>
      <AdminCard noPadding>
        {visible.length === 0 ? (
          <AdminEmptyState title={`No ${view} today`} description="The front desk has no matching stays for today." />
        ) : (
          <div className="checkin-list">
            {visible.map((booking) => (
              <article key={booking._id}>
                <span className="management-room-icon">{booking.room?.roomNumber || "—"}</span>
                <div><strong>{booking.customer?.name || "Guest"}</strong><small>{booking.bookingRef} · {booking.room?.category || "Room"}</small></div>
                <div><strong>{view === "arrivals" ? "Check-in" : "Check-out"}</strong><small>{new Date(view === "arrivals" ? booking.checkIn : booking.checkOut).toLocaleDateString("en-IN")}</small></div>
                <AdminStatusBadge status={booking.status} />
                {canManage && (
                  <button type="button" onClick={() => updateStatus(booking, view === "arrivals" ? "Checked-In" : "Checked-Out")}>
                    {view === "arrivals" ? "Complete check-in" : "Complete check-out"}
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
