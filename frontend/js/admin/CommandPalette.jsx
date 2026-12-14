import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { sidebarConfig } from "./sidebarConfig.js";

export default function CommandPalette({ open, onClose, bookings = [], rooms = [], guests = [] }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const items = useMemo(() => {
    const pages = sidebarConfig.flatMap((group) => group.items.map((item) => ({
      label: item.label,
      detail: group.group,
      path: item.path,
      kind: "Page",
    })));
    const bookingItems = bookings.map((booking) => ({
      label: booking.customer?.name || booking.guestName || booking.bookingRef || "Booking",
      detail: booking.bookingRef || "Booking",
      path: "/admin-dashboard?tab=bookings",
      kind: "Booking",
    }));
    const roomItems = rooms.map((room) => ({
      label: `Room ${room.roomNumber}`,
      detail: room.category || "Room",
      path: "/admin-dashboard?tab=rooms",
      kind: "Room",
    }));
    const guestItems = guests.map((guest) => ({
      label: guest.name || guest.email,
      detail: guest.email || "Guest",
      path: "/admin-dashboard?tab=guests",
      kind: "Guest",
    }));
    return [...pages, ...bookingItems, ...roomItems, ...guestItems];
  }, [bookings, rooms, guests]);

  const filtered = items.filter((item) => `${item.label} ${item.detail} ${item.kind}`.toLowerCase().includes(query.toLowerCase())).slice(0, 10);

  if (!open) return null;

  function choose(path) {
    navigate(path);
    onClose();
  }

  return (
    <div className="admin-command-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-command" role="dialog" aria-modal="true" aria-label="Search HotelEase">
        <div className="admin-command-search">
          <Search size={18} />
          <input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pages, guests, bookings, rooms..." />
          <button type="button" onClick={onClose} aria-label="Close search"><X size={17} /></button>
        </div>
        <div className="admin-command-results">
          {filtered.length ? filtered.map((item, index) => (
            <button type="button" key={`${item.kind}-${item.label}-${index}`} onClick={() => choose(item.path)}>
              <span>{item.label}</span>
              <small>{item.kind} · {item.detail}</small>
            </button>
          )) : <p>No matching results.</p>}
        </div>
        <div className="admin-command-footer"><span>↑↓ Navigate</span><span>Enter Open</span><span>Esc Close</span></div>
      </section>
    </div>
  );
}
