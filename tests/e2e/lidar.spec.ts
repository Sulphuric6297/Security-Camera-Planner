import { test as pure, expect as pureExpect } from "@playwright/test";
import { findBushes, groundOnGrid, grownTree, roofHeights } from "../../src/lib/lidar";
import { missedBySurvey, standingNear, summerFills } from "../../src/lib/summerTrees";
import { photoDateText, readPhotoRecord, seasonOf } from "../../src/lib/geo/photoDate";
import { readFileSync } from "fs";
import { createLazPerf } from "laz-perf";
import { test, expect, importSite, itemsOfType, project, siteReady, terrainRelief, withLidar, SITE, PHOTO_TREE, LIDAR_SURVEY } from "./fixtures";
import { getGeoBounds } from "../../src/lib/geo/core";
import { lidarTreeItems } from "../../src/lib/geo/detectSite";
import { claim, coveredAt, depthFor, findTrees, gather, gatherer, measureSite, readTile, siteBox, surveyYear, tilesFor, tilesOver, withoutWires, type LazReader, type LidarTree } from "../../src/lib/lidar";

const FT = 3.28084;
// The made-up survey's trees (tests/fixtures/lidar/make.py): meters east and north of the site's
// middle, height and crown radius (m), a conifer
const TREES = [[30, 20, 18, 4.5, 0], [-40, -10, 25, 2.6, 1], [60, -70, 22, 5, 0], ...[-60, -40, -20, 0, 20].map(x => [x, -40, 16, 3.5, 0])];
const W = 1200, H = 1000;
const ref = { ...getGeoBounds({ lat: SITE.lat, lon: SITE.lon, label: "" }, W, H), width: W, height: H };
const plan = (e: number, n: number) => ({ x: W / 2 + e * FT, y: H / 2 - n * FT });
const tile = () => new Uint8Array(readFileSync(new URL("../fixtures/lidar/ept-data/0-0-0-0.laz", import.meta.url)));

pure("trees from a LiDAR tile: each where it stands, as tall and wide as it is; which tiles to read; a survey's year (pure logic)", async () => {
  const lp = (await createLazPerf()) as unknown as LazReader;
  const pts = readTile(lp, tile(), ref, siteBox(ref));
  pureExpect(pts.n).toBeGreaterThan(50_000);
  const g = gatherer(W, H);
  gather(g, pts);
  pureExpect(g.classes.flatMap((n, c) => (n ? [c] : []))).toEqual([2, 5]);
  // (the survey covers the whole site)
  pureExpect(claim(g, 1).open).toBe(0);
  pureExpect(coveredAt(g, 10, 10)).toBe(true);
  pureExpect(coveredAt(g, W + 50, 10)).toBe(false);
  const m = measureSite(g);
  // (the survey keeps no date: a conifer only from a very narrow, pointed crown, and the made-up
  // ones are round-topped columns)
  pureExpect(m.leafOn).toBeNull();
  const trees = findTrees(m);
  pureExpect(trees).toHaveLength(TREES.length);
  for (const [e, n, h, r] of TREES) {
    const p = plan(e, n);
    const t = trees.reduce((a, b) => (Math.hypot(b[0] - p.x, b[1] - p.y) < Math.hypot(a[0] - p.x, a[1] - p.y) ? b : a));
    pureExpect(Math.hypot(t[0] - p.x, t[1] - p.y)).toBeLessThan(5);
    pureExpect(Math.abs(t[2] - h * FT)).toBeLessThan(2.5);
    pureExpect(Math.abs(t[3] - r * FT)).toBeLessThan(5);
    pureExpect(t[4]).toBe(0);
  }
  // Which tiles to read, how deep
  pureExpect(depthFor({ bounds: [0, 0, 0, 69934, 69934, 69934], span: 128, dataType: "laszip" })).toBe(9);
  const asked: string[] = [];
  const tiles = await tilesOver({ bounds: [0, 0, 0, 1024, 1024, 1024], span: 128, dataType: "laszip" }, [0, 0, 100, 100], 1, async key => {
    asked.push(key);
    return key === "0-0-0-0" ? { "0-0-0-0": 10, "1-0-0-0": -1, "1-1-1-0": 5 } : { "1-0-0-0": 7, "2-0-0-0": 3 };
  });
  pureExpect(tiles).toEqual([{ key: "0-0-0-0", points: 10 }, { key: "1-0-0-0", points: 7 }]);
  pureExpect(asked).toEqual(["0-0-0-0", "1-0-0-0"]);
  // (down only as deep as it takes for about half a meter between points)
  const deep = { bounds: [0, 0, 0, 400, 400, 400], span: 128, dataType: "laszip" };
  pureExpect(tilesFor(deep, [0, 0, 100, 100], [{ key: "0-0-0-0", points: 1e5 }, { key: "1-0-0-0", points: 2e5 }, { key: "2-0-0-0", points: 9e4 }, { key: "3-0-0-0", points: 3e4 }]).map(t => t.key)).toEqual(["0-0-0-0", "1-0-0-0"]);
  // A survey's year from its name (USGS's newer names carry a work code: A22 is 2022)
  pureExpect(surveyYear("USGS_LPC_XX_Example_2017_LAS_2019")).toBe(2019);
  pureExpect(surveyYear("KY_Western_1_A22")).toBe(2022);
  pureExpect(surveyYear("KY_FullState")).toBe(0);
});

