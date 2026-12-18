import { test as base, expect, Page } from "@playwright/test";
import { encode } from "fast-png";
import { readFileSync } from "fs";

// ---------------------------------------------------------------------------------------------
// Offline stubs for every external service the app uses, so tests are fast and deterministic.
// ---------------------------------------------------------------------------------------------

export const SITE = { lat: 40.0, lon: -100.0, label: "123 Main St, Springfield, 00000" };

const cors = { "access-control-allow-origin": "*" };
const json = (body: unknown) => ({ status: 200, headers: { "content-type": "application/json", ...cors }, body: JSON.stringify(body) });
const png = (bytes: Uint8Array) => ({ status: 200, headers: { "content-type": "image/png", ...cors }, body: Buffer.from(bytes) });

/** Terrarium elevation tile: a gentle real-world-like slope (~600 m, rising east). */
const terrariumTile = (z: number, x: number) => {
  const size = 256;
  const data = new Uint8Array(size * size * 3);
  const metersPerPx = 40075016 / Math.pow(2, z) / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const globalX = (x * size + px) * metersPerPx;
      const meters = 600 + ((globalX % 2000) / 2000) * 25; // ≤ 25 m over 2 km
      const v = meters + 32768;
      const i = (py * size + px) * 3;
      data[i] = Math.floor(v / 256);
      data[i + 1] = Math.floor(v % 256);
      data[i + 2] = Math.floor((v % 1) * 256);
    }
  }
  return encode({ width: size, height: size, data, channels: 3, depth: 8 });
};

// Where the stub buildings really are on the "photo". The OSM house is mapped exactly; the
// AI-detected footprint is deliberately 4 m west and 3 m north of its roof, like real data can be,
// so tests can check that import lines it up with the photo.
export const DETECTED_OFFSET_M = { east: -4, north: 3 };
const M_PER_DEG = 111320;
export const DETECTED_CENTER = { lat: SITE.lat + 0.00025, lon: SITE.lon + 0.0003 };
// The house's roof on the photo is L-shaped (its south-east corner is a patio), though the map data
// has it as a plain square, so import has to take the shape from the photo.
export const ROOFS = [
  { lat: SITE.lat, lon: SITE.lon, d: 0.00008, color: [70, 72, 78], notch: true },
  {
    lat: DETECTED_CENTER.lat - DETECTED_OFFSET_M.north / M_PER_DEG,
    lon: DETECTED_CENTER.lon - DETECTED_OFFSET_M.east / (M_PER_DEG * Math.cos((SITE.lat * Math.PI) / 180)),
    d: 0.00004,
    color: [150, 92, 64]
  }
];

// A tree crown on the lawn and a red car parked on a driveway, for "place trees and cars from the photo".
export const PHOTO_TREE = { lat: SITE.lat - 0.00018, lon: SITE.lon - 0.00025, radiusM: 4 };
export const PHOTO_CAR = { lat: SITE.lat - 0.00022, lon: SITE.lon + 0.00022, lengthM: 4.6, widthM: 1.9, drivewayM: 13 };

