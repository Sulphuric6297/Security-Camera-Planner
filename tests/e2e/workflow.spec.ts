import { test, expect, importSite, itemBox, itemsOfType, measuredPxPerFt, placeWithKey, siteReady, stubNetwork } from "./fixtures";

const step = (page: any, i: number) => page.locator('nav[aria-label="Steps"] button').nth(i);

test.describe("guided workflow and plan tools", () => {
  test("each step shows its own panel, with a Next button", async ({ page }) => {
    await placeWithKey(page, "b", 0.4, 0.4);
    await page.keyboard.press("Escape");
    await step(page, 1).click();
    const panel = page.getByTestId("step-panel");
    await expect(panel).toHaveAttribute("data-step", "buildings");
    await expect(panel.getByRole("list", { name: "Buildings" }).getByRole("listitem")).toHaveCount(1);
    // Clicking a step does not drop the user into a tool
    await expect(page.getByText(/Click to place/)).toHaveCount(0);
    // Everything that stands in a camera's way is offered here, fences and hedges too
    await panel.getByRole("button", { name: /Fence or hedge/ }).click();
    await expect(page.getByText(/Click to place a fence/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel.getByRole("button", { name: /Driveway, path or pool/ })).toBeVisible();

    await panel.getByRole("button", { name: /Next: Cameras/ }).click();
    await expect(panel).toHaveAttribute("data-step", "cameras");
    await panel.getByRole("button", { name: /Add a camera/ }).click();
    await expect(page.getByText(/Click to place a camera/)).toBeVisible();

    await step(page, 3).click();
    await expect(panel).toHaveAttribute("data-step", "review");
    await step(page, 4).click();
    await expect(panel).toHaveAttribute("data-step", "report");
    await expect(panel.getByRole("button", { name: "Download PDF report" })).toBeVisible();
    // No duplicate "Report" button in the header any more
    await expect(page.getByRole("button", { name: "Report", exact: true })).toHaveCount(0);
  });

  test("steps are ticked only when finished, not by adding one thing", async ({ page }) => {
    await placeWithKey(page, "b", 0.4, 0.4);
    await placeWithKey(page, "c", 0.6, 0.6);
    await page.keyboard.press("Escape");
    await expect(step(page, 1)).toHaveAttribute("data-done", "false");
    await expect(step(page, 2)).toHaveAttribute("data-done", "false");
    // "Next" finishes a step
    await step(page, 1).click();
    await page.getByTestId("step-panel").getByRole("button", { name: /Next: Cameras/ }).click();
    await expect(step(page, 1)).toHaveAttribute("data-done", "true");
    await expect(step(page, 2)).toHaveAttribute("data-done", "false");
  });

  test("import: the Site step ticks only after importing, then the plan opens by itself", async ({ page }) => {
    await page.getByRole("button", { name: "Find my property" }).click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    await expect(page.getByText(/of \d+ buildings will be added/)).toBeVisible();
    // Finding the address is not importing the site
    await expect(step(page, 0)).toHaveAttribute("data-done", "false");
    await expect(page.getByTestId("step-panel")).toContainText("Your site");
    await page.getByTestId("import-site").click();
    // The dialog closes by itself: the plan, the next step and a card of what came in, with a way into 3D
    await siteReady(page);
    await expect(page.getByLabel("Search address")).toBeHidden();
    await expect(step(page, 0)).toHaveAttribute("data-done", "true");
    await expect(page.getByTestId("step-panel")).toContainText("Buildings");
    await page.getByTestId("site-ready-look").click();
    // (the first 3D pictures of an imported site are built and drawn in software here: slow)
    await expect.poll(() => page.evaluate(() => (window as any).__scpView.viewInfo().tiltDeg), { timeout: 30_000 }).toBeGreaterThan(20);
  });

  test("the selection action bar duplicates, rotates and deletes", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const bar = page.getByRole("toolbar", { name: "Selection actions" });
    await expect(bar).toBeVisible();
    await bar.getByRole("button", { name: "Duplicate" }).click();
    expect(await itemsOfType(page, "building")).toHaveLength(2);
    const [, copy] = await itemsOfType(page, "building");
    await bar.getByRole("button", { name: "Rotate" }).click();
    const rotated = (await itemsOfType(page, "building")).find(b => b.id === copy.id);
    expect(rotated.rotation).toBe(15);
    await bar.getByRole("button", { name: "Delete" }).click();
    expect(await itemsOfType(page, "building")).toHaveLength(1);
    await expect(bar).toHaveCount(0);
  });

  test("a house's wide selection bar stays clear of the panel on the right, its Delete in reach", async ({ page }) => {
    // Near the right edge, where the panel opens over the map once it's selected
    await placeWithKey(page, "b", 0.9, 0.5);
    const bar = page.getByRole("toolbar", { name: "Selection actions" });
    await expect(bar).toBeVisible();
    const panel = (await page.getByLabel("Inspector").boundingBox())!;
    const b = (await bar.boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(panel.x);
    await bar.getByRole("button", { name: "Delete" }).click({ timeout: 5000 });
    expect(await itemsOfType(page, "building")).toHaveLength(0);
  });

  test("a menu on the house bar closes on Esc or a click elsewhere, keeping the house selected", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const bar = page.getByRole("toolbar", { name: "Selection actions" });
    const menu = page.getByRole("menu");
    await bar.getByRole("button", { name: "+ Add" }).click();
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(bar).toBeVisible();
    await bar.getByRole("button", { name: "+ Add" }).click();
    await expect(menu).toBeVisible();
    await page.getByRole("banner").click({ position: { x: 600, y: 20 } });
    await expect(menu).toHaveCount(0);
  });

  test("scale bar matches real distances; zoom to selection and fit", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const barPxPerFt = async () => {
      const bar = (await page.getByTestId("scale-bar").boundingBox())!.width;
      const feet = parseFloat(((await page.getByTestId("scale-bar-label").textContent()) ?? "").replace(/,/g, ""));
      return bar / feet;
    };
    const a = await measuredPxPerFt(page);
    expect(Math.abs((await barPxPerFt()) - a) / a).toBeLessThan(0.03);

    await page.keyboard.press("f"); // zoom to the selected building
    await expect.poll(() => measuredPxPerFt(page)).toBeGreaterThan(a * 2);
    await page.waitForTimeout(700); // let the animation settle
    const b = await measuredPxPerFt(page);
    expect(Math.abs((await barPxPerFt()) - b) / b).toBeLessThan(0.03);

    await page.keyboard.press("0"); // back to the whole site
    await expect.poll(async () => Math.round((await measuredPxPerFt(page)) * 100)).toBe(Math.round(a * 100));
  });

  test("after importing a site the plan zooms to the property and shows north", async ({ page }) => {
    await importSite(page);
    await expect(page.getByLabel("North arrow")).toBeVisible();
    // The 58 ft house fills a good part of the view, not a speck
    const [first] = await itemsOfType(page, "building");
    await expect.poll(async () => (await itemBox(page, first.id)).width).toBeGreaterThan(120);
  });

  test("how the map looks is in one Map panel: sun and time, ground texture, roofs, elevation", async ({ page }) => {
    await importSite(page);
    await page.keyboard.press("Escape");
    // (nothing of it scattered over the map)
    await expect(page.getByLabel("Ground texture")).toHaveCount(0);
    const map = page.getByRole("button", { name: "Map settings" });
    await expect(map).toHaveText(/Map.*Afternoon/);
    await map.click();
    const panel = page.getByTestId("map-panel");
    await expect(panel.getByTestId("sun-panel")).toBeVisible();
    await expect(panel.getByLabel("Ground texture")).toBeChecked();
    await expect(panel.getByLabel("Photo on roofs")).not.toBeChecked();
    await expect(panel.getByRole("group", { name: "Elevation display" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  });

  test("Go to (Ctrl+K, / or the menu) finds a camera or a building by name, and steps", async ({ page }) => {
    await placeWithKey(page, "b", 0.3, 0.3);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "c", 0.7, 0.7);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    const [cam] = await itemsOfType(page, "camera");
    await page.keyboard.press("Control+k");
    const box = page.getByRole("dialog", { name: "Go to" });
    await box.getByLabel("Go to").fill("came");
    await page.keyboard.press("Enter");
    await expect(box).toHaveCount(0);
    await expect(page.getByLabel("Inspector")).toContainText(cam.label);
    // A step by name, from "/"
    await page.keyboard.press("Escape");
    await page.keyboard.press("/");
    await box.getByLabel("Go to").fill("review");
    await box.getByRole("option").first().click();
    await expect(page.getByTestId("step-panel")).toHaveAttribute("data-step", "review");
    // From the menu too (no keyboard needed)
    await page.getByTitle("More").click();
    await page.getByRole("button", { name: "Go to… (Ctrl+K)" }).click();
    await expect(box).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box).toHaveCount(0);
  });

  test("keyboard shortcuts list opens with ? and from the menu", async ({ page }) => {
    await page.keyboard.press("?");
    const dlg = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(dlg).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
    await page.getByTitle("More").click();
    await page.getByRole("button", { name: /Keyboard shortcuts/ }).click();
    await expect(dlg).toBeVisible();
  });

  test("3D toolbar: reset view and a snapshot menu", async ({ page }) => {
    await page.keyboard.press("3");
    await expect(page.getByRole("button", { name: "Reset view" })).toBeVisible();
    await page.getByRole("button", { name: /Snapshot/ }).click();
    await page.getByRole("button", { name: "Add to the report" }).click();
    await expect.poll(async () => (await page.evaluate(() => (window as any).__scpProject().exportList.length))).toBe(1);
  });

  test("handles are bigger on touch screens", async ({ page, browser }) => {
    const handleSize = async (p: any) => {
      await placeWithKey(p, "b", 0.5, 0.5);
      const corner = p.locator('[data-handle="corner"]').first();
      await expect(corner).toBeVisible();
      return (await corner.boundingBox())!.width;
    };
    const desktop = await handleSize(page);
    const ctx = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1600, height: 1000 } });
    const touch = await ctx.newPage();
    await stubNetwork(touch);
    await touch.goto("/");
    await expect(touch.getByText("Start your camera plan")).toBeVisible();
    const fingers = await touch.evaluate(() => matchMedia("(pointer: coarse)").matches);
    test.skip(!fingers, "this browser build doesn't emulate a coarse pointer");
    const touchSize = await handleSize(touch);
    expect(touchSize / desktop).toBeGreaterThan(1.3);
    await ctx.close();
  });

  test("tilting the view switches the tab to 3D; N turns north up", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Tilt into 3D" }).click();
    await expect(page.getByRole("tab", { name: "3D" })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: "Rotate view right" }).click();
    await expect.poll(() => page.evaluate(() => Math.round((window as any).__scpView.viewInfo().heading))).toBe(23);
    await page.keyboard.press("n");
    await expect.poll(() => page.evaluate(() => Math.round((window as any).__scpView.viewInfo().heading) % 360)).toBe(0);
    await page.getByRole("tab", { name: "2D" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__scpView.viewInfo().tiltDeg)).toBeLessThan(1);
  });

  test("picking a camera in the side list brings it into view", async ({ page }) => {
    await placeWithKey(page, "c", 0.15, 0.5);
    await placeWithKey(page, "c", 0.8, 0.5);
    await page.keyboard.press("Escape");
    const cams = await itemsOfType(page, "camera");
    // Zoom in close on the first camera: the second is off screen
    await page.evaluate(c => (window as any).__scpView.fitBounds({ minX: c.x - 10, minY: c.y - 10, maxX: c.x + 10, maxY: c.y + 10 }, { animate: false }), cams[0]);
    const inView = (id: string) => page.evaluate(id => {
      const v = (window as any).__scpView;
      const b = v.screenBox(id);
      const el = document.querySelector('[data-testid="plan"]') as HTMLElement;
      return !!b && b.x >= 0 && b.y >= 0 && b.x + b.width <= el.clientWidth - 320 && b.y + b.height <= el.clientHeight;
    }, id);
    await expect.poll(() => inView(cams[1].id)).toBe(false);
    await page.locator('nav[aria-label="Steps"] button').nth(2).click();
    await page.getByRole("list", { name: "Cameras" }).getByRole("button", { name: /^2\s*Camera 2/ }).click();
    await expect.poll(() => inView(cams[1].id)).toBe(true);
    await expect(page.getByLabel("Inspector").getByRole("heading").first()).toHaveText("2Camera 2");
  });

  test("labels on the map don't sit on top of each other", async ({ page }) => {
    // Two cameras and a spot almost on the same point
    await placeWithKey(page, "c", 0.5, 0.5);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "c", 0.503, 0.5);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    const boxes = async () => {
      const els = await page.locator('[data-testid="camera-badge"]').all();
      return Promise.all(els.map(e => e.boundingBox()));
    };
    await expect.poll(async () => (await boxes()).length).toBe(2);
    await expect.poll(async () => {
      const [a, b] = await boxes();
      if (!a || !b) return "missing";
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      return overlap ? "overlap" : "apart";
    }).toBe("apart");
  });
});

