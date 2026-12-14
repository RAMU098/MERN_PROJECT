require("dotenv").config({
  path: process.env.RENDER ? ["/etc/secrets/.env", ".env"] : ".env",
});
if (!process.env.CLIENT_ORIGIN && process.env.RENDER_EXTERNAL_URL)
  process.env.CLIENT_ORIGIN = process.env.RENDER_EXTERNAL_URL;
require("./config/validate")(process.env);
const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

setInterval(
  () =>
    require("./services/notice")
      .reminders()
      .catch(() => console.error("Reminder scan failed")),
  300000,
).unref();
// Connect to MongoDB first, then accept requests.
connectDB(process.env.MONGODB_URI)
  .then(() =>
    require("./routes/conversations").attach(
      app.listen(PORT, () =>
        console.log(`NestLedger API ready on http://localhost:${PORT}`),
      ),
    ),
  )
  .catch((err) => {
    console.error("Could not start the API:", err.message);
    process.exit(1);
  });
