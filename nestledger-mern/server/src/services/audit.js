const m = require("mongoose");
const schema = new m.Schema(
  { user: m.Schema.Types.ObjectId, action: String },
  { timestamps: true },
);
schema.index({ user: 1, createdAt: -1 });
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 86400 });
const Audit = m.model("AccountEvent", schema);
function track(req, res, next) {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method))
    res.once("finish", () => {
      const user = res.locals.accountId || req.user?.id;
      if (
        !user ||
        res.statusCode >= 400 ||
        !req.route ||
        ["typing", "read"].includes(req.body?.action)
      )
        return;
      const action = res.locals.accountId
        ? "Signed in"
        : req.method + " " + req.baseUrl + req.route.path;
      Audit.create({ user, action }).catch(() =>
        console.error("Activity log unavailable"),
      );
    });
  next();
}
module.exports = { track, Audit };
