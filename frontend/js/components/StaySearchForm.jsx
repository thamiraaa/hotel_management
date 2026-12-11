import { useState } from "react";
import { localDate } from "../api.js";
import { searchSchema } from "../schemas.js";

const defaultSearch = {
  destination: "Aurelia House, Bengaluru",
  checkIn: localDate(1),
  checkOut: localDate(2),
  adults: "1",
  rooms: "1",
};

export default function StaySearchForm({ initial = {}, onSearch, compact = false }) {
  const [values, setValues] = useState({ ...defaultSearch, ...initial });
  const [error, setError] = useState("");
  const change = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }));

  return <form className={`search-bar stay-search${compact ? " stay-search-compact" : ""}`} onSubmit={(event) => {
    event.preventDefault();
    const parsed = searchSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError("");
    onSearch(parsed.data);
  }}>
    <label>Destination<input name="destination" value={values.destination} onChange={change} maxLength="150" required /></label>
    <label>Check-in<input name="checkIn" type="date" value={values.checkIn} min={localDate()} onChange={change} required /></label>
    <label>Check-out<input name="checkOut" type="date" value={values.checkOut} min={values.checkIn} onChange={change} required /></label>
    <label>Adults<select name="adults" value={values.adults} onChange={change}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((number) => <option key={number} value={number}>{number}</option>)}</select></label>
    <label>Rooms<select name="rooms" value={values.rooms} onChange={change}>{[1, 2, 3, 4, 5].map((number) => <option key={number} value={number}>{number}</option>)}</select></label>
    <button className="button button-dark">Search</button>
    {error && <p className="form-error search-error" role="alert">{error}</p>}
  </form>;
}
