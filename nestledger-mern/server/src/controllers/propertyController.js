const Property = require("../models/Property");
const AppError = require("../middleware/AppError");
const { mergeForUpdate } = require("../middleware/validate");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const notFound = () =>
  new AppError(404, "PROPERTY_NOT_FOUND", "Property not found");

// Wrap async handlers so thrown errors reach the error middleware
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const fields = [
  "city",
  "locality",
  "address",
  "postalCode",
  "state",
  "country",
  "title",
  "propertyType",
];
function visible(p, user) {
  if (user && (user.role === "admin" || String(p.owner) === user.id)) return p;
  const mode = p.contactMode;
  const contact = { name: p.contact.name };
  if (["Email", "All"].includes(mode)) contact.email = p.contact.email;
  if (["Call", "Call and WhatsApp", "All"].includes(mode))
    contact.phone = p.contact.phone;
  return { ...p, contact };
}
const suggestions = wrap(async (req, res) => {
  const q =
    typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  if (!q) {
    const rows = await Property.aggregate([
      { $match: { hidden: { $ne: true } } },
      { $sortByCount: "$city" },
      { $limit: 6 },
    ]);
    return res.json({ data: rows.map((r) => r._id) });
  }
  const rx = new RegExp(escapeRegex(q), "i");
  const rows = await Property.find({
    hidden: { $ne: true },
    $or: fields.map((k) => ({ [k]: rx })),
  })
    .select(fields.join(" "))
    .limit(25)
    .lean();
  res.json({
    data: [
      ...new Set(
        rows.flatMap((p) =>
          fields.map((k) => p[k]).filter((v) => v && rx.test(v)),
        ),
      ),
    ].slice(0, 9),
  });
});
const listProperties = wrap(async (req, res) => {
  const { search, listingType, availability, minPrice, maxPrice, sort } =
    req.listQuery;
  if (req.method === "GET" && req.query.home === "1" && !req.listQuery.page) {
    const cards = (match, sort = { createdAt: -1, _id: -1 }) => [
      { $match: match },
      { $sort: sort },
      { $limit: 3 },
    ];
    const [summary] = await Property.aggregate([
      { $match: { hidden: { $ne: true } } },
      {
        $project: {
          title: 1,
          address: 1,
          locality: 1,
          postalCode: 1,
          state: 1,
          country: 1,
          latitude: 1,
          longitude: 1,
          locationStatus: 1,
          city: 1,
          listingType: 1,
          propertyType: 1,
          availability: 1,
          featured: 1,
          createdAt: 1,
          owner: 1,
          demo: 1,
          price: 1,
          bedrooms: 1,
          bathrooms: 1,
          area: 1,
          landCategory: 1,
          imageUrl: 1,
          images: { $slice: [{ $ifNull: ["$images", []] }, 1] },
        },
      },
      {
        $facet: {
          stats: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                sale: {
                  $sum: { $cond: [{ $eq: ["$listingType", "Sale"] }, 1, 0] },
                },
                rent: {
                  $sum: { $cond: [{ $eq: ["$listingType", "Rent"] }, 1, 0] },
                },
                plots: {
                  $sum: { $cond: [{ $eq: ["$propertyType", "Plot"] }, 1, 0] },
                },
                available: {
                  $sum: {
                    $cond: [{ $eq: ["$availability", "Available"] }, 1, 0],
                  },
                },
              },
            },
          ],
          locations: [{ $group: { _id: "$city" } }, { $count: "total" }],
          cities: [{ $sortByCount: "$city" }, { $limit: 8 }],
          featured: cards({}, { featured: -1, createdAt: -1, _id: -1 }),
          recent: cards({}),
          rent: cards({ listingType: "Rent" }),
          sale: cards({ listingType: "Sale", propertyType: { $ne: "Plot" } }),
          land: cards({ propertyType: "Plot" }),
        },
      },
    ]);
    return res.json({
      data: {
        ...summary,
        total: summary.stats[0]?.total || 0,
        available: summary.stats[0]?.available || 0,
        locations: summary.locations[0]?.total || 0,
        cities: summary.cities.map((c) => c._id),
      },
    });
  }
  const filter =
    req.listQuery.scope === "mine" ? {} : { hidden: { $ne: true } };
  const q = req.listQuery;
  if (req.query.tour === "1") filter.panoramaUrl = { $type: "string", $ne: "" };
  if (q.scope === "mine" && req.user.role !== "admin")
    filter.owner = req.user._id;
  if (q.ids) filter._id = { $in: q.ids };
  if (q.scope === "saved")
    filter._id = {
      $in: req.user.saved.filter((id) => !q.ids || q.ids.includes(String(id))),
    };
  if (q.furnishing) filter.furnishing = q.furnishing;
  if (q.amenity) filter.amenities = new RegExp(escapeRegex(q.amenity), "i");
  if (q.facing)
    filter.facing = new RegExp("^" + escapeRegex(q.facing) + "$", "i");
  for (const k of ["bathrooms", "roadWidth"])
    if (q[k] != null) filter[k] = { $gte: q[k] };
  if (q.minArea != null || q.maxArea != null)
    filter.area = { $gte: q.minArea ?? 0, $lte: q.maxArea ?? 1e10 };
  for (const k of ["propertyType", "landCategory"])
    if (req.listQuery[k]) filter[k] = req.listQuery[k];
  if (req.listQuery.bedrooms != null)
    filter.bedrooms = { $gte: req.listQuery.bedrooms };
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      ...fields,
      "nearbyInfrastructure",
      "amenities",
      "description",
    ].map((k) => ({ [k]: rx }));
  }
  if (listingType) filter.listingType = listingType;
  if (availability) filter.availability = availability;
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }
  const sortBy = {
    newest: { createdAt: -1 },
    priceAsc: { price: 1 },
    priceDesc: { price: -1 },
  }[sort || "newest"];
  if (req.method === "POST") {
    const { latitude, longitude, radius } = req.body || {};
    if (
      !Number.isFinite(latitude) ||
      Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180 ||
      ![5, 10, 20, 50].includes(radius) ||
      q.scope ||
      q.ids
    )
      throw new AppError(400, "GEO", "Invalid location or distance");
    res.set("Cache-Control", "no-store");
    const data = await Property.aggregate([
      {
        $geoNear: {
          near: { type: "Point", coordinates: [longitude, latitude] },
          key: "location",
          spherical: true,
          maxDistance: radius * 1000,
          distanceField: "metres",
          query: filter,
        },
      },
      { $project: { contact: 0, reviews: 0, description: 0 } },
      ...(sort && sort !== "newest" ? [{ $sort: sortBy }] : []),
    ]);
    return res.json({ data, count: data.length });
  }
  if (req.query.polygon) {
    let ring;
    try {
      ring = JSON.parse(req.query.polygon);
    } catch {}
    if (
      !Array.isArray(ring) ||
      ring.length < 3 ||
      ring.length > 60 ||
      ring.some(
        (v) =>
          !Array.isArray(v) ||
          v.length !== 2 ||
          v.some((n, i) => !Number.isFinite(n) || Math.abs(n) > (i ? 90 : 180)),
      )
    )
      throw new AppError(400, "SHAPE", "Choose 3–60 valid corners");
    filter.location = {
      $geoWithin: {
        $geometry: { type: "Polygon", coordinates: [[...ring, ring[0]]] },
      },
    };
  }
  if (req.query.bounds) {
    const b = String(req.query.bounds).split(",").map(Number);
    if (
      b.length !== 4 ||
      b.some(
        (v, i) => !Number.isFinite(v) || Math.abs(v) > (i % 2 ? 180 : 90),
      ) ||
      b[0] > b[2]
    )
      throw new AppError(400, "BOUNDS", "Invalid map bounds");
    filter.latitude = { $gte: b[0], $lte: b[2] };
    if (b[1] <= b[3]) filter.longitude = { $gte: b[1], $lte: b[3] };
    else
      filter.$and = [
        { $or: [{ longitude: { $gte: b[1] } }, { longitude: { $lte: b[3] } }] },
      ];
  }
  if (req.query.map === "1") {
    const data = await Property.find(filter)
      .select("-contact -reviews -description")
      .sort(sortBy)
      .lean();
    return res.json({ data, count: data.length });
  }
  const cursor = Property.find(filter)
    .sort({ ...sortBy, _id: -1 })
    .lean();
  if (q.page || q.limit) {
    const page = q.page || 1,
      limit = q.limit || 9;
    const [data, count, available] = await Promise.all([
      cursor
        .select("-reviews -contact -description")
        .skip((page - 1) * limit)
        .limit(limit),
      Property.countDocuments(filter),
      Property.countDocuments({
        $and: [filter, { availability: "Available" }],
      }),
    ]);
    return res.json({
      data,
      count,
      available,
      page,
      pages: Math.ceil(count / limit),
    });
  }
  const data = await cursor;
  res.json({ data: data.map((p) => visible(p)), count: data.length });
});

