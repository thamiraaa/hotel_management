import { useEffect, useState } from "react";
import { Search, UserPlus } from "lucide-react";
import { z } from "zod";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

const staffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30),
  password: z.string().min(12).max(72),
  employeeCode: z.string().trim().min(2).max(24),
  department: z.enum(["Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance"]),
  position: z.string().trim().min(2).max(80),
  shift: z.enum(["Morning", "Afternoon", "Night"]),
  salary: z.coerce.number().min(0).max(10000000),
  hireDate: z.string().date(),
});

export default function StaffManagement() {
  const [staff, setStaff] = useState([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setError("");
    try {
      const result = await api("/admin/staff");
      setStaff(result.staff || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  async function createStaff(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    const parsed = staffSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check staff details.");
      return;
    }
    setBusy(true);
    try {
      await api("/admin/staff", { method: "POST", body: parsed.data });
      setMessage("Staff login created.");
      form.reset();
      await load();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleStaff(profile) {
    setError("");
    try {
      await api(`/admin/staff/${profile._id}/active`, { method: "PATCH", body: { isActive: !profile.isActive } });
      setMessage(`${profile.user?.name || "Staff"} is now ${profile.isActive ? "inactive" : "active"}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  const visible = staff.filter((profile) => {
    const matchesDepartment = department === "All" || profile.department === department;
    const haystack = `${profile.user?.name || ""} ${profile.user?.email || ""} ${profile.employeeCode} ${profile.position}`.toLowerCase();
    return matchesDepartment && haystack.includes(search.trim().toLowerCase());
  });

  return (
    <div className="management-page">
      <AdminPageHeader title="Staff & shifts" subtitle="Create accounts, assign departments and manage access." action={<span className="admin-section-label"><UserPlus size={14} /> TEAM ACCESS</span>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}
      <div className="management-room-layout">
        <AdminCard title="Create staff account">
          <form className="management-form" onSubmit={createStaff}>
            <label>Full name<input name="name" required maxLength={100} /></label>
            <label>Email<input name="email" type="email" required maxLength={254} /></label>
            <label>Phone<input name="phone" maxLength={30} /></label>
            <label>Temporary password<input name="password" type="password" required minLength={12} maxLength={72} /></label>
            <div><label>Employee code<input name="employeeCode" required maxLength={24} /></label><label>Hire date<input name="hireDate" type="date" required /></label></div>
            <div><label>Department<select name="department">{["Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Shift<select name="shift"><option>Morning</option><option>Afternoon</option><option>Night</option></select></label></div>
            <div><label>Position<input name="position" required maxLength={80} /></label><label>Salary<input name="salary" type="number" min="0" max="10000000" step="0.01" required /></label></div>
            <button className="admin-primary-button" type="submit" disabled={busy}>{busy ? "Creating…" : "Create staff login"}</button>
          </form>
        </AdminCard>
        <AdminCard title="Staff directory" noPadding>
          <div className="management-toolbar">
            <label className="management-search"><Search size={16} /><span className="sr-only">Search staff</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, code or position" /></label>
            <label className="management-select"><span className="sr-only">Department</span><select value={department} onChange={(event) => setDepartment(event.target.value)}><option>All</option>{["Front Desk", "Housekeeping", "Concierge", "Management", "Maintenance", "Finance"].map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          {visible.length === 0 ? <AdminEmptyState title="No staff found" description="Try changing the search or department." /> : (
            <div className="management-room-list">
              {visible.map((profile) => (
                <article key={profile._id}>
                  <span className="management-room-icon">{profile.user?.name?.[0] || "S"}</span>
                  <div><strong>{profile.user?.name || "Staff"}</strong><small>{profile.employeeCode} · {profile.position}</small></div>
                  <strong>{profile.department}<small>{profile.shift} shift</small></strong>
                  <AdminStatusBadge status={profile.isActive ? "Active" : "Inactive"} />
                  <div className="management-actions"><button className="danger" type="button" onClick={() => toggleStaff(profile)}>{profile.isActive ? "Deactivate" : "Activate"}</button></div>
                </article>
              ))}
            </div>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
