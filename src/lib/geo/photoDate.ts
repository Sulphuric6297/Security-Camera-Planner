// When the satellite photo was taken, and in what season (GlideLine's photo date): read from
// Esri's own record of its World Imagery, which says each patch's date, sensor and pixel size.
// The import shows it, so it's plain how old the picture is (a tree cut down, a shed since built),
// and a photo taken in leaf lets the trees a winter survey missed come in (summerTrees).

export type PhotoSeason = "leaf-on" | "leaf-off" | "mixed";

export type PhotoDate = {
  /** The earliest and latest dates over the site (YYYY-MM-DD); dateTo only when not the same. */
  date: string;
  dateTo?: string;
  season?: PhotoSeason;
  kind: "satellite" | "aerial";
  /** The finest detail it has here (meters a pixel). */
  metersPerPx?: number;
};

type Bounds = { north: number; south: number; east: number; west: number };

/** Where Esri keeps the record of its World Imagery (one service a release). */
export const ESRI_METADATA = "https://metadata.maptiles.arcgis.com/arcgis/rest/services";

/** Whether trees are in leaf on a date at a latitude: May to September (the south's half a year
 * on), April and October mixed, the tropics always. */
export const seasonOf = (date: string | undefined, lat: number): PhotoSeason | undefined => {
  const m = date && /^\d{4}-(\d\d)/.exec(date);
  if (!m) return undefined;
  if (Math.abs(lat) < 23.5) return "leaf-on";
  const month = ((+m[1] - 1 + (lat < 0 ? 6 : 0)) % 12) + 1;
  return month >= 5 && month <= 9 ? "leaf-on" : month === 4 || month === 10 ? "mixed" : "leaf-off";
};

/** A date as the import says it: "June 2023", or "May 2021 to June 2023". */
export const photoDateText = (p: Pick<PhotoDate, "date" | "dateTo">) => {
  // (a year alone where only the year is known)
  const say = (d: string) => (/^\d{4}-\d\d/.test(d) ? new Date(`${d.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : d.slice(0, 4));
  const a = say(p.date), b = p.dateTo ? say(p.dateTo) : a;
  return a === b ? a : `${a} to ${b}`;
};

/** The season as the import says it. */
export const seasonText = (s?: PhotoSeason) => (s === "leaf-on" ? "in leaf" : s === "leaf-off" ? "trees bare" : s === "mixed" ? "some in leaf" : "");

/** What Esri's record holds, as rows of SRC_DATE (YYYYMMDD), SRC_RES (m) and SRC_DESC (sensor). */
export const readPhotoRecord = (rows: Record<string, unknown>[], lat: number): PhotoDate | null => {
  const dates = rows.map(r => String(r.SRC_DATE ?? "")).filter(d => /^\d{8}$/.test(d)).map(d => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`).sort();
  if (!dates.length) return null;
  const res = rows.map(r => Number(r.SRC_RES)).filter(v => v > 0);
  // (a satellite's sensor code in the record; else a plane's photo)
  const satellite = rows.some(r => /^(WV|GE|QB|PL|PNEO|PHR|SP|IK|SV|KS)\d*/i.test(String(r.SRC_DESC ?? "")));
  const seasons = [...new Set(dates.map(d => seasonOf(d, lat)))];
  return {
    date: dates[0],
    ...(dates[dates.length - 1] !== dates[0] ? { dateTo: dates[dates.length - 1] } : {}),
    season: seasons.length === 1 ? seasons[0] : "mixed",
    kind: satellite ? "satellite" : "aerial",
    ...(res.length ? { metersPerPx: Math.min(...res) } : {})
  };
};

const getJson = async (url: string, signal: AbortSignal) => {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

let service: Promise<string | null> | null = null;

/** The photo's date over a site, or null (no record there, or no answer within `timeoutMs`). */
export const fetchPhotoDate = async (b: Bounds, zoom: number, timeoutMs = 8000): Promise<PhotoDate | null> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const svc = await (service ??= getJson(`${ESRI_METADATA}?f=json`, ctrl.signal)
      .then(j => {
        const names = ((j.services ?? []) as { name: string }[]).map(x => x.name).filter(n => /^World_Imagery_Metadata_\d{4}_r\d+$/.test(n)).sort();
        return names.length ? `${ESRI_METADATA}/${names[names.length - 1]}/MapServer` : null;
      })
      .catch(() => { service = null; return null; }));
    if (!svc) return null;
    // (its layers by pixel size: 0 is the finest, each next twice as coarse; zoom 19 is layer 4)
    const layer = Math.max(0, Math.min(13, 23 - Math.min(Math.round(zoom), 19)));
    const q = new URLSearchParams({
      geometry: JSON.stringify({ xmin: b.west, ymin: b.south, xmax: b.east, ymax: b.north, spatialReference: { wkid: 4326 } }),
      geometryType: "esriGeometryEnvelope", inSR: "4326", spatialRel: "esriSpatialRelIntersects",
      outFields: "SRC_DATE,SRC_RES,SRC_DESC", returnGeometry: "false", f: "json"
    });
    const json = await getJson(`${svc}/${layer}/query?${q}`, ctrl.signal);
    const rows = ((json.features ?? []) as { attributes: Record<string, unknown> }[]).map(f => f.attributes);
    return readPhotoRecord(rows, (b.north + b.south) / 2);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};
