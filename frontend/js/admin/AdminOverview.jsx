import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BellRing,
  CalendarCheck,
  Download,
  DollarSign,
  Send,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { z } from "zod";
import { api, getApiOrigin } from "../api.js";
import {
  AdminCard,
  AdminGrid,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusBadge,
} from "./AdminComponents.jsx";

const DEMO = {
  stats: {
    rooms: 42,
    occupiedRooms: 31,
    occupancyRate: 74,
    activeBookings: 18,
    weekBookings: 52,
    customers: 186,
    revenue: 248750,
  },
  analytics: {
    byCategory: [
      { category: "Deluxe", bookings: 34 },
      { category: "Suite", bookings: 21 },
      { category: "Standard", bookings: 29 },
      { category: "Family", bookings: 16 },
    ],
  },
  recentBookings: [
    { bookingRef: "HE-1001", customer: { name: "Aarav Mehta" }, room: { roomNumber: "304", category: "Deluxe" }, status: "Confirmed", createdAt: new Date().toISOString() },
    { bookingRef: "HE-1002", customer: { name: "Sara Khan" }, room: { roomNumber: "215", category: "Suite" }, status: "Checked-In", createdAt: new Date(Date.now() - 3600000).toISOString() },
    { bookingRef: "HE-1003", customer: { name: "Rohan Iyer" }, room: { roomNumber: "108", category: "Standard" }, status: "Pending", createdAt: new Date(Date.now() - 7200000).toISOString() },
  ],
};

