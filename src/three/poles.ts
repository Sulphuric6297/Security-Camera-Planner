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
