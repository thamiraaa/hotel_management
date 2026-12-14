import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { createContext, useState } from "react";
import { useAuth } from "./useAuth.js";
import StaySearchForm from "./components/StaySearchForm.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import RoomsPage from "./pages/RoomsPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import CustomerDashboard from "./pages/CustomerDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import RoomDetailsPage from "./pages/RoomDetailsPage.jsx";
import ConciergePage from "./pages/ConciergePage.jsx";
import HotelsPage from "./pages/HotelsPage.jsx";
import HotelDetailPage from "./pages/HotelDetailPage.jsx";
import { CurrencyContext } from "./currencyContext.js";
import AuthenticatedLayout from "./admin/AuthenticatedLayout.jsx";
import AboutPage from "./pages/AboutPage.jsx";
import ContactPage from "./pages/ContactPage.jsx";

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
  return children || <Outlet />;
}

function Header({ currency, setCurrency }) {
  const { user, logout, authError } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isHotelDetail = pathname.startsWith("/hotels/") && pathname !== "/hotels";
  const locationLink = isHotelDetail ? "#detail-location" : "/hotels";
  const activitiesLink = isHotelDetail ? "#detail-recommendations" : "/hotels";
  const roomLink = isHotelDetail ? "#detail-rooms" : "/rooms";
  return (
    <>
      {authError && <p className="form-error auth-warning" role="alert">Could not restore your sign-in: {authError}</p>}
      <header className="topbar">
        <Link to="/" className="brand"><span className="brand-mark">H</span><span>hotelease<small>STAY IN GOOD HANDS</small></span></Link>
        <button className="hotel-menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>☰</button>
        <nav className={menuOpen ? "hotel-nav-open" : ""} aria-label="Main navigation">
          <Link to="/hotels">Hotels &amp; Homes</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          <Link to={locationLink}>Transport</Link>
          <Link to={activitiesLink}>Activities</Link>
          <Link to={roomLink}>Coupons &amp; Deals</Link>
          <Link to="/hotels">··· More</Link>
          <Link className="header-pill" to={["Admin", "Staff", "Receptionist", "Housekeeping"].includes(user?.role) ? "/admin-dashboard" : "/login"}>List your place</Link>
          <label className="header-select" aria-label="Language"><select defaultValue="en"><option value="en">🇬🇧 English</option><option value="hi">🇮🇳 हिन्दी</option></select></label>
          <label className="header-select" aria-label="Currency"><select value={currency} onChange={(event) => setCurrency(event.target.value)}><option value="INR">Rs.</option><option value="USD">USD</option></select></label>
          {user && <Link to="/concierge">Concierge AI</Link>}
          {user?.role === "Customer" && <Link to="/customer-dashboard">My stays</Link>}
          {["Admin", "Staff", "Receptionist", "Housekeeping"].includes(user?.role) && <Link to="/admin-dashboard">Operations</Link>}
          {user ? <button className="nav-button" onClick={async () => {
            try { await logout(); } catch (error) { window.alert(`Could not sign out: ${error.message}`); }
          }}>{user.name.split(" ")[0]} · Sign out</button> : <><Link className="nav-login" to="/login">Sign in</Link><Link className="header-pill" to="/register">Create account</Link></>}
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
  const { pathname } = useLocation();
  const [currency, setCurrency] = useState(() => {
    const stored = window.localStorage.getItem("hotelease_currency");
    return stored === "USD" || stored === "INR" ? stored : "INR";
  });
  function changeCurrency(value) {
    window.localStorage.setItem("hotelease_currency", value);
    setCurrency(value);
  }
  const authenticatedRoute = pathname.startsWith("/admin-dashboard")
    || pathname.startsWith("/customer-dashboard")
    || pathname.startsWith("/booking")
    || pathname === "/concierge";
  return (
    <CurrencyContext.Provider value={currency}>
    <div className="app-shell">
      {!authenticatedRoute && <Header currency={currency} setCurrency={changeCurrency} />}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/rooms" element={<RoomsPage />} />
        <Route path="/rooms.html" element={<RoomsPage />} />
        <Route path="/rooms/:roomId" element={<RoomDetailsPage />} />
        <Route path="/hotels" element={<HotelsPage />} />
        <Route path="/hotels/:hotelId" element={<HotelDetailPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login.html" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register.html" element={<RegisterPage />} />
        <Route element={<Protected />}>
          <Route element={<AuthenticatedLayout />}>
            <Route path="/booking/:roomId" element={<BookingPage />} />
            <Route path="/booking.html" element={<BookingPage />} />
            <Route path="/concierge" element={<ConciergePage />} />
          </Route>
        </Route>
        <Route element={<Protected roles={["Customer"]} />}>
          <Route element={<AuthenticatedLayout />}>
            <Route path="/customer-dashboard" element={<CustomerDashboard />} />
            <Route path="/customer-dashboard.html" element={<CustomerDashboard />} />
          </Route>
        </Route>
        <Route path="/admin-dashboard/*" element={<Protected roles={["Admin", "Staff", "Receptionist", "Housekeeping"]}><AdminDashboard /></Protected>} />
        <Route path="/admin-dashboard.html" element={<Protected roles={["Admin", "Staff", "Receptionist", "Housekeeping"]}><AdminDashboard /></Protected>} />
        <Route path="*" element={<main className="page"><h1>Page not found</h1><Link to="/">Return home</Link></main>} />
      </Routes>
      {!authenticatedRoute && <footer className="footer"><span>HotelEase</span><span>Hospitality, with a little more heart.</span><span>© {new Date().getFullYear()}</span></footer>}
    </div>
    </CurrencyContext.Provider>
  );
}