/** Imagery tile: textured grass with the stub buildings' roofs (and their shadows) drawn where they really are. */
const imageryTile = (z: number, tx: number, ty: number) => {
  const size = 256;
  const world = size * Math.pow(2, z);
  const data = new Uint8Array(size * size * 4);
  const shadowDeg = 1.2 / M_PER_DEG;
  for (let py = 0; py < size; py++) {
    const gy = ty * size + py;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * gy) / world))) * 180) / Math.PI;
    for (let px = 0; px < size; px++) {
      const gx = tx * size + px;
      const lon = (gx / world) * 360 - 180;
      // deterministic grass texture
      const h = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
      const n = (h - Math.floor(h) - 0.5) * 30;
      let col = [80 + n, 120 + n, 60 + n * 0.5];
      const cosLat = Math.cos((SITE.lat * Math.PI) / 180);
      const eastM = (lon - SITE.lon) * M_PER_DEG * cosLat;
      const northM = (lat - SITE.lat) * M_PER_DEG;
      // Tree crown: darker, lumpy leaf clusters (~0.5 m)
      const treeE = eastM - (PHOTO_TREE.lon - SITE.lon) * M_PER_DEG * cosLat;
      const treeN = northM - (PHOTO_TREE.lat - SITE.lat) * M_PER_DEG;
      if (Math.hypot(treeE, treeN) < PHOTO_TREE.radiusM) {
        const c = Math.sin(Math.floor(treeE / 0.5) * 91.7 + Math.floor(treeN / 0.5) * 47.3) * 9631.7;
        const leaf = (c - Math.floor(c) - 0.5) * 60;
        col = [40 + leaf * 0.6, 75 + leaf, 32 + leaf * 0.4];
      }
      // Driveway with a parked car (long side east-west)
      const carE = eastM - (PHOTO_CAR.lon - SITE.lon) * M_PER_DEG * cosLat;
      const carN = northM - (PHOTO_CAR.lat - SITE.lat) * M_PER_DEG;
      if (Math.abs(carE) < PHOTO_CAR.drivewayM / 2 && Math.abs(carN) < PHOTO_CAR.drivewayM / 2) col = [95 + n * 0.2, 95 + n * 0.2, 98 + n * 0.2];
      if (Math.abs(carE) < PHOTO_CAR.lengthM / 2 && Math.abs(carN) < PHOTO_CAR.widthM / 2) col = [180, 30, 35];
      for (const r of ROOFS) {
        // same shape as the stub footprints (square() offsets lat and lon equally), less the notch
        const roofAt = (la: number, lo: number) =>
          Math.abs(la - r.lat) <= r.d && Math.abs(lo - r.lon) <= r.d &&
          !("notch" in r && la - r.lat < -r.d / 3 && lo - r.lon > r.d / 3);
        const inRoof = roofAt(lat, lon);
        const inShadow = !inRoof && roofAt(lat + shadowDeg, lon - shadowDeg);
        if (inShadow) col = col.map(v => v * 0.45);
        if (inRoof) col = r.color.map(v => v * (lat > r.lat ? 1.12 : 0.88) + n * 0.3);
      }
      const i = (py * size + px) * 4;
      data[i] = col[0];
      data[i + 1] = col[1];
      data[i + 2] = col[2];
      data[i + 3] = 255;
    }
  }
  return encode({ width: size, height: size, data, channels: 4, depth: 8 });
};
const tileCache = new Map<string, Uint8Array>();
const cached = (key: string, make: () => Uint8Array) => {
  if (!tileCache.has(key)) tileCache.set(key, make());
  return tileCache.get(key)!;
};

const square = (lat: number, lon: number, d: number) =>
  [[lat - d, lon - d], [lat - d, lon + d], [lat + d, lon + d], [lat + d, lon - d], [lat - d, lon - d]];

