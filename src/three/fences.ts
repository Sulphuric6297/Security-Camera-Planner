// Fences and walls in 3D (from GlideLine's built things): wooden posts and rails, a solid board
// (privacy) fence, chain link on galvanized posts (the real wire: loafbrr's Chainlink Fence Modular
// Kit, CC0, public/parts/fence), and a stone or block wall. All in feet along a line in plan feet;
// the view scales them to plan units.
import * as THREE from "three";
import type { FenceStyle } from "../types";
import { samplePath } from "../lib/fenceLine";
import { onLookLoaded } from "./buildingLook";
import { Forest, VARIANTS, type TreeSpot } from "./treeKit";
import { foliageTint } from "./trees";

type P = { x: number; y: number };
type Ground = (x: number, y: number) => number;
const V3 = THREE.Vector3;
type V = THREE.Vector3;

// ------------------------------------------------------------------ materials

type MatKey = "deck" | "timber" | "stone" | "concrete";

/** A small seeded random generator, so the textures come out the same every time. */
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A texture painted on a canvas, `fu` × `fv` feet, repeating. */
const paint = (w: number, h: number, fu: number, fv: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, seed: number) => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  draw(g, rng(seed));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1 / fu, 1 / fv);
  tex.anisotropy = 8;
  tex.userData.shared = true;
  return tex;
};

