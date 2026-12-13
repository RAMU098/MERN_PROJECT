require("./setupEnv");
const { test, before: beforeAll, after: afterAll } = require("node:test");
const { expect } = require("expect");
const jest = require("jest-mock");
const request = require("supertest");
const app = require("../app");
const { connectTestDb, clearTestDb, closeTestDb } = require("./testDb");
const User = require("../models/User");
const Property = require("../models/Property");
const { OAuth2Client } = require("google-auth-library");
beforeAll(async () => {
  await connectTestDb();
  await clearTestDb();
  await User.createIndexes();
});
afterAll(async () => {
  await clearTestDb();
  await closeTestDb();
});
const user = {
  name: "Owner",
  email: "owner@example.test",
  password: "secure-example",
};
const listing = {
  title: "Garden",
  city: "Pune",
  description: "Example",
  price: 100000,
  propertyType: "Plot",
  listingType: "Sale",
  area: 1200,
  latitude: 18,
  longitude: 73,
  landCategory: "Residential",
  contact: { name: "Test", phone: "1234567890", email: user.email },
};
test("contact messages persist and require a valid email", async () => {
  await request(app)
    .post("/api/account/contact")
    .send({ email: "bad", message: "Details" })
    .expect(400);
  await request(app)
    .post("/api/account/contact")
    .send({ email: user.email, message: "Details" })
    .expect(204);
  expect(
    await require("../models/Inquiry").countDocuments({ email: user.email }),
  ).toBe(1);
});
test("protected writes", async () => {
  await request(app).post("/api/properties").send(listing).expect(401);
});
test("registration, password storage, login and revocation", async () => {
  const client = request.agent(app);
  const r = await client
    .post("/api/account/register")
    .send({ ...user, role: "admin" })
    .expect(201);
  expect(r.body.data.role).toBe("user");
  expect(
    (await User.findOne({ email: user.email }).select("+passwordHash"))
      .passwordHash,
  ).not.toBe(user.password);
  await client.post("/api/account/register").send(user).expect(409);
  await client
    .post("/api/account/login")
    .send({ ...user, password: "invalid!!" })
    .expect(401);
  await client.post("/api/account/login").send(user).expect(200);
  await client.patch("/api/account/me").send({ name: "Edited" }).expect(200);
  await client.post("/api/account/logout").expect(204);
  await request(app)
    .get("/api/account/me")
    .set("Cookie", r.headers["set-cookie"][0].split(";")[0])
    .expect(401);
});
test("land validation, ownership, filters and saved references", async () => {
  const a = request.agent(app),
    b = request.agent(app);
  for (const [agent, email] of [
    [a, "a@example.test"],
    [b, "b@example.test"],
  ])
    await agent
      .post("/api/account/register")
      .send({ ...user, email })
      .expect(201);
  for (const bad of [
    { latitude: 91 },
    { images: ["javascript:test"] },
    { landCategory: "Unknown" },
  ])
    await a
      .post("/api/properties")
      .send({ ...listing, ...bad })
      .expect(400);
  const {
    body: { data: p },
  } = await a
    .post("/api/properties")
    .send({ ...listing, owner: "bad" })
    .expect(201);
  const url = "/api/properties/" + p._id;
  await b.patch(url).send({ price: 1 }).expect(403);
  await b.delete(url).expect(403);
  await a.patch(url).send({ price: 1800 }).expect(200);
  expect((await Property.findById(p._id)).price).toBe(1800);
  expect(
    (await b.get("/api/properties?landCategory=Residential")).body.count,
  ).toBe(1);
  for (const saved of [true, true, false, true])
    expect(
      (await b.put("/api/account/saved/" + p._id).send({ saved })).body.data
        .saved,
    ).toEqual(saved ? [p._id] : []);
  await a.delete(url).expect(204);
  expect((await b.get("/api/account/me")).body.data.saved).toEqual([]);
});
test("Google audience verification and rejection", async () => {
  process.env.GOOGLE_CLIENT_ID = "mock";
  const spy = jest
    .spyOn(OAuth2Client.prototype, "verifyIdToken")
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce({
      getPayload: () => ({
        sub: "123",
        email_verified: true,
        email: "mock@example.test",
        name: "Mock",
      }),
    });
  for (const status of [401, 200])
    await request(app)
      .post("/api/account/google")
      .send({ credential: "mockToken" })
      .expect(status);
  expect(spy).toHaveBeenCalledWith({ idToken: "mockToken", audience: "mock" });
  spy.mockRestore();
});

