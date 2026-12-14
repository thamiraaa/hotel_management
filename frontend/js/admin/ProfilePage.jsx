import { ShieldCheck } from "lucide-react";
import { useAuth } from "../useAuth.js";
import ChangePasswordForm from "../components/ChangePasswordForm.jsx";
import { AdminCard, AdminPageHeader } from "./AdminComponents.jsx";

export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <div className="management-page">
      <AdminPageHeader title="My profile" subtitle="Account details and password security." />
      <div className="profile-layout">
        <AdminCard title="Account">
          <div className="profile-account">
            <span>{user?.name?.[0] || "U"}</span>
            <div><strong>{user?.name || "User"}</strong><small>{user?.email || ""}</small><em>{user?.role || "Staff"}</em></div>
          </div>
        </AdminCard>
        <AdminCard title="Security">
          <div className="profile-security-heading"><ShieldCheck size={18} /><p>Changing your password revokes copied sessions and requires a fresh sign-in.</p></div>
          <ChangePasswordForm />
        </AdminCard>
      </div>
    </div>
  );
}
