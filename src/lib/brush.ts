// The ground brush (GlideLine's): one dab raises, lowers, flattens, smooths or puts back the ground
// under it, soft at its edge so what's painted blends into the ground round it. Heights are kept at
// grid points ("x,y" keys in plan units, a multiple of the grid each), changed in place.
type P = { x: number; y: number };

export type GroundBrush = "raise" | "lower" | "flatten" | "smooth" | "restore";

export const GROUND_BRUSHES: { value: GroundBrush; label: string; title: string }[] = [
  { value: "raise", label: "Raise", title: "Builds the ground up under the brush (Shift: lowers)" },
  { value: "lower", label: "Lower", title: "Digs the ground down under the brush" },
  { value: "flatten", label: "Flatten", title: "Levels the ground to the height where the stroke starts" },
  { value: "smooth", label: "Smooth", title: "Evens out bumps and steps, keeping the overall slope" },
  { value: "restore", label: "Restore", title: "Puts the ground back to its height as imported, wherever you've changed it" }
];

/** How much a brush does at a distance from its middle: all of it there, none at its edge, easing
 * out in between (a cosine), so a stroke leaves no step at its edge. */
export const falloff = (d: number, r: number) => (d >= r ? 0 : 0.5 * (1 + Math.cos((Math.PI * d) / r)));

/** How much one dab does at its middle: raise and lower, plan units of height (strength 1 to 10:
 * an eighth of a foot each); flatten, smooth and restore, how far toward their goal (0 to 1). */
export const dabAmount = (brush: GroundBrush, strength: number, unitsPerFoot: number) =>
  brush === "raise" || brush === "lower" ? strength * 0.12 * unitsPerFoot
  // (restore goes twice as far a dab: at full strength the ground under most of the brush is back
  // as it came in with one pass)
  : brush === "restore" ? Math.min(1, strength * 0.1)
  : Math.min(1, strength * 0.05);

/**
 * One dab at `at` (plan units). `level`: the height flatten levels to. Grid points outside the
 * site are left alone. `original`: each changed point's height before its first change (the
 * imported ground); restore moves a point back toward it, and a point back where it was drops out.
 */
export const dab = (heights: Record<string, number>, grid: number, width: number, height: number, at: P, radius: number, brush: GroundBrush, amount: number, level = 0, original?: Record<string, number>) => {
  const g = grid || 20;
  const i0 = Math.max(0, Math.floor((at.x - radius) / g)), i1 = Math.min(Math.floor(width / g), Math.ceil((at.x + radius) / g));
  const j0 = Math.max(0, Math.floor((at.y - radius) / g)), j1 = Math.min(Math.floor(height / g), Math.ceil((at.y + radius) / g));
  const key = (i: number, j: number) => `${i * g},${j * g}`;
  const hAt = (i: number, j: number) => heights[key(i, j)] ?? 0;
  // (smoothing reads the heights as they were before this dab)
  const before = brush === "smooth" ? new Map<string, number>() : null;
  if (before) for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) before.set(key(i, j), hAt(i, j));
  const was = (i: number, j: number) => before!.get(key(i, j)) ?? hAt(i, j);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const w = falloff(Math.hypot(i * g - at.x, j * g - at.y), radius);
    if (w <= 0) continue;
    const k = key(i, j), h = hAt(i, j);
    let next = h;
    if (brush === "raise") next = h + amount * w;
    else if (brush === "lower") next = h - amount * w;
    else if (brush === "flatten") next = h + (level - h) * Math.min(1, amount * w);
    else if (brush === "restore") {
      const was0 = original?.[k];
      if (was0 === undefined) continue;
      // (firm all under the brush, not only at its middle: "put it back" should put it back)
      next = h + (was0 - h) * Math.min(1, amount * 1.5 * (0.3 + 0.7 * w));
      if (Math.abs(next - was0) < 0.02) { if (was0 === 0) delete heights[k]; else heights[k] = was0; delete original![k]; continue; }
    } else {
      let sum = 0, n = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { sum += was(i + a, j + b); n++; }
      next = h + (sum / n - h) * Math.min(1, amount * w);
    }
    if (original && !(k in original)) original[k] = h;
    const r = Math.round(next * 100) / 100;
    if (Math.abs(r) < 0.001) delete heights[k];
    else heights[k] = r;
  }
};
