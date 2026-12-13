const router = require("express").Router(),
  { auth, wrap } = require("../middleware/auth");
const User = require("../models/User"),
  Property = require("../models/Property"),
  Inquiry = require("../models/Inquiry"),
  Flag = require("./conversations").reports;
const { validId } = require("../middleware/validate");
router.use(auth);
router.get(
  "/",
  wrap(async (req, res) => {
    const admin = req.user.role === "admin";
    const listings = await Property.find(admin ? {} : { owner: req.user._id })
      .select("title availability hidden")
      .sort("-updatedAt")
      .limit(100)
      .lean();
    const ids = listings.map((p) => p._id);
    const [views, requests] = await Promise.all([
      User.aggregate([
        { $match: { recent: { $in: ids } } },
        { $unwind: "$recent" },
        { $match: { recent: { $in: ids } } },
        { $group: { _id: "$recent", n: { $sum: 1 } } },
      ]),
      Inquiry.aggregate([
        { $match: { property: { $in: ids } } },
        { $group: { _id: "$property", n: { $sum: 1 } } },
      ]),
    ]);
    const stats = listings.map((p) => ({
      ...p,
      views: views.find((v) => v._id.equals(p._id))?.n || 0,
      inquiries: requests.find((v) => v._id.equals(p._id))?.n || 0,
    }));
    res.json({
      stats,
      ...(admin
        ? {
            users: await User.find({ role: "user" })
              .sort("-createdAt")
              .limit(100)
              .select("name email suspended createdAt"),
            reports: await Flag.find({ resolved: false })
              .populate({ path: "subject", model: User, select: "name email" })
              .limit(100),
            total: await User.countDocuments(),
            listings: await Property.countDocuments(),
            messages: await require("mongoose")
              .model("DirectMessage")
              .countDocuments(),
          }
        : {}),
    });
  }),
);
router.put(
  "/:id",
  validId,
  wrap(async (req, res) => {
    if (req.user.role !== "admin") return res.sendStatus(403);
    if (typeof req.body?.hidden === "boolean")
      await Property.updateOne(
        { _id: req.params.id },
        { hidden: req.body.hidden },
      );
    else if (req.body?.resolve === true)
      await Flag.updateOne({ _id: req.params.id }, { resolved: true });
    else if (typeof req.body?.suspended === "boolean")
      await User.updateOne(
        { _id: req.params.id, role: "user" },
        { suspended: req.body.suspended, $inc: { version: 1 } },
      );
    else return res.sendStatus(400);
    res.sendStatus(204);
  }),
);
module.exports = router;
