// What an installer needs beyond where the cameras go (pure logic): how much power each draws over
// its network cable (PoE), what the recorder or switch must supply, the battery backup to size,
// where the middle of each picture lands, and how many pixels a spot gets. The figures follow
// common practice: a camera's night draw (infrared on) is what counts, and a PoE supply is kept
// under 80% of its budget.

/** A camera's draw over PoE at night, infrared on (W): about 4.5 W, more for 4K and a strong
 * infrared. */
export const poeWatts = (resolutionWidth: number, irRangeFt: number) => {
  const base = resolutionWidth >= 3800 ? 6 : resolutionWidth >= 2500 ? 5 : 4.5;
  const ir = Math.min(6, Math.max(0, irRangeFt) * 0.04);
  return Math.round((base + ir) * 10) / 10;
};

/** The PoE standard a camera needs: plain PoE (802.3af) gives 12.95 W at the camera. */
export const poeClass = (watts: number) => (watts <= 12.95 ? "PoE (802.3af)" : "PoE+ (802.3at)");

/** What the recorder or PoE switch must supply: the cameras' night draw, kept under 80% of its
 * budget (rounded up to the next 10 W). */
export const poeBudget = (watts: number[]) => {
  const totalW = Math.round(watts.reduce((t, w) => t + w, 0) * 10) / 10;
  return { totalW, budgetW: Math.max(30, Math.ceil(totalW / 0.8 / 10) * 10) };
};

/** A battery backup (UPS) for the recorder and the cameras: about 1.6 VA a watt, the next common
 * size up. `recorderW`: the recorder's own draw. */
export const upsVa = (camerasW: number, recorderW = 25) => {
  const need = (camerasW + recorderW) * 1.6;
  return [600, 850, 1000, 1500, 2200, 3000].find(v => v >= need) ?? Math.ceil(need / 500) * 500;
};

/** How far out the middle of the picture meets the ground (ft), for a camera this high tilted this
 * much (degrees, negative = down); null when it looks level or up. */
export const aimGroundFt = (heightFt: number, pitchDeg: number) => (pitchDeg < -0.5 ? heightFt / Math.tan((-pitchDeg * Math.PI) / 180) : null);

/** Pixels across a foot at a distance (ft), for this many pixels across this wide a view. */
export const pxPerFt = (resolutionWidth: number, hFovDeg: number, distanceFt: number) =>
  resolutionWidth / (2 * Math.max(distanceFt, 0.1) * Math.tan((hFovDeg * Math.PI) / 360));

/** Plan rotation (0 = east, clockwise on a north-up map) to a compass bearing, 0-359 (0 = north). */
export const bearingDeg = (rotation: number) => Math.round((((rotation + 90) % 360) + 360) % 360) % 360;

/** Whether a point lies in a camera's view on the plan: within half its field of view of where it
 * faces, and within `rangeFt`. */
export const inView = (cam: { x: number; y: number; rotation: number; hFov: number }, p: { x: number; y: number }, range: number) => {
  const d = Math.hypot(p.x - cam.x, p.y - cam.y);
  if (d > range || d < 1e-6) return false;
  const a = (Math.atan2(p.y - cam.y, p.x - cam.x) * 180) / Math.PI;
  const diff = ((a - cam.rotation + 540) % 360) - 180;
  return Math.abs(diff) <= cam.hFov / 2;
};

/** The steps before mounting anything, from installers' practice and homeowners' common mistakes. */
export const BEFORE_YOU_INSTALL = [
  "Walk the property with this plan and mark each camera's spot at the height in its install sheet.",
  "Before fixing a camera in place, look at its live picture and match it to its view in this plan: what's in the middle of the picture is said for each camera.",
  "Check each camera at night too: its picture here at night shows how far its infrared reaches.",
  "Mask neighbors' windows and doors with the camera's privacy zones, and keep the views on your own property where you can.",
  "Audio recording laws differ by state (some need everyone's consent): leave audio off unless you know it's allowed.",
  "Make sure it records, not just shows live video: play back a clip from each camera.",
  "Label both ends of every cable with its camera's number, and seal outdoor connections against water.",
  "Put the recorder somewhere out of sight, on the battery backup, so a power cut or a thief doesn't stop the recording."
];

/** How far round to the side a camera sees a door from (degrees, 0 = straight in front of it):
 * the angle between the way the door faces (out from the building's middle, through the spot)
 * and the way to the camera. Faces at a door turn toward its front: past about 50° a camera sees
 * them side-on, too little of a face to identify. */
export const sideAngleDeg = (spot: { x: number; y: number }, buildingMiddle: { x: number; y: number }, camera: { x: number; y: number }) => {
  const out = Math.atan2(spot.y - buildingMiddle.y, spot.x - buildingMiddle.x);
  const to = Math.atan2(camera.y - spot.y, camera.x - spot.x);
  const d = Math.abs((((to - out) * 180) / Math.PI + 540) % 360 - 180);
  return Math.round(d);
};
/** Past this side angle a door's faces are seen side-on. */
export const SIDE_ON_DEG = 50;
