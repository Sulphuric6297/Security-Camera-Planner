// What's mapped around the home in OpenStreetMap (free, no key): roads, driveways, sidewalks and
// paths, parking lots, water, pools, fences, walls and hedges, woods, single trees and rows of
// trees, street lights and utility poles. GlideLine's import (lib/geo/osm.ts there), without its
// disc golf parts, and keeping what a camera sees at a home that a park's map leaves out
// (sidewalks, driveways).
import type { GeoBounds } from "./core";

export const OSM_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];
/** How long to wait for one server (a busy one can take half a minute, or stall). */
export const OSM_TIMEOUT_MS = 35000;

export type LatLon = { lat: number; lon: number };
export type OsmSurface = "asphalt" | "concrete" | "gravel" | "pavers";
export type OsmFenceStyle = "rail" | "boards" | "chain" | "wall" | "hedge";

/** One mapped thing, as the app will draw it. Lengths are meters, where mapped. */
export type OsmFeature =
  | { geom: "line"; kind: "road" | "driveway" | "path" | "stream"; points: LatLon[]; name?: string; road?: string; surface?: OsmSurface; widthM?: number }
  | { geom: "line"; kind: "fence"; points: LatLon[]; style: OsmFenceStyle; heightM?: number }
  | { geom: "line"; kind: "treeRow"; points: LatLon[]; heightM?: number; conifer?: boolean }
  | { geom: "line"; kind: "power"; points: LatLon[]; heightM?: number }
  | { geom: "area"; kind: "parking" | "water" | "pool" | "woods"; points: LatLon[]; name?: string; surface?: OsmSurface }
  | { geom: "point"; kind: "tree"; at: LatLon; heightM?: number; crownM?: number; conifer?: boolean }
  | { geom: "point"; kind: "light" | "pole"; at: LatLon };

