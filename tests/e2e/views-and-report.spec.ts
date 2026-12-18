import { test as pure, expect as pureExpect } from "@playwright/test";
import { fadeStep } from "../../src/lib/fade";
import { test, expect, drag, importSite, itemsOfType, placeWithKey } from "./fixtures";

pure("a tree's fade follows the time that passed: one slow frame nearly finishes it, quick ones take about a quarter second", () => {
  // (one frame of 1.5 s, as without a graphics card: from see-through back to solid)
  pureExpect(fadeStep(0.15, 1, 1.5)).toBeGreaterThan(0.99);
  // (60 frames a second: about a quarter second to get most of the way)
  let v = 0.15;
  for (let i = 0; i < 15; i++) v = fadeStep(v, 1, 1 / 60);
  pureExpect(v).toBeGreaterThan(0.9);
  pureExpect(fadeStep(0.15, 1, 1 / 60)).toBeLessThan(0.4);
});

test.describe("3D, camera views and report", () => {
  test("3D view and the camera preview render", async ({ page }) => {
    await placeWithKey(page, "b", 0.45, 0.4);
    await placeWithKey(page, "c", 0.5, 0.6);
    // Camera preview canvas has real pixels (sky + ground)
    const nonBlank = await page.locator("canvas").evaluateAll(canvases =>
      canvases.some(c => {
        const ctx = (c as HTMLCanvasElement).getContext("2d");
        if (!ctx || !c.width) return false;
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        let lit = 0;
        for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
        return lit > 20;
      })
    );
    expect(nonBlank).toBe(true);
    await page.keyboard.press("3");
    await expect(page.locator("canvas").first()).toBeVisible();
    await page.waitForTimeout(800);
  });

  test("the map's 3D view: looked down on, a dark surround; tilted toward the horizon, sky and land out to it (GlideLine's), lit as GlideLine lights it", async ({ page }) => {
    await importSite(page);
    await page.getByRole("tab", { name: "3D" }).click();
    await expect.poll(() => page.evaluate(() => !!(window as any).__scpThree()?.scene)).toBe(true);
    // (a neutral tone curve: the filmic one darkened and greyed the lawn)
    expect(await page.evaluate(() => (window as any).__scpThree().renderer.toneMapping)).toBe(7);
    // Looking straight down: no sky, the land round the site a dark surround
    await page.keyboard.press("2");
    await expect.poll(() => page.evaluate(() => (window as any).__scpView.lastMapLand)).toBe(0);
    // Down near the ground looking across the site: sky and land to the horizon
    await page.evaluate(() => {
      const v = (window as any).__scpView, d = (window as any).__scpProject();
      const W = d.canvasSize.width, H = d.canvasSize.height;
      void v.controls.setLookAt(W * 0.5, v.h(W * 0.5, H * 0.95) + 6, H * 0.95, W * 0.5, v.h(W * 0.5, H * 0.2) + 4, H * 0.2, false);
      v.invalidate?.();
    });
    await expect.poll(() => page.evaluate(() => (window as any).__scpView.lastMapLand), { timeout: 15_000 }).toBeGreaterThan(0.95);
    // (only for that picture: the scene itself keeps no fog or sky)
    expect(await page.evaluate(() => (window as any).__scpThree().scene.fog)).toBeNull();
  });

  test("3D overview of a large site: no fog, sun shadows cover the whole site", async ({ page }) => {
    await importSite(page);
    await page.getByRole("tab", { name: "3D" }).click(); // the toast's own button is covered by the import tests
    await expect.poll(() => page.evaluate(() => !!(window as any).__scpThree()?.scene)).toBe(true);
    const info = await page.evaluate(() => {
      const t = (window as any).__scpThree();
      const p = (window as any).__scpProject();
      let sun: any = null;
      t.scene.traverse((o: any) => { if (o.isDirectionalLight && o.castShadow) sun = o; });
      const cam = sun.shadow.camera;
      return { fog: t.scene.fog, span: Math.max(p.canvasSize.width, p.canvasSize.height), halfW: (cam.right - cam.left) / 2, halfH: (cam.top - cam.bottom) / 2 };
    });
    // Fog used to darken the far side of big sites.
    expect(info.fog).toBeNull();
    // The satellite photo is drawn over the terrain (it used to end up hidden under it).
    const photo = await page.evaluate(() => {
      let m: any = null;
      (window as any).__scpThree().scene.traverse((o: any) => { if (o.name === "terrain-map-plane") m = o.material; });
      return m && { visible: m.visible, hasMap: !!m.map, transparent: m.transparent };
    });
    expect(photo).toEqual({ visible: true, hasMap: true, transparent: true });
    // The shadow camera must reach every corner of the site (the default covered ~10 ft).
    expect(info.halfW).toBeGreaterThanOrEqual(info.span * Math.SQRT1_2);
    expect(info.halfH).toBeGreaterThanOrEqual(info.span * Math.SQRT1_2);
  });

  test("3D buildings get real roofs, solid by default; photo roofs are an option; the roof can be changed", async ({ page }) => {
    await importSite(page);
    await page.getByRole("tab", { name: "3D" }).click(); // the toast's own button is covered by the import tests
    await expect.poll(() => page.evaluate(() => !!(window as any).__scpThree()?.scene)).toBe(true);
    const roofs = () =>
      page.evaluate(() => {
        const out: { id: string; kind: string; photo: boolean }[] = [];
        (window as any).__scpThree().scene.traverse((o: any) => {
          if (o.name === "building-roof") out.push({ id: o.userData.itemId, kind: o.userData.roofKind, photo: !!o.userData.photo });
        });
        return out;
      });
    // (the first 3D pictures of an imported site are built and drawn in software here: slow)
    await expect.poll(async () => (await roofs()).length, { timeout: 30_000 }).toBe(2);
    const before = await roofs();
    expect(before.every(r => !r.photo)).toBe(true);
    expect(before.some(r => r.kind === "hip" || r.kind === "gable")).toBe(true);

    // The satellite photo on roofs is a choice (in the Map panel)
    await page.getByRole("button", { name: "Map settings" }).click();
    await page.getByLabel("Photo on roofs").check();
    await expect.poll(async () => (await roofs()).every(r => r.photo)).toBe(true);
    await page.getByLabel("Photo on roofs").uncheck();
    await expect.poll(async () => (await roofs()).every(r => !r.photo)).toBe(true);

    // Change one building's roof to flat in the inspector
    const target = before.find(r => r.kind !== "flat")!;
    await page.evaluate(id => (window as any).__scpSelect?.(id), target.id);
    await page.getByRole("group", { name: "Roof shape" }).getByRole("button", { name: "flat" }).click();
    await expect.poll(async () => (await roofs()).find(r => r.id === target.id)?.kind).toBe("flat");
  });

  test("walls have siding and windows; a door marked next to a wall is drawn on it", async ({ page }) => {
    // A 50 x 36 ft house in the middle of the 1000 x 700 ft plan: its south wall is 18 ft below the center
    await placeWithKey(page, "b", 0.5, 0.5);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    const [house] = await itemsOfType(page, "building");
    const scene = () => page.evaluate(id => {
      let walls = false, doors = 0;
      (window as any).__scpThree().scene.traverse((o: any) => {
        if (o.name === "building-walls" && o.userData.itemId === id) walls = !!o.material.map;
        if (o.name === "building-door" && o.parent?.userData.itemId === id) doors++;
      });
      return { walls, doors };
    }, house.id);
    await expect.poll(scene).toEqual({ walls: true, doors: 0 });
    // Mark the front door 3 ft out from the south wall
    await page.locator('nav[aria-label="Steps"] button').nth(2).click();
    await page.getByRole("button", { name: /Mark another spot/ }).click();
    const at = await page.evaluate(([x, y]) => (window as any).__scpView.toClient(x, y), [house.x, house.y + 21] as const);
    await page.mouse.click(at.x, at.y);
    await page.keyboard.press("Escape");
    await expect.poll(scene).toEqual({ walls: true, doors: 1 });
    // Moved far from the house, it is no longer a door on its wall
    const [door] = await itemsOfType(page, "target");
    await page.evaluate(id => {
      const s = (window as any).__scpProject();
      s.setField("items", s.items.map((i: any) => (i.id === id ? { ...i, y: i.y + 100 } : i)));
    }, door.id);
    await expect.poll(scene).toEqual({ walls: true, doors: 0 });
  });

  test("your house has photographed siding and roofing, picked in its panel, and real windows", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.5);
    const [house] = await itemsOfType(page, "building");
    const look = () => page.evaluate(id => {
      let walls = "", roof = "", windows = 0;
      (window as any).__scpThree().scene.traverse((o: any) => {
        if (o.userData.itemId !== id && o.parent?.userData.itemId !== id) return;
        if (o.name === "building-walls") walls = String(o.material.map?.image?.src ?? "").split("/").pop() ?? "";
        if (o.name === "building-roof") roof = String(o.material.map?.image?.src ?? "").split("/").pop() ?? "";
        if (o.name === "building-opening") windows++;
      });
      return { walls, roof, windows };
    }, house.id);
    // Lap siding and shingles by default, and the automatic windows as real ones (a 50 x 36 ft house: 14)
    await expect.poll(look, { timeout: 15_000 }).toEqual({ walls: "lap.jpg", roof: "shingles.jpg", windows: 14 });
    await page.getByTestId("building-siding").getByRole("button", { name: "Brick" }).click();
    await page.getByTestId("building-roofing").getByRole("button", { name: "Metal" }).click();
    await expect.poll(look, { timeout: 15_000 }).toMatchObject({ walls: "brick.jpg", roof: "roofmetal.jpg" });
    const [after] = await itemsOfType(page, "building");
    expect([after.siding, after.roofing]).toEqual(["brick", "metal"]);
    // The roof's color (GlideLine's roof colors; an imported one's is read from the photo)
    await page.getByTestId("building-roof-color").getByRole("button", { name: "Roof color: Barn red" }).click();
    await expect.poll(async () => (await itemsOfType(page, "building"))[0].roofColor).toBe("#7f2a24");
    await page.getByTestId("building-roof-color").getByRole("button", { name: "Natural" }).click();
    await expect.poll(async () => (await itemsOfType(page, "building"))[0].roofColor).toBeUndefined();
  });

  test("the camera view is a window you can move and resize; it starts centered", async ({ page }) => {
    await page.evaluate(() => { localStorage.removeItem("scp.cameraViewPos"); localStorage.removeItem("scp.cameraViewWidth"); });
    await page.reload();
    await placeWithKey(page, "c", 0.3, 0.3);
    const win = page.getByRole("dialog", { name: "Camera view" });
    await expect(win).toBeVisible();
    const map = (await page.getByTestId("plan").boundingBox())!;
    const box = (await win.boundingBox())!;
    // Centered in the part of the map not covered by the edit panel on the right
    const panel = (await page.getByLabel("Inspector").boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - (map.x + (panel.x - map.x) / 2))).toBeLessThan(4);
    expect(box.y + box.height).toBeGreaterThan(map.y + map.height * 0.6);

    // Drag it by the title bar
    const bar = (await win.getByTestId("window-titlebar").boundingBox())!;
    // (100 px left: well clear of the map card's edge, where it would snap flush)
    await drag(page, { x: bar.x + 60, y: bar.y + bar.height / 2 }, { x: bar.x - 40, y: bar.y + bar.height / 2 - 200 });
    const moved = (await win.boundingBox())!;
    expect(moved.x).toBeCloseTo(box.x - 100, -1);
    expect(moved.y).toBeCloseTo(box.y - 200, -1);

    // Resize from the corner; the picture gets bigger too (once it has settled: let go near an
    // edge, it slides flush against it)
    let last = -1;
    await expect.poll(async () => { const x = (await win.boundingBox())!.x; const still = Math.abs(x - last) < 0.5; last = x; return still; }, { intervals: [200] }).toBe(true);
    const grip = (await win.getByTestId("window-resize").boundingBox())!;
    await drag(page, { x: grip.x + 8, y: grip.y + 8 }, { x: grip.x + 128, y: grip.y + 8 });
    expect((await win.boundingBox())!.width).toBeCloseTo(box.width + 120, -1);
    await expect.poll(() => win.locator("canvas").evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(500);

    // Let go near the left edge: it snaps flush to it
    const bar2 = (await win.getByTestId("window-titlebar").boundingBox())!;
    const map2 = (await page.getByTestId("plan").boundingBox())!;
    await drag(page, { x: (await win.boundingBox())!.x + 60, y: bar2.y + 10 }, { x: map2.x + 25 + 60, y: bar2.y + 10 });
    await expect.poll(async () => Math.round((await win.boundingBox())!.x - map2.x)).toBe(12);

    // Minimize to the title bar, then bring the picture back
    await win.getByRole("button", { name: "Minimize" }).click();
    await expect(win.locator("canvas")).toHaveCount(0);
    await win.getByRole("button", { name: "Expand" }).click();
    await expect(win.locator("canvas")).toHaveCount(1);
    const placed = (await win.boundingBox())!;

    // Where you put it is remembered
    await page.waitForTimeout(1200); // autosave
    await page.reload();
    await page.evaluate(() => (window as any).__scpSelect((window as any).__scpProject().items[0].id));
    await expect.poll(async () => Math.round((await win.boundingBox())!.x)).toBe(Math.round(placed.x));
  });

  test("a tree in front of the house turns see-through, but not while it is selected", async ({ page }) => {
    await placeWithKey(page, "b", 0.5, 0.4);
    await page.keyboard.press("Escape");
    const [b] = await itemsOfType(page, "building");
    // A big tree just south of the house: between the 3D view (looking north) and the house
    await page.evaluate(b => (window as any).__scpProject().setField("items", (prev: any[]) => [...prev, { id: "t1", type: "tree", x: b.x, y: b.y + b.height / 2 + 9, rotation: 0, radius: 12, height: 32, color: "#4a7a3a", treeType: "deciduous" }]), b);
    await page.keyboard.press("3");
    await page.waitForTimeout(500);
    await page.evaluate(b => (window as any).__scpView.fitBounds({ minX: b.x - 35, maxX: b.x + 35, minY: b.y - 25, maxY: b.y + 40 }, { animate: false }), b);
    const faded = () => page.evaluate(() => {
      let min = 1;
      (window as any).__scpThree().scene.traverse((o: any) => {
        if (o.userData.itemId !== "t1" || !o.isMesh) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.transparent) min = Math.min(min, m.opacity);
      });
      return min;
    });
    await expect.poll(faded, { timeout: 5000 }).toBeLessThan(0.6);
    // Selected: solid again, it's what you're working on
    await page.evaluate(() => (window as any).__scpSelect("t1"));
    await expect.poll(faded, { timeout: 5000 }).toBeGreaterThan(0.99);
  });

  test("trees are real grown models: picking a species or New shape grows another tree", async ({ page }) => {
    await page.evaluate(() => (window as any).__scpProject().setField("items", (prev: any[]) => [...prev, { id: "t1", type: "tree", x: 400, y: 300, rotation: 0, radius: 12, height: 32, color: "#4a7a3a", treeType: "deciduous" }]));
    await page.keyboard.press("3");
    // The tree's close-up leaves: ez-tree's photographed leaves, not the hand-built cards
    const leaves = () => page.evaluate(() => {
      let found: { mat: string; geo: string } | null = null;
      (window as any).__scpThree().scene.traverse((o: any) => {
        if (found || o.userData.itemId !== "t1" || !o.isMesh || !String(o.material?.name).startsWith("ez-leaves")) return;
        found = { mat: o.material.name, geo: o.geometry.uuid };
      });
      return found as { mat: string; geo: string } | null;
    });
    await expect.poll(async () => (await leaves())?.mat ?? "").toMatch(/^ez-leaves/);
    const first = (await leaves())!.geo;
    await page.evaluate(() => (window as any).__scpSelect("t1"));
    const species = page.getByTestId("tree-species");
    // (an untouched tree is one of the usual oaks or ashes)
    await expect(species.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(species.locator('[aria-pressed="true"]')).toHaveText(/^(Oak|Ash)$/);
    await species.getByRole("button", { name: "Maple" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__scpProject().items.find((i: any) => i.id === "t1").species)).toBe("maple");
    await expect.poll(async () => (await leaves())?.geo).not.toBe(first);
    const maple = (await leaves())!.geo;
    await page.getByTestId("tree-new-shape").click();
    await expect.poll(() => page.evaluate(() => typeof (window as any).__scpProject().items.find((i: any) => i.id === "t1").seed)).toBe("number");
    await expect.poll(async () => (await leaves())?.geo).not.toBe(maple);
    // Its shape: where the branches start (low branches hide what's behind them), and a lean
    const reshaped = (await leaves())!.geo;
    await page.getByTestId("tree-shape").locator("summary").click();
    await page.getByLabel("Branches start, percent up the trunk").fill("60");
    await expect.poll(() => page.evaluate(() => (window as any).__scpProject().items.find((i: any) => i.id === "t1").crownBase)).toBe(0.6);
    await expect.poll(async () => (await leaves())?.geo).not.toBe(reshaped);
    await page.getByLabel("Lean in degrees").fill("12");
    await expect.poll(() => page.evaluate(() => (window as any).__scpProject().items.find((i: any) => i.id === "t1").lean)).toBe(12);
    // Looking through a camera, the trees are drawn together (instanced), the same trees
    await page.evaluate(() => (window as any).__scpProject().setField("items", (prev: any[]) => [...prev, { id: "t2", type: "tree", x: 430, y: 300, rotation: 0, radius: 10, height: 28, color: "#4a7a3a", treeType: "conifer" }, { id: "c1", type: "camera", x: 400, y: 380, rotation: -90, label: "Camera 1", description: "", fov: 90, hFov: 90, range: 200, color: "#3b82f6", pitch: -5, height: 8 }]));
    await page.evaluate(() => (window as any).__scpSelect("c1"));
    await page.keyboard.press("Enter");
    // (t1 has its own seed now, so it stays itself; t2 is drawn with the batch)
    await expect.poll(() => page.evaluate(() => (window as any).__scpView.batchedTrees())).toBe(1);
    await page.keyboard.press("Escape");
    await page.evaluate(() => (window as any).__scpSelect("t1"));
    // A palm stays the hand-built palm, with no species to pick
    await page.evaluate(() => (window as any).__scpProject().setField("items", (prev: any[]) => prev.map(i => (i.id === "t1" ? { ...i, treeType: "palm" } : i))));
    await expect(page.getByTestId("tree-species")).toHaveCount(0);
  });

  test("Camera wall shows one tile per camera", async ({ page }) => {
    await placeWithKey(page, "c", 0.3, 0.5);
    await placeWithKey(page, "c", 0.7, 0.5);
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "Camera wall: every camera's view" }).click();
    await expect(page.locator(".react-grid-item")).toHaveCount(2);
    await expect(page.locator(".react-grid-item img").first()).toHaveAttribute("src", /^data:image\/png/);
    // Each tile's button says it once (it read "+ + Add to Report", its icon and a typed plus)
    const add = page.getByTitle("Add this camera view to the report");
    await expect(add).toHaveCount(2);
    await expect(add.first()).toHaveText("Add to Report");
  });

  test("PDF report includes the camera schedule and views", async ({ page, context }) => {
    await placeWithKey(page, "b", 0.45, 0.4);
    await placeWithKey(page, "c", 0.5, 0.6);
    await page.getByRole("button", { name: /^Eave/ }).click();
    await page.keyboard.press("Escape");
    // The Report step's panel has the one-click PDF
    await page.locator('nav[aria-label="Steps"] button').nth(4).click();
    const [popup] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Download PDF report" }).click()]);
    await popup.waitForLoadState();
    await expect(popup.getByText("Camera schedule")).toBeVisible({ timeout: 15_000 });
    await expect(popup.locator("#camera-schedule tbody tr")).toHaveCount(1);
    await expect(popup.locator("#camera-schedule tbody tr")).toContainText("11 ft");
    await expect(popup.locator("#parts-list tbody tr:not(.install-part)")).toHaveCount(1);
    // (and what installing it takes: a junction box, PoE, the drive, battery backup, connectors)
    await expect(popup.locator("#parts-list tr.install-part")).toHaveCount(5);
    await expect(popup.locator("img")).toHaveCount(3); // site plan + the camera's view by day and at night
    // Its install sheet, and what to do before installing
    const sheet = popup.locator(".install-sheet");
    await expect(sheet).toHaveCount(1);
    await expect(sheet).toContainText("Middle of the picture");
    await expect(sheet).toContainText("At night (infrared)");
    await expect(sheet).toContainText("W at night, PoE (802.3af)");
    await expect(popup.locator("#before-you-install li")).toHaveCount(8);
  });

  test("a camera whose view takes in a building that isn't yours says to set a privacy zone, in its panel and the report", async ({ page, context }) => {
    await importSite(page);
    // A camera aimed at the second building (imported, not yours)
    const b2 = (await itemsOfType(page, "building")).find((b: any) => !b.mine)!;
    await page.evaluate(b => (window as any).__scpProject().setField("items", (prev: any[]) => [...prev, { id: "cp", type: "camera", x: b.x - 60, y: b.y, rotation: 0, label: "Side yard", description: "", fov: 90, hFov: 90, range: 200, color: "#3b82f6", pitch: -10, height: 9 }]), b2);
    await page.evaluate(() => (window as any).__scpSelect("cp"));
    await expect(page.getByTestId("camera-verdict")).toContainText("Its view takes in");
    await expect(page.getByTestId("camera-verdict")).toContainText("privacy zone");
    await page.locator('nav[aria-label="Steps"] button').nth(4).click();
    const [popup] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Download PDF report" }).click()]);
    await popup.waitForLoadState();
    await expect(popup.locator('.install-sheet[data-camera="1"]')).toContainText("mask their windows and doors with a privacy zone", { timeout: 15_000 });
  });

  test("PDF report includes the coverage checklist; camera list downloads as CSV", async ({ page, context }) => {
    await page.locator('nav[aria-label="Steps"] button').nth(2).click();
    await page.getByRole("button", { name: /Mark another spot/ }).click();
    const box = (await page.getByTestId("plan").boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await page.keyboard.press("Escape");
    await placeWithKey(page, "c", 0.5, 0.5);
    await page.getByRole("button", { name: /→ Door 1/ }).click();
    await page.keyboard.press("Escape");
    await page.locator('nav[aria-label="Steps"] button').nth(4).click();
    const [popup] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Download PDF report" }).click()]);
    await popup.waitForLoadState();
    await expect(popup.locator("#coverage-checklist tbody tr")).toHaveCount(1, { timeout: 15_000 });
    await expect(popup.locator("#coverage-checklist")).toContainText("Door 1");
    await expect(popup.locator("#camera-schedule thead")).toContainText("Night (IR)");
    await expect(popup.getByText(/TB of storage/)).toBeVisible();
    await popup.close();

    // Storage estimate in the Report step follows the days kept
    const est = page.getByTestId("storage-estimate");
    await expect(est).toContainText("TB");
    const before = await est.textContent();
    await page.getByLabel("Days to keep").selectOption("90");
    await expect(est).not.toHaveText(before!);

    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /camera list \(CSV\)/ }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    const text = await (await download.createReadStream()).toArray().then(chunks => Buffer.concat(chunks).toString("utf8"));
    expect(text.split("\n")[0]).toContain("Faces to (ft)");
    expect(text).toContain("Camera 1");
    expect(text).toContain("Door 1");
  });
});
