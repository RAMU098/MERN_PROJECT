module.exports = function validate(env) {
  if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URI || ""))
    throw Error("Set MONGODB_URI");
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32)
    throw Error("JWT_SECRET must be at least 32 characters");
  const origin = new URL(env.CLIENT_ORIGIN || "http://localhost:5173");
  if (
    origin.origin !== (env.CLIENT_ORIGIN || "http://localhost:5173") ||
    !["http:", "https:"].includes(origin.protocol)
  )
    throw Error("CLIENT_ORIGIN must be an HTTP(S) origin without a path");
  if (
    env.GOOGLE_CLIENT_ID?.trim() &&
    !/^[\w-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID.trim())
  )
    throw Error("Check GOOGLE_CLIENT_ID");
};