test.describe("Help", () => {
  test("Help explains every feature, finds one by search, and each Show me points at its control", async ({ page }) => {
    test.setTimeout(240_000);
    await importSite(page);
    // A camera, a fence, a driveway, a tree and a spot, so every panel has something to open
    await placeWithKey(page, "c", 0.3, 0.7);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "e", 0.75, 0.25);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "w", 0.3, 0.3);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "t", 0.8, 0.75);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "m", 0.5, 0.85);
    await page.keyboard.press("Escape");

    // Search finds a topic by the words people use, and says plainly when nothing matches
    await page.getByRole("button", { name: "Help", exact: true }).click();
    const help = page.getByRole("dialog", { name: "Help" });
    await help.getByLabel("Search help").fill("infrared");
    await expect(help.getByTestId("help-topic-night")).toBeVisible();
    await help.getByLabel("Search help").fill("zzzz");
    await expect(help).toContainText("Nothing about that");
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();

    // Every topic's Show me lands on its control, with a note beside it
    const { TOPICS } = await import("../../src/lib/guide");
    const order = [...TOPICS.filter(t => t.where && t.section !== "site"), ...TOPICS.filter(t => t.where && t.section === "site")];
    for (const t of order) {
      await page.getByRole("button", { name: "Help", exact: true }).click();
      await help.getByLabel("Search help").fill(t.title);
      await help.getByTestId(`help-topic-${t.id}`).getByTestId("help-show-me").click();
      await expect(help).toBeHidden();
      await expect(page.getByTestId("show-me-note"), t.id).toHaveText(t.where!.say);
      await page.mouse.click(5, 300);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
    }
  });

  test("Go to finds a setting by its everyday words and shows it", async ({ page }) => {
    await placeWithKey(page, "c", 0.4, 0.5);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    const box = page.getByRole("dialog", { name: "Go to" });
    await box.getByLabel("Go to").fill("lens");
    await box.getByRole("option").filter({ hasText: "Camera model, lens and resolution" }).click();
    await expect(page.getByTestId("show-me-note")).toHaveText("The camera's model.");
    await expect(page.getByTestId("camera-model")).toBeVisible();
  });
});
