require("./setupEnv");
const {
  test,
  describe,
  before: beforeAll,
  after: afterAll,
  beforeEach,
  afterEach,
} = require("node:test");
const { expect } = require("expect");
const each = (rows) => (title, fn) =>
  rows.forEach((row) =>
    test(title.replace(/%[sp]/, JSON.stringify(row[0])), () => fn(...row)),
  );
const request = require("supertest");
const mongoose = require("mongoose");
const app = require("../app");
const Property = require("../models/Property");
const {
  connectTestDb,
  clearTestDb,
  closeTestDb,
  getSafeTestUri,
} = require("./testDb");

const valid = (over = {}) => ({
  title: "Test flat",
  description: "A fictional flat for tests.",
  city: "Pune",
  propertyType: "Apartment",
  listingType: "Rent",
  price: 20000,
  availability: "Available",
  contact: {
    name: "Test Person",
    phone: "+91 90000 00000",
    email: "test@example.test",
  },
  ...over,
});
const missingId = "64b7f0c2a1b2c3d4e5f60718";

let agent;
beforeAll(async () => {
  await connectTestDb();
});
beforeEach(async () => {
  await clearTestDb();
  await Property.init();
  const admin = await require("../models/User").create({
    name: "Test",
    email: "test@example.test",
    role: "admin",
  });
  const token = require("jsonwebtoken").sign(
    { sub: admin.id, version: 0 },
    process.env.JWT_SECRET,
  );
  agent = request.agent(app).set("Cookie", "session=" + token);
});
afterAll(async () => {
  await clearTestDb();
  await closeTestDb();
});

describe("safety guard", () => {
  const original = process.env.MONGODB_TEST_URI;
  afterEach(() => {
    process.env.MONGODB_TEST_URI = original;
  });
  test("refuses a database name that does not end with _test", () => {
    process.env.MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/nestledger";
    expect(() => getSafeTestUri()).toThrow(/Refusing/);
  });
});

describe("GET /api/health", () => {
  test("reports api and database readiness", async () => {
    const res = await agent.get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: "ok",
      api: "up",
      database: "connected",
    });
  });
});

describe("POST /api/properties", () => {
  test("creates a listing, trims input and persists it", async () => {
    const res = await agent
      .post("/api/properties")
      .send(valid({ title: "  Spaced title  ", price: "25000" }));
    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe("Spaced title");
    expect(res.body.data.price).toBe(25000);
    expect(await Property.countDocuments()).toBe(1);
  });

  test("ignores fields that are not allowed", async () => {
    const res = await agent
      .post("/api/properties")
      .send(valid({ _id: missingId, hacked: true }));
    expect(res.status).toBe(201);
    expect(res.body.data._id).not.toBe(missingId);
    expect(res.body.data.hacked).toBeUndefined();
  });

  each([
    ["missing title", { title: "" }, "title"],
    ["invalid listing type", { listingType: "Lease" }, "listingType"],
    ["invalid property type", { propertyType: "Castle" }, "propertyType"],
    ["zero price", { price: 0 }, "price"],
    ["negative price", { price: -5 }, "price"],
    ["non-numeric price", { price: "cheap" }, "price"],
    ["bad image URL", { imageUrl: "javascript:alert(1)" }, "imageUrl"],
    ["title too long", { title: "x".repeat(121) }, "title"],
    [
      "bad email",
      { contact: { name: "A", phone: "+91 90000 00000", email: "nope" } },
      "contact.email",
    ],
    [
      "Sale marked Rented",
      { listingType: "Sale", availability: "Rented" },
      "availability",
    ],
    [
      "Rent marked Sold",
      { listingType: "Rent", availability: "Sold" },
      "availability",
    ],
  ])("rejects %s with 400", async (_name, override, field) => {
    const res = await agent.post("/api/properties").send(valid(override));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
    expect(await Property.countDocuments()).toBe(0);
  });

  test("rejects malformed JSON with a clean error and no stack trace", async () => {
    const res = await agent
      .post("/api/properties")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
    expect(JSON.stringify(res.body)).not.toMatch(/node_modules|at \w+/);
  });
});

