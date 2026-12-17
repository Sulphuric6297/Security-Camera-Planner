// Pure-logic tests (no browser page) for the client report and the camera CSV.
import { test, expect } from "@playwright/test";
import { buildInstallParts, buildPartsList, buildReportHtml, camerasCsv, compassFromRotation, type ReportCamera } from "../../src/lib/report";
import { BEFORE_YOU_INSTALL, SIDE_ON_DEG, aimGroundFt, bearingDeg, inView, poeBudget, poeClass, poeWatts, pxPerFt, sideAngleDeg, upsVa } from "../../src/lib/install";
import { planSvg } from "../../src/lib/planSvg";

const cam = (over: Partial<ReportCamera> = {}): ReportCamera => ({
  number: 1,
  label: "Front door",
  color: "#3b82f6",
  heightFt: 9,
  mount: "on House",
  lensLabel: "4 mm",
  hFov: 87,
  resolutionLabel: "4 MP",
  tiltDeg: -15,
  facing: "S",
  identifyFt: 18.4,
  recognizeFt: 36.8,
  detectFt: 184,
  blindSpotFt: 6.2,
  irRangeFt: 100,
  covers: ["Door 1 (faces)"],
  ...over
});

test.describe("report", () => {
  test("compass direction from plan rotation (0 = east, clockwise, north up)", () => {
    expect(compassFromRotation(0)).toBe("E");
    expect(compassFromRotation(90)).toBe("S");
    expect(compassFromRotation(180)).toBe("W");
    expect(compassFromRotation(270)).toBe("N");
    expect(compassFromRotation(-45)).toBe("NE");
    expect(compassFromRotation(135)).toBe("SW");
  });

  test("parts list groups identical cameras", () => {
    const parts = buildPartsList([cam(), cam({ number: 2 }), cam({ number: 3, lensLabel: "12 mm", hFov: 28 })]);
    expect(parts).toHaveLength(2);
    expect(parts[0].qty).toBe(2);
    expect(parts[0].numbers).toEqual([1, 2]);
  });

  test("CSV has a header and one escaped row per camera", () => {
    const csv = camerasCsv([cam({ label: 'Garage, "side"', notes: "check\nlight" })]);
    const lines = csv.trim().split("\n");
    expect(lines[0]).toContain("Faces to (ft)");
    expect(csv).toContain('"Garage, ""side"""');
    expect(csv).toContain('"check\nlight"');
  });

  test("report: summary, checklist, schedule, parts, cameras; text is escaped", () => {
    const html = buildReportHtml({
      title: "Smith <home>",
      site: { label: "123 Main St", lat: 40.0, lon: -100.0 },
      preparedAt: "today",
      planImage: "data:image/png;base64,AAA",
      pickedViews: [],
      cameras: [cam({ viewImage: "data:image/png;base64,BBB" })],
      spots: [
        { label: "Door 1", kind: "Door", needs: "See faces", status: "met", camera: "1. Front door", got: "faces" },
        { label: "Gate", kind: "Gate", needs: "Recognize people", status: "none", reason: "Not covered: outside every camera's view" }
      ],
      counts: { buildings: 2 }
    });
    expect(html).toContain("Smith &lt;home&gt;");
    expect(html).toContain("1 of 2 protected spots covered");
    expect(html).toContain("1 protected spot still needs attention");
    for (const id of ["coverage-checklist", "camera-schedule", "parts-list"]) expect(html).toContain(`id="${id}"`);
    expect(html.match(/<img /g)).toHaveLength(2); // plan + camera view
    expect(html).toContain("estimates");
  });

  test("views added to the report come on top of the site plan and every camera's view (not instead)", () => {
    const html = buildReportHtml({
      title: "Plan",
      preparedAt: "today",
      planImage: "data:image/png;base64,PLAN",
      pickedViews: [{ label: "Front yard in 3D", dataUrl: "data:image/png;base64,PICK" }],
      cameras: [cam({ viewImage: "data:image/png;base64,VIEW" })],
      spots: [],
      counts: { buildings: 1 }
    });
    expect(html).toContain("base64,PLAN");
    expect(html).toContain("base64,VIEW");
    expect(html).toContain("base64,PICK");
    expect(html).toContain("More views");
  });
});

