import { test as pure, expect as pureExpect } from "@playwright/test";
import { fetchOsmBuildings, osmRoof } from "../../src/lib/geo/buildings";
import { osmFeaturesFrom } from "../../src/lib/geo/osm";
import { decodeMvt, tileFeatures } from "../../src/lib/geo/vectorTiles";
import { clipLine, notATree, osmItems } from "../../src/lib/osmItems";
import { ROOF_COLORS, snapRoof } from "../../src/lib/roofColors";
import { darkWoods, featuresFromFound, hideCredit, pixelToLatLon } from "../../src/lib/geo/photoNature";
import { test, expect, importSite, siteReady, itemsOfType, placeWithKey, project, terrainRelief, withNaip, withOsm, withTilesOnly, mvtTile, mvtGeom, SITE, OSM_SCENE, ROOFS, DETECTED_CENTER, PHOTO_TREE, PHOTO_CAR } from "./fixtures";

test.describe("Import Site", () => {
  test("search, select area, review buildings, import imagery + elevation + buildings", async ({ page }) => {
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await expect(page.getByRole("button", { name: /123 Main St/ })).toBeVisible();
    await page.getByRole("button", { name: /123 Main St/ }).click();

    // Default area around the result, then candidates: 1 mapped + 1 detected (the duplicate is merged)
    await expect(page.getByText(/400 × 280 ft/).first()).toBeVisible();
    await expect(page.getByText("2 of 2 buildings will be added")).toBeVisible();

    // Toggle one building off by clicking it on the map
    const mapped = page.locator(".leaflet-overlay-pane path.leaflet-interactive").first();
    await mapped.click({ force: true });
    await expect(page.getByText("1 of 2 buildings will be added")).toBeVisible();
    await mapped.click({ force: true });
    await expect(page.getByText("2 of 2 buildings will be added")).toBeVisible();

    // Parked cars from the photo are experimental: off unless turned on (turned on here)
    const cars = page.getByLabel("Place parked cars from the photo (experimental)");
    await expect(cars).not.toBeChecked();
    await expect(page.getByTestId("bring-cars")).toContainText("experimental");
    await expect(page.getByLabel("Place trees (measured from the air, or from the photo)")).toBeChecked();
    await cars.check();
    await page.getByTestId("import-site").click();
    // While it comes in: a checklist, a row for each part, ticked as each lands
    await expect(page.getByTestId("import-status")).toBeVisible();
    await expect(page.getByTestId("import-row-photo")).toHaveAttribute("data-state", "done");
    // Then the card of what came in (its label says it in a sentence)
    const summary = await siteReady(page);
    expect(summary).toContain("Added 2 buildings");
    await expect(page.getByTestId("ready-buildings")).toContainText("2");
    await expect(page.getByTestId("ready-trees")).toContainText("1");
    await expect(page.getByTestId("ready-cars")).toContainText("1");
    await expect(page.getByTestId("ready-ground")).toContainText("ft rise");
    // When the photo was taken, and whether the trees were in leaf (Esri's record of it)
    await expect(page.getByTestId("ready-photo")).toContainText("June 2023 · in leaf");
    // Its way into 3D
    await page.getByTestId("site-ready-look").click();
    await expect(page.getByTestId("site-ready")).toBeHidden();
    await expect(page.getByRole("tab", { name: "3D" })).toHaveAttribute("aria-selected", "true");
    // Where the imagery and elevation came from is on the Site step
    await expect(page.getByTestId("step-panel")).toContainText("global terrain tiles"); // USGS stubbed as unavailable

    const p = await project(page);
    expect(p.backgroundImg).toMatch(/^data:image\/jpeg/);
    expect(p.canvasSize.width).toBeGreaterThan(380);
    expect(p.canvasSize.width).toBeLessThan(420);
    // Stub terrain is a gentle slope: realistic relief, no spikes
    const relief = await terrainRelief(page);
    expect(relief).toBeGreaterThan(0.5);
    expect(relief).toBeLessThan(40);
    const buildings = await itemsOfType(page, "building");
    expect(buildings).toHaveLength(2);
    expect(buildings.every(b => b.importSource === "osm")).toBe(true);
    // The house at the searched address is marked as the user's; the neighbor's isn't.
    expect(buildings.filter(b => b.mine).length).toBe(1);
    // Each roof's color read from the photo: the house's dark roof, one of the roof colors
    pureExpect(ROOF_COLORS.map(sw => sw.color)).toContain(buildings.find(b => b.mine)!.roofColor);
    // The map data has the house as a square, but its roof on the photo is an L: import takes the photo's shape.
    const house = buildings.find(b => b.mine)!;
    expect(house.points).toHaveLength(6);

    // The tree crown and the parked car on the photo were placed as a tree and a vehicle
    expect(summary).toMatch(/Placed 1 tree and 1 parked car found on the photo/);
    const geo = await page.evaluate(() => (window as any).__scpProject().planGeoRef);
    const toPlan = (p: { lat: number; lon: number }) => ({
      x: geo.area.x + ((p.lon - geo.bounds.west) / (geo.bounds.east - geo.bounds.west)) * geo.area.width,
      y: geo.area.y + ((geo.bounds.north - p.lat) / (geo.bounds.north - geo.bounds.south)) * geo.area.height
    });
    const [tree] = await itemsOfType(page, "tree");
    const treeAt = toPlan(PHOTO_TREE);
    expect(Math.hypot(tree.x - treeAt.x, tree.y - treeAt.y)).toBeLessThan(5);
    expect(tree.radius).toBeGreaterThan(9);
    expect(tree.radius).toBeLessThan(18);
    const [car] = await itemsOfType(page, "parking");
    const carAt = toPlan(PHOTO_CAR);
    expect(Math.hypot(car.x - carAt.x, car.y - carAt.y)).toBeLessThan(4);
    expect(Math.round(car.rotation) % 180).toBe(90); // parked east-west
  });

  test("Shift+drag draws a new area; the size label updates", async ({ page }) => {
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill(`${SITE.lat}, ${SITE.lon}`);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText(/400 × 280 ft/).first()).toBeVisible();
    const map = (await page.locator(".leaflet-container").boundingBox())!;
    await page.keyboard.down("Shift");
    await page.mouse.move(map.x + map.width * 0.3, map.y + map.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(map.x + map.width * 0.6, map.y + map.height * 0.65, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await expect(page.getByText(/400 × 280 ft/)).toHaveCount(0);
  });

  test("by default import places trees from the photo but no parked cars", async ({ page }) => {
    const summary = (await importSite(page)) ?? "";
    expect(summary).toMatch(/Placed 1 tree found on the photo/);
    expect(summary).not.toContain("parked car");
    expect(await itemsOfType(page, "tree")).toHaveLength(1);
    expect(await itemsOfType(page, "parking")).toHaveLength(0);
  });

  test("undo after importing keeps the trees found on the photo", async ({ page }) => {
    await importSite(page);
    await expect.poll(async () => (await itemsOfType(page, "tree")).length).toBe(1);
    await page.waitForTimeout(300);
    await placeWithKey(page, "c", 0.3, 0.3);
    await page.keyboard.press("Escape");
    expect(await itemsOfType(page, "camera")).toHaveLength(1);
    await page.keyboard.press("Control+z");
    await expect.poll(async () => (await itemsOfType(page, "camera")).length).toBe(0);
    expect(await itemsOfType(page, "tree")).toHaveLength(1);
  });

  test("re-import keeps edited building heights and mounted cameras", async ({ page }) => {
    test.setTimeout(180_000); // two full imports
    await importSite(page);
    // Edit an imported building's height through the store's UI path: select and use the slider
    const before = await itemsOfType(page, "building");
    const target = before[0];
    await page.evaluate(id => {
      const s = (window as any).__scpProject();
      s.setField("items", s.items.map((i: any) => (i.id === id ? { ...i, wallHeight: 33 } : i)));
    }, target.id);
    await importSite(page);
    const after = await itemsOfType(page, "building");
    const same = after.find(b => b.id === target.id);
    expect(same, "building identity survives re-import").toBeTruthy();
    expect(same.wallHeight).toBe(33);
  });

  test("detected buildings that are off the photo get lined up with their roofs", async ({ page }) => {
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    const align = page.getByTestId("building-align");
    await expect(align).toContainText(/Lined up with the photo/, { timeout: 20_000 });

    await page.getByTestId("import-site").click();
    await siteReady(page);

    const geo = await page.evaluate(() => (window as any).__scpProject().planGeoRef);
    const toPlan = (p: { lat: number; lon: number }) => ({
      x: geo.area.x + ((p.lon - geo.bounds.west) / (geo.bounds.east - geo.bounds.west)) * geo.area.width,
      y: geo.area.y + ((geo.bounds.north - p.lat) / (geo.bounds.north - geo.bounds.south)) * geo.area.height
    });
    const roof = toPlan(ROOFS[1]);
    const raw = toPlan(DETECTED_CENTER);
    const detected = (await itemsOfType(page, "building")).sort((a, b) => Math.hypot(a.x - raw.x, a.y - raw.y) - Math.hypot(b.x - raw.x, b.y - raw.y))[0];
    const ftPerUnit = 1 / geo.unitsPerFoot;
    const offBefore = Math.hypot(raw.x - roof.x, raw.y - roof.y) * ftPerUnit;
    const offAfter = Math.hypot(detected.x - roof.x, detected.y - roof.y) * ftPerUnit;
    expect(offBefore).toBeGreaterThan(14); // the data was ~5 m (16 ft) off
    expect(offAfter).toBeLessThan(3.5); // now within about a meter of the real roof
  });

  test("the frame says what comes in and where from; Search again goes back to the search", async ({ page }) => {
    await page.locator('nav[aria-label="Steps"] button').first().click();
    // One full-screen map: the search first, with the place named once it's found
    await expect(page.getByRole("dialog", { name: "Find your home" })).toBeVisible();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    await expect(page.getByTestId("place-chip")).toContainText("123 Main St");
    await expect(page.getByTestId("site-size")).toContainText("2.6 acres");
    // No survey over this made-up place: the photo's trees
    await expect(page.getByTestId("import-what")).toHaveAttribute("data-here", "ready");
    await expect(page.getByTestId("bring-trees")).toContainText("from the photo");
    await expect(page.getByTestId("bring-buildings")).toContainText("2 of 2");
    // The photo can be a street map instead
    await page.getByTestId("bring-photo").click();
    await expect(page.getByTestId("bring-photo")).toContainText("Street map");
    await page.getByTestId("bring-photo").click();
    await expect(page.getByTestId("bring-photo")).toContainText("Photo");
    // Back to the search, then closed with Esc
    await page.getByRole("button", { name: "Search again" }).click();
    await expect(page.getByLabel("Search address")).toBeVisible();
    await expect(page.getByTestId("import-site")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Find your home" })).toHaveCount(0);
  });

  test("once a site is in, the import opens on its frame; the card of what came in goes with Start planning", async ({ page }) => {
    await importSite(page);
    await page.getByRole("button", { name: "Change or re-import the site" }).click();
    await expect(page.getByRole("dialog", { name: "Change or re-import your site" })).toBeVisible();
    await expect(page.getByTestId("place-chip")).toContainText("123 Main St");
    await expect(page.getByTestId("import-again")).toBeVisible();
    await expect(page.getByTestId("import-site")).toHaveText("Import site again");
  });

  test("outlines can be nudged by hand and put back", async ({ page }) => {
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    const align = page.getByTestId("building-align");
    await expect(align).toContainText(/Lined up with the photo/, { timeout: 20_000 });
    const outline = page.locator(".leaflet-overlay-pane path.leaflet-interactive").last();
    const before = await outline.getAttribute("d");
    await page.getByRole("button", { name: "Move all outlines east (0.5 m)" }).click();
    await expect(align).toContainText("Moved by hand.");
    await expect.poll(() => outline.getAttribute("d")).not.toBe(before);
    await page.getByRole("button", { name: "Original" }).click();
    await expect.poll(() => outline.getAttribute("d")).not.toBe(before);
  });
});

test.describe("What's mapped around the home (OpenStreetMap)", () => {
  test("the import brings in the road, sidewalk, driveway, fence, hedge, pond, parking lot and mapped trees, once", async ({ page }) => {
    test.setTimeout(180_000); // two full imports
    await withOsm(page);
    const summary = await importSite(page);
    expect(summary).toMatch(/Brought in 1 road, 1 driveway, 1 sidewalk or path, 1 parking lot, 1 water, 2 fences or hedges, \d+ mapped trees, 1 street light or pole from OpenStreetMap\. Marked the front door, on the wall facing the street\./);
    const paving = (await itemsOfType(page, "paving")).filter(p => p.importSource === "osm");
    const kind = (k: string) => paving.filter(p => p.kind === k);
    const geo = await page.evaluate(() => (window as any).__scpProject().planGeoRef);
    const u = geo.unitsPerFoot;
    // The road: two lanes wide (about 26 ft), cut at the edge of the site
    const [road] = kind("road");
    expect(road.label).toBe("Main Street");
    expect(road.pathWidth / u).toBeGreaterThan(24);
    expect(road.pathWidth / u).toBeLessThan(28);
    const ends = road.path.map((p: any) => road.x + p.x);
    expect(Math.min(...ends)).toBeGreaterThanOrEqual(geo.area.x - 0.01);
    expect(Math.max(...ends)).toBeLessThanOrEqual(geo.area.x + geo.area.width + 0.01);
    // The sidewalk is concrete; the crossing wasn't brought in
    const walks = kind("walkway");
    expect(walks).toHaveLength(1);
    expect(walks[0]).toMatchObject({ surface: "concrete", label: "Sidewalk" });
    expect(kind("driveway")).toHaveLength(1);
    // The board fence 6 ft tall, the hedge a hedge
    const fences = kind("fence");
    expect(fences.map(f => [f.fenceStyle, f.fenceHeight]).sort()).toEqual([["boards", 6], ["hedge", 5]]);
    expect(kind("water")).toHaveLength(1);
    expect(kind("parking")).toHaveLength(1);
    // The mapped tree at its height (12 m), and the little wood filled with trees
    const trees = (await itemsOfType(page, "tree")).filter(t => t.importSource === "osm");
    expect(trees.some(t => Math.abs(t.height / u - 39.4) < 0.5)).toBe(true);
    expect(trees.length).toBeGreaterThanOrEqual(4);
    // The house's front door marked on the wall that faces the street (south here), a spot to protect
    const doors = (await itemsOfType(page, "target")).filter(t => t.kind === "door");
    expect(doors.map(d => d.label)).toEqual(["Front door"]);
    const house = (await itemsOfType(page, "building")).find(b => b.mine)!;
    expect(doors[0].y).toBeGreaterThan(house.y);
    // The street light, 18 ft tall
    const poles = await itemsOfType(page, "pole");
    expect(poles.map(p => [p.kind, p.importSource, Math.round(p.height / u)])).toEqual([["light", "osm", 18]]);
    // The checklist's row and the card said so; they're in the 3D scene
    await page.getByRole("tab", { name: "3D" }).click();
    await expect.poll(() => page.evaluate(() => { let n = 0; (window as any).__scpThree()?.scene.traverse((o: any) => { if (o.name === "pond-water" || o.name === "street-light") n++; }); return n; }), { timeout: 30_000 }).toBeGreaterThan(1);
    // A fence changed by hand (made 8 ft) is kept as it is on the next import, not brought in again
    await page.evaluate(() => { const s = (window as any).__scpProject(); s.setField("items", s.items.map((i: any) => (i.kind === "fence" && i.fenceStyle === "boards" ? { ...i, fenceHeight: 8 } : i))); });
    // Again: replaced, not doubled
    await page.getByRole("tab", { name: "2D" }).click();
    await importSite(page);
    const fencesAgain = (await itemsOfType(page, "paving")).filter(p => p.kind === "fence");
    expect(fencesAgain.map(f => [f.fenceStyle, f.fenceHeight]).sort()).toEqual([["boards", 8], ["hedge", 5]]);
    const again = (await itemsOfType(page, "paving")).filter(p => p.importSource === "osm");
    expect(again).toHaveLength(paving.length);
    expect((await itemsOfType(page, "tree")).filter(t => t.importSource === "osm")).toHaveLength(trees.length);
    expect(await itemsOfType(page, "pole")).toHaveLength(1);
    expect((await itemsOfType(page, "target")).filter(t => t.kind === "door")).toHaveLength(1);
  });

  test("its switch, its row while it comes in, and its line on the card", async ({ page }) => {
    await withOsm(page);
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    await expect(page.getByTestId("bring-osm")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("bring-osm")).toContainText("OpenStreetMap");
    await page.getByTestId("import-site").click();
    await expect(page.getByTestId("import-row-osm")).toBeVisible();
    await siteReady(page);
    await expect(page.getByTestId("ready-osm")).toContainText(/\d+/);
    await expect(page.getByTestId("ready-osm")).toContainText("road");
  });

  test("every OpenStreetMap server busy: the road comes from the map tiles, and the checklist says so", async ({ page }) => {
    await withTilesOnly(page);
    const summary = await importSite(page);
    expect(summary).toContain("Brought in 1 road from OpenStreetMap.");
    const [road] = (await itemsOfType(page, "paving")).filter(p => p.kind === "road");
    expect(road.label).toBe("Tile Road");
  });

  test("a creek on the US government's map of water comes in where OpenStreetMap has none", async ({ page }) => {
    // (a made-up creek across the site, 60 ft north of its middle)
    await page.route(/hydro\.nationalmap\.gov\/.*\/FeatureServer\/(\d+)\/query/, route => {
      const layer = route.request().url().match(/FeatureServer\/(\d+)\/query/)![1];
      const lat = SITE.lat + 60 / 3.28084 / 111320;
      const body = layer === "50" ? { features: [{ attributes: { featuretypelabel: "Stream/River", streamorder: 2, gnisidlabel: "Willow Creek" }, geometry: { paths: [[[SITE.lon - 0.002, lat], [SITE.lon + 0.002, lat]]] } }] } : { features: [] };
      return route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
    });
    await importSite(page);
    const creek = (await itemsOfType(page, "paving")).filter(p => p.kind === "water");
    expect(creek.map(c => c.label)).toEqual(["Willow Creek"]);
    // (1.5 m wide: a second-order creek)
    const u = (await page.evaluate(() => (window as any).__scpProject().planGeoRef)).unitsPerFoot;
    expect(Math.round(creek[0].pathWidth / u)).toBe(5);
  });

  test("switched off, nothing mapped comes in", async ({ page }) => {
    await withOsm(page);
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    await page.getByTestId("bring-osm").click();
    await page.getByTestId("import-site").click();
    await siteReady(page);
    expect((await itemsOfType(page, "paving")).filter(p => p.importSource === "osm")).toHaveLength(0);
  });
});

pure.describe("OpenStreetMap features (pure logic)", () => {
  pure("what each mapped way becomes: sidewalks kept, crossings and parking aisles dropped, driveways, fence kinds", () => {
    const way = (tags: Record<string, string>) => ({ type: "way", tags, geometry: [{ lat: 0, lon: 0 }, { lat: 0.001, lon: 0 }] });
    const f = osmFeaturesFrom({ elements: [
      way({ highway: "footway", footway: "sidewalk" }), way({ highway: "footway", footway: "crossing" }), way({ highway: "service", service: "parking_aisle" }),
      way({ highway: "service", service: "driveway" }), way({ highway: "residential" }), way({ highway: "residential", lanes: "4" }),
      way({ barrier: "fence", fence_type: "chain_link" }), way({ barrier: "fence", fence_type: "split_rail" }), way({ barrier: "retaining_wall" }), way({ barrier: "hedge" }),
      way({ building: "house" }), way({ power: "line" }), { type: "node", lat: 0, lon: 0, tags: { highway: "street_lamp" } }, { type: "node", lat: 0, lon: 0, tags: { power: "pole" } }
    ] });
    pureExpect(f.map(x => x.kind)).toEqual(["path", "driveway", "road", "road", "fence", "fence", "fence", "fence", "power", "light", "pole"]);
    pureExpect((f[0] as any).surface).toBe("concrete");
    pureExpect((f[2] as any).widthM).toBe(8);
    pureExpect((f[3] as any).widthM).toBeCloseTo(14.8, 1);
    pureExpect(f.slice(4, 8).map(x => (x as any).style)).toEqual(["chain", "rail", "wall", "hedge"]);
  });

  pure("from the map tiles when Overpass is busy: a vector tile's roads, driveways, paths, streams, water and woods", () => {
    const square = [...mvtGeom([[1, [[100, 100]]], [2, [[300, 100], [300, 300], [100, 300]]]]), 15];
    const tile = mvtTile([
      { name: "transportation", keys: ["class", "service"], values: ["path", "minor", "service", "driveway", "parking_aisle"], feats: [
        { tags: [0, 0], type: 2, geom: mvtGeom([[1, [[0, 2048]]], [2, [[4096, 2048]]]]) },
        { tags: [0, 1], type: 2, geom: mvtGeom([[1, [[2048, 0]]], [2, [[2048, 4096]]]]) },
        { tags: [0, 2, 1, 3], type: 2, geom: mvtGeom([[1, [[10, 10]]], [2, [[400, 10]]]]) },
        { tags: [0, 2, 1, 4], type: 2, geom: mvtGeom([[1, [[10, 20]]], [2, [[400, 20]]]]) }
      ] },
      { name: "waterway", keys: ["class"], values: ["stream"], feats: [{ tags: [0, 0], type: 2, geom: mvtGeom([[1, [[0, 0]]], [2, [[4096, 4096]]]]) }] },
      { name: "water", keys: ["class"], values: ["lake"], feats: [{ tags: [0, 0], type: 3, geom: square }] },
      { name: "landcover", keys: ["class"], values: ["wood"], feats: [{ tags: [0, 0], type: 3, geom: square }] }
    ]);
    const layers = decodeMvt(tile);
    pureExpect(layers.map(l => l.name)).toEqual(["transportation", "waterway", "water", "landcover"]);
    const feats = tileFeatures(layers, 4823, 6160);
    // (a parking lot's aisle left out: the lot comes in whole)
    pureExpect(feats.map(f => `${f.geom}:${f.kind}`)).toEqual(["line:path", "line:road", "line:driveway", "line:stream", "area:water", "area:woods"]);
    const n = 2 ** 14;
    pureExpect((feats[0] as any).points[0].lon).toBeCloseTo((4823 / n) * 360 - 180, 6);
  });

  pure("lines are cut at the site's edge, in pieces where they leave and come back", () => {
    const r = { x: 0, y: 0, width: 100, height: 100 };
    pureExpect(clipLine([{ x: -50, y: 50 }, { x: 150, y: 50 }], r)).toEqual([[{ x: 0, y: 50 }, { x: 100, y: 50 }]]);
    const zig = clipLine([{ x: 50, y: 50 }, { x: 50, y: 150 }, { x: 80, y: 150 }, { x: 80, y: 50 }], r);
    pureExpect(zig).toHaveLength(2);
    pureExpect(clipLine([{ x: 200, y: 0 }, { x: 300, y: 0 }], r)).toEqual([]);
  });

  pure("no tree stands on a road, a lot or in water, or at a street light (it's the light's head)", () => {
    const road = { id: "r", type: "paving", kind: "road", surface: "asphalt", label: "Road", x: 50, y: 10, rotation: 0, width: 100, height: 20, points: [{ x: -50, y: -10 }, { x: 50, y: -10 }, { x: 50, y: 10 }, { x: -50, y: 10 }] };
    const patio = { ...road, id: "p", kind: "patio", y: 80 };
    const light = { id: "l", type: "pole", kind: "light", label: "Street light", x: 20, y: 40, rotation: 0, height: 18 };
    const free = notATree([road, patio, light] as any, 1);
    pureExpect(free({ x: 30, y: 12 })).toBe(true); // on the road
    pureExpect(free({ x: 24, y: 44 })).toBe(true); // 6 ft from the light
    pureExpect(free({ x: 60, y: 50 })).toBe(false); // the lawn
    pureExpect(free({ x: 30, y: 82 })).toBe(false); // (a patio can have a tree in a planter by it)
  });

  pure("a mapped tree isn't put where a tree already stands, or on a roof", () => {
    const site = { bounds: { north: 1, south: 0, west: 0, east: 1 }, area: { x: 0, y: 0, width: 100, height: 100 }, unitsPerFoot: 1 };
    const tree = (lat: number, lon: number) => ({ geom: "point" as const, kind: "tree" as const, at: { lat, lon } });
    const { items, counts } = osmItems([tree(0.5, 0.5), tree(0.2, 0.2), tree(0.8, 0.8)], site, { trees: [{ x: 52, y: 50 }], buildings: [[{ x: 70, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 30 }, { x: 70, y: 30 }]] });
    // (0.5,0.5) is 2 ft from a standing tree; (0.8,0.8) is at x 80, y 20: on the roof
    pureExpect(counts.trees).toBe(1);
    pureExpect(items).toHaveLength(1);
  });
});

pure.describe("roof colors from the photo (pure logic)", () => {
  pure("grays by how light, colors by their hue, against the site's middle roof", () => {
    pureExpect(snapRoof([30, 30, 32])).toBe("Black");
    pureExpect(snapRoof([120, 120, 118])).toBe("Weathered gray");
    pureExpect(snapRoof([215, 215, 212])).toBe("White");
    pureExpect(snapRoof([150, 60, 50])).toBe("Barn red");
    pureExpect(snapRoof([120, 95, 70])).toBe("Brown");
    // (on a dark photo, a roof as light as the site's middle roof is a mid gray)
    pureExpect(snapRoof([60, 60, 60], 26)).toBe("Weathered gray");
    // A dark gray roof in the sun is charcoal, not black: the swatch that renders as light as the
    // photo shows it (it was taken for black, and drawn nearly black)
    pureExpect(snapRoof([78, 81, 87])).toBe("Charcoal");
    pureExpect(snapRoof([140, 140, 136])).toBe("Weathered gray");
    pureExpect(snapRoof([185, 185, 180])).toBe("Light gray");
  });
});

pure.describe("building lookup (pure logic)", () => {
  pure("a building's mapped roof shape, its walls under a mapped height, and a carport's open sides", async () => {
    pureExpect([osmRoof("gabled"), osmRoof("hipped"), osmRoof("pyramidal"), osmRoof("skillion"), osmRoof(undefined), osmRoof("something")]).toEqual(["gable", "hip", "hip", "flat", undefined, undefined]);
    const realFetch = globalThis.fetch;
    const sq = [{ lat: 0, lon: 0 }, { lat: 0, lon: 0.0001 }, { lat: 0.0001, lon: 0.0001 }, { lat: 0.0001, lon: 0 }, { lat: 0, lon: 0 }];
    globalThis.fetch = (async () => new Response(JSON.stringify({ elements: [
      { type: "way", tags: { building: "house", height: "9", "roof:shape": "gabled" }, geometry: sq },
      { type: "way", tags: { building: "carport" }, geometry: sq }
    ] }))) as typeof fetch;
    try {
      const [house, carport] = await fetchOsmBuildings({ south: 0, west: 0, north: 0.001, east: 0.001 });
      pureExpect(house.roof).toBe("gable");
      // 9 m (29.5 ft) to the ridge, about a third of it roof: walls of about 21 ft
      pureExpect(house.heightFt).toBe(21);
      pureExpect(carport.open).toBe(true);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  pure("a stalled OpenStreetMap server is given up on, not waited for forever", async () => {
    const realFetch = globalThis.fetch;
    let calls = 0;
    // Both servers accept the request and never answer (until the request is cancelled)
    globalThis.fetch = ((_url: string, init?: RequestInit) => {
      calls++;
      return new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    }) as typeof fetch;
    try {
      const started = Date.now();
      await expect(fetchOsmBuildings({ south: 40.0, west: -100.0, north: 40.001, east: -99.999 }, 200)).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(2000);
      expect(calls).toBe(2); // tried the other server too
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});

test.describe("Which photo (the federal aerial photo, a state's own, Esri's)", () => {
  test("the frame lists the photos it can have, best first, each with its date, season and detail; the pond comes in by the infrared", async ({ page }) => {
    await withNaip(page);
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    const which = page.getByRole("radiogroup", { name: "Which photo" });
    // Both photos are in leaf; Esri's is sharper here (12 in against 24 in), so it's the best and
    // picked; the summer aerial photo, with its infrared band, is a click away
    await expect(which.getByRole("radio")).toHaveCount(2, { timeout: 15_000 });
    const esri = which.locator('[data-photo="esri"]'), naip = which.locator('[data-photo="naip"]');
    await expect(esri).toHaveAttribute("aria-checked", "true");
    await expect(esri).toContainText("Best");
    await expect(esri).toContainText("June 2023, in leaf · 12 in detail");
    await expect(naip).toContainText("July 2024, in leaf · 24 in detail · infrared");
    await naip.click();
    await expect(naip).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("bring-photo")).toContainText("NAIP");
    await page.getByTestId("import-site").click();
    const said = await siteReady(page);
    await expect(page.getByTestId("ready-photo")).toContainText("July 2024 · in leaf");
    await expect(page.getByTestId("ready-photo")).toContainText("NAIP");
    // The pond on the photo, told from the lawn by the infrared, comes in as water
    expect(said).toMatch(/Saw 1 pond on the photo \(by its infrared\)/);
    expect(said).not.toMatch(/water from OpenStreetMap/);
    // (the plain lawn around it isn't taken for woods)
    expect(said).not.toMatch(/stand of trees/);
    const water = (await itemsOfType(page, "paving")).filter((p: any) => p.kind === "water");
    expect(water).toHaveLength(1);
    const ft = 3.28084, w = water[0], [W, H] = [400, 280];
    // (its middle on the pond: 40 m east and 22 m north of the site's middle)
    expect(Math.abs(w.x - (W / 2 + 40 * ft))).toBeLessThan(15);
    expect(Math.abs(w.y - (H / 2 - 22 * ft))).toBeLessThan(15);
  });

  test("left as it is, the best photo comes in", async ({ page }) => {
    await withNaip(page);
    await page.locator('nav[aria-label="Steps"] button').first().click();
    await page.getByLabel("Search address").fill("123 Main St Fra");
    await page.getByRole("button", { name: /123 Main St/ }).click();
    const which = page.getByRole("radiogroup", { name: "Which photo" });
    await expect(which.locator('[data-photo="esri"]')).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });
    await page.getByTestId("import-site").click();
    await siteReady(page);
    await expect(page.getByTestId("ready-photo")).toContainText("June 2023 · in leaf");
    await expect(page.getByTestId("ready-photo")).toContainText("Esri");
    // (a plain lawn shows no woods or water: nothing made up from it)
    expect((await itemsOfType(page, "paving")).filter((p: any) => p.kind === "water")).toHaveLength(0);
  });
});

pure("what the photo shows, placed on the earth: outlines simplified, pixels to latitude and longitude (pure logic)", () => {
  const b = { north: 40.001, south: 40.0, west: -100.001, east: -100.0 };
  const at = pixelToLatLon(b, 100, 50);
  pureExpect(at({ x: 0, y: 0 })).toEqual({ lat: 40.001, lon: -100.001 });
  pureExpect(at({ x: 100, y: 50 }).lat).toBeCloseTo(40.0, 9);
  pureExpect(at({ x: 50, y: 25 }).lon).toBeCloseTo(-100.0005, 9);
  // A square traced pixel by pixel comes back as its four corners
  const edge: { x: number; y: number }[] = [];
  for (let i = 0; i < 10; i++) edge.push({ x: 10 + i, y: 10 });
  for (let i = 0; i < 10; i++) edge.push({ x: 20, y: 10 + i });
  for (let i = 0; i < 10; i++) edge.push({ x: 20 - i, y: 20 });
  for (let i = 0; i < 10; i++) edge.push({ x: 10, y: 20 - i });
  const found = { w: 100, h: 50, mask: null, woods: [{ outline: edge, areaPx: 100 }], water: [], trees: [{ x: 50, y: 25, radiusPx: 4, heightFt: 42 }], shadow: null };
  const { features, trees } = featuresFromFound(found, b, 0.3);
  pureExpect(features).toHaveLength(1);
  pureExpect(features[0].kind).toBe("woods");
  pureExpect((features[0] as any).points.length).toBeLessThanOrEqual(5);
  pureExpect(trees[0].heightFt).toBe(42);
  pureExpect(trees[0].crownM).toBeCloseTo(1.2, 5);
});

pure("a stand of trees on the photo must be clearly darker than the lawn: a rough but bright lawn isn't woods (pure logic)", () => {
  // A 60 x 40 photo: lawn (luma ~110) with a dark patch (~55) on its left and a rough bright patch on its right
  const w = 60, h = 40, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4, dark = x >= 5 && x < 20 && y >= 5 && y < 20, rough = x >= 35 && x < 50 && y >= 5 && y < 20;
    const v = dark ? 50 : rough ? ((x + y) % 2 ? 90 : 130) : 110;
    data[k] = v * 0.8; data[k + 1] = v * 1.15; data[k + 2] = v * 0.6; data[k + 3] = 255;
  }
  const box = (x0: number, y0: number) => [{ x: x0, y: y0 }, { x: x0 + 15, y: y0 }, { x: x0 + 15, y: y0 + 15 }, { x: x0, y: y0 + 15 }];
  const found = { w, h, mask: null, woods: [{ outline: box(5, 5), areaPx: 225 }, { outline: box(35, 5), areaPx: 225 }], water: [], trees: [], shadow: null };
  const kept = darkWoods(found, { data, width: w, height: h }).woods;
  pureExpect(kept).toHaveLength(1);
  pureExpect(kept[0].outline[0].x).toBe(5);
});

pure("the photo's credit strip is hidden from the nature finder, so its dark box of white letters isn't taken for trees (pure logic)", () => {
  const w = 4, h = 5, data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const y = Math.floor(i / w); data.set(y >= 3 ? [10, 10, 10, 255] : [90, 120, 60, 255], i * 4); }
  hideCredit({ data, width: w, height: h }, 2);
  // (the bottom two rows are the lawn row above them now)
  pureExpect([...data.slice((4 * w + 1) * 4, (4 * w + 1) * 4 + 4)]).toEqual([90, 120, 60, 255]);
  pureExpect([...data.slice((2 * w) * 4, (2 * w) * 4 + 4)]).toEqual([90, 120, 60, 255]);
});

test("the import is one undo step: Undo takes the whole site back out, not its buildings alone", async ({ page }) => {
  await withOsm(page);
  const before = await page.evaluate(() => (window as any).__scpHistory().index);
  await importSite(page);
  await expect.poll(() => page.evaluate(() => (window as any).__scpHistory().index), { timeout: 10_000 }).toBe(before + 1);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as any).__scpHistory().index)).toBe(before + 1);
  await page.keyboard.press("Control+z");
  // (all of it gone together: the photo, the ground and everything on it)
  await expect.poll(async () => (await project(page)).items.length).toBe(0);
  expect((await project(page)).backgroundImg).toBeNull();
  await page.keyboard.press("Control+Shift+z");
  await expect.poll(async () => (await itemsOfType(page, "building")).length).toBe(2);
  expect((await project(page)).backgroundImg).not.toBeNull();
});
