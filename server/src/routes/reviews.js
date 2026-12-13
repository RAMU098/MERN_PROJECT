const m = require("mongoose"),
  router = require("express").Router(),
  Property = require("../models/Property"),
  { wrap, auth } = require("../middleware/auth"),
  { validId } = require("../middleware/validate"),
  AppError = require("../middleware/AppError");
const schema = new m.Schema(
  {
    owner: { type: m.Schema.Types.ObjectId, index: true },
    property: m.Schema.Types.ObjectId,
    title: String,
    file: { type: Buffer, select: false },
    status: { type: String, default: "Submitted" },
    history: [
      { at: Date, by: m.Schema.Types.ObjectId, status: String, note: String },
    ],
  },
  { timestamps: true },
);
schema.index({ status: 1, createdAt: -1 });
const Review = m.model("ListingReview", schema);
router.use(
  auth,
  (req, res, next) => {
    res.set("Cache-Control", "private,no-store");
    next();
  },
  require("express-rate-limit").rateLimit({ limit: 40, windowMs: 60000 }),
);
router.get(
  "/",
  wrap(async (req, res) => {
    res.json(
      await Review.find(
        req.user.role === "admin" ? {} : { owner: req.user._id },
      )
        .sort("-createdAt")
        .limit(100),
    );
  }),
);
router.post(
  "/:id",
  validId,
  wrap(async (req, res, next) => {
    const p = await Property.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!p) throw new AppError(403, "OWNER", "Owner access required");
    req.listing = p;
    next();
  }),
  require("express").raw({ type: ["image/jpeg", "image/png"], limit: "4mb" }),
  wrap(async (req, res) => {
    let file;
    try {
      if (!Buffer.isBuffer(req.body)) throw Error();
      const image = require("sharp")(req.body, { limitInputPixels: 16000000 });
      if (!["jpeg", "png"].includes((await image.metadata()).format))
        throw Error();
      file = await image
        .resize({
          width: 2400,
          height: 2400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .jpeg({ quality: 90 })
        .toBuffer();
    } catch {
      throw new AppError(
        400,
        "IMAGE",
        "Choose a valid JPEG or PNG up to 4 MB and 16 megapixels",
      );
    }
    const row = await Review.create({
      file,
      owner: req.user.id,
      property: req.listing._id,
      title: req.listing.title,
      history: [{ at: new Date(), by: req.user.id, status: "Submitted" }],
    });
    res.status(201).json({ id: row.id });
  }),
);
router.get(
  "/:id",
  validId,
  wrap(async (req, res) => {
    const row = await Review.findOne({
      _id: req.params.id,
      ...(req.user.role === "admin" ? {} : { owner: req.user._id }),
    }).select("+file");
    if (!row) throw new AppError(404, "MISSING", "File unavailable");
    res.type("image/jpeg").attachment("supporting-image.jpg").send(row.file);
  }),
);
router.patch(
  "/:id",
  validId,
  wrap(async (req, res) => {
    if (req.user.role !== "admin")
      throw new AppError(403, "ADMIN", "Reviewer access required");
    const { status, note } = req.body || {};
    if (
      !["Reviewed", "Rejected"].includes(status) ||
      typeof note !== "string" ||
      !note.trim() ||
      note.length > 600
    )
      throw new AppError(400, "NOTE", "Add a decision and explanation");
    const row = await Review.findOneAndUpdate(
      { _id: req.params.id, owner: { $ne: req.user._id }, status: "Submitted" },
      {
        $set: { status },
        $push: {
          history: {
            at: new Date(),
            by: req.user.id,
            status,
            note: note.trim(),
          },
        },
      },
      { returnDocument: "after" },
    );
    if (!row)
      throw new AppError(409, "REVIEW", "Unavailable or already decided");
    await require("../services/notice").notice(
      row.owner,
      row.title + " · " + status,
      "reviews",
    );
    res.json(row);
  }),
);
module.exports = router;
