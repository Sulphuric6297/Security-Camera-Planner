// What's mapped around the home (lib/geo/osm) as the plan's own things, at real size: roads,
// driveways, sidewalks and paths as bendable paving; parking lots, ponds and pools as free shapes;
// streams as water along their line; fences, walls and hedges of their kind and height; mapped
// trees, rows of trees, and woods filled with trees. Each is cut at the site's edge, and none is
// put where a tree (measured or from the photo) or a building already stands.
import type { CanvasItem, PavingItem, PavingKind, PavingSurface, PoleItem, TreeItem } from "../types";
import type { GeoBounds } from "./geo/core";
import type { LatLon, OsmFeature } from "./geo/osm";
import { FENCE_STYLES, PAVING_KINDS, createItem } from "./items";
import { pavingFromPath } from "./pavingPath";
import { clipPolygonToRect, pointInPolygonXY, polygonArea } from "./geometry";
import { generateId } from "../constants";

type P = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };
const FT_PER_M = 3.28084;

/** Where the site is: its corners on the globe, where it sits on the plan, and plan units per foot. */
export type OsmSite = { bounds: GeoBounds; area: Rect; unitsPerFoot: number };

/** What came, counted: for the import's checklist and its card. */
export type OsmCounts = { roads: number; paths: number; driveways: number; parking: number; water: number; fences: number; trees: number; lights: number };

/** A line cut to the rectangle: the pieces of it inside (Liang–Barsky on each stretch). */
export const clipLine = (pts: P[], r: Rect): P[][] => {
  const out: P[][] = [];
  let cur: P[] = [];
  const x0 = r.x, y0 = r.y, x1 = r.x + r.width, y1 = r.y + r.height;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    let t0 = 0, t1 = 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    let ok = true;
    for (const [p, q] of [[-dx, a.x - x0], [dx, x1 - a.x], [-dy, a.y - y0], [dy, y1 - a.y]] as const) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
      else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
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

const lengthOf = (pts: P[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);

/** Points every `step` along a line (its ends included). */
const along = (pts: P[], step: number): P[] => {
  const out: P[] = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y);
    let t = step - carry;
    while (t <= d) { out.push({ x: a.x + ((b.x - a.x) * t) / d, y: a.y + ((b.y - a.y) * t) / d }); t += step; }
    carry = d - (t - step);
  }
  return out;
};

/** A small seeded random number source (the same site gives the same woods). */
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** What an imported thing is like (its place, shape, kind and look), as a short code. */
export const signOf = (i: CanvasItem) => {
  const a = i as unknown as Record<string, unknown>;
  const r = (v: unknown) => (typeof v === "number" ? Math.round(v * 10) / 10 : v);
  const pts = (v: unknown) => (Array.isArray(v) ? v.map((p: { x: number; y: number }) => [r(p.x), r(p.y)]) : null);
  return JSON.stringify([i.type, r(i.x), r(i.y), r(i.rotation), a.kind ?? a.treeType ?? null, a.label ?? null, r(a.width), r(a.height), r(a.radius), r(a.pathWidth), a.surface ?? null, a.fenceStyle ?? null, r(a.fenceHeight), pts(a.points), pts(a.path)]);
};
/** Signed as it came: its key (kind and where) and its signature. */
const signed = <T extends CanvasItem>(i: T): T => ({ ...i, importKey: `${i.type}|${(i as { kind?: string }).kind ?? ""}|${Math.round(i.x)},${Math.round(i.y)}`, importSig: signOf(i) });

