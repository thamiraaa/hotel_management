import { useEffect, useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

function money(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function CustomerManagement() {
  const [customers, setCustomers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const [customerResult, bookingResult] = await Promise.all([
        api("/admin/customers"),
        api("/bookings?limit=100"),
      ]);
      setCustomers(customerResult.customers || []);
      setBookings(bookingResult.bookings || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  const rows = useMemo(() => customers.map((customer) => {
    const ownBookings = bookings.filter((booking) => String(booking.customer?._id || booking.customer) === String(customer._id));
    return {
      ...customer,
      bookingCount: ownBookings.length,
      totalSpent: ownBookings.reduce((sum, booking) => sum + Number(booking.amountPaid || 0), 0),
      latestBooking: ownBookings[0],
    };
  }).filter((customer) => {
    const matchesStatus = status === "All" || (status === "Active" ? customer.isActive : !customer.isActive);
    const haystack = `${customer.name} ${customer.email} ${customer.phone || ""}`.toLowerCase();
    return matchesStatus && haystack.includes(search.trim().toLowerCase());
  }), [customers, bookings, search, status]);

  async function toggleCustomer(customer) {
    setError("");
    setMessage("");
    try {
      await api(`/admin/users/${customer._id}/active`, {
        method: "PATCH",
        body: { isActive: !customer.isActive },
      });
      setMessage(`${customer.name} is now ${customer.isActive ? "inactive" : "active"}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Customer management" subtitle="Profiles, booking history and account status." action={<span className="admin-section-label"><Users size={14} /> GUEST DIRECTORY</span>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}

      <AdminCard noPadding>
        <div className="management-toolbar">
          <label className="management-search"><Search size={16} /><span className="sr-only">Search customers</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email or phone" /></label>
          <label className="management-select"><span className="sr-only">Customer status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option><option>Active</option><option>Inactive</option></select></label>
        </div>
        {rows.length === 0 ? (
          <AdminEmptyState title="No customers found" description="Try changing the search or account status." />
        ) : (
          <div className="management-table">
            <table>
              <thead><tr><th>Customer</th><th>Contact</th><th>Bookings</th><th>Total paid</th><th>Latest stay</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {rows.map((customer) => (
                  <tr key={customer._id}>
                    <td><strong>{customer.name}</strong><small>Joined {new Date(customer.createdAt).toLocaleDateString("en-IN")}</small></td>
                    <td><strong>{customer.email}</strong><small>{customer.phone || "No phone"}</small></td>
                    <td>{customer.bookingCount}</td>
                    <td><strong>{money(customer.totalSpent)}</strong></td>
                    <td>{customer.latestBooking ? `${customer.latestBooking.room?.roomNumber || "Room"} · ${customer.latestBooking.status}` : "No stays"}</td>
                    <td><AdminStatusBadge status={customer.isActive ? "Active" : "Inactive"} /></td>
                    <td><div className="management-actions"><button type="button" onClick={() => setSelected(customer)}>View</button><button className="danger" type="button" onClick={() => toggleCustomer(customer)}>{customer.isActive ? "Deactivate" : "Activate"}</button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {selected && (
        <section className="management-details">
          <div><strong>{selected.name}</strong><button type="button" onClick={() => setSelected(null)}>Close</button></div>
          <dl>
            <dt>Email</dt><dd>{selected.email}</dd>
            <dt>Phone</dt><dd>{selected.phone || "Not provided"}</dd>
            <dt>Bookings</dt><dd>{selected.bookingCount}</dd>
            <dt>Total paid</dt><dd>{money(selected.totalSpent)}</dd>
            <dt>Account</dt><dd>{selected.isActive ? "Active" : "Inactive"}</dd>
          </dl>
        </section>
      )}
    </div>
  );
}