test("reset email uses a single-use token and revokes existing sessions", async () => {
  const mail = require("../services/emailService");
  const configured = jest.spyOn(mail, "configured").mockReturnValue(true);
  const delivery = jest.spyOn(mail, "sendReset").mockResolvedValue();
  try {
    const client = request.agent(app);
    const email = "recover@example.test";
    await client
      .post("/api/account/register")
      .send({ ...user, email })
      .expect(201);
    await client
      .post("/api/account/forgot-password")
      .send({ email })
      .expect(202);
    const token = delivery.mock.calls[0][1];
    expect(
      (await User.findOne({ email }).select("+resetHash")).resetHash,
    ).not.toBe(token);
    const body = { token, password: "fresh-password" };
    await client.post("/api/account/reset-password").send(body).expect(204);
    await client.post("/api/account/reset-password").send(body).expect(400);
    await client.get("/api/account/me").expect(401);
    await client
      .post("/api/account/login")
      .send({ email, password: body.password })
      .expect(200);
  } finally {
    configured.mockRestore();
    delivery.mockRestore();
  }
});
test("pagination, industrial land and scoped listing filters", async () => {
  const client = request.agent(app);
  await client
    .post("/api/account/register")
    .send({ ...user, email: "filters@example.test" })
    .expect(201);
  for (const price of [123, 456])
    await client
      .post("/api/properties")
      .send({
        ...listing,
        price,
        landCategory: "Industrial",
        amenities: ["Electricity"],
        roadWidth: 40,
      })
      .expect(201);
  const r = await client
    .get(
      "/api/properties?scope=mine&landCategory=Industrial&minArea=1000&amenity=elect&sort=priceAsc&page=2&limit=1",
    )
    .expect(200);
  expect(r.body.count).toBe(2);
  expect(r.body.data[0].price).toBe(456);
  await request(app).get("/api/properties?scope=mine").expect(401);
  for (const q of [
    "limit=999",
    "page=0",
    "minArea=100&maxArea=1",
    "bathrooms=-1",
    "furnishing=Other",
  ])
    await client.get("/api/properties?" + q).expect(400);
});
test("visit scheduling, permissions, inquiries and persistence", async () => {
  const a = request.agent(app),
    b = request.agent(app),
    other = request.agent(app);
  for (const [i, agent] of [a, b, other].entries())
    await agent
      .post("/api/account/register")
      .send({ ...user, email: "visitor" + i + "@example.test" })
      .expect(201);
  const id = (await a.post("/api/properties").send(listing).expect(201)).body
    .data._id;
  const path = "/api/activity/visits/";
  await b
    .post(path + id)
    .send({ scheduledAt: "2000-01-01" })
    .expect(400);
  const visit = (
    await b
      .post(path + id)
      .send({ scheduledAt: new Date(Date.now() + 86400000).toISOString() })
      .expect(201)
  ).body.data;
  await b
    .post("/api/activity/inquiries/" + id)
    .send({ message: "Can we visit?" })
    .expect(201);
  await other
    .patch(path + visit._id)
    .send({ status: "Approved" })
    .expect(403);
  expect((await other.get("/api/activity")).body.visits).toHaveLength(0);
  expect((await a.get("/api/activity")).body.inquiries).toHaveLength(1);
  await a
    .patch(path + visit._id)
    .send({ status: "Approved" })
    .expect(200);
  expect((await b.get("/api/activity")).body.visits[0].status).toBe("Approved");
  await b
    .patch(path + visit._id)
    .send({ status: "Cancelled" })
    .expect(200);
  await a
    .patch(path + visit._id)
    .send({ status: "Approved" })
    .expect(400);
});

test("home summary reports real counts and limits each collection", async () => {
  const {
    body: { data },
  } = await request(app).get("/api/properties?home=1").expect(200);
  expect(data.total).toBe(await Property.countDocuments());
  expect(data.recent).toHaveLength(3);
  expect(data.recent[0].contact).toBeUndefined();
});

