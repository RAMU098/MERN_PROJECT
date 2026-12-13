const Search = require("./models/SavedSearch"),
  Notification = require("./models/Notification");
function matches(p, k, v) {
  const includes = (value) =>
    String(value ?? "")
      .toLowerCase()
      .includes(v.toLowerCase());
  if (k === "search")
    return [
      "title",
      "city",
      "state",
      "locality",
      "address",
      "postalCode",
      "country",
      "description",
      "nearbyInfrastructure",
      "amenities",
      "propertyType",
    ].some((key) => includes(p[key]));
  if (k === "sort") return true;
  if (k === "amenity") return p.amenities.some(includes);
  if (["minArea", "maxArea", "minPrice", "maxPrice"].includes(k)) {
    const n = p[k.slice(3).toLowerCase()];
    return n != null && (k.startsWith("min") ? n >= +v : n <= +v);
  }
  if (["bedrooms", "bathrooms", "roadWidth"].includes(k)) return p[k] >= +v;
  return String(p[k]).toLowerCase() === v.toLowerCase();
}
module.exports = async (p) => {
  const users = new Set();
  for await (const s of Search.find({ user: { $ne: p.owner } })
    .lean()
    .cursor()) {
    if ([...new URLSearchParams(s.query)].every(([k, v]) => matches(p, k, v)))
      users.add(String(s.user));
  }
  for (const uid of users)
    await require("./services/notice").notice(
      uid,
      "Saved search match · " +
        p.title +
        " · " +
        p.city +
        " · ₹" +
        p.price.toLocaleString("en-IN"),
      "matches",
    );
};
