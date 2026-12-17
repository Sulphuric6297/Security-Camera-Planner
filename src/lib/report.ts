// The client report (printable HTML → PDF) and the camera list CSV, built from plain data.
import { BEFORE_YOU_INSTALL, poeBudget, poeClass, upsVa } from "./install";

export type ReportCamera = {
  number: number;
  label: string;
  color: string;
  heightFt: number;
  /** e.g. "on House" or "free-standing" */
  mount: string;
  lensLabel: string;
  /** The real camera model, when one was picked ("UniFi G5 Bullet"). */
  modelLabel?: string;
  hFov: number;
  resolutionLabel: string;
  tiltDeg: number;
  /** Compass direction it faces, e.g. "SE". */
  facing: string;
  identifyFt: number;
  recognizeFt: number;
  detectFt: number;
  blindSpotFt: number | null;
  irRangeFt: number;
  notes?: string;
  /** Protected spots this camera is the best view of, e.g. "Front door (faces)". */
  covers: string[];
  viewImage?: string;
  /** Its picture at night (infrared). */
  nightImage?: string;
  /** Compass bearing it faces (0 = north). */
  bearingDeg?: number;
  /** Its draw over its network cable at night (W). */
  poeW?: number;
  /** What's in the middle of its picture ("Front door, about 18 ft away"). */
  aim?: string;
  /** Its cable run back to the recorder (ft). */
  cableFt?: number;
  /** How it's mounted, for the parts list. */
  mountKind?: "wall" | "pole" | "free";
  /** What it sees that may be someone else's ("Building 2"). */
  privacy?: string[];
};

export type ReportSpot = {
  label: string;
  kind: string;
  needs: string;
  status: "met" | "partial" | "none";
  camera?: string;
  got?: string;
  reason?: string;
  /** How far the best camera is, and the pixels a foot it gets there. */
  distanceFt?: number;
  pxPerFt?: number;
};

export type ReportInput = {
  title: string;
  site?: { label: string; lat: number; lon: number } | null;
  preparedAt: string;
  planImage?: string;
  /** Views the user picked ("Add to report"); when empty, each camera's view is shown in its section. */
  pickedViews: { label: string; dataUrl: string }[];
  cameras: ReportCamera[];
  spots: ReportSpot[];
  counts: { buildings: number };
  storage?: { days: number; mode: "continuous" | "motion"; tb: number; driveTb: number };
  /** With a recorder placed: each camera's cable run back to it. */
  cabling?: { channels: number; totalFt: number; boxes: number; runs: { number: number; label: string; lengthFt: number; tooLong: boolean }[] };
};

const esc = (text: string) =>
  String(text ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);

/** Plan rotation (0 = east, clockwise on a north-up map) to a compass direction. */
export const compassFromRotation = (rotation: number) => {
  const bearing = (((rotation + 90) % 360) + 360) % 360; // 0 = north
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round(bearing / 45) % 8];
};

/** Cameras grouped into a shopping list. */
export const buildPartsList = (cameras: ReportCamera[]) => {
  const groups = new Map<string, { description: string; qty: number; numbers: number[] }>();
  cameras.forEach(c => {
    const mount = c.mountKind === "pole" ? "pole mount" : c.mount.startsWith("on ") ? "wall/eave mount" : "pole or free-standing mount";
    const description = c.modelLabel
      ? `${c.modelLabel} (${c.resolutionLabel}, ${Math.round(c.hFov)}°), ${mount}`
      : `${c.resolutionLabel} camera, ${c.lensLabel} lens (${Math.round(c.hFov)}°), ${mount}`;
    const g = groups.get(description) ?? { description, qty: 0, numbers: [] };
    g.qty++;
    g.numbers.push(c.number);
    groups.set(description, g);
  });
  return Array.from(groups.values());
};

const csvCell = (v: string | number) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** The rest of what an installation needs besides the cameras: mounts, PoE, the drive, battery
 * backup and cable ends. */
