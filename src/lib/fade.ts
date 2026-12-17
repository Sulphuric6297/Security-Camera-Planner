// How far a fade (a tree turning see-through in front of the house, or solid again) moves in one
// frame: by the time that really passed, up to half a second a frame, so it takes about a quarter
// second however slow the frames are (capped at a tenth of a second a frame, a slow device's few
// frames took seconds).
export const fadeStep = (cur: number, target: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-Math.min(Math.max(dt, 0), 0.5) * 12));
