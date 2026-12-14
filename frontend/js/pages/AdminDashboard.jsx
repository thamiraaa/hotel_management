import { useCallback, useEffect, useState } from "react";
import { Bell, Download, Trash2 } from "lucide-react";
import { api, getApiOrigin } from "../api.js";
import { useHotelSocket } from "../useHotelSocket.js";
import { useAuth } from "../useAuth.js";
import { useLocation, useNavigate } from "react-router-dom";
import ChangePasswordForm from "../components/ChangePasswordForm.jsx";
import { TabsList, TabsTrigger } from "../components/ui/Tabs.jsx";
import { Badge } from "../components/ui/Badge.jsx";
import AdminLayout from "../admin/AdminLayout.jsx";
import AdminOverview from "../admin/AdminOverview.jsx";
import BookingManagement from "../admin/BookingManagement.jsx";
import RoomManagement from "../admin/RoomManagement.jsx";
import BookingCalendar from "../admin/BookingCalendar.jsx";
import CheckInOut from "../admin/CheckInOut.jsx";
import PaymentsDashboard from "../admin/PaymentsDashboard.jsx";
import CustomerManagement from "../admin/CustomerManagement.jsx";
import StaffManagement from "../admin/StaffManagement.jsx";
import HousekeepingDashboard from "../admin/HousekeepingDashboard.jsx";
import RevenueAnalytics from "../admin/RevenueAnalytics.jsx";
import NotificationCenter from "../admin/NotificationCenter.jsx";
import ReviewManagement from "../admin/ReviewManagement.jsx";
import RoomAvailability from "../admin/RoomAvailability.jsx";
import AdminAssistant from "../admin/AdminAssistant.jsx";
import ProfilePage from "../admin/ProfilePage.jsx";
import RoomTypes from "../admin/RoomTypes.jsx";
import OffersManagement from "../admin/OffersManagement.jsx";
import InvoiceManagement from "../admin/InvoiceManagement.jsx";