pure("no trees on a roof; a power line's row of thin little crowns left out, a row of street trees kept (pure logic)", async () => {
  const lp = (await createLazPerf()) as unknown as LazReader;
  const g = gatherer(W, H);
  gather(g, readTile(lp, tile(), ref, siteBox(ref)));
  // A building outline over the tallest tree: it isn't a tree any more
  const p = plan(-40, -10), d = 20;
  const outline = [{ x: p.x - d, y: p.y - d }, { x: p.x + d, y: p.y - d }, { x: p.x + d, y: p.y + d }, { x: p.x - d, y: p.y + d }];
  const trees = findTrees(measureSite(g, { outlines: [outline] }));
  pureExpect(trees).toHaveLength(TREES.length - 1);
  pureExpect(trees.some(t => Math.hypot(t[0] - p.x, t[1] - p.y) < 20)).toBe(false);
  // Wires: four small, even, thinly hit crowns in a dead straight row
  const row: LidarTree[] = [0, 1, 2, 3].map(k => [100 + k * 30, 200, 30, 4, 0]);
  pureExpect(withoutWires(row, [0.3, 0.3, 0.3, 0.3])).toEqual([]);
  pureExpect(withoutWires(row, [2, 2, 2, 2])).toEqual(row);
});

pure("measured trees as plan items: real height and crown at any map scale, conifers as conifers (pure logic)", () => {
  const items = lidarTreeItems([[40, 30, 55, 12, 0], [100, 80, 70, 8, 1]], { x: 10, y: 20, width: 400, height: 280 }, 2);
  pureExpect(items.map(t => [t.x, t.y, t.height, t.radius, t.treeType, t.importSource])).toEqual([
    [90, 80, 110, 24, "deciduous", "lidar"],
    [210, 180, 140, 16, "conifer", "lidar"]
  ]);
});

/** The plan point of a spot meters east and north of the test site's middle (the made-up survey's
 * own way: web Mercator meters from there). */
const planOf = async (page: import("@playwright/test").Page, e: number, n: number) => {
  const geo = await page.evaluate(() => (window as any).__scpProject().planGeoRef);
  const R = 6378137, rad = Math.PI / 180, cos = Math.cos(SITE.lat * rad);
  const lon = SITE.lon + e / (R * cos) / rad;
  const y = R * Math.log(Math.tan(Math.PI / 4 + (SITE.lat * rad) / 2)) + n / cos;
  const lat = (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) / rad;
  return { x: geo.area.x + ((lon - geo.bounds.west) / (geo.bounds.east - geo.bounds.west)) * geo.area.width, y: geo.area.y + ((geo.bounds.north - lat) / (geo.bounds.north - geo.bounds.south)) * geo.area.height };
};

