// The printed site plan (report and PNG export): a clean top-down drawing as an SVG string.
import { DEFAULT_CAMERA_HEIGHT_FT, DEFAULT_CAMERA_PITCH } from "../constants";
import type { BuildingItem, CameraItem, CanvasItem, ImageItem, LabelItem, ParkingItem, PavingItem, TargetItem, TreeItem } from "../types";
import { getCameraAspectValue, getCameraHFov, getDoriDistances, getGroundCoverage, vFovFromH } from "./camera";
import { buildingLocalPoints, cameraPlanPosition, visibilityPolygon } from "./planGeom";

export type PlanSvgInput = {
  items: CanvasItem[];
  canvas: { width: number; height: number };
  background: { url: string | null; x: number; y: number; width: number; height: number; opacity: number } | null;
  shadeUrl?: string | null;
  contours?: { minor: string; major: string } | null;
  gridSize: number;
  showGrid: boolean;
  targetStatus: Record<string, "met" | "partial" | "none">;
  dori: boolean;
  showCones: boolean;
  unitsPerFoot: number;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f = (n: number) => (Math.round(n * 100) / 100).toString();

export const planSvg = (input: PlanSvgInput) => {
  const { items, canvas } = input;
  const ui = Math.max(canvas.width, canvas.height) / 1000; // size of icons and text, in plan units
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">`);
  out.push(`<rect width="${canvas.width}" height="${canvas.height}" fill="#f8fafc"/>`);
  if (input.showGrid && !input.background?.url) {
    out.push(`<defs><pattern id="g" width="${input.gridSize}" height="${input.gridSize}" patternUnits="userSpaceOnUse"><path d="M ${input.gridSize} 0 L 0 0 0 ${input.gridSize}" fill="none" stroke="#cbd5e1" stroke-width="${f(ui)}"/></pattern></defs>`);
    out.push(`<rect width="${canvas.width}" height="${canvas.height}" fill="url(#g)"/>`);
  }
  const bg = input.background;
  if (bg?.url) out.push(`<image href="${bg.url}" x="${f(bg.x)}" y="${f(bg.y)}" width="${f(bg.width)}" height="${f(bg.height)}" preserveAspectRatio="none" opacity="${bg.opacity}"/>`);
  if (input.shadeUrl) out.push(`<image href="${input.shadeUrl}" x="0" y="0" width="${canvas.width}" height="${canvas.height}" preserveAspectRatio="none" opacity="0.5"/>`);
  if (input.contours) {
    const c = bg?.url ? "rgba(255,247,230," : "rgba(68,52,30,";
    out.push(`<path d="${input.contours.minor}" fill="none" stroke="${c}0.55)" stroke-width="${f(0.8 * ui)}"/>`);
    out.push(`<path d="${input.contours.major}" fill="none" stroke="${c}0.95)" stroke-width="${f(1.8 * ui)}"/>`);
  }

  const obstacles = items.filter(i => i.type === "building" || i.type === "tree") as (BuildingItem | TreeItem)[];
  const buildings = items.filter(i => i.type === "building") as BuildingItem[];

  // Driveways, walkways and patios lie on the ground, under everything
  const PAVING_FILL: Record<PavingItem["surface"], string> = { asphalt: "#4b5056", concrete: "#c9c5bd", gravel: "#b3aa96", pavers: "#b98a6c" };
  items.forEach(item => {
    if (item.type !== "paving") return;
    const pv = item as PavingItem;
    const pts = buildingLocalPoints(pv as unknown as BuildingItem).map(p => `${f(p.x)},${f(p.y)}`).join(" ");
    out.push(`<polygon transform="translate(${f(pv.x)} ${f(pv.y)}) rotate(${f(pv.rotation)})" points="${pts}" fill="${pv.kind === "water" || pv.kind === "pool" ? "#3a8fb0" : PAVING_FILL[pv.surface]}" fill-opacity="${bg?.url ? 0.8 : 1}" stroke="rgba(30,41,59,0.45)" stroke-width="${f(0.8 * ui)}"/>`);
  });

  // Coverage first, so everything else sits on top of it.
  if (input.showCones) {
    items.forEach(item => {
      if (item.type !== "camera") return;
      const c = item as CameraItem;
      const p = cameraPlanPosition(c, items);
      const hFov = getCameraHFov(c);
      const toPath = (pts: { x: number; y: number }[]) => `M ${f(p.x)} ${f(p.y)} ${pts.map(q => `L ${f(p.x + q.x)} ${f(p.y + q.y)}`).join(" ")} Z`;
      const full = toPath(visibilityPolygon(p, c.range, hFov, c.rotation, buildings));
      const clear = toPath(visibilityPolygon(p, c.range, hFov, c.rotation, obstacles));
      out.push(`<path d="${full}" fill="#fde047" fill-opacity="0.16" stroke="#eab308" stroke-opacity="0.5" stroke-dasharray="${f(4 * ui)} ${f(4 * ui)}" stroke-width="${f(ui)}"/>`);
      out.push(`<path d="${clear}" fill="${c.color}" fill-opacity="0.16" stroke="${c.color}" stroke-opacity="0.7" stroke-width="${f(ui)}"/>`);
      if (input.dori) {
        out.push(`<clipPath id="clip-${c.id}"><path d="${clear}"/></clipPath><g clip-path="url(#clip-${c.id})">`);
        const a0 = ((c.rotation - hFov / 2) * Math.PI) / 180;
        const a1 = ((c.rotation + hFov / 2) * Math.PI) / 180;
        const large = hFov > 180 ? 1 : 0;
        const pt = (r: number, a: number) => `${f(p.x + r * Math.cos(a))} ${f(p.y + r * Math.sin(a))}`;
        const ring = (rIn: number, rOut: number) =>
          rIn <= 0.01
            ? `M ${f(p.x)} ${f(p.y)} L ${pt(rOut, a0)} A ${f(rOut)} ${f(rOut)} 0 ${large} 1 ${pt(rOut, a1)} Z`
            : `M ${pt(rIn, a0)} L ${pt(rOut, a0)} A ${f(rOut)} ${f(rOut)} 0 ${large} 1 ${pt(rOut, a1)} L ${pt(rIn, a1)} A ${f(rIn)} ${f(rIn)} 0 ${large} 0 ${pt(rIn, a0)} Z`;
        let inner = 0;
        getDoriDistances(c).forEach(z => {
          const outer = Math.min(z.distance * input.unitsPerFoot, c.range);
          if (outer <= inner) return;
          out.push(`<path d="${ring(inner, outer)}" fill="${z.color}" fill-opacity="0.16" stroke="${z.color}" stroke-opacity="0.5" stroke-width="${f(0.75 * ui)}"/>`);
          inner = outer;
        });
        const mount = c.mount?.height ?? c.height ?? DEFAULT_CAMERA_HEIGHT_FT;
        const blind = getGroundCoverage(mount, c.pitch ?? DEFAULT_CAMERA_PITCH, c.vFov ?? vFovFromH(hFov, getCameraAspectValue(c))).near * input.unitsPerFoot;
        if (Number.isFinite(blind) && blind > 0.5) out.push(`<path d="${ring(0, Math.min(blind, c.range))}" fill="rgba(239,68,68,0.18)" stroke="#ef4444" stroke-opacity="0.6" stroke-width="${f(0.75 * ui)}" stroke-dasharray="${f(3 * ui)} ${f(3 * ui)}"/>`);
        out.push(`</g>`);
      }
    });
  }

  items.forEach(item => {
    if (item.type === "building") {
      const b = item as BuildingItem;
      const pts = buildingLocalPoints(b).map(p => `${f(p.x)},${f(p.y)}`).join(" ");
      out.push(`<g transform="translate(${f(b.x)} ${f(b.y)}) rotate(${f(b.rotation)})"><polygon points="${pts}" fill="${b.color}" fill-opacity="${bg?.url ? 0.55 : 1}" stroke="#334155" stroke-width="${f(1.2 * ui)}"/>`);
      const label = b.label?.trim();
      if (label) {
        const o = b.labelOffset ?? { x: 0, y: 0 };
        const size = Math.max(8 * ui, Math.min(b.labelFontSize ?? 12, 24) * ui);
        out.push(`<text x="${f(o.x)}" y="${f(o.y)}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="${f(size)}" fill="#fff" stroke="rgba(0,0,0,0.6)" stroke-width="${f(2 * ui)}" paint-order="stroke">${esc(label)}</text>`);
      }
      out.push(`</g>`);
    } else if (item.type === "tree") {
      const t = item as TreeItem;
      const r = t.radius * (t.width ?? 1);
      out.push(`<circle cx="${f(t.x)}" cy="${f(t.y)}" r="${f(r)}" fill="${t.color}" fill-opacity="0.75" stroke="rgba(0,0,0,0.3)" stroke-width="${f(ui)}"/>`);
      out.push(`<circle cx="${f(t.x)}" cy="${f(t.y)}" r="${f(r * 0.45)}" fill="#000" fill-opacity="0.12"/>`);
    } else if (item.type === "parking") {
      const v = item as ParkingItem;
      out.push(`<g transform="translate(${f(v.x)} ${f(v.y)}) rotate(${f(v.rotation)})"><rect x="${f(-v.width / 2)}" y="${f(-v.height / 2)}" width="${f(v.width)}" height="${f(v.height)}" rx="${f(Math.min(v.width, v.height) * 0.3)}" fill="${v.color}" stroke="#475569" stroke-width="${f(ui)}"/>`);
      out.push(`<rect x="${f(-v.width * 0.36)}" y="${f(-v.height * 0.3)}" width="${f(v.width * 0.72)}" height="${f(v.height * 0.17)}" rx="${f(v.width * 0.1)}" fill="rgba(15,23,42,0.6)"/></g>`);
    } else if (item.type === "image") {
      const im = item as ImageItem;
      out.push(`<image href="${im.src}" transform="translate(${f(im.x)} ${f(im.y)}) rotate(${f(im.rotation)})" x="${f(-im.width / 2)}" y="${f(-im.height / 2)}" width="${f(im.width)}" height="${f(im.height)}"/>`);
    } else if (item.type === "label") {
      const l = item as LabelItem;
      out.push(`<text x="${f(l.x)}" y="${f(l.y)}" font-size="${f(l.fontSize)}" fill="${l.color}" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">${esc(l.text)}</text>`);
    }
  });

  // Cable runs (right angles, like the estimate) from the recorder to each camera.
  const rec = items.find(i => i.type === "recorder");
  if (rec) {
    items.forEach(item => {
      if (item.type !== "camera") return;
      const p = cameraPlanPosition(item as CameraItem, items);
      out.push(`<polyline points="${f(rec.x)},${f(rec.y)} ${f(p.x)},${f(rec.y)} ${f(p.x)},${f(p.y)}" fill="none" stroke="#d97706" stroke-width="${f(1.5 * ui)}" stroke-dasharray="${f(5 * ui)} ${f(3 * ui)}" opacity="0.85"/>`);
    });
    out.push(`<g transform="translate(${f(rec.x)} ${f(rec.y)}) scale(${f(ui)})"><rect x="-15" y="-9" width="30" height="18" rx="4" fill="#f59e0b" stroke="#fff" stroke-width="2"/><text text-anchor="middle" dy="4" font-size="9" font-weight="800" font-family="system-ui, sans-serif" fill="#1c1917">REC</text></g>`);
  }

  // Cameras and protected spots on top, at a readable size (each camera with its number, as the
  // report's schedule and install sheets have it).
  const camNumber = new Map(items.filter(i => i.type === "camera").map((c, i) => [c.id, i + 1]));
  items.forEach(item => {
    if (item.type === "camera") {
      const c = item as CameraItem;
      const name = `${camNumber.get(c.id)}. ${c.label}`;
      const p = cameraPlanPosition(c, items);
      out.push(`<g transform="translate(${f(p.x)} ${f(p.y)})"><g transform="rotate(${f(c.rotation)}) scale(${f(ui)})"><rect x="-10" y="-8" width="20" height="16" rx="4" fill="#1e293b"/><circle r="4" fill="${c.color}"/><rect x="10" y="-4" width="6" height="8" fill="#475569"/></g>`);
      const w = Math.max(36, name.length * 6.2 + 16);
      const lo = c.labelOffset ?? { x: -Math.cos((c.rotation * Math.PI) / 180) * 38 * ui, y: -Math.sin((c.rotation * Math.PI) / 180) * 38 * ui };
      out.push(`<g transform="translate(${f(lo.x)} ${f(lo.y)}) scale(${f(ui)})"><rect x="${f(-w / 2)}" y="-10" width="${f(w)}" height="20" rx="6" fill="rgba(255,255,255,0.94)" stroke="${c.color}"/><text text-anchor="middle" dy="4" font-size="10" font-family="system-ui, sans-serif" font-weight="700" fill="#334155">${esc(name)}</text></g></g>`);
    } else if (item.type === "target") {
      const t = item as TargetItem;
      const status = input.targetStatus[t.id] ?? "none";
      const color = status === "met" ? "#16a34a" : status === "partial" ? "#f59e0b" : "#ef4444";
      const r = 9 * ui;
      out.push(`<g transform="translate(${f(t.x)} ${f(t.y)})"><circle r="${f(r * 1.6)}" fill="${color}" fill-opacity="0.18"/><circle r="${f(r)}" fill="${color}" stroke="#fff" stroke-width="${f(2 * ui)}"/>`);
      out.push(`<text y="${f(r * 0.38)}" text-anchor="middle" font-size="${f(r * 1.15)}" font-weight="700" fill="#fff" font-family="system-ui, sans-serif">${status === "met" ? "✓" : status === "partial" ? "!" : "✕"}</text>`);
      out.push(`<text y="${f(r * 2.9)}" text-anchor="middle" font-size="${f(11 * ui)}" font-weight="700" fill="#fff" stroke="rgba(0,0,0,0.75)" stroke-width="${f(3 * ui)}" paint-order="stroke" font-family="system-ui, sans-serif">${esc(t.label)}</text></g>`);
    }
  });
  // A north arrow and a scale bar in the bottom-left corner (the photo's credit is in the right one)
  const upf = input.unitsPerFoot || 1;
  const want = (canvas.width / upf) * 0.18;
  const barFt = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].filter(v => v <= want).pop() ?? 5;
  const barW = barFt * upf, pad = 14 * ui, x0 = pad, y0 = canvas.height - pad;
  out.push(`<g id="plan-legend" font-family="system-ui, sans-serif">`);
  out.push(`<rect x="${f(x0 - 6 * ui)}" y="${f(y0 - 58 * ui)}" width="${f(barW + 60 * ui)}" height="${f(64 * ui)}" rx="${f(6 * ui)}" fill="rgba(255,255,255,0.9)"/>`);
  out.push(`<g transform="translate(${f(x0 + 12 * ui)} ${f(y0 - 30 * ui)}) scale(${f(ui)})"><path d="M0 -20 L8 6 L0 1 L-8 6 Z" fill="#dc2626"/><text y="20" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">N</text></g>`);
  const bx = x0 + 34 * ui, by = y0 - 14 * ui;
  out.push(`<rect x="${f(bx)}" y="${f(by - 5 * ui)}" width="${f(barW / 2)}" height="${f(5 * ui)}" fill="#0f172a"/><rect x="${f(bx + barW / 2)}" y="${f(by - 5 * ui)}" width="${f(barW / 2)}" height="${f(5 * ui)}" fill="#fff" stroke="#0f172a" stroke-width="${f(ui)}"/>`);
  out.push(`<text x="${f(bx)}" y="${f(by - 10 * ui)}" font-size="${f(10 * ui)}" font-weight="700" fill="#0f172a">0</text><text x="${f(bx + barW)}" y="${f(by - 10 * ui)}" text-anchor="end" font-size="${f(10 * ui)}" font-weight="700" fill="#0f172a" data-scale-ft="${barFt}">${barFt} ft</text>`);
  out.push(`</g>`);
  out.push(`</svg>`);
  return out.join("");
};
