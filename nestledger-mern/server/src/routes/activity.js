const { notice: notify } = require("../services/notice");
const router = require("express").Router();
const { auth, wrap } = require("../middleware/auth");
const AppError = require("../middleware/AppError");
const { validId } = require("../middleware/validate");
const Visit = require("../models/Visit");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const { rateLimit } = require("express-rate-limit");
router.use(auth);
const limit = rateLimit({
  windowMs: 900000,
  limit: 40,
  handler: (req, res, next) =>
    next(new AppError(429, "LIMIT", "Please try again later")),
});
router.get(
  "/",
  wrap(async (req, res) => {
    const q =
      req.user.role === "admin"
        ? {}
        : { $or: [{ sender: req.user.id }, { owner: req.user.id }] };
    const [visits, inquiries] = await Promise.all(
      [Visit, Inquiry].map((model) =>
        model.find(q).sort({ createdAt: -1 }).limit(100).lean(),
      ),
    );
    res.json({ visits, inquiries });
  }),
);
for (const [route, Model] of [
  ["visits", Visit],
  ["inquiries", Inquiry],
]) {
  router.post(
    "/" + route + "/:id",
    limit,
    validId,
    wrap(async (req, res) => {
      const p = await Property.findById(req.params.id);
      if (!p || p.hidden)
        throw new AppError(404, "MISSING", "Property not found");
      if (p.owner?.equals(req.user._id))
        throw new AppError(400, "OWNER", "This is your own property");
      const { message = "", scheduledAt } = req.body || {};
      if (
        typeof message !== "string" ||
        message.length > 1000 ||
        (Model === Inquiry && !message.trim())
      )
        throw new AppError(
          400,
          "MESSAGE",
          "Check the message (maximum 1000 characters)",
        );
      const fields = {
        sender: req.user.id,
        owner: p.owner,
        email: req.user.email,
        property: p._id,
        title: p.title,
        message: message.trim(),
      };
      if (Model === Visit) {
        if (p.availability !== "Available")
          throw new AppError(409, "STATUS", "Listing is unavailable");
        const date = new Date(scheduledAt);
        if (
          typeof scheduledAt !== "string" ||
          !(date > Date.now()) ||
          date - Date.now() > 180 * 86400000
        )
          throw new AppError(
            400,
            "DATE",
            "Choose a future date within 180 days",
          );
        if (
          await Visit.exists({
            property: p._id,
            scheduledAt: date,
            status: "Approved",
          })
        )
          throw new AppError(409, "SLOT", "Already booked");
        fields.scheduledAt = date;
      }
      let data;
      try {
        data = await Model.create(fields);
      } catch (e) {
        if (e.code === 11000)
          throw new AppError(
            409,
            "DUPLICATE",
            "This time is already requested",
          );
        throw e;
      }
      await notify(
        p.owner,
        (Model === Visit ? "New visit request for " : "New inquiry for ") +
          p.title,
      );
      res.status(201).json({ data });
    }),
  );
  router.patch(
    "/" + route + "/:id",
    validId,
    wrap(async (req, res) => {
      const entry = await Model.findById(req.params.id);
      if (!entry) throw new AppError(404, "MISSING", "Request not found");
      const manages =
        req.user.role === "admin" || entry.owner?.equals(req.user._id);
      const status = req.body?.status;
      if (
        !manages &&
        !(
          entry.sender?.equals(req.user._id) &&
          status === "Cancelled" &&
          Model === Visit
        )
      )
        throw new AppError(403, "FORBIDDEN", "Access denied");
      const allowed =
        Model === Visit
          ? {
              Pending: ["Approved", "Declined", "Cancelled"],
              Approved: ["Cancelled", "Completed"],
            }
          : { Open: ["Resolved"] };
      if (!allowed[entry.status]?.includes(status))
        throw new AppError(400, "STATUS", "Invalid status change");
      if (
        status === "Approved" &&
        !(await Property.exists({
          _id: entry.property,
          availability: "Available",
        }))
      )
        throw new AppError(409, "STATUS", "Property unavailable");
      try {
        const data = await Model.findOneAndUpdate(
          {
            _id: entry.id,
            status: entry.status,
            ...(Model === Visit ? { scheduledAt: entry.scheduledAt } : {}),
          },
          {
            $set: { status },
            ...(Model === Visit
              ? {
                  $push: {
                    history: {
                      at: new Date(),
                      status: entry.status,
                      scheduledAt: entry.scheduledAt,
                    },
                  },
                }
              : {}),
          },
          { returnDocument: "after" },
        );
        if (!data) throw new AppError(409, "CONFLICT", "Refresh the dashboard");
        await notify(
          entry.sender?.equals(req.user._id) ? entry.owner : entry.sender,
          (entry.title || "Inquiry") +
            " · " +
            (status === "Approved" ? "Confirmed" : status),
        );
        res.json({ data });
      } catch (e) {
        if (e.code === 11000)
          throw new AppError(
            409,
            "SLOT",
            "Another visit is approved at that time",
          );
        throw e;
      }
    }),
  );
}
router.get(
  "/slots/:id",
  validId,
  wrap(async (req, res) => {
    const start = new Date();
    start.setUTCDate(start.getUTCDate() + 1);
    start.setUTCHours(4, 30, 0, 0);
    const taken = await Visit.find({
      property: req.params.id,
      status: "Approved",
      scheduledAt: { $gte: start },
    }).distinct("scheduledAt");
    const slots = [];
    for (let d = 0; d < 14; d++)
      for (const h of [0, 2, 4, 6]) {
        const date = new Date(+start + d * 86400000 + h * 3600000);
        if (!taken.some((t) => +t === +date)) slots.push(date);
      }
    res.json(slots);
  }),
);
router.put(
  "/reschedule/:id",
  limit,
  validId,
  wrap(async (req, res) => {
    const v = await Visit.findOne({
      _id: req.params.id,
      sender: req.user.id,
      status: { $in: ["Pending", "Approved"] },
    });
    if (!v)
      throw new AppError(403, "VISIT", "Active customer request required");
    const date = new Date(req.body?.scheduledAt);
    if (!(date > Date.now()) || date - Date.now() > 180 * 86400000)
      throw new AppError(400, "DATE", "Choose a date within 180 days");
    if (
      !(await Property.exists({
        _id: v.property,
        hidden: { $ne: true },
        availability: "Available",
      })) ||
      (await Visit.exists({
        property: v.property,
        scheduledAt: date,
        status: "Approved",
      }))
    )
      throw new AppError(409, "SLOT", "Unavailable");
    const changed = await Visit.updateOne(
      { _id: v.id, status: v.status, scheduledAt: v.scheduledAt },
      {
        $set: { scheduledAt: date, status: "Pending", reminded: false },
        $push: {
          history: {
            at: new Date(),
            status: v.status,
            scheduledAt: v.scheduledAt,
          },
        },
      },
    );
    if (!changed.modifiedCount)
      throw new AppError(409, "SLOT", "Refresh and try again");
    await notify(v.owner, "Visit rescheduled · " + v.title);
    res.sendStatus(204);
  }),
);
module.exports = router;
