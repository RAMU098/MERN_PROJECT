const AppError = require("./AppError");
const {
  PROPERTY_TYPES,
  LISTING_TYPES,
  AVAILABILITY,
  STATUS_BY_LISTING,
} = require("../models/Property");

const OBJECT_ID = /^[a-f\d]{24}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s-]{7,20}$/;
const land = ["Residential", "Commercial", "Agricultural", "Industrial"];
const furniture = ["Unfurnished", "Semi-furnished", "Furnished"];
const ranges = {
  floorNumber: [0, 250],
  totalFloors: [1, 250],
  bedrooms: [0, 200],
  bathrooms: [0, 200],
  area: [1, 1e10],
  latitude: [-90, 90],
  longitude: [-180, 180],
  roadWidth: [1, 1000],
};
const EDITABLE = [
  "address",
  "locality",
  "state",
  "country",
  "postalCode",
  "contactMode",
  "roomNames",
  "panoramaUrl",
  "floorPlan",
  "nearbyInfrastructure",
  "parking",
  "furnishing",
  ...Object.keys(ranges),
  "landCategory",
  "dimensions",
  "facing",
  "approval",
  "images",
  "amenities",
  "title",
  "description",
  "city",
  "propertyType",
  "listingType",
  "price",
  "availability",
  "imageUrl",
  "contact",
];
const CONTACT_FIELDS = ["name", "phone", "email"];

const clean = (v) => (typeof v === "string" ? v.trim() : v);
const isPlainObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v);

function validId(req, res, next) {
  if (!OBJECT_ID.test(req.params.id)) {
    return next(
      new AppError(400, "INVALID_ID", "Property id is not a valid ObjectId"),
    );
  }
  next();
}

function checkString(errors, field, value, { required = true, max }) {
  if (value === undefined || value === null || value === "") {
    if (required) errors.push({ field, message: "This field is required" });
    return;
  }
  if (typeof value !== "string")
    return errors.push({ field, message: "Must be text" });
  if (value.length > max)
    errors.push({ field, message: `Must be ${max} characters or fewer` });
}

// Validates a COMPLETE listing (used for create, and for the merged result of an edit).
function validPhoto(v) {
  try {
    return v.length <= 500 && ["http:", "https:"].includes(new URL(v).protocol);
  } catch {
    return false;
  }
}
function checkListing(p) {
  const errors = [];
  for (const field of ["address", "locality", "state", "country", "postalCode"])
    checkString(errors, field, p[field], {
      required: false,
      max: field === "address" ? 200 : field === "postalCode" ? 16 : 80,
    });
  if (
    p.contactMode != null &&
    !["Private", "Email", "Call", "Call and WhatsApp", "All"].includes(
      p.contactMode,
    )
  )
    errors.push({
      field: "contactMode",
      message: "Choose how to share contact details",
    });
  for (const field of ["parking", "nearbyInfrastructure"])
    checkString(errors, field, p[field], { required: false, max: 250 });
  if (p.furnishing != null && !furniture.includes(p.furnishing))
    errors.push({ field: "furnishing", message: "Choose furnishing" });
  if (
    p.panoramaUrl != null &&
    (typeof p.panoramaUrl !== "string" || !validPhoto(p.panoramaUrl))
  )
    errors.push({ field: "panoramaUrl", message: "Use a panorama image URL" });
  if (
    p.roomNames != null &&
    (typeof p.roomNames !== "string" || p.roomNames.length > 400)
  )
    errors.push({ field: "roomNames", message: "Use up to 400 characters" });
  if (
    p.floorPlan != null &&
    (typeof p.floorPlan !== "string" || !validPhoto(p.floorPlan))
  )
    errors.push({
      field: "floorPlan",
      message: "Enter a valid floor plan URL",
    });
  if (
    p.floorNumber != null &&
    p.totalFloors != null &&
    p.floorNumber > p.totalFloors
  )
    errors.push({ field: "floorNumber", message: "Check the total floors" });
  checkString(errors, "title", p.title, { max: 120 });
  checkString(errors, "description", p.description, { max: 2000 });
  checkString(errors, "city", p.city, { max: 60 });

  if (!PROPERTY_TYPES.includes(p.propertyType))
    errors.push({
      field: "propertyType",
      message: `Must be one of: ${PROPERTY_TYPES.join(", ")}`,
    });
  if (!LISTING_TYPES.includes(p.listingType))
    errors.push({
      field: "listingType",
      message: `Must be one of: ${LISTING_TYPES.join(", ")}`,
    });
  if (!AVAILABILITY.includes(p.availability)) {
    errors.push({
      field: "availability",
      message: `Must be one of: ${AVAILABILITY.join(", ")}`,
    });
  } else if (
    LISTING_TYPES.includes(p.listingType) &&
    !STATUS_BY_LISTING[p.listingType].includes(p.availability)
  ) {
    errors.push({
      field: "availability",
      message: `A ${p.listingType} listing can only be ${STATUS_BY_LISTING[p.listingType].join(" or ")}`,
    });
  }

  if (
    typeof p.price !== "number" ||
    !Number.isFinite(p.price) ||
    p.price <= 0
  ) {
    errors.push({
      field: "price",
      message: "Price must be a number greater than 0",
    });
  } else if (p.price > 10000000000) {
    errors.push({ field: "price", message: "Price is too large" });
  }

  for (const [field, [min, max]] of Object.entries(ranges)) {
    const v = p[field];
    if (
      v != null &&
      (!Number.isFinite(v) ||
        v < min ||
        v > max ||
        (["bedrooms", "bathrooms"].includes(field) && !Number.isInteger(v)))
    )
      errors.push({
        field,
        message: "Enter a valid number from " + min + " to " + max,
      });
  }
  if ((p.latitude == null) !== (p.longitude == null))
    errors.push({ field: "latitude", message: "Provide both coordinates" });
  if (
    p.landCategory != null &&
    (!land.includes(p.landCategory) || p.propertyType !== "Plot")
  )
    errors.push({
      field: "landCategory",
      message: "Select a valid plot category",
    });
  for (const field of ["dimensions", "facing", "approval"])
    checkString(errors, field, p[field], { required: false, max: 150 });
  for (const field of ["images", "amenities"]) {
    const a = p[field];
    if (
      a !== undefined &&
      (!Array.isArray(a) ||
        a.length > 20 ||
        a.some(
          (v) =>
            typeof v !== "string" ||
            !v.trim() ||
            (field === "images" ? !validPhoto(v) : v.length > 80),
        ))
    )
      errors.push({ field, message: "Enter up to 20 valid entries" });
  }
  if (p.imageUrl != null && typeof p.imageUrl !== "string")
    errors.push({ field: "imageUrl", message: "Must be a URL" });
  if (p.imageUrl) {
    try {
      const u = new URL(p.imageUrl);
      if (!["http:", "https:"].includes(u.protocol))
        throw new Error("protocol");
      if (p.imageUrl.length > 500)
        errors.push({
          field: "imageUrl",
          message: "Image URL must be 500 characters or fewer",
        });
    } catch {
      errors.push({
        field: "imageUrl",
        message: "Enter a valid http or https image URL",
      });
    }
  }

  const c = isPlainObject(p.contact) ? p.contact : {};
  checkString(errors, "contact.name", c.name, { max: 80 });
  if (!c.phone)
    errors.push({ field: "contact.phone", message: "This field is required" });
  else if (!PHONE.test(c.phone))
    errors.push({
      field: "contact.phone",
      message: "Enter a valid phone number",
    });
  if (!c.email)
    errors.push({ field: "contact.email", message: "This field is required" });
  else if (!EMAIL.test(c.email) || c.email.length > 120)
    errors.push({
      field: "contact.email",
      message: "Enter a valid email address",
    });
  return errors;
}

