import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../useAuth.js";
import AdminLayout from "./AdminLayout.jsx";

export default function AuthenticatedLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <AdminLayout user={user} onLogout={handleLogout}>
      <Outlet />
    </AdminLayout>
  );
}
