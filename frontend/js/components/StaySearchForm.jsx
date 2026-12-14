import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";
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
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(searchSchema),
    defaultValues: { ...defaultSearch, ...initial },
  });

  const checkInValue = watch("checkIn") || localDate(1);
  const firstError = Object.values(errors)[0]?.message;

  return (
    <form
      className={`search-bar stay-search${compact ? " stay-search-compact" : ""}`}
      onSubmit={handleSubmit((values) => onSearch(values))}
      noValidate
    >
      <label>
        Destination
        <input {...register("destination")} maxLength={150} required />
      </label>
      <label>
        Check-in
        <input type="date" min={localDate()} {...register("checkIn")} required />
      </label>
      <label>
        Check-out
        <input type="date" min={checkInValue} {...register("checkOut")} required />
      </label>
      <label>
        Adults
        <select {...register("adults")}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((number) => (
            <option key={number} value={String(number)}>{number}</option>
          ))}
        </select>
      </label>
      <label>
        Rooms
        <select {...register("rooms")}>
          {[1, 2, 3, 4, 5].map((number) => (
            <option key={number} value={String(number)}>{number}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="button button-dark">
        <Search size={14} aria-hidden="true" /> Search
      </button>
      {firstError && <p className="form-error search-error" role="alert">{firstError}</p>}
    </form>
  );
}
