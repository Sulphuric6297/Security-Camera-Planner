// Trees: real-looking trees grown by ez-tree through the shared tree kit (three/treeKit and
// three/ezShapes, from GlideLine): photographed bark and leaves on a branching skeleton, in a
// close, a middle and a far version by distance from the camera. Palms keep the hand-built palm
// (ez-tree has none).
import * as THREE from "three";
import { ezLoaded, presetFor, specOf, speciesOfPreset, type TreeSpec } from "./ezShapes";
import { clamp } from "../constants";
import type { TreeItem } from "../types";
import { treeMeshes, variantOf, type TreeShape, forestDetail, midOf } from "./treeKit";
import { createClassicTree } from "./models";

/** Each species' leaves against the tree's color: hue, saturation and lightness moved a little
 * (a birch's and a willow's lighter, a spruce's bluer and darker). */
const SPECIES_TINT: Record<string, [number, number, number]> = {
  oak: [0, 0, 0], ash: [0.01, 0, 0.02], maple: [-0.01, 0.04, 0], aspen: [0.02, 0.02, 0.05], birch: [0.02, -0.02, 0.07],
  willow: [0.03, 0.03, 0.07], pear: [-0.005, 0.06, 0.05], beech: [0.015, 0.05, 0.03], pine: [0, 0, 0], tallpine: [0.01, 0.02, 0.03], spruce: [0.04, -0.06, -0.04], cedar: [-0.01, -0.03, -0.02]
};

/** Where a tree gives way to its middle and far versions, ft from the camera. */
const switchesAt = () => (forestDetail.all ? [Infinity, Infinity] : [forestDetail.nearFt, midOf(forestDetail.nearFt)]);

/** The trees under `root` switch where forestDetail says now (it changed since they were made). */
export function retuneTrees(root: THREE.Object3D) {
  const [mid, far] = switchesAt();
  root.traverse(o => {
    if (!(o as THREE.LOD).isLOD || !o.userData.tree) return;
    const levels = (o as THREE.LOD).levels;
    levels[1].distance = mid;
    levels[2].distance = far;
  });
}

export const getTreeSignature = (item: TreeItem) =>
  // (grown again once ez-tree has loaded: the hand-built trees stand in till then)
  `${ezLoaded() ? "ez" : "classic"}|${item.radius}|${item.height ?? 30}|${item.width ?? 1}|${item.treeType ?? "deciduous"}|${item.color}|${item.variant ?? ""}|${item.leaf ?? ""}|` +
  JSON.stringify([item.species, item.seed, item.crownBase, item.lean, item.leanDir, item.limbs, item.trunk, item.fullness]);

/** The ez-tree shape a tree item grows as. */
export const shapeOfItem = (item: TreeItem): TreeShape =>
  item.treeType === "conifer" ? "conifer" : item.treeType === "bush" ? "bush" : "broadleaf";

/** What a tree item is grown from: its pool shape when untouched, else its own spec. */
export const itemSpec = (item: TreeItem, shape: TreeShape, variant: number, height: number): TreeSpec | undefined => {
  const own = item.species !== undefined || item.seed !== undefined || item.crownBase !== undefined || item.limbs !== undefined || item.trunk !== undefined || item.fullness !== undefined;
  if (!own) return undefined;
  const pool = specOf(shape, variant);
  // (its own preset until a species is picked: a setting changed doesn't grow it anew)
  const preset = item.species !== undefined && item.species !== speciesOfPreset(shape, pool.preset) ? presetFor(shape, item.species, height) : pool.preset;
  return { preset, seed: item.seed ?? pool.seed, crownBase: item.crownBase, limbs: item.limbs, trunk: item.trunk, fullness: item.fullness };
};

/** Leaf color for a tree from its color: lifted to a real crown's lightness, varied a little. */
export const foliageTint = (color: string, rand: () => number) => {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return c.setHSL(hsl.h + (rand() - 0.5) * 0.04, clamp(hsl.s * (0.9 + rand() * 0.25), 0.22, 0.62), clamp(hsl.l * 1.3 + 0.07 + (rand() - 0.5) * 0.08, 0.2, 0.5));
};

export const create3dTree = (item: TreeItem): THREE.Group => {
  if (item.treeType === "palm") return createClassicTree(item);
  const treeHeight = item.height ?? 30;
  const widthMultiplier = item.width ?? 1;
  // Deterministic per-tree variation
  const seed = item.id.split("").reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const rand = (i: number) => {
    const x = Math.sin(seed * 0.0001 + i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  let k = 70;
  const next = () => rand(k++);
  const shape = shapeOfItem(item);
  const height = shape === "bush" ? Math.min(treeHeight, Math.max(3, item.radius * 1.2)) : treeHeight;
  let tint: THREE.Color;
  if (item.leaf) tint = new THREE.Color(item.leaf);
  else {
    tint = foliageTint(item.color, next);
    // (a pine darker and bluer)
    if (shape === "conifer") tint.offsetHSL(0.03, -0.06, -0.08);
    if (item.species && SPECIES_TINT[item.species]) tint.offsetHSL(...SPECIES_TINT[item.species]);
  }
  // (close, middle and far versions, by distance from the camera)
  const variant = item.variant ?? variantOf(item.id, shape), w = item.radius * 2 * widthMultiplier;
  const spec = itemSpec(item, shape, variant, height);
  const lod = new THREE.LOD();
  const [mid, far] = switchesAt();
  lod.addLevel(treeMeshes(shape, variant, height, w, tint, "near", false, spec), 0);
  lod.addLevel(treeMeshes(shape, variant, height, w, tint, "mid", false, spec), mid);
  lod.addLevel(treeMeshes(shape, variant, height, w, tint, "far", false, spec), far);
  lod.userData.tree = true;
  // (a tree grown from the pool's shapes, nothing of its own: camera pictures draw it with the
  // others, instanced; see SiteView's tree batch)
  if (!spec) lod.userData.pool = { shape, variant, height };
  // Its lean: tilted over about its foot (the plan's north is -z; the turn is undone so the lean
  // keeps its compass direction whichever way the tree is turned)
  const tilt = new THREE.Group();
  if (item.lean) {
    const dir = ((item.leanDir ?? 0) + (item.rotation ?? 0)) * (Math.PI / 180);
    tilt.rotation.set(-Math.cos(dir) * item.lean * (Math.PI / 180), 0, -Math.sin(dir) * item.lean * (Math.PI / 180), "XZY");
  }
  tilt.add(lod);
  const group = new THREE.Group();
  group.add(tilt);
  group.position.set(item.x, 0, item.y);
  group.rotation.y = -THREE.MathUtils.degToRad(item.rotation);
  return group;
};
