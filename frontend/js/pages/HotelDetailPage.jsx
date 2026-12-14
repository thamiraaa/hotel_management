import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BedDouble, Camera, Check, ChevronDown, CircleHelp,
  Dumbbell, Heart, Lightbulb, MapPin, MessageCircle, Pause, Play, Search,
  Send, ShieldCheck, Star, ThumbsUp, Utensils, Waves, Wifi, X,
} from "lucide-react";
import { api, localDate } from "../api.js";
import { searchSchema } from "../schemas.js";
import { useAuth } from "../useAuth.js";
import HotelMap from "../components/HotelMap.jsx";
import { CurrencyContext, formatCurrency } from "../currencyContext.js";

const tabs = [
  ["Overview", "detail-overview"],
  ["Rooms", "detail-rooms"],
  ["Trip recommendations", "detail-recommendations"],
  ["Facilities", "detail-facilities"],
  ["Reviews", "detail-reviews"],
  ["Location", "detail-location"],
  ["Policies", "detail-policies"],
];
const scoreGroups = [
  ["service", "Service"],
  ["value", "Value for money"],
  ["cleanliness", "Cleanliness"],
  ["facilitiesScore", "Facilities"],
];
const flags = {
  India: "🇮🇳", "United Kingdom": "🇬🇧", Singapore: "🇸🇬", Australia: "🇦🇺",
  Canada: "🇨🇦", Germany: "🇩🇪", Japan: "🇯🇵", France: "🇫🇷",
};
const facilityIcons = {
  Dining: Utensils, Wellness: Waves, Connectivity: Wifi, Services: CircleHelp, Accessibility: Check,
};

function scoreLabel(score) {
  if (score >= 9) return "Exceptional";
  if (score >= 8) return "Excellent";
  if (score >= 7) return "Very good";
  if (score >= 6) return "Good";
  return "Fair";
}

function initialStay(searchParams, hotel) {
  return {
    destination: searchParams.get("destination") || `${hotel?.name || ""}, ${hotel?.city || ""}`.replace(/^, |, $/g, ""),
    checkIn: searchParams.get("checkIn") || localDate(1),
    checkOut: searchParams.get("checkOut") || localDate(2),
    adults: searchParams.get("guests") || "2",
    rooms: searchParams.get("rooms") || "1",
  };
}

function HotelSkeleton() {
  return <main className="hotel-detail-page" aria-label="Loading hotel details">
    <div className="hotel-detail-skeleton hotel-skeleton-search" />
    <div className="hotel-skeleton-line" />
    <div className="hotel-detail-skeleton hotel-skeleton-gallery" />
    <div className="hotel-skeleton-line hotel-skeleton-short" />
    <div className="hotel-skeleton-content"><div className="hotel-detail-skeleton" /><div className="hotel-detail-skeleton" /></div>
  </main>;
}

