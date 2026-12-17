// The import, stage by stage: `npx playwright test -c look.config.ts tests/look/import.spec.ts`.
import type { Page } from "@playwright/test";
import { test, withOsm, placeWithKey } from "../e2e/fixtures";

const shot = async (page: Page, name: string) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `look/${name}.png` });
};

const run = async (page: Page, pre: string) => {
  const steps = page.locator('nav[aria-label="Steps"] button').first();
  if (await steps.isVisible()) await steps.click();
  else await page.getByRole("button", { name: "Find my property" }).click();
  await shot(page, `${pre}1-open`);
  await page.getByLabel("Search address").fill("123 Main St Fra");
  await page.waitForTimeout(800);
  await shot(page, `${pre}2-suggestions`);
  await page.getByRole("button", { name: /123 Main St/ }).click();
  await page.getByText(/of \d+ buildings will be added/).waitFor();
  await page.waitForTimeout(1500);
  await shot(page, `${pre}3-picked`);
  await page.getByTestId("import-site").click();
  await page.waitForTimeout(400);
  await shot(page, `${pre}4-loading`);
  await page.getByTestId("site-ready").waitFor({ timeout: 60_000 });
  await shot(page, `${pre}5-done`);
};

test("import", async ({ page }) => {
  await run(page, "import-");
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("import on a phone", async ({ page }) => {
    await run(page, "import-phone-");
  });
});

test("neighborhood from OpenStreetMap", async ({ page }) => {
  test.setTimeout(240_000);
  await withOsm(page);
  await run(page, "osm-");
  await page.getByTestId("site-ready-start").click();
  await page.waitForTimeout(1500);
  await shot(page, "osm-6-plan");
  // A camera on the house's front, looking down the driveway to the street
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "3D" }).click();
  await page.waitForTimeout(6000);
  await shot(page, "osm-7-3d");
});

test("main screen: camera wall and a phone", async ({ page }) => {
  test.setTimeout(240_000);
  await run(page, "main-");
  await page.getByTestId("site-ready-start").click();
  await placeWithKey(page, "c", 0.55, 0.62);
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Camera wall: every camera's view" }).click().catch(async () => { await page.getByTitle("Camera wall: every camera's view").click(); });
  await shot(page, "main-6-wall");
});