/** A length tag in meters ("12", "12 m", "40 ft", "40'"), or undefined. */
export const osmMeters = (v?: string) => {
  if (!v) return undefined;
  const n = parseFloat(v.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return /ft|'|feet/i.test(v) ? n * 0.3048 : n;
};

/** What a way is paved with, from its `surface` tag (unset where it isn't mapped). */
export const osmSurface = (surface?: string): OsmSurface | undefined => {
  if (!surface) return undefined;
  if (/^(asphalt|paved|chipseal)$/.test(surface)) return "asphalt";
  if (/^(concrete|concrete:plates|concrete:lanes)$/.test(surface)) return "concrete";
  if (/^(paving_stones|sett|bricks|cobblestone|unhewn_cobblestone|wood)$/.test(surface)) return "pavers";
  if (/^(gravel|fine_gravel|compacted|pebblestone|rock|dirt|ground|earth|unpaved|sand|woodchips)$/.test(surface)) return "gravel";
  return undefined;
};

/** A fence's kind from its tags: walls, hedges, chain link, rails, else a board fence. */
export const osmFenceStyle = (tags: Record<string, string>): OsmFenceStyle => {
  if (tags.barrier === "hedge") return "hedge";
  if (tags.barrier === "wall" || tags.barrier === "retaining_wall" || tags.barrier === "city_wall") return "wall";
  const t = tags.fence_type ?? "";
  if (/chain|mesh|wire|metal_bars|railing|metal/.test(t)) return t.includes("bars") || t === "railing" ? "rail" : "chain";
  if (/split_rail|rail|pole|post/.test(t)) return "rail";
  return "boards";
};

const PATHS = new Set(["footway", "path", "cycleway", "bridleway", "steps", "pedestrian", "track"]);
const ROADS = new Set(["residential", "service", "unclassified", "tertiary", "secondary", "primary", "trunk", "motorway", "living_street", "road", "tertiary_link", "secondary_link", "primary_link", "trunk_link", "motorway_link"]);
const STREAMS = new Set(["stream", "river", "brook", "ditch", "canal", "drain"]);

/** Ways not on the ground where they're drawn: crossings, indoor or underground ones, tunnels, a
 * square mapped as an area, a parking lot's aisles (the lot comes in whole). */
const notOnTheGround = (tags: Record<string, string>) =>
  ["crossing", "traffic_island", "access_aisle"].some(v => tags.footway === v || tags.cycleway === v || tags.path === v) ||
  tags.area === "yes" || tags.indoor === "yes" || tags.indoor === "corridor" || tags.location === "underground" ||
  (!!tags.tunnel && tags.tunnel !== "no" && !tags.waterway) || tags.service === "parking_aisle" || tags.service === "drive-through";

/** A road's usual width (m) when none is mapped: by its lanes, else its kind. */
export const roadWidthM = (road: string, lanes?: number) => {
  if (lanes && lanes > 0) return Math.min(30, lanes * 3.4 + 1.2);
  if (/^(motorway|trunk)/.test(road)) return 14;
  if (/^primary/.test(road)) return 12;
  if (/^secondary/.test(road)) return 10.5;
  if (/^tertiary/.test(road)) return 9;
  if (road === "service") return 5;
  if (road === "living_street") return 6;
  return 8; // residential, unclassified: two lanes and a little parking
};

/** A way's tags and outline as the app's thing, or null to skip it. */
export const classifyWay = (tags: Record<string, string>, points: LatLon[], closed: boolean): OsmFeature | null => {
  if (tags.highway && notOnTheGround(tags)) return null;
  const ring = closed ? points.slice(0, -1) : points;
  if (closed && (tags.leisure === "swimming_pool" || tags.amenity === "swimming_pool" || tags.water === "pool")) return { geom: "area", kind: "pool", points: ring };
  if (closed && (tags.natural === "water" || tags.landuse === "reservoir" || tags.landuse === "basin" || tags.water || tags.waterway === "riverbank" || (tags.amenity === "fountain" && tags.fountain !== "splash_pad"))) return { geom: "area", kind: "water", points: ring, name: tags.name };
  if (closed && tags.amenity === "parking" && tags.parking !== "underground" && tags.parking !== "multi-storey") return { geom: "area", kind: "parking", points: ring, surface: osmSurface(tags.surface) };
  if (closed && (tags.natural === "wood" || tags.landuse === "forest")) return { geom: "area", kind: "woods", points: ring };
  if (tags.waterway && STREAMS.has(tags.waterway)) return { geom: "line", kind: "stream", points, name: tags.name, widthM: osmMeters(tags.width) };
  if (tags.barrier && /^(fence|wall|retaining_wall|hedge|city_wall)$/.test(tags.barrier)) return { geom: "line", kind: "fence", points, style: osmFenceStyle(tags), heightM: osmMeters(tags.height) };
  if (tags.power === "line" || tags.power === "minor_line") return { geom: "line", kind: "power", points, heightM: osmMeters(tags.height) };
  if (tags.natural === "tree_row") return { geom: "line", kind: "treeRow", points, heightM: osmMeters(tags.height), conifer: tags.leaf_type === "needleleaved" ? true : undefined };
  if (tags.highway === "service" && tags.service === "driveway") return { geom: "line", kind: "driveway", points, surface: osmSurface(tags.surface), widthM: osmMeters(tags.width) };
  if (tags.highway && PATHS.has(tags.highway)) {
    // (a sidewalk is concrete unless it's mapped otherwise; other paths their surface, or gravel off pavement)
    const sidewalk = tags.footway === "sidewalk" || tags.path === "sidewalk";
    return { geom: "line", kind: "path", points, name: tags.name, road: tags.highway, surface: osmSurface(tags.surface) ?? (sidewalk || tags.highway === "footway" || tags.highway === "pedestrian" || tags.highway === "steps" ? "concrete" : tags.highway === "cycleway" ? "asphalt" : "gravel"), widthM: osmMeters(tags.width) };
  }
  if (tags.highway && ROADS.has(tags.highway)) {
    const lanes = parseInt(tags.lanes ?? "", 10);
    return { geom: "line", kind: "road", points, name: tags.name, road: tags.highway, surface: osmSurface(tags.surface) ?? "asphalt", widthM: osmMeters(tags.width) ?? roadWidthM(tags.highway, lanes > 0 ? lanes : undefined) };
  }
  return null;
};

/** A node's tags as the app's thing, or null. */
export const classifyNode = (tags: Record<string, string>, at: LatLon): OsmFeature | null => {
  if (tags.natural === "tree") return { geom: "point", kind: "tree", at, heightM: osmMeters(tags.height), crownM: osmMeters(tags.diameter_crown), conifer: tags.leaf_type === "needleleaved" ? true : tags.leaf_type === "broadleaved" ? false : undefined };
  if (tags.highway === "street_lamp" || tags.man_made === "street_lamp") return { geom: "point", kind: "light", at };
  if (tags.power === "pole" || tags.man_made === "utility_pole") return { geom: "point", kind: "pole", at };
  return null;
};

type OsmMember = { type: string; role?: string; geometry?: (LatLon | null)[] };

/** A multipolygon's outer rings (or with `inner`, its holes), joined from its member ways. */
export const outerRings = (members: OsmMember[], inner = false): LatLon[][] => {
  const same = (a: LatLon, b: LatLon) => a.lat === b.lat && a.lon === b.lon;
  const parts = members
    .filter(m => m.type === "way" && (m.role === "inner") === inner && Array.isArray(m.geometry))
    .map(m => m.geometry!.filter((g): g is LatLon => !!g).map(g => ({ lat: g.lat, lon: g.lon })))
    .filter(p => p.length >= 2);
  const rings: LatLon[][] = [];
  while (parts.length) {
    let ring = parts.shift()!;
    for (let grew = true; grew && !same(ring[0], ring[ring.length - 1]); ) {
      grew = false;
      const end = ring[ring.length - 1];
      const i = parts.findIndex(p => same(p[0], end) || same(p[p.length - 1], end));
      if (i < 0) break;
      const p = parts.splice(i, 1)[0];
      ring = ring.concat(same(p[0], end) ? p.slice(1) : p.slice(0, -1).reverse());
      grew = true;
    }
    if (ring.length >= 4 && same(ring[0], ring[ring.length - 1])) rings.push(ring.slice(0, -1));
  }
  return rings;
};

/** What an Overpass answer holds: its nodes, its ways and its multipolygons' outlines. */
export const osmFeaturesFrom = (json: { elements?: any[] }): OsmFeature[] => {
  const out: OsmFeature[] = [];
  for (const el of json.elements ?? []) {
    const tags: Record<string, string> = el.tags ?? {};
    if (el.type === "node") {
      if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon)) continue;
      const f = classifyNode(tags, { lat: el.lat, lon: el.lon });
      if (f) out.push(f);
    } else if (el.type === "way") {
      if (!Array.isArray(el.geometry) || tags.building) continue;
      const pts: LatLon[] = el.geometry.filter(Boolean).map((g: LatLon) => ({ lat: g.lat, lon: g.lon }));
      if (pts.length < 2) continue;
      const closed = pts.length >= 4 && pts[0].lat === pts[pts.length - 1].lat && pts[0].lon === pts[pts.length - 1].lon;
      const f = classifyWay(tags, pts, closed);
      if (f) out.push(f);
    } else if (el.type === "relation" && tags.type === "multipolygon") {
      for (const ring of outerRings(el.members ?? [])) {
        const f = classifyWay(tags, [...ring, ring[0]], true);
        if (f?.geom === "area") out.push(f);
      }
    }
  }
  return out;
};

