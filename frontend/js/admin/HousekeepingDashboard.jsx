import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { z } from "zod";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

const taskSchema = z.object({
  roomId: z.string().min(1),
  assignedStaff: z.string().optional(),
  status: z.enum(["Pending", "In Progress", "Cleaned", "Inspection"]),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]),
  scheduledFor: z.string().datetime(),
  notes: z.string().trim().max(1000),
});

export default function HousekeepingDashboard({ canAssign = false }) {
  const [tasks, setTasks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [staff, setStaff] = useState([]);
  const [status, setStatus] = useState("All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const [taskResult, roomResult, staffResult] = await Promise.all([
        api(status === "All" ? "/housekeeping" : `/housekeeping?status=${status}`),
        api("/rooms"),
        api("/housekeeping/staff"),
      ]);
      setTasks(taskResult.tasks || []);
      setRooms(roomResult.rooms || []);
      setStaff(staffResult.staff || []);
    } catch (issue) {
      setError(issue.message);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => ({
    pending: tasks.filter((task) => task.status === "Pending").length,
    progress: tasks.filter((task) => task.status === "In Progress").length,
    cleaned: tasks.filter((task) => task.status === "Cleaned").length,
  }), [tasks]);

  async function createTask(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const parsed = taskSchema.safeParse({
      roomId: form.elements.namedItem("roomId").value,
      assignedStaff: form.elements.namedItem("assignedStaff").value || undefined,
      status: form.elements.namedItem("status").value,
      priority: form.elements.namedItem("priority").value,
      scheduledFor: new Date(form.elements.namedItem("scheduledFor").value).toISOString(),
      notes: form.elements.namedItem("notes").value,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check task details.");
      return;
    }
    try {
      await api("/housekeeping", { method: "POST", body: parsed.data });
      setMessage("Housekeeping task created.");
      form.reset();
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function updateTask(task, nextStatus) {
    setError("");
    setMessage("");
    try {
      await api(`/housekeeping/${task._id}`, { method: "PATCH", body: { status: nextStatus } });
      setMessage(`Task moved to ${nextStatus}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Housekeeping" subtitle="Assign cleaning tasks and track room readiness." action={<span className="admin-section-label"><CheckCircle2 size={14} /> ROOM OPERATIONS</span>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}

      <div className="housekeeping-summary">
        <div><span>Pending</span><strong>{counts.pending}</strong></div>
        <div><span>In progress</span><strong>{counts.progress}</strong></div>
        <div><span>Cleaned</span><strong>{counts.cleaned}</strong></div>
      </div>

      {canAssign && (
        <AdminCard title="Create housekeeping task">
          <form className="management-form housekeeping-form" onSubmit={createTask}>
            <label>Room<select name="roomId" required><option value="">Select room</option>{rooms.map((room) => <option key={room._id} value={room._id}>{room.roomNumber} · {room.category}</option>)}</select></label>
            <label>Assign staff<select name="assignedStaff"><option value="">Unassigned</option>{staff.map((profile) => <option key={profile._id} value={profile._id}>{profile.user?.name || profile.employeeCode} · {profile.department}</option>)}</select></label>
            <label>Priority<select name="priority"><option>Normal</option><option>Low</option><option>High</option><option>Urgent</option></select></label>
            <label>Status<select name="status"><option>Pending</option><option>In Progress</option><option>Cleaned</option><option>Inspection</option></select></label>
            <label>Scheduled for<input name="scheduledFor" type="datetime-local" required /></label>
            <label>Notes<textarea name="notes" maxLength={1000} rows={3} /></label>
            <button className="admin-primary-button" type="submit"><Plus size={15} /> Create task</button>
          </form>
        </AdminCard>
      )}

      <AdminCard title="Task board" noPadding>
        <div className="management-status-tabs">
          {["All", "Pending", "In Progress", "Cleaned", "Inspection"].map((item) => <button type="button" key={item} className={status === item ? "active" : ""} onClick={() => setStatus(item)}>{item}</button>)}
        </div>
        {tasks.length === 0 ? <AdminEmptyState title="No housekeeping tasks" description="Create a task or change the status filter." /> : (
          <div className="housekeeping-board">
            {tasks.map((task) => (
              <article key={task._id}>
                <span className="management-room-icon">{task.room?.roomNumber || "—"}</span>
                <div><strong>{task.room?.category || "Room"}</strong><small>{task.priority} priority · {new Date(task.scheduledFor).toLocaleString("en-IN")}</small></div>
                <div><strong>{task.assignedStaff?.user?.name || "Unassigned"}</strong><small>{task.assignedStaff?.department || "No staff assignment"}</small></div>
                <AdminStatusBadge status={task.status} />
                <div className="management-actions">
                  {task.status === "Pending" && <button type="button" onClick={() => updateTask(task, "In Progress")}>Start</button>}
                  {task.status === "In Progress" && <button type="button" onClick={() => updateTask(task, "Cleaned")}>Mark cleaned</button>}
                  {task.status === "Cleaned" && <button type="button" onClick={() => updateTask(task, "Inspection")}>Inspect</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