export async function stubNetwork(page: Page) {
  // Anything not explicitly stubbed must not hit the internet.
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, route => route.abort());

  await page.route(/elevation-tiles-prod\/terrarium\/(\d+)\/(\d+)\/(\d+)\.png/, route => {
    const [, z, x] = route.request().url().match(/terrarium\/(\d+)\/(\d+)\/(\d+)/)!.map(Number);
    route.fulfill(png(cached(`t${z}/${x}`, () => terrariumTile(z, x))));
  });
  await page.route(/arcgisonline\.com\/.*\/tile\/(\d+)\/(\d+)\/(\d+)/, route => {
    const [z, y, x] = route.request().url().match(/tile\/(\d+)\/(\d+)\/(\d+)/)!.slice(1).map(Number);
    route.fulfill(png(cached(`i${z}/${x}/${y}`, () => imageryTile(z, x, y))));
  });
  await page.route(/tile\.openstreetmap\.org\/(\d+)\/(\d+)\/(\d+)/, route => {
    const [z, x, y] = route.request().url().match(/org\/(\d+)\/(\d+)\/(\d+)/)!.slice(1).map(Number);
    route.fulfill(png(cached(`i${z}/${x}/${y}`, () => imageryTile(z, x, y))));
  });
  await page.route(/\/tilemap\//, route => route.fulfill(json({ adjusted: false, data: [0] })));
  // Esri's record of its photo: taken in June 2023 by a satellite (made-up, the same everywhere)
  await page.route(/metadata\.maptiles\.arcgis\.com\/arcgis\/rest\/services\?/, route => route.fulfill(json({ services: [{ name: "World_Imagery_Metadata_2024_r1" }, { name: "World_Imagery_Metadata_2025_r1" }] })));
  await page.route(/World_Imagery_Metadata_2025_r1\/MapServer\/\d+\/query/, route =>
    route.fulfill(json({ features: [{ attributes: { SRC_DATE: "20230614", SRC_RES: 0.3, SRC_DESC: "WV03" } }] }))
  );
  // No LiDAR survey over the test site unless a test asks for one (withLidar).
  await page.route(/lidar-index\.json$/, route => route.fulfill(json({ base: "", surveys: [] })));
  // Statewide ortho + USGS: simulate "unavailable" so the fallbacks are exercised.
  await page.route(/nconemap\.gov|gis\.nc\.gov|elevation\.nationalmap\.gov/, route => route.abort());

  await page.route(/GeocodeServer\/suggest/, route =>
    route.fulfill(json({ suggestions: [{ text: `${SITE.label}, USA`, magicKey: "k1", isCollection: false }] }))
  );
  await page.route(/GeocodeServer\/findAddressCandidates/, route =>
    route.fulfill(json({ candidates: [{ address: SITE.label, score: 100, location: { x: SITE.lon, y: SITE.lat } }] }))
  );
  await page.route(/census\.gov|photon\.komoot|nominatim/, route => route.abort());

  // Buildings: one mapped in OpenStreetMap, two AI-detected (one duplicates the mapped one).
  await page.route(/overpass/, route =>
    route.fulfill(json({
      elements: [{
        type: "way",
        tags: { building: "house", "building:levels": "2", "addr:housenumber": "123" },
        geometry: square(SITE.lat, SITE.lon, 0.00008).map(([lat, lon]) => ({ lat, lon }))
      }]
    }))
  );
  await page.route(/USA_Structures_View/, route =>
    route.fulfill(json({
      type: "FeatureCollection",
      features: [
        { type: "Feature", properties: { HEIGHT: 7 }, geometry: { type: "Polygon", coordinates: [square(SITE.lat, SITE.lon, 0.00008).map(([a, b]) => [b, a])] } },
        { type: "Feature", properties: { HEIGHT: 3.5 }, geometry: { type: "Polygon", coordinates: [square(SITE.lat + 0.00025, SITE.lon + 0.0003, 0.00004).map(([a, b]) => [b, a])] } }
      ]
    }))
  );
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

export type ProjectSnapshot = {
  items: any[];
  terrainHeights: Record<string, number>;
  backgroundImg: string | null;
  canvasSize: { width: number; height: number };
  projectName: string;
  exportList: any[];
};

/** Live project data from the app's store. */
export const project = (page: Page): Promise<ProjectSnapshot> =>
  page.evaluate(() => {
    const s = (window as any).__scpProject();
    return {
      items: s.items,
      terrainHeights: s.terrainHeights,
      backgroundImg: s.backgroundImg ? `${s.backgroundImg.slice(0, 30)}…` : null,
      canvasSize: s.canvasSize,
      projectName: s.projectName,
      exportList: s.exportList
    };
  });

export const itemsOfType = async (page: Page, type: string) => (await project(page)).items.filter(i => i.type === type);

/** What the autosave has written so far (null before it first saves): the number of each kind of
 * item and of terrain heights. Wait on this before a reload: on a slow computer an import's last
 * pieces keep putting the autosave off, so a fixed wait can reload before the plan is written. */
export const savedPlan = (page: Page) => page.evaluate(() => new Promise<{ types: Record<string, number>; terrainKeys: number } | null>(resolve => {
  const req = indexedDB.open("security-camera-planner", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("kv");
  req.onerror = () => resolve(null);
  req.onsuccess = () => {
    const get = req.result.transaction("kv", "readonly").objectStore("kv").get("current-project");
    get.onerror = () => resolve(null);
    get.onsuccess = () => {
      const d = get.result;
      if (!d) return resolve(null);
      const types: Record<string, number> = {};
      for (const i of d.items ?? []) types[i.type] = (types[i.type] ?? 0) + 1;
      resolve({ types, terrainKeys: Object.keys(d.terrainHeights ?? {}).length });
    };
  };
}));

export const terrainRelief = async (page: Page) => {
  const values = Object.values((await project(page)).terrainHeights) as number[];
  if (!values.length) return 0;
  return Math.max(0, ...values) - Math.min(0, ...values);
};

/** Click on the plan at a fraction of the visible plan area (0..1, 0..1). */
export async function planPoint(page: Page, fx: number, fy: number) {
  const box = (await page.getByTestId("plan").boundingBox())!;
  return { x: box.x + box.width * fx, y: box.y + box.height * fy };
}

/** Where a plan point (on the ground) is on screen. */
export const screenOf = (page: Page, x: number, y: number, lift = 0) =>
  page.evaluate(([x, y, lift]) => (window as any).__scpView.toClient(x, y, lift), [x, y, lift] as const) as Promise<{ x: number; y: number }>;

/** Plan point under a screen point (null off the ground). */
export const planAt = (page: Page, x: number, y: number) =>
  page.evaluate(([x, y]) => (window as any).__scpView.toPlan(x, y), [x, y] as const) as Promise<{ x: number; y: number } | null>;

/** An item's box on screen (page coordinates). */
export async function itemBox(page: Page, id: string) {
  const b = await page.evaluate(id => {
    const v = (window as any).__scpView;
    const r = v.screenBox(id);
    const c = document.querySelector('[data-testid="plan"]')!.getBoundingClientRect();
    return r ? { x: r.x + c.left, y: r.y + c.top, width: r.width, height: r.height } : null;
  }, id);
  if (!b) throw new Error(`item ${id} is not on screen`);
  return b;
}

/** On-screen pixels per foot at the middle of the view (measured, not from the scale bar). */
export const measuredPxPerFt = (page: Page) =>
  page.evaluate(() => {
    const v = (window as any).__scpView;
    const r = document.querySelector('[data-testid="plan"]')!.getBoundingClientRect();
    const mid = v.toPlan(r.left + r.width / 2, r.top + r.height / 2);
    const a = v.toClient(mid.x - 50, mid.y);
    const b = v.toClient(mid.x + 50, mid.y);
    const upf = (window as any).__scpProject().planGeoRef?.unitsPerFoot ?? 1;
    return Math.hypot(b.x - a.x, b.y - a.y) / (100 / upf);
  });

/** Center of a selection handle (e.g. "aim", "corner", "mid", "height", "rotate"). */
export async function handleCenter(page: Page, kind: string, index = 0) {
  const h = page.locator(`[data-handle="${kind}"]`).nth(index);
  await expect(h).toBeVisible();
  // Wait until it has settled (the view redraws on the next frame after an edit).
  let last = { x: NaN, y: NaN };
  for (let i = 0; i < 20; i++) {
    const b = (await h.boundingBox())!;
    const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    if (Math.hypot(p.x - last.x, p.y - last.y) < 0.5) return p;
    last = p;
    await page.waitForTimeout(60);
  }
  return last;
}

/** Drag from a point to another in small steps. */
export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 8) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

export async function placeWithKey(page: Page, key: string, fx: number, fy: number) {
  await page.keyboard.press(key);
  const p = await planPoint(page, fx, fy);
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(150);
}

/** Runs the whole Import Site flow against the stubs; returns the success message. */
/** A LiDAR survey over the test site: a made-up one (tests/fixtures/lidar, see make.py: gently
 * sloping ground and a few trees of known height and crown), listed in the app's index of surveys
 * and served from where USGS keeps them on AWS. */
export const LIDAR_SURVEY = "XX_TestCounty_2021";
/** A made-up neighborhood mapped round the test site (meters east and north of it, roughly): the road
 * out front with its sidewalk, the driveway up to the house, a board fence along the back, a hedge
 * down the west side, a pond, a parking lot, a mapped tree, a little wood and a street light. */
export const OSM_SCENE = {
  roadLat: SITE.lat - 0.00033,
  sidewalkLat: SITE.lat - 0.00026,
  drivewayLon: SITE.lon + 0.00022,
  fenceLat: SITE.lat + 0.00032,
  hedgeLon: SITE.lon - 0.0006,
  pond: { lat: SITE.lat + 0.0002, lon: SITE.lon + 0.0005, d: 0.00006 },
  lot: { lat: SITE.lat + 0.0002, lon: SITE.lon - 0.0004, d: 0.00005 },
  tree: { lat: SITE.lat + 0.0001, lon: SITE.lon - 0.0002 },
  woods: { lat: SITE.lat - 0.00005, lon: SITE.lon + 0.00058, d: 0.0001 }
};
const osmScene = () => {
  const S = OSM_SCENE, g = (pts: number[][]) => pts.map(([lat, lon]) => ({ lat, lon }));
  const way = (tags: Record<string, string>, pts: number[][]) => ({ type: "way", tags, geometry: g(pts) });
  return {
    elements: [
      way({ highway: "residential", lanes: "2", name: "Main Street" }, [[S.roadLat, SITE.lon - 0.0009], [S.roadLat, SITE.lon + 0.0009]]),
      way({ highway: "footway", footway: "sidewalk" }, [[S.sidewalkLat, SITE.lon - 0.0009], [S.sidewalkLat, SITE.lon + 0.0009]]),
      // (a crossing: drawn as part of the road, not brought in)
      way({ highway: "footway", footway: "crossing" }, [[S.sidewalkLat, SITE.lon - 0.0003], [S.roadLat - 0.0001, SITE.lon - 0.0003]]),
      way({ highway: "service", service: "driveway" }, [[S.roadLat, S.drivewayLon], [SITE.lat - 0.00012, S.drivewayLon]]),
      way({ barrier: "fence", fence_type: "wood", height: "1.8" }, [[S.fenceLat, SITE.lon - 0.0005], [S.fenceLat, SITE.lon + 0.0001]]),
      way({ barrier: "hedge" }, [[SITE.lat - 0.0002, S.hedgeLon], [SITE.lat + 0.0003, S.hedgeLon]]),
      way({ natural: "water" }, square(S.pond.lat, S.pond.lon, S.pond.d)),
      way({ amenity: "parking", surface: "asphalt" }, square(S.lot.lat, S.lot.lon, S.lot.d)),
      way({ natural: "wood" }, square(S.woods.lat, S.woods.lon, S.woods.d)),
      { type: "node", lat: S.tree.lat, lon: S.tree.lon, tags: { natural: "tree", height: "12", leaf_type: "broadleaved" } },
      { type: "node", lat: S.roadLat + 0.00004, lon: SITE.lon - 0.0001, tags: { highway: "street_lamp" } }
    ]
  };
};

/** A tiny Mapbox Vector Tile written by hand (GlideLine's test's writer): layers of features, each
 * its tags (key, value index pairs), type (2 line, 3 polygon) and geometry commands. */
export const mvtTile = (layers: { name: string; keys: string[]; values: string[]; feats: { tags: number[]; type: number; geom: number[] }[] }[]) => {
  const varint = (n: number) => { const out: number[] = []; while (n >= 0x80) { out.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); } out.push(n); return out; };
  const field = (num: number, type: number, body: number[]) => [...varint(num * 8 + type), ...(type === 2 ? varint(body.length) : []), ...body];
  const str = (t: string) => [...new TextEncoder().encode(t)];
  const packed = (nums: number[]) => nums.flatMap(varint);
  return new Uint8Array(layers.flatMap(l => field(3, 2, [
    ...field(1, 2, str(l.name)),
    ...l.feats.flatMap(f => field(2, 2, [...field(2, 2, packed(f.tags)), ...field(3, 0, varint(f.type)), ...field(4, 2, packed(f.geom))])),
    ...l.keys.flatMap(k => field(3, 2, str(k))),
    ...l.values.flatMap(v => field(4, 2, field(1, 2, str(v)))),
    ...field(5, 0, varint(4096))
  ])));
};
/** Geometry commands for a tile: [command (1 move, 2 line), points] in tile units (0..4096). */
export const mvtGeom = (cmds: [number, [number, number][]][]) => {
  const zz = (n: number) => (n < 0 ? -n * 2 - 1 : n * 2);
  const out: number[] = [];
  let x = 0, y = 0;
  for (const [cmd, pts] of cmds) {
    out.push((pts.length << 3) | cmd);
    for (const [px, py] of pts) { out.push(zz(px - x), zz(py - y)); x = px; y = py; }
  }
  return out;
};

