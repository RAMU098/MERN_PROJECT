require("./setupEnv");
const { before, after, test } = require("node:test"),
  assert = require("node:assert/strict"),
  db = require("./testDb"),
  api = require("supertest"),
  app = require("../app"),
  a = api.agent(app),
  b = api.agent(app);
let p;
before(async () => {
  await db.connectTestDb();
  await db.clearTestDb();
  for (const [i, c] of [a, b].entries())
    await c
      .post("/api/account/register")
      .send({
        name: "Demo",
        email: "test" + i + "@example.test",
        password: "secure-example",
      })
      .expect(201);
  p = (
    await a
      .post("/api/properties")
      .send({
        title: "House",
        city: "Pune",
        description: "Example",
        price: 100000,
        propertyType: "House",
        listingType: "Sale",
        latitude: 18,
        longitude: 73,
        contact: {
          name: "Test",
          phone: "1234567890",
          email: "test0@example.test",
        },
      })
      .expect(201)
  ).body.data;
});
after(async () => {
  await db.clearTestDb();
  await db.closeTestDb();
});
test("private cards", async () => {
  const path = "/api/smart/space";
  await b
    .put(path + "/" + p._id)
    .send({ note: "Private", stage: 1 })
    .expect(200);
  assert.equal((await a.get(path)).body.length, 0);
  assert.equal((await b.get(path)).body[0].note, "Private");
});
test("polygon filtering", async () => {
  const path = "/api/properties?map=1";
  for (const [polygon, n] of [
    [
      [
        [72, 17],
        [74, 17],
        [74, 19],
        [72, 19],
      ],
      1,
    ],
    [
      [
        [10, 10],
        [11, 10],
        [11, 11],
      ],
      0,
    ],
  ])
    assert.equal(
      (
        await a
          .get(path)
          .query({ polygon: JSON.stringify(polygon) })
          .expect(200)
      ).body.data.length,
      n,
    );
  await a.get(path).query({ polygon: "[]" }).expect(400);
});
test("scan access and review", async () => {
  const path = "/api/reviews/",
    file = await require("sharp")({
      create: { width: 10, height: 10, channels: 3, background: "white" },
    })
      .png()
      .toBuffer();
  await b
    .post(path + p._id)
    .type("png")
    .send(file)
    .expect(403);
  await a
    .post(path + p._id)
    .type("png")
    .send(Buffer.from("bad"))
    .expect(400);
  const { body } = await a
    .post(path + p._id)
    .type("png")
    .send(file)
    .expect(201);
  await b.get(path + body.id).expect(404);
  await a.get(path + body.id).expect(200);
  const User = require("../models/User");
  await User.updateOne({ email: "test1@example.test" }, { role: "admin" });
  await b
    .patch(path + body.id)
    .send({ status: "Rejected", note: "Unreadable" })
    .expect(200);
  await User.updateOne({ email: "test1@example.test" }, { role: "user" });
  assert.equal((await a.get(path)).body[0].file, undefined);
});
test("notice preferences", async () => {
  const n = require("../services/notice").notice,
    url = "/api/smart/notices";
  const count = (await a.get(url)).body.count;
  await a
    .put(url)
    .send({ muted: ["messages"] })
    .expect(204);
  await n(p.owner, "test", "messages");
  assert.equal((await a.get(url)).body.count, count);
  await n(p.owner, "test", "changes");
  assert.equal((await a.get(url)).body.count, count + 1);
});
test("schedule history", async () => {
  const path = "/api/activity/",
    slots = (await b.get(path + "slots/" + p._id)).body;
  const r = await b
    .post(path + "visits/" + p._id)
    .send({ scheduledAt: slots[0] })
    .expect(201);
  await b
    .put(path + "reschedule/" + r.body.data._id)
    .send({ scheduledAt: slots[1] })
    .expect(204);
  assert.equal((await b.get(path)).body.visits[0].history.length, 1);
});
test("single-use email verification", async () => {
  const mail = require("../services/emailService");
  let code;
  mail.configured = () => true;
  mail.sendReset = async (to, v) => {
    code = v;
  };
  const path = "/api/smart/security";
  await a.post(path).send({}).expect(204);
  await b.post(path).send({ code }).expect(400);
  await a.post(path).send({ code }).expect(204);
  await a.post(path).send({ code }).expect(400);
  assert.equal((await a.get(path)).body.verified, true);
});
