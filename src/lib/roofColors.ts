// Each building's roof color, read from the aerial photo (GlideLine's lib/geo/roofColors and
// buildingParts): its pixels a few feet in from its outline (not its edge or the ground beside it),
// shade and leaves left out, the sunlit half's middle color; then made a roof color by how it
// compares with the site's other roofs (a photo's exposure and tint differ from place to place;
// most roofs are gray), snapped to one of the roof colors below.
type P = { x: number; y: number };

export type Swatch = { name: string; color: string };
export const ROOF_COLORS: Swatch[] = [
  ["Black", "#232426"], ["Charcoal", "#38393b"], ["Weathered gray", "#5d5c59"], ["Light gray", "#8c8b87"], ["White", "#d8d8d4"], ["Slate blue", "#4a5563"],
  ["Brown", "#4f3d30"], ["Cedar", "#765943"], ["Tan", "#a8987a"], ["Terracotta", "#a8552f"], ["Barn red", "#7f2a24"], ["Forest", "#3c4d3b"]
].map(([name, color]) => ({ name, color }));
export const roofColorOf = (name: string) => ROOF_COLORS.find(s => s.name === name)?.color ?? "#38393b";

/** sRGB (0..255) to CIE Lab. */
export const roofLab = ([r, g, b]: [number, number, number]): [number, number, number] => {
  const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), Y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), Z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
};

/** A roof's color name from its color on the photo: grays by how light (against `mid`, the site's
 * middle roof's lightness, taken as a mid-gray roof's), colors by their hue, with `cast` (the site's
 * middle roof's tint) taken out. Red metal fades to pink from the air; brown shingles show only a
 * little color. */
export const snapRoof = (rgb: [number, number, number], mid = 56, cast: [number, number] = [0, 0]) => {
  const [L0, a0, b0] = roofLab(rgb);
  const L = L0 - mid + 56, a = a0 - cast[0], b = b0 - cast[1];
  const C = Math.hypot(a, b), h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  if (C >= 13 && (h < 55 || h >= 340)) return L < 52 ? "Barn red" : "Terracotta";
  // (each swatch as it renders under the scene's light, about 1.4 times its own color, against the
  // photo's own lightness: the cut-offs are the middles between them. Against the swatches' own
  // colors, a dark gray roof on the photo came out black)
  if (C >= 9 && h >= 55 && h < 105) return L < 46 ? "Brown" : L < 67 ? "Cedar" : "Tan";
  if (C >= 12 && h >= 105 && h < 190) return "Forest";
  if (C >= 12 && h >= 190) return "Slate blue";
  return L < 27 ? "Black" : L < 44 ? "Charcoal" : L < 66 ? "Weathered gray" : L < 82 ? "Light gray" : "White";
};

const inside = (p: P, poly: P[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};
const edgeDist = (p: P, poly: P[]) => {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    d = Math.min(d, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
  }
  return d;
};

/** The roof colors (by building id, a color) of the buildings the photo shows clearly. `outlines`
 * are in plan units; the photo lies over `rect` (plan units); `upf` plan units per foot. */
export const roofColorsFromPhoto = async (outlines: { id: string; points: P[] }[], photoUrl: string, rect: { x: number; y: number; width: number; height: number }, upf: number) => {
  // (one pixel a foot)
  const w = Math.max(16, Math.round(rect.width / upf)), h = Math.max(16, Math.round(rect.height / upf));
  const img = new Image();
  img.src = photoUrl;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  const read = new Map<string, [number, number, number]>();
  for (const o of outlines) {
    const poly = o.points.map(p => ({ x: (p.x - rect.x) / upf, y: (p.y - rect.y) / upf }));
    const xs = poly.map(p => p.x), ys = poly.map(p => p.y);
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(w - 1, Math.ceil(Math.max(...xs))), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)));
    if (x1 - x0 < 6 || y1 - y0 < 6) continue;
    const step = Math.max(1, Math.round(Math.sqrt(((x1 - x0) * (y1 - y0)) / 2500)));
    let all = 0;
    const kept: [number, number, number, number][] = [];
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
      const p = { x: x + 0.5, y: y + 0.5 };
      if (!inside(p, poly) || edgeDist(p, poly) < 3) continue;
      all++;
      const k = (y * w + x) * 4, R = px[k], G = px[k + 1], B = px[k + 2], L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      if (L < 28) continue; // (shade)
      if (2 * G - R - B > 18 && G > R) continue; // (leaves over it)
      kept.push([R, G, B, L]);
    }
    if (all < 12 || kept.length / all < 0.35) continue;
    kept.sort((a, b) => b[3] - a[3]);
    const lit = kept.slice(0, Math.max(6, Math.ceil(kept.length / 2)));
    const med = (i: number) => { const v = lit.map(q => q[i]).sort((a, b) => a - b); return v[v.length >> 1]; };
    read.set(o.id, [med(0), med(1), med(2)]);
  }
  const labs = [...read.values()].map(roofLab);
  const out = new Map<string, string>();
  if (!labs.length) return out;
  const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };
  // (with only a few roofs, they're taken as they are)
  const mid = labs.length >= 5 ? median(labs.map(l => l[0])) : 56, cast: [number, number] = labs.length >= 5 ? [median(labs.map(l => l[1])), median(labs.map(l => l[2]))] : [0, 0];
  for (const [id, rgb] of read) out.set(id, roofColorOf(snapRoof(rgb, mid, cast)));
  return out;
};
