export const PROPERTY_TYPES = [
  "Apartment",
  "House",
  "Villa",
  "Studio",
  "Plot",
  "Commercial",
];
export const LISTING_TYPES = ["Rent", "Sale"];
export const STATUS_BY_LISTING = {
  Rent: ["Available", "Rented"],
  Sale: ["Available", "Sold"],
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export function formatPrice(price, listingType) {
  let text;
  if (listingType === "Sale" && price >= 10000000)
    text = `₹${+(price / 10000000).toFixed(2)} Cr`;
  else if (listingType === "Sale" && price >= 100000)
    text = `₹${+(price / 100000).toFixed(2)} L`;
  else text = inr.format(price);
  return listingType === "Rent" ? `${text} / month` : text;
}

export function averageRating(reviews = []) {
  if (!reviews.length) return null;
  return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
}
