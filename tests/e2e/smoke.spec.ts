import { test, expect } from "./fixtures";

test.describe("app shell", () => {
  test("loads with onboarding, guided steps and view switching", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Find my property" })).toBeVisible();
    await expect(page.locator('nav[aria-label="Steps"] button')).toHaveCount(5);
    // The side panel shows the current step's workspace
    await expect(page.getByTestId("step-panel")).toHaveAttribute("data-step", "site");
    await expect(page.getByText("Step 1 of 5")).toBeVisible();
    // One place to start (the welcome card), not the same buttons twice
    await expect(page.getByTestId("step-panel")).toContainText("Start in the middle of the screen");
    await expect(page.getByRole("button", { name: "Search for my address" })).toHaveCount(0);

    await page.getByRole("tab", { name: "3D" }).click();
    await expect(page.locator("canvas").first()).toBeVisible();
    await page.getByRole("tab", { name: "Camera wall: every camera's view" }).click();
    await page.getByRole("tab", { name: "2D" }).click();
    await expect(page.getByText("Start your camera plan")).toBeVisible();
  });

  test("keyboard shortcuts switch tools and views", async ({ page }) => {
    await page.keyboard.press("c");
    await expect(page.getByText(/Click to place a camera/)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("3");
    await expect(page.getByRole("tab", { name: "3D" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("2");
    await expect(page.getByRole("tab", { name: "2D" })).toHaveAttribute("aria-selected", "true");
  });

  test("plan settings hold only settings that do something", async ({ page }) => {
    await page.getByRole("button", { name: /Plan settings/ }).click();
    const panel = page.getByLabel("Inspector");
    await expect(panel).toContainText("Grid");
    await expect(panel).toContainText("Camera cones in 3D");
    for (const gone of ["Clear Canvas", "Building Label Defaults", "Environment Background", "3D Snapshots", "Stats"]) {
      await expect(panel).not.toContainText(gone);
    }
  });

  test("a failure shows what went wrong and Reload, not a blank page", async ({ page, errors }) => {
    await page.evaluate(() => (window as any).__scpCrash());
    const screen = page.getByTestId("app-error");
    await expect(screen).toBeVisible();
    await expect(screen).toContainText("Something went wrong");
    await expect(screen).toContainText("A test of the error screen");
    await expect(screen.getByRole("button", { name: "Reload" })).toBeVisible();
    // (the failure is still the page's uncaught error, as any other would be: expected here)
    await expect.poll(() => errors.length).toBeGreaterThan(0);
    errors.length = 0;
  });

  test("New here? Show me around: a tour lights up the steps, the tools and the rest, one stop at a time", async ({ page }) => {
    await page.getByRole("button", { name: "New here? Show me around" }).click();
    const tour = page.getByTestId("tour");
    await expect(tour).toContainText("1 of 7");
    await page.getByTestId("tour-next").click();
    await expect(tour).toContainText("Five steps");
    // (it lights up the steps)
    const spot = (await page.getByTestId("tour-spot").boundingBox())!;
    const steps = (await page.locator('nav[aria-label="Steps"] ol').boundingBox())!;
    expect(Math.abs(spot.x + spot.width / 2 - (steps.x + steps.width / 2))).toBeLessThan(4);
    await page.keyboard.press("ArrowRight");
    await expect(tour).toContainText("The tools");
    await page.keyboard.press("Escape");
    await expect(tour).toHaveCount(0);
    // Also from the More menu
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Show me around", exact: true }).click();
    await expect(tour).toBeVisible();
    for (let i = 0; i < 6; i++) await page.getByTestId("tour-next").click();
    await expect(tour).toContainText("Start with your address");
    await page.getByTestId("tour-next").click();
    await expect(tour).toHaveCount(0);
  });
});