export const osmItems = (features: OsmFeature[], site: OsmSite, opts: { trees?: P[]; buildings?: P[][] } = {}): { items: CanvasItem[]; counts: OsmCounts } => {
  const { bounds: g, area, unitsPerFoot: u } = site;
  const toPlan = (p: LatLon): P => ({
    x: area.x + ((p.lon - g.west) / (g.east - g.west)) * area.width,
    y: area.y + ((g.north - p.lat) / (g.north - g.south)) * area.height
  });
  const counts: OsmCounts = { roads: 0, paths: 0, driveways: 0, parking: 0, water: 0, fences: 0, trees: 0, lights: 0 };
  const items: CanvasItem[] = [];
  const treesAt: P[] = [...(opts.trees ?? [])];
  const onRoof = (p: P) => (opts.buildings ?? []).some(b => pointInPolygonXY(p, b));
  const inside = (p: P) => p.x >= area.x && p.y >= area.y && p.x <= area.x + area.width && p.y <= area.y + area.height;
  const near = (p: P, ft: number) => treesAt.some(t => Math.hypot(t.x - p.x, t.y - p.y) < ft * u);

  const line = (kind: PavingKind, surface: PavingSurface, pts: P[], widthFt: number, label: string, extra: Partial<PavingItem> = {}) => {
    for (const piece of clipLine(pts, area)) {
      if (lengthOf(piece) < 3 * u) continue;
      const xs = piece.map(p => p.x), ys = piece.map(p => p.y);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      items.push({ id: generateId(), type: "paving", kind, surface, label, x: cx, y: cy, rotation: 0, importSource: "osm", ...pavingFromPath(piece.map(p => ({ x: p.x - cx, y: p.y - cy })), widthFt * u), ...extra } as PavingItem);
    }
  };
  const shape = (kind: PavingKind, surface: PavingSurface, pts: P[], label: string) => {
    const clipped = clipPolygonToRect(pts, area);
    if (clipped.length < 3 || Math.abs(polygonArea(clipped)) < 20 * u * u) return false;
    const xs = clipped.map(p => p.x), ys = clipped.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    items.push({ id: generateId(), type: "paving", kind, surface, label, x: cx, y: cy, rotation: 0, width: maxX - minX, height: maxY - minY, points: clipped.map(p => ({ x: p.x - cx, y: p.y - cy })), importSource: "osm" } as PavingItem);
    return true;
  };
  const tree = (p: P, o: { heightFt?: number; crownFt?: number; conifer?: boolean }) => {
    if (!inside(p) || onRoof(p) || near(p, 10)) return;
    const t = createItem("tree", p.x, p.y, { unitsPerFoot: u, treeType: o.conifer ? "conifer" : "deciduous" }) as TreeItem;
    const heightFt = o.heightFt ?? (o.conifer ? 40 : 35);
    items.push({ ...t, height: heightFt * u, radius: (o.crownFt ? o.crownFt / 2 : Math.max(8, heightFt * 0.32)) * u, importSource: "osm" } as TreeItem);
    treesAt.push(p);
    counts.trees++;
  };

  // Water and lots first (they lie under the rest), then the lines, then the trees
  const order = (f: OsmFeature) => (f.geom === "area" ? 0 : f.geom === "line" ? 1 : 2);
  for (const f of [...features].sort((a, b) => order(a) - order(b))) {
    if (f.kind === "parking") { if (shape("parking", f.surface ?? "asphalt", f.points.map(toPlan), "Parking lot")) counts.parking++; }
    else if (f.kind === "water") { if (shape("water", "concrete", f.points.map(toPlan), f.name || "Pond")) counts.water++; }
    else if (f.kind === "pool") { if (shape("pool", "concrete", f.points.map(toPlan), "Pool")) counts.water++; }
    else if (f.kind === "woods") {
      // Woods: trees about 24 ft apart, a little out of line, where nothing stands yet
      const ring = clipPolygonToRect(f.points.map(toPlan), area);
      if (ring.length < 3) continue;
      const xs = ring.map(p => p.x), ys = ring.map(p => p.y), step = 24 * u, rnd = seeded(Math.round(Math.abs(polygonArea(ring))) + 7);
      let n = 0;
      for (let y = Math.min(...ys) + step / 2; y < Math.max(...ys) && n < 400; y += step)
        for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs) && n < 400; x += step) {
          const p = { x: x + (rnd() - 0.5) * step * 0.7, y: y + (rnd() - 0.5) * step * 0.7 };
          if (!pointInPolygonXY(p, ring) || near(p, 14)) continue;
          const before = counts.trees;
          tree(p, { heightFt: 35 + rnd() * 30, conifer: rnd() < 0.3 });
          if (counts.trees > before) n++;
        }
    } else if (f.kind === "road") { const w = (f.widthM ?? 8) * FT_PER_M; line("road", f.surface ?? "asphalt", f.points.map(toPlan), w, f.name || "Road"); counts.roads++; }
    else if (f.kind === "driveway") { line("driveway", f.surface ?? "asphalt", f.points.map(toPlan), (f.widthM ?? 3.6) * FT_PER_M, "Driveway"); counts.driveways++; }
    else if (f.kind === "path") {
      const w = (f.widthM ?? (f.road === "cycleway" ? 2.4 : 1.5)) * FT_PER_M;
      line("walkway", f.surface ?? "concrete", f.points.map(toPlan), w, f.road === "steps" ? "Steps" : f.road === "footway" || f.road === "pedestrian" ? "Sidewalk" : f.name || "Path");
      counts.paths++;
    } else if (f.kind === "stream") { line("water", "concrete", f.points.map(toPlan), (f.widthM ?? 2) * FT_PER_M, f.name || "Stream"); counts.water++; }
    else if (f.kind === "fence") {
      const style = f.style;
      line("fence", "concrete", f.points.map(toPlan), PAVING_KINDS.fence.width, FENCE_STYLES[style].label === "Privacy" ? "Fence" : FENCE_STYLES[style].label, { fenceStyle: style, fenceHeight: f.heightM ? Math.round(f.heightM * FT_PER_M * 2) / 2 : FENCE_STYLES[style].heightFt });
      counts.fences++;
    } else if (f.kind === "power") {
      line("power", "concrete", f.points.map(toPlan), 1, "Power line", { fenceHeight: f.heightM ? Math.round(f.heightM * FT_PER_M) : 30 });
      counts.lights++;
    } else if (f.kind === "treeRow") for (const p of along(f.points.map(toPlan), 20 * u)) tree(p, { heightFt: f.heightM ? f.heightM * FT_PER_M : undefined, conifer: f.conifer });
    else if (f.kind === "tree") tree(toPlan(f.at), { heightFt: f.heightM ? f.heightM * FT_PER_M : undefined, crownFt: f.crownM ? f.crownM * FT_PER_M : undefined, conifer: f.conifer });
    else if (f.kind === "light" || f.kind === "pole") {
      const p = toPlan(f.at);
      if (!inside(p) || onRoof(p)) continue;
      const pole = createItem("pole", p.x, p.y, { unitsPerFoot: u, poleKind: f.kind === "light" ? "light" : "utility" }) as PoleItem;
      items.push({ ...pole, importSource: "osm" });
      counts.lights++;
    }
  }
  return { items: items.map(signed), counts };
};