test("before it comes in, the Trees switch says they'll be measured from the air, and when that survey was", async ({ page }) => {
  await withLidar(page);
  await page.locator('nav[aria-label="Steps"] button').first().click();
  await page.getByLabel("Search address").fill("123 Main St Fra");
  await page.getByRole("button", { name: /123 Main St/ }).click();
  await expect(page.getByTestId("bring-trees")).toContainText("measured from the air · 2021 survey");
});

test("the measured trees as the survey found them, with Grow to today switched off", async ({ page }) => {
  await withLidar(page);
  await page.locator('nav[aria-label="Steps"] button').first().click();
  await page.getByLabel("Search address").fill("123 Main St Fra");
  await page.getByRole("button", { name: /123 Main St/ }).click();
  await expect(page.getByTestId("bring-trees")).toContainText("2021 survey");
  await page.getByTestId("import-more").locator("summary").click();
  await page.getByLabel("Grow the measured trees to today").uncheck();
  // (and their crowns a fifth fuller: the measured trees' settings)
  await page.getByRole("radiogroup", { name: "Measured crowns" }).getByRole("radio", { name: "Fuller" }).click();
  await page.getByTestId("import-site").click();
  const summary = await siteReady(page);
  expect(summary).toMatch(/Placed \d+ trees measured from the air \(USGS LiDAR 2021\)\./);
  const trees = await itemsOfType(page, "tree");
  const inSite = TREES.filter(([e, n]) => Math.abs(e * FT) < 200 && Math.abs(n * FT) < 140);
  const tallest = Math.max(...inSite.map(([, , h]) => h * FT));
  expect(Math.abs(Math.max(...trees.map(t => t.height)) - tallest)).toBeLessThan(3);
  const widest = Math.max(...inSite.filter(([e, n]) => !(e === 30 && n === 20)).map(([, , , r]) => r * FT));
  expect(Math.abs(Math.max(...trees.map(t => t.radius)) - widest * 1.2)).toBeLessThan(6);
});

test("import brings in the trees measured from the air at their real height, in place of the photo's; re-import replaces them", async ({ page }) => {
  test.setTimeout(180_000); // two full imports
  await withLidar(page);
  const summary = await importSite(page);
  // (grown by the years since the made-up 2021 survey, as they will have)
  const years = new Date().getFullYear() - 2021;
  expect(summary).toMatch(new RegExp(`Placed \\d+ trees measured from the air \\(USGS LiDAR 2021, grown ${years} years? since\\)\\.`));
  // The survey covers the whole site: its own bare earth is the terrain (the made-up survey rises
  // 0.02 m a meter eastward: about 8 ft across the 400 ft site)
  await expect(page.getByTestId("step-panel")).toContainText("bare earth (about a yard apart)");
  const relief = await terrainRelief(page);
  expect(relief).toBeGreaterThan(7);
  expect(relief).toBeLessThan(9);
  expect(summary).not.toContain("found on the photo");
  const trees = await itemsOfType(page, "tree");
  // The survey's 7 trees inside the 400 x 280 ft site, each where it stands, as tall and as wide as
  // it is now, grown since the survey (one half under the neighbor's roof outline: its crown is cut
  // there, its height isn't)
  const inSite = TREES.filter(([e, n]) => Math.abs(e * FT) < 200 && Math.abs(n * FT) < 140);
  expect(trees).toHaveLength(inSite.length);
  expect(trees.every(t => t.importSource === "lidar" && t.treeType === "deciduous")).toBe(true);
  for (const [e, n, h, r] of inSite) {
    const at = await planOf(page, e, n);
    const t = trees.reduce((a, b) => (Math.hypot(b.x - at.x, b.y - at.y) < Math.hypot(a.x - at.x, a.y - at.y) ? b : a));
    const underRoof = e === 30 && n === 20;
    expect(Math.hypot(t.x - at.x, t.y - at.y)).toBeLessThan(underRoof ? 10 : 5);
    const [, , gh, gr] = grownTree([0, 0, h * FT, r * FT, 0], years);
    expect(Math.abs(t.height - gh)).toBeLessThan(4);
    if (!underRoof) expect(Math.abs(t.radius - gr)).toBeLessThan(6);
  }
  // (the photo's tree, where the survey has no tree, is gone: the survey covers the whole site)
  const photo = await page.evaluate(({ lat, lon }) => {
    const geo = (window as any).__scpProject().planGeoRef;
    return { x: geo.area.x + ((lon - geo.bounds.west) / (geo.bounds.east - geo.bounds.west)) * geo.area.width, y: geo.area.y + ((geo.bounds.north - lat) / (geo.bounds.north - geo.bounds.south)) * geo.area.height };
  }, PHOTO_TREE);
  expect(trees.some(t => Math.hypot(t.x - photo.x, t.y - photo.y) < 10)).toBe(false);
  // Where the trees came from is on the Site step
  await expect(page.getByTestId("step-panel")).toContainText("Trees: measured from the air (USGS LiDAR 2021)");

  // A tree placed by hand stays; a re-import replaces the measured ones (none twice)
  await page.evaluate(() => {
    const s = (window as any).__scpProject();
    s.setField("items", [...s.items, { id: "my-tree", type: "tree", x: 20, y: 20, rotation: 0, radius: 10, height: 20, color: "#2f7d32" }]);
  });
  await importSite(page);
  const again = await itemsOfType(page, "tree");
  expect(again.filter(t => t.importSource === "lidar")).toHaveLength(trees.length);
  expect(again.some(t => t.id === "my-tree")).toBe(true);
});

