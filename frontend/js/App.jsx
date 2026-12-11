import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./useAuth.js";
import StaySearchForm from "./components/StaySearchForm.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import RoomsPage from "./pages/RoomsPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import CustomerDashboard from "./pages/CustomerDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import RoomDetailsPage from "./pages/RoomDetailsPage.jsx";

function openSearch(navigate, values) {
  const search = new URLSearchParams({
    destination: values.destination,
    checkIn: values.checkIn,
    checkOut: values.checkOut,
    guests: values.adults,
    rooms: values.rooms,
  });
  navigate(`/rooms?${search}`);
}

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <main className="loading">Preparing your stay…</main>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function Header() {
  const { user, logout, authError } = useAuth();
  return (
    <>
      {authError && <p className="form-error auth-warning" role="alert">Could not restore your sign-in: {authError}</p>}
      <header className="topbar">
        <Link to="/" className="brand"><span className="brand-mark">H</span><span>hotelease<small>STAY IN GOOD HANDS</small></span></Link>
        <nav aria-label="Main navigation">
          <Link to="/rooms">The rooms</Link>
          {user?.role === "Customer" && <Link to="/customer-dashboard">My stays</Link>}
          {(user?.role === "Admin" || user?.role === "Staff") && <Link to="/admin-dashboard">Operations</Link>}
          {user ? <button className="nav-button" onClick={async () => {
            try { await logout(); } catch (error) { window.alert(`Could not sign out: ${error.message}`); }
          }}>{user.name.split(" ")[0]} · Sign out</button> : <Link className="nav-login" to="/login">Sign in</Link>}
        </nav>
      </header>
    </>
  );
}

function HomePage() {
  const navigate = useNavigate();
  return (
    <main>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">A MORE PERSONAL KIND OF GETAWAY</p>
          <h1>Arrive as you are.<br /><em>Leave feeling elsewhere.</em></h1>
          <p className="hero-text">Thoughtful rooms, warm welcomes, and the little details that make a stay feel like yours.</p>
          <Link className="button button-gold" to="/rooms">Find your room <span aria-hidden="true">→</span></Link>
        </div>
        <div className="hero-art" role="img" aria-label="Warm hotel lounge illustration"><div className="sun-disc" /><div className="arch arch-one" /><div className="arch arch-two" /><div className="plant">✳</div><div className="art-label">AURELIA · YOUR PLACE TO PAUSE</div></div>
      </section>
      <section className="home-search" aria-label="Find a stay">
        <StaySearchForm compact onSearch={(values) => openSearch(navigate, values)} />
      </section>
      <section className="intro">
        <p className="eyebrow">THE HOTEL EASE PROMISE</p><h2>Comfort, considered.</h2>
        <p>Find a room that fits your trip, book with confidence, and keep every detail close at hand.</p>
      </section>
      <RoomsPage compact />
    </main>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/rooms.html" element={<RoomsPage />} />
        <Route path="/rooms/:roomId" element={<RoomDetailsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login.html" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register.html" element={<RegisterPage />} />
        <Route path="/booking/:roomId" element={<Protected><BookingPage /></Protected>} />
        <Route path="/booking.html" element={<Protected><BookingPage /></Protected>} />
        <Route path="/customer-dashboard" element={<Protected roles={["Customer"]}><CustomerDashboard /></Protected>} />
        <Route path="/customer-dashboard.html" element={<Protected roles={["Customer"]}><CustomerDashboard /></Protected>} />
        <Route path="/admin-dashboard" element={<Protected roles={["Admin", "Staff"]}><AdminDashboard /></Protected>} />
        <Route path="/admin-dashboard.html" element={<Protected roles={["Admin", "Staff"]}><AdminDashboard /></Protected>} />
        <Route path="*" element={<main className="page"><h1>Page not found</h1><Link to="/">Return home</Link></main>} />
      </Routes>
      <footer className="footer"><span>HotelEase</span><span>Hospitality, with a little more heart.</span><span>© {new Date().getFullYear()}</span></footer>
    </div>
  );
}
