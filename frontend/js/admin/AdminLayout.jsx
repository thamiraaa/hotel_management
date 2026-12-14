import { useCallback, useState } from "react";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";
import "../../css/admin-theme.css";

export default function AdminLayout({
  user,
  onLogout,
  children,
  notifications = [],
  bookings = [],
  rooms = [],
  guests = [],
}) {
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const closeMobileSidebar = useCallback(() => setSidebarMobileOpen(false), []);

  async function logout() {
    setConfirmLogout(false);
    await onLogout?.();
  }

  return (
    <div className="admin-shell">
      <Sidebar user={user} onLogout={() => setConfirmLogout(true)} mobileOpen={sidebarMobileOpen} onMobileClose={closeMobileSidebar} />
      <div className="admin-main">
        <Topbar
          user={user}
          onMenuToggle={() => setSidebarMobileOpen(!sidebarMobileOpen)}
          onLogout={() => setConfirmLogout(true)}
          notifications={notifications}
          unreadCount={unreadCount}
          bookings={bookings}
          rooms={rooms}
          guests={guests}
        />
        <main className="admin-content">{children}</main>
      </div>
      {confirmLogout && (
        <div className="admin-confirm-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setConfirmLogout(false)}>
          <section className="admin-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="logout-title">
            <h2 id="logout-title">Sign out of HotelEase?</h2>
            <p>You will need to sign in again to access hotel operations.</p>
            <div><button type="button" onClick={() => setConfirmLogout(false)}>Cancel</button><button className="danger" type="button" onClick={logout}>Logout</button></div>
          </section>
        </div>
      )}
    </div>
  );
}
