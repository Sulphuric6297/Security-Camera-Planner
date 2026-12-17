// Advice on how a camera is mounted: the commonest real mistakes, caught from the plan's numbers
// (docs/REDESIGN.md, round 2): mounted so high or tilted so far down that faces are only the tops
// of heads, a doorbell at the wrong height, a camera that mostly sees the ground under it, and one
// facing a low sun (glare, faces in silhouette). Pure: numbers in, advice out.

/** Steeper than this from above (degrees), a face is mostly forehead and hair. */
export const FACE_STEEP_DEG = 30;
/** A head, ft off the ground. */
const HEAD_FT = 5.5;
/** Where a doorbell camera sees faces best (ft): about 48 in. */
export const DOORBELL_FT: [number, number] = [3.5, 5];
/** The usual height for a camera on a wall that must see faces (ft). */
export const FACE_MOUNT_FT = 9;

export type MountAdvice = {
  text: string;
  tone: "warn";
  /** A one-click fix: the camera's new height (ft), or its tilt (degrees, negative = down). */
  fix?: { label: string; heightFt?: number; pitch?: number };
};

export type MountInput = {
  heightFt: number;
  /** Degrees; negative = tilted down. */
  pitch: number;
  /** Horizontal field of view, degrees. */
  hFov: number;
  /** Plan rotation (0 = +x, east; clockwise on screen, so 90 = south). */
  rotation: number;
  mountPreset?: string;
  /** Spots this camera is meant to show faces at, and how far each is (ft). */
  faceSpots: { label: string; distanceFt: number }[];
  /** The sun for the time picked (azimuth clockwise from north, altitude above the horizon), or none. */
  sun: { azimuth: number; altitude: number } | null;
};

const angleDiff = (a: number, b: number) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

export const mountAdvice = (c: MountInput): MountAdvice[] => {
  const out: MountAdvice[] = [];
  // A doorbell well off its usual height
  if (c.mountPreset === "doorbell" && (c.heightFt < DOORBELL_FT[0] || c.heightFt > DOORBELL_FT[1])) {
    out.push({ text: `A doorbell camera sees faces best about 4 ft up (it's at ${Math.round(c.heightFt)} ft)`, tone: "warn", fix: { label: "Set to 4 ft", heightFt: 4 } });
  }
  // Faces from too steep above: the nearest face spot that's seen from steeper than 30°
  const steep = c.faceSpots
    .map(s => ({ ...s, deg: (Math.atan2(c.heightFt - HEAD_FT, Math.max(s.distanceFt, 0.5)) * 180) / Math.PI }))
    .filter(s => s.deg > FACE_STEEP_DEG)
    .sort((a, b) => b.deg - a.deg)[0];
  if (steep) {
    // (low enough that this spot is seen at 30°, but no lower than a doorbell)
    const want = Math.max(DOORBELL_FT[1], Math.floor(HEAD_FT + Math.tan((FACE_STEEP_DEG * Math.PI) / 180) * steep.distanceFt));
    out.push({
      text: `${steep.label}: seen from ${Math.round(steep.deg)}° above, mostly the tops of heads. Mount it lower or farther back`,
      tone: "warn",
      ...(want < c.heightFt ? { fix: { label: `Lower to ${want} ft`, heightFt: want } } : {})
    });
  } else if (c.faceSpots.length && c.heightFt > 12) {
    out.push({ text: `Over 12 ft up, faces are hard to make out: ${FACE_MOUNT_FT} ft is usual`, tone: "warn", fix: { label: `Lower to ${FACE_MOUNT_FT} ft`, heightFt: FACE_MOUNT_FT } });
  }
  // Tilted so far down it mostly sees the ground by the wall
  if (c.pitch < -45) out.push({ text: `Tilted ${Math.round(-c.pitch)}° down: it mostly sees the ground under it`, tone: "warn", fix: { label: "Tilt to 25°", pitch: -25 } });
  // Facing a low sun: glare, and faces in silhouette
  if (c.sun && c.sun.altitude > 0 && c.sun.altitude < 25) {
    const facing = (c.rotation + 90 + 360) % 360;
    if (angleDiff(facing, c.sun.azimuth) < c.hFov / 2 + 10) out.push({ text: "Faces the low sun at this time: glare, and faces in silhouette", tone: "warn" });
  }
  return out;
};
