import { useCallback, useEffect, useMemo, useState } from "react";
import { CreditCard, Plus } from "lucide-react";
import { z } from "zod";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

const paymentSchema = z.object({
  bookingId: z.string().min(1),
  amount: z.coerce.number().positive().max(1000000),
  method: z.enum(["Cash", "Bank Transfer", "Credit Card", "Debit Card", "Online Wallet"]),
  note: z.string().trim().max(500),
});

export default function PaymentsDashboard({ canRefund = false }) {
  const [payments, setPayments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [status, setStatus] = useState("All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [paymentResult, bookingResult] = await Promise.all([
        api(status === "All" ? "/payments" : `/payments?status=${status}`),
        api("/bookings?limit=100"),
      ]);
      setPayments(paymentResult.payments || []);
      setBookings(bookingResult.bookings || []);
    } catch (issue) {
      setError(issue.message);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const unpaidBookings = useMemo(
    () => bookings.filter((booking) => booking.status !== "Cancelled" && booking.amountPaid < booking.totalAmount),
    [bookings],
  );

  async function recordPayment(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const parsed = paymentSchema.safeParse({
      bookingId: form.elements.namedItem("bookingId").value,
      amount: form.elements.namedItem("amount").value,
      method: form.elements.namedItem("method").value,
      note: form.elements.namedItem("note").value,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check payment details.");
      return;
    }
    setBusy(true);
    try {
      await api("/payments", { method: "POST", body: parsed.data });
      setMessage("Payment recorded successfully.");
      form.reset();
      await load();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  async function refundPayment(payment) {
    const reason = window.prompt(`Refund reason for ${payment._id}?`);
    if (!reason || reason.trim().length < 2) return;
    setError("");
    setMessage("");
    try {
      await api(`/payments/${payment._id}/refund`, { method: "POST", body: { reason: reason.trim() } });
      setMessage("Payment refunded.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Payments" subtitle="Record ledger payments and review transaction status." action={<span className="admin-section-label"><CreditCard size={14} /> LEDGER</span>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}

      <div className="payment-layout">
        <AdminCard title="Record a payment">
          <form className="management-form" onSubmit={recordPayment}>
            <label>Booking<select name="bookingId" required>
              <option value="">Select a booking</option>
              {unpaidBookings.map((booking) => (
                <option key={booking._id} value={booking._id}>
                  {booking.bookingRef} · {booking.customer?.name || "Guest"} · Rs. {(booking.totalAmount - booking.amountPaid).toLocaleString("en-IN")} due
                </option>
              ))}
            </select></label>
            <label>Amount<input name="amount" type="number" min="0.01" step="0.01" required /></label>
            <label>Method<select name="method">{["Cash", "Bank Transfer", "Credit Card", "Debit Card", "Online Wallet"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Note<textarea name="note" maxLength={500} rows={3} /></label>
            <button className="admin-primary-button" type="submit" disabled={busy}><Plus size={15} /> {busy ? "Recording…" : "Record payment"}</button>
          </form>
        </AdminCard>

        <AdminCard title="Payment ledger" noPadding>
          <div className="management-status-tabs">
            {["All", "Completed", "Refunded", "Pending"].map((item) => (
              <button type="button" key={item} className={status === item ? "active" : ""} onClick={() => setStatus(item)}>{item}</button>
            ))}
          </div>
          {payments.length === 0 ? (
            <AdminEmptyState title="No payments found" description="Recorded ledger payments will appear here." />
          ) : (
            <div className="management-table">
              <table>
                <thead><tr><th>Booking</th><th>Guest</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th>{canRefund && <th>Action</th>}</tr></thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment._id}>
                      <td><strong>{payment.booking?.bookingRef || "—"}</strong><small>Room {payment.booking?.room?.roomNumber || "—"}</small></td>
                      <td>{payment.booking?.customer?.name || "Guest"}</td>
                      <td><strong>Rs. {Number(payment.amount).toLocaleString("en-IN")}</strong></td>
                      <td>{payment.method}</td>
                      <td><AdminStatusBadge status={payment.status} /></td>
                      <td>{new Date(payment.createdAt).toLocaleDateString("en-IN")}</td>
                      {canRefund && <td>{payment.status === "Completed" && <button className="management-refund" type="button" onClick={() => refundPayment(payment)}>Refund</button>}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
