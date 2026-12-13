import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  // Test callbacks only. No account selection UI is constructed.
  await page.route("https://accounts.google.com/gsi/client*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "window.google={accounts:{id:{initialize(o){window.gsi=o},renderButton(el,o){window.buttonOptions=o},disableAutoSelect(){window.disabled=true}}}}",
    }),
  );
  await page.route("https://images.example.test/*", (route) => route.abort());
});
async function answer(page, key) {
  await page.waitForFunction(() => window.gsi && window.buttonOptions);
  const credential = JSON.parse(process.env.TEST_GOOGLE_FIXTURES)[key];
  await page.evaluate((value) => {
    window.buttonOptions.click_listener();
    window.gsi.callback({ credential: value });
  }, credential);
}
test("Google signup, persistence, logout, returning login and invalid credentials", async ({
  page,
}) => {
  await page.goto("/register");
  await answer(page, "cancel");
  await expect(page.getByRole("alert")).toContainText("cancelled");
  for (const key of ["wrong", "expired", "unverified", "issuer"]) {
    await answer(page, key);
    await expect(page.getByRole("alert")).toContainText("verification failed");
    expect((await page.request.get("/api/account/me")).status()).toBe(401);
  }
  await answer(page, "valid");
  await expect(page).toHaveURL(/dashboard/);
  const me = async () =>
    (await (await page.request.get("/api/account/me")).json()).data;
  const first = await me();
  expect(first).toMatchObject({
    email: "visitor@example.test",
    name: "Test Visitor",
    googleLinked: true,
  });
  await page.reload();
  await expect(page.locator(".tools img")).toHaveAttribute("src", first.avatar);
  await page.locator(".tools summary").click();
  await page.locator(".tools button").filter({ hasText: "Logout" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await page.request.get("/api/account/me")).status()).toBe(401);
  await page.goBack();
  await expect(page).toHaveURL(/login/);
  await answer(page, "valid");
  await expect(page).toHaveURL(/dashboard/);
  expect((await me())._id).toBe(first._id);
});
test("email collision requires password-confirmed profile linking", async ({
  page,
}) => {
  const email = "existing@example.test",
    password = "fixture-password";
  const r = await page.request.post("/api/account/register", {
    data: { email, password, name: "Existing" },
  });
  expect(r.status()).toBe(201);
  const id = (await r.json()).data._id;
  await page.request.post("/api/account/logout");
  await page.goto("/login");
  await answer(page, "other");
  await expect(page.getByRole("alert")).toContainText("original method");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("form button.primary").click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto("/profile");
  await page.getByText("Link my Google account").click();
  await page.getByLabel("Current password").fill(password);
  await answer(page, "valid");
  await expect(page.getByRole("alert")).toContainText("same Google email");
  await answer(page, "other");
  await expect(page.getByText(/Google connected ·/)).toBeVisible();
  await page.request.post("/api/account/logout");
  await page.goto("/login");
  await answer(page, "other");
  await expect(page).toHaveURL(/dashboard/);
  const me = await (await page.request.get("/api/account/me")).json();
  expect(me.data._id).toBe(id);
});
