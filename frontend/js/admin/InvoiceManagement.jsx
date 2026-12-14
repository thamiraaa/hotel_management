import { useEffect, useState } from "react";
import { FileText, Printer } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

export default function InvoiceManagement() {
  const [invoices, setInvoices] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/invoices")
      .then((result) => setInvoices(result.invoices || []))
      .catch((issue) => setError(issue.message));
  }, []);

  return (
    <div className="management-page invoice-page">
      <AdminPageHeader title="Invoices" subtitle="Review invoice totals, payment balances and due dates." action={<button className="admin-primary-button" type="button" onClick={() => window.print()}><Printer size={15} /> Print</button>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      <AdminCard noPadding>
        {invoices.length === 0 ? <AdminEmptyState title="No invoices" description="Invoices are created automatically with reservations." /> : (
          <div className="management-table">
            <table>
              <thead><tr><th>Invoice</th><th>Guest</th><th>Room</th><th>Stay</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice._id}>
                    <td><strong>{invoice.invoiceNumber}</strong><small><FileText size={11} /> {invoice.booking?.bookingRef || "Booking"}</small></td>
                    <td><strong>{invoice.customer?.name || "Guest"}</strong><small>{invoice.customer?.email || ""}</small></td>
                    <td>{invoice.booking?.room?.roomNumber || "—"}<small>{invoice.booking?.room?.category || ""}</small></td>
                    <td>{new Date(invoice.booking?.checkIn).toLocaleDateString("en-IN")}<small>to {new Date(invoice.booking?.checkOut).toLocaleDateString("en-IN")}</small></td>
                    <td><strong>Rs. {Number(invoice.totalAmount).toLocaleString("en-IN")}</strong></td>
                    <td>Rs. {Number(invoice.amountPaid).toLocaleString("en-IN")}</td>
                    <td>Rs. {Number(invoice.balanceDue).toLocaleString("en-IN")}</td>
                    <td><AdminStatusBadge status={invoice.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
