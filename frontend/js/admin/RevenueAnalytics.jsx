import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, TrendingUp } from "lucide-react";
import { api, getApiOrigin } from "../api.js";
import { AdminCard, AdminPageHeader, AdminStatCard } from "./AdminComponents.jsx";

function dayKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function RevenueAnalytics() {
  const [dashboard, setDashboard] = useState(null);
  const [payments, setPayments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api("/operations/dashboard"),
      api("/payments?limit=100"),
      api("/bookings?limit=100"),
    ]).then(([dashboardResult, paymentResult, bookingResult]) => {
      setDashboard(dashboardResult);
      setPayments(paymentResult.payments || []);
      setBookings(bookingResult.bookings || []);
    }).catch((issue) => setError(issue.message));
  }, []);

  const revenueByDay = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (13 - index));
      return { label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), key: dayKey(date), revenue: 0 };
    });
    payments.forEach((payment) => {
      const day = days.find((item) => item.key === dayKey(payment.createdAt));
      if (day) day.revenue += Number(payment.amount || 0);
    });
    return days;
  }, [payments]);

  const statusData = useMemo(() => (dashboard?.analytics?.byStatus || []).map((item) => ({
    status: item.status,
    count: item.count,
  })), [dashboard]);

  const categoryData = useMemo(() => (dashboard?.analytics?.byCategory || []).map((item) => ({
    category: item.category,
    revenue: item.totalAmount,
  })), [dashboard]);

  const confirmedRevenue = bookings
    .filter((booking) => booking.status !== "Cancelled")
    .reduce((sum, booking) => sum + Number(booking.totalAmount || 0), 0);
  const paidRevenue = payments
    .filter((payment) => payment.status === "Completed")
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const exportUrl = `${getApiOrigin() === window.location.origin ? "" : getApiOrigin()}/api/reports/bookings.csv`;

  return (
    <div className="management-page">
      <AdminPageHeader
        title="Revenue & reports"
        subtitle="Revenue, booking mix and operational performance."
        action={<a className="admin-primary-button" href={exportUrl}><Download size={15} /> Export CSV</a>}
      />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}

      <div className="overview-stat-grid">
        <AdminStatCard icon={TrendingUp} label="Recorded revenue" value={`Rs. ${Number(dashboard?.stats?.revenue || paidRevenue).toLocaleString("en-IN")}`} change="Live ledger" trend="up" />
        <AdminStatCard icon={TrendingUp} label="Booking value" value={`Rs. ${confirmedRevenue.toLocaleString("en-IN")}`} change="Active reservations" trend="up" />
        <AdminStatCard icon={TrendingUp} label="Weekly bookings" value={dashboard?.stats?.weekBookings || 0} change="Last 7 days" trend="up" />
        <AdminStatCard icon={TrendingUp} label="Occupancy" value={`${dashboard?.stats?.occupancyRate || 0}%`} change="Current rooms" trend="up" />
      </div>

      <div className="analytics-grid">
        <AdminCard title="Revenue - last 14 days">
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueByDay} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B8893B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#B8893B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E8E2D6" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#7A7F8C", fontSize: 10 }} tickLine={false} axisLine={false} interval={2} />
                <YAxis tick={{ fill: "#7A7F8C", fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#B8893B" strokeWidth={3} fill="url(#revenueGold)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </AdminCard>

        <AdminCard title="Revenue by room category">
          <div className="analytics-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="#E8E2D6" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="category" tick={{ fill: "#7A7F8C", fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fill: "#7A7F8C", fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#12264A" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </AdminCard>
      </div>

      <AdminCard title="Booking status distribution">
        <div className="analytics-status-grid">
          {statusData.length ? statusData.map((item) => (
            <div key={item.status}><strong>{item.count}</strong><span>{item.status}</span></div>
          )) : <p className="management-empty-copy">No booking status data available.</p>}
        </div>
      </AdminCard>
    </div>
  );
}
