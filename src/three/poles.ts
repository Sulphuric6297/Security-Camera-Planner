// Street lights and utility poles (GlideLine's models, three/courseModels.ts `createAmenity`): made in
// feet, stretched to the pole's height, then scaled to plan units.
import * as THREE from "three";
import type { PoleItem } from "../types";

const mats = new Map<string, THREE.Material>();
const std = (color: string, roughness = 0.8, metalness = 0, emissive?: string) => {
  const key = `${color}:${roughness}:${metalness}:${emissive ?? ""}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(emissive ? { emissive, emissiveIntensity: 0.6 } : {}) });
    m.userData.shared = true;
    mats.set(key, m);
  }
  return m;
};
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
};
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 12) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  return mesh;
};

/** The usual height (ft) of each kind. */
export const POLE_HEIGHT_FT = { light: 18, utility: 32 } as const;

export const createPoleModel = (item: PoleItem, unitsPerFoot: number) => {
  const g = new THREE.Group();
  if (item.kind === "light") {
    // A light pole: its arm and the lamp at the end
    const paint = std("#2f3b35", 0.5, 0.4);
    g.add(cyl(0.28, 0.18, 18, paint));
    g.add(box(3, 0.2, 0.2, paint, 1.4, 17.9, 0));
    g.add(box(1.5, 0.45, 0.9, paint, 2.9, 17.7, 0));
    g.add(box(1.3, 0.05, 0.75, std("#fff6dc", 0.4, 0, "#fff1c4"), 2.9, 17.45, 0));
  } else {
    // A wooden utility pole, its crossarm and insulators
    const timber = std("#4f3b29", 0.95);
    g.add(cyl(0.45, 0.35, 32, timber));
    g.add(box(0.35, 0.35, 8, std("#5a4330", 0.95), 0, 29.5, 0));
    [-3.6, 0, 3.6].forEach(z => g.add(cyl(0.12, 0.12, 0.7, std("#7e8b82", 0.4, 0.2), 0, z ? 29.7 : 32, z, 8)));
  }
  const tall = (item.height ?? POLE_HEIGHT_FT[item.kind] * unitsPerFoot) / unitsPerFoot;
  g.scale.set(unitsPerFoot, unitsPerFoot * (tall / POLE_HEIGHT_FT[item.kind]), unitsPerFoot);
  g.name = item.kind === "light" ? "street-light" : "utility-pole";
  return g;
};

/** A power line along its line (plan units, place it at the origin): wooden poles at least every
 * 160 ft, each with its crossarm and insulators, and three wires sagging between them
 * (GlideLine's createPowerLine). `heightFt`: the poles' height. */
export const createPowerLineModel = (line: { x: number; y: number }[], groundAt: (x: number, y: number) => number, upf: number, heightFt = 30) => {
  const group = new THREE.Group();
  group.name = "power-line";
  if (line.length < 2) return group;
  const H = Math.max(15, Math.min(80, heightFt)) * upf;
  const poles: { p: { x: number; y: number }; across: { x: number; y: number } }[] = [];
  const dirAt = (i: number) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  };
  for (let i = 0; i < line.length; i++) {
    const d = dirAt(i);
    poles.push({ p: line[i], across: { x: -d.y, y: d.x } });
    const b = line[i + 1];
    if (!b) break;
    const a = line[i], span = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(span / (160 * upf));
    const dd = { x: (b.x - a.x) / (span || 1), y: (b.y - a.y) / (span || 1) };
    for (let k = 1; k < n; k++) poles.push({ p: { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, across: { x: -dd.y, y: dd.x } });
  }
  const wood = std("#4f3b29", 0.95), arm = std("#5a4330", 0.95), glass = std("#7e8b82", 0.4, 0.2);
  const at = (p: { x: number; y: number }, y: number) => new THREE.Vector3(p.x, groundAt(p.x, p.y) + y, p.y);
  const side = (p: { x: number; y: number }, a: { x: number; y: number }, e: number) => ({ x: p.x + a.x * e * upf, y: p.y + a.y * e * upf });
  for (const q of poles) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * upf, 0.45 * upf, H + 2.4 * upf, 8), wood);
    pole.position.copy(at(q.p, (H + 2.4 * upf) / 2));
    pole.castShadow = true;
    group.add(pole);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(8 * upf, 0.35 * upf, 0.35 * upf), arm);
    cross.position.copy(at(q.p, H));
    cross.rotation.y = -Math.atan2(q.across.y, q.across.x);
    cross.castShadow = true;
    group.add(cross);
    for (const e of [-3.6, 3.6]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * upf, 0.12 * upf, 0.7 * upf, 6), glass);
      ins.position.copy(at(side(q.p, q.across, e), H + 0.5 * upf));
      group.add(ins);
    }
  }
  // The wires: each span a curve hanging lowest in its middle
  const seg: number[] = [];
  const holds = (q: (typeof poles)[number]) => [at(side(q.p, q.across, -3.6), H + 0.8 * upf), at(q.p, H + 2.2 * upf), at(side(q.p, q.across, 3.6), H + 0.8 * upf)];
  for (let i = 0; i + 1 < poles.length; i++) {
    const A = holds(poles[i]), B = holds(poles[i + 1]);
    const span = A[1].distanceTo(B[1]), sag = 0.5 * upf + span * 0.025;
    for (let w = 0; w < 3; w++) {
      let prev: THREE.Vector3 | null = null;
      for (let k = 0; k <= 12; k++) {
        const t = k / 12, p = A[w].clone().lerp(B[w], t);
        p.y -= sag * 4 * t * (1 - t);
        if (prev) seg.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
        prev = p;
      }
    }
  }
  if (seg.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    const wires = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2a2a2a" }));
    wires.name = "power-wires";
    group.add(wires);
  }
  return group;
};
