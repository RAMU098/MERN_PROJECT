import { test, expect } from "@playwright/test";
test("Discover, ranking, mobile and protected workspace", async ({ page }) => {
  await page.goto("/");
  await page.locator(".discover summary").click();
  await page.locator(".discover a[href='/match']").click();
  await page.getByLabel("Maximum ₹").fill("6000000");
  await expect(page.locator(".match-card progress").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "../docs/nestmatch.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.goto("/space");
  await expect(page).toHaveURL(/login/);
});
test("QR code and sanitized offline catalogue", async ({ page, request }) => {
  const r = await request.get("/api/public-catalogue");
  expect(r.headers()["x-nest-public"]).toBe("1");
  for (const p of await r.json())
    expect(Object.keys(p).sort()).toEqual([
      "availability",
      "city",
      "listingType",
      "price",
      "title",
    ]);
  await page.goto("/properties");
  await page.getByText("View Details").first().click();
  await page.getByText(/Share public listing/).click();
  await expect(page.getByLabel("Public link")).toHaveValue(page.url());
});

test("private board persistence, profile security and visit tools", async ({
  page,
}) => {
  await page.goto("/register");
  for (const [label, value] of [
    ["Name", "Board tester"],
    ["Email", Date.now() + "@example.test"],
    ["Password", "playwright-test"],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.locator("form button.primary").click();
  await expect(page).not.toHaveURL(/register/);
  await page.goto("/space");
  const picker = page.getByLabel("Add a listing");
  await expect(picker.locator("option").nth(1)).toBeAttached();
  await picker.selectOption({ index: 1 });
  const card = page.locator(".space-card");
  await card.getByLabel("Private note").fill("Quiet street?");
  await card.getByLabel("Collection name").fill("Weekend");
  const saved = page.waitForResponse(
    (r) => r.request().method() === "PUT" && r.url().includes("/smart/space/"),
  );
  await card.getByRole("button", { name: "Save", exact: true }).click();
  expect((await saved).ok()).toBeTruthy();
  await expect(
    page.getByRole("combobox", {name:"Collection",exact:true}).locator("option").last(),
  ).toHaveText("Weekend");
  await card.getByLabel("Stage").selectOption("1");
  await expect(
    page.locator(".smart-grid section").nth(1).locator(".space-card"),
  ).toHaveCount(1);
  await page.reload();
  await expect(card.getByLabel("Private note")).toHaveValue("Quiet street?");
  await expect(card.getByLabel("Stage")).toHaveValue("1");
  await page.screenshot({
    path: "../docs/nestspace.jpg",
    animations: "disabled",
  });
  for (const [path, text] of [
    ["profile", "Account security"],
    ["calendar", "Visit calendar"],
    ["verify", "Private document review"],
    ["notifications", "Alert preferences"],
  ]) {
    await page.goto("/" + path);
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  }
});
