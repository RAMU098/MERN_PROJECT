const swagger = require("swagger-ui-express");
module.exports = (app) => {
  const spec = {
    openapi: "3.0.3",
    info: {
      title: "NestLedger",
      version: "2.0.0",
      description:
        "Session cookie API. Authorized writes require the configured web origin.",
    },
    servers: [{ url: "/api" }],
    components: {
      securitySchemes: {
        session: { type: "apiKey", in: "cookie", name: "session" },
      },
    },
    paths: {},
  };
  for (const layer of app._router.stack) {
    const routes = layer.handle.stack || [layer];
    for (const { route } of routes) {
      if (!route) continue;
      const prefix = layer.handle.stack
        ? [
            "activity",
            "account",
            "tools",
            "smart",
            "reviews",
            "properties",
            "conversations",
            "overview",
          ].find((s) => layer.regexp.test("/api/" + s + "/"))
        : null;
      if (!prefix && !String(route.path).startsWith("/api/")) continue;
      for (const original of [route.path].flat()) {
        const path = (
          prefix
            ? "/" + prefix + (original === "/" ? "" : original)
            : original.slice(4)
        ).replace(/:(\w+)/g, "{$1}");
        for (const method of Object.keys(route.methods)) {
          const parameters = Array.from(path.matchAll(/\{(\w+)\}/g), (m) => ({
            name: m[1],
            in: "path",
            required: true,
            schema: { type: "string" },
          }));
          const op = {
            tags: [prefix || "Public"],
            parameters,
            responses: {
              "2XX": { description: "Success" },
              "4XX": { description: "Check input and session access" },
            },
          };
          if (
            route.stack.some(
              (s) => s.handle === require("./middleware/auth").auth,
            ) ||
            [
              "smart",
              "reviews",
              "activity",
              "tools",
              "overview",
              "conversations",
            ].includes(prefix)
          )
            op.security = [{ session: [] }];
          if (["post", "put", "patch"].includes(method))
            op.requestBody = {
              content:
                prefix === "reviews" && method === "post"
                  ? Object.fromEntries(
                      ["image/png", "image/jpeg"].map((type) => [
                        type,
                        { schema: { type: "string", format: "binary" } },
                      ]),
                    )
                  : { "application/json": { schema: { type: "object" } } },
            };
          (spec.paths[path] ??= {})[method] = op;
        }
      }
    }
  }
  app.get("/api/openapi.json", (req, res) => res.json(spec));
  app.use(
    "/api/docs",
    swagger.serve,
    swagger.setup(spec, { swaggerOptions: { supportedSubmitMethods: [] } }),
  );
};
