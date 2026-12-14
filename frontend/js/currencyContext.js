import { createContext } from "react";

export const CurrencyContext = createContext("INR");

export function formatCurrency(amount, currency) {
  const value = Number(amount) || 0;
  return currency === "USD"
    ? `$${value.toFixed(2)}`
    : `≈ Rs. ${Math.round(value * 84).toLocaleString("en-IN")}`;
}
