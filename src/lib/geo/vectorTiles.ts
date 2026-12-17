// What's mapped round the home from OpenFreeMap's vector tiles (free, no key, served from a CDN),
// for when every OpenStreetMap (Overpass) server is busy: roads, driveways, paths, streams, water
// and woods (the tiles have no fences, hedges, trees or street lights). GlideLine's
// lib/geo/vectorTiles: the tiles follow the OpenMapTiles schema and are read (Mapbox Vector Tile
// protobufs) without a library.
import type { GeoBounds } from "./core";
import type { LatLon, OsmFeature } from "./osm";
import { clipPolygonToRect } from "../geometry";

export const OPENFREEMAP_TILEJSON = "https://tiles.openfreemap.org/planet";
/** The tiles' most detailed zoom (each about 2.4 km across at the equator). */
const ZOOM = 14;


class Pbf {
  pos = 0;
  constructor(private buf: Uint8Array, readonly end = buf.length) {}
  varint(): number {
    let result = 0, shift = 0, b: number;
    do {
      b = this.buf[this.pos++];
      result += (b & 0x7f) * 2 ** shift;
      shift += 7;
    } while (b >= 0x80 && shift < 70);
    return result;
  }
  /** Each field of a message: its number, wire type and where its bytes are. */
  *fields(): Generator<{ field: number; type: number }> {
    while (this.pos < this.end) {
      const tag = this.varint();
      yield { field: Math.floor(tag / 8), type: tag & 7 };
    }
  }
  bytes(): Pbf {
    const len = this.varint();
    const sub = new Pbf(this.buf, this.pos + len);
    sub.pos = this.pos;
    this.pos += len;
    return sub;
  }
  string(): string {
    const sub = this.bytes();
    return new TextDecoder().decode(this.buf.subarray(sub.pos, sub.end));
  }
  packed(): number[] {
    const sub = this.bytes(), out: number[] = [];
    while (sub.pos < sub.end) out.push(sub.varint());
    return out;
  }
  skip(type: number) {
    if (type === 0) this.varint();
    else if (type === 1) this.pos += 8;
    else if (type === 2) this.pos += this.varint();
    else if (type === 5) this.pos += 4;
  }
  float(): number {
    const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.pos, 4).getFloat32(0, true);
    this.pos += 4;
    return v;
  }
  double(): number {
    const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.pos, 8).getFloat64(0, true);
    this.pos += 8;
    return v;
  }
}

const zigzag = (n: number) => (n % 2 === 1 ? -(n + 1) / 2 : n / 2);

export type TileFeature = { type: 1 | 2 | 3; tags: Record<string, string | number | boolean>; rings: { x: number; y: number }[][] };
export type TileLayer = { name: string; extent: number; features: TileFeature[] };

/** The layers of a vector tile: each feature's tags and its geometry (tile units, 0..extent). */
export const decodeMvt = (data: Uint8Array): TileLayer[] => {
  const tile = new Pbf(data);
  const layers: TileLayer[] = [];
  for (const { field, type } of tile.fields()) {
    if (field !== 3 || type !== 2) { tile.skip(type); continue; }
    const l = tile.bytes();
    const keys: string[] = [], values: (string | number | boolean)[] = [];
    const raw: { tags: number[]; type: number; geom: number[] }[] = [];
    let name = "", extent = 4096;
    for (const f of l.fields()) {
      if (f.field === 1) name = l.string();
      else if (f.field === 3) keys.push(l.string());
      else if (f.field === 5) extent = l.varint();
      else if (f.field === 4) {
        const v = l.bytes();
        let value: string | number | boolean = "";
        for (const g of v.fields()) {
          if (g.field === 1) value = v.string();
          else if (g.field === 2) value = v.float();
          else if (g.field === 3) value = v.double();
          else if (g.field === 4 || g.field === 5) value = v.varint();
          else if (g.field === 6) value = zigzag(v.varint());
          else if (g.field === 7) value = v.varint() !== 0;
          else v.skip(g.type);
        }
        values.push(value);
      } else if (f.field === 2) {
        const fe = l.bytes();
        const feat = { tags: [] as number[], type: 0, geom: [] as number[] };
        for (const g of fe.fields()) {
          if (g.field === 2) feat.tags = fe.packed();
          else if (g.field === 3) feat.type = fe.varint();
          else if (g.field === 4) feat.geom = fe.packed();
          else fe.skip(g.type);
        }
        raw.push(feat);
      } else l.skip(f.type);
    }
    const features: TileFeature[] = [];
    for (const r of raw) {
      if (r.type < 1 || r.type > 3) continue;
      const tags: TileFeature["tags"] = {};
      for (let i = 0; i + 1 < r.tags.length; i += 2) tags[keys[r.tags[i]]] = values[r.tags[i + 1]];
      // Commands: move to (1), line to (2), close (7), each with a count; then zigzag deltas
      const rings: { x: number; y: number }[][] = [];
      let x = 0, y = 0, cur: { x: number; y: number }[] = [];
      for (let i = 0; i < r.geom.length; ) {
        const cmd = r.geom[i] & 7, count = r.geom[i] >> 3;
        i++;
        if (cmd === 7) { if (cur.length) cur.push({ ...cur[0] }); continue; }
        for (let k = 0; k < count && i + 1 < r.geom.length + 1; k++) {
          x += zigzag(r.geom[i++]);
          y += zigzag(r.geom[i++]);
          if (cmd === 1) {
            if (cur.length) rings.push(cur);
            cur = [{ x, y }];
          } else cur.push({ x, y });
        }
      }
      if (cur.length) rings.push(cur);
      features.push({ type: r.type as 1 | 2 | 3, tags, rings });
    }
    layers.push({ name, extent, features });
  }
  return layers;
};

