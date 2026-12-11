import { useCallback } from "react";
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useHotelSocket } from "../useHotelSocket.js";
import { useAuth } from "../useAuth.js";
import ChangePasswordForm from "../components/ChangePasswordForm.jsx";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [staff, setStaff] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [editingRoom, setEditingRoom] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const isAdmin = user?.role === "Admin";

  const load = useCallback(async () => {
    try {
      const [dashboard, inventory] = await Promise.all([
        api("/operations/dashboard"), api("/rooms"),
      ]);
      setData(dashboard);
      setRooms(inventory.rooms);
      if (user?.role === "Admin") {
        const [audit, roster, guestList] = await Promise.all([
          api("/admin/audit-logs"), api("/admin/staff"), api("/admin/customers"),
        ]);
        setLogs(audit.logs);
        setStaff(roster.staff);
        setCustomers(guestList.customers);
      }
      setError("");
    } catch (issue) {
      setError(issue.message);
    }
  }, [user?.role]);
  useEffect(() => { load(); }, [load]);
  useHotelSocket(load);

  async function addRoom(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    const form = event.currentTarget;
    try {
      const images = Array.from(form.elements.namedItem("images").files);
      const imageUrls = await Promise.all(images.map(async (image) => {
        const upload = new FormData();
        upload.append("image", image);
        return (await api("/uploads/room-image", { method: "POST", body: upload })).imageUrl;
      }));
      await api("/rooms", { method: "POST", body: {
        roomNumber: form.elements.namedItem("roomNumber").value,
        category: form.elements.namedItem("category").value,
        nightlyRate: Number(form.elements.namedItem("nightlyRate").value),
        maxOccupancy: Number(form.elements.namedItem("maxOccupancy").value),
        imageUrl: imageUrls[0] || "",
        imageUrls,
      } });
      form.reset();
      setMessage("Room added.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function saveRoom(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = (name) => form.elements.namedItem(name).value;
    try {
      await api(`/rooms/${editingRoom._id}`, { method: "PATCH", body: {
        roomNumber: value("roomNumber"),
        category: value("category"),
        description: value("description"),
        nightlyRate: Number(value("nightlyRate")),
        maxOccupancy: Number(value("maxOccupancy")),
        status: value("status"),
        amenities: editingRoom.amenities || [],
        imageUrl: editingRoom.imageUrl || "",
        imageUrls: editingRoom.imageUrls || [],
      } });
      setEditingRoom(null);
      setMessage("Room updated.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function deleteRoom(room) {
    if (!window.confirm(`Delete room ${room.roomNumber}?`)) return;
    try {
      await api(`/rooms/${room._id}`, { method: "DELETE" });
      setMessage("Room deleted.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function addStaff(event) {
    event.preventDefault();
    setError("");
    const form = event.currentTarget;
    const value = (name) => form.elements.namedItem(name).value;
    try {
      await api("/admin/staff", { method: "POST", body: {
        name: value("name"), email: value("email"), phone: value("phone"),
        password: value("password"), employeeCode: value("employeeCode"),
        department: value("department"), position: value("position"),
        shift: value("shift"), salary: Number(value("salary")), hireDate: value("hireDate"),
      } });
      form.reset();
      setMessage("Staff login created.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function toggleStaff(profile) {
    try {
      await api(`/admin/staff/${profile._id}/active`, { method: "PATCH", body: { isActive: !profile.isActive } });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function toggleCustomer(customer) {
    try {
      await api(`/admin/users/${customer._id}/active`, {
        method: "PATCH", body: { isActive: !customer.isActive },
      });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function recordPayment(event, bookingId) {
    event.preventDefault();
    const form = event.currentTarget;
    const value = (name) => form.elements.namedItem(name).value;
    try {
      await api("/payments", { method: "POST", body: {
        bookingId, amount: Number(value("amount")), method: value("method"), note: value("note"),
      } });
      setMessage("Payment ledger updated.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function changeStatus(id, status) {
    try {
      await api(`/bookings/${id}/status`, { method: "PATCH", body: { status } });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function cancelBooking(id) {
    if (!window.confirm("Cancel this reservation?")) return;
    try {
      await api(`/bookings/${id}/cancel`, { method: "POST", body: {} });
      setMessage("Reservation cancelled.");
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return <main className="page dashboard admin-dashboard">
    <div className="dashboard-heading"><div><p className="eyebrow">HOTEL EASE · OPERATIONS</p><h1>Good morning{user?.name ? `, ${user.name.split(" ")[0]}` : ""}. Here’s the picture.</h1></div><span className="live-tag"><i /> LIVE OVERVIEW</span></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="success-message" role="status">{message}</p>}
    {data && <div className="stat-grid">
      <article className="stat-card"><span>Active reservations</span><strong>{data.stats.activeBookings}</strong><small>Confirmed and in-house</small></article>
      <article className="stat-card"><span>Room inventory</span><strong>{data.stats.rooms}</strong><small>Across all categories</small></article>
      <article className="stat-card"><span>Current occupancy</span><strong>{data.stats.occupancyRate}%</strong><small>{data.stats.occupiedRooms} rooms occupied</small></article>
      <article className="stat-card"><span>Guest accounts</span><strong>{data.stats.customers}</strong><small>Active customer profiles</small></article>
      <article className="stat-card"><span>Recorded payments</span><strong>${Number(data.stats.revenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong><small>Ledger total · not processor-settled</small></article>
      <article className="stat-card"><span>Bookings this week</span><strong>{data.stats.weekBookings}</strong><small>Created in the last seven days</small></article>
    </div>}
    <section className="panel"><div className="panel-heading"><div><p className="eyebrow">FRONT DESK</p><h2>Latest reservations</h2></div></div>
      {!data?.recentBookings?.length ? <p className="empty-state">No reservations have been made yet.</p> :
        <div className="table-wrap"><table><thead><tr><th>Guest</th><th>Room</th><th>Stay</th><th>Ref</th><th>Status</th><th>Action</th><th>Payment ledger</th></tr></thead>
          <tbody>{data.recentBookings.map((booking) => <tr key={booking._id}><td>{booking.customer?.name || "Guest"}</td><td>{booking.room?.roomNumber || "—"}</td><td>{new Date(booking.checkIn).toLocaleDateString()} – {new Date(booking.checkOut).toLocaleDateString()}</td><td>{booking.bookingRef}</td><td><span className="status">{booking.status}</span></td><td>{booking.status === "Confirmed" && <><button className="text-button" onClick={() => changeStatus(booking._id, "Checked-In")}>Check in</button><button className="text-button" onClick={() => cancelBooking(booking._id)}>Cancel</button></>}{booking.status === "Checked-In" && <button className="text-button" onClick={() => changeStatus(booking._id, "Checked-Out")}>Check out</button>}</td><td>{booking.amountPaid < booking.totalAmount && booking.status !== "Cancelled" && <form className="payment-inline" onSubmit={(event) => recordPayment(event, booking._id)}><input name="amount" aria-label="Payment amount" type="number" min="0.01" max={booking.totalAmount - booking.amountPaid} step="0.01" placeholder="Amount" required /><select name="method" aria-label="Payment method"><option>Cash</option><option>Bank Transfer</option><option>Credit Card</option><option>Debit Card</option><option>Online Wallet</option></select><input name="note" type="hidden" value="" readOnly /><button className="text-button">Record</button></form>}</td></tr>)}</tbody></table></div>}
    </section>
    <div className="admin-lower">
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">INVENTORY</p><h2>Add a room</h2></div></div>
        <form className="form-stack" onSubmit={addRoom}><label>Room number<input name="roomNumber" required maxLength="20" /></label><label>Category<input name="category" required maxLength="60" placeholder="e.g. Garden Suite" /></label><div className="inline-fields"><label>Nightly rate<input name="nightlyRate" type="number" min="0.01" step="0.01" required /></label><label>Max guests<input name="maxOccupancy" type="number" min="1" max="12" defaultValue="2" required /></label></div><label>Room photos <span className="optional">(up to 7, Cloudinary required)</span><input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple /></label><button className="button button-dark">Add room</button></form>
        <div className="inventory-list">{rooms.map((room) => <div key={room._id}><span><strong>{room.roomNumber}</strong> · {room.category}<small className="block-small">{room.status}</small></span><span className="room-actions"><button className="text-button" onClick={() => setEditingRoom(room)}>Edit</button>{isAdmin && <button className="text-button" onClick={() => deleteRoom(room)}>Delete</button>}</span></div>)}</div>
        {editingRoom && <form className="form-stack room-edit-form" onSubmit={saveRoom}><h3>Edit room {editingRoom.roomNumber}</h3>
          <label>Room number<input name="roomNumber" defaultValue={editingRoom.roomNumber} required maxLength="20" /></label>
          <label>Category<input name="category" defaultValue={editingRoom.category} required maxLength="60" /></label>
          <label>Description<textarea name="description" defaultValue={editingRoom.description} maxLength="2000" rows="3" /></label>
          <div className="inline-fields"><label>Nightly rate<input name="nightlyRate" type="number" min="0.01" step="0.01" defaultValue={editingRoom.nightlyRate} required /></label><label>Max guests<input name="maxOccupancy" type="number" min="1" max="12" defaultValue={editingRoom.maxOccupancy} required /></label></div>
          <label>Room status<select name="status" defaultValue={editingRoom.status}>{["Available", "Occupied", "Cleaning", "Maintenance"].map((status) => <option key={status}>{status}</option>)}</select></label>
          <div className="room-actions"><button className="button button-dark">Save room</button><button type="button" className="text-button" onClick={() => setEditingRoom(null)}>Cancel</button></div>
        </form>}
      </section>
      {isAdmin && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">TEAM ACCESS</p><h2>Create a staff account</h2></div></div>
        <form className="form-stack" onSubmit={addStaff}><label>Full name<input name="name" required minLength="2" maxLength="100" /></label><label>Email<input name="email" type="email" required maxLength="254" /></label><label>Phone<input name="phone" maxLength="30" /></label><label>Temporary password<input name="password" type="password" required minLength="12" maxLength="72" /><small>12+ characters with uppercase, lowercase, a number, and a symbol.</small></label><div className="inline-fields"><label>Employee code<input name="employeeCode" required maxLength="24" /></label><label>Hire date<input name="hireDate" type="date" required /></label></div><div className="inline-fields"><label>Department<select name="department">{["Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Shift<select name="shift"><option>Morning</option><option>Afternoon</option><option>Night</option></select></label></div><div className="inline-fields"><label>Position<input name="position" required maxLength="80" /></label><label>Salary<input name="salary" type="number" min="0" max="10000000" step="0.01" required /></label></div><button className="button button-dark">Create staff login</button></form>
        <div className="inventory-list">{staff.map((profile) => <div key={profile._id}><span><strong>{profile.user?.name}</strong> · {profile.employeeCode}<small className="block-small">{profile.department} · {profile.position}</small></span><button className="text-button" onClick={() => toggleStaff(profile)}>{profile.isActive ? "Deactivate" : "Activate"}</button></div>)}</div>
      </section>}
      {isAdmin && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">ACCOUNTABILITY</p><h2>Recent activity</h2></div></div>
        <div className="activity-list">{logs.slice(0, 8).map((log) => <div key={log._id}><i /><span><strong>{log.action.replaceAll(".", " ")}</strong><small>{log.actor?.name || "System"} · {new Date(log.createdAt).toLocaleString()}</small></span></div>)}</div>
      </section>}
      {isAdmin && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">GUEST ACCOUNTS</p><h2>User management</h2></div></div>
        <div className="inventory-list">{customers.map((customer) => <div key={customer._id}><span><strong>{customer.name}</strong> · {customer.email}<small className="block-small">{customer.phone || "No phone"} · {customer.isActive ? "Active" : "Inactive"}</small></span><button className="text-button" onClick={() => toggleCustomer(customer)}>{customer.isActive ? "Deactivate" : "Activate"}</button></div>)}</div>
      </section>}
      {isAdmin && <section className="panel"><div className="panel-heading"><div><p className="eyebrow">SETTINGS</p><h2>Hotel and security settings</h2></div></div>
        <p className="muted">Hotel identity and integrations are managed through the private environment configuration. Never put API keys in frontend code. Use HTTPS and set the exact frontend origin before deployment.</p>
        <p className="muted">Payments are ledger entries only; this project does not process card details.</p>
        <ChangePasswordForm />
      </section>}
    </div>
  </main>;
}
