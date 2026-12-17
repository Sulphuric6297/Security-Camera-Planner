// At the property with a phone: where you are on the map (the locate button, a dot in a circle as
// wide as the phone is unsure) and a camera put where you stand (Move here, said how far first).
// GlideLine's on-site tools. The location is Playwright's own, made up (near the test site).
import { test, expect, importSite, itemsOfType, placeWithKey, SITE } from "./fixtures";

const M_PER_DEG = 111320;
/** A spot so many feet east and north of the test site's middle. */
const near = (eastFt: number, northFt: number) => ({
  latitude: SITE.lat + northFt / 3.28084 / M_PER_DEG,
  longitude: SITE.lon + eastFt / 3.28084 / (M_PER_DEG * Math.cos((SITE.lat * Math.PI) / 180)),
  accuracy: 3
});

test.describe("on site", () => {
  test.use({ permissions: ["geolocation"], geolocation: near(60, -40) });

  test("the locate button shows where you are; Move here puts the picked camera there, saying how far first", async ({ page, context }) => {
    test.setTimeout(120_000);
    await importSite(page);
    await expect(page.getByTestId("my-location")).toHaveCount(0);
    await page.getByTestId("locate-me").click();
    await expect(page.getByTestId("locate-me")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("my-location")).toBeVisible({ timeout: 10_000 });
    // A camera placed elsewhere, then put where you stand
    await placeWithKey(page, "c", 0.3, 0.3);
    const [cam] = await itemsOfType(page, "camera");
    await page.getByTestId("move-here").click();
    const check = page.getByTestId("move-here-check");
    await expect(check).toBeVisible({ timeout: 15_000 });
    await expect(check).toContainText(/Good · ± \d+ ft · moves \d+ ft/);
    await page.getByTestId("move-here-go").click();
    const geo = await page.evaluate(() => (window as any).__scpProject().planGeoRef);
    const u = geo.unitsPerFoot;
    const mid = { x: geo.area.x + geo.area.width / 2, y: geo.area.y + geo.area.height / 2 };
    await expect.poll(async () => {
      const [moved] = await itemsOfType(page, "camera");
      return [Math.round((moved.x - mid.x) / u), Math.round((moved.y - mid.y) / u)];
    }).toEqual([60, 40]);
    expect(cam.x).not.toBe((await itemsOfType(page, "camera"))[0].x);
    // Walking on: the dot follows; the button again stops showing it
    await context.setGeolocation(near(80, -40));
    await page.getByTestId("locate-me").click();
    await expect(page.getByTestId("my-location")).toHaveCount(0);
  });
});

test.describe("on site with a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, permissions: ["accelerometer", "gyroscope", "magnetometer"] });

  test("Aim with phone: the camera looks where the phone points (its compass and tilt)", async ({ page }) => {
    await placeWithKey(page, "c", 0.5, 0.4);
    const [cam] = await itemsOfType(page, "camera");
    await page.evaluate(id => (window as any).__scpSelect(id), cam.id);
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("camera-look")).toBeVisible();
    await page.getByTestId("aim-with-phone").click();
    await expect(page.getByTestId("aim-with-phone")).toHaveAttribute("aria-pressed", "true");
    // Facing south (heading 180: the map's 90), tipped forward 25 degrees from upright
    await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 180, beta: 65, gamma: 0, absolute: true })));
    await expect.poll(async () => { const [c] = await itemsOfType(page, "camera"); return [c.rotation, c.pitch]; }).toEqual([90, -25]);
    // Off again: the phone no longer moves it
    await page.getByTestId("aim-with-phone").click();
    await page.waitForTimeout(150);
    await page.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: 90, gamma: 0, absolute: true })));
    await page.waitForTimeout(300);
    const [after] = await itemsOfType(page, "camera");
    expect(after.rotation).toBe(90);
  });
});

test("with your location off, a camera's panel has no empty box where Move here would be", async ({ page }) => {
  await placeWithKey(page, "c", 0.4, 0.5);
  await page.keyboard.press("Escape");
  const [cam] = await itemsOfType(page, "camera");
  await page.evaluate(id => (window as any).__scpSelect(id), cam.id);
  const inspector = page.getByLabel("Inspector");
  await expect(inspector.getByTestId("camera-verdict")).toBeVisible();
  await expect(inspector.getByTestId("move-here")).toHaveCount(0);
  // (every framed section holds something: words or a control)
  const empty = await inspector.evaluate(root => [...root.querySelectorAll<HTMLElement>("div[class*='rounded-xl']")]
    .filter(d => d.getBoundingClientRect().height > 0 && !(d.textContent ?? "").trim() && !d.querySelector("input, select, button, canvas, svg, img")).length);
  expect(empty).toBe(0);
});
