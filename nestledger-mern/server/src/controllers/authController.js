const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { secret } = require("../middleware/auth");
const AppError = require("../middleware/AppError");
const User = require("../models/User");
const options = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api",
};
function profile(res, user) {
  const { _id, name, email, role, saved, avatar, recent } = user;
  res.json({
    data: {
      _id,
      name,
      email,
      role,
      saved,
      avatar,
      recent,
      googleLinked: Boolean(user.googleId),
    },
  });
}
function sign(res, user) {
  if (user.suspended) throw new AppError(403, "SUSPENDED", "Account suspended");
  const token = jwt.sign({ sub: user.id, version: user.version }, secret(), {
    expiresIn: "7d",
  });
  res.locals.accountId = user.id;
  res.cookie("session", token, { ...options, maxAge: 604800000 });
  profile(res, user);
}
function validName(name) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80)
    throw new AppError(400, "NAME", "Enter a name of up to 80 characters");
  return name.trim();
}
async function password(req, res) {
  secret();
  const { name, email, password } = req.body || {};
  if (
    typeof email !== "string" ||
    !/^\S+@[^\s@]+\.\S+$/.test(email.trim()) ||
    email.length > 254 ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password) > 72
  )
    throw new AppError(
      400,
      "INPUT",
      "Enter a valid email and a password of 8 characters or more (maximum 72 bytes)",
    );
  const address = email.trim().toLowerCase();
  if (req.path === "/register") {
    const user = await User.create({
      name: validName(name),
      email: address,
      passwordHash: await bcrypt.hash(password, 12),
    });
    return sign(res.status(201), user);
  }
  const user = await User.findOne({ email: address }).select(
    "+passwordHash +googleId",
  );
  if (
    !user?.passwordHash ||
    !(await bcrypt.compare(password, user.passwordHash))
  )
    throw new AppError(401, "LOGIN", "Invalid email or password");
  sign(res, user);
}
// Cache Google's public signing certificates between logins.
const verifier = new OAuth2Client();
async function google(req, res) {
  secret();
  const audience = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!audience || /^YOUR_CLIENT_ID\./i.test(audience))
    throw new AppError(503, "CONFIG", "Google sign-in is unavailable");
  const credential = req.body?.credential;
  if (
    typeof credential !== "string" ||
    !credential.trim() ||
    credential.length > 16384
  )
    throw new AppError(401, "GOOGLE", "Missing or invalid Google credential");
  let data;
  try {
    data = (
      await verifier.verifyIdToken({
        idToken: credential,
        audience,
      })
    ).getPayload();
  } catch {}
  if (
    data?.email_verified !== true ||
    typeof data.sub !== "string" ||
    !data.sub.trim() ||
    typeof data.email !== "string" ||
    data.email.length > 254 ||
    !/^\S+@\S+\.\S+$/.test(data.email)
  )
    throw new AppError(401, "GOOGLE", "Google verification failed");
  const email = data.email.trim().toLowerCase();
  const avatar =
    typeof data.picture === "string" &&
    /^https:\/\/[^\s]+$/i.test(data.picture) &&
    data.picture.length <= 1024
      ? data.picture
      : undefined;
  if (req.path === "/link-google") {
    const current = await User.findById(req.user.id).select(
      "+passwordHash +googleId",
    );
    if (
      !current ||
      current.suspended ||
      current.version !== req.user.version ||
      current.googleId ||
      !current.passwordHash ||
      typeof req.body.password !== "string" ||
      !(await bcrypt.compare(req.body.password, current.passwordHash)) ||
      current.email !== email
    )
      throw new AppError(
        403,
        "LINK",
        "Confirm the original password and use the same Google email",
      );
    const linked = await User.findOneAndUpdate(
      {
        _id: current.id,
        version: current.version,
        googleId: { $exists: false },
      },
      {
        $set: {
          googleId: data.sub,
          avatar: current.avatar || avatar,
          verifiedAt: new Date(),
        },
        $inc: { version: 1 },
      },
      { returnDocument: "after" },
    ).select("+googleId");
    if (!linked)
      throw new AppError(409, "LINK", "Account changed. Sign in again.");
    return sign(res, linked);
  }
  // Identity is keyed by the verified subject. Email alone cannot link a password account.
  const bySubject = () =>
    User.findOne({ googleId: data.sub }).select("+googleId");
  let user = await bySubject();
  if (!user) {
    try {
      user = await User.create({
        googleId: data.sub,
        email,
        avatar,
        verifiedAt: new Date(),
        name: validName(
          (data.name?.trim() || email.split("@")[0]).slice(0, 80),
        ),
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      // A concurrent first sign-in may have created this subject already.
      user = await bySubject();
      if (!user)
        throw new AppError(
          409,
          "LINK_REQUIRED",
          "This email already has an account. Sign in with your original method, then open Profile → Link my Google account.",
        );
    }
  }
  sign(res, user);
}
async function logout(req, res) {
  if (req.user)
    await User.updateOne(
      { _id: req.user.id, version: req.user.version },
      { $inc: { version: 1 } },
    );
  res.clearCookie("session", options).sendStatus(204);
}
module.exports = { password, google, logout, profile, validName };