/** The Overpass query for a box: the ways, nodes and multipolygons above (not buildings: those come
 * with their own review). */
export const overpassQuery = (b: GeoBounds) => {
  const box = `(${b.south},${b.west},${b.north},${b.east});`;
  const parts = [
    'way["highway"]', 'way["waterway"]', 'way["barrier"~"^(fence|wall|retaining_wall|hedge|city_wall)$"]',
    'way["natural"~"^(water|wood|tree_row)$"]', 'way["power"~"^(line|minor_line)$"]', 'way["landuse"~"^(reservoir|basin|forest)$"]',
    'way["amenity"~"^(parking|fountain|swimming_pool)$"]', 'way["leisure"="swimming_pool"]',
    'relation["type"="multipolygon"]["natural"~"^(water|wood)$"]', 'relation["type"="multipolygon"]["landuse"~"^(reservoir|basin|forest)$"]',
    'relation["type"="multipolygon"]["amenity"="parking"]',
    'node["natural"="tree"]', 'node["highway"="street_lamp"]', 'node["man_made"~"^(street_lamp|utility_pole)$"]', 'node["power"="pole"]'
  ];
  return `[out:json][timeout:30];(${parts.map(q => q + box).join("")});out geom;`;
};

/** Every server asked at once: the first good answer wins (one at a time, a busy main server made
 * imports wait a minute or more). */