/** Every Overpass server busy: what's mapped comes from OpenFreeMap's tiles, here one with a road
 * across it 120 ft south of the test site's middle. */
export async function withTilesOnly(page: Page) {
  await page.route(/overpass/, route => (/highway/.test(decodeURIComponent(route.request().postData() ?? "")) ? route.abort() : route.fallback()));
  const n = 2 ** 14, tx = ((SITE.lon + 180) / 360) * n, lr = (SITE.lat * Math.PI) / 180;
  const tyF = ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * n;
  // (120 ft south, in tile units: a tile is 2,446 m across at zoom 14 on the equator, times cos(lat))
  const tileM = (40075016.686 / n) * Math.cos(lr), y = Math.round((tyF - Math.floor(tyF)) * 4096 + (120 / 3.28084 / tileM) * 4096);
  const tile = mvtTile([{ name: "transportation", keys: ["class", "name"], values: ["minor", "Tile Road"], feats: [{ tags: [0, 0, 1, 1], type: 2, geom: mvtGeom([[1, [[0, y]]], [2, [[4096, y]]]]) }] }]);
  await page.route(/tiles\.openfreemap\.org\/planet$/, route => route.fulfill(json({ tiles: ["https://tiles.openfreemap.org/planet/t/{z}/{x}/{y}.pbf"] })));
  await page.route(/tiles\.openfreemap\.org\/planet\/t\/14\/(\d+)\/(\d+)\.pbf/, route => {
    const [, x, ty] = route.request().url().match(/\/14\/(\d+)\/(\d+)\.pbf/)!.map(Number);
    if (x !== Math.floor(tx) || ty !== Math.floor(tyF)) return route.fulfill({ status: 204, headers: cors, body: "" });
    return route.fulfill({ status: 200, headers: { "content-type": "application/x-protobuf", ...cors }, body: Buffer.from(tile) });
  });
}

