import { test, expect } from "@playwright/test";
test("photographic backgrounds and Google availability", async ({ page }) => {
  for (const [route, label] of [
    ["login", "Continue with Google"],
    ["register", "Continue with Google"],
  ]) {
    await page.goto("/" + route);
    await expect(page.getByRole("button", { name: label })).toBeDisabled();
    await expect(page.locator("#google-state")).toContainText("not configured");
    await expect(page.locator(".page-scene")).toHaveCSS(
      "background-image",
      /images/,
    );
  }
  await page.goto("/lands?search=guntur");
  await expect(page.locator(".page-scene")).toHaveCSS(
    "background-image",
    /4.jpg/,
  );
  await expect(page.getByPlaceholder("Search listings")).toHaveValue("guntur");
});
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1050);
  await page.screenshot({ path: "../docs/" + name + ".jpg", quality: 85 });
};
test("home search, land gallery and maps fallback", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".listing").first()).toBeAttached();
  await shot(page, "home");
  await page.getByRole("button", { name: "Lands" }).click();
  await page.getByPlaceholder("City or locality").fill("Shadnagar");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Land & plots" }),
  ).toBeVisible();
  await expect(page.locator(".listing")).toHaveCount(1);
  await page.getByText("View Details").click();
  await expect(
    page.getByText("Open Google Maps", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("Photo 2", { exact: true }).click();
  await expect(page.getByLabel("Photo 2", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await shot(page, "detail");
  await page.getByRole("button", { name: "Fullscreen" }).click();
  await expect
    .poll(() => page.evaluate(() => !!document.fullscreenElement))
    .toBeTruthy();
  await page.getByRole("button", { name: "Fullscreen" }).click();
});
test("mobile navigation and responsive listings", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.locator(".listing").first()).toBeAttached();
  await shot(page, "mobile");
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
  await fits();
  await page.getByLabel("Menu", { exact: true }).click();
  await page.locator("nav").getByText("Rent", { exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Properties for rent" }),
  ).toBeVisible();
  await expect(page.locator(".listing").first()).toBeVisible();
  await fits();
  await page.getByText("View Details").first().click();
  await expect(page.locator(".gallery")).toBeVisible();
  await fits();
});
test("signup, create, save, edit and delete", async ({ page }) => {
  await page.goto("/add");
  await page.getByText("Create an account", { exact: true }).click();
  const email = Date.now() + "@example.test";
  for (const [label, value] of [
    ["Name", "Test"],
    ["Email", email],
    ["Password", "playwright-test"],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.locator("form button.primary").click();
  for (const [key, value] of Object.entries({
    title: "Smoke listing",
    city: "Pune",
    price: "11000",
    description: "Demo",
    contactName: "Demo",
    contactEmail: email,
    contactPhone: "1234567890",
    bedrooms: "2",
  }))
    await page.locator("#pf-" + key).fill(value);
  await page.getByText("Add listing", { exact: true }).click();
  await page.getByLabel("Save property", { exact: true }).click();
  await expect(
    page.getByLabel("Unsave property", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Saved properties", { exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Saved properties" }),
  ).toBeVisible();
  await page.getByText("View Details").click();
  await page.getByText("Edit listing").click();
  await page.locator("#pf-title").fill("Updated listing");
  await page.getByText("Save changes").click();
  await page.getByRole("heading", { name: "Updated listing" }).waitFor();
  await page.getByText("Delete", { exact: true }).click();
  await page.getByRole("button", { name: "Delete listing" }).click();
  await expect(page.getByText("No properties here yet.")).toBeVisible();
});

test("theme, comparison limit, pagination, map fallback and history", async ({
  page,
}) => {
  await page.goto("/properties");
  const theme = page.getByRole("button", { name: "Dark mode" });
  await theme.click();
  await page.reload();
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".listing")).toHaveCount(9);
  for (let i = 0; i < 4; i++)
    await page.locator(".compare-button").nth(i).click();
  await expect(page.locator(".compare-dock")).toContainText("3/3");
  await page.locator(".compare-dock").click();
  await expect(page.locator("thead img")).toHaveCount(3);
  await page.locator("thead img").first().click();
  await expect(page.locator(".gallery")).toBeVisible();
  await page.goto("/recently-viewed");
  await expect(page.locator(".listing")).toHaveCount(1);
  await page.goto("/properties");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".pagination")).toContainText("2 /");
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.locator(".map-line").first()).toBeVisible();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.locator(".list-view")).toBeVisible();
  await shot(page, "list-dark");
});
test("password controls, contact form and visit dashboard", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByText("Show password").click();
  await expect(page.locator("[name=password]")).toHaveAttribute("type", "text");
  await page.getByText("Forgot password?").click();
  await expect(page.getByText("Send reset link")).toBeVisible();
  await page.goto("/register");
  await page.locator("[name=name]").fill("Visitor");
  await page.locator("[name=email]").fill("tester@example.test");
  await page.locator("[name=password]").fill("visitor-demo");
  await page.locator("form button.primary").click();
  await expect(page.locator(".inbox")).toBeVisible();
  await page.goto("/lands?search=Guntur");
  await page.getByText("View Details").click();
  await page.locator("textarea[name=message]").fill("Please send more details");
  await page.getByText("Send inquiry").click();
  await expect(page.locator(".notice")).toBeVisible();
  await page.locator(".owner select").selectOption("visit");
  const date = new Date(Date.now() + 86400000);
  await page.locator("[name=when]").fill(date.toISOString().slice(0, 16));
  const saved = page.waitForResponse(
    (r) => r.url().includes("/activity/visits/") && r.status() === 201,
  );
  await page.getByText("Request visit").click();
  await saved;
  await page.goto("/dashboard");
  await expect(page.locator(".inbox")).toContainText("Pending");
  await expect(page.locator(".inbox")).toContainText(
    "Please send more details",
  );
  await shot(page, "dashboard");
});