// Keep only allowed fields, trim strings, convert price text to a number.
function pickEditable(body) {
  const out = {};
  for (const key of EDITABLE) {
    if (body[key] === undefined) continue;
    if (key === "contact") {
      if (!isPlainObject(body.contact)) {
        out.contact = null;
        continue;
      }
      out.contact = {};
      for (const f of CONTACT_FIELDS)
        if (body.contact[f] !== undefined)
          out.contact[f] = clean(body.contact[f]);
    } else if (key === "price") {
      const raw = clean(body.price);
      out.price = typeof raw === "string" && raw !== "" ? Number(raw) : raw;
    } else {
      out[key] = clean(body[key]);
    }
  }
  return out;
}

function requireBody(req) {
  if (!isPlainObject(req.body))
    throw new AppError(
      400,
      "INVALID_BODY",
      "Request body must be a JSON object",
    );
}

function validateCreate(req, res, next) {
  try {
    requireBody(req);
    const data = pickEditable(req.body);
    if (!data.availability) data.availability = "Available";
    const errors = checkListing(data);
    if (errors.length)
      throw new AppError(400, "VALIDATION_ERROR", "Validation failed", errors);
    req.cleanBody = data;
    next();
  } catch (err) {
    next(err);
  }
}

// For PATCH we validate the listing as it WOULD look after the edit,
// so changing listingType alone can't leave an impossible status behind.
function mergeForUpdate(existing, body) {
  requireBody({ body });
  const changes = pickEditable(body);
  if (Object.keys(changes).length === 0) {
    throw new AppError(
      400,
      "NO_VALID_FIELDS",
      "Send at least one editable field",
    );
  }
  const current = existing.toObject();
  const merged = {
    title: current.title,
    description: current.description,
    city: current.city,
    propertyType: current.propertyType,
    listingType: current.listingType,
    price: current.price,
    availability: current.availability,
    imageUrl: current.imageUrl || "",
    ...pickEditable(current),
    ...changes,
    // merge contact AFTER the spread so a partial contact edit keeps the stored phone/email
    contact:
      changes.contact === null
        ? null
        : {
            name: current.contact.name,
            phone: current.contact.phone,
            email: current.contact.email,
            ...(changes.contact || {}),
          },
  };
  const errors = checkListing(merged);
  if (errors.length)
    throw new AppError(400, "VALIDATION_ERROR", "Validation failed", errors);
  return merged;
}