export const buildInstallParts = (cameras: ReportCamera[], o: { driveTb?: number; channels?: number; runs?: number } = {}) => {
  if (!cameras.length) return [];
  const watts = cameras.map(c => c.poeW ?? 0);
  const { totalW, budgetW } = poeBudget(watts);
  const wall = cameras.filter(c => c.mountKind === "wall" || (!c.mountKind && c.mount.startsWith("on ")));
  const pole = cameras.filter(c => c.mountKind === "pole");
  const plus = cameras.filter(c => (c.poeW ?? 0) > 12.95);
  const nums = (cs: ReportCamera[]) => cs.map(c => `#${c.number}`).join(", ");
  const rows: { qty: number | string; item: string; cameras: string }[] = [];
  if (wall.length) rows.push({ qty: wall.length, item: "Junction box (weatherproof back box) for a wall or eave mount, to hide the cable joint", cameras: nums(wall) });
  if (pole.length) rows.push({ qty: pole.length, item: "Pole mount bracket (strap or band to the pole's width)", cameras: nums(pole) });
  const free = cameras.filter(c => !wall.includes(c) && !pole.includes(c));
  if (free.length) rows.push({ qty: free.length, item: "Post, fence or wall bracket, and a weatherproof box for the cable joint", cameras: nums(free) });
  rows.push({ qty: 1, item: `PoE power for ${cameras.length} camera${cameras.length === 1 ? "" : "s"}: about ${totalW} W at night, so a recorder or PoE switch with at least ${budgetW} W of PoE budget${plus.length ? `, with PoE+ (802.3at) ports for ${nums(plus)}` : ""}`, cameras: "all" });
  if (o.driveTb) rows.push({ qty: 1, item: `Surveillance-rated hard drive, ${o.driveTb} TB (rated for recording all day)`, cameras: "all" });
  rows.push({ qty: 1, item: `Battery backup (UPS), about ${upsVa(totalW)} VA, for the recorder and its PoE`, cameras: "all" });
  const ends = (o.runs ?? cameras.length) * 2;
  rows.push({ qty: Math.ceil(ends * 1.25), item: "RJ45 connectors (two a run, and spares), outdoor-rated cable where a run goes outside", cameras: "all" });
  return rows;
};

/** One row per camera, for spreadsheets or an installer's quote. */
export const camerasCsv = (cameras: ReportCamera[]) => {
  const header = ["#", "Name", "Mount", "Height (ft)", "Faces", "Bearing (deg)", "Tilt (deg down)", "Lens", "Field of view (deg)", "Resolution", "Faces to (ft)", "Recognize to (ft)", "Detect to (ft)", "Night IR (ft)", "Blind spot (ft)", "Power (W)", "Cable (ft)", "Middle of the picture", "Covers", "Notes"];
  const rows = cameras.map(c => [
    c.number,
    c.label,
    c.mount,
    Math.round(c.heightFt),
    c.facing,
    c.bearingDeg ?? "",
    Math.abs(Math.round(c.tiltDeg)),
    c.lensLabel,
    Math.round(c.hFov),
    c.resolutionLabel,
    Math.round(c.identifyFt),
    Math.round(c.recognizeFt),
    Math.round(c.detectFt),
    Math.round(c.irRangeFt),
    c.blindSpotFt == null ? "" : Math.round(c.blindSpotFt),
    c.poeW ?? "",
    c.cableFt ?? "",
    c.aim ?? "",
    c.covers.join("; "),
    c.notes ?? ""
  ]);
  return [header, ...rows].map(r => r.map(csvCell).join(",")).join("\n") + "\n";
};

const STATUS_TEXT = { met: "✓ Covered", partial: "! Not enough detail", none: "✕ Not covered" } as const;
const STATUS_COLOR = { met: "#047857", partial: "#b45309", none: "#b91c1c" } as const;

