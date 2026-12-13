import { test, expect } from "@playwright/test";
test("NestAI converts a spoken-style budget into API filters", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "NestAI", exact: true }).click();
  await page
    .getByLabel("Ask NestAI")
    .fill("Find a 3 BHK apartment in Hyderabad under 80 lakhs.");
  const req = page.waitForRequest((r) => r.url().includes("limit=6&"));
  await page.getByText("Find properties", { exact: true }).click();
  const params = new URL((await req).url()).searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    bedrooms: "3",
    search: "Hyderabad",
    propertyType: "Apartment",
    maxPrice: "8000000",
  });
  await expect(page.locator(".nest-ai")).toContainText(/match/);
  await page.getByText("Compare Gachibowli and Kondapur").click();
  await expect(page.locator(".nest-ai h3")).toHaveCount(2);
  await page.screenshot({ path: "../docs/assistant.jpg" });
});
test("two investment scenarios and mobile layout", async ({ page }) => {
  await page.goto("/insights");
  await expect(page.getByText("Monthly EMI")).toHaveCount(2);
  await page.getByLabel("Expected monthly rent").first().fill("20000");
  await expect(page.getByText(/Gross annual rental yield/)).toContainText(
    "12,00,000",
  );
  await expect(page.getByText("Rent affordability")).toBeVisible();
  await page.screenshot({ path: "../docs/insights.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("Tools displays listing totals and opens the rental catalogue", async ({
  page,
  request,
}) => {
  const { data } = await (await request.get("/api/properties?map=1")).json();
  await page.goto("/");
  await page.locator(".tools summary").click();
  const stats = page.locator(".market-snapshot");
  await expect(stats).toContainText(data.length + " listings");
  await expect(stats.locator('a[href="/rent"] b')).toHaveText(
    String(data.filter((p) => p.listingType === "Rent").length),
  );
  await stats.locator('a[href="/rent"]').click();
  await expect(page).toHaveURL(/\/rent$/);
});