/** An oval pond on the made-up federal aerial photo (its middle and half-widths, meters east and
 * north of the site's middle). */
export const NAIP_POND = { east: 40, north: 22, re: 11, rn: 8 } as const;

/** The federal aerial photo service (NAIP) over the test site: taken in July 2024, 60 cm a pixel,
 * with its near-infrared band. Its pictures are lawn with a pond (NAIP_POND): dark blue in color,
 * and dark in the infrared, where the lawn is bright. Made up, the same anywhere. */
export async function withNaip(page: Page) {
  const naip = /imagery\.nationalmap\.gov\/arcgis\/rest\/services\/USGSNAIPPlus\/ImageServer/;
  await page.route(new RegExp(naip.source + "\\/getSamples"), route =>
    route.fulfill(json({ samples: [1, 2, 3, 4, 5].map(k => ({ rasterId: k, value: "90 120 70 200", attributes: { acquisition_date: Date.UTC(2024, 6, 10), resolution_value: 0.6, resolution_units: "Meters", Name: "m_test_20240710", Year: 2024 } })) }))
  );
  await page.route(new RegExp(naip.source + "\\/exportImage"), route => {
    const q = new URL(route.request().url()).searchParams;
    const [x0, y0, x1, y1] = q.get("bbox")!.split(",").map(Number);
    const [w, h] = q.get("size")!.split(",").map(Number);
    const nirBand = q.get("bandIds") === "3";
    const R = 6378137, cosLat = Math.cos((SITE.lat * Math.PI) / 180);
    const data = new Uint8Array(w * h * 4);
    for (let py = 0; py < h; py++) {
      const my = y1 - ((py + 0.5) / h) * (y1 - y0);
      const lat = (Math.atan(Math.sinh(my / R)) * 180) / Math.PI;
      for (let px = 0; px < w; px++) {
        const lon = ((x0 + ((px + 0.5) / w) * (x1 - x0)) / R) * (180 / Math.PI);
        const e = (lon - SITE.lon) * M_PER_DEG * cosLat, nn = (lat - SITE.lat) * M_PER_DEG;
        const pond = ((e - NAIP_POND.east) / NAIP_POND.re) ** 2 + ((nn - NAIP_POND.north) / NAIP_POND.rn) ** 2 < 1;
        const t = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453, n = (t - Math.floor(t) - 0.5) * 20;
        const col = nirBand ? (pond ? [25, 25, 25] : [190 + n, 190 + n, 190 + n]) : pond ? [30, 55, 85] : [85 + n, 125 + n, 62 + n * 0.5];
        const i = (py * w + px) * 4;
        data[i] = col[0]; data[i + 1] = col[1]; data[i + 2] = col[2]; data[i + 3] = 255;
      }
    }
    route.fulfill(png(encode({ width: w, height: h, data, channels: 4, depth: 8 })));
  });
}