test("where no survey covers the site, the trees come from the photo", async ({ page }) => {
  const summary = await importSite(page);
  expect(summary).toMatch(/Placed 1 tree found on the photo/);
  expect(summary).not.toContain("measured from the air");
  const trees = await itemsOfType(page, "tree");
  expect(trees.map(t => t.importSource)).toEqual(["photo"]);
  expect((await project(page)).items.some(i => i.importSource === "lidar")).toBe(false);
});

test("a survey that can't be read leaves the photo's trees", async ({ page }) => {
  // Listed over the site, but its files aren't there
  await page.route(/lidar-index\.json$/, route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ base: "https://s3-us-west-2.amazonaws.com/usgs-lidar-public/", surveys: [[LIDAR_SURVEY, SITE.lon - 0.05, SITE.lat - 0.05, SITE.lon + 0.05, SITE.lat + 0.05, 2021, 1]] }) })
  );
  await page.route(/usgs-lidar-public/, route => route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" }));
  const summary = await importSite(page);
  expect(summary).toMatch(/Placed 1 tree found on the photo/);
  expect((await itemsOfType(page, "tree")).map(t => t.importSource)).toEqual(["photo"]);
});

pure.describe("bushes, buildings' heights and the ground, measured (pure logic)", () => {
  // A 40 x 40 ft patch at a foot a cell: flat ground, a flat-roofed shed 20 ft tall, a 4 ft bush
  const nx = 40, ny = 40, cell = 1, n = nx * ny;
  const grid = () => ({ nx, ny, cell, ground: new Float32Array(n), canopy: new Float32Array(n), shrub: new Uint8Array(n), nUp: new Uint8Array(n), nMulti: new Uint8Array(n), sorted: false, surface: new Float32Array(20 * 20).fill(-Infinity), snx: 20, sny: 20 });

  pure("a clump of low growth the laser partly went through is a bush; a solid block isn't", () => {
    const m = grid();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (Math.hypot(i - 10, j - 10) <= 4) { const c = j * nx + i; m.shrub[c] = 40; m.nUp[c] = 10; m.nMulti[c] = 5; }
    const bushes = findBushes(m);
    pureExpect(bushes).toHaveLength(1);
    const [x, y, h, r] = bushes[0];
    pureExpect(Math.abs(x - 10.5)).toBeLessThan(0.6);
    pureExpect(Math.abs(y - 10.5)).toBeLessThan(0.6);
    pureExpect(h).toBe(4);
    pureExpect(r).toBeGreaterThan(2);
    // (the laser didn't get through it: a car or a stack of something, not a bush)
    for (let c = 0; c < n; c++) m.nMulti[c] = 0;
    pureExpect(findBushes(m)).toHaveLength(0);
  });

  pure("a building's walls are as tall as its roof's returns over the ground; no building there, no height", () => {
    const m = grid();
    for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) if (i >= 5 && i < 15 && j >= 5 && j < 15) m.surface[j * 20 + i] = 20;
    const shed = [{ x: 10, y: 10 }, { x: 30, y: 10 }, { x: 30, y: 30 }, { x: 10, y: 30 }];
    pureExpect(roofHeights(m, shed)).toEqual({ eaves: 20, ridge: 20, flat: true });
    pureExpect(roofHeights(m, [{ x: 31, y: 31 }, { x: 39, y: 31 }, { x: 39, y: 39 }, { x: 31, y: 39 }])).toBeNull();
  });

  pure("the survey's bare earth on the terrain grid, as feet over its lowest point", () => {
    const m = grid();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) m.ground[j * nx + i] = 100 + i * 0.1;
    const g = groundOnGrid(m, 40, 40, 10);
    pureExpect(Math.round(g.max - g.min)).toBe(4);
    pureExpect(g.heights["0,0"]).toBeUndefined(); // (the lowest point: zero)
    pureExpect(g.heights["30,0"]).toBeCloseTo(3, 0);
  });
});

