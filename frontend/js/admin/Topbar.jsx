import { useEffect, useState } from "react";
import { Bell, ChevronDown, Expand, Menu, Search, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import CommandPalette from "./CommandPalette.jsx";

export default function Topbar({
  user,
  onMenuToggle,
  onLogout,
  notifications = [],
  unreadCount = 0,
  bookings = [],
  rooms = [],
  guests = [],
}) {
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [language, setLanguage] = useState("English");
  const profilePath = user?.role === "Customer"
    ? "/customer-dashboard?tab=profile"
    : "/admin-dashboard?tab=profile";
  const settingsPath = user?.role === "Customer"
    ? "/customer-dashboard?tab=settings"
    : "/admin-dashboard?tab=hotel-settings";

  useEffect(() => {
    function shortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
        setNotificationsOpen(false);
        setUserMenuOpen(false);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  async function toggleFullscreen() {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    else await document.exitFullscreen?.();
  }

  return (
    <>
      <header className="admin-topbar">
        <div className="topbar-left">
          <button className="topbar-toggle" onClick={onMenuToggle} aria-label="Toggle navigation" type="button"><Menu size={20} /></button>
          <button className="topbar-search" onClick={() => setPaletteOpen(true)} type="button">
            <Search size={16} /><span>Search bookings, guests, rooms...</span><kbd>Ctrl K</kbd>
          </button>
        </div>
        <div className="topbar-right">
          <label className="topbar-language">
            <span className="sr-only">Language</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              <option>English</option><option>Hindi</option>
            </select>
          </label>
          <button className="topbar-icon-btn" type="button" onClick={toggleFullscreen} aria-label="Toggle fullscreen"><Expand size={19} /></button>
          <div className="topbar-popover-wrap">
            <button className="topbar-icon-btn" type="button" onClick={() => setNotificationsOpen(!notificationsOpen)} aria-label={`Notifications (${unreadCount} unread)`}>
              <Bell size={20} />{unreadCount > 0 && <span className="topbar-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>}
            </button>
            {notificationsOpen && (
              <div className="topbar-dropdown topbar-notifications">
                <div className="topbar-dropdown-heading">Notifications</div>
                {notifications.length ? notifications.slice(0, 5).map((note, index) => (
                  <button key={note._id || index} type="button" onClick={() => setNotificationsOpen(false)}>
                    <strong>{note.title || "Hotel update"}</strong><span>{note.message || note.body || "New activity"}</span>
                  </button>
                )) : <p>No notifications yet.</p>}
              </div>
            )}
          </div>
          <div className="topbar-popover-wrap">
            <button className="topbar-profile" type="button" onClick={() => setUserMenuOpen(!userMenuOpen)} aria-label="Open user menu">
              <span>{user?.name?.[0] || "U"}</span><div><strong>{user?.name || "User"}</strong><small>{user?.role || "Staff"}</small></div><ChevronDown size={15} />
            </button>
            {userMenuOpen && (
              <div className="topbar-dropdown topbar-user-menu">
                <button type="button" onClick={() => { navigate(profilePath); setUserMenuOpen(false); }}><User size={15} />Profile</button>
                <button type="button" onClick={() => { navigate(settingsPath); setUserMenuOpen(false); }}>Settings</button>
                <button className="danger" type="button" onClick={() => { setUserMenuOpen(false); onLogout?.(); }}>Logout</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} bookings={bookings} rooms={rooms} guests={guests} />
    </>
  );
}
