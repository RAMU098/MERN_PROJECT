// Adds fictional listings. Safe to run many times: existing documents are never deleted
// or overwritten; a listing is only inserted if one with the same title + city is missing.
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Property = require("../models/Property");

const c = (name, n) => ({
  name,
  phone: `+91 90000 0${n}`,
  email: `${name.split(" ")[0].toLowerCase()}@example.test`,
});

const listings = [
  {
    title: "Sunlit 2 BHK near the tech corridor",
    description:
      "Bright corner flat with a balcony, covered parking and a quiet tree-lined street. Five minutes from the metro.",
    city: "Hyderabad",
    propertyType: "Apartment",
    listingType: "Rent",
    price: 32000,
    availability: "Available",
    contact: c("Asha Rao", "1001"),
  },
  {
    title: "Garden villa with a private courtyard",
    description:
      "Four bedrooms, a teak-floored living room and a small courtyard garden. Gated community with 24/7 security.",
    city: "Hyderabad",
    propertyType: "Villa",
    listingType: "Sale",
    price: 24000000,
    availability: "Sold",
    contact: c("Vikram Rao", "1002"),
  },
  {
    title: "Compact studio close to cafes",
    description:
      "Fully furnished studio with a work nook, fast internet and a lift. Ideal for a single professional.",
    city: "Bengaluru",
    propertyType: "Studio",
    listingType: "Rent",
    price: 18500,
    availability: "Rented",
    contact: c("Meera Nair", "1003"),
  },
  {
    title: "3 BHK with lake view",
    description:
      "Spacious flat on the 9th floor overlooking the lake. Modular kitchen, two balconies and clubhouse access.",
    city: "Pune",
    propertyType: "Apartment",
    listingType: "Sale",
    price: 9800000,
    availability: "Available",
    contact: c("Rohan Joshi", "1004"),
  },
  {
    title: "Ground-floor shop on a busy lane",
    description:
      "Corner commercial unit with a shutter front and storage room. Steady foot traffic throughout the day.",
    city: "Chennai",
    propertyType: "Commercial",
    listingType: "Rent",
    price: 45000,
    availability: "Available",
    contact: c("Kavya Iyer", "1005"),
  },
  {
    title: "Family house with a mango tree",
    description:
      "Three-bedroom independent house with a covered porch, borewell and room to extend. Close to schools.",
    city: "Mysuru",
    propertyType: "House",
    listingType: "Sale",
    price: 7200000,
    availability: "Available",
    contact: c("Suresh Gowda", "1006"),
  },
  {
    title: "Residential plot in a planned layout",
    description:
      "East-facing 1,200 sq ft plot with wide roads and street lights already in place.",
    city: "Vijayawada",
    propertyType: "Plot",
    listingType: "Sale",
    price: 3600000,
    availability: "Available",
    contact: c("Lakshmi Devi", "1007"),
  },
  {
    title: "Cosy 1 BHK for working couples",
    description:
      "Semi-furnished flat with wardrobes and a geyser. Walking distance to the bus stand and grocery stores.",
    city: "Pune",
    propertyType: "Apartment",
    listingType: "Rent",
    price: 15000,
    availability: "Available",
    contact: c("Neha Kulkarni", "1008"),
  },
];

