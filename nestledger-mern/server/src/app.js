const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const propertyRoutes = require("./routes/propertyRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

// The app is created here but NOT started here, so tests can import it.
const app = express();

// In the combined deployment, keep API requests out of the SPA fallback.
if (process.env.CLIENT_DIST) {
  const root = require("node:path").resolve(process.env.CLIENT_DIST);
  const files = express.static(root, { index: false });
  app.get(/^(?!\/api(?:\/|$))/i, (req, res, next) => {
    files(req, res, (err) => {
      if (err || !req.accepts("html") || req.path.startsWith("/assets/"))
        return next(err);
      res.set("Cache-Control", "no-cache").sendFile("index.html", { root });
    });
  });
}

app.use(require("helmet")());
app.use(require("cookie-parser")());
app.use((req, res, next) => {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.headers.origin &&
    req.headers.origin !==
      (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  )
    return next(
      new (require("./middleware/AppError"))(
        403,
        "ORIGIN",
        "Origin not allowed",
      ),
    );
  next();
});
app.use(
  cors({
    credentials: true,
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    api: "up",
    database: dbReady ? "connected" : "disconnected",
  });
});

app.get(
  "/api/public-catalogue",
  require("./middleware/auth").wrap(async (req, res) => {
    const rows = await require("./models/Property")
      .find({ hidden: { $ne: true } })
      .select("title city price listingType availability -_id")
      .sort("-updatedAt")
      .limit(50)
      .lean();
    res.set("X-Nest-Public", "1").json(rows);
  }),
);
app.use("/api", require("./services/audit").track);
app.use("/api/activity", require("./routes/activity"));
app.use("/api/tools", require("./routes/tools"));
app.use("/api/account", require("./routes/account"));
app.use("/api/properties", propertyRoutes);
app.use("/api/conversations", require("./routes/conversations"));
app.use("/api/overview", require("./routes/overview"));
app.use("/api/smart", require("./routes/smart"));
app.use("/api/reviews", require("./routes/reviews"));
require("./docs")(app);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
