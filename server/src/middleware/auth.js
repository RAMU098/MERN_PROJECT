const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("./AppError");
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
function secret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
    throw new AppError(503, "CONFIG", "Configure JWT_SECRET on the server");
  return process.env.JWT_SECRET;
}
async function identity(req) {
  let claims;
  const key = secret();
  try {
    claims = jwt.verify(req.cookies.session, key, { algorithms: ["HS256"] });
  } catch {}
  if (claims)
    req.user = await User.findOne({
      _id: claims.sub,
      version: claims.version,
      suspended: { $ne: true },
    }).select("+googleId");
  return req.user;
}
const optional = wrap(async (req, res, next) => {
  if (req.cookies.session) await identity(req);
  next();
});
const auth = wrap(async (req, res, next) => {
  await identity(req);
  if (!req.user) throw new AppError(401, "AUTH_REQUIRED", "Please log in");
  next();
});
function authorize(user, listing) {
  if (user.role !== "admin" && !listing.owner?.equals(user._id))
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the owner or an administrator can manage this listing",
    );
}
module.exports = { identity, wrap, auth, optional, authorize, secret };
