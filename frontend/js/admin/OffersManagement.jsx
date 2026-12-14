import { useEffect, useState } from "react";
import { Plus, Ticket } from "lucide-react";
import { z } from "zod";
import { api } from "../api.js";
import { AdminCard, AdminEmptyState, AdminPageHeader, AdminStatusBadge } from "./AdminComponents.jsx";

const offerSchema = z.object({
  code: z.string().trim().min(2).max(30),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500),
  discountPercent: z.coerce.number().min(1).max(90),
  validFrom: z.string().date(),
  validTo: z.string().date(),
}).refine((value) => value.validTo >= value.validFrom, "Valid-to date must be after valid-from");

export default function OffersManagement() {
  const [offers, setOffers] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setError("");
    try {
      const result = await api("/offers");
      setOffers(result.offers || []);
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { load(); }, []);

  async function createOffer(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    const form = event.currentTarget;
    const parsed = offerSchema.safeParse(Object.fromEntries(new FormData(form).entries()));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please check offer details.");
      return;
    }
    try {
      await api("/offers", { method: "POST", body: parsed.data });
      setMessage("Offer created.");
      form.reset();
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function toggleOffer(offer) {
    setError("");
    try {
      await api(`/offers/${offer._id}`, { method: "PATCH", body: { isActive: !offer.isActive } });
      setMessage(`${offer.code} is now ${offer.isActive ? "inactive" : "active"}.`);
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  return (
    <div className="management-page">
      <AdminPageHeader title="Offers & coupons" subtitle="Create stay promotions and manage their validity." />
      {error && <p className="admin-inline-error" role="alert">{error}</p>}
      {message && <p className="admin-inline-success" role="status">{message}</p>}
      <div className="management-room-layout">
        <AdminCard title="Create an offer">
          <form className="management-form" onSubmit={createOffer}>
            <label>Coupon code<input name="code" required maxLength={30} placeholder="STAY15" /></label>
            <label>Title<input name="title" required maxLength={120} /></label>
            <label>Description<textarea name="description" maxLength={500} rows={3} /></label>
            <label>Discount percent<input name="discountPercent" type="number" min="1" max="90" required /></label>
            <div><label>Valid from<input name="validFrom" type="date" required /></label><label>Valid to<input name="validTo" type="date" required /></label></div>
            <button className="admin-primary-button" type="submit"><Plus size={15} /> Create offer</button>
          </form>
        </AdminCard>
        <AdminCard title="Active promotions" noPadding>
          {offers.length === 0 ? <AdminEmptyState title="No offers" description="Create your first coupon offer." /> : (
            <div className="offers-list">
              {offers.map((offer) => (
                <article key={offer._id}>
                  <span><Ticket size={18} /></span>
                  <div><strong>{offer.code} · {offer.title}</strong><small>{offer.description || "No description"} · {offer.discountPercent}% off</small></div>
                  <div><strong>{new Date(offer.validFrom).toLocaleDateString("en-IN")}</strong><small>to {new Date(offer.validTo).toLocaleDateString("en-IN")}</small></div>
                  <AdminStatusBadge status={offer.isActive ? "Active" : "Inactive"} />
                  <button type="button" onClick={() => toggleOffer(offer)}>{offer.isActive ? "Deactivate" : "Activate"}</button>
                </article>
              ))}
            </div>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
