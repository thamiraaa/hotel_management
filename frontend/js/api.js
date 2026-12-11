export function getApiOrigin() {
  const configured = import.meta.env.VITE_API_BASE_URL || "";
  if (!configured) return window.location.origin;

  const apiUrl = new URL(configured, window.location.origin);
  const allowedOrigins = new Set([
    window.location.origin,
    ...(import.meta.env.VITE_API_ALLOWED_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean),
  ]);
  if (!allowedOrigins.has(apiUrl.origin) || apiUrl.pathname !== "/" || apiUrl.search || apiUrl.hash) {
    throw new Error("The configured API host is not allowed.");
  }
  if (apiUrl.protocol !== "https:" && !["localhost", "127.0.0.1", "::1"].includes(apiUrl.hostname)) {
    throw new Error("The API must use HTTPS.");
  }
  return apiUrl.origin;
}

export async function api(path, options = {}) {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Invalid API path.");
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  // WAPT B.10: cookies are sent only to same-origin or explicitly allowlisted HTTPS API origins.
  const apiOrigin = getApiOrigin();
  const apiBase = apiOrigin === window.location.origin ? "" : apiOrigin;
  const response = await fetch(`${apiBase}/api${path}`, {
    ...options,
    headers,
    credentials: "include",
    body: options.body && !(options.body instanceof FormData) ? JSON.stringify(options.body) : options.body,
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export function localDate(daysFromToday = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
