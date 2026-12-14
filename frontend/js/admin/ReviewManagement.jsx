import { useEffect, useMemo, useState } from "react";
import { MessageSquare, Search } from "lucide-react";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader } from "./AdminComponents.jsx";

export default function ReviewManagement() {
  const [reviews, setReviews] = useState([]);
  const [search, setSearch] = useState("");
  const [rating, setRating] = useState("All");
  const [response, setResponse] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const result = await api("/reviews");
      setReviews(result.reviews || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  const visible = useMemo(() => reviews.filter((review) => {
    const matchesRating = rating === "All" || review.rating === Number(rating);
    const haystack = `${review.title} ${review.comment} ${review.customer?.name || ""}`.toLowerCase();
    return matchesRating && haystack.includes(search.trim().toLowerCase());
  }), [reviews, search, rating]);

  async function respond(review) {
    const text = response[review._id]?.trim();
    if (!text || text.length < 2) {
      setError("Write a response of at least 2 characters.");
      return;
    }
    setError("");
    setMessage("");
    try {
      await api(`/reviews/${review._id}/response`, { method: "PATCH", body: { response: text } });
      setMessage("Review response saved.");
      setResponse((current) => ({ ...current, [review._id]: "" }));
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Guest reviews" subtitle="Monitor guest feedback and respond professionally." action={<span className="admin-section-label"><MessageSquare size={14} /> GUEST VOICE</span>} />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}
      <AdminCard noPadding>
        <div className="management-toolbar">
          <label className="management-search"><Search size={16} /><span className="sr-only">Search reviews</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search guest, title or comment" /></label>
          <label className="management-select"><span className="sr-only">Rating</span><select value={rating} onChange={(event) => setRating(event.target.value)}><option>All</option>{[5, 4, 3, 2, 1].map((item) => <option key={item} value={item}>{item} stars</option>)}</select></label>
        </div>
        {visible.length === 0 ? <AdminEmptyState title="No reviews found" description="Try changing the search or rating filter." /> : (
          <div className="review-list">
            {visible.map((review) => (
              <article key={review._id}>
                <div className="review-heading"><div><strong>{review.title}</strong><small>{review.customer?.name || "Guest"} · {new Date(review.createdAt).toLocaleDateString("en-IN")}</small></div><span>★ {review.rating}/5</span></div>
                <p>{review.comment}</p>
                {review.staffResponse && <blockquote><strong>Hotel response:</strong> {review.staffResponse}</blockquote>}
                <div className="review-response">
                  <label htmlFor={`response-${review._id}`} className="sr-only">Response to {review.title}</label>
                  <textarea id={`response-${review._id}`} value={response[review._id] || ""} onChange={(event) => setResponse((current) => ({ ...current, [review._id]: event.target.value }))} maxLength={2000} rows={2} placeholder={review.staffResponse ? "Update your response..." : "Write a response..."} />
                  <button type="button" onClick={() => respond(review)}>Save response</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
