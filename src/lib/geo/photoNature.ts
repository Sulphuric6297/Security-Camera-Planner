// What the satellite photo shows of nature, where no survey measured it (GlideLine's): stands of
// trees, open water, and the lone trees with their heights read off their shadows. The finding
// (natureFind.ts) runs in a worker so the page keeps moving. What it finds comes back as mapped
// features (woods and water areas, at their place on the earth), so it goes in the way the mapped
// ones do: woods filled with trees, ponds lying level.
import type { GeoBounds } from "./core";
import { FEET_PER_METER } from "./core";
import { creditHeightPx } from "./imagery";
import { findNature, type PhotoFound } from "./natureFind";
import type { OsmFeature } from "./osm";

export { findNature, type PhotoFound };

/** How far a traced outline may stray (pixels at about 30 cm): enough to drop the stair-steps. */
const SIMPLIFY_PX = 3;

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });

/** The photo (and its near-infrared band) as pixels, at about 30 cm a pixel: plenty for crowns,
 * and quick. */
export const photoPixels = async (url: string, widthFt: number, nirUrl?: string | null) => {
  const [img, nirImg] = await Promise.all([loadImage(url), nirUrl ? loadImage(nirUrl).catch(() => null) : null]);
  const widthM = widthFt / FEET_PER_METER;
  const w = Math.max(16, Math.round(Math.min(widthM / 0.3, 4096)));
  const h = Math.max(16, Math.round((w * img.naturalHeight) / img.naturalWidth));
  const read = (im: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(im, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  };
  const pixels = read(img);
  if (!pixels) return null;
  // (the photo's credit, drawn in its bottom strip as a dark box of white letters, would read as
  // dark, rough canopy: the strip is filled from the row above it, as the tree detector skips it)
  hideCredit(pixels, Math.ceil(creditHeightPx(img.naturalWidth) * (h / img.naturalHeight)) + 1);
  let nir: Uint8Array | undefined;
  const n = nirImg && read(nirImg);
  if (n) {
    nir = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) nir[i] = n.data[i * 4];
  }
  return { pixels, nir, w, h, mpp: widthM / w };
};

/** The bottom `rows` of a photo's pixels made like the row just above them. */
export const hideCredit = (px: { data: Uint8ClampedArray | Uint8Array; width: number; height: number }, rows: number) => {
  const { width: w, height: h, data } = px;
  const top = Math.max(0, h - Math.max(0, rows));
  if (top === 0 || top >= h) return;
  const src = (top - 1) * w * 4;
  for (let y = top; y < h; y++) data.copyWithin(y * w * 4, src, src + w * 4);
};

type Opts = { date?: string; lat?: number; waterOnly?: boolean; season?: string; canopy?: boolean };

/** findNature in a worker, or here where workers can't run. */
const findInWorker = (photo: NonNullable<Awaited<ReturnType<typeof photoPixels>>>, opts: Opts): Promise<PhotoFound> => {
  if (typeof Worker === "undefined") return Promise.resolve(findNature(photo, opts));
  return new Promise<PhotoFound>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./photoNature.worker.ts", import.meta.url), { type: "module" });
    } catch {
      resolve(findNature(photo, opts));
      return;
    }
    worker.onmessage = (e: MessageEvent<{ found?: PhotoFound; error?: string }>) => {
      worker.terminate();
      if (e.data.found) resolve(e.data.found);
      else reject(new Error(e.data.error ?? "Photo search failed"));
    };
    worker.onerror = ev => { ev.preventDefault(); worker.terminate(); try { resolve(findNature(photo, opts)); } catch (err) { reject(err); } };
    const data = photo.pixels.data.slice();
    const nir = photo.nir?.slice();
    worker.postMessage({ data, width: photo.w, height: photo.h, nir, mpp: photo.mpp, opts }, nir ? [data.buffer, nir.buffer] : [data.buffer]);
  });
};

/** Douglas-Peucker on a closed outline (pixels). */
const simplify = (pts: { x: number; y: number }[], tol: number): { x: number; y: number }[] => {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const A = pts[a], B = pts[b], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    let far = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i].x - A.x) * dy - (pts[i].y - A.y) * dx) / len;
      if (d > far) { far = d; at = i; }
    }
    if (far > tol && at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};

