import { createServer } from "vite";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
export default async function start(config) {
  const require = createRequire(
    new URL("../../server/package.json", import.meta.url),
  );
  const name = "nestledger_browser_" + randomBytes(8).toString("hex") + "_test";
  const uri = "mongodb://127.0.0.1:27017/" + name;
  Object.assign(process.env, {
    JWT_SECRET: randomBytes(40).toString("hex"),
    CLIENT_ORIGIN: "http://127.0.0.1:5197",
    API_TARGET: "http://127.0.0.1:5097",
    GOOGLE_CLIENT_ID: "",
    VITE_GOOGLE_CLIENT_ID: "",
    VITE_GOOGLE_MAPS_API_KEY: "",
  });
  execFileSync(process.execPath, [require.resolve("./src/seed/seed")], {
    env: { ...process.env, MONGODB_URI: uri },
  });
  const db = await require("./src/config/db")(uri);
  if (config.metadata?.googleFlow) {
    const { install } = await import("./google-fixture.js");
    install(require);
  }
  const api = require("./src/app").listen(5097, "127.0.0.1");
  require("./src/routes/conversations").attach(api);
  let vite;
  async function close() {
    await vite?.close();
    api.close();
    api.closeAllConnections();
    if (db.name === name) await db.dropDatabase();
    await db.close();
  }
  try {
    await once(api, "listening");
    vite = await createServer({
      server: { host: "127.0.0.1", port: 5197, strictPort: true },
    });
    await vite.listen();
    return close;
  } catch (err) {
    await close();
    throw err;
  }
}