describe("GET /api/properties", () => {
  beforeEach(async () => {
    await Property.create([
      valid({ title: "Lake view flat", city: "Pune", price: 20000 }),
      valid({
        title: "Garden villa",
        city: "Hyderabad",
        propertyType: "Villa",
        listingType: "Sale",
        price: 9000000,
      }),
      valid({
        title: "City studio",
        city: "Pune",
        propertyType: "Studio",
        price: 12000,
        availability: "Rented",
      }),
    ]);
  });

  test("lists everything", async () => {
    const res = await agent.get("/api/properties");
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(3);
  });
  test("searches by title or city, case-insensitive", async () => {
    expect((await agent.get("/api/properties?search=lake")).body.count).toBe(1);
    expect((await agent.get("/api/properties?search=PUNE")).body.count).toBe(2);
  });
  test("treats regex characters in search as plain text", async () => {
    const res = await agent.get("/api/properties").query({ search: ".*" });
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(0);
  });
  test("filters by listing type, availability and price range together", async () => {
    expect(
      (await agent.get("/api/properties?listingType=Sale")).body.count,
    ).toBe(1);
    expect(
      (await agent.get("/api/properties?availability=Rented")).body.count,
    ).toBe(1);
    const range = await agent.get(
      "/api/properties?minPrice=15000&maxPrice=25000",
    );
    expect(range.body.data.map((p) => p.title)).toEqual(["Lake view flat"]);
  });
  test("sorts by price", async () => {
    const res = await agent.get("/api/properties?sort=priceDesc");
    expect(res.body.data[0].title).toBe("Garden villa");
  });
  each([
    ["listingType=Lease"],
    ["availability=Gone"],
    ["minPrice=abc"],
    ["minPrice=5000&maxPrice=100"],
    ["sort=random"],
  ])("rejects invalid query %s", async (qs) => {
    const res = await agent.get(`/api/properties?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/properties/:id", () => {
  test("returns one listing", async () => {
    const doc = await Property.create(valid());
    const res = await agent.get(`/api/properties/${doc._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.contact.email).toBe("test@example.test");
  });
  test("400 for a malformed id", async () => {
    const res = await agent.get("/api/properties/not-an-id");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_ID");
  });
  test("404 for a missing listing", async () => {
    const res = await agent.get(`/api/properties/${missingId}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("PROPERTY_NOT_FOUND");
  });
});

describe("PATCH /api/properties/:id", () => {
  test("updates only the sent fields and persists them", async () => {
    const doc = await Property.create(valid());
    const res = await agent
      .patch(`/api/properties/${doc._id}`)
      .send({ availability: "Rented", price: 22000 });
    expect(res.status).toBe(200);
    const stored = await Property.findById(doc._id).lean();
    expect(stored.availability).toBe("Rented");
    expect(stored.price).toBe(22000);
    expect(stored.title).toBe("Test flat");
  });
  test("rejects Sold on a Rent listing", async () => {
    const doc = await Property.create(valid());
    const res = await agent
      .patch(`/api/properties/${doc._id}`)
      .send({ availability: "Sold" });
    expect(res.status).toBe(400);
    expect((await Property.findById(doc._id)).availability).toBe("Available");
  });
  test("validates the RESULT when listingType changes", async () => {
    const doc = await Property.create(valid({ availability: "Rented" }));
    const res = await agent
      .patch(`/api/properties/${doc._id}`)
      .send({ listingType: "Sale" });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe("availability");
    const ok = await agent
      .patch(`/api/properties/${doc._id}`)
      .send({ listingType: "Sale", availability: "Sold" });
    expect(ok.status).toBe(200);
  });
  test("merges partial contact updates", async () => {
    const doc = await Property.create(valid());
    const res = await agent
      .patch(`/api/properties/${doc._id}`)
      .send({ contact: { name: "New Name" } });
    expect(res.status).toBe(200);
    expect(res.body.data.contact).toMatchObject({
      name: "New Name",
      email: "test@example.test",
    });
  });
  test("400 when no editable fields are sent", async () => {
    const doc = await Property.create(valid());
    const res = await agent
      .patch(`/api/properties/${doc._id}`)
      .send({ nonsense: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("NO_VALID_FIELDS");
  });
  test("400 for malformed id and 404 for missing listing", async () => {
    expect(
      (await agent.patch("/api/properties/123").send({ price: 5 })).status,
    ).toBe(400);
    expect(
      (await agent.patch(`/api/properties/${missingId}`).send({ price: 5 }))
        .status,
    ).toBe(404);
  });
});

describe("DELETE /api/properties/:id", () => {
  test("deletes and the listing is really gone", async () => {
    const doc = await Property.create(valid());
    const res = await agent.delete(`/api/properties/${doc._id}`);
    expect(res.status).toBe(204);
    expect(await Property.findById(doc._id)).toBeNull();
    expect((await agent.get(`/api/properties/${doc._id}`)).status).toBe(404);
  });
  test("400 malformed id, 404 missing", async () => {
    expect((await agent.delete("/api/properties/xyz")).status).toBe(400);
    expect((await agent.delete(`/api/properties/${missingId}`)).status).toBe(
      404,
    );
  });
});

describe("POST /api/properties/:id/reviews", () => {
  test("adds feedback and persists it", async () => {
    const doc = await Property.create(valid());
    const res = await agent
      .post(`/api/properties/${doc._id}/reviews`)
      .send({ name: " Priya ", rating: 5, comment: "Lovely place" });
    expect(res.status).toBe(201);
    const stored = await Property.findById(doc._id).lean();
    expect(stored.reviews).toHaveLength(1);
    expect(stored.reviews[0].name).toBe("Priya");
  });
  each([[0], [6], [3.5], ["5"]])("rejects rating %p", async (rating) => {
    const doc = await Property.create(valid());
    const res = await agent
      .post(`/api/properties/${doc._id}/reviews`)
      .send({ name: "A", rating, comment: "ok" });
    expect(res.status).toBe(400);
  });
  test("404 for a missing listing", async () => {
    const res = await agent
      .post(`/api/properties/${missingId}/reviews`)
      .send({ name: "A", rating: 4, comment: "ok" });
    expect(res.status).toBe(404);
  });
});

describe("unknown routes", () => {
  test("return the JSON error format", async () => {
    const res = await agent.get("/api/nothing");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});

afterAll(() => {
  expect(mongoose.connection.readyState).toBeDefined();
});
