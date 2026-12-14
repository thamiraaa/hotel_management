import { useEffect, useMemo, useState } from "react";
import { Hotel } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader } from "./AdminComponents.jsx";

export default function RoomTypes() {
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/rooms")
      .then((result) => setRooms(result.rooms || []))
      .catch((issue) => setError(issue.message));
  }, []);

  const types = useMemo(() => {
    const grouped = new Map();
    rooms.forEach((room) => {
      const current = grouped.get(room.category) || { category: room.category, count: 0, minRate: room.nightlyRate, maxOccupancy: room.maxOccupancy };
      current.count += 1;
      current.minRate = Math.min(current.minRate, room.nightlyRate);
      current.maxOccupancy = Math.max(current.maxOccupancy, room.maxOccupancy);
      grouped.set(room.category, current);
    });
    return [...grouped.values()].sort((a, b) => a.category.localeCompare(b.category));
  }, [rooms]);

  return (
    <div className="management-page">
      <AdminPageHeader title="Room types" subtitle="Room categories, capacity and starting rates." />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      <AdminCard noPadding>
        {types.length === 0 ? <AdminEmptyState title="No room types" description="Add rooms to create room categories." /> : (
          <div className="room-types-grid">
            {types.map((type) => (
              <article key={type.category}>
                <span><Hotel size={20} /></span>
                <div><strong>{type.category}</strong><small>{type.count} room{type.count === 1 ? "" : "s"} · Up to {type.maxOccupancy} guests</small></div>
                <strong>From Rs. {Number(type.minRate).toLocaleString("en-IN")}<small>/ night</small></strong>
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