const locations = [
  [17.44, 78.38],
  [17.42, 78.41],
  [12.97, 77.59],
  [18.52, 73.85],
  [13.08, 80.27],
  [12.3, 76.64],
  [16.51, 80.64],
  [18.55, 73.89],
];
listings.forEach((p, i) => {
  const bedrooms = [2, 4, 1, 3, null, 3, null, 1][i];
  Object.assign(p, {
    bedrooms,
    bathrooms: bedrooms ? Math.min(bedrooms, 3) : null,
    area: [1140, 3200, 550, 1650, 780, 1900, 1200, 740][i],
    latitude: locations[i][0],
    longitude: locations[i][1],
    landCategory: i === 6 ? "Residential" : null,
  });
});
listings.push({
  title: "The courtyard residence",
  city: "Hyderabad",
  description:
    "A garden wraps around this modern villa with a shaded dining terrace and a private pool.",
  propertyType: "Villa",
  listingType: "Sale",
  price: 32500000,
  contact: c("Demo Host", "1009"),
  bedrooms: 4,
  bathrooms: 4,
  area: 3850,
  latitude: 17.43,
  longitude: 78.4,
});
for (const [i, city] of [
  "Guntur",
  "Hyderabad",
  "Bengaluru",
  "Pune",
  "Guntur",
  "Hyderabad",
].entries()) {
  const type = ["House", "Villa", "Apartment"][i % 3];
  listings.push({
    city,
    title: [
      "Veranda house near the gardens",
      "Terrace villa in Jubilee Hills",
      "Indiranagar balcony apartment",
      "Courtyard home in Baner",
      "Garden villa near the park",
      "Two-bedroom apartment in Kondapur",
    ][i],
    propertyType: type,
    listingType: i % 2 ? "Sale" : "Rent",
    price: i % 2 ? 8700000 + i * 950000 : 19000 + i * 3500,
    bedrooms: (i % 3) + 2,
    bathrooms: 2,
    area: 1250 + i * 160,
    description:
      "Fictional " +
      type.toLowerCase() +
      " with natural light, a spacious kitchen and covered parking.",
    contact: c("Demo Host", 1050 + i),
  });
}
const plots = [
  ["Guntur", 16.31, 80.43, "Industrial", 5400, 6500000],
  ["Shadnagar", 17.07, 78.2, "Residential", 1800, 3600000],
  ["Adibatla", 17.235, 78.54, "Commercial", 3000, 8200000],
  ["Gachibowli", 17.44, 78.35, "Residential", 2400, 16700000],
  ["Chevella", 17.31, 78.14, "Agricultural", 43560, 4800000],
  ["Yadagirigutta", 17.59, 78.94, "Residential", 1500, 2150000],
  ["Shamshabad", 17.26, 78.39, "Commercial", 4200, 9700000],
];
plots.forEach(([city, latitude, longitude, landCategory, area, price], i) =>
  listings.push({
    title: landCategory + " land in " + city,
    city,
    latitude,
    longitude,
    landCategory,
    area,
    price,
    propertyType: "Plot",
    listingType: "Sale",
    dimensions: area === 43560 ? "198 × 220 ft" : "30 × " + area / 30 + " ft",
    roadWidth: i % 2 ? 40 : 30,
    facing: i % 2 ? "North" : "East",
    approval: "Unverified demo",
    description:
      "Illustrative " +
      landCategory.toLowerCase() +
      " parcel near " +
      city +
      ". Coordinates represent the locality only. No ownership or approvals have been verified.",
    contact: c("Demo Contact", 1010 + i),
  }),
);
listings.forEach((p, i) => {
  p.demo = true;
  if (!["Plot", "Commercial"].includes(p.propertyType))
    p.furnishing = ["Furnished", "Semi-furnished", "Unfurnished"][i % 3];
  p.featured = [0, 8, 15].includes(i);
  p.amenities =
    p.propertyType === "Plot"
      ? ["Road access"]
      : p.propertyType === "Commercial"
        ? ["Storage"]
        : ["Parking", "Water supply"];
});
async function run() {
  await connectDB(process.env.MONGODB_URI);
  let added = 0;
  for (const l of listings) {
    l.locationStatus = "approximate";
    if (l.latitude != null && l.longitude != null)
      l.location = { type: "Point", coordinates: [l.longitude, l.latitude] };
    l.createdAt = l.updatedAt = new Date();
    const res = await Property.updateOne(
      { title: l.title, city: l.city },
      { $setOnInsert: l },
      { upsert: true, timestamps: false },
    );
    if (res.upsertedCount) added += 1;
  }
  const total = await Property.countDocuments();
  console.log(
    `Seed finished: ${added} added, ${listings.length - added} already present, ${total} total listings.`,
  );
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
