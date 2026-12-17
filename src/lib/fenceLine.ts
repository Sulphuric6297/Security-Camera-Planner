// Points along a drawn line (a fence or a wall), from GlideLine's built things.
type P = { x: number; y: number };

export type PathSample = { x: number; y: number; s: number; angle: number };

/** Points about every `step` ft along a polyline and at each of its corners, with the direction
 * there (at a corner: halfway between the two legs). */
export const samplePath = (pts: P[], step: number): PathSample[] => {
  const out: PathSample[] = [];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-6) continue;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = out.length ? 1 : 0; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, s: s + (len * k) / n, angle: ang });
    s += len;
  }
  // Corners: the direction halfway between the legs
  for (let i = 1; i + 1 < out.length; i++) {
    const a = out[i - 1], b = out[i + 1];
    if (Math.abs(a.angle - out[i].angle) > 1e-6 || Math.abs(b.angle - out[i].angle) > 1e-6) out[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return out;
};


/** A fence's line in plan units (its path is in its own frame). */
export const fenceLine = (f: { x: number; y: number; rotation: number; path?: P[] }): P[] => {
  const a = (f.rotation * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  return (f.path ?? []).map(p => ({ x: f.x + p.x * cos - p.y * sin, y: f.y + p.x * sin + p.y * cos }));
};

/** What a fence does to cameras' views: a solid one (boards, a wall, a hedge) blocks below its top, as a
 * building's walls do; rails and chain link are seen through (null). */
export const fenceBlocker = (f: { id: string; x: number; y: number; rotation: number; path?: P[]; fenceStyle?: string; fenceHeight?: number }) => {
  const style = f.fenceStyle ?? "boards";
  if (style !== "boards" && style !== "wall" && style !== "hedge") return null;
  const line = fenceLine(f);
  if (line.length < 2) return null;
  const walls: [P, P][] = [];
  for (let i = 0; i + 1 < line.length; i++) walls.push([line[i], line[i + 1]]);
  return { kind: "building" as const, id: f.id, points: line, walls, heightFt: f.fenceHeight ?? 6 };
};
