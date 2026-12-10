const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { chromium } = require("playwright-core");
const { source: axe } = require("axe-core");
const server = require("../server");

test(
  "Keyboard workflow, cloud persistence, weather and mobile accessibility",
  { timeout: 45_000 },
  async (t) => {
    const browser = await chromium.launch({
      ...(process.env.CHROMIUM_PATH
        ? { executablePath: process.env.CHROMIUM_PATH }
        : { channel: process.env.BROWSER_CHANNEL || "chrome" }),
      headless: true,
    });
    t.after(() => browser.close());
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    const base = "http://127.0.0.1:" + server.address().port;
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      acceptDownloads: true,
      geolocation: { latitude: 13.08, longitude: 80.27 },
      permissions: ["geolocation"],
    });
    const assets = new Map(
      ["js", "css"].map((extension) => {
        const file = "leaflet." + extension;
        const body = readFileSync(require.resolve("leaflet/dist/" + file));
        const checksum =
          "sha256-" + createHash("sha256").update(body).digest("base64");
        const html = readFileSync(
          require.resolve("../public/index.html"),
          "utf8",
        );
        assert.ok(
          html.includes(checksum),
          "Leaflet subresource integrity matches the installed asset",
        );
        return [
          file,
          {
            body,
            contentType: extension === "js" ? "text/javascript" : "text/css",
          },
        ];
      }),
    );
    const page = await context.newPage();
    page.setDefaultTimeout(7_000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === base) return route.continue();
      if (url.hostname === "unpkg.com") {
        const asset = assets.get(url.pathname.split("/").at(-1));
        if (asset)
          return route.fulfill({
            ...asset,
            headers: { "access-control-allow-origin": "*" },
          });
      }
      if (url.hostname === "api.open-meteo.com") {
        return route.fulfill({
          json: {
            current: {
              temperature_2m: 28,
              precipitation: 1,
              wind_speed_10m: 15,
              weather_code: 3,
              time: Math.floor(Date.now() / 1000),
            },
            timezone: "Asia/Kolkata",
          },
        });
      }
      if (url.hostname === "nominatim.openstreetmap.org") {
        return route.fulfill({
          json: [
            {
              display_name: "Chennai, India <img id=unsafe-popup>",
              lat: "13.08",
              lon: "80.27",
            },
          ],
        });
      }
      if (url.hostname === "www.gstatic.com") {
        const modules = {
          "firebase-app.js": "export const initializeApp = () => ({})",
          "firebase-auth.js":
            "export const getAuth = () => ({authStateReady: async () => {}}); export const signInAnonymously = async () => ({user:{uid:'mock-user'}})",
          "firebase-firestore.js": [
            "export const getFirestore = () => ({})",
            "export const doc = () => ({})",
            "export const getDocFromServer = async () => {",
            "  const data = JSON.parse(sessionStorage.getItem('cloud-mock'));",
            "  return { exists: () => Boolean(data), data: () => data };",
            "};",
            "export const setDoc = async (_, data) => sessionStorage.setItem('cloud-mock', JSON.stringify(data));",
          ].join("\n"),
        };
        const body = modules[url.pathname.split("/").at(-1)];
        if (body)
          return route.fulfill({
            body,
            contentType: "text/javascript",
            headers: { "access-control-allow-origin": "*" },
          });
      }
      return route.abort();
    });

    await page.goto(base);
    await page.getByText("Temperature: 28").waitFor();
    await page.locator("#geoMap .leaflet-marker-pane img").waitFor();
    await page.getByText("Firebase connected · Mission saved").waitFor();
    const approve = page.getByRole("button", {
      name: "Approve and record simulated delivery",
    });
    assert.match(
      await page.locator("#stats").innerText(),
      /Delivered units\s+0/,
    );
    page.once("dialog", (dialog) => dialog.dismiss());
    await approve.click();
    assert.match(
      await page.locator("#stats").innerText(),
      /Delivered units\s+0/,
    );

    const road = page.getByRole("button", { name: "Toggle road blockage" });
    await road.focus();
    await page.keyboard.press("Enter");
    assert.match(
      await page.locator("#notice").innerText(),
      /plan recalculated.*Unmet demand/,
    );
    assert.equal(await page.locator("#map line[stroke-dasharray]").count(), 1);

    const quantity = page.getByRole("spinbutton", { name: /quantity/i });
    await quantity.fill("12");
    await quantity.press("Enter");
    await page
      .locator("#requests")
      .getByRole("cell", { name: "R4", exact: true })
      .waitFor();
    await page.waitForFunction(() => document.activeElement.id === "qty");

    page.once("dialog", (dialog) => dialog.accept());
    await approve.click();
    const recorded = await page.evaluate(
      () => JSON.parse(localStorage.getItem("rescuegrid-v1")).delivered,
    );
    assert.ok(recorded > 0);
    await page.waitForFunction(
      (value) =>
        JSON.parse(sessionStorage.getItem("cloud-mock")).state.delivered ===
        value,
      recorded,
    );

    await page.evaluate(() => localStorage.removeItem("rescuegrid-v1"));
    await page.reload();
    await page
      .getByText("Firebase connected · Private guest mission")
      .waitFor();
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.getItem("rescuegrid-v1")).delivered,
      ),
      recorded,
    );

    const location = page.getByRole("searchbox", { name: "Search location" });
    await location.fill("Chennai");
    await location.press("Enter");
    await page.getByRole("button", { name: /Chennai, India/ }).click();
    await page.waitForFunction(
      () => document.activeElement.id === "locationSearch",
    );
    await page
      .locator("#geoMap .leaflet-marker-pane img")
      .evaluate((marker) => marker.click());
    await page
      .locator("#geoMap .leaflet-popup-content")
      .getByText(/<img id=unsafe-popup>/)
      .waitFor();
    assert.equal(await page.locator("#unsafe-popup").count(), 0);
    await page.getByRole("button", { name: "Use my current location" }).click();
    await page.getByText(/Selected: Current location/).waitFor();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export mission report" }).click();
    assert.equal(
      (await download).suggestedFilename(),
      "rescuegrid-mission.json",
    );

    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      "dashboard fits the mobile viewport",
    );
    await page.addScriptTag({ content: axe });
    const audit = await page.evaluate(() => globalThis.axe.run());
    assert.deepEqual(
      audit.violations.map(({ id, nodes }) => [
        id,
        nodes.map((node) => node.target),
      ]),
      [],
    );
    assert.deepEqual(errors, []);
  },
);
