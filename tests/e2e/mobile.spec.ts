// Phones: the map is the screen; the step panel, and the selection's panel, are a bottom sheet
// over it at three heights, with the steps as big buttons at its top (docs/REDESIGN.md, round 2).
// Tablets and computers keep the side panels.
import { test, expect, itemsOfType, planPoint } from "./fixtures";

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the map fills the screen; the steps are a small bottom sheet with big step buttons", async ({ page }) => {
    const plan = (await page.getByTestId("plan").boundingBox())!;
    expect(plan.x).toBeLessThan(1);
    expect(plan.width).toBeGreaterThan(385);
    const sheet = page.getByRole("complementary", { name: "Steps panel" });
    await expect(sheet).toHaveAttribute("data-sheet", "peek");
    // (the start card stays in sight above it)
    await expect(page.getByRole("button", { name: "Find my property" })).toBeInViewport();
    const steps = page.getByRole("navigation", { name: "Step bar" });
    const cameras = steps.getByRole("button", { name: /Cameras/ });
    expect((await cameras.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await cameras.click();
    await expect(page.getByTestId("step-panel")).toHaveAttribute("data-step", "cameras");
    await expect(sheet).toHaveAttribute("data-sheet", "half");
    // Its handle makes it taller, then small again; a sliver of map always stays above it
    const handle = sheet.getByTestId("sheet-handle");
    await handle.click();
    await expect(sheet).toHaveAttribute("data-sheet", "full");
    expect((await sheet.boundingBox())!.y).toBeGreaterThan(50);
    await handle.click();
    await expect(sheet).toHaveAttribute("data-sheet", "peek");
  });

  test("a camera placed on the map opens its panel in the sheet; no floating window over the map", async ({ page }) => {
    // (it arms the camera tool and the start card steps aside: a tap on the grid places one)
    await page.getByRole("button", { name: "Start on a blank grid" }).click();
    const at = await planPoint(page, 0.5, 0.45);
    await page.mouse.click(at.x, at.y);
    await expect.poll(async () => (await itemsOfType(page, "camera")).length).toBe(1);
    const inspector = page.getByLabel("Inspector");
    await expect(inspector).toBeVisible();
    await expect(inspector).toHaveAttribute("data-sheet", "half");
    // (across the screen, from the bottom)
    const box = (await inspector.boundingBox())!;
    expect(box.width).toBeGreaterThan(385);
    expect(box.y + box.height).toBeGreaterThan(840);
    await expect(page.getByRole("dialog", { name: "Camera view" })).toHaveCount(0);
    // The map brings the camera into view above the panel and the tool bar
    const [cam] = await itemsOfType(page, "camera");
    const toolbarTop = (await page.getByRole("toolbar", { name: "Tools" }).boundingBox())!.y;
    await expect.poll(async () => {
      const at = await page.evaluate(c => (window as any).__scpView.toClient(c.x, c.y), cam);
      return at.y > 60 && at.y < toolbarTop;
    }, { timeout: 5000 }).toBe(true);
    await expect(inspector.getByRole("button", { name: "Look through this camera" })).toBeVisible();
  });
});

test.describe("on a computer", () => {
  test("the steps stay a side panel, not a sheet", async ({ page }) => {
    const panel = page.getByRole("complementary", { name: "Steps panel" });
    await expect(panel).not.toHaveAttribute("data-sheet", /.+/);
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeLessThan(1);
    expect(box.width).toBeLessThan(400);
    await expect(page.getByRole("navigation", { name: "Step bar" })).toHaveCount(0);
  });
});