const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h.toFixed(1)},${(s * 100).toFixed(1)}%,${(l * 100).toFixed(1)}%,${a})`;

/** Fine streaks along a board (its grain), across `len` pixels, between `a` and `b` on the other axis. */
const grain = (g: CanvasRenderingContext2D, r: () => number, along: "x" | "y", a: number, b: number, len: number, n: number) => {
  for (let i = 0; i < n; i++) {
    const at = a + r() * (b - a);
    const dark = r() < 0.6;
    g.strokeStyle = dark ? `rgba(40,26,14,${0.05 + r() * 0.12})` : `rgba(255,240,215,${0.04 + r() * 0.08})`;
    g.lineWidth = 0.6 + r() * 1.4;
    g.beginPath();
    const wav = r() * 2.5, ph = r() * 6.3, fr = 0.004 + r() * 0.02;
    for (let t = 0; t <= len; t += 8) {
      const off = at + Math.sin(t * fr + ph) * wav;
      if (along === "x") (t ? g.lineTo(t, off) : g.moveTo(t, off));
      else (t ? g.lineTo(off, t) : g.moveTo(off, t));
    }
    g.stroke();
  }
};

const painters: Record<MatKey, () => THREE.Texture | null> = {
  // Deck boards across a bridge (seams across u): weathered gray-brown, a few butt joints and knots
  deck: () => paint(512, 256, 8, 4, (g, r) => {
    const bw = 32;
    for (let x = 0; x < 512; x += bw) {
      const l = 0.43 + r() * 0.17;
      g.fillStyle = hsl(30 + r() * 10, 0.16 + r() * 0.12, l);
      g.fillRect(x, 0, bw, 256);
      grain(g, r, "y", x + 2, x + bw - 2, 256, 14);
      if (r() < 0.5) { const y = r() * 256; g.fillStyle = "rgba(30,20,12,.65)"; g.fillRect(x, y, bw, 2); }
      if (r() < 0.35) { g.fillStyle = "rgba(60,38,20,.45)"; g.beginPath(); g.ellipse(x + 6 + r() * (bw - 12), r() * 256, 2.5, 4.5, 0, 0, 7); g.fill(); }
      // The gap between boards, and the light on each board's edge
      g.fillStyle = "rgba(24,16,10,.9)";
      g.fillRect(x, 0, 3, 256);
      g.fillStyle = "rgba(255,245,225,.12)";
      g.fillRect(x + 3, 0, 2, 256);
    }
  }, 11),
  // Timber: posts, rails and beams, the grain along u
  timber: () => paint(512, 64, 8, 1, (g, r) => {
    g.fillStyle = hsl(28, 0.26, 0.33);
    g.fillRect(0, 0, 512, 64);
    grain(g, r, "x", 0, 64, 512, 40);
  }, 12),
  // Stone: courses of blocks of many lengths, mortar between, each block lit from above
  stone: () => paint(512, 512, 6, 6, (g, r) => {
    g.fillStyle = "#4a443c";
    g.fillRect(0, 0, 512, 512);
    const heights: number[] = [];
    let y = 0;
    while (y < 512) {
      let hh = 46 + Math.floor(r() * 36);
      if (512 - (y + hh) < 40) hh = 512 - y;
      heights.push(hh);
      y += hh;
    }
    y = 0;
    for (const hh of heights) {
      let x = -Math.floor(r() * 120);
      const start = x;
      while (x < start + 512) {
        const bl = Math.min(start + 512 - x, 70 + Math.floor(r() * 120));
        const tone = 0.33 + r() * 0.16, hue = 30 + r() * 14, sat = 0.04 + r() * 0.08;
        for (const sx of [x, x + 512, x - 512]) {
          g.fillStyle = hsl(hue, sat, tone);
          g.fillRect(sx + 3, y + 3, bl - 6, hh - 6);
          g.fillStyle = "rgba(255,255,255,.14)";
          g.fillRect(sx + 3, y + 3, bl - 6, 4);
          g.fillStyle = "rgba(0,0,0,.18)";
          g.fillRect(sx + 3, y + hh - 7, bl - 6, 4);
        }
        x += bl;
      }
      y += hh;
    }
    // Grit
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.12})` : `rgba(255,255,255,${r() * 0.1})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2);
    }
  }, 13),
  // Concrete: light, a little mottled and speckled
  concrete: () => paint(256, 256, 8, 8, (g, r) => {
    g.fillStyle = "#b8b3a9";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "60,55,48" : "255,255,250"},${r() * 0.05})`;
      g.beginPath();
      g.arc(r() * 256, r() * 256, 4 + r() * 18, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${r() * 0.12})`;
      g.fillRect(r() * 256, r() * 256, 1, 1);
    }
  }, 17)
};

const mats = new Map<MatKey, THREE.Material>();
/** The built things' own materials (weathered deck boards, timber, stone, concrete), their
 * pictures repeating by the foot: for whatever else is built of them (a basket's mount). */
export const builtMaterial = (key: MatKey) => material(key);
const material = (key: MatKey) => {
  let m = mats.get(key);
  if (m) return m;
  const map = painters[key]();
  const fallback: Record<MatKey, string> = { deck: "#8d7a62", timber: "#5a4330", stone: "#8c857a", concrete: "#b8b3a9" };
  m = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : fallback[key], map, roughness: 0.92 });
  m.userData.shared = true;
  mats.set(key, m);
  return m;
};

// ------------------------------------------------------------------ geometry

/** Triangles for one material, merged into one geometry. Coordinates are world (x, y up, z). */
class Mesher {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];

  /** A triangle, turned to face `out` if given; `uv` per corner (feet). */
  tri(a: V, b: V, c: V, uv: [number, number][], out?: V) {
    const n = new V3().subVectors(b, a).cross(new V3().subVectors(c, a));
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    let ua = uv[0], ub = uv[1], uc = uv[2];
    if (out && n.dot(out) < 0) {
      [b, c] = [c, b];
      [ub, uc] = [uc, ub];
      n.negate();
    }
    for (const [p, t] of [[a, ua], [b, ub], [c, uc]] as [V, [number, number]][]) {
      this.pos.push(p.x, p.y, p.z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(t[0], t[1]);
    }
  }

  /** A triangle with a normal at each corner (round things, shaded smooth), turned to face them. */
  smooth(p: [V, V, V], n: [V, V, V], uv: [number, number][]) {
    const f = new V3().subVectors(p[1], p[0]).cross(new V3().subVectors(p[2], p[0]));
    if (f.lengthSq() < 1e-12) return;
    for (const i of f.dot(n[0].clone().add(n[1]).add(n[2])) < 0 ? [0, 2, 1] : [0, 1, 2]) {
      this.pos.push(p[i].x, p[i].y, p[i].z);
      this.nor.push(n[i].x, n[i].y, n[i].z);
      this.uv.push(uv[i][0], uv[i][1]);
    }
  }

  /** A four-cornered face a-b-c-d (in order round its edge). */
  quad(a: V, b: V, c: V, d: V, uv: [number, number][], out?: V) {
    this.tri(a, b, c, [uv[0], uv[1], uv[2]], out);
    this.tri(a, c, d, [uv[0], uv[2], uv[3]], out);
  }

  /** A box around `c`: half sizes along `ex`, `ey` and `ez` (unit vectors at right angles). */
  box(c: V, ex: V, ey: V, ez: V, hx: number, hy: number, hz: number) {
    const ax: [V, number][] = [[ex, hx], [ey, hy], [ez, hz]];
    for (let i = 0; i < 3; i++) {
      const [A, ha] = ax[i], [B, hb] = ax[(i + 1) % 3], [C, hc] = ax[(i + 2) % 3];
      for (const s of [-1, 1]) {
        const f = (sb: number, sc: number) => c.clone().addScaledVector(A, s * ha).addScaledVector(B, sb * hb).addScaledVector(C, sc * hc);
        // Texture along the face's longer side
        const uvs: [number, number][] = hb >= hc
          ? [[0, 0], [2 * hb, 0], [2 * hb, 2 * hc], [0, 2 * hc]]
          : [[0, 0], [0, 2 * hb], [2 * hc, 2 * hb], [2 * hc, 0]];
        this.quad(f(-1, -1), f(1, -1), f(1, 1), f(-1, 1), uvs, A.clone().multiplyScalar(s));
      }
    }
  }

  get empty() {
    return !this.pos.length;
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geo.computeBoundingSphere();
    return geo;
  }
}

const UP = new V3(0, 1, 0);
const w3 = (p: P, y: number) => new V3(p.x, y, p.y);

/**
 * A solid along a path: at each point a cross-section from `lo[i]` to `hi[i]` high, `off` to the
 * side of the path and `half` either way of that (mitered at corners). Open paths get end caps;
 * `closed` runs round a loop.
 */
const sweep = (m: Mesher, pts: P[], lo: number[], hi: number[], off: number, half: number, closed = false, top = true) => {
  const n = pts.length;
  if (n < 2) return;
  const dirOf = (a: P, b: P) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
  const L: V[] = [], R: V[] = [], LH: V[] = [], RH: V[] = [], nrm: V[] = [], s: number[] = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const prev = closed ? pts[(i + n - 1) % n] : pts[Math.max(0, i - 1)], next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
    const d1 = dirOf(i === 0 && !closed ? pts[0] : prev, i === 0 && !closed ? next : pts[i]);
    const d2 = dirOf(i === n - 1 && !closed ? prev : pts[i], i === n - 1 && !closed ? pts[i] : next);
    const n1 = { x: -d1.y, y: d1.x }, n2 = { x: -d2.y, y: d2.x };
    let nx = n1.x + n2.x, ny = n1.y + n2.y;
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl; ny /= nl;
    const k = 1 / Math.max(0.35, nx * n1.x + ny * n1.y);
    const p = pts[i];
    const at = (o: number) => ({ x: p.x + nx * o * k, y: p.y + ny * o * k });
    L.push(w3(at(off + half), lo[i])); R.push(w3(at(off - half), lo[i]));
    LH.push(w3(at(off + half), hi[i])); RH.push(w3(at(off - half), hi[i]));
    nrm.push(new V3(nx, 0, ny));
    if (i) acc += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    s.push(acc);
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n;
    const s0 = s[i], s1 = j === 0 ? acc + Math.hypot(pts[0].x - pts[n - 1].x, pts[0].y - pts[n - 1].y) : s[j];
    const out = nrm[i].clone().add(nrm[j]).normalize();
    if (top) m.quad(LH[i], LH[j], RH[j], RH[i], [[s0, half], [s1, half], [s1, -half], [s0, -half]], UP);
    m.quad(L[i], L[j], LH[j], LH[i], [[s0, lo[i]], [s1, lo[j]], [s1, hi[j]], [s0, hi[i]]], out);
    m.quad(R[i], R[j], RH[j], RH[i], [[s0, lo[i]], [s1, lo[j]], [s1, hi[j]], [s0, hi[i]]], out.clone().negate());
    m.quad(L[i], L[j], R[j], R[i], [[s0, half], [s1, half], [s1, -half], [s0, -half]], UP.clone().negate());
  }
  if (!closed) {
    for (const [i, sgn] of [[0, -1], [n - 1, 1]] as [number, number][]) {
      const t = new V3(pts[Math.min(n - 1, i + 1)].x - pts[Math.max(0, i - 1)].x, 0, pts[Math.min(n - 1, i + 1)].y - pts[Math.max(0, i - 1)].y).normalize().multiplyScalar(sgn);
      m.quad(L[i], R[i], RH[i], LH[i], [[half, lo[i]], [-half, lo[i]], [-half, hi[i]], [half, hi[i]]], t);
    }
  }
};





const post = (m: Mesher, p: P, y0: number, y1: number, size: number, angle = 0) =>
  m.box(w3(p, (y0 + y1) / 2), new V3(Math.cos(angle), 0, Math.sin(angle)), UP, new V3(-Math.sin(angle), 0, Math.cos(angle)), size / 2, (y1 - y0) / 2, size / 2);

/** A point `off` ft to the side of a path sample (the same side as `sweep`'s positive offset). */
const aside = (p: { x: number; y: number; angle: number }, off: number): P => ({ x: p.x - Math.sin(p.angle) * off, y: p.y + Math.cos(p.angle) * off });

type Parts = Record<string, Mesher | undefined>;

const blockWall = (pts: P[], H: number, half: number, g: Ground, stone: Mesher) => {
  const samples = samplePath(pts, 2);
  if (samples.length < 2) return;
  const ground = samples.map(p => g(p.x, p.y));
  sweep(stone, samples, ground.map(y => y - 0.8), ground.map(y => y + H), 0, half);
  // Capstones, a little wider
  sweep(stone, samples, ground.map(y => y + H), ground.map(y => y + H + 0.3), 0, half + 0.14);
};

/** A mortared wall along a line (a wall drawn as a line), as the built wall is made. */

export const createBlockWall = (pts: P[], groundAt: Ground, width: number, height: number) => {
  const group = new THREE.Group(), m = new Mesher();
  group.name = "wall";
  blockWall(pts, height, width / 2, groundAt, m);
  if (m.empty) return group;
  const mesh = new THREE.Mesh(m.geometry(), material("stone"));
  mesh.name = "stone";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
};

// ------------------------------------------------------------------ fences

/** Chain link's wire: 2 in mesh (wire to wire), so its diamonds are 2.83 in from one to the next. */
const DIAMOND = (2 * Math.SQRT2) / 12;
/** Galvanized pipe, how far round (ft): line posts (2⅜ in), end and corner posts (2⅞ in), the top
 * rail (1⅝ in). */
const LINE_POST = 2.375 / 24, END_POST = 2.875 / 24, TOP_RAIL = 1.625 / 24;

/** A round pipe standing at `p` from `y0` up to `y1`, `r` ft round, with a low dome on top. */
const pipe = (m: Mesher, p: P, y0: number, y1: number, r: number, dome = r * 0.6) => {
  const N = 10;
  const dir = (k: number) => new V3(Math.cos((k / N) * Math.PI * 2), 0, Math.sin((k / N) * Math.PI * 2));
  const at = (d: V, y: number, rr = r) => new V3(p.x + d.x * rr, y, p.y + d.z * rr);
  const top = y1 + dome, mid = y1 + dome * 0.7, top0 = new V3(p.x, top, p.y);
  for (let k = 0; k < N; k++) {
    const d0 = dir(k), d1 = dir(k + 1), u0 = (k / N) * Math.PI * 2 * r, u1 = ((k + 1) / N) * Math.PI * 2 * r;
    m.smooth([at(d0, y0), at(d1, y0), at(d1, y1)], [d0, d1, d1], [[u0, y0], [u1, y0], [u1, y1]]);
    m.smooth([at(d0, y0), at(d1, y1), at(d0, y1)], [d0, d1, d0], [[u0, y0], [u1, y1], [u0, y1]]);
    if (dome <= 0) continue;
    // (the dome: round from the side up to a flat-ish top)
    const e0 = d0.clone().addScaledVector(UP, 0.4).normalize(), e1 = d1.clone().addScaledVector(UP, 0.4).normalize();
    const f0 = d0.clone().multiplyScalar(0.55).add(UP).normalize(), f1 = d1.clone().multiplyScalar(0.55).add(UP).normalize();
    m.smooth([at(d0, y1), at(d1, y1), at(d1, mid, r * 0.7)], [e0, e1, f1], [[u0, y1], [u1, y1], [u1, mid]]);
    m.smooth([at(d0, y1), at(d1, mid, r * 0.7), at(d0, mid, r * 0.7)], [e0, f1, f0], [[u0, y1], [u1, mid], [u0, mid]]);
    m.smooth([at(d0, mid, r * 0.7), at(d1, mid, r * 0.7), top0], [f0, f1, UP], [[u0, mid], [u1, mid], [(u0 + u1) / 2, top]]);
  }
};

/** A round rail through `pts` (rings square to the way it runs), `r` ft round. */
const tube = (m: Mesher, pts: V[], r: number) => {
  const N = 6, n = pts.length;
  const rings: V[][] = [], s: number[] = [];
  pts.forEach((c, i) => {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
    const side = new V3().crossVectors(t, UP).normalize(), up = new V3().crossVectors(side, t);
    rings.push(Array.from({ length: N + 1 }, (_, k) => side.clone().multiplyScalar(Math.cos((k / N) * Math.PI * 2)).addScaledVector(up, Math.sin((k / N) * Math.PI * 2))));
    s.push(i ? s[i - 1] + c.distanceTo(pts[i - 1]) : 0);
  });
  for (let i = 0; i + 1 < n; i++) {
    const A = rings[i], B = rings[i + 1], a = pts[i], b = pts[i + 1];
    const at = (c: V, d: V) => c.clone().addScaledVector(d, r);
    for (let k = 0; k < N; k++) {
      const v0 = (k / N) * Math.PI * 2 * r, v1 = ((k + 1) / N) * Math.PI * 2 * r;
      m.smooth([at(a, A[k]), at(b, B[k]), at(b, B[k + 1])], [A[k], B[k], B[k + 1]], [[s[i], v0], [s[i + 1], v0], [s[i + 1], v1]]);
      m.smooth([at(a, A[k]), at(b, B[k + 1]), at(a, A[k + 1])], [A[k], B[k + 1], A[k + 1]], [[s[i], v0], [s[i + 1], v1], [s[i], v1]]);
    }
  }
};

/** How far along a line its corners are (where it turns more than `deg` degrees). */
const cornersOf = (pts: P[], deg: number) => {
  const q = pts.filter((p, i) => !i || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 1e-6);
  const out: number[] = [];
  let s = 0;
  for (let i = 1; i + 1 < q.length; i++) {
    s += Math.hypot(q[i].x - q[i - 1].x, q[i].y - q[i - 1].y);
    let d = Math.abs(Math.atan2(q[i + 1].y - q[i].y, q[i + 1].x - q[i].x) - Math.atan2(q[i].y - q[i - 1].y, q[i].x - q[i - 1].x));
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d > (deg * Math.PI) / 180) out.push(s);
  }
  return out;
};

/** The point `at` ft along a sampled path, and which way the path runs there. */
const alongAt = (samples: ReturnType<typeof samplePath>, at: number) => {
  let j = 0;
  while (j < samples.length - 2 && samples[j + 1].s < at) j++;
  const a = samples[j], b = samples[j + 1], t = Math.max(0, Math.min(1, (at - a.s) / Math.max(1e-6, b.s - a.s)));
  return { p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, angle: a.angle };
};

/**
 * A fence along a drawn line, standing on the ground: wooden posts every 8 ft with a top and a
 * middle rail; solid boards with a cap; or chain link (see-through wire mesh at its real size) on
 * round galvanized posts, end and corner posts and line posts no more than 10 ft apart, with a top
 * rail. Its meshes cast and catch shadows.
 */
export const createFence = (points: P[], groundAt: Ground, height = 4, style: FenceStyle = "rail", cap?: string) => {
  const group = new THREE.Group();
  group.name = "fence";
  const samples = samplePath(points, 2);
  if (samples.length < 2) return group;
  const H = Math.max(1.5, Math.min(30, height));
  const ground = samples.map(p => groundAt(p.x, p.y));
  const total = samples[samples.length - 1].s;
  if (style === "chain") {
    const metal = new Mesher(), wire = new Mesher();
    const rail = H - TOP_RAIL;
    // Posts: one at each end and corner (the bigger end posts), line posts evenly between
    const stops = [0, ...cornersOf(points, 20).filter(s => s > 1 && s < total - 1), total];
    const postAt = (s: number, end: boolean) => {
      const { p } = alongAt(samples, s), gy = groundAt(p.x, p.y);
      if (end) pipe(metal, p, gy - 0.6, gy + H + 0.12, END_POST);
      else {
        // (a line post's loop cap, the top rail through it)
        pipe(metal, p, gy - 0.6, gy + rail, LINE_POST, 0);
        pipe(metal, p, gy + rail - 0.1, gy + rail + 0.07, LINE_POST + 0.03, 0.05);
      }
    };
    stops.forEach((s0, i) => {
      postAt(s0, true);
      const len = (stops[i + 1] ?? s0) - s0, n = Math.ceil(len / 10);
      for (let k = 1; k < n; k++) postAt(s0 + (k * len) / n, false);
    });
    tube(metal, samples.map((p, i) => w3(p, ground[i] + rail)), TOP_RAIL);
    // The wire on the face of the posts, from just off the ground to the top rail; texture in feet
    // from its bottom edge, so the diamonds keep their size on a slope
    const off = LINE_POST + 0.012, lo = 0.15;
    for (let i = 0; i + 1 < samples.length; i++) {
      const a = aside(samples[i], off), b = aside(samples[i + 1], off), s0 = samples[i].s, s1 = samples[i + 1].s;
      wire.quad(w3(a, ground[i] + lo), w3(b, ground[i + 1] + lo), w3(b, ground[i + 1] + H), w3(a, ground[i] + H), [[s0, 0], [s1, 0], [s1, H - lo], [s0, H - lo]]);
    }
    // A tension bar down each end of the wire, where it's fastened to the end post
    for (const [d, sgn] of [[samples[0], 1], [samples[samples.length - 1], -1]] as const) {
      const ex = new V3(Math.cos(d.angle), 0, Math.sin(d.angle)), ez = new V3(-ex.z, 0, ex.x);
      const c = aside(d, off + 0.015), gy = groundAt(d.x, d.y);
      metal.box(w3(c, gy + (lo + H) / 2).addScaledVector(ex, sgn * (END_POST + 0.05)), ex, UP, ez, 0.03, (H - lo) / 2, 0.012);
    }
    const posts = new THREE.Mesh(metal.geometry(), chainPost());
    posts.name = "metal";
    posts.castShadow = posts.receiveShadow = true;
    const sheet = new THREE.Mesh(wire.geometry(), chainLink());
    sheet.name = "chain";
    sheet.castShadow = true;
    sheet.customDepthMaterial = chainShadow!;
    // (drawn after the paint on the ground: seen through it, never hiding it)
    sheet.renderOrder = 7;
    group.add(posts, sheet);
    // (a colored cap along the top: a ball field's yellow, a court's green)
    if (cap) {
      const top = new Mesher();
      tube(top, samples.map((p, i) => w3(p, ground[i] + H + 0.08)), TOP_RAIL + 0.08);
      const capMesh = new THREE.Mesh(top.geometry(), new THREE.MeshStandardMaterial({ color: cap, roughness: 0.6 }));
      capMesh.name = "cap";
      group.add(capMesh);
    }
    return group;
  }
  const parts: Parts = {};
  const wood = (parts.timber ??= new Mesher());
  // (a post every 8 ft or so, one at each end, square to the line)
  const count = Math.max(1, Math.round(total / 8));
  for (let k = 0; k <= count; k++) {
    const { p, angle } = alongAt(samples, (total * k) / count), gy = groundAt(p.x, p.y);
    post(wood, p, gy - 0.8, gy + H + (style === "boards" ? 0.15 : 0.2), style === "boards" ? 0.4 : 0.36, angle);
  }
  if (style === "rail") {
    sweep(wood, samples, ground.map(y => y + H - 0.45), ground.map(y => y + H - 0.12), 0, 0.09);
    sweep(wood, samples, ground.map(y => y + H * 0.45), ground.map(y => y + H * 0.45 + 0.33), 0, 0.09);
  } else {
    sweep(wood, samples, ground.map(y => y + 0.15), ground.map(y => y + H), 0, 0.06);
    sweep(wood, samples, ground.map(y => y + H), ground.map(y => y + H + 0.18), 0, 0.12);
  }
  for (const [key, m] of Object.entries(parts) as [MatKey, Mesher][]) {
    if (m.empty) continue;
    const mesh = new THREE.Mesh(m.geometry(), material(key));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
};
// (the 3D view only draws when something changes: told when a part's picture arrives)
const partLoaded = new Set<() => void>();
/** Calls back when a part's real texture has loaded; returns the call to stop. */
export const onPartLoaded = (f: () => void) => { partLoaded.add(f); const off = onLookLoaded(f); return () => { partLoaded.delete(f); off(); }; };
let chainMat: THREE.MeshStandardMaterial | null = null, chainShadow: THREE.MeshDepthMaterial | null = null, chainPostMat: THREE.Material | null = null;
/** Galvanized posts and rails. */
const chainPost = () => (chainPostMat ??= Object.assign(new THREE.MeshStandardMaterial({ color: "#8a9296", roughness: 0.5, metalness: 0.55 }), { userData: { shared: true } }));
/**
 * Chain link: a diamond mesh you see through, blended (far off, the wire's mipmaps fade it to a
 * faint grey veil rather than flickering). Drawn on a canvas at first, one diamond, and then the
 * real wire from loafbrr's Chainlink Fence Modular Kit (CC0; public/parts/fence/chainlink.png, 4 ×
 * 4 diamonds) once it's in, in the same material, so fences already standing change with it. Its
 * shadow is the wire only where the shadow map is fine enough to show it.
 */
const chainLink = () => {
  if (chainMat) return chainMat;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(170,176,180,0.95)";
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
  const drawn = new THREE.CanvasTexture(c);
  const tile = (tex: THREE.Texture, ft: number) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1 / ft, 1 / ft);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.userData.shared = true;
    return tex;
  };
  const mat = (chainMat = new THREE.MeshStandardMaterial({ map: tile(drawn, DIAMOND), color: "#9aa1a5", transparent: true, opacity: 1.1, alphaTest: 0.02, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.45 }));
  const shadow = (chainShadow = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: drawn, alphaTest: 0.5, side: THREE.DoubleSide }));
  mat.userData.shared = shadow.userData.shared = true;
  // (opacity over 1: the wire a little stronger, so a far fence still reads as one. And read a
  // little softer than the mipmaps alone would, so the knots of wire, in rows, don't sparkle a
  // way off; close up it's as sharp)
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", THREE.ShaderChunk.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, 0.75 )"));
  };
  new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}parts/fence/chainlink.png`, real => {
    mat.map = shadow.map = tile(real, 4 * DIAMOND);
    mat.needsUpdate = shadow.needsUpdate = true;
    drawn.dispose();
    for (const f of partLoaded) f();
  }, undefined, () => { /* (the drawn one stays) */ });
  return mat;
};

