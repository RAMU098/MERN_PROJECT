export function draft(v) {
  const subject = [
    v.bedrooms && v.propertyType !== "Plot" ? v.bedrooms + "-bedroom" : "",
    v.propertyType || "Property",
  ]
    .filter(Boolean)
    .join(" ");
  const location = [v.locality, v.city].filter((s) => s?.trim()).join(", ");
  return [
    subject +
      (location ? " in " + location : "") +
      (v.listingType ? " for " + v.listingType.toLowerCase() : "") +
      ".",
    +v.area > 0
      ? "The listed area is " +
        Number(v.area).toLocaleString("en-IN") +
        " sq ft."
      : "",
    v.furnishing ? "Furnishing: " + v.furnishing + "." : "",
    v.amenities?.trim()
      ? "Listed amenities include " + v.amenities.trim() + "."
      : "",
    +v.price > 0
      ? "The asking " +
        (v.listingType === "Rent" ? "monthly rent" : "price") +
        " is ₹" +
        Number(v.price).toLocaleString("en-IN") +
        "."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
