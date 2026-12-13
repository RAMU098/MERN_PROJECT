const router = require("express").Router();
const { wrap, auth } = require("../middleware/auth");
const { validId } = require("../middleware/validate");
const AppError = require("../middleware/AppError");
const Property = require("../models/Property");
const User = require("../models/User");
const Report = require("../models/PropertyReport");
const Notification = require("../models/Notification");
const Search = require("../models/SavedSearch");
const { rateLimit } = require("express-rate-limit");
const limit = rateLimit({
  limit: 40,
  windowMs: 900000,
  handler: (req, res, next) =>
    next(new AppError(429, "LIMIT", "Try again later")),
});
router.use(auth);
router.get(
  "/",
  wrap(async (req, res) => {
    const user = req.user.id;
    const [searches, notifications, reports] = await Promise.all([
      Search.find({ user }).sort("-createdAt").limit(50),
      Notification.find({ user }).sort("-createdAt").limit(50),
      req.user.role === "admin"
        ? Report.find({ resolved: false }).select("-user").limit(100)
        : [],
    ]);
    res.json({ searches, notifications, reports });
  }),
);
router.put(
  "/read",
  wrap(async (req, res) => {
    await Notification.updateMany(
      { user: req.user.id },
      { $set: { read: true } },
    );
    res.sendStatus(204);
  }),
);
router.post(
  "/reports/:id",
  validId,
  limit,
  wrap(async (req, res) => {
    const p = await Property.findById(req.params.id);
    if (!p) throw new AppError(404, "MISSING", "Property not found");
    try {
      await Report.create({
        user: req.user.id,
        property: p.id,
        title: p.title,
        reason: req.body?.reason,
      });
    } catch (e) {
      if (e.code !== 11000) throw e;
    }
    res.sendStatus(204);
  }),
);
router.put(
  "/reports/:id",
  validId,
  wrap(async (req, res) => {
    if (req.user.role !== "admin")
      throw new AppError(403, "ADMIN", "Administrator access required");
    await Report.updateOne(
      { _id: req.params.id },
      { $set: { resolved: true } },
    );
    res.sendStatus(204);
  }),
);
router.post(
  "/searches",
  limit,
  wrap(async (req, res) => {
    const q = req.body?.query;
    if (typeof q !== "string" || q.length > 1500)
      throw new AppError(400, "SEARCH", "Invalid search");
    const params = new URLSearchParams();
    for (const [k, v] of new URLSearchParams(q))
      if (
        [
          "search",
          "listingType",
          "propertyType",
          "amenity",
          "sort",
          "availability",
          "minPrice",
          "maxPrice",
          "minArea",
          "maxArea",
          "bedrooms",
          "bathrooms",
          "landCategory",
          "roadWidth",
          "facing",
          "furnishing",
        ].includes(k) &&
        v
      )
        params.set(k, v);
    params.sort();
    if (!params.size)
      throw new AppError(400, "SEARCH", "Choose a filter before saving");
    await Search.updateOne(
      { user: req.user.id, query: params.toString() },
      { $setOnInsert: { user: req.user.id } },
      { upsert: true },
    );
    res.sendStatus(204);
  }),
);
router.delete(
  "/searches/:id",
  validId,
  wrap(async (req, res) => {
    await Search.deleteOne({ _id: req.params.id, user: req.user.id });
    res.sendStatus(204);
  }),
);
router.put(
  "/recent/:id",
  validId,
  wrap(async (req, res) => {
    const property = await Property.findById(req.params.id).select("_id");
    if (!property) throw new AppError(404, "MISSING", "Property not found");
    await User.collection.updateOne({ _id: req.user._id }, [
      {
        $set: {
          recent: {
            $slice: [
              {
                $concatArrays: [
                  [property._id],
                  {
                    $filter: {
                      input: { $ifNull: ["$recent", []] },
                      as: "v",
                      cond: { $ne: ["$$v", property._id] },
                    },
                  },
                ],
              },
              20,
            ],
          },
        },
      },
    ]);
    res.sendStatus(204);
  }),
);
router.delete(
  "/recent",
  wrap(async (req, res) => {
    await User.updateOne({ _id: req.user.id }, { $set: { recent: [] } });
    res.sendStatus(204);
  }),
);
module.exports = router;
