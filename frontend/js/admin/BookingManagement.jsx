import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

const statuses = ["All", "Confirmed", "Checked-In", "Checked-Out", "Cancelled"];

function dateLabel(value) {
  return value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export default function BookingManagement({ canManage = false }) {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page: String(page), limit: "10", sort });
      if (status !== "All") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      const result = await api(`/bookings?${params}`);
      setBookings(result.bookings || []);
      setPagination(result.pagination || { page: 1, pages: 1, total: result.bookings?.length || 0 });
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, sort, status]);

  useEffect(() => {
    const timer = window.setTimeout(load, 220);
    return () => window.clearTimeout(timer);
  }, [load]);

  const visiblePageLabel = useMemo(
    () => pagination.total ? `Page ${pagination.page} of ${pagination.pages} · ${pagination.total} bookings` : "No bookings",
    [pagination],
  );

  async function updateStatus(booking, nextStatus) {
    setMessage("");
    setError("");
    try {
      await api(`/bookings/${booking._id}/status`, { method: "PATCH", body: { status: nextStatus } });
      setMessage(`${booking.bookingRef} moved to ${nextStatus}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function cancelBooking(booking) {
    if (!window.confirm(`Cancel reservation ${booking.bookingRef}?`)) return;
    setMessage("");
    setError("");
    try {
      await api(`/bookings/${booking._id}/cancel`, { method: "POST", body: {} });
      setMessage(`${booking.bookingRef} cancelled.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader
        title="Booking management"
        subtitle="Search, filter and manage every reservation."
        action={<span className="admin-section-label"><CalendarDays size={14} /> FRONT DESK</span>}
      />

      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}

      <AdminCard noPadding>
        <div className="management-toolbar">
          <label className="management-search">
            <Search size={16} />
            <span className="sr-only">Search bookings</span>
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search guest, room or booking reference" />
          </label>
          <label className="management-select">
            <SlidersHorizontal size={15} />
            <span className="sr-only">Sort bookings</span>
            <select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="check-in">Check-in date</option>
              <option value="amount">Highest amount</option>
            </select>
          </label>
        </div>

        <div className="management-status-tabs" aria-label="Booking status filters">
          {statuses.map((item) => (
            <button key={item} type="button" className={status === item ? "active" : ""} onClick={() => { setStatus(item); setPage(1); }}>{item}</button>
          ))}
        </div>

        {loading ? (
          <div className="management-loading admin-skeleton" aria-label="Loading bookings" />
        ) : bookings.length === 0 ? (
          <AdminEmptyState title="No bookings found" description="Try changing the search or status filter." />
        ) : (
          <div className="management-table">
            <table>
              <thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Stay</th><th>Total</th><th>Payment</th><th>Status</th>{canManage && <th>Actions</th>}</tr></thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking._id}>
                    <td><strong>{booking.bookingRef}</strong><small>{dateLabel(booking.createdAt)}</small></td>
                    <td><strong>{booking.customer?.name || "Guest"}</strong><small>{booking.customer?.email || ""}</small></td>
                    <td><strong>{booking.room?.roomNumber || "—"}</strong><small>{booking.room?.category || ""}</small></td>
                    <td>{dateLabel(booking.checkIn)}<small>to {dateLabel(booking.checkOut)}</small></td>
                    <td><strong>Rs. {Number(booking.totalAmount || 0).toLocaleString("en-IN")}</strong><small>{booking.guests} guest{booking.guests === 1 ? "" : "s"}</small></td>
                    <td><AdminStatusBadge status={booking.amountPaid >= booking.totalAmount ? "Paid" : booking.amountPaid > 0 ? "Pending" : "Unpaid"} /></td>
                    <td><AdminStatusBadge status={booking.status} /></td>
                    {canManage && (
                      <td>
                        <div className="management-actions">
                          <button type="button" onClick={() => setSelectedBooking(booking)}>View</button>
                          {booking.status === "Confirmed" && <button type="button" onClick={() => updateStatus(booking, "Checked-In")}>Check in</button>}
                          {booking.status === "Checked-In" && <button type="button" onClick={() => updateStatus(booking, "Checked-Out")}>Check out</button>}
                          {["Confirmed", "Checked-In"].includes(booking.status) && <button className="danger" type="button" onClick={() => cancelBooking(booking)}>Cancel</button>}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="management-pagination">
          <span>{visiblePageLabel}</span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <button type="button" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        </div>
      </AdminCard>

      {selectedBooking && (
        <section className="management-details" aria-label="Booking details">
          <div><strong>{selectedBooking.bookingRef}</strong><button type="button" onClick={() => setSelectedBooking(null)}>Close</button></div>
          <dl>
            <dt>Guest</dt><dd>{selectedBooking.customer?.name || "Guest"} · {selectedBooking.customer?.email || ""}</dd>
            <dt>Room</dt><dd>{selectedBooking.room?.roomNumber || "—"} · {selectedBooking.room?.category || ""}</dd>
            <dt>Dates</dt><dd>{dateLabel(selectedBooking.checkIn)} to {dateLabel(selectedBooking.checkOut)}</dd>
            <dt>Guests</dt><dd>{selectedBooking.guests}</dd>
            <dt>Amount</dt><dd>Rs. {Number(selectedBooking.totalAmount || 0).toLocaleString("en-IN")}</dd>
            <dt>Special requests</dt><dd>{selectedBooking.specialRequests || "None"}</dd>
          </dl>
        </section>
      )}
    </div>
  );
}
