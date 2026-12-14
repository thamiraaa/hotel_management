import { useEffect, useState } from "react";
import { ChevronDown, LogOut, Menu } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { getGroupForPath, getMenuForRole } from "./sidebarConfig.js";

export default function Sidebar({ user, onLogout, mobileOpen, onMobileClose }) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem("admin-sidebar-collapsed") || "false"); }
    catch { return false; }
  });
  const [expandedGroups, setExpandedGroups] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem("admin-sidebar-groups") || "{}"); }
    catch { return {}; }
  });

  useEffect(() => {
    try { window.localStorage.setItem("admin-sidebar-collapsed", JSON.stringify(collapsed)); } catch { /* storage is optional */ }
  }, [collapsed]);

  useEffect(() => {
    try { window.localStorage.setItem("admin-sidebar-groups", JSON.stringify(expandedGroups)); } catch { /* storage is optional */ }
  }, [expandedGroups]);

  useEffect(() => {
    const group = getGroupForPath(location.pathname, location.search);
    if (group) setExpandedGroups((current) => ({ ...current, [group]: true }));
  }, [location.pathname, location.search]);

  useEffect(() => {
    onMobileClose?.();
  }, [location.pathname, location.search, onMobileClose]);

  const menu = getMenuForRole(user?.role || "Staff");

  function active(item) {
    const itemUrl = new URL(item.path, window.location.origin);
    if (location.pathname !== itemUrl.pathname) return false;
    const tab = new URLSearchParams(location.search).get("tab");
    const itemTab = itemUrl.searchParams.get("tab");
    return itemTab ? tab === itemTab : !tab;
  }

  return (
    <>
      {mobileOpen && <button className="admin-sidebar-overlay" type="button" onClick={onMobileClose} aria-label="Close navigation" />}
      <aside className={`admin-sidebar ${collapsed ? "collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`} aria-label="Admin navigation">
        <div className="sidebar-header">
          <Link to="/admin-dashboard" className="sidebar-logo">
            <span className="sidebar-logo-icon">H</span>
            <span className="sidebar-logo-text"><strong>hotelease</strong><small>STAY IN GOOD HANDS</small></span>
          </Link>
          <button className="sidebar-toggle" type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
            <Menu size={18} />
          </button>
        </div>

        <nav className="admin-sidebar-scroll">
          {menu.map((group) => {
            const open = expandedGroups[group.group] !== false;
            return (
              <section className="sidebar-group" key={group.group}>
                <div className="sidebar-group-label">
                  <span>{group.group}</span>
                  {!collapsed && (
                    <button type="button" onClick={() => setExpandedGroups((current) => ({ ...current, [group.group]: !open }))} aria-expanded={open} aria-label={`Toggle ${group.group}`}>
                      <ChevronDown size={14} />
                    </button>
                  )}
                </div>
                <div className={`sidebar-items ${open ? "" : "collapsed"}`}>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={`sidebar-item ${active(item) ? "active" : ""}`}
                        aria-current={active(item) ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                      >
                        <Icon size={18} />
                        <span className="sidebar-item-label">{item.label}</span>
                        {item.badge && <span className="sidebar-item-badge">{item.badge}</span>}
                        {collapsed && <span className="sidebar-tooltip">{item.label}</span>}
                      </NavLink>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <span className="sidebar-user-avatar">{user?.name?.[0] || "U"}</span>
            <span className="sidebar-user-info"><strong>{user?.name || "User"}</strong><small>{user?.role || "Staff"}</small></span>
          </div>
          <button className="sidebar-logout-btn" type="button" onClick={onLogout}><LogOut size={15} /><span>Logout</span></button>
        </div>
      </aside>
    </>
  );
}
