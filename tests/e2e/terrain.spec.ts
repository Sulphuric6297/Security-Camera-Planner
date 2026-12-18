import { test as pure, expect as pureExpect } from "@playwright/test";
import { dab, dabAmount } from "../../src/lib/brush";
import { test, expect, importSite, itemsOfType, planPoint, terrainRelief, project, savedPlan } from "./fixtures";

test.describe("terrain & elevation", () => {
  test("contours are off by default and can be toggled", async ({ page }) => {
    await importSite(page);
    // (in the Map panel, with the rest of how the map looks)
    await page.getByRole("button", { name: "Map settings" }).click();
    const group = page.getByRole("group", { name: "Elevation display" });
    await expect(group.getByRole("button", { name: "Off" })).toHaveAttribute("aria-pressed", "true");
    await group.getByRole("button", { name: "Contours" }).click();
    await expect(page.getByText(/contours \d+(\.\d+)? ft/)).toBeVisible();
    await group.getByRole("button", { name: "Off" }).click();
  });

  test("sculpted terrain survives a reload (not overwritten by the downloaded elevation)", async ({ page }) => {
    test.setTimeout(180_000); // an import and a reload, drawn in software on CI
    await importSite(page);
    const reliefBefore = await terrainRelief(page);
    // Sculpt a mound in the plan view
    await page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Terrain" }).click();
    const p = await planPoint(page, 0.5, 0.5);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.waitForTimeout(1200);
    await page.mouse.up();
    const sculpted = await terrainRelief(page);
    expect(sculpted).toBeGreaterThan(reliefBefore + 5);

    // (until the autosave holds the sculpted ground, not a fixed wait: see savedPlan)
    const sculptedKeys = Object.keys((await project(page)).terrainHeights).length;
    await expect.poll(async () => (await savedPlan(page))?.terrainKeys ?? 0, { timeout: 30_000 }).toBe(sculptedKeys);
    await page.reload();
    await expect.poll(async () => Object.keys((await project(page)).terrainHeights).length, { timeout: 20_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(2500); // past any DEM auto-apply
    expect(Math.abs((await terrainRelief(page)) - sculpted)).toBeLessThan(0.5);
  });

  test("the sculpt brush works as fast with few frames a second (slow device)", async ({ page }) => {
    await importSite(page);
    const reliefBefore = await terrainRelief(page);
    // From here on, about 8 frames a second (the import itself runs at normal speed)
    await page.evaluate(() => {
      window.requestAnimationFrame = (cb: FrameRequestCallback) => window.setTimeout(() => cb(performance.now()), 120);
      window.cancelAnimationFrame = (id: number) => window.clearTimeout(id);
    });
    await page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Terrain" }).click();
    const p = await planPoint(page, 0.5, 0.5);
    await page.mouse.move(p.x, p.y);
    await page.mouse.down();
    await page.waitForTimeout(1200);
    await page.mouse.up();
    // The same hold raises the ground as much as at full frame rate (over 5 ft)
    expect(await terrainRelief(page)).toBeGreaterThan(reliefBefore + 5);
  });

  test("the Woods brush plants spaced-out trees off the buildings; Shift clears them; Undo", async ({ page }) => {
    test.setTimeout(300_000); // every brush step redraws the 3D view with all its real trees (slow without a GPU)
    await importSite(page);
    const before = (await itemsOfType(page, "tree")).length;
    await page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Terrain" }).click();
    await page.getByRole("button", { name: "Woods" }).click();
    await page.getByRole("group", { name: "Kind of woods" }).getByRole("button", { name: "Pine" }).click();
    // Brush across the site
    const a = await planPoint(page, 0.25, 0.3), b = await planPoint(page, 0.75, 0.7);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.waitForTimeout(400);
    await page.mouse.up();
    const trees = await itemsOfType(page, "tree");
    const planted = trees.slice(before);
    expect(planted.length).toBeGreaterThan(5);
    expect(planted.every((t: any) => t.treeType === "conifer")).toBe(true);
    // Spaced like a wood, not on top of each other (default strength: at least ~17 ft)
    for (let i = 0; i < planted.length; i++) for (let j = i + 1; j < planted.length; j++) {
      expect(Math.hypot(planted[i].x - planted[j].x, planted[i].y - planted[j].y)).toBeGreaterThan(12);
    }
    // None on a building
    const onBuilding = await page.evaluate(ids => {
      const p = (window as any).__scpProject();
      return p.items.filter((i: any) => ids.includes(i.id)).filter((t: any) => p.items.some((b: any) => b.type === "building" &&
        (window as any).__scpView.screenBox(b.id) && Math.abs(t.x - b.x) < 5 && Math.abs(t.y - b.y) < 5)).length;
    }, planted.map((t: any) => t.id));
    expect(onBuilding).toBe(0);
    // Undo takes the whole stroke back
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+z");
    await expect.poll(async () => (await itemsOfType(page, "tree")).length).toBe(before);
    await page.keyboard.press("Control+Shift+z");
    await expect.poll(async () => (await itemsOfType(page, "tree")).length).toBe(trees.length);
    // Shift-brush clears them
    const woods = page.getByRole("button", { name: "Woods" });
    if (!(await woods.isVisible())) await page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Terrain" }).click();
    await woods.click();
    await page.keyboard.down("Shift");
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
    expect((await itemsOfType(page, "tree")).length).toBeLessThan(trees.length - 3);
  });
});

pure.describe("the ground brush (GlideLine's): one dab, soft at its edge (pure logic)", () => {
  const W = 200, H = 200, g = 10;
  pure("raise builds a soft mound: all of it at the middle, none at the edge; lower digs", () => {
    const h: Record<string, number> = {};
    dab(h, g, W, H, { x: 100, y: 100 }, 30, "raise", 1);
    pureExpect(h["100,100"]).toBeCloseTo(1, 5);
    pureExpect(h["120,100"]).toBeGreaterThan(0);
    pureExpect(h["120,100"]).toBeLessThan(0.5);
    pureExpect(h["130,100"]).toBeUndefined();
    dab(h, g, W, H, { x: 100, y: 100 }, 30, "lower", 1);
    pureExpect(h["100,100"]).toBeUndefined(); // (back to level: nothing kept)
    pureExpect(dabAmount("raise", 5, 1)).toBeCloseTo(0.6, 5);
    pureExpect(dabAmount("smooth", 5, 1)).toBeCloseTo(0.25, 5);
    pureExpect(dabAmount("restore", 10, 1)).toBe(1);
  });
  pure("flatten levels toward the start's height; smooth evens a spike; restore puts the ground back as imported", () => {
    const h: Record<string, number> = { "100,100": 10, "110,100": 4 };
    const original: Record<string, number> = {};
    dab(h, g, W, H, { x: 100, y: 100 }, 30, "flatten", 1, 4, original);
    pureExpect(h["100,100"]).toBeCloseTo(4, 5);
    pureExpect(original["100,100"]).toBe(10); // (its height before it was first changed)
    const spike: Record<string, number> = { "100,100": 9 };
    dab(spike, g, W, H, { x: 100, y: 100 }, 30, "smooth", 1);
    pureExpect(spike["100,100"]).toBeCloseTo(1, 5);
    for (let k = 0; k < 6; k++) dab(h, g, W, H, { x: 100, y: 100 }, 30, "restore", 1, 0, original);
    pureExpect(h["100,100"]).toBe(10);
    pureExpect(original["100,100"]).toBeUndefined();
  });
});

test.describe("the Ground tool (GlideLine's)", () => {
  test("a stroke is saved once and leaves a soft ridge along it, not a spike; Restore puts the ground back", async ({ page }) => {
    test.setTimeout(360_000); // an import and two strokes, drawn in software on CI
    await importSite(page);
    const before = await terrainRelief(page);
    const imported = { ...(await project(page)).terrainHeights };
    await page.getByRole("toolbar", { name: "Tools" }).getByRole("button", { name: "Terrain" }).click();
    await expect(page.getByRole("group", { name: "Ground brush" }).getByRole("button", { name: "Raise" })).toHaveAttribute("aria-pressed", "true");
    const a = await planPoint(page, 0.3, 0.3), b = await planPoint(page, 0.6, 0.35);
    // (painting reshapes only the ground: the plan's own heights, and everything standing on them,
    // change once, when the stroke ends, not on every move as before)
    await page.evaluate(() => {
      const w = window as any;
      w.__heightChanges = 0;
      let last = w.__scpProject().terrainHeights;
      w.__watch = window.setInterval(() => { const now = w.__scpProject().terrainHeights; if (now !== last) { w.__heightChanges++; last = now; } }, 20);
    });
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    // (ten moves: the brush fills in between them, and each move waits for a frame, which takes
    // most of a second drawn in software on CI)
    for (let i = 1; i <= 10; i++) { await page.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10); await page.waitForTimeout(30); }
    expect(await page.evaluate(() => (window as any).__heightChanges)).toBe(0);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => (window as any).__heightChanges)).toBe(1);
    // A ridge raised all along the stroke, not one tall tower at a single spot (the old brush,
    // timed by frames, raised a 196 ft column here)
    expect(await terrainRelief(page)).toBeLessThan(before + 60);
    const hAt = async (p: { x: number; y: number }) => page.evaluate(q => { const v = (window as any).__scpView; const w = v.toPlan(q.x, q.y); return w ? v.h(w.x, w.y) : null; }, p);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const was = async (p: { x: number; y: number }) => page.evaluate(([q, im]) => { const v = (window as any).__scpView; const w = v.toPlan(q.x, q.y); const g = (window as any).__scpProject().gridSize || 2; const k = `${Math.round(w.x / g) * g},${Math.round(w.y / g) * g}`; return im[k] ?? 0; }, [p, imported] as const);
    const rise = [await hAt(a) - await was(a), await hAt(mid) - await was(mid), await hAt(b) - await was(b)];
    expect(Math.min(...rise)).toBeGreaterThan(0.5);
    // Restore: the same stroke again puts the ground back as it came in
    const off = async () => {
      const now = (await project(page)).terrainHeights as Record<string, number>;
      const keys = new Set([...Object.keys(now), ...Object.keys(imported)]);
      return Math.max(0, ...[...keys].map(k => Math.abs((now[k] ?? 0) - (imported[k] ?? 0))));
    };
    const raised = await off();
    await page.getByRole("group", { name: "Ground brush" }).getByRole("button", { name: "Restore" }).click();
    await page.getByLabel("Ground brush strength").fill("10");
    // (a brush wider than the ridge, so all of it is under the brush's strong middle)
    await page.getByLabel("Ground brush size").fill("70");
    // (painted along the ridge, held a moment at each end, where the most was raised)
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.waitForTimeout(800);
    for (let i = 1; i <= 10; i++) { await page.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10); await page.waitForTimeout(30); }
    await page.waitForTimeout(800);
    await page.mouse.up();
    // (most of it back as imported in one pass; each pass takes more of what's left)
    await expect.poll(off).toBeLessThan(raised * 0.2);
  });
});