export const buildReportHtml = (r: ReportInput, opts: { autoPrint?: boolean } = {}) => {
  const met = r.spots.filter(s => s.status === "met").length;
  const summary = [
    `${r.cameras.length} camera${r.cameras.length === 1 ? "" : "s"}`,
    `${r.counts.buildings} building${r.counts.buildings === 1 ? "" : "s"}`,
    r.spots.length ? `${met} of ${r.spots.length} protected spots covered` : ""
  ].filter(Boolean).join(" · ");

  const spotsHtml = r.spots.length
    ? `<h2>Coverage checklist</h2>
      <table id="coverage-checklist">
        <thead><tr><th>Spot</th><th>Needs</th><th>Result</th><th>Best camera</th></tr></thead>
        <tbody>${r.spots.map(s => `<tr>
          <td><b>${esc(s.label)}</b> <span class="note">${esc(s.kind)}</span></td>
          <td>${esc(s.needs)}</td>
          <td style="color:${STATUS_COLOR[s.status]};font-weight:600">${STATUS_TEXT[s.status]}</td>
          <td>${s.camera ? `${esc(s.camera)} · ${esc(s.got ?? "")}${s.distanceFt != null ? ` <span class="note">${Math.round(s.distanceFt)} ft away${s.pxPerFt ? `, ${Math.round(s.pxPerFt)} px/ft` : ""}</span>` : ""}` : `<span class="note">${esc(s.reason ?? "")}</span>`}</td>
        </tr>`).join("")}</tbody>
      </table>`
    : "";

  const scheduleHtml = r.cameras.length
    ? `<h2>Camera schedule</h2>
      <table id="camera-schedule">
        <thead><tr><th>Camera</th><th>Mount</th><th>Faces</th><th>Lens</th><th>Tilt</th><th>Identify to</th><th>Recognize to</th><th>Detect to</th><th>Night (IR)</th><th>Power</th><th>Notes</th></tr></thead>
        <tbody>${r.cameras.map(c => `<tr>
          <td><span class="dot" style="background:${esc(c.color)}"></span>${c.number}. ${esc(c.label)}</td>
          <td>${Math.round(c.heightFt)} ft ${esc(c.mount)}</td>
          <td>${esc(c.facing)}${c.bearingDeg != null ? ` (${c.bearingDeg}°)` : ""}</td>
          <td>${Math.round(c.hFov)}° · ${esc(c.resolutionLabel)}</td>
          <td>${Math.abs(Math.round(c.tiltDeg))}° down</td>
          <td>${Math.round(c.identifyFt)} ft</td>
          <td>${Math.round(c.recognizeFt)} ft</td>
          <td>${Math.round(c.detectFt)} ft</td>
          <td>${Math.round(c.irRangeFt)} ft</td>
          <td>${c.poeW != null ? `${c.poeW} W` : ""}</td>
          <td>${esc(c.notes ?? "")}</td>
        </tr>`).join("")}</tbody>
      </table>
      <p class="note">Identify ≈ recognize a stranger's face or read a plate (250 px/m, 76 px/ft); Recognize ≈ tell if it's someone you know (125 px/m); Detect ≈ notice someone is there (25 px/m), per IEC 62676-4. Power: each camera's draw at night with its infrared on, over its network cable (PoE).</p>`
    : "";

  const parts = buildPartsList(r.cameras);
  const cab = r.cabling;
  const more = buildInstallParts(r.cameras, { driveTb: r.storage?.driveTb, runs: cab?.runs.length });
  const storageText = r.storage ? `about ${r.storage.tb < 1 ? r.storage.tb.toFixed(1) : Math.round(r.storage.tb * 10) / 10} TB of storage (a ${r.storage.driveTb} TB drive) for ${r.storage.days} days of ${r.storage.mode === "motion" ? "motion-only" : "continuous"} recording` : "";
  const partsHtml = parts.length
    ? `<h2>Parts list</h2>
      <table id="parts-list">
        <thead><tr><th>Qty</th><th>Item</th><th>Cameras</th></tr></thead>
        <tbody>${parts.map(p => `<tr><td>${p.qty}</td><td>${esc(p.description)}</td><td>${p.numbers.map(n => `#${n}`).join(", ")}</td></tr>`).join("")}${cab
          ? `<tr><td>1</td><td>PoE recorder (NVR), ${cab.channels} channels${storageText ? `, ${esc(storageText)}` : ""}</td><td>all</td></tr>
             <tr><td>${cab.boxes}</td><td>Cat6 network cable, 1000 ft box (about ${cab.totalFt.toLocaleString("en-US")} ft in ${cab.runs.length} run${cab.runs.length === 1 ? "" : "s"})</td><td>all</td></tr>`
          : ""}${more.map(m => `<tr class="install-part"><td>${m.qty}</td><td>${esc(m.item)}</td><td>${esc(m.cameras)}</td></tr>`).join("")}</tbody>
      </table>
      ${cab
        ? `<h3>Cable runs</h3>
      <table id="cable-runs">
        <thead><tr><th>Camera</th><th>Run to the recorder</th></tr></thead>
        <tbody>${cab.runs.map(c => `<tr><td>${c.number}. ${esc(c.label)}</td><td${c.tooLong ? ' style="color:#b91c1c;font-weight:600"' : ""}>about ${c.lengthFt} ft${c.tooLong ? " (over 300 ft: needs a switch or extender part way)" : ""}</td></tr>`).join("")}</tbody>
      </table>
      <p class="note">Runs go along walls and ceilings at right angles, up to each camera, with 10% slack. Measure on site before buying.</p>`
        : `<p class="note">Plus a recorder (NVR) with ${r.cameras.length} or more channels${storageText ? ` and ${storageText}` : ""}, and network cable or power for each camera. Place the recorder on the plan to get cable lengths.</p>`}`
    : "";

  // Each camera's install sheet: where and how to mount it, where to aim it (what's in the middle
  // of its picture), its cable and power, what it covers, and its picture by day and at night
  const row = (k: string, v: string) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  const cameraSections = r.cameras.map(c => `
    <div class="item camera install-sheet" data-camera="${c.number}">
      <h3><span class="dot" style="background:${esc(c.color)}"></span>${c.number}. ${esc(c.label)}</h3>
      <table class="sheet">
        ${row("Mount", `${Math.round(c.heightFt)} ft above the ground, ${esc(c.mount)}`)}
        ${row("Aim", `faces ${esc(c.facing)}${c.bearingDeg != null ? ` (${c.bearingDeg}° on a compass)` : ""}, tilted ${Math.abs(Math.round(c.tiltDeg))}° down`)}
        ${c.aim ? row("Middle of the picture", esc(c.aim)) : ""}
        ${row("Sees", `faces to ${Math.round(c.identifyFt)} ft, people to ${Math.round(c.detectFt)} ft; at night to about ${Math.round(c.irRangeFt)} ft${c.blindSpotFt != null ? `; a blind spot ${Math.round(c.blindSpotFt)} ft out under it` : ""}`)}
        ${c.covers.length ? row("Covers", c.covers.map(esc).join(", ")) : ""}
        ${c.cableFt != null || c.poeW != null ? row("Cable and power", [c.cableFt != null ? `about ${c.cableFt} ft of cable to the recorder` : "", c.poeW != null ? `${c.poeW} W at night, ${poeClass(c.poeW)}` : ""].filter(Boolean).join("; ")) : ""}
        ${c.privacy?.length ? row("Privacy", `its view takes in ${c.privacy.map(esc).join(", ")}: if that's a neighbor's, mask their windows and doors with a privacy zone`) : ""}
      </table>
      ${c.viewImage || c.nightImage ? `<div class="views">${c.viewImage ? `<figure><img src="${c.viewImage}" alt="${esc(c.label)} view" /><figcaption>By day</figcaption></figure>` : ""}${c.nightImage ? `<figure><img src="${c.nightImage}" alt="${esc(c.label)} at night" /><figcaption>At night (infrared)</figcaption></figure>` : ""}</div>` : ""}
    </div>`).join("");
  const beforeHtml = r.cameras.length
    ? `<h2>Before you install</h2><ol id="before-you-install">${BEFORE_YOU_INSTALL.map(t => `<li>${esc(t)}</li>`).join("")}</ol>`
    : "";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(r.title || "Security Plan Report")}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; max-width: 1000px; margin: 0 auto; color: #0f172a; }
    h1 { margin-bottom: 4px; }
    h2 { margin-top: 32px; font-size: 18px; page-break-after: avoid; }
    .meta { color: #475569; font-size: 14px; margin-bottom: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 14px; line-height: 1.6; }
    .score { display: inline-block; margin-top: 6px; padding: 4px 10px; border-radius: 999px; background: ${r.spots.length && met === r.spots.length ? "#d1fae5" : "#fef3c7"}; color: #0f172a; font-weight: 600; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; }
    .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; }
    .note { color: #64748b; font-size: 11px; }
    .item { margin-bottom: 28px; page-break-inside: avoid; }
    .item h3 { color: #334155; margin-bottom: 6px; }
    .facts { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12px; color: #475569; margin-bottom: 8px; }
    .item img, .plan img { width: 100%; border: 1px solid #e2e8f0; border-radius: 4px; }
    .sheet { margin-bottom: 8px; }
    .sheet th { width: 150px; background: none; color: #475569; font-weight: 600; }
    .views { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .views figure { margin: 0; }
    .views figcaption { font-size: 11px; color: #64748b; margin-top: 2px; }
    ol { font-size: 13px; line-height: 1.6; padding-left: 20px; }
    .disclaimer { margin-top: 36px; color: #64748b; font-size: 11px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>${esc(r.title || "Security Camera Plan")}</h1>
  <div class="meta">
    ${r.site ? `<div><b>Site:</b> ${esc(r.site.label)} (${r.site.lat.toFixed(5)}, ${r.site.lon.toFixed(5)})</div>` : ""}
    <div>${esc(summary)} · Prepared ${esc(r.preparedAt)}</div>
    ${r.spots.length ? `<div class="score">${met === r.spots.length ? "Every protected spot is covered" : `${r.spots.length - met} protected spot${r.spots.length - met === 1 ? "" : "s"} still need${r.spots.length - met === 1 ? "s" : ""} attention`}</div>` : ""}
  </div>
  ${r.planImage ? `<div class="plan item"><h2>Site plan</h2><img src="${r.planImage}" alt="Site plan" /></div>` : ""}
  ${spotsHtml}
  ${scheduleHtml}
  ${partsHtml}
  ${beforeHtml}
  ${r.cameras.length ? `<h2>Install sheets</h2>${cameraSections}` : ""}
  ${r.pickedViews.length ? `<h2>More views</h2>${r.pickedViews.map(v => `<div class="item"><h3>${esc(v.label)}</h3><img src="${v.dataUrl}" alt="${esc(v.label)}" /></div>`).join("")}` : ""}
  <p class="disclaimer">Distances and coverage are estimates from the camera's lens and resolution under good lighting. Real results depend on the camera model, night vision, weather and installation.</p>
  ${opts.autoPrint ? "<script>window.onload = () => setTimeout(() => window.print(), 500);</script>" : ""}
</body>
</html>`;
};
