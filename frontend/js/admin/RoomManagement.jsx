import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { z } from "zod";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

const roomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(20),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(2000),
  nightlyRate: z.coerce.number().positive().max(100000),
  maxOccupancy: z.coerce.number().int().min(1).max(12),
});

export default function RoomManagement({ canDelete = false }) {
  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const result = await api("/rooms");
      setRooms(result.rooms || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  const visibleRooms = useMemo(() => rooms.filter((room) => {
    const matchesStatus = status === "All" || room.status === status;
    const haystack = `${room.roomNumber} ${room.category} ${room.description || ""}`.toLowerCase();
    return matchesStatus && haystack.includes(search.trim().toLowerCase());
  }), [rooms, search, status]);

  async function saveRoom(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const parsed = roomSchema.safeParse({
      roomNumber: form.elements.namedItem("roomNumber").value,
      category: form.elements.namedItem("category").value,
      description: form.elements.namedItem("description").value,
      nightlyRate: form.elements.namedItem("nightlyRate").value,
      maxOccupancy: form.elements.namedItem("maxOccupancy").value,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check room details.");
      return;
    }
    setBusy(true);
    try {
      const body = {
        ...parsed.data,
        status: form.elements.namedItem("status")?.value || editing?.status || "Available",
        amenities: editing?.amenities || [],
        imageUrl: editing?.imageUrl || "",
        imageUrls: editing?.imageUrls || [],
      };
      if (editing) {
        await api(`/rooms/${editing._id}`, { method: "PATCH", body });
        setMessage(`Room ${parsed.data.roomNumber} updated.`);
      } else {
        await api("/rooms", { method: "POST", body });
        setMessage(`Room ${parsed.data.roomNumber} added.`);
      }
      setEditing(null);
      form.reset();
      await load();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteRoom(room) {
    if (!window.confirm(`Delete room ${room.roomNumber}?`)) return;
    setError("");
    try {
      await api(`/rooms/${room._id}`, { method: "DELETE" });
      setMessage(`Room ${room.roomNumber} deleted.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Room management" subtitle="Manage inventory, rates, capacity and room status." action={<button className="admin-primary-button" type="button" onClick={() => setEditing({})}><Plus size={16} /> Add room</button>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}

      <div className="management-room-layout">
        <AdminCard title={editing?._id ? `Edit room ${editing.roomNumber}` : "Add a room"}>
          <form className="management-form" onSubmit={saveRoom}>
            <label>Room number<input name="roomNumber" defaultValue={editing?.roomNumber || ""} required maxLength={20} /></label>
            <label>Category<input name="category" defaultValue={editing?.category || ""} required maxLength={60} /></label>
            <label>Description<textarea name="description" defaultValue={editing?.description || ""} maxLength={2000} rows={3} /></label>
            <div>
              <label>Nightly rate<input name="nightlyRate" type="number" min="0.01" step="0.01" defaultValue={editing?.nightlyRate || ""} required /></label>
              <label>Maximum guests<input name="maxOccupancy" type="number" min="1" max="12" defaultValue={editing?.maxOccupancy || 2} required /></label>
            </div>
            {editing?._id && (
              <label>Room status<select name="status" defaultValue={editing.status}>
                {["Available", "Occupied", "Cleaning", "Maintenance"].map((item) => <option key={item}>{item}</option>)}
              </select></label>
            )}
            <div className="management-form-actions">
              <button className="admin-primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : editing?._id ? "Save changes" : "Add room"}</button>
              {editing && <button type="button" onClick={() => setEditing(null)}>Cancel</button>}
            </div>
          </form>
        </AdminCard>

        <AdminCard title="Room inventory" noPadding>
          <div className="management-toolbar">
            <label className="management-search"><Search size={16} /><span className="sr-only">Search rooms</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search room number or type" /></label>
            <label className="management-select"><span className="sr-only">Room status</span><select value={status} onChange={(event) => setStatus(event.target.value)}>
              {["All", "Available", "Occupied", "Cleaning", "Maintenance"].map((item) => <option key={item}>{item}</option>)}
            </select></label>
          </div>
          {visibleRooms.length === 0 ? (
            <AdminEmptyState title="No rooms found" description="Change the search or status filter." />
          ) : (
            <div className="management-room-list">
              {visibleRooms.map((room) => (
                <article key={room._id}>
                  <span className="management-room-icon">{room.roomNumber}</span>
                  <div><strong>{room.category}</strong><small>Floor {room.floor || 1} · Up to {room.maxOccupancy} guests</small></div>
                  <strong>Rs. {Number(room.nightlyRate).toLocaleString("en-IN")}<small>/ night</small></strong>
                  <AdminStatusBadge status={room.status} />
                  <div className="management-actions">
                    <button type="button" onClick={() => setEditing(room)}>Edit</button>
                    {canDelete && <button className="danger" type="button" onClick={() => deleteRoom(room)}>Delete</button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
