const mongoose = require("mongoose");

const PROPERTY_TYPES = [
  "Apartment",
  "House",
  "Villa",
  "Studio",
  "Plot",
  "Commercial",
];
const LISTING_TYPES = ["Rent", "Sale"];
const AVAILABILITY = ["Available", "Rented", "Sold"];
// Which statuses make sense for each listing type
const STATUS_BY_LISTING = {
  Rent: ["Available", "Rented"],
  Sale: ["Available", "Sold"],
};

const reviewSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const propertySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    demo: Boolean,
    featured: Boolean,
    images: [String],
    amenities: [String],
    bedrooms: Number,
    bathrooms: Number,
    area: Number,
    address: String,
    locality: String,
    state: String,
    country: String,
    postalCode: String,
    locationStatus: {
      type: String,
      enum: ["unknown", "approximate", "owner-provided", "verified"],
    },
    location: {
      type: new mongoose.Schema(
        { type: { type: String, enum: ["Point"] }, coordinates: [Number] },
        { _id: false },
      ),
      default: undefined,
    },
    contactMode: {
      type: String,
      enum: ["Private", "Email", "Call", "Call and WhatsApp", "All"],
    },
    latitude: Number,
    longitude: Number,
    landCategory: {
      type: String,
      enum: ["Residential", "Agricultural", "Commercial", "Industrial", null],
    },
    dimensions: String,
    roadWidth: Number,
    furnishing: String,
    hidden: Boolean,
    floorPlan: String,
    roomNames: String,
    panoramaUrl: String,
    priceRecords: [{ price: Number, listingType: String, at: Date }],
    nearbyInfrastructure: String,
    parking: String,
    floorNumber: Number,
    totalFloors: Number,
    facing: String,
    approval: String,
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    propertyType: { type: String, required: true, enum: PROPERTY_TYPES },
    listingType: { type: String, required: true, enum: LISTING_TYPES },
    price: { type: Number, required: true, min: 1, max: 10000000000 },
    availability: {
      type: String,
      required: true,
      enum: AVAILABILITY,
      default: "Available",
    },
    imageUrl: { type: String, trim: true, maxlength: 500, default: "" },
    contact: {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      phone: { type: String, required: true, trim: true, maxlength: 20 },
      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true,
        maxlength: 120,
      },
    },
    reviews: { type: [reviewSchema], default: [] },
  },
  { timestamps: true },
);

// Speeds up the search/filter queries used by the dashboard
propertySchema.index({ city: 1, listingType: 1, availability: 1, price: 1 });
propertySchema.index({ propertyType: 1, landCategory: 1, createdAt: -1 });
propertySchema.index({ listingType: 1, availability: 1, price: 1 });
propertySchema.index({ createdAt: -1 });

propertySchema.index({ location: "2dsphere" });
propertySchema.pre("validate", function () {
  if (
    !this.isNew &&
    ![
      "address",
      "city",
      "locality",
      "postalCode",
      "state",
      "country",
      "latitude",
      "longitude",
    ].some((k) => this.isModified(k))
  )
    return;
  const point =
    Number.isFinite(this.longitude) && Number.isFinite(this.latitude);
  this.location = point
    ? { type: "Point", coordinates: [this.longitude, this.latitude] }
    : undefined;
  this.locationStatus = point && !this.demo ? "owner-provided" : "approximate";
});
module.exports = mongoose.model("Property", propertySchema);
module.exports.PROPERTY_TYPES = PROPERTY_TYPES;
module.exports.LISTING_TYPES = LISTING_TYPES;
module.exports.AVAILABILITY = AVAILABILITY;
module.exports.STATUS_BY_LISTING = STATUS_BY_LISTING;
