// Where grass blades grow in 3D (three/grass), worked out from the plan: lawn where the aerial
// photo's cover mask says lawn (see lib/geo/landCover) and where grass is painted on; never on
// other painted ground, driveways, walkways, patios or under buildings. Everything here is in
// feet (the grass works in feet; the view scales it to plan units).
import { heightAt, buildingWorldPoints } from "../lib/planGeom";
import { GROUND_MATERIALS, PAINT_CELL_FT } from "../lib/groundPaint";
import { GRASS, type GrassMaps, type GrassTerrain } from "../three/grass";
import type { BuildingItem } from "../types";
import type { ViewDoc } from "./types";

/** The photo's cover mask as the ground has it: red = lawn, rows bottom-up, over the photo's rectangle. */
export type CoverMask = { data: ArrayLike<number>; width: number; height: number };

/** How tall a lawn is (ft): mown. */
const LAWN_FT = GRASS.fairway * 1.4;
/** The blades' own color where the photo has none (painted grass). */
const LAWN_COLOR = "#5b7f37";
const GRASS_PAINT = GROUND_MATERIALS.findIndex(m => m.id === "grass") + 1;

/** The grass maps for a plan, or null where nothing grows (no lawn on the photo, none painted). */
export const grassMaps = (doc: ViewDoc, cover: CoverMask | null): GrassMaps | null => {
  if (typeof document === "undefined") return null;
  const upf = doc.unitsPerFoot || 1;
  const paint = doc.groundPaint ?? {};
  const painted = Object.keys(paint).some(k => paint[k] === GRASS_PAINT);
  if (!cover && !painted) return null;
  const wFt = doc.canvas.width / upf, hFt = doc.canvas.height / upf;
  // (a pixel a foot, at most 2048 across)
  const k = Math.min(1, 2048 / Math.max(wFt, hFt));
  const W = Math.max(1, Math.round(wFt * k)), H = Math.max(1, Math.round(hFt * k));
  const field = document.createElement("canvas");
  field.width = W;
  field.height = H;
  const g = field.getContext("2d", { willReadFrequently: true })!;
  const img = g.createImageData(W, H);
  const d = img.data;
  const tall = Math.round((LAWN_FT / GRASS.max) * 255);
  for (let i = 3; i < d.length; i += 4) d[i] = 255;
  // Lawn on the photo
  if (cover) {
    const r = doc.background.rect;
    const x0 = r.x / upf, y0 = r.y / upf, rw = r.width / upf, rh = r.height / upf;
    for (let py = 0; py < H; py++) {
      const v = ((py + 0.5) / k - y0) / rh;
      if (v < 0 || v >= 1) continue;
      // (the mask's rows run bottom-up)
      const cy = cover.height - 1 - Math.min(cover.height - 1, Math.floor(v * cover.height));
      for (let px = 0; px < W; px++) {
        const u = ((px + 0.5) / k - x0) / rw;
        if (u < 0 || u >= 1) continue;
        const cx = Math.min(cover.width - 1, Math.floor(u * cover.width));
        const lawn = cover.data[(cy * cover.width + cx) * 4];
        const o = (py * W + px) * 4;
        d[o] = tall;
        d[o + 1] = lawn;
      }
    }
  }
  // Painted ground: grass grows on painted grass, nothing on the rest
  const cellFt = PAINT_CELL_FT;
  for (const key in paint) {
    const [i, j] = key.split(",").map(Number);
    const grows = paint[key] === GRASS_PAINT;
    const ax = Math.floor(i * cellFt * k), ay = Math.floor(j * cellFt * k);
    const bx = Math.max(ax + 1, Math.floor((i + 1) * cellFt * k)), by = Math.max(ay + 1, Math.floor((j + 1) * cellFt * k));
    for (let py = Math.max(0, ay); py < Math.min(H, by); py++) {
      for (let px = Math.max(0, ax); px < Math.min(W, bx); px++) {
        const o = (py * W + px) * 4;
        d[o] = grows ? tall : 0;
        d[o + 1] = grows ? 255 : 0;
      }
    }
  }
  g.putImageData(img, 0, 0);
  // None under buildings or on paving
  g.fillStyle = "#000";
  for (const it of doc.items) {
    if (it.type !== "building" && it.type !== "paving") continue;
    const pts = buildingWorldPoints(it as unknown as BuildingItem);
    if (pts.length < 3) continue;
    g.beginPath();
    pts.forEach((p, n) => (n ? g.lineTo((p.x / upf) * k, (p.y / upf) * k) : g.moveTo((p.x / upf) * k, (p.y / upf) * k)));
    g.closePath();
    g.fill();
    // (and a little way round it: the map is a foot to a pixel, blurred between, and no blade
    // should stand on a driveway's or a wall's edge)
    g.lineWidth = 2 * k;
    g.strokeStyle = "#000";
    g.stroke();
  }
  const color = document.createElement("canvas");
  color.width = color.height = 4;
  const cg = color.getContext("2d")!;
  cg.fillStyle = LAWN_COLOR;
  cg.fillRect(0, 0, 4, 4);
  return { field, color, rect: { x: 0, y: 0, width: wFt, height: hFt } };
};

/** The ground's heights (ft) at the terrain mesh's corners, as the blades stand on them. */
export const grassTerrain = (doc: ViewDoc): GrassTerrain => {
  const upf = doc.unitsPerFoot || 1;
  const { width, height } = doc.canvas;
  const grid = doc.gridSize || 20;
  const nx = Math.max(1, Math.round(width / grid)), ny = Math.max(1, Math.round(height / grid));
  const cols = nx + 1, rows = ny + 1;
  const heights = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) heights[j * cols + i] = heightAt(doc.heights, doc.gridSize, (i / nx) * width, (j / ny) * height) / upf;
  }
  return { heights, cols, rows, x: 0, y: 0, width: width / upf, height: height / upf };
};