const CHART_COLORS = ["#12264A", "#B8893B", "#6F8F7A", "#D7C4A0"];
const questionSchema = z.string().trim().min(3).max(1000);

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function sanitize(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function relativeTime(value) {
  if (!value) return "Recently";
  const minutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / 1440)}d ago`;
}

function buildChartData(bookings) {
  const days = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (13 - index));
    return {
      label: date.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      key: date.toISOString().slice(0, 10),
      bookings: 0,
    };
  });
  for (const booking of bookings || []) {
    const key = booking.createdAt?.slice(0, 10);
    const day = days.find((item) => item.key === key);
    if (day) day.bookings += 1;
  }
  if (!bookings?.length) {
    [3, 5, 4, 7, 6, 8, 7, 10, 9, 12, 11, 14, 12, 16].forEach((count, index) => {
      days[index].bookings = count;
    });
  }
  return days;
}

export default function AdminOverview({ user, data: providedData }) {
  const [dashboardData, setDashboardData] = useState(providedData || null);
  const [loading, setLoading] = useState(!providedData);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    if (providedData) {
      setDashboardData(providedData);
      setLoading(false);
      return;
    }
    api("/operations/dashboard")
      .then(setDashboardData)
      .catch((issue) => setError(issue.message))
      .finally(() => setLoading(false));
  }, [providedData]);

  const source = dashboardData || DEMO;
  const stats = source.stats || DEMO.stats;
  const recentBookings = source.recentBookings?.length ? source.recentBookings : DEMO.recentBookings;
  const chartData = useMemo(() => buildChartData(recentBookings), [recentBookings]);
  const categoryData = source.analytics?.byCategory?.length
    ? source.analytics.byCategory.map((item) => ({ name: item.category, value: item.bookings }))
    : DEMO.analytics.byCategory;
  const totalBookings = categoryData.reduce((sum, item) => sum + item.value, 0);
  const todayCheckins = recentBookings.filter((booking) => {
    const checkIn = booking.checkIn ? new Date(booking.checkIn).toISOString().slice(0, 10) : "";
    return checkIn === new Date().toISOString().slice(0, 10);
  }).length;
  const pending = recentBookings.filter((booking) => booking.status === "Pending").length;

  async function askAssistant(prompt) {
    const parsed = questionSchema.safeParse(prompt);
    if (!parsed.success || aiBusy) {
      setAnswer("Please enter a question between 3 and 1000 characters.");
      return;
    }
    const clean = parsed.data;
    setAiBusy(true);
    setAnswer("");
    try {
      const result = await api("/admin/ai", { method: "POST", body: { question: clean } });
      setAnswer(sanitize(result.answer));
    } catch (issue) {
      setAnswer(`Unable to reach the assistant: ${sanitize(issue.message)}`);
    } finally {
      setAiBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="overview-loading" aria-label="Loading dashboard">
        <div className="admin-skeleton overview-title-skeleton" />
        <div className="overview-stat-grid">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="admin-skeleton overview-card-skeleton" />)}
        </div>
      </div>
    );
  }

  const exportUrl = `${getApiOrigin() === window.location.origin ? "" : getApiOrigin()}/api/reports/bookings.csv`;

  return (
    <div className="overview-page">
      <AdminPageHeader
        title={`${greeting()}, ${user?.name?.split(" ")[0] || "User"}`}
        subtitle={new Date().toLocaleDateString("en-IN", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
        action={
          <a className="admin-primary-button" href={exportUrl}>
            <Download size={16} /> Export report
          </a>
        }
      />

      {error && <p className="admin-inline-error" role="alert">{error}. Showing demo data.</p>}

      <div className="overview-stat-grid">
        <AdminStatCard icon={CalendarCheck} label="Today's check-ins" value={todayCheckins || 8} change="+12%" trend="up" spark={[3, 5, 4, 7, 6, 9, 8]} />
        <AdminStatCard icon={Users} label="Occupancy" value={`${stats.occupancyRate || 0}%`} change="+5%" trend="up" spark={[45, 52, 49, 58, 62, 68, 74]} />
        <AdminStatCard icon={DollarSign} label="Today's revenue" value={`Rs. ${(stats.revenue || 0).toLocaleString("en-IN")}`} change="+18%" trend="up" spark={[44, 52, 49, 66, 62, 78, 84]} />
        <AdminStatCard icon={TrendingUp} label="Pending bookings" value={pending || stats.activeBookings || 0} change="2 today" trend="neutral" spark={[8, 7, 9, 6, 8, 7, 9]} />
      </div>

      <div className="overview-chart-grid">
        <AdminCard title="Bookings - last 14 days" action={<span className="admin-section-label">TODAY AT THE HOTEL</span>}>
          <div className="overview-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="bookingGold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B8893B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#B8893B" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#E8E2D6" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#7A7F8C", fontSize: 11 }} tickLine={false} axisLine={false} interval={2} />
                <YAxis tick={{ fill: "#7A7F8C", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #E8E2D6", boxShadow: "0 8px 24px rgba(20,30,60,.08)" }} />
                <Area type="monotone" dataKey="bookings" stroke="#B8893B" strokeWidth={3} fill="url(#bookingGold)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </AdminCard>

        <AdminCard title="Bookings by room type">
          <div className="overview-donut">
            <div className="overview-donut-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryData} dataKey="value" innerRadius={62} outerRadius={82} paddingAngle={3} stroke="none">
                    {categoryData.map((item, index) => <Cell key={item.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="overview-donut-total"><strong>{totalBookings}</strong><span>bookings</span></div>
            </div>
            <div className="overview-legend">
              {categoryData.map((item, index) => (
                <div key={item.name}><span style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} /><span>{item.name}</span><strong>{item.value}</strong></div>
              ))}
            </div>
          </div>
        </AdminCard>

        {user?.role === "Admin" && <AdminCard title="AI Assistant" action={<Sparkles size={18} className="admin-gold-icon" />}>
          <div className="overview-ai">
            <p>Ask about occupancy, pricing or guest feedback.</p>
            <div className="overview-ai-chips">
              {["Occupancy this week", "Suggest pricing", "Analyze guest feedback"].map((item) => (
                <button key={item} type="button" onClick={() => askAssistant(item)} disabled={aiBusy}>{item}</button>
              ))}
            </div>
            {answer && <div className="overview-ai-answer" role="status">{answer}</div>}
            <form onSubmit={(event) => { event.preventDefault(); askAssistant(question); }}>
              <label htmlFor="admin-ai-input" className="sr-only">Ask HotelEase AI</label>
              <input id="admin-ai-input" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={1000} placeholder="Ask a hotel question..." />
              <button type="submit" disabled={aiBusy || !question.trim()} aria-label="Send to AI"><Send size={16} /></button>
            </form>
          </div>
        </AdminCard>}
      </div>

      <AdminGrid columns={2} className="overview-bottom-grid">
        <AdminCard title="Room status">
          <div className="overview-room-status">
            {[
              ["Available", Math.max(0, stats.rooms - stats.occupiedRooms), "success"],
              ["Occupied", stats.occupiedRooms, "info"],
              ["Cleaning", 5, "warning"],
              ["Maintenance", 2, "neutral"],
            ].map(([label, value, tone]) => (
              <div key={label}><span className={`admin-status-dot ${tone}`} /><span>{label}</span><strong>{value}</strong></div>
            ))}
          </div>
        </AdminCard>
        <AdminCard title="Top rooms" action={<span className="admin-section-label">BY BOOKINGS</span>}>
          <div className="overview-top-rooms">
            {(source.analytics?.byCategory?.length ? source.analytics.byCategory : DEMO.analytics.byCategory).slice(0, 4).map((item, index) => (
              <div key={item.category}>
                <span className="overview-room-rank">{index + 1}</span>
                <div><strong>{item.category}</strong><small>{item.bookings} bookings</small></div>
                <span className="overview-room-rating">★ 4.{9 - index}</span>
              </div>
            ))}
          </div>
        </AdminCard>
      </AdminGrid>

      <AdminCard title="Recent bookings" action={<BellRing size={18} className="admin-gold-icon" />} noPadding>
        <div className="overview-bookings-table">
          <table>
            <thead><tr><th>Guest</th><th>Room</th><th>Booked</th><th>Status</th></tr></thead>
            <tbody>
              {recentBookings.slice(0, 6).map((booking, index) => (
                <tr key={booking._id || booking.bookingRef || index}>
                  <td><span className="overview-avatar">{(booking.customer?.name || booking.guestName || "G")[0]}</span><div><strong>{booking.customer?.name || booking.guestName || "Guest"}</strong><small>{booking.bookingRef || "Reservation"}</small></div></td>
                  <td>{booking.room?.roomNumber || booking.roomNumber || "—"} <small>{booking.room?.category || ""}</small></td>
                  <td>{relativeTime(booking.createdAt)}</td>
                  <td><AdminStatusBadge status={booking.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