const TAB_ALIASES = {
  overview: "overview",
  bookings: "bookings",
  rooms: "rooms",
  users: "users",
  staff: "users",
  audit: "audit",
  "audit-logs": "audit",
  settings: "settings",
  "hotel-settings": "settings",
  checkins: "checkins",
  "check-in-out": "checkins",
  calendar: "calendar",
  payments: "payments",
  guests: "guests",
  housekeeping: "housekeeping",
  reports: "reports",
  notifications: "notifications",
  reviews: "reviews",
  "room-status": "room-status",
  maintenance: "maintenance",
  "ai-assistant": "ai-assistant",
  profile: "profile",
  "room-types": "room-types",
  offers: "offers",
  invoices: "invoices",
};
const TAB_ROUTE_PATHS = {
  overview: "/admin-dashboard",
  bookings: "/admin-dashboard/bookings",
  rooms: "/admin-dashboard/rooms",
  users: "/admin-dashboard/staff",
  audit: "/admin-dashboard/audit",
  settings: "/admin-dashboard/hotel-settings",
};

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [logs, setLogs] = useState([]);
  const [knowledgeSources, setKnowledgeSources] = useState([]);
  const [liveFeed, setLiveFeed] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const isAdmin = user?.role === "Admin";

  useEffect(() => {
    const queryTab = new URLSearchParams(location.search).get("tab");
    const routeTab = location.pathname.replace("/admin-dashboard", "").split("/").filter(Boolean)[0] || "overview";
    const tab = queryTab || routeTab;
    setActiveTab(TAB_ALIASES[tab] || tab);
  }, [location.pathname, location.search]);

  function openTab(tab) {
    navigate(TAB_ROUTE_PATHS[tab] || `/admin-dashboard/${tab}`);
  }

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const load = useCallback(async () => {
    try {
      const [dashboard, inventory, allBookings] = await Promise.all([
        api("/operations/dashboard"),
        api("/rooms"),
        api("/bookings"),
      ]);
      setData(dashboard);
      setRooms(inventory.rooms);
      setBookings(allBookings.bookings || []);
      if (user?.role === "Admin") {
        const [audit, sources] = await Promise.all([
          api("/admin/audit-logs"),
          api("/admin/knowledge"),
        ]);
        setLogs(audit.logs);
        setKnowledgeSources(sources.sources || []);
      }
      setError("");
    } catch (issue) {
      setError(issue.message);
    }
  }, [user?.role]);

  useEffect(() => { load(); }, [load]);

  const handleNotification = useCallback((note) => {
    setLiveFeed((prev) => [note, ...prev].slice(0, 12));
    setNotifications((prev) => [note, ...prev].slice(0, 50));
  }, []);

  useHotelSocket(load, handleNotification);

  async function addKnowledge(event) {
    event.preventDefault();
    setError("");
    const form = event.currentTarget;
    try {
      const result = await api("/admin/knowledge", {
        method: "POST",
        body: {
          source: form.elements.namedItem("source").value,
          text: form.elements.namedItem("text").value,
        },
      });
      form.reset();
      setMessage(`Concierge knowledge added (${result.chunks} chunk${result.chunks === 1 ? "" : "s"}).`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function uploadKnowledgeFile(event) {
    event.preventDefault();
    setError("");
    const form = event.currentTarget;
    const file = form.elements.namedItem("document").files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("document", file);
    if (form.elements.namedItem("fileSource").value.trim()) {
      body.append("source", form.elements.namedItem("fileSource").value.trim());
    }
    try {
      const result = await api("/admin/knowledge/upload", { method: "POST", body });
      form.reset();
      setMessage(`Uploaded policy "${result.source}" (${result.chunks} chunks).`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function removeKnowledge(source) {
    if (!window.confirm(`Remove policy source "${source}"?`)) return;
    try {
      await api("/admin/knowledge", { method: "DELETE", body: { source } });
      setMessage(`Removed "${source}".`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  const exportUrl = `${getApiOrigin() === window.location.origin ? "" : getApiOrigin()}/api/reports/bookings.csv`;
  const maxCategoryRevenue = Math.max(1, ...(data?.analytics?.byCategory || []).map((c) => c.totalAmount || 0));

  return (
    <AdminLayout
      user={user}
      onLogout={handleLogout}
      notifications={notifications}
      bookings={bookings}
      rooms={rooms}
      guests={[]}
    >
      <main className="page dashboard admin-dashboard">
        <div className="dashboard-heading">
          <div>
            <p className="eyebrow">HOTEL EASE · OPERATIONS</p>
            <h1>Good morning{user?.name ? `, ${user.name.split(" ")[0]}` : ""}. Here's the picture.</h1>
          </div>
          <div className="flex items-center gap-3">
            <a className="button button-outline" href={exportUrl}>
              <Download size={14} aria-hidden="true" /> Export CSV
            </a>
            <span className="live-tag"><i /> LIVE SOCKET.IO</span>
          </div>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p className="success-message" role="status">{message}</p>}

        {activeTab === "overview" && (
          <AdminOverview user={user} data={data} />
        )}

        {activeTab !== "overview" && ["bookings", "rooms", "users", "audit", "settings"].includes(activeTab) && (
          <>
            {data && (
              <div className="stat-grid">
                <article className="stat-card"><span>Active reservations</span><strong>{data.stats.activeBookings}</strong><small>Confirmed and in-house</small></article>
                <article className="stat-card"><span>Room inventory</span><strong>{data.stats.rooms}</strong><small>Across all categories</small></article>
                <article className="stat-card"><span>Current occupancy</span><strong>{data.stats.occupancyRate}%</strong><small>{data.stats.occupiedRooms} rooms occupied</small></article>
                <article className="stat-card"><span>Guest accounts</span><strong>{data.stats.customers}</strong><small>Active customer profiles</small></article>
                <article className="stat-card"><span>Recorded payments</span><strong>${Number(data.stats.revenue).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong><small>Ledger total · not processor-settled</small></article>
                <article className="stat-card"><span>Bookings this week</span><strong>{data.stats.weekBookings}</strong><small>Created in the last seven days</small></article>
              </div>
            )}

            <TabsList>
              <TabsTrigger active={activeTab === "bookings"} onClick={() => openTab("bookings")}>Bookings ({bookings.length})</TabsTrigger>
              <TabsTrigger active={activeTab === "rooms"} onClick={() => openTab("rooms")}>Rooms ({rooms.length})</TabsTrigger>
              {isAdmin && <TabsTrigger active={activeTab === "users"} onClick={() => openTab("users")}>Users &amp; Staff</TabsTrigger>}
              {isAdmin && <TabsTrigger active={activeTab === "audit"} onClick={() => openTab("audit")}>Audit Logs ({logs.length})</TabsTrigger>}
              {isAdmin && <TabsTrigger active={activeTab === "settings"} onClick={() => openTab("settings")}>Settings &amp; RAG</TabsTrigger>}
            </TabsList>
          </>
        )}

        {activeTab === "bookings" && <BookingManagement canManage={["Admin", "Staff", "Receptionist"].includes(user?.role)} />}

        {activeTab === "rooms" && <RoomManagement canDelete={isAdmin} />}

        {activeTab === "calendar" && <BookingCalendar />}

        {activeTab === "checkins" && <CheckInOut canManage={["Admin", "Staff", "Receptionist"].includes(user?.role)} />}

        {activeTab === "payments" && <PaymentsDashboard canRefund={isAdmin} />}

        {isAdmin && activeTab === "users" && <StaffManagement />}

        {isAdmin && activeTab === "guests" && <CustomerManagement />}

        {activeTab === "housekeeping" && <HousekeepingDashboard canAssign={["Admin", "Staff"].includes(user?.role)} />}

        {isAdmin && activeTab === "reports" && <RevenueAnalytics />}

        {activeTab === "notifications" && <NotificationCenter />}

        {activeTab === "reviews" && <ReviewManagement />}

        {["Admin", "Staff", "Receptionist"].includes(user?.role) && activeTab === "room-status" && <RoomAvailability />}

        {["Admin", "Housekeeping"].includes(user?.role) && activeTab === "maintenance" && <RoomAvailability maintenanceOnly />}

        {isAdmin && activeTab === "ai-assistant" && <AdminAssistant />}

        {activeTab === "profile" && <ProfilePage />}

        {isAdmin && activeTab === "room-types" && <RoomTypes />}

        {isAdmin && activeTab === "offers" && <OffersManagement />}

        {["Admin", "Staff", "Receptionist"].includes(user?.role) && activeTab === "invoices" && <InvoiceManagement />}

        {isAdmin && activeTab === "audit" && (
          <section className="panel">
            <div className="panel-heading"><div><p className="eyebrow">ACCOUNTABILITY · WINSTON + MONGODB</p><h2>Security &amp; operations audit logs</h2></div></div>
            {logs.length === 0 ? <p className="empty-state">No audit records logged yet.</p> : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Timestamp</th><th>Action</th><th>Actor</th><th>Role</th><th>Resource</th><th>IP Address</th></tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log._id}>
                        <td>{new Date(log.createdAt).toLocaleString()}</td>
                        <td><strong>{log.action}</strong></td>
                        <td>{log.actor?.email || "Anonymous / System"}</td>
                        <td>{log.actor?.role || "—"}</td>
                        <td>{log.resource} {log.resourceId ? `(${log.resourceId.slice(-6)})` : ""}</td>
                        <td>{log.ipAddress || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {isAdmin && activeTab === "settings" && (
          <div className="admin-lower">
            <section className="panel space-y-5">
              <div className="panel-heading"><div><p className="eyebrow">CONCIERGE RAG · PINECONE &amp; MONGODB</p><h2>Hotel policy documents</h2></div></div>
              <form className="form-stack" onSubmit={addKnowledge}>
                <label>Policy document name<input name="source" required maxLength="500" placeholder="Check-in policy" /></label>
                <label>Policy text<textarea name="text" required minLength="1" maxLength="50000" rows="5" placeholder="Paste hotel policy or concierge information…" /></label>
                <button className="button button-dark">Add concierge knowledge</button>
              </form>
              <form className="form-stack pt-4 border-t border-[#eee]" onSubmit={uploadKnowledgeFile}>
                <label>Upload policy file <span className="optional">(.txt or .md, max 1 MB)</span><input name="document" type="file" accept=".txt,.md,text/plain,text/markdown" required /></label>
                <label>Document title <span className="optional">(optional)</span><input name="fileSource" maxLength="500" placeholder="Overrides filename if provided" /></label>
                <button className="button button-outline">Upload policy file</button>
              </form>
              <div className="inventory-list">
                {knowledgeSources.map((src) => (
                  <div key={src.source}>
                    <span><strong>{src.source}</strong><small className="block-small">{src.chunks} indexed chunk{src.chunks === 1 ? "" : "s"}</small></span>
                    <button type="button" className="text-button inline-flex items-center gap-1" onClick={() => removeKnowledge(src.source)}>
                      <Trash2 size={12} aria-hidden="true" /> Remove
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel space-y-4">
              <div className="panel-heading"><div><p className="eyebrow">SETTINGS</p><h2>Security &amp; password</h2></div></div>
              <p className="muted">Hotel identity, AI keys, Cloudinary, and Pinecone credentials stay strictly in backend environment variables. Never expose secrets in client code.</p>
              <p className="muted">Payments are ledger entries only; this project does not process card details.</p>
              <ChangePasswordForm />
            </section>
          </div>
        )}

        {activeTab !== "overview" && !["bookings", "rooms", "users", "audit", "settings", "calendar", "checkins", "payments", "guests", "housekeeping", "reports", "notifications", "reviews", "room-status", "maintenance", "ai-assistant", "profile", "room-types", "offers", "invoices"].includes(activeTab) && (
          <section className="admin-coming-soon">
            <span>HotelEase</span>
            <h2>{activeTab.replaceAll("-", " ")}</h2>
            <p>This workspace is ready for your next module. Existing hotel operations remain available.</p>
          </section>
        )}
      </main>
    </AdminLayout>
  );
}
