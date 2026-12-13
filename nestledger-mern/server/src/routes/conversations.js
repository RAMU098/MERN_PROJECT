const router = require("express").Router();
const m = require("mongoose"),
  { auth, identity, wrap } = require("../middleware/auth"),
  { validId } = require("../middleware/validate");
const Property = require("../models/Property"),
  User = require("../models/User"),
  AppError = require("../middleware/AppError");
const id = m.Schema.Types.ObjectId;
const threadSchema = new m.Schema(
  { property: id, title: String, buyer: id, owner: id },
  { timestamps: true },
);
threadSchema.index({ property: 1, buyer: 1, owner: 1 }, { unique: true });
threadSchema.index({ owner: 1, updatedAt: -1 });
threadSchema.index({ buyer: 1, updatedAt: -1 });
const Thread = m.model("Conversation", threadSchema);
const schema = new m.Schema(
  {
    thread: id,
    sender: id,
    to: id,
    text: String,
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
schema.index({ thread: 1, _id: -1 });
schema.index({ to: 1, read: 1 });
const Message = m.model("DirectMessage", schema);
const Flag = m.model(
  "ConversationReport",
  new m.Schema(
    { thread: id, by: id, subject: id, reason: String, resolved: Boolean },
    { timestamps: true },
  ),
);
let io;
const room = (user) => "member:" + user;
const online = (user) =>
  Boolean(io?.sockets.adapter.rooms.get(room(user))?.size);
async function notify(user, event, value) {
  for (const socket of (await io?.in(room(user)).fetchSockets()) || []) {
    const fresh = await identity({ cookies: socket.request.cookies });
    if (fresh?.id === user) socket.emit(event, value);
    else socket.disconnect(true);
  }
}
router.attach = (server) => {
  const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  io = new (require("socket.io").Server)(server, {
    path: "/api/realtime",
    cors: { origin, credentials: true },
    allowRequest: (req, cb) => cb(null, req.headers.origin === origin),
    transports: ["websocket"],
  });
  io.engine.use(require("cookie-parser")());
  io.use(async (socket, next) => {
    try {
      const user = await identity(socket.request);
      if (user) {
        socket.join(room(user.id));
        return next();
      }
    } catch {}
    next(new Error("Sign in required"));
  });
  return io;
};
function deny() {
  throw new AppError(403, "ACCESS", "Conversation unavailable");
}
router.use(
  auth,
  require("express-rate-limit").rateLimit({ windowMs: 60000, limit: 150 }),
);
router.get(
  "/",
  wrap(async (req, res) => {
    const me = req.user._id;
    const threads = await Thread.find({ $or: [{ owner: me }, { buyer: me }] })
      .sort("-updatedAt")
      .limit(100)
      .lean();
    const counts = await Message.aggregate([
      { $match: { to: me, read: false } },
      { $group: { _id: "$thread", n: { $sum: 1 } } },
    ]);
    res.json(
      threads.map((t) => ({
        ...t,
        unread: counts.find((c) => c._id.equals(t._id))?.n || 0,
      })),
    );
  }),
);
router.post(
  "/start/:id",
  validId,
  wrap(async (req, res) => {
    const p = await Property.findById(req.params.id);
    if (p?.hidden || !p?.owner || p.owner.equals(req.user._id)) deny();
    const filter = { buyer: req.user._id, owner: p.owner, property: p._id };
    res.json(
      await Thread.findOneAndUpdate(
        filter,
        { $setOnInsert: { ...filter, title: p.title } },
        { upsert: true, returnDocument: "after" },
      ),
    );
  }),
);
async function access(req) {
  const t = await Thread.findById(req.params.id);
  const me = req.user;
  if (!t || (!t.owner.equals(me._id) && !t.buyer.equals(me._id))) deny();
  const other = await User.findById(t.owner.equals(me._id) ? t.buyer : t.owner);
  if (!other || !(await Property.exists({ _id: t.property, owner: t.owner })))
    deny();
  const blocked = me.blocked.includes(other._id);
  return {
    t,
    other,
    blocked,
    disabled: blocked || other.blocked.includes(me._id) || other.suspended,
  };
}
router.get(
  "/:id",
  validId,
  wrap(async (req, res) => {
    const { t, other, blocked, disabled } = await access(req);
    const filter = { thread: t._id };
    if (req.query.before && m.isObjectIdOrHexString(req.query.before))
      filter._id = { $lt: req.query.before };
    const messages = await Message.find(filter).sort("-_id").limit(50);
    res.json({
      messages: messages.reverse(),
      name: other.name,
      blocked,
      disabled,
      online: !disabled && online(other.id),
    });
  }),
);
router.post(
  "/:id",
  validId,
  wrap(async (req, res) => {
    const { t, other, disabled } = await access(req);
    const { action, text } = req.body || {},
      me = req.user._id;
    const valid =
      typeof text === "string" && text.trim() && text.length <= 1500;
    if (action === "read")
      await Message.updateMany(
        { thread: t._id, to: me, read: false },
        { read: true },
      );
    else if (action === "block" || action === "unblock")
      await User.updateOne(
        { _id: me },
        {
          [action === "block" ? "$addToSet" : "$pull"]: { blocked: other._id },
        },
      );
    else if (action === "report" && valid)
      await Flag.create({
        thread: t._id,
        subject: other._id,
        by: me,
        reason: text.trim(),
        resolved: false,
      });
    else if (disabled) deny();
    else if (action === "typing") await notify(other.id, "typing", t.id);
    else if (action === "send" && valid) {
      await Message.create({
        thread: t._id,
        sender: me,
        to: other._id,
        text: text.trim(),
      });
      await Thread.updateOne({ _id: t._id }, { updatedAt: new Date() });
      await require("../services/notice").notice(
        other.id,
        "New message · " + t.title,
        "messages",
      );
      await notify(other.id, "refresh");
    } else throw new AppError(400, "MESSAGE", "Check the message and action");
    res.sendStatus(204);
  }),
);
router.signal = notify;
router.reports = Flag;
module.exports = router;