const getProperty = wrap(async (req, res) => {
  const property = await Property.findById(req.params.id).lean();
  if (
    !property ||
    (property.hidden &&
      req.user?.role !== "admin" &&
      String(property.owner) !== req.user?.id)
  )
    throw notFound();
  res.json({ data: visible(property, req.user) });
});

const createProperty = wrap(async (req, res) => {
  const property = await Property.create({
    ...req.cleanBody,
    owner: req.user.id,
  });
  await require("../alerts")(property).catch((e) =>
    console.error("Search alert failed", e.message),
  );
  res.status(201).json({ data: property });
});

const updateProperty = wrap(async (req, res) => {
  const existing = await Property.findById(req.params.id);
  if (!existing) throw notFound();
  require("../middleware/auth").authorize(req.user, existing);
  const merged = mergeForUpdate(existing, req.body);
  if (
    merged.price !== existing.price ||
    merged.listingType !== existing.listingType
  ) {
    if (!existing.priceRecords.length)
      existing.priceRecords.push({
        price: existing.price,
        listingType: existing.listingType,
        at: existing.updatedAt,
      });
    existing.priceRecords.push({
      price: merged.price,
      listingType: merged.listingType,
      at: new Date(),
    });
  }
  const changes = [
    merged.price !== existing.price ? "Price changed to ₹" + merged.price : "",
    merged.availability !== existing.availability
      ? "Availability · " + merged.availability
      : "",
  ].filter(Boolean);
  existing.set(merged);
  await existing.save();
  if (!existing.hidden && changes.length) {
    for await (const u of require("../models/User")
      .find({ saved: existing._id })
      .select("_id")
      .cursor())
      await require("../services/notice").notice(
        u.id,
        existing.title + " · " + changes.join(" · "),
        "changes",
      );
  }
  if (!existing.hidden)
    await require("../alerts")(existing).catch((e) =>
      console.error("Search alert failed", e.message),
    );
  res.json({ data: existing });
});

const deleteProperty = wrap(async (req, res) => {
  const removed = await Property.findById(req.params.id);
  if (!removed) throw notFound();
  require("../middleware/auth").authorize(req.user, removed);
  await removed.deleteOne();
  await require("../models/User").updateMany(
    { $or: [{ saved: removed._id }, { recent: removed._id }] },
    { $pull: { saved: removed._id, recent: removed._id } },
  );
  res.status(204).send();
});

const addReview = wrap(async (req, res) => {
  const property = await Property.findById(req.params.id);
  if (!property) throw notFound();
  property.reviews.push(req.cleanBody);
  await property.save();
  res.status(201).json({ data: visible(property.toObject()) });
});

module.exports = {
  suggestions,
  listProperties,
  getProperty,
  createProperty,
  updateProperty,
  deleteProperty,
  addReview,
};