function validateReview(req, res, next) {
  try {
    requireBody(req);
    const review = {
      name: clean(req.body.name),
      rating: req.body.rating,
      comment: clean(req.body.comment),
    };
    const errors = [];
    checkString(errors, "name", review.name, { max: 60 });
    checkString(errors, "comment", review.comment, { max: 500 });
    if (
      !Number.isInteger(review.rating) ||
      review.rating < 1 ||
      review.rating > 5
    ) {
      errors.push({
        field: "rating",
        message: "Rating must be a whole number from 1 to 5",
      });
    }
    if (errors.length)
      throw new AppError(400, "VALIDATION_ERROR", "Validation failed", errors);
    req.cleanBody = review;
    next();
  } catch (err) {
    next(err);
  }
}

function parseListQuery(req, res, next) {
  try {
    const { search, listingType, availability, minPrice, maxPrice, sort } =
      req.query;
    const errors = [];
    const q = {};
    const text = (v) => (typeof v === "string" ? v.trim() : undefined);

    for (const [key, choices] of [
      ["propertyType", PROPERTY_TYPES],
      ["landCategory", land],
      ["furnishing", furniture],
      ["scope", ["mine", "saved"]],
    ]) {
      if (req.query[key]) {
        if (!choices.includes(req.query[key]))
          errors.push({ field: key, message: "Invalid category" });
        else q[key] = req.query[key];
      }
    }
    for (const [key, min, max] of [
      ["page", 1, 100000],
      ["limit", 1, 60],
      ["bathrooms", 0, 200],
      ["minArea", 0, 1e10],
      ["maxArea", 0, 1e10],
      ["roadWidth", 0, 1000],
    ]) {
      const raw = req.query[key];
      if (raw == null || raw === "") continue;
      if (
        typeof raw !== "string" ||
        !/^\d+$/.test(raw) ||
        Number(raw) < min ||
        Number(raw) > max
      )
        errors.push({
          field: key,
          message: "Enter a whole number from " + min + " to " + max,
        });
      else q[key] = Number(raw);
    }
    if (q.minArea > q.maxArea)
      errors.push({ field: "minArea", message: "Invalid area range" });
    for (const key of ["amenity", "facing"]) {
      if (req.query[key]) {
        checkString(errors, key, req.query[key], { max: 80 });
        q[key] = text(req.query[key]);
      }
    }
    if (req.query.ids) {
      if (
        typeof req.query.ids !== "string" ||
        req.query.ids.split(",").length > 30 ||
        !req.query.ids.split(",").every((id) => OBJECT_ID.test(id))
      )
        errors.push({ field: "ids", message: "Invalid listing identifiers" });
      else q.ids = req.query.ids.split(",");
    }
    if (req.query.bedrooms) {
      if (!/^\d{1,3}$/.test(req.query.bedrooms))
        errors.push({ field: "bedrooms", message: "Invalid bedroom count" });
      else q.bedrooms = Number(req.query.bedrooms);
    }
    if (search !== undefined) {
      if (typeof search !== "string" || search.trim().length > 80)
        errors.push({
          field: "search",
          message: "Search must be text up to 80 characters",
        });
      else if (search.trim()) q.search = search.trim();
    }
    if (text(listingType)) {
      if (!LISTING_TYPES.includes(listingType))
        errors.push({
          field: "listingType",
          message: `Must be one of: ${LISTING_TYPES.join(", ")}`,
        });
      else q.listingType = listingType;
    }
    if (text(availability)) {
      if (!AVAILABILITY.includes(availability))
        errors.push({
          field: "availability",
          message: `Must be one of: ${AVAILABILITY.join(", ")}`,
        });
      else q.availability = availability;
    }
    for (const [name, raw] of [
      ["minPrice", minPrice],
      ["maxPrice", maxPrice],
    ]) {
      if (text(raw) === undefined || text(raw) === "") continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0)
        errors.push({
          field: name,
          message: `${name} must be a number of 0 or more`,
        });
      else q[name] = n;
    }
    if (
      q.minPrice !== undefined &&
      q.maxPrice !== undefined &&
      q.minPrice > q.maxPrice
    ) {
      errors.push({
        field: "minPrice",
        message: "minPrice cannot be greater than maxPrice",
      });
    }
    if (text(sort)) {
      if (!["newest", "priceAsc", "priceDesc"].includes(sort))
        errors.push({
          field: "sort",
          message: "Must be newest, priceAsc or priceDesc",
        });
      else q.sort = sort;
    }
    if (errors.length)
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid query parameters",
        errors,
      );
    req.listQuery = q;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  validId,
  validateCreate,
  validateReview,
  parseListQuery,
  mergeForUpdate,
};