export default function HotelDetailPage() {
  const { hotelId } = useParams();
  const { user } = useAuth();
  const currency = useContext(CurrencyContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewMeta, setReviewMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [stay, setStay] = useState(() => initialStay(searchParams));
  const [suggestions, setSuggestions] = useState([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [guestsOpen, setGuestsOpen] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [busyRooms, setBusyRooms] = useState(false);
  const [saved, setSaved] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [slideshowIndex, setSlideshowIndex] = useState(0);
  const [slideshowPlaying, setSlideshowPlaying] = useState(true);
  const [reviewSort, setReviewSort] = useState("newest");
  const [reviewTraveler, setReviewTraveler] = useState("");
  const [reviewScore, setReviewScore] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [recommendationError, setRecommendationError] = useState("");
  const [recommendationsBusy, setRecommendationsBusy] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState("");
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [assistantMessages, setAssistantMessages] = useState([]);
  const suggestionTimer = useRef(null);
  const photoGridRef = useRef(null);

  const photos = useMemo(() => [
    ...(hotel?.images || []).map((image) => ({ ...image, type: "hotel" })),
    ...(hotel?.guestPhotos || []).map((image) => ({ ...image, type: "guest" })),
  ], [hotel]);
  const hotelPhotos = useMemo(() => (hotel?.images || []).map((image) => image.url), [hotel]);

  const fetchRooms = useCallback(async (criteria = stay) => {
    if (!hotelId) return;
    setBusyRooms(true);
    try {
      const params = new URLSearchParams({
        checkIn: criteria.checkIn,
        checkOut: criteria.checkOut,
        guests: criteria.adults,
      });
      const result = await api(`/hotels/${encodeURIComponent(hotelId)}/rooms?${params}`);
      setRooms(result.rooms || []);
    } catch (issue) {
      setSearchError(issue.message);
    } finally {
      setBusyRooms(false);
    }
  }, [hotelId, stay]);

  const fetchReviews = useCallback(async (page = 1) => {
    if (!hotelId) return;
    try {
      const params = new URLSearchParams({ page: String(page), limit: "8", sort: reviewSort });
      if (reviewTraveler) params.set("travelerType", reviewTraveler);
      if (reviewScore) params.set("minScore", reviewScore);
      const result = await api(`/hotels/${encodeURIComponent(hotelId)}/reviews?${params}`);
      setReviews(result.reviews || []);
      setReviewMeta({ page: result.page, pages: result.pages, total: result.total });
    } catch (issue) {
      setError(issue.message);
    }
  }, [hotelId, reviewSort, reviewTraveler, reviewScore]);

  useEffect(() => {
    let active = true;
    setError("");
    setHotel(null);
    Promise.all([
      api(`/hotels/${encodeURIComponent(hotelId)}`),
      api(`/hotels/${encodeURIComponent(hotelId)}/reviews?page=1&limit=8&sort=newest`),
      api(`/hotels/${encodeURIComponent(hotelId)}/rooms`),
    ]).then(([hotelResult, reviewResult, roomResult]) => {
      if (!active) return;
      setHotel(hotelResult.hotel);
      setSaved(Boolean(hotelResult.hotel.isWishlisted));
      setReviews(reviewResult.reviews || []);
      setReviewMeta({ page: reviewResult.page, pages: reviewResult.pages, total: reviewResult.total });
      setRooms(roomResult.rooms || []);
      setStay((current) => ({
        ...initialStay(searchParams, hotelResult.hotel),
        ...current,
        destination: current.destination || `${hotelResult.hotel.name}, ${hotelResult.hotel.city}`,
      }));
    }).catch((issue) => { if (active) setError(issue.message); });
    return () => { active = false; };
  }, [hotelId, searchParams]);

  useEffect(() => {
    if (!user || !hotelId) return;
    api("/wishlist")
      .then(({ hotels: savedHotels }) => setSaved(savedHotels.some((item) => String(item._id) === hotelId)))
      .catch((issue) => setError(issue.message));
  }, [user, hotelId]);

  useEffect(() => {
    if (!hotelPhotos.length || !slideshowPlaying) return undefined;
    const timer = window.setInterval(() => setSlideshowIndex((index) => (index + 1) % hotelPhotos.length), 3600);
    return () => window.clearInterval(timer);
  }, [hotelPhotos, slideshowPlaying]);

  useEffect(() => {
    if (!suggestOpen || stay.destination.trim().length < 2) {
      setSuggestions([]);
      return undefined;
    }
    window.clearTimeout(suggestionTimer.current);
    suggestionTimer.current = window.setTimeout(() => {
      api(`/hotels/suggest?q=${encodeURIComponent(stay.destination.trim())}`)
        .then(({ suggestions: results }) => setSuggestions(results || []))
        .catch(() => setSuggestions([]));
    }, 250);
    return () => window.clearTimeout(suggestionTimer.current);
  }, [stay.destination, suggestOpen]);

  useEffect(() => {
    if (!hotelId) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const selected = tabs.find(([, id]) => id === visible.target.id);
      if (selected) setActiveTab(selected[0]);
    }, { rootMargin: "-145px 0px -65% 0px", threshold: [0.05, 0.3, 0.6] });
    tabs.forEach(([, id]) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, [hotelId, hotel]);

  useEffect(() => {
    if (hotelId) fetchReviews(1);
  }, [fetchReviews, hotelId]);

  useEffect(() => {
    if (!galleryOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setGalleryOpen(false);
      if (event.key === "ArrowRight") setPhotoIndex((index) => (index + 1) % photos.length);
      if (event.key === "ArrowLeft") setPhotoIndex((index) => (index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [galleryOpen, photos.length]);

  const highlights = useMemo(() => {
    if (!hotel) return [];
    return [
      ["service", "Welcoming service"],
      ["cleanliness", "Comfortable, clean rooms"],
      ["facilitiesScore", "Thoughtful facilities"],
    ].sort((a, b) => (hotel[b[0]] || 0) - (hotel[a[0]] || 0)).slice(0, 3).map(([field, title]) => ({
      title,
      score: hotel[field] || 0,
      quote: reviews.find((review) => (review[field] || review.rating) >= 8)?.comment || "Guest feedback will appear as stays are reviewed.",
    }));
  }, [hotel, reviews]);

  function updateStay(key, value) {
    setStay((current) => ({ ...current, [key]: value }));
  }

  async function submitSearch(event) {
    event.preventDefault();
    setSearchError("");
    const parsed = searchSchema.safeParse(stay);
    if (!parsed.success) {
      setSearchError(parsed.error.issues[0]?.message || "Check your stay details.");
      return;
    }
    try {
      const query = encodeURIComponent(stay.destination.trim());
      const { hotels: matches } = await api(`/hotels/search?q=${query}`);
      const destinationHotel = selectedSuggestion
        || matches.find((item) => String(item._id) === hotelId)
        || matches[0];
      if (!destinationHotel) {
        setSearchError("No matching hotel found. Try another destination.");
        return;
      }
      const search = new URLSearchParams({
        destination: stay.destination,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        guests: stay.adults,
        rooms: stay.rooms,
      });
      if (String(destinationHotel._id) !== hotelId) {
        navigate(`/hotels/${destinationHotel._id}?${search}`);
        return;
      }
      await fetchRooms(stay);
      navigate(`${location.pathname}?${search}`, { replace: true });
    } catch (issue) {
      setSearchError(issue.message);
    }
  }

  async function toggleWishlist() {
    if (!user) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    try {
      if (saved) await api(`/wishlist/${encodeURIComponent(hotelId)}`, { method: "DELETE" });
      else await api(`/wishlist/${encodeURIComponent(hotelId)}`, { method: "POST", body: {} });
      setSaved(!saved);
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function voteHelpful(review) {
    if (!user) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    try {
      const result = await api(`/hotels/${hotelId}/reviews/${review._id}/helpful`, { method: "POST", body: {} });
      setReviews((items) => items.map((item) => String(item._id) === String(review._id)
        ? { ...item, helpfulVotes: result.helpfulVotes }
        : item));
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function loadRecommendations() {
    if (!user) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    setRecommendationsBusy(true);
    setRecommendationError("");
    try {
      const result = await api("/ai", {
        method: "POST",
        body: {
          question: `Suggest a few concise, practical trip recommendations for someone staying at ${hotel.name}. Include whether it suits couples, families, or business travelers and nearby things to do. Be honest if details are missing.`,
          context: `${hotel.name}; ${hotel.address}, ${hotel.city}, ${hotel.country}. ${hotel.description}. Nearby: ${(hotel.nearby || []).map((place) => `${place.name} (${place.distanceKm} km)`).join(", ")}.`,
        },
      });
      setRecommendations(result.answer);
    } catch (issue) {
      setRecommendationError(issue.message);
    } finally {
      setRecommendationsBusy(false);
    }
  }

  async function sendAssistant(event) {
    event.preventDefault();
    const question = assistantInput.trim();
    if (question.length < 3 || assistantBusy) return;
    setAssistantInput("");
    setAssistantError("");
    setAssistantMessages((items) => [...items, { role: "user", text: question }]);
    setAssistantBusy(true);
    try {
      if (!user) throw new Error("Please sign in to chat with HotelEase Concierge.");
      const result = await api("/ai", {
        method: "POST",
        body: { question, context: `${hotel.name}, ${hotel.address}, ${hotel.city}. ${hotel.description}` },
      });
      setAssistantMessages((items) => [...items, { role: "assistant", text: result.answer }]);
    } catch (issue) {
      setAssistantError(issue.message);
    } finally {
      setAssistantBusy(false);
    }
  }

  if (error && !hotel) return <main className="page"><p className="form-error" role="alert">{error}</p><Link className="text-link" to="/hotels">Back to hotels</Link></main>;
  if (!hotel) return <HotelSkeleton />;

  const mainPhotos = hotel.images || [];
  const guestPhotos = hotel.guestPhotos || [];
  const slideshowPhoto = mainPhotos[slideshowIndex] || mainPhotos[0];
  const galleryTiles = Array.from({ length: 5 }, (_, index) => mainPhotos[(index + 1) % Math.max(1, mainPhotos.length)]).filter(Boolean);

  return (
    <main className="hotel-detail-page">
      <section className="hotel-search-strip" aria-label="Search stays">
        <form className="hotel-search-form" onSubmit={submitSearch} noValidate>
          <div className="hotel-destination-field">
            <label htmlFor="hotel-destination"><Search size={17} aria-hidden="true" /> Hotel or destination</label>
            <input id="hotel-destination" value={stay.destination} onFocus={() => setSuggestOpen(true)} onBlur={() => window.setTimeout(() => setSuggestOpen(false), 140)} onChange={(event) => { updateStay("destination", event.target.value); setSelectedSuggestion(null); }} maxLength={150} autoComplete="off" />
            {suggestOpen && suggestions.length > 0 && <ul className="hotel-suggestions" role="listbox">{suggestions.map((suggestion) => (
              <li key={suggestion._id}><button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { updateStay("destination", `${suggestion.name}, ${suggestion.city}`); setSelectedSuggestion(suggestion); setSuggestions([]); setSuggestOpen(false); }}><MapPin size={15} aria-hidden="true" /><span><strong>{suggestion.name}</strong><small>{suggestion.city}, {suggestion.country}</small></span></button></li>
            ))}</ul>}
          </div>
          <label className="hotel-date-field"><span>Check-in</span><input type="date" min={localDate()} value={stay.checkIn} onChange={(event) => updateStay("checkIn", event.target.value)} /></label>
          <label className="hotel-date-field"><span>Check-out</span><input type="date" min={stay.checkIn} value={stay.checkOut} onChange={(event) => updateStay("checkOut", event.target.value)} /></label>
          <div className="hotel-guests-field">
            <button type="button" className="hotel-guests-button" aria-expanded={guestsOpen} onClick={() => setGuestsOpen(!guestsOpen)}><span>Guests &amp; rooms</span><strong>{stay.adults} adults, {stay.rooms} room{stay.rooms === "1" ? "" : "s"}</strong><ChevronDown size={15} /></button>
            {guestsOpen && <div className="hotel-guests-popover">
              {[["adults", "Adults", 12], ["rooms", "Rooms", 5]].map(([key, title, max]) => (
                <div className="hotel-counter" key={key}><span>{title}</span><button type="button" aria-label={`Decrease ${title.toLowerCase()}`} disabled={Number(stay[key]) <= 1} onClick={() => updateStay(key, String(Math.max(1, Number(stay[key]) - 1)))}>−</button><strong>{stay[key]}</strong><button type="button" aria-label={`Increase ${title.toLowerCase()}`} disabled={Number(stay[key]) >= max} onClick={() => updateStay(key, String(Math.min(max, Number(stay[key]) + 1)))}>+</button></div>
              ))}
              <button type="button" className="button hotel-guests-done" onClick={() => setGuestsOpen(false)}>Done</button>
            </div>}
          </div>
          <button type="submit" className="button hotel-search-submit"><Search size={17} aria-hidden="true" /> SEARCH</button>
        </form>
        {searchError && <p className="hotel-search-error" role="alert">{searchError}</p>}
      </section>

      <div className="hotel-detail-wrap">
        <div className="hotel-breadcrumbs">
          <nav aria-label="Breadcrumb"><Link to="/">Home</Link><span>›</span><Link to="/hotels">{hotel.country} Hotels ({hotel.countryHotelCount})</Link><span>›</span><Link to={`/hotels?q=${encodeURIComponent(hotel.city)}`}>{hotel.city} Hotels ({hotel.cityHotelCount})</Link><span>›</span><span>Book {hotel.name}</span></nav>
          <Link to={`/hotels?q=${encodeURIComponent(hotel.city)}`}>See all {hotel.cityHotelCount} properties in {hotel.city} <ArrowRight size={14} /></Link>
        </div>

        <section className="hotel-photo-gallery" ref={photoGridRef} aria-label={`${hotel.name} photos`}>
          <button type="button" className="hotel-photo-main" onClick={() => { setPhotoIndex(0); setGalleryOpen(true); }}>
            <img src={mainPhotos[0]?.url} alt={mainPhotos[0]?.alt || `${hotel.name} hotel`} />
            <span className="hotel-photo-open"><Camera size={16} aria-hidden="true" /> See all photos</span>
          </button>
          <div className="hotel-photo-slideshow">
            <button type="button" className="hotel-photo-tile" onClick={() => { setPhotoIndex(slideshowIndex); setGalleryOpen(true); }}>
              <img src={slideshowPhoto?.url} alt={slideshowPhoto?.alt || `${hotel.name} guest favourite`} />
              <span className="hotel-review-quote"><Star size={12} fill="currentColor" aria-hidden="true" /> {reviews[0]?.comment || "A lovely place to settle in."}</span>
            </button>
            <button className="hotel-slideshow-control" type="button" aria-label={slideshowPlaying ? "Pause photo slideshow" : "Play photo slideshow"} onClick={() => setSlideshowPlaying(!slideshowPlaying)}>{slideshowPlaying ? <Pause size={13} /> : <Play size={13} />}</button>
          </div>
          {galleryTiles.slice(0, 4).map((photo, index) => (
            <button className="hotel-photo-tile" type="button" key={`${photo.url}-${index}`} onClick={() => { setPhotoIndex(index + 1); setGalleryOpen(true); }}>
              <img src={photo.url} alt={photo.alt || `${hotel.name} view ${index + 2}`} loading="lazy" />
            </button>
          ))}
          <button className="hotel-photo-tile hotel-guest-photos" type="button" onClick={() => { setPhotoIndex(Math.max(0, mainPhotos.length)); setGalleryOpen(true); }}>
            <img src={guestPhotos[0]?.url || mainPhotos[mainPhotos.length - 1]?.url} alt={`${hotel.name} guest photos`} loading="lazy" />
            <span>+{hotel.guestPhotoCount || guestPhotos.length} Guest photos</span>
          </button>
        </section>

        {galleryOpen && <div className="hotel-lightbox" role="dialog" aria-modal="true" aria-label={`${hotel.name} photo gallery`} onMouseDown={(event) => { if (event.target === event.currentTarget) setGalleryOpen(false); }}>
          <div className="hotel-lightbox-header"><span>{photoIndex + 1} / {photos.length} · {photos[photoIndex]?.type === "guest" ? "Guest photos" : hotel.name}</span><button type="button" aria-label="Close gallery" onClick={() => setGalleryOpen(false)}><X /></button></div>
          <div className="hotel-lightbox-stage">
            <button type="button" aria-label="Previous photo" onClick={() => setPhotoIndex((index) => (index - 1 + photos.length) % photos.length)}><ArrowLeft /></button>
            <img src={photos[photoIndex]?.url} alt={photos[photoIndex]?.alt || `${hotel.name} photo ${photoIndex + 1}`} />
            <button type="button" aria-label="Next photo" onClick={() => setPhotoIndex((index) => (index + 1) % photos.length)}><ArrowRight /></button>
          </div>
          <div className="hotel-lightbox-thumbs">{photos.slice(0, 24).map((photo, index) => <button type="button" className={index === photoIndex ? "is-active" : ""} key={`${photo.url}-${index}`} onClick={() => setPhotoIndex(index)} aria-label={`Show photo ${index + 1}`}><img src={photo.url} alt="" /></button>)}</div>
        </div>}

        <nav className="hotel-detail-tabs" aria-label="Hotel information">
          {tabs.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => setActiveTab(label)} className={activeTab === label ? "is-active" : ""}>{label}</a>)}
        </nav>

        <div className="hotel-detail-columns">
          <div className="hotel-detail-main">
            <section id="detail-overview" className="hotel-overview-section">
              <article className="hotel-header-card">
                <div className="hotel-name-block">
                  <p className="eyebrow">{hotel.city.toUpperCase()} · {hotel.country.toUpperCase()}</p>
                  <div className="hotel-title-row"><h1>{hotel.name}</h1><span className="hotel-stars" aria-label={`${hotel.stars} star hotel`}>{Array.from({ length: hotel.stars }, (_, index) => <Star key={index} size={16} fill="currentColor" aria-hidden="true" />)}</span></div>
                  <p className="hotel-address"><MapPin size={15} aria-hidden="true" /> {hotel.address}, {hotel.city}, {hotel.country}</p>
                  <a className="hotel-see-area" href="#detail-location">SEE AREA <ArrowRight size={13} aria-hidden="true" /></a>
                </div>
                <button type="button" className={`hotel-wishlist${saved ? " is-saved" : ""}`} onClick={toggleWishlist} aria-label={saved ? "Remove from wishlist" : "Save to wishlist"} title={user ? "Save this stay" : "Sign in to save this stay"}><Heart fill={saved ? "currentColor" : "none"} /></button>
              </article>
              <article className="hotel-highlights-card">
                <div className="hotel-section-heading"><div><p className="eyebrow">A LITTLE MORE TO LOVE</p><h2>Highlights</h2></div><span className="hotel-highlights-rating"><Star size={13} fill="currentColor" /> {hotel.score ? hotel.score.toFixed(1) : "New"} guest score</span></div>
                <div className="hotel-highlights-list">{highlights.map((item) => (
                  <div className="hotel-highlight-item" key={item.title}>
                    <span className="hotel-highlight-thumb"><img src={mainPhotos[1]?.url || mainPhotos[0]?.url} alt="" /><span><Check size={12} /></span></span>
                    <div><h3>{item.title}</h3><p>Guests rated this {item.score ? `${item.score.toFixed(1)} out of 10` : "highly"}.</p><blockquote>“{item.quote}”</blockquote></div>
                  </div>
                ))}</div>
              </article>
            </section>

            <section id="detail-rooms" className="hotel-detail-section">
              <div className="hotel-section-heading"><div><p className="eyebrow">FIND YOUR FIT</p><h2>Rooms for your stay</h2></div><span className="muted">{rooms.length} available</span></div>
              {busyRooms ? <div className="hotel-room-skeleton" aria-label="Checking room availability" />
                : rooms.length ? <div className="hotel-rooms-list">{rooms.map((room) => (
                  <article className="hotel-room-card" key={room._id}>
                    <img src={room.imageUrls?.[0] || room.imageUrl || mainPhotos[0]?.url} alt={`${room.category} at ${hotel.name}`} loading="lazy" />
                    <div className="hotel-room-copy"><h3>{room.category}</h3><p>{room.description}</p><div className="hotel-room-facts"><span><BedDouble size={14} /> {room.amenities?.find((item) => /bed/i.test(item)) || "Comfortable bed"}</span><span><UsersIcon /> Up to {room.maxOccupancy} guests</span></div><div className="hotel-amenity-chips">{(room.amenities || []).slice(0, 4).map((amenity) => <span key={amenity}>{amenity}</span>)}</div></div>
                    <div className="hotel-room-price"><span>Available for these dates</span><strong>{formatCurrency(room.nightlyRate, currency)}<small> / night</small></strong><Link className="button hotel-primary-button" to={`/booking/${room._id}`} state={{ dates: { checkIn: stay.checkIn, checkOut: stay.checkOut, adults: stay.adults, rooms: stay.rooms } }}>Reserve</Link></div>
                  </article>
                ))}</div> : <div className="hotel-empty-rooms"><BedDouble size={26} /><h3>No rooms available for these dates</h3><p>Try changing your dates or guest count to see other options.</p></div>}
              {searchError && <p className="form-error" role="alert">{searchError}</p>}
            </section>

            <section id="detail-recommendations" className="hotel-detail-section hotel-recommendations-section">
              <div className="hotel-section-heading"><div><p className="eyebrow">LOCAL KNOW-HOW</p><h2>Trip recommendations</h2></div><Lightbulb size={22} aria-hidden="true" /></div>
              <p>Get a few ideas tailored to this hotel, its neighbourhood, and the kind of trip you have in mind.</p>
              {!recommendations && <button className="button hotel-outline-button" type="button" onClick={loadRecommendations} disabled={recommendationsBusy}>{recommendationsBusy ? "Preparing ideas…" : "Ask the HotelEase concierge"}</button>}
              {recommendationError && <p className="form-error" role="alert">{recommendationError}</p>}
              {recommendations && <div className="hotel-ai-answer"><ShieldCheck size={16} /><p>{recommendations}</p></div>}
            </section>

            <section id="detail-facilities" className="hotel-detail-section">
              <div className="hotel-section-heading"><div><p className="eyebrow">THOUGHTFUL EXTRAS</p><h2>Facilities</h2></div></div>
              <div className="hotel-facility-grid">{Object.entries((hotel.facilities || []).reduce((groups, item) => {
                groups[item.category] = [...(groups[item.category] || []), item.name];
                return groups;
              }, {})).map(([category, items]) => {
                const Icon = facilityIcons[category] || CircleHelp;
                return <article className="hotel-facility-group" key={category}><h3><Icon size={17} /> {category}</h3>{items.map((item) => <p key={item}><Check size={14} />{item}</p>)}</article>;
              })}</div>
            </section>

            <section id="detail-reviews" className="hotel-detail-section">
              <div className="hotel-section-heading"><div><p className="eyebrow">WORDS FROM OUR GUESTS</p><h2>Guest reviews</h2></div><span className="hotel-review-total">{reviewMeta.total} reviews</span></div>
              <div className="hotel-review-filters">
                <label>Traveler type<select value={reviewTraveler} onChange={(event) => setReviewTraveler(event.target.value)}><option value="">All travelers</option>{["Couple", "Family", "Solo", "Business", "Friends"].map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Minimum score<select value={reviewScore} onChange={(event) => setReviewScore(event.target.value)}><option value="">Any score</option><option value="9">9+ Excellent</option><option value="8">8+ Very good</option><option value="7">7+ Good</option></select></label>
                <label>Sort by<select value={reviewSort} onChange={(event) => setReviewSort(event.target.value)}><option value="newest">Newest</option><option value="highest">Highest score</option></select></label>
              </div>
              {reviews.length ? <div className="hotel-review-list">{reviews.map((review) => (
                <article className="hotel-review-card" key={review._id}>
                  <div className="hotel-review-author"><span className="hotel-review-avatar">{review.reviewerName?.slice(0, 1) || "G"}</span><div><strong>{review.reviewerName || "Hotel guest"}</strong><span>{flags[review.country] || "🌍"} {review.country || "Guest"} · {review.travelerType}</span></div></div>
                  <div className="hotel-review-content"><div className="hotel-review-title"><h3>{review.title}</h3><span className="hotel-review-score">{Number(review.rating).toFixed(1)}</span></div><p>{review.comment}</p><div className="hotel-review-foot"><span>{review.verified ? <><ShieldCheck size={13} /> Verified guest</> : "Illustrative demo review"} · {new Date(review.createdAt).toLocaleDateString()}</span><button type="button" onClick={() => voteHelpful(review)}><ThumbsUp size={14} /> Helpful ({review.helpfulVotes || 0})</button></div></div>
                </article>
              ))}</div> : <div className="hotel-empty-rooms">No reviews match these filters yet. Adjust the filters to see more guest feedback.</div>}
              {reviewMeta.pages > 1 && <div className="hotel-pagination"><button type="button" disabled={reviewMeta.page <= 1} onClick={() => fetchReviews(reviewMeta.page - 1)}>Previous</button><span>Page {reviewMeta.page} of {reviewMeta.pages}</span><button type="button" disabled={reviewMeta.page >= reviewMeta.pages} onClick={() => fetchReviews(reviewMeta.page + 1)}>Next</button></div>}
            </section>

            <section id="detail-location" className="hotel-detail-section">
              <div className="hotel-section-heading"><div><p className="eyebrow">FIND YOUR WAY</p><h2>Location</h2></div></div>
              <p className="hotel-location-address"><MapPin size={16} /> {hotel.address}, {hotel.city}, {hotel.country}</p>
              <HotelMap hotel={hotel} />
              <div className="hotel-nearby-list">{(hotel.nearby || []).map((place) => <span key={place.name}><MapPin size={13} /> {place.name}<strong>{place.distanceKm} km</strong></span>)}</div>
            </section>

            <section id="detail-policies" className="hotel-detail-section hotel-policies">
              <div className="hotel-section-heading"><div><p className="eyebrow">GOOD TO KNOW</p><h2>Policies</h2></div></div>
              {Object.entries({ "Check-in": hotel.policies?.checkIn, "Check-out": hotel.policies?.checkOut, Cancellation: hotel.policies?.cancellation, Children: hotel.policies?.children, Pets: hotel.policies?.pets, Payment: hotel.policies?.payment }).map(([label, value]) => <article key={label}><h3>{label}</h3><p>{value}</p></article>)}
            </section>
          </div>

          <aside className="hotel-detail-sidebar">
            <section className="hotel-score-card">
              <p className="eyebrow">GUEST REVIEW SCORE</p>
              <div className="hotel-score-head"><strong>{hotel.score ? hotel.score.toFixed(1) : "—"}</strong><span>{hotel.score ? scoreLabel(hotel.score) : "New"}</span></div>
              <p>{hotel.count} {hotel.count === 1 ? "review" : "reviews"} from guests</p>
              <a href="#detail-reviews">See all reviews <ArrowRight size={13} /></a>
              <div className="hotel-score-bars">{scoreGroups.map(([field, title]) => <div className="hotel-score-bar" key={field}><div><span>{title}</span><strong>{hotel[field] ? hotel[field].toFixed(1) : "—"}</strong></div><span className="hotel-progress"><i style={{ width: `${hotel[field] ? Math.min(100, hotel[field] * 10) : 0}%` }} /></span></div>)}</div>
            </section>
            <section className="hotel-liked-card">
              <h2>Guests who stayed here liked</h2>
              <div className="hotel-liked-quotes">{reviews.slice(0, 6).map((review) => <blockquote key={review._id}><span>“{review.comment}”</span><cite>{flags[review.country] || "🌍"} {review.reviewerName} · {review.country || "Guest"}</cite></blockquote>)}</div>
            </section>
          </aside>
        </div>
      </div>

      <button className="hotel-assistant-launch" type="button" aria-label="Open HotelEase Concierge" onClick={() => setAssistantOpen(!assistantOpen)}><MessageCircle /></button>
      {assistantOpen && <section className="hotel-assistant-panel" aria-label="HotelEase Concierge chat">
        <header><div><span className="hotel-assistant-icon"><Lightbulb size={16} /></span><div><strong>HotelEase Concierge</strong><small>Ask about {hotel.name}</small></div></div><button type="button" aria-label="Close concierge" onClick={() => setAssistantOpen(false)}><X size={18} /></button></header>
        <div className="hotel-assistant-messages" aria-live="polite">
          {!assistantMessages.length && <p className="hotel-assistant-welcome">Hello! Ask me about this hotel's rooms, location, facilities, or policies.</p>}
          {assistantMessages.map((message, index) => <p className={`hotel-assistant-message ${message.role}`} key={`${message.role}-${index}`}>{message.text}</p>)}
          {assistantBusy && <p className="muted">Concierge is thinking…</p>}
          {assistantError && <p className="form-error" role="alert">{assistantError} {!user && <Link to="/login" state={{ from: location.pathname }}>Sign in</Link>}</p>}
        </div>
        <form onSubmit={sendAssistant}><input value={assistantInput} onChange={(event) => setAssistantInput(event.target.value)} placeholder="Ask a question…" maxLength={1000} aria-label="Ask the concierge" /><button type="submit" disabled={assistantBusy} aria-label="Send question"><Send size={17} /></button></form>
      </section>}
    </main>
  );
}

function UsersIcon() {
  return <span aria-hidden="true">♙</span>;
}
