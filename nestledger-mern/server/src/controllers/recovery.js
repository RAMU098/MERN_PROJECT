const crypto = require("node:crypto");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const AppError = require("../middleware/AppError");
const mail = require("../services/emailService");
const digest = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
async function forgot(req, res) {
  if (!mail.configured())
    throw new AppError(
      503,
      "MAIL",
      "Password reset email is not configured yet.",
    );
  const email = req.body?.email;
  if (
    typeof email !== "string" ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    email.length > 254
  )
    throw new AppError(400, "EMAIL", "Enter a valid email");
  const token = crypto.randomBytes(32).toString("hex");
  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase(), passwordHash: { $exists: true } },
    {
      $set: {
        resetHash: digest(token),
        resetExpires: new Date(Date.now() + 1200000),
      },
    },
  );
  res.sendStatus(202);
  if (user)
    mail.sendReset(user.email, token).catch(async () => {
      console.error("Password reset email delivery failed");
      await User.updateOne(
        { _id: user.id, resetHash: digest(token) },
        { $unset: { resetHash: 1, resetExpires: 1 } },
      ).catch(() => {});
    });
}
async function reset(req, res) {
  const { password, token } = req.body || {};
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token) ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password) > 72
  )
    throw new AppError(
      400,
      "INPUT",
      "Check the link and use at least 8 characters (72 bytes maximum)",
    );
  const changed = await User.updateOne(
    { resetHash: digest(token), resetExpires: { $gt: new Date() } },
    {
      $set: { passwordHash: await bcrypt.hash(password, 12) },
      $inc: { version: 1 },
      $unset: { resetHash: 1, resetExpires: 1 },
    },
  );
  if (!changed.modifiedCount)
    throw new AppError(400, "RESET", "This link is invalid or has expired");
  res.clearCookie("session", { path: "/api" }).sendStatus(204);
}
module.exports = { forgot, reset };