/** Where no tree stands (GlideLine's treeFree): on a road, a driveway, a walk, a parking lot, in water
 * or a pool; and a "tree" within 10 ft of a mapped street light or pole is that post (the survey and
 * the photo both take a lamp's head for a small crown). */
export const notATree = (items: CanvasItem[], unitsPerFoot: number) => {
  const surfaces = (items.filter(i => i.type === "paving" && (i as PavingItem).kind !== "fence" && (i as PavingItem).kind !== "patio") as PavingItem[])
    .map(pv => { const a = (pv.rotation * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a); return (pv.points ?? []).map(p => ({ x: pv.x + p.x * cos - p.y * sin, y: pv.y + p.x * sin + p.y * cos })); })
    .filter(pts => pts.length >= 3);
  const posts = items.filter(i => i.type === "pole").map(i => ({ x: i.x, y: i.y }));
  return (p: P) => surfaces.some(pts => pointInPolygonXY(p, pts)) || posts.some(q => Math.hypot(q.x - p.x, q.y - p.y) <= 10 * unitsPerFoot);
};

/** Where a house's front door is (GlideLine's dressBuilding): the middle of the wall that faces the
 * nearest road or sidewalk (else the driveway), in the house's own frame; null with none mapped near. */
export const frontDoorAt = (b: { x: number; y: number; rotation: number; points?: P[] }, mapped: CanvasItem[], unitsPerFoot: number): P | null => {
  const outline = b.points ?? [];
  if (outline.length < 3) return null;
  const a = (b.rotation * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const toWorld = (p: P) => ({ x: b.x + p.x * cos - p.y * sin, y: b.y + p.x * sin + p.y * cos });
  const lines = (kinds: string[]) => (mapped.filter(i => i.type === "paving" && kinds.includes((i as PavingItem).kind)) as PavingItem[])
    .map(pv => { const r = (pv.rotation * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return (pv.path ?? []).map(p => ({ x: pv.x + p.x * c - p.y * s, y: pv.y + p.x * s + p.y * c })); })
    .filter(l => l.length > 1);
  const nearestOn = (p: P, ls: P[][]) => {
    let best: P | null = null, d = Infinity;
    for (const l of ls) for (let k = 1; k < l.length; k++) {
      const u = l[k - 1], v = l[k], dx = v.x - u.x, dy = v.y - u.y, t = Math.max(0, Math.min(1, ((p.x - u.x) * dx + (p.y - u.y) * dy) / (dx * dx + dy * dy || 1)));
      const q = { x: u.x + dx * t, y: u.y + dy * t }, e = Math.hypot(q.x - p.x, q.y - p.y);
      if (e < d) { d = e; best = q; }
    }
    return best ? { at: best, d } : null;
  };
  const area = outline.reduce((s, p, i) => { const q = outline[(i + 1) % outline.length]; return s + p.x * q.y - q.x * p.y; }, 0);
  for (const kinds of [["road", "walkway"], ["driveway"]]) {
    const ls = lines(kinds);
    if (!ls.length) continue;
    let best: { mid: P; d: number } | null = null;
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length], len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len < 6 * unitsPerFoot) return;
      const midL = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, mid = toWorld(midL);
      // (the wall's outward side, in the world)
      const nx = (q.y - p.y) / len, ny = -(q.x - p.x) / len, s = area > 0 ? 1 : -1;
      const out = { x: (nx * s) * cos - (ny * s) * sin, y: (nx * s) * sin + (ny * s) * cos };
      const n = nearestOn(mid, ls);
      if (!n || n.d > 250 * unitsPerFoot) return;
      if ((n.at.x - mid.x) * out.x + (n.at.y - mid.y) * out.y <= 0) return;
      if (!best || n.d < best.d) best = { mid: midL, d: n.d };
    });
    if (best) return (best as { mid: P }).mid;
  }
  return null;
};