import { estimateStorage, bitrateFor } from "../../src/lib/recording";

test.describe("recording storage", () => {
  test("adds up bitrates and sizes a drive", () => {
    expect(bitrateFor(1920)).toBe(2);
    expect(bitrateFor(2688)).toBe(3);
    expect(bitrateFor(3840)).toBe(6);
    // Two 4 MP cameras, 30 days continuous: 6 Mbps -> 6e6/8 * 86400 * 30 = 1.944 TB
    const e = estimateStorage([2688, 2688], 30, "continuous");
    expect(e.mbps).toBe(6);
    expect(e.tb).toBeCloseTo(1.944, 3);
    expect(e.driveTb).toBe(4);
    // Motion-only records ~30% of the time
    expect(estimateStorage([2688, 2688], 30, "motion").tb).toBeCloseTo(1.944 * 0.3, 3);
  });
});

test.describe("installing it (research: what installers and homeowners need)", () => {
  test("power over the cable, the supply's budget, battery backup, the middle of the picture, pixels a foot", () => {
    // A 4 MP camera with 100 ft of infrared draws about 9 W at night: plain PoE is enough
    expect(poeWatts(2560, 100)).toBe(9);
    expect(poeClass(9)).toBe("PoE (802.3af)");
    expect(poeClass(14)).toBe("PoE+ (802.3at)");
    expect(poeWatts(3840, 200)).toBe(12);
    // Kept under 80% of the supply's budget, rounded up to 10 W; never under 30 W
    expect(poeBudget([9, 9, 9, 9])).toEqual({ totalW: 36, budgetW: 50 });
    expect(poeBudget([5]).budgetW).toBe(30);
    // Battery backup for 36 W of cameras and the recorder: (36 + 25) x 1.6 = 98 VA, the smallest common size
    expect(upsVa(36)).toBe(600);
    expect(upsVa(400)).toBe(850);
    // 9 ft up, tilted 30 deg down: the middle of the picture meets the ground about 15.6 ft out
    expect(aimGroundFt(9, -30)).toBeCloseTo(15.59, 1);
    expect(aimGroundFt(9, 0)).toBeNull();
    // 2560 px across 90 deg at 20 ft: 64 px a foot
    expect(pxPerFt(2560, 90, 20)).toBeCloseTo(64, 0);
    expect(bearingDeg(0)).toBe(90);
    expect(bearingDeg(-90)).toBe(0);
    expect(bearingDeg(135)).toBe(225);
    // In view: within half the field of view and the reach
    const c = { x: 0, y: 0, rotation: 0, hFov: 90 };
    expect(inView(c, { x: 10, y: 9 }, 50)).toBe(true);
    expect(inView(c, { x: 10, y: 11 }, 50)).toBe(false);
    expect(inView(c, { x: 60, y: 0 }, 50)).toBe(false);
  });

  test("the parts besides the cameras: junction boxes, a pole bracket, PoE budget (PoE+ where needed), the drive, battery backup, connectors", () => {
    const parts = buildInstallParts([cam({ poeW: 9, mountKind: "wall" }), cam({ number: 2, poeW: 14, mountKind: "pole", mount: "free-standing" })], { driveTb: 4, runs: 2 });
    const text = parts.map(p => `${p.qty} ${p.item} [${p.cameras}]`).join("\n");
    expect(text).toContain("1 Junction box");
    expect(text).toContain("[#1]");
    expect(text).toContain("1 Pole mount bracket");
    expect(text).toContain("about 23 W at night, so a recorder or PoE switch with at least 30 W of PoE budget, with PoE+ (802.3at) ports for #2");
    expect(text).toContain("Surveillance-rated hard drive, 4 TB");
    expect(text).toContain("Battery backup (UPS), about 600 VA");
    expect(text).toContain("5 RJ45 connectors");
    expect(buildInstallParts([])).toEqual([]);
    // A camera on a post gets its bracket too
    expect(buildInstallParts([cam({ mount: "free-standing", mountKind: "free" })]).map(p => p.item).join()).toContain("Post, fence or wall bracket");
  });

  test("each camera's install sheet: mount, aim, the middle of its picture, cable and power, privacy, day and night pictures; before you install", () => {
    const html = buildReportHtml({
      title: "Plan",
      preparedAt: "today",
      pickedViews: [],
      cameras: [cam({ bearingDeg: 180, poeW: 9, aim: "Front door, about 18 ft away", cableFt: 120, privacy: ["the building to the E"], viewImage: "data:image/png;base64,AA", nightImage: "data:image/png;base64,BB" })],
      spots: [{ label: "Front door", kind: "Door", needs: "See faces", status: "met", camera: "1. Front door", got: "faces", distanceFt: 18.2, pxPerFt: 81.4 }],
      counts: { buildings: 1 },
      storage: { days: 30, mode: "continuous", tb: 1.9, driveTb: 4 }
    });
    expect(html).toContain('class="item camera install-sheet"');
    expect(html).toContain("S (180° on a compass), tilted 15° down");
    expect(html).toContain("<th>Middle of the picture</th><td>Front door, about 18 ft away</td>");
    expect(html).toContain("about 120 ft of cable to the recorder; 9 W at night, PoE (802.3af)");
    expect(html).toContain("its view takes in the building to the E: if that's a neighbor's, mask their windows and doors with a privacy zone");
    expect(html).toContain("<figcaption>By day</figcaption>");
    expect(html).toContain("<figcaption>At night (infrared)</figcaption>");
    expect(html).toContain("18 ft away, 81 px/ft");
    expect(html).toContain('<ol id="before-you-install">');
    expect((html.match(/<li>/g) ?? []).length).toBe(BEFORE_YOU_INSTALL.length);
    expect(html).toContain("Audio recording laws differ by state");
    expect(html).toContain("Surveillance-rated hard drive, 4 TB");
    expect(html).toContain("<td>9 W</td>");
    // The camera list has its bearing, power, cable and the middle of its picture
    const csv = camerasCsv([cam({ bearingDeg: 180, poeW: 9, cableFt: 120, aim: "Front door, about 18 ft away" })]);
    expect(csv.split("\n")[0]).toContain("Bearing (deg)");
    expect(csv.split("\n")[0]).toContain("Middle of the picture");
    expect(csv.split("\n")[1]).toContain(",180,");
    expect(csv.split("\n")[1]).toContain(",9,120,Front door, about 18 ft away".replace("Front door, about 18 ft away", '"Front door, about 18 ft away"'));
  });

  test("the printed plan has a north arrow, a scale bar of round feet, and each camera's number", () => {
    const svg = planSvg({
      items: [{ id: "c1", type: "camera", x: 100, y: 100, rotation: 0, label: "Porch", color: "#3b82f6" } as any],
      canvas: { width: 400, height: 280 }, background: null, gridSize: 10, showGrid: false, targetStatus: {}, dori: false, showCones: false, unitsPerFoot: 1
    });
    expect(svg).toContain('<g id="plan-legend"');
    expect(svg).toContain('data-scale-ft="50">50 ft</text>');
    expect(svg).toContain(">1. Porch</text>");
  });
});

test("a door seen from the side: the angle between the way the door faces and the way to the camera (pure logic)", () => {
  // A door on the south wall (the building's middle to the north of it)
  const door = { x: 0, y: 10 }, middle = { x: 0, y: 0 };
  expect(sideAngleDeg(door, middle, { x: 0, y: 30 })).toBe(0); // straight in front
  expect(sideAngleDeg(door, middle, { x: 20, y: 30 })).toBe(45);
  expect(sideAngleDeg(door, middle, { x: 30, y: 12 })).toBeGreaterThan(SIDE_ON_DEG); // along the wall
});
