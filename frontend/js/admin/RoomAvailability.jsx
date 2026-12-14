import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

export default function RoomAvailability({ maintenanceOnly = false }) {
  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(maintenanceOnly ? "Maintenance" : "All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const result = await api("/rooms");
      setRooms(result.rooms || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  const visible = useMemo(() => rooms.filter((room) => {
    const matchesStatus = status === "All" || room.status === status;
    const haystack = `${room.roomNumber} ${room.category}`.toLowerCase();
    return matchesStatus && haystack.includes(search.trim().toLowerCase());
  }), [rooms, search, status]);

  async function updateStatus(room, nextStatus) {
    setError("");
    setMessage("");
    try {
      await api(`/rooms/${room._id}`, {
        method: "PATCH",
        body: {
          roomNumber: room.roomNumber,
          category: room.category,
          description: room.description || "",
          nightlyRate: room.nightlyRate,
          maxOccupancy: room.maxOccupancy,
          status: nextStatus,
          amenities: room.amenities || [],
          imageUrl: room.imageUrl || "",
          imageUrls: room.imageUrls || [],
        },
      });
      setMessage(`Room ${room.roomNumber} moved to ${nextStatus}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title={maintenanceOnly ? "Maintenance" : "Room availability"} subtitle={maintenanceOnly ? "Track rooms needing repairs or inspection." : "Live room status for front desk and housekeeping."} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}
      <AdminCard noPadding>
        <div className="management-toolbar">
          <label className="management-search"><Search size={16} /><span className="sr-only">Search rooms</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search room number or category" /></label>
          {!maintenanceOnly && <label className="management-select"><span className="sr-only">Room status</span><select value={status} onChange={(event) => setStatus(event.target.value)}>{["All", "Available", "Occupied", "Cleaning", "Maintenance"].map((item) => <option key={item}>{item}</option>)}</select></label>}
        </div>
        {visible.length === 0 ? <AdminEmptyState title="No rooms found" description="Change the search or status filter." /> : (
          <div className="availability-grid">
            {visible.map((room) => (
              <article key={room._id}>
                <div><span>{room.roomNumber}</span><strong>{room.category}</strong><small>Floor {room.floor || 1} · Up to {room.maxOccupancy} guests</small></div>
                <AdminStatusBadge status={room.status} />
                <label><span className="sr-only">Update room status</span><select value={room.status} onChange={(event) => updateStatus(room, event.target.value)}>
                  {["Available", "Occupied", "Cleaning", "Maintenance"].map((item) => <option key={item}>{item}</option>)}
                </select></label>
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
