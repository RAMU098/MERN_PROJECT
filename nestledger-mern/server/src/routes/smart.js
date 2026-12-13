const m = require("mongoose"),
  router = require("express").Router(),
  Property = require("../models/Property"),
  User = require("../models/User"),
  { auth, wrap } = require("../middleware/auth"),
  { validId } = require("../middleware/validate"),
  AppError = require("../middleware/AppError");
const id = m.Schema.Types.ObjectId;
function check(ok, message = "Invalid request", code = 400) {
  if (!ok) throw new AppError(code, "SMART", message);
}
const model = (name, fields) => {
  const schema = new m.Schema(fields, { timestamps: true });
  schema.index({ user: 1, property: 1 }, { unique: true });
  return m.model(name, schema);
};
const Card = model("WorkspaceCard", {
  user: { type: id, index: true },
  property: id,
  stage: Number,
  folder: String,
  note: String,
  rating: Number,
});

router.use(
  auth,
  require("express-rate-limit").rateLimit({ limit: 120, windowMs: 60000 }),
  (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  },
);
router.get(
  "/space",
  wrap(async (req, res) =>
    res.json(await Card.find({ user: req.user._id }).lean()),
  ),
);
router.put(
  "/space/:id",
  validId,
  wrap(async (req, res) => {
    const { stage = 0, folder = "", note = "", rating = 0 } = req.body || {};
    check(
      Number.isInteger(stage) &&
        stage >= 0 &&
        stage < 6 &&
        Number.isInteger(rating) &&
        rating >= 0 &&
        rating <= 5 &&
        typeof folder === "string" &&
        folder.length <= 60 &&
        typeof note === "string" &&
        note.length <= 2000,
    );
    check(
      await Property.exists({ _id: req.params.id, hidden: { $ne: true } }),
      "Unavailable",
      404,
    );
    res.json(
      await Card.findOneAndUpdate(
        { user: req.user._id, property: req.params.id },
        { $set: { stage, folder, note, rating } },
        { upsert: true, returnDocument: "after" },
      ),
    );
  }),
);
router.delete(
  "/space/:id",
  validId,
  wrap(async (req, res) => {
    await Card.deleteOne({ user: req.user._id, property: req.params.id });
    res.sendStatus(204);
  }),
);
const Notification = require("../models/Notification");
router.get(
  "/notices",
  wrap(async (req, res) => {
    const user = req.user.id;
    res.json({
      count: await Notification.countDocuments({ user, read: false }),
      muted: req.user.muted,
      rows: await Notification.find({ user }).sort("-createdAt").limit(100),
    });
  }),
);
router.put(
  "/notices",
  wrap(async (req, res) => {
    const muted = req.body?.muted;
    check(
      Array.isArray(muted) &&
        muted.length <= 6 &&
        muted.every((k) =>
          [
            "matches",
            "activity",
            "changes",
            "messages",
            "reviews",
            "reminders",
          ].includes(k),
        ),
    );
    await User.updateOne({ _id: req.user.id }, { muted });
    res.sendStatus(204);
  }),
);
const mail = require("../services/emailService"),
  crypto = require("node:crypto");
const digest = (v) => crypto.createHash("sha256").update(v).digest("hex");
const verificationLimit = require("express-rate-limit").rateLimit({
  limit: 6,
  windowMs: 900000,
});
router.get(
  "/security",
  wrap(async (req, res) =>
    res.json({
      verified: !!(req.user.verifiedAt || req.user.googleId),
      emailEnabled: mail.configured(),
      events: await require("../services/audit")
        .Audit.find({ user: req.user.id })
        .sort("-createdAt")
        .limit(30),
    }),
  ),
);
router.post(
  "/security",
  verificationLimit,
  wrap(async (req, res) => {
    const code = req.body?.code;
    if (code === undefined) {
      check(mail.configured(), "SMTP unavailable", 503);
      const raw = crypto.randomBytes(16).toString("hex");
      await User.updateOne(
        { _id: req.user.id },
        {
          confirmHash: digest(raw),
          confirmUntil: new Date(Date.now() + 1200000),
        },
      );
      await mail.sendReset(req.user.email, raw, true);
    } else {
      check(typeof code === "string" && code.length === 32, "Check your code");
      const updated = await User.updateOne(
        {
          _id: req.user.id,
          confirmHash: digest(code),
          confirmUntil: { $gt: new Date() },
        },
        {
          $set: { verifiedAt: new Date() },
          $unset: { confirmHash: 1, confirmUntil: 1 },
        },
      );
      check(updated.modifiedCount, "Code invalid or expired");
    }
    res.sendStatus(204);
  }),
);
module.exports = router;