/** Serves the made-up neighborhood (OSM_SCENE) to the import's OpenStreetMap query. */
export async function withOsm(page: Page) {
  await page.route(/overpass/, route => {
    if (!/highway/.test(decodeURIComponent(route.request().postData() ?? ""))) return route.fallback();
    return route.fulfill(json(osmScene()));
  });
}

export async function withLidar(page: Page) {
  const dir = new URL("../fixtures/lidar/", import.meta.url);
  const file = (name: string) => readFileSync(new URL(name, dir));
  await page.route(/lidar-index\.json$/, route =>
    route.fulfill(json({ base: "https://s3-us-west-2.amazonaws.com/usgs-lidar-public/", surveys: [[LIDAR_SURVEY, SITE.lon - 0.05, SITE.lat - 0.05, SITE.lon + 0.05, SITE.lat + 0.05, 2021, 1]] }))
  );
  await page.route(/s3-us-west-2\.amazonaws\.com\/usgs-lidar-public\/[^/]+\/(.+)$/, route => {
    const rest = route.request().url().match(/usgs-lidar-public\/[^/]+\/(.+)$/)![1];
    if (rest === "ept.json" || rest === "ept-hierarchy/0-0-0-0.json") return route.fulfill({ status: 200, headers: { "content-type": "application/json", ...cors }, body: file(rest) });
    if (rest === "ept-data/0-0-0-0.laz") return route.fulfill({ status: 200, headers: { "content-type": "application/octet-stream", ...cors }, body: file(rest) });
    return route.fulfill({ status: 404, headers: cors, body: "" });
  });
}

