// Where you are at the property (the phone's GPS), shown as a dot on the map while it's on: for
// planning in the yard, phone in hand, and putting a camera where you stand. GlideLine's (state/gps
// there): readings smoothed by a small Kalman filter (each counts by how sure it is; the estimate
// loosens as time passes by how far a walker could have gone), weak readings dropped once there are
// good ones.
import { create } from "zustand";
import { getProject } from "./project";

type P = { x: number; y: number };
const FT_PER_M = 3.28084;
/** How far a walker's position may wander per second (ft): how fast the estimate loosens. */
const WALK_FT_S = 6;
/** Readings less sure than this (ft) count as a weak signal. */
export const WEAK_FT = 65;

export type Fix = {
  /** Where on the plan (plan units), smoothed. */
  at: P;
  /** How sure (ft, about one standard deviation): the circle round the dot. */
  acc: number;
  /** The last reading's own accuracy (ft), as the phone said. */
  raw: number;
  time: number;
};

type Gps = {
  on: boolean;
  /** Waiting, standing still, for a sure spot (a camera put where you stand). */
  settling: boolean;
  fix: Fix | null;
  error: string;
  /** A reading came but it's well off the site (ft). */
  away: number | null;
};

export const useGps = create<Gps>(() => ({ on: false, settling: false, fix: null, error: "", away: null }));

/** The site on the earth: its corners and where it sits on the plan. */
const geo = () => getProject().planGeoRef;

/** Whether this browser can say where it is (a secure page with location), on a site placed on the earth. */
export const canShowLocation = () =>
  typeof navigator !== "undefined" && "geolocation" in navigator && typeof window !== "undefined" && window.isSecureContext && !!geo();

let watch: number | null = null;
let filter: { x: number; y: number; v: number; t: number } | null = null;

/** A reading folded into the estimate (feet; accuracy ft; time ms). Exported for the tests. */
export const smooth = (prev: typeof filter, z: P, acc: number, t: number) => {
  const r = Math.max(acc, 3) ** 2;
  if (!prev) return { x: z.x, y: z.y, v: r, t };
  const dt = Math.max(0, (t - prev.t) / 1000);
  const v = prev.v + dt * WALK_FT_S * WALK_FT_S;
  // (much less sure than the estimate already is, soon after it: left out)
  if (acc > 3 * Math.sqrt(v) && acc > WEAK_FT && dt < 10) return { ...prev, v, t };
  // (a sure reading far from the estimate: you've moved more than a walker would; start from it)
  if (acc <= WEAK_FT && Math.hypot(z.x - prev.x, z.y - prev.y) > 3 * Math.sqrt(v + r)) return { x: z.x, y: z.y, v: r, t };
  const k = v / (v + r);
  return { x: prev.x + k * (z.x - prev.x), y: prev.y + k * (z.y - prev.y), v: (1 - k) * v, t };
};

const onReading = (p: GeolocationPosition) => {
  const g = geo();
  if (!g) return;
  const { bounds: b, area, unitsPerFoot: u } = g;
  // (on the plan, in feet from its corner)
  const zx = ((p.coords.longitude - b.west) / (b.east - b.west)) * (area.width / u);
  const zy = ((b.north - p.coords.latitude) / (b.north - b.south)) * (area.height / u);
  const acc = p.coords.accuracy * FT_PER_M;
  const out = Math.max(-zx, zx - area.width / u, -zy, zy - area.height / u, 0);
  if (out > 1500) { useGps.setState({ away: out, fix: null }); filter = null; return; }
  const t = p.timestamp || Date.now();
  filter = smooth(filter, { x: zx, y: zy }, acc, t);
  useGps.setState({ away: null, error: "", fix: { at: { x: area.x + filter.x * u, y: area.y + filter.y * u }, acc: Math.sqrt(filter.v), raw: acc, time: t } });
};

export const startLocation = () => {
  if (watch !== null || typeof navigator === "undefined" || !("geolocation" in navigator)) return;
  useGps.setState({ on: true, error: "" });
  watch = navigator.geolocation.watchPosition(onReading, e => {
    useGps.setState({ error: e.code === e.PERMISSION_DENIED ? "Location is off for this site. Allow it in the browser's settings." : "Couldn't tell where you are. Try again outside." });
    if (e.code === e.PERMISSION_DENIED) stopLocation();
  }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
};

export const stopLocation = () => {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
  filter = null;
  useGps.setState({ on: false, fix: null, settling: false, away: null });
};

/** Where you stand, as sure as a few seconds standing still make it: readings come in until the
 * spot is within `sure` ft (or `ms` pass: the best by then, if it isn't a weak one). Null: none. */
export const spotHere = (sure = 16, ms = 8000) =>
  new Promise<Fix | null>(resolve => {
    if (!useGps.getState().on) startLocation();
    const t0 = Date.now();
    useGps.setState({ settling: true });
    const done = (f: Fix | null) => { off(); window.clearInterval(timer); useGps.setState({ settling: false }); resolve(f); };
    const check = () => {
      const { fix, on } = useGps.getState();
      if (!on) return done(null);
      if (fix && fix.acc <= sure && Date.now() - t0 > 1500) return done(fix);
      if (Date.now() - t0 > ms) done(fix && fix.raw <= WEAK_FT ? fix : null);
    };
    const off = useGps.subscribe(check);
    const timer = window.setInterval(check, 500);
  });
