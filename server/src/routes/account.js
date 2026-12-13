const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const { auth, optional, wrap } = require("../middleware/auth");
const { validId } = require("../middleware/validate");
const AppError = require("../middleware/AppError");
const Property = require("../models/Property");
const User = require("../models/User");
const c = require("../controllers/authController");
const limit = rateLimit({
  windowMs: 900000,
  limit: 30,
  handler: (req, res, next) =>
    next(new AppError(429, "LIMIT", "Too many attempts. Try again later.")),
});
router.post(["/register", "/login"], limit, wrap(c.password));
router.get("/google-config", (req, res) => {
  res.set("Cache-Control", "no-store");
  const id = process.env.GOOGLE_CLIENT_ID?.trim() || "";
  if (/^YOUR_CLIENT_ID\./i.test(id))
    return res.json({ clientId: null, placeholder: true });
  res.json({
    clientId: /^[\w-]+\.apps\.googleusercontent\.com$/.test(id) ? id : null,
  });
});
router.post("/link-google", limit, auth, wrap(c.google));
router.post("/google", limit, wrap(c.google));
const recovery = require("../controllers/recovery");
router.post("/forgot-password", limit, wrap(recovery.forgot));
router.post("/reset-password", limit, wrap(recovery.reset));
router.post("/logout", optional, wrap(c.logout));
router.get("/me", auth, (req, res) => c.profile(res, req.user));
router.patch(
  "/me",
  auth,
  wrap(async (req, res) => {
    if (req.body?.avatar !== undefined) {
      const a = req.body.avatar;
      if (
        typeof a !== "string" ||
        a.length > 500 ||
        (a && !/^https:\/\/[^\s]+$/i.test(a))
      )
        throw new AppError(400, "AVATAR", "Enter an HTTPS image URL");
      req.user.avatar = a;
    }
    req.user.name = c.validName(req.body?.name);
    c.profile(res, await req.user.save());
  }),
);
router.put(
  "/saved/:id",
  auth,
  validId,
  wrap(async (req, res) => {
    if (typeof req.body?.saved !== "boolean")
      throw new AppError(400, "INPUT", "Choose a saved state");
    if (req.body.saved && !(await Property.exists({ _id: req.params.id })))
      throw new AppError(404, "PROPERTY_NOT_FOUND", "Property not found");
    c.profile(
      res,
      await User.findByIdAndUpdate(
        req.user.id,
        { [req.body.saved ? "$addToSet" : "$pull"]: { saved: req.params.id } },
        { returnDocument: "after" },
      ).select("+googleId"),
    );
  }),
);
router.post(
  "/contact",
  limit,
  wrap(async (req, res) => {
    const { email, message } = req.body || {};
    if (typeof email !== "string" || typeof message !== "string")
      throw new AppError(400, "INPUT", "Enter email and message");
    await require("../models/Inquiry").create({ email, message });
    res.sendStatus(204);
  }),
);
module.exports = router;