export async function importSite(page: Page) {
  await page.locator('nav[aria-label="Steps"] button').first().click();
  const search = page.getByLabel("Search address");
  // With a site already imported, the Site step shows its panel; re-import from there.
  if (!(await search.isVisible())) await page.getByRole("button", { name: "Change or re-import the site" }).click();
  // (it opens on the site's frame: back to the search first)
  const again = page.getByRole("button", { name: "Search again" });
  await expect(search.or(again).first()).toBeVisible();
  if (await again.isVisible()) await again.click();
  await search.fill("123 Main St Fra");
  await page.getByRole("button", { name: /123 Main St/ }).click();
  await expect(page.getByText(/of \d+ buildings will be added/)).toBeVisible();
  await page.getByTestId("import-site").click();
  // The card that says what came in (the same in a sentence, its label), then on to planning
  const said = await siteReady(page);
  await page.getByTestId("site-ready-start").click();
  await expect(page.getByTestId("site-ready")).toBeHidden();
  return said;
}

/** Waits for the card that says what came in; returns its sentence ("Site imported. Added …"). */
export async function siteReady(page: Page) {
  const ready = page.getByTestId("site-ready");
  await expect(ready).toBeVisible({ timeout: 60_000 });
  await expect(ready).toHaveAttribute("aria-label", /^Site imported\./);
  return (await ready.getAttribute("aria-label")) ?? "";
}

type Fixtures = { errors: string[] };

/** Every test starts from an empty app with the network stubbed, and fails on uncaught page errors. */
export const test = base.extend<Fixtures>({
  errors: async ({}, use) => {
    await use([]);
  },
  page: async ({ page, errors }, use) => {
    page.on("pageerror", err => errors.push(err.message));
    await stubNetwork(page);
    await page.goto("/");
    await page.evaluate(async () => {
      localStorage.clear();
      // Park the floating camera view top-left, out of the way of map clicks (its default is tested on its own).
      localStorage.setItem("scp.cameraViewPos", JSON.stringify({ x: 8, y: 60 }));
      localStorage.setItem("scp.cameraViewWidth", "300");
      await new Promise<void>(resolve => {
        const req = indexedDB.deleteDatabase("security-camera-planner");
        req.onsuccess = req.onerror = req.onblocked = () => resolve();
      });
    });
    await page.reload();
    await expect(page.getByText("Start your camera plan")).toBeVisible();
    await use(page);
    expect(errors, "uncaught errors in the page").toEqual([]);
  }
});

export { expect };