/** Pixels on the photo to a place on the earth, over the site's bounds. */
export const pixelToLatLon = (b: GeoBounds, w: number, h: number) => (p: { x: number; y: number }) => ({
  lat: b.north - (p.y / h) * (b.north - b.south),
  lon: b.west + (p.x / w) * (b.east - b.west)
});

/** What was found, as mapped features (woods and water areas), and the lone trees: where each
 * stands (lat/lon), its crown (m) and its height from its shadow (ft), where that shows. */
export const featuresFromFound = (found: PhotoFound, b: GeoBounds, mpp: number) => {
  const at = pixelToLatLon(b, found.w, found.h);
  const area = (kind: "woods" | "water", outline: { x: number; y: number }[]): OsmFeature | null => {
    const pts = simplify(outline, SIMPLIFY_PX);
    return pts.length >= 3 ? { geom: "area", kind, points: pts.map(at) } : null;
  };
  const features = [...found.woods.map(r => area("woods", r.outline)), ...found.water.map(r => area("water", r.outline))].filter((f): f is OsmFeature => !!f);
  const trees = found.trees.map(t => ({ ...at(t), crownM: t.radiusPx * mpp, heightFt: t.heightFt }));
  return { features, trees };
};

/** How bright the photo is inside an outline (its pixels' mean luma), sampled every `step` pixels. */
const meanInside = (outline: { x: number; y: number }[], px: { data: Uint8ClampedArray | Uint8Array; width: number; height: number }, step = 2) => {
  const xs = outline.map(p => p.x), ys = outline.map(p => p.y);
  const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(px.width - 1, Math.ceil(Math.max(...xs)));
  const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(px.height - 1, Math.ceil(Math.max(...ys)));
  let sum = 0, n = 0;
  for (let y = y0; y <= y1; y += step)
    for (let x = x0; x <= x1; x += step) {
      let inside = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const a = outline[i], b = outline[j];
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      if (!inside) continue;
      const k = (y * px.width + x) * 4;
      sum += 0.299 * px.data[k] + 0.587 * px.data[k + 1] + 0.114 * px.data[k + 2];
      n++;
    }
  return n ? sum / n : null;
};

/** The middling brightness of the whole photo (its median luma, every few pixels): on a yard,
 * the lawn's. */
const medianLuma = (px: { data: Uint8ClampedArray | Uint8Array }) => {
  const v: number[] = [];
  for (let k = 0; k < px.data.length; k += 4 * 7) v.push(0.299 * px.data[k] + 0.587 * px.data[k + 1] + 0.114 * px.data[k + 2]);
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] ?? 0;
};

/** Only stands of trees clearly darker than the lawn (shaded leaves are; a mown lawn's texture can
 * look rough but isn't darker): a yard's lawn never comes in as woods. */
export const DARKER_THAN_LAWN = 0.85;
export const darkWoods = (found: PhotoFound, px: { data: Uint8ClampedArray | Uint8Array; width: number; height: number }) => {
  const lawn = medianLuma(px);
  return { ...found, woods: found.woods.filter(r => { const m = meanInside(r.outline, px); return m != null && m < lawn * DARKER_THAN_LAWN; }) };
};

/** What the satellite photo shows: woods and water (as mapped features) and its lone trees with
 * their heights. `nir`: the photo's near-infrared band (an image of the same ground), which tells
 * leaves, shadows and water apart; `date`, `season` and `lat`: when and where it was taken (a
 * tree's shadow then says its height). */
export const natureFromPhoto = async (url: string, widthFt: number, bounds: GeoBounds, opts: { nir?: string | null; date?: string; season?: string } = {}) => {
  const photo = await photoPixels(url, widthFt, opts.nir);
  if (!photo) return { features: [] as OsmFeature[], trees: [] as ReturnType<typeof featuresFromFound>["trees"], nir: false };
  const found = darkWoods(await findInWorker(photo, { date: opts.date, lat: (bounds.north + bounds.south) / 2, season: opts.season }), photo.pixels);
  return { ...featuresFromFound(found, bounds, photo.mpp), nir: !!photo.nir };
};
