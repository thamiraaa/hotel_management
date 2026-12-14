import { AppError } from "./errors.js";

/*
 * Vulnerable vs Hardened (WAPT B.10 - SSRF Defense):
 * Vulnerable:
 *   const res = await fetch(process.env.AI_BASE_URL || req.body.url);
 *   // An attacker or misconfiguration can point this to http://169.254.169.254/latest/meta-data
 *   // or internal services like http://127.0.0.1:27017.
 * Hardened:
 *   assertAllowedOutboundUrl(url, ["api.openai.com"]);
 *   // Strictly enforces HTTPS, forbids embedded credentials or custom ports, and checks an exact host/suffix allowlist.
 */
export function assertAllowedOutboundUrl(rawUrl, allowedHosts = [], { allowSubdomainSuffixes = [] } = {}) {
  let endpoint;
  try {
    endpoint = new URL(rawUrl);
  } catch {
    throw new AppError("Configured outbound endpoint URL is invalid", 503);
  }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.port) {
    throw new AppError("Configured outbound endpoint must use standard HTTPS without credentials or custom ports", 503);
  }
  const host = endpoint.hostname.toLowerCase();
  const exactMatch = allowedHosts.some((allowed) => host === allowed.toLowerCase());
  const suffixMatch = allowSubdomainSuffixes.some((suffix) => {
    const clean = suffix.toLowerCase();
    return host.endsWith(clean) && host.length > clean.length;
  });
  if (!exactMatch && !suffixMatch) {
    throw new AppError("Configured outbound endpoint host is not on the allowlist", 503);
  }
  return endpoint.toString();
}
