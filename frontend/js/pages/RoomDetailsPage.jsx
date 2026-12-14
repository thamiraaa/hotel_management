import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { CheckCircle2, Images, MapPin, ShieldCheck, Star } from "lucide-react";
import { api } from "../api.js";
import { Dialog } from "../components/ui/Dialog.jsx";
import { CurrencyContext, formatCurrency } from "../currencyContext.js";

const scoreLabels = [
  ["serviceRating", "Service"],
  ["cleanlinessRating", "Cleanliness"],
  ["facilitiesRating", "Facilities"],
  ["valueRating", "Value for money"],
];

const detailTabs = ["Overview", "Rooms", "Facilities", "Reviews", "Location", "Policies"];

export default function RoomDetailsPage() {
  const currency = useContext(CurrencyContext);
  const { roomId } = useParams();
  const location = useLocation();
  const [room, setRoom] = useState(null);
  const [hotel, setHotel] = useState({ destination: "Aurelia House, Bengaluru", address: "Bengaluru, Karnataka, India" });
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  const [showGallery, setShowGallery] = useState(false);
  const [activeTab, setActiveTab] = useState("Overview");

  useEffect(() => {
    let active = true;
    Promise.all([api(`/rooms/${encodeURIComponent(roomId)}`), api(`/reviews?roomId=${encodeURIComponent(roomId)}`)])
      .then(([roomResult, reviewResult]) => {
        if (!active) return;
        setRoom(roomResult.room || null);
        setHotel({ destination: roomResult.destination, address: roomResult.address });
        setReviews(reviewResult.reviews || []);
      })
      .catch((issue) => { if (active) setError(issue.message); });
    return () => { active = false; };
  }, [roomId]);

  const scores = useMemo(() => scoreLabels.map(([key, label]) => {
    const ratings = reviews.map((review) => review[key] || review.rating).filter(Number.isFinite);
    return { label, value: ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : 0 };
  }), [reviews]);

  const overall = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0;
  const highlights = [...new Set(reviews.filter((review) => review.rating >= 4).map((review) => review.title))].slice(0, 4);
  const images = room ? (room.imageUrls?.length ? room.imageUrls : room.imageUrl ? [room.imageUrl] : []) : [];
  const gallery = images.length ? Array.from({ length: 7 }, (_, index) => images[index % images.length]) : [];

  if (error) return <main className="page"><p className="form-error" role="alert">{error}</p><Link to="/rooms">Back to rooms</Link></main>;
  if (!room) return <main className="page"><p className="muted">Loading room details…</p></main>;

  return (
    <main className="page detail-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/rooms">Rooms</Link>
        <span aria-hidden="true">/</span>
        <span>{room.category}</span>
      </nav>

      <section className="detail-heading">
        <div>
          <p className="eyebrow">{hotel.destination}</p>
          <h1>{room.category}</h1>
          <p>Room {room.roomNumber} · Floor {room.floor ?? 1} · Up to {room.maxOccupancy} guests</p>
        </div>
        <div className="detail-rating">
          <strong>{overall ? overall.toFixed(1) : "New"}</strong>
          <span>{reviews.length ? `${reviews.length} verified stay${reviews.length === 1 ? "" : "s"}` : "Be the first to review"}</span>
        </div>
      </section>

      <section className={`photo-gallery${gallery.length ? "" : " photo-gallery-empty"}`} aria-label="Room photo gallery">
        {gallery.length
          ? gallery.map((image, index) => (
            <img
              key={`${image}-${index}`}
              src={image}
              alt={`${room.category} view ${index + 1}`}
              className={index === 0 ? "gallery-main" : "gallery-thumb"}
            />
          ))
          : (
            <div className="gallery-placeholder">
              <span aria-hidden="true">H</span>
              <p>Room photography coming soon</p>
            </div>
          )}
        {gallery.length > 0 && (
          <button type="button" className="button button-outline gallery-open" onClick={() => setShowGallery(true)}>
            <Images size={14} aria-hidden="true" /> See all photos ({gallery.length})
          </button>
        )}
      </section>

      <Dialog open={showGallery} onClose={() => setShowGallery(false)} title={`Photos · ${room.category}`}>
        <div className="gallery-modal-grid">
          {gallery.map((image, index) => (
            <img key={`${image}-modal-${index}`} src={image} alt={`${room.category} gallery photo ${index + 1}`} />
          ))}
        </div>
      </Dialog>

      <nav className="detail-tabs" aria-label="Room details">
        {detailTabs.map((tab) => (
          <a
            key={tab}
            href={`#detail-${tab.toLowerCase()}`}
            onClick={() => setActiveTab(tab)}
            className={activeTab === tab ? "font-semibold text-[#173446] border-b-2 border-[#bd9452] pb-1" : ""}
          >
            {tab}
          </a>
        ))}
        <Link className="button button-dark" to={`/booking/${room._id}`} state={{ dates: location.state?.dates }}>Reserve</Link>
      </nav>

      <div className="detail-content">
        <div className="detail-main">
          <section id="detail-overview" className="detail-section">
            <p className="eyebrow">OVERVIEW</p>
            <h2>A thoughtful place to settle in.</h2>
            <p>{room.description || "A calm, considered space with the essentials for a restful stay."}</p>
          </section>

          <section id="detail-rooms" className="detail-section">
            <p className="eyebrow">YOUR ROOM</p>
            <h2>{room.category}</h2>
            <p>Room {room.roomNumber} · {room.maxOccupancy} guest maximum · {formatCurrency(room.nightlyRate, currency)} per night · Status: {room.status}.</p>
          </section>

          <section id="detail-facilities" className="detail-section">
            <p className="eyebrow">FACILITIES</p>
            <h2>Considered comforts</h2>
            <div className="amenities">
              {room.amenities.map((amenity) => <span key={amenity}>{amenity}</span>)}
            </div>
          </section>

          <section id="detail-reviews" className="detail-section">
            <p className="eyebrow">GUEST REVIEWS</p>
            <h2>Reviews from completed stays</h2>
            {reviews.length ? reviews.map((review) => (
              <article className="guest-review" key={review._id}>
                <div>
                  <strong>{review.title}</strong>
                  <span className="inline-flex items-center gap-1">
                    <Star size={11} className="text-[#bd9452] fill-[#bd9452]" aria-hidden="true" />
                    {review.rating}/5 · {review.customer?.name || "Hotel guest"}
                  </span>
                </div>
                <p>{review.comment}</p>
                {review.staffResponse && (
                  <p className="mt-2 pl-3 border-l-2 border-[#bd9452] text-[11px] text-[#173446]">
                    <strong>HotelEase response:</strong> {review.staffResponse}
                  </p>
                )}
              </article>
            )) : <p className="muted">No reviews yet. Guests can leave one after checkout.</p>}
          </section>

          <section id="detail-location" className="detail-section">
            <p className="eyebrow">LOCATION</p>
            <h2>{hotel.destination}</h2>
            <p className="inline-flex items-center gap-2"><MapPin size={14} className="text-[#bd9452]" aria-hidden="true" /> {hotel.address}</p>
          </section>

          <section id="detail-policies" className="detail-section">
            <p className="eyebrow">POLICIES</p>
            <h2>Before you book</h2>
            <ul>
              <li>Check-in begins at 2:00 PM; check-out is at 11:00 AM. Dates are validated on the server before confirmation.</li>
              <li>Overlapping confirmed or checked-in reservations on the same room are automatically blocked.</li>
              <li>Server-side pricing adds 12% local tax; payment is recorded by hotel staff (no card numbers stored online).</li>
            </ul>
          </section>
        </div>

        <aside className="detail-sidebar">
          <section className="rating-card">
            <p className="eyebrow">GUEST SCORE</p>
            <div className="overall-score">{overall ? overall.toFixed(1) : "—"}<span>/ 5</span></div>
            <p>{reviews.length ? `Based on ${reviews.length} completed stay${reviews.length === 1 ? "" : "s"}` : "Scores appear after guests review a completed stay."}</p>
            {scores.map(({ label, value }) => (
              <div className="score-row" key={label}>
                <span>{label}</span>
                <strong>{value ? value.toFixed(1) : "—"}</strong>
                <div><i style={{ width: `${value ? (value / 5) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </section>

          <section className="rating-card">
            <p className="eyebrow">GUESTS WHO STAYED HERE LIKED</p>
            {highlights.length ? (
              <ul className="space-y-1.5 list-none pl-0">
                {highlights.map((highlight) => (
                  <li key={highlight} className="flex items-start gap-2">
                    <CheckCircle2 size={13} className="text-[#36744f] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{highlight}</span>
                  </li>
                ))}
              </ul>
            ) : <p>Guest highlights will appear after the first reviews.</p>}
            <p className="mt-3 pt-3 border-t border-[#eee] flex items-center gap-1.5 text-[10px] text-[#52636d]">
              <ShieldCheck size={13} className="text-[#bd9452]" aria-hidden="true" /> Verified stay reviews only
            </p>
          </section>
        </aside>
      </div>
    </main>
  );
}