test("GeoJSON indexing, distance, missing points, bounds and contact privacy", async () => {
  await Property.createIndexes();
  const a = request.agent(app);
  await a
    .post("/api/account/register")
    .send({ ...user, email: "geo@example.test" })
    .expect(201);
  const p = (
    await a
      .post("/api/properties")
      .send({
        ...listing,
        locality: "East District",
        postalCode: "522001",
        latitude: 16.3,
        longitude: 80.4,
        locationStatus: "verified",
      })
      .expect(201)
  ).body.data;
  expect(p.location.coordinates).toEqual([80.4, 16.3]);
  expect(p.locationStatus).toBe("owner-provided");
  const url = "/api/properties/" + p._id;
  expect((await request(app).get(url)).body.data.contact.email).toBeUndefined();
  expect((await a.get(url)).body.data.contact.email).toBe(user.email);
  await a.patch(url).send({ contactMode: "Email" }).expect(200);
  const pub = (await request(app).get(url)).body.data.contact;
  expect(pub.email).toBe(user.email);
  expect(pub.phone).toBeUndefined();
  const near = () =>
    request(app)
      .post("/api/properties/nearby")
      .send({ latitude: 16.301, longitude: 80.4, radius: 5 })
      .expect(200);
  expect((await near()).body.data[0].metres).toBeLessThan(120);
  await request(app)
    .post("/api/properties/nearby")
    .send({ latitude: 100, longitude: 0, radius: 6 })
    .expect(400);
  for (const q of [
    "search=522001",
    "search=District",
    "bounds=16,80,17,81&map=1",
  ])
    expect((await request(app).get("/api/properties?" + q)).body.count).toBe(1);
  await a.patch(url).send({ latitude: null, longitude: null }).expect(200);
  expect((await near()).body.count).toBe(0);
});
test("personal history, saved searches, notifications, moderation and duplicate visits", async () => {
  const a = request.agent(app),
    b = request.agent(app);
  for (const [i, agent] of [a, b].entries())
    await agent
      .post("/api/account/register")
      .send({ ...user, email: "tools" + i + "@example.test" })
      .expect(201);
  await require("../models/Visit").createIndexes();
  const p = (await a.post("/api/properties").send(listing)).body.data;
  await b.put("/api/tools/recent/" + p._id).expect(204);
  expect((await b.get("/api/account/me")).body.data.recent).toEqual([p._id]);
  await b
    .post("/api/tools/searches")
    .send({ query: "search=Pune&latitude=14" })
    .expect(204);
  expect((await b.get("/api/tools")).body.searches[0].query).toBe(
    "search=Pune",
  );
  await b
    .post("/api/tools/reports/" + p._id)
    .send({ reason: "Incorrect price" })
    .expect(204);
  const time = { scheduledAt: new Date(Date.now() + 9000000).toISOString() };
  for (const code of [201, 409])
    await b
      .post("/api/activity/visits/" + p._id)
      .send(time)
      .expect(code);
  const inbox = (await a.get("/api/tools")).body;
  expect(inbox.notifications).toHaveLength(1);
  expect(inbox.searches).toHaveLength(0);
  expect(inbox.reports).toHaveLength(0);
  await User.updateOne({ email: "tools0@example.test" }, { role: "admin" });
  const report = (await a.get("/api/tools")).body.reports[0];
  await b.put("/api/tools/reports/" + report._id).expect(403);
  await a.put("/api/tools/reports/" + report._id).expect(204);
});
test("linking requires both matching Google identity and correct password", async () => {
  const a = request.agent(app),
    email = "link@example.test";
  await a
    .post("/api/account/register")
    .send({ ...user, email })
    .expect(201);
  process.env.GOOGLE_CLIENT_ID = "mock";
  const spy = jest
    .spyOn(OAuth2Client.prototype, "verifyIdToken")
    .mockResolvedValue({
      getPayload: () => ({ sub: "new-link", email_verified: true, email }),
    });
  try {
    await a
      .post("/api/account/link-google")
      .send({ credential: "test", password: "wrong" })
      .expect(403);
    await a
      .post("/api/account/link-google")
      .send({ credential: "test", password: user.password })
      .expect(200);
    expect((await a.get("/api/account/me")).body.data.googleLinked).toBe(true);
    await request(app)
      .post("/api/account/google")
      .send({ credential: "test" })
      .expect(200);
    expect(await User.countDocuments({ email })).toBe(1);
  } finally {
    spy.mockRestore();
  }
});
