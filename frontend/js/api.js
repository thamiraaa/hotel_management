import axios from "axios";

/*
 * Vulnerable vs Hardened (WAPT B.10 - Axios Domain Whitelist):
 * Vulnerable:
 *   axios.get(userSuppliedUrl, { withCredentials: true });
 *   // Sends HttpOnly session cookies to arbitrary or insecure HTTP hosts.
 * Hardened:
 *   getApiOrigin() restricts requests to same-origin or explicitly allowlisted HTTPS API origins.
 *   Axios interceptor checks every outgoing request before dispatch.
 */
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

const httpClient = axios.create({
  withCredentials: true,
  timeout: 15000,
});

httpClient.interceptors.request.use((config) => {
  // WAPT B.10: cookies are sent only to same-origin or explicitly allowlisted HTTPS API origins.
  const apiOrigin = getApiOrigin();
  config.baseURL = apiOrigin === window.location.origin ? "/api" : `${apiOrigin}/api`;
  if (!config.url?.startsWith("/") || config.url.startsWith("//")) {
    throw new Error("Invalid API path.");
  }
  return config;
});

export async function api(path, options = {}) {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Invalid API path.");
  const isFormData = options.body instanceof FormData;
  try {
    const response = await httpClient.request({
      url: path,
      method: options.method || "GET",
      headers: {
        ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
      data: options.body,
    });
    if (response.status === 204) return null;
    return response.data;
  } catch (err) {
    if (err.response) {
      const message = err.response.data?.error || `Request failed (${err.response.status})`;
      const error = new Error(message);
      error.status = err.response.status;
      throw error;
    }
    throw err;
  }
}

export function localDate(daysFromToday = 0) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
