import { useCallback, useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Download, FileText, Sparkles } from "lucide-react";
import { api, getApiOrigin } from "../api.js";
import { useAuth } from "../useAuth.js";
import { useHotelSocket } from "../useHotelSocket.js";
import { reviewSchema } from "../schemas.js";
import ChangePasswordForm from "../components/ChangePasswordForm.jsx";
import { TabsList, TabsTrigger } from "../components/ui/Tabs.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import { Dialog } from "../components/ui/Dialog.jsx";

function formatDate(date) {
  return new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [stayTab, setStayTab] = useState("upcoming");
  const [error, setError] = useState("");
  const [liveNotice, setLiveNotice] = useState("");
  const [assistantQuestion, setAssistantQuestion] = useState("");
  const [assistantAnswer, setAssistantAnswer] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [invoice, setInvoice] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api("/bookings");
      setBookings(data.bookings);
      setError("");
    } catch (issue) {
      setError(issue.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSocketUpdate = useCallback((payload) => {
    if (payload?.status) {
      setLiveNotice(`Booking ${payload.bookingRef || ""} updated to ${payload.status}.`);
    }
    load();
  }, [load]);

  useHotelSocket(handleSocketUpdate);

  const upcomingBookings = useMemo(
    () => bookings.filter((booking) => ["Confirmed", "Checked-In"].includes(booking.status)),
    [bookings],
  );
  const pastBookings = useMemo(
    () => bookings.filter((booking) => ["Checked-Out", "Cancelled"].includes(booking.status)),
    [bookings],
  );
  const visibleBookings = stayTab === "upcoming" ? upcomingBookings : stayTab === "past" ? pastBookings : bookings;

  async function cancelBooking(id) {
    if (!window.confirm("Cancel this reservation?")) return;
    try {
      await api(`/bookings/${id}/cancel`, { method: "POST", body: {} });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function openInvoice(bookingId) {
    try {
      const data = await api(`/invoices/${encodeURIComponent(bookingId)}`);
      setInvoice(data.invoice);
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function askAssistant(event) {
    event.preventDefault();
    setAssistantAnswer("Thinking…");
    try {
      const { answer } = await api("/ai", { method: "POST", body: { question: assistantQuestion } });
      setAssistantAnswer(answer);
    } catch (issue) {
      setAssistantAnswer(issue.message);
    }
  }

  async function submitReview(event, bookingId) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = (name) => form.elements.namedItem(name).value;
    setReviewMessage("");
    try {
      const parsed = reviewSchema.safeParse({
        bookingId,
        rating: Number(value("rating")),
        serviceRating: Number(value("serviceRating")),
        cleanlinessRating: Number(value("cleanlinessRating")),
        facilitiesRating: Number(value("facilitiesRating")),
        valueRating: Number(value("valueRating")),
        title: value("title"),
        comment: value("comment"),
      });
      if (!parsed.success) {
        setReviewMessage(parsed.error.issues[0].message);
        return;
      }
      await api("/reviews", { method: "POST", body: parsed.data });
      setReviewMessage("Thank you — your review has been received.");
      await load();
    } catch (issue) {
      setReviewMessage(issue.message);
    }
  }

  const exportUrl = `${getApiOrigin() === window.location.origin ? "" : getApiOrigin()}/api/reports/bookings.csv`;

  return (
    <main className="page dashboard">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">YOUR HOTEL EASE ACCOUNT</p>
          <h1>{user?.name ? `${user.name.split(" ")[0]}'s stays, all in one place.` : "Your stays, all in one place."}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a className="button button-outline" href={exportUrl}>
            <Download size={14} aria-hidden="true" /> Export CSV
          </a>
          <Link className="button button-dark" to="/rooms">Plan another stay</Link>
        </div>
      </div>

      {liveNotice && <p className="success-message mb-4" role="status">{liveNotice}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">RESERVATIONS</p>
            <h2>My Stays</h2>
          </div>
          <span className="count-pill">{bookings.length} total</span>
        </div>

        <TabsList>
          <TabsTrigger active={stayTab === "upcoming"} onClick={() => setStayTab("upcoming")}>
            Upcoming ({upcomingBookings.length})
          </TabsTrigger>
          <TabsTrigger active={stayTab === "past"} onClick={() => setStayTab("past")}>
            Past &amp; Cancelled ({pastBookings.length})
          </TabsTrigger>
          <TabsTrigger active={stayTab === "all"} onClick={() => setStayTab("all")}>
            All ({bookings.length})
          </TabsTrigger>
        </TabsList>

        {visibleBookings.length === 0 ? (
          <div className="empty-state">
            No stays in this view. <Link to="/rooms">Find a room</Link> for your next trip.
          </div>
        ) : (
          <div className="booking-list">
            {visibleBookings.map((booking) => (
              <article className="booking-row flex-wrap" key={booking._id}>
                <div className="booking-room-badge">H</div>
                <div className="booking-main">
                  <strong>{booking.room?.category || "Hotel stay"} · Room {booking.room?.roomNumber || "—"}</strong>
                  <span>{formatDate(booking.checkIn)} — {formatDate(booking.checkOut)} · {booking.guests} guest{booking.guests > 1 ? "s" : ""}</span>
                  <small>Ref {booking.bookingRef}</small>
                </div>
                <Badge
                  variant={
                    booking.status === "Confirmed" ? "success"
                      : booking.status === "Checked-In" ? "info"
                        : booking.status === "Cancelled" ? "danger"
                          : "default"
                  }
                >
                  {booking.status}
                </Badge>
                <strong className="booking-total">${Number(booking.totalAmount).toFixed(2)}</strong>
                <button type="button" className="text-button inline-flex items-center gap-1" onClick={() => openInvoice(booking._id)}>
                  <FileText size={12} aria-hidden="true" /> Invoice
                </button>
                {booking.status === "Confirmed" && (
                  <button type="button" className="text-button" onClick={() => cancelBooking(booking._id)}>Cancel</button>
                )}
                {booking.status === "Checked-Out" && !booking.hasReview && (
                  <form className="review-inline" onSubmit={(event) => submitReview(event, booking._id)}>
                    <label>Rate<select name="rating" defaultValue="5"><option value="5">5 — Wonderful</option><option value="4">4 — Great</option><option value="3">3 — Good</option><option value="2">2 — Fair</option><option value="1">1 — Poor</option></select></label>
                    <label>Service<select name="serviceRating" defaultValue="5">{[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score}</option>)}</select></label>
                    <label>Cleanliness<select name="cleanlinessRating" defaultValue="5">{[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score}</option>)}</select></label>
                    <label>Facilities<select name="facilitiesRating" defaultValue="5">{[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score}</option>)}</select></label>
                    <label>Value<select name="valueRating" defaultValue="5">{[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score}</option>)}</select></label>
                    <label>Review title<input name="title" minLength="2" maxLength="100" required /></label>
                    <label>Your review<input name="comment" minLength="5" maxLength="2000" required /></label>
                    <button className="text-button">Send review</button>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
        {reviewMessage && <p className="success-message" role="status">{reviewMessage}</p>}
      </section>

      <section className="assistant-panel">
        <div>
          <p className="eyebrow">HOTEL EASE CONCIERGE</p>
          <h2>A little help, whenever you need it.</h2>
          <p>Ask a question about hotel policies, check-in, or amenities. <Link className="underline text-[#173446]" to="/concierge">Open full concierge chat →</Link></p>
        </div>
        <form onSubmit={askAssistant}>
          <label className="sr-only" htmlFor="assistant-question">Ask the hotel assistant</label>
          <input
            id="assistant-question"
            value={assistantQuestion}
            onChange={(event) => setAssistantQuestion(event.target.value)}
            minLength="3"
            maxLength="1000"
            placeholder="Ask about amenities, check-in, and more"
            required
          />
          <button className="button button-dark">
            <Sparkles size={14} aria-hidden="true" /> Ask
          </button>
        </form>
        {assistantAnswer && <p className="assistant-answer">{assistantAnswer}</p>}
      </section>

      <section className="panel mt-6">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">ACCOUNT SECURITY</p>
            <h2>Change your password</h2>
          </div>
        </div>
        <ChangePasswordForm />
      </section>

      <Dialog open={Boolean(invoice)} onClose={() => setInvoice(null)} title={`Invoice ${invoice?.invoiceNumber || ""}`}>
        {invoice && (
          <div className="space-y-3 text-xs text-[#203443]">
            <p><strong>Room:</strong> {invoice.booking?.room?.category} · Room {invoice.booking?.room?.roomNumber}</p>
            <p><strong>Status:</strong> {invoice.status}</p>
            <p><strong>Subtotal:</strong> ${Number(invoice.subtotal).toFixed(2)}</p>
            <p><strong>Tax ({invoice.taxRate}%):</strong> ${Number(invoice.taxAmount).toFixed(2)}</p>
            <p><strong>Total:</strong> ${Number(invoice.totalAmount).toFixed(2)}</p>
            <p><strong>Amount Paid:</strong> ${Number(invoice.amountPaid).toFixed(2)}</p>
            <p><strong>Balance Due:</strong> ${Number(invoice.balanceDue).toFixed(2)}</p>
          </div>
        )}
      </Dialog>
    </main>
  );
}
