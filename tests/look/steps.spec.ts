// Every step on the main screen, desktop and phone, after an import with a camera and a spot:
// `npx playwright test -c look.config.ts tests/look/steps.spec.ts`.
import type { Page } from "@playwright/test";
import { test, importSite, placeWithKey, withOsm } from "../e2e/fixtures";

const shot = async (page: Page, name: string) => { await page.waitForTimeout(1200); await page.screenshot({ path: `look/${name}.png` }); };
const STEPS = ["Site", "Buildings", "Cameras", "Review", "Report"];

test("every step, desktop", async ({ page }) => {
  test.setTimeout(300_000);
  await withOsm(page);
  await importSite(page);
  await placeWithKey(page, "c", 0.55, 0.6);
  await page.keyboard.press("Escape");
  for (const [i, s] of STEPS.entries()) {
    await page.locator('nav[aria-label="Steps"] button').nth(i).click();
    await shot(page, `step-${i + 1}-${s.toLowerCase()}`);
  }
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("every step, phone", async ({ page }) => {
    test.setTimeout(300_000);
    await page.getByRole("button", { name: "Find my property" }).click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    await page.getByTestId("import-site").click();
    await page.getByTestId("site-ready").waitFor({ timeout: 90_000 });
    await page.getByTestId("site-ready-start").click();
    const bar = page.getByRole("navigation", { name: "Step bar" });
    for (const [i, s] of STEPS.entries()) {
      await bar.getByRole("button", { name: new RegExp(s) }).click();
      await shot(page, `step-phone-${i + 1}-${s.toLowerCase()}`);
    }
  });
});