pure.describe("trees a bare survey missed, from the summer photo; the photo's date (pure logic)", () => {
  pure("a photo tree is kept where the survey saw limbs but no crown, and not where it measured one or saw nothing", () => {
    // A 100 x 100 ft canopy, 2 ft a cell: bare limbs 10 ft high round (30, 30), a measured tree at (70, 70)
    const nx = 50, ny = 50, values = new Float32Array(nx * ny);
    for (let j = 12; j <= 18; j++) for (let i = 12; i <= 18; i++) values[j * nx + i] = 10;
    for (let j = 32; j <= 38; j++) for (let i = 32; i <= 38; i++) values[j * nx + i] = 30;
    const canopy = { nx, ny, cell: 2, values };
    const measured: LidarTree[] = [[70, 70, 30, 10, 0]];
    const photo = [{ id: "limbs", x: 31, y: 29, r: 8 }, { id: "measured", x: 72, y: 69, r: 9 }, { id: "lawn", x: 10, y: 90, r: 6 }];
    pureExpect(missedBySurvey(photo, measured, canopy).map(t => t.id)).toEqual(["limbs"]);
    pureExpect(standingNear(canopy, 31, 29)).toBe(10);
    // No canopy (an older survey's result): none kept
    pureExpect(missedBySurvey(photo, measured, undefined)).toEqual([]);
    // Only when the survey wasn't flown in leaf and the photo wasn't taken bare
    pureExpect(summerFills(false, "leaf-on")).toBe(true);
    pureExpect(summerFills(null, undefined)).toBe(true);
    pureExpect(summerFills(true, "leaf-on")).toBe(false);
    pureExpect(summerFills(false, "leaf-off")).toBe(false);
  });

  pure("the photo's date, season and sensor from Esri's record", () => {
    pureExpect(seasonOf("2023-06-14", 40)).toBe("leaf-on");
    pureExpect(seasonOf("2023-01-14", 40)).toBe("leaf-off");
    pureExpect(seasonOf("2023-10-02", 40)).toBe("mixed");
    pureExpect(seasonOf("2023-01-14", -35)).toBe("leaf-on");
    pureExpect(seasonOf("2023-01-14", 10)).toBe("leaf-on");
    const sat = readPhotoRecord([{ SRC_DATE: "20230614", SRC_RES: 0.3, SRC_DESC: "WV03" }], 40)!;
    pureExpect(sat).toEqual({ date: "2023-06-14", season: "leaf-on", kind: "satellite", metersPerPx: 0.3 });
    pureExpect(photoDateText(sat)).toBe("June 2023");
    const plane = readPhotoRecord([{ SRC_DATE: "20221120", SRC_RES: 0.15, SRC_DESC: "Aerial" }, { SRC_DATE: "20230510", SRC_RES: 0.15, SRC_DESC: "Aerial" }], 40)!;
    pureExpect(plane.kind).toBe("aerial");
    pureExpect(plane.season).toBe("mixed");
    pureExpect(photoDateText(plane)).toBe("November 2022 to May 2023");
    pureExpect(readPhotoRecord([{ SRC_DATE: "", SRC_RES: 0 }], 40)).toBeNull();
  });
});
