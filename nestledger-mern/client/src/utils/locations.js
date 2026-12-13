export const hasPoint = (p) =>
  Number.isFinite(p.latitude) && Number.isFinite(p.longitude);
export const address = (p) =>
  [
    ...new Set(
      [p.address, p.locality, p.city, p.state, p.postalCode, p.country].filter(
        Boolean,
      ),
    ),
  ].join(", ");
export const target = (p) =>
  hasPoint(p) ? p.latitude + "," + p.longitude : address(p);
export const mapLink = (p) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(target(p));
export const label = (p) =>
  !hasPoint(p)
    ? "Approximate area · no property coordinates"
    : p.demo || p.locationStatus === "approximate"
      ? "Approximate location"
      : p.locationStatus === "verified"
        ? "Location checked · ownership unverified"
        : "Owner-provided location · unverified";
export const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const lookups = new Map();
export async function locate(g, p) {
  if (hasPoint(p)) return { lat: p.latitude, lng: p.longitude };
  const query = address(p);
  if (!query) return null;
  if (!lookups.has(query))
    lookups.set(
      query,
      g
        .importLibrary("geocoding")
        .then(({ Geocoder }) => new Geocoder().geocode({ address: query }))
        .then((r) => r.results[0]?.geometry.location.toJSON() || null)
        .catch(() => null),
    );
  return lookups.get(query);
}
export function structured(input) {
  let search = input.trim().replace(/[.?]+$/, "");
  const out = {};
  if (/\b(rental|rent|lease)\b/i.test(search)) {
    out.listingType = "Rent";
    search = search.replace(/\b(rental|rent|lease)\b/i, "");
  }
  search = search
    .replace(/\b(show|find|me|please)\b/gi, " ")
    .replace(/IT parks/i, "IT park")
    .trim();
  const price = search.match(
    /(?:under|below|up to|less than)\s*(?:rs\.?|₹)?\s*([\d,.]+)\s*(lakhs?|lacs?|crores?|cr|k)?\b/i,
  );
  if (price) {
    const amount =
      Number(price[1].replaceAll(",", "")) *
      (/^l/i.test(price[2])
        ? 1e5
        : /^c/i.test(price[2])
          ? 1e7
          : /^k/i.test(price[2])
            ? 1000
            : 1);
    if (Number.isFinite(amount)) {
      out.maxPrice = String(amount);
      search = search.replace(price[0], "");
    }
  }
  search = search.replace(/(\d+)\s*(bhk|bedrooms?)\b/i, (_, n) => {
    out.bedrooms = n;
    return "";
  });
  search = search.replace(
    /\b(apartment|villa|house|studio|plot|land|flat)s?\b/i,
    (_, t) => {
      out.propertyType =
        { land: "Plot", flat: "Apartment" }[t.toLowerCase()] ||
        t[0].toUpperCase() + t.slice(1).toLowerCase();
      return "";
    },
  );
  if (out.propertyType === "Plot")
    search = search.replace(
      /\b(residential|commercial|agricultural|industrial)\b/i,
      (t) => {
        out.landCategory = t[0].toUpperCase() + t.slice(1).toLowerCase();
        return "";
      },
    );
  if (Object.keys(out).length)
    search = search
      .replace(/\b(find|a|an|in|near|for|me)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  return { ...out, search };
}
export function remember(term) {
  if (!term?.trim()) return;
  localStorage.setItem(
    "nestSearch",
    JSON.stringify([...new Set([term.trim(), ...recent()])].slice(0, 5)),
  );
}
export function recent() {
  try {
    return JSON.parse(localStorage.getItem("nestSearch")) || [];
  } catch {
    return [];
  }
}