/** A hedge: the trees' own bushes, packed close along its line so they grow into one, `width` ft
 * through and `height` ft tall, in a few greens (GlideLine's). The forest group comes back (its
 * close and far versions follow the eye, see SiteView's forests). */
export const createHedge = (points: P[], groundAt: Ground, width = 3, height = 5, seed = 1, color = "#3f6b35") => {
  const W = Math.max(1, width), H = Math.max(1, height);
  // (a bush every third of its width, either side of the line by turns)
  const samples = samplePath(points, Math.max(0.6, W * 0.3));
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const spots: TreeSpot[] = samples.map((p, i) => {
    const q = samples[Math.min(samples.length - 1, i + 1)], o = samples[Math.max(0, i - 1)];
    const dx = q.x - o.x, dy = q.y - o.y, len = Math.hypot(dx, dy) || 1;
    // (two staggered rows, so it reads as one hedge, no daylight through it)
    const side = (i % 2 ? 1 : -1) * W * 0.2 + (rnd() - 0.5) * W * 0.08;
    const x = p.x - (dy / len) * side, y = p.y + (dx / len) * side;
    return {
      x, y,
      ground: groundAt(x, y),
      height: H * (0.92 + rnd() * 0.14),
      width: W * (1.05 + rnd() * 0.2),
      shape: "bush",
      variant: Math.floor(rnd() * VARIANTS.bush),
      tint: foliageTint(color, rnd),
      turn: rnd() * Math.PI * 2,
      lean: 0
    };
  });
  const forest = new Forest(spots);
  forest.group.name = "hedge";
  forest.group.userData.forest = forest;
  return forest.group;
};
