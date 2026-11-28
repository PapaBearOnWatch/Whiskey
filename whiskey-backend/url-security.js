import dns from "node:dns";
import ipaddr from "ipaddr.js";

const TRACKING_PARAMETERS = new Set([
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid"
]);

export class UnsafeUrlError extends Error {
  constructor(message) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export class InvalidUrlError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvalidUrlError";
  }
}

export function isPublicIPAddress(address) {
  try {
    let parsed = ipaddr.parse(address);
    if (parsed.kind() === "ipv6" && parsed.isIPv4MappedAddress()) {
      parsed = parsed.toIPv4Address();
    }
    return parsed.range() === "unicast";
  } catch {
    return false;
  }
}

export function parseHttpsUrl(input) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new InvalidUrlError("Enter a valid URL.");
  }

  if (url.protocol !== "https:") {
    throw new UnsafeUrlError("Only HTTPS article URLs can be submitted.");
  }
  if (url.port && url.port !== "443") {
    throw new UnsafeUrlError("Only the standard HTTPS port is allowed for article retrieval.");
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("URLs containing usernames or passwords are not allowed.");
  }
  if (!url.hostname) {
    throw new UnsafeUrlError("The URL must include a hostname.");
  }

  return url;
}

export function normalizeArticleUrl(input) {
  const url = parseHttpsUrl(input);
  url.hash = "";
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";

  for (const key of [...url.searchParams.keys()]) {
    const normalizedKey = key.toLowerCase();
    if (normalizedKey.startsWith("utm_") || TRACKING_PARAMETERS.has(normalizedKey)) {
      url.searchParams.delete(key);
    }
  }

  return url.href;
}

export async function resolvePublicAddresses(hostname) {
  let addresses;
  try {
    addresses = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error("The hostname could not be resolved.");
  }

  const publicAddresses = addresses.filter(({ address }) => isPublicIPAddress(address));
  if (publicAddresses.length === 0) {
    throw new UnsafeUrlError("The URL resolves to no public network addresses and was blocked.");
  }

  return publicAddresses;
}