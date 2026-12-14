import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader } from "./AdminComponents.jsx";

export default function NotificationCenter() {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("All");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const result = await api("/notifications");
      setNotifications(result.notifications || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  async function markRead(notification) {
    try {
      await api(`/notifications/${notification._id}/read`, { method: "PATCH", body: {} });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  const visible = notifications.filter((notification) => filter === "All" || (filter === "Unread" ? !notification.isRead : notification.isRead));

  return (
    <div className="management-page">
      <AdminPageHeader title="Notifications" subtitle="Hotel activity, booking alerts and operational updates." action={<span className="admin-section-label"><Bell size={14} /> LIVE ACTIVITY</span>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      <AdminCard noPadding>
        <div className="management-status-tabs">
          {["All", "Unread", "Read"].map((item) => <button type="button" key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>)}
        </div>
        {visible.length === 0 ? <AdminEmptyState title="No notifications" description="New hotel activity will appear here." /> : (
          <div className="notification-list">
            {visible.map((notification) => (
              <article key={notification._id} className={notification.isRead ? "read" : ""}>
                <span className={`notification-dot ${notification.category || "info"}`} />
                <div><strong>{notification.title}</strong><p>{notification.message}</p><small>{new Date(notification.createdAt).toLocaleString("en-IN")}</small></div>
                {!notification.isRead && <button type="button" onClick={() => markRead(notification)}><CheckCheck size={15} /> Mark read</button>}
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
