require("./setupEnv");
const { test, before, after } = require("node:test"),
  assert = require("node:assert/strict");
const request = require("supertest"),
  app = require("../app");
const { connectTestDb, clearTestDb, closeTestDb } = require("./testDb");
const { once } = require("node:events");
const owner = request.agent(app),
  buyer = request.agent(app),
  stranger = request.agent(app);
let cookie, p;
before(async () => {
  await connectTestDb();
  await clearTestDb();
  for (const [i, agent] of [owner, buyer, stranger].entries()) {
    const r = await agent
      .post("/api/account/register")
      .send({
        name: "Trial User",
        email: "trial" + i + "@example.test",
        password: "secure-example",
      })
      .expect(201);
    if (!i) cookie = r.headers["set-cookie"][0].split(";")[0];
  }
  await buyer
    .post("/api/tools/searches")
    .send({ query: "search=Pune&maxPrice=200000" })
    .expect(204);
  const r = await owner
    .post("/api/properties")
    .send({
      title: "Garden plot",
      city: "Pune",
      description: "Example",
      price: 100000,
      propertyType: "Plot",
      listingType: "Sale",
      area: 1200,
      landCategory: "Residential",
      contact: {
        name: "Test",
        phone: "1234567890",
        email: "trial0@example.test",
      },
    })
    .expect(201);
  p = r.body.data;
});
after(async () => {
  await clearTestDb();
  await closeTestDb();
});
test("saved alerts, media validation, price history and dashboard permissions", async () => {
  assert.equal((await buyer.get("/api/tools")).body.notifications.length, 1);
  await owner
    .patch("/api/properties/" + p._id)
    .send({ panoramaUrl: "javascript:bad" })
    .expect(400);
  const r = await owner
    .patch("/api/properties/" + p._id)
    .send({ price: 150000, roomNames: "Garden,Gate" })
    .expect(200);
  assert.deepEqual(
    r.body.data.priceRecords.map((v) => v.price),
    [100000, 150000],
  );
  assert.equal((await buyer.get("/api/overview")).body.stats.length, 0);
  assert.equal((await owner.get("/api/overview")).body.stats.length, 1);
  await buyer
    .put("/api/overview/" + p.owner)
    .send({ suspended: true })
    .expect(403);
});
test(
  "private realtime dispatch, unread history, reports and blocking",
  { timeout: 15000 },
  async () => {
    const server = app.listen(0, "127.0.0.1"),
      io = require("../routes/conversations").attach(server);
    await once(server, "listening");
    const socket = require("socket.io-client").io(
      "http://127.0.0.1:" + server.address().port,
      {
        path: "/api/realtime",
        transports: ["websocket"],
        extraHeaders: {
          Cookie: cookie,
          Origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
        },
        reconnection: false,
      },
    );
    try {
      await Promise.race([
        once(socket, "connect"),
        once(socket, "connect_error").then(([e]) => {
          throw e;
        }),
      ]);
      const path = "/api/conversations/",
        t = (await buyer.post(path + "start/" + p._id).expect(200)).body._id;
      await stranger.get(path + t).expect(403);
      await stranger
        .post(path + t)
        .send({ action: "send", text: "Hi" })
        .expect(403);
      const event = once(socket, "refresh", {
        signal: AbortSignal.timeout(5000),
      });
      await buyer
        .post(path + t)
        .send({ action: "send", text: "Visit?" })
        .expect(204);
      await event;
      assert.equal((await owner.get(path)).body[0].unread, 1);
      assert.equal((await owner.get(path + t)).body.messages[0].text, "Visit?");
      await owner
        .post(path + t)
        .send({ action: "read" })
        .expect(204);
      assert.equal((await owner.get(path)).body[0].unread, 0);
      await owner
        .post(path + t)
        .send({ action: "report", text: "Review" })
        .expect(204);
      await owner
        .post(path + t)
        .send({ action: "block" })
        .expect(204);
      await buyer
        .post(path + t)
        .send({ action: "send", text: "Again" })
        .expect(403);
    } finally {
      socket.disconnect();
      io.close();
      server.close();
    }
  },
);
test("admin moderation removes listings from discovery while keeping owner access", async () => {
  await require("../models/User").updateOne(
    { email: "trial2@example.test" },
    { role: "admin" },
  );
  const path = "/api/overview/" + p._id;
  await owner.put(path).send({ hidden: true }).expect(403);
  await stranger.put(path).send({ hidden: true }).expect(204);
  await buyer.get("/api/properties/" + p._id).expect(404);
  assert.equal((await buyer.get("/api/properties?map=1")).body.data.length, 0);
  await owner.get("/api/properties/" + p._id).expect(200);
  await stranger.put(path).send({ hidden: false }).expect(204);
  await buyer.get("/api/properties/" + p._id).expect(200);
});