// ---------------------------------------------------------------- tiles to course features

/** Signed area of a ring in tile units: an outer ring of a polygon is positive (clockwise on screen). */
const ringArea = (r: { x: number; y: number }[]) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].x - r[i].x) * (r[j].y + r[i].y);
  return a / 2;
};

type XY = { x: number; y: number };
/** A line cut to the rectangle: the pieces inside. */
const clipPath = (pts: XY[], r: { x0: number; y0: number; x1: number; y1: number }): XY[][] => {
  const out: XY[][] = [];
  let cur: XY[] = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    let t0 = 0, t1 = 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    let ok = true;
    for (const [p, q] of [[-dx, a.x - r.x0], [dx, r.x1 - a.x], [-dy, a.y - r.y0], [dy, r.y1 - a.y]] as const) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; } else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { if (cur.length >= 2) out.push(cur); cur = []; continue; }
    const s = { x: a.x + dx * t0, y: a.y + dy * t0 }, e = { x: a.x + dx * t1, y: a.y + dy * t1 };
    if (!cur.length) cur.push(s);
    else if (Math.hypot(cur[cur.length - 1].x - s.x, cur[cur.length - 1].y - s.y) > 1e-6) { if (cur.length >= 2) out.push(cur); cur = [s]; }
    cur.push(e);
    if (t1 < 1) { if (cur.length >= 2) out.push(cur); cur = []; }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
};

const ROAD_WIDTH_M: Record<string, number> = { motorway: 14, trunk: 14, primary: 12, secondary: 10.5, tertiary: 9, minor: 8, service: 5, busway: 7 };
const STREAMS = new Set(["stream", "river", "canal", "drain", "ditch"]);

/** One tile's features (x, y at ZOOM) as this app's, in latitude and longitude, cut to the tile. */
export const tileFeatures = (layers: TileLayer[], tx: number, ty: number, z = ZOOM): OsmFeature[] => {
  const n = 2 ** z, out: OsmFeature[] = [];
  for (const layer of layers) {
    const box = { x0: 0, y0: 0, x1: layer.extent, y1: layer.extent };
    const ll = (p: XY): LatLon => {
      const px = tx + p.x / layer.extent, py = ty + p.y / layer.extent;
      return { lon: (px / n) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * py) / n))) * 180) / Math.PI };
    };
    for (const f of layer.features) {
      const cls = String(f.tags.class ?? ""), service = String(f.tags.service ?? "");
      const name = typeof f.tags.name === "string" ? f.tags.name : undefined;
      const lines = (make: (pts: LatLon[]) => OsmFeature) => { for (const r of f.rings) for (const piece of clipPath(r, box)) out.push(make(piece.map(ll))); };
      const areas = (make: (pts: LatLon[]) => OsmFeature) => {
        for (const r of f.rings) {
          if (r.length < 4 || ringArea(r) <= 0) continue;
          const inside = clipPolygonToRect(r.slice(0, -1), { x: 0, y: 0, width: layer.extent, height: layer.extent });
          if (inside.length >= 3) out.push(make(inside.map(ll)));
        }
      };
      if (layer.name === "transportation" && f.type === 2) {
        if (f.tags.indoor === 1 || f.tags.indoor === true || f.tags.brunnel === "tunnel" || service === "parking_aisle" || service === "drive_through") continue;
        if (cls === "path" || cls === "track") lines(points => ({ geom: "line", kind: "path", points, name, road: String(f.tags.subclass ?? "path"), surface: f.tags.surface === "unpaved" ? "gravel" : "concrete" }));
        else if (cls === "service" && service === "driveway") lines(points => ({ geom: "line", kind: "driveway", points, surface: "asphalt" }));
        else if (ROAD_WIDTH_M[cls]) lines(points => ({ geom: "line", kind: "road", points, name, road: cls, surface: "asphalt", widthM: ROAD_WIDTH_M[cls] }));
      } else if (layer.name === "waterway" && f.type === 2 && STREAMS.has(cls)) lines(points => ({ geom: "line", kind: "stream", points, name }));
      else if (layer.name === "water" && f.type === 3) areas(points => ({ geom: "area", kind: cls === "swimming_pool" ? "pool" : "water", points, name }));
      else if (layer.name === "landcover" && f.type === 3 && cls === "wood") areas(points => ({ geom: "area", kind: "woods", points }));
    }
  }
  return out;
};