export const fetchOsmFeatures = async (bounds: GeoBounds, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<OsmFeature[]> => {
  const query = overpassQuery(bounds);
  const timeoutMs = opts.timeoutMs ?? OSM_TIMEOUT_MS;
  const stops = OSM_ENDPOINTS.map(() => new AbortController());
  const one = async (i: number) => {
    const timer = setTimeout(() => stops[i].abort(), timeoutMs);
    const off = () => stops[i].abort();
    opts.signal?.addEventListener("abort", off, { once: true });
    try {
      const res = await fetch(OSM_ENDPOINTS[i], { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `data=${encodeURIComponent(query)}`, signal: stops[i].signal });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      const json = await res.json();
      if (typeof json.remark === "string" && /runtime error|timed out|out of memory/i.test(json.remark)) throw new Error(json.remark);
      return json;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", off);
    }
  };
  const json = await new Promise<any>((resolve, reject) => {
    let left = OSM_ENDPOINTS.length, first: unknown = null;
    OSM_ENDPOINTS.forEach((_, i) => one(i).then(out => { stops.forEach(s => s.abort()); resolve(out); }, err => {
      first ??= err;
      if (--left === 0) reject(first instanceof Error ? first : new Error("OpenStreetMap lookup failed."));
    }));
  });
  return osmFeaturesFrom(json);
};

// ---------------------------------------------------------------- as fast and as sure as it can be had

/** How long Overpass is waited for once the map tiles are in, ms (GlideLine's head start). */
export const OVERPASS_HEAD_START_MS = 8000;
export type MappedAnswer = { features: OsmFeature[]; from: "overpass" | "tiles" };
/** Answers kept for the session, by the box asked about (bringing the site in again is instant). */
const kept = new Map<string, MappedAnswer>();
const boxKey = (b: GeoBounds) => [b.north, b.south, b.east, b.west].map(v => v.toFixed(6)).join(",");

/**
 * What's mapped round the home (GlideLine's osmFetch): every Overpass server and OpenFreeMap's map
 * tiles asked at once. Overpass has more (fences, hedges, trees, street lights, surfaces), so once
 * the tiles are in it gets a few seconds more; after that, or should every server fail, the tiles'
 * answer is used. Throws when neither could be reached.
 */
export const fetchMapped = (bounds: GeoBounds, opts: { headStartMs?: number; tiles?: (b: GeoBounds) => Promise<OsmFeature[]> } = {}) => {
  const hit = kept.get(boxKey(bounds));
  if (hit) return Promise.resolve(hit);
  return new Promise<MappedAnswer>((resolve, reject) => {
    let done = false, tiles: OsmFeature[] | null = null, tilesOver = false, overFailed: unknown = null, timer = 0;
    const finish = (a: MappedAnswer | Error) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      if (a instanceof Error) reject(a);
      else resolve(a);
    };
    fetchOsmFeatures(bounds).then(features => {
      const a: MappedAnswer = { features, from: "overpass" };
      kept.set(boxKey(bounds), a);
      finish(a);
    }, err => {
      overFailed = err ?? new Error("OpenStreetMap lookup failed.");
      if (tiles) finish({ features: tiles, from: "tiles" });
      else if (tilesOver) finish(overFailed instanceof Error ? overFailed : new Error("OpenStreetMap lookup failed."));
    });
    (opts.tiles ?? (b => import("./vectorTiles").then(m => m.fetchTileFeatures(b))))(bounds).then(f => {
      tiles = f;
      tilesOver = true;
      if (overFailed) finish({ features: f, from: "tiles" });
      else timer = window.setTimeout(() => finish({ features: f, from: "tiles" }), opts.headStartMs ?? OVERPASS_HEAD_START_MS);
    }, err => {
      console.warn("OpenFreeMap tiles failed", err);
      tilesOver = true;
      if (overFailed) finish(overFailed instanceof Error ? overFailed : new Error("OpenStreetMap lookup failed."));
    });
  });
};