test("configured Google login and signup render official chooser with automatic selection off", async ({
  page,
}) => {
  await page.route("**/api/account/google-config", (r) =>
    r.fulfill({ json: { clientId: "test.apps.googleusercontent.com" } }),
  );
  await page.route("https://accounts.google.com/gsi/client*", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: `window.google={accounts:{id:{initialize(options){window.options=options},renderButton(node,options){node.textContent=options.text},cancel(){}}}}`,
    }),
  );
  for (const [route, text] of [
    ["login", "continue_with"],
    ["register", "continue_with"],
  ]) {
    await page.goto("/" + route);
    await expect(page.locator(".google-access")).toContainText(text);
    expect(await page.evaluate(() => window.options.auto_select)).toBe(false);
    expect(await page.evaluate(() => window.options.button_auto_select)).toBe(
      false,
    );
    expect(await page.evaluate(() => window.options.use_fedcm_for_button)).toBe(
      true,
    );
  }
});

test("legacy city location dialog and directions", async ({ page }) => {
  await page.goto("/properties?search=Veranda");
  await page.locator(".location-link").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Approximate area");
  await expect(
    dialog.getByText("Get Directions", { exact: false }),
  ).toHaveAttribute("href", /destination=Guntur/);
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});
test("Explore Map area search, GPS consent and brochure download", async ({
  page,
  context,
}, info) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 16.31, longitude: 80.43 });
  await page.goto("/explore-map");
  await expect(page.locator(".atlas-list article").first()).toBeVisible();
  await page
    .getByRole("button", { name: "Properties Near Me", exact: true })
    .click();
  await expect(page.locator(".atlas-list article")).toHaveCount(1);
  await expect(page.locator(".atlas-list")).toContainText("Guntur");
  await page.locator(".atlas-list a").first().click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Brochure" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/NestLedger-.*pdf/);
  await file.saveAs(info.outputPath("sample.pdf"));
});
test("natural search and mobile explore filters", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page
    .getByPlaceholder("City or locality")
    .fill("Find a 3 BHK apartment in Hyderabad below 80 lakhs.");
  await page.locator(".finder button").click();
  await expect(page).toHaveURL(/bedrooms=3/);
  expect(page.url()).toContain("maxPrice=8000000");
  await page.goto("/explore-map?search=Guntur");
  await expect(page.locator(".atlas-list article")).toHaveCount(3);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("mocked Google markers synchronize with cards and viewport searches", async ({
  page,
}) => {
  await page.route("**/src/utils/locations.js*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      "import.meta.env.VITE_GOOGLE_MAPS_API_KEY",
      '"test-only"',
    );
    await route.fulfill({ response, body });
  });
  await page.route("**/*markerclusterer*.js*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "export class MarkerClusterer{constructor({map,markers}){for(const m of markers)map.element.append(m.content)} setMap(){}}",
    }),
  );
  await page.route("https://maps.googleapis.com/maps/api/js*", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
class TestMap{constructor(el){this.element=el;el.replaceChildren()} setCenter(){} setZoom(){} fitBounds(){} panTo(){} getZoom(){return 15} getBounds(){return {toJSON:()=>({south:16,west:80,north:16.5,east:81})}}}
class Pin{constructor(config){this.content=config.content}}
window.google={maps:{LatLngBounds:class{extend(){}},importLibrary:async name=>({Map:TestMap,AdvancedMarkerElement:Pin,Geocoder:class{async geocode(){return {results:[]}}}})}}
window.nestMapsReady()
`,
    }),
  );
  await page.goto("/explore-map?propertyType=Plot");
  await expect(page.locator(".price-pin").first()).toBeVisible();
  await page.locator(".price-pin").first().click();
  await expect(page.locator(".picked")).toHaveCount(1);
  await expect(page.locator(".atlas .map-preview")).toBeVisible();
  await page.getByText("Search this area").click();
  await expect(page.locator(".atlas-list article")).toHaveCount(1);
  await expect(page.locator(".atlas-list")).toContainText("Guntur");
});
test("denied location permission keeps manual search available", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: (_, fail) => fail() },
    }),
  );
  await page.goto("/explore-map");
  await page.getByRole("button", { name: "Properties Near Me" }).click();
  await expect(page.getByText(/Location unavailable/)).toBeVisible();
  await page.getByPlaceholder("Search by city, PIN or title").fill("Shadnagar");
  await expect(page.locator(".atlas-list article")).toHaveCount(1);
  await shot(page, "explore");
});

test("saved searches, listing reports and signed-in history persist", async ({
  page,
}) => {
  await page.goto("/register");
  await page.locator("[name=name]").fill("Search Tester");
  await page.locator("[name=email]").fill("records@example.test");
  await page.locator("[name=password]").fill("visitor-test");
  await page.locator("form button.primary").click();
  await expect(page.locator(".inbox")).toBeVisible();
  await page.goto("/lands?search=Guntur");
  await page.getByRole("button", { name: "Save search" }).click();
  await expect(page.getByText("Search saved to dashboard")).toBeVisible();
  await page.locator(".listing").getByText("View Details").click();
  await page.getByText("Report this listing").click();
  await page.getByText("Submit report").click();
  await expect(page.getByText(/Report received/)).toBeVisible();
  await page.getByText("Document checklist").click();
  await page.getByLabel("Title deed").check();
  await page.reload();
  await page.getByText("Document checklist").click();
  await expect(page.getByLabel("Title deed")).toBeChecked();
  await page.goto("/dashboard");
  await page.getByText("Saved searches (1)").click();
  await expect(
    page.locator(".workspace a").filter({ hasText: "Guntur" }),
  ).toBeVisible();
  await page.getByText("Recently viewed", { exact: true }).last().click();
  await expect(page.locator(".listing")).toHaveCount(1);
});