/** Lines cut at the tiles' edges joined back up: pieces of the same kind and name that end where
 * another starts (within about a metre). */
export const joinLines = (features: OsmFeature[]): OsmFeature[] => {
  const close = (a: LatLon, b: LatLon) => Math.abs(a.lat - b.lat) < 1e-5 && Math.abs(a.lon - b.lon) < 1e-5;
  const lines = features.filter((f): f is Extract<OsmFeature, { geom: "line" }> => f.geom === "line").map(f => ({ ...f, points: [...f.points] }));
  const name = (f: OsmFeature) => ("name" in f ? f.name ?? "" : "");
  const gone = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (gone.has(i)) continue;
    for (let grew = true; grew; ) {
      grew = false;
      const a = lines[i], end = a.points[a.points.length - 1];
      for (let j = 0; j < lines.length; j++) {
        if (j === i || gone.has(j)) continue;
        const b = lines[j];
        if (b.kind !== a.kind || name(b) !== name(a)) continue;
        if (close(end, b.points[0])) a.points.push(...b.points.slice(1));
        else if (close(end, b.points[b.points.length - 1])) a.points.push(...[...b.points].reverse().slice(1));
        else continue;
        gone.add(j);
        grew = true;
        break;
      }
    }
  }
  return [...features.filter(f => f.geom !== "line"), ...lines.filter((_, i) => !gone.has(i))];
};

/** The tiles (x, y at ZOOM) covering a box. */
export const tilesFor = (b: GeoBounds, z = ZOOM) => {
  const n = 2 ** z;
  const tx = (lon: number) => Math.floor(((lon + 180) / 360) * n);
  const ty = (lat: number) => Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  const out: { x: number; y: number }[] = [];
  for (let x = tx(b.west); x <= tx(b.east); x++) for (let y = ty(b.north); y <= ty(b.south); y++) out.push({ x, y });
  return out;
};

/** What OpenFreeMap's tiles hold for a box. Throws when they can't be reached. */
export const fetchTileFeatures = async (bounds: GeoBounds, timeoutMs = 20000, signal?: AbortSignal): Promise<OsmFeature[]> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const off = () => ctrl.abort();
  signal?.addEventListener("abort", off, { once: true });
  try {
    const tj = await (await fetch(OPENFREEMAP_TILEJSON, { signal: ctrl.signal })).json();
    const template = String(tj.tiles?.[0] ?? "");
    if (!template) throw new Error("OpenFreeMap has no tiles.");
    const tiles = tilesFor(bounds);
    if (tiles.length > 16) throw new Error("Too big an area for the map tiles.");
    const each = await Promise.all(tiles.map(async t => {
      const res = await fetch(template.replace("{z}", String(ZOOM)).replace("{x}", String(t.x)).replace("{y}", String(t.y)), { signal: ctrl.signal });
      if (res.status === 204 || res.status === 404) return [];
      if (!res.ok) throw new Error(`OpenFreeMap ${res.status}`);
      return tileFeatures(decodeMvt(new Uint8Array(await res.arrayBuffer())), t.x, t.y);
    }));
    return joinLines(each.flat());
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", off);
  }
};
