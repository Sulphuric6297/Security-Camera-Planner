// The trees a survey flown bare (in winter) couldn't pick out, from the summer photo (GlideLine's
// summerTrees): a bare tree's limbs show in the survey as something standing, but not as a crown
// it can find. Where the photo, taken in leaf, has a tree there and no measured crown covers it,
// the photo's tree is kept. So a camera's picture shows the leafy tree in its way, as it is in
// summer. Plan feet throughout.
import type { LidarTree } from "./lidar";
import type { PhotoSeason } from "./geo/photoDate";

/** Measured as standing (ft over the ground) within this reach (ft): what a bare tree shows. */
const STANDING_FT = 6;
const NEAR_FT = 12;

/** Whether a survey's trees are filled out from the photo: the survey not known to be flown in
 * leaf, and the photo not known to be taken bare. */
export const summerFills = (surveyLeafOn: boolean | null | undefined, photoSeason: PhotoSeason | undefined) => surveyLeafOn !== true && photoSeason !== "leaf-off";

export type Canopy = { nx: number; ny: number; cell: number; values: Float32Array };

/** The highest the survey measured within `reach` ft of a spot (ft). */
export const standingNear = (c: Canopy, x: number, y: number, reach = NEAR_FT) => {
  const r = Math.ceil(reach / c.cell);
  const i0 = Math.floor(x / c.cell), j0 = Math.floor(y / c.cell);
  let top = 0;
  for (let j = Math.max(0, j0 - r); j <= Math.min(c.ny - 1, j0 + r); j++)
    for (let i = Math.max(0, i0 - r); i <= Math.min(c.nx - 1, i0 + r); i++) {
      const v = c.values[j * c.nx + i];
      if (v > top) top = v;
    }
  return top;
};

/**
 * Which of the photo's trees (x, y, crown radius; plan ft over the site) the survey missed: it
 * measured something standing near, and no measured crown covers it.
 */
export const missedBySurvey = <T extends { x: number; y: number; r: number }>(photo: T[], measured: LidarTree[], canopy: Canopy | undefined): T[] => {
  if (!canopy) return [];
  return photo.filter(t => {
    if (standingNear(canopy, t.x, t.y) < STANDING_FT) return false;
    // (inside a measured crown, or most of it overlapping one: that tree is already there)
    return !measured.some(([mx, my, , mr]) => Math.hypot(mx - t.x, my - t.y) < Math.max(mr, t.r * 0.6));
  });
};
