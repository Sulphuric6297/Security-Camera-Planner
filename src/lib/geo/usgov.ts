// The US government's own map of water at a site, free to use, no key, open to any website (CORS):
// creeks, rivers, canals and ponds from the USGS 3D Hydrography Program (3DHP), the national map
// of water, refreshed from the newest surveys (it finds small creeks no one has put on
// OpenStreetMap). GlideLine's lib/geo/usgov; each comes as the same features OpenStreetMap's do.
import { fetchJson, type GeoBounds } from "./core";
import type { LatLon, OsmFeature } from "./osm";

const HYDRO = "https://hydro.nationalmap.gov/arcgis/rest/services/3DHP_all/FeatureServer";
export const USGS_WATER_CREDIT = "Water: USGS The National Map, 3D Hydrography Program";

/** The lower 48, Alaska and Hawaii, roughly: where this map is. */
const US: GeoBounds[] = [
  { south: 24.3, north: 49.5, west: -125, east: -66.8 },
  { south: 51, north: 71.5, west: -170, east: -129 },
  { south: 18.8, north: 22.4, west: -160.5, east: -154.6 }
];
export const inUS = (b: GeoBounds) => US.some(r => b.west < r.east && b.east > r.west && b.south < r.north && b.north > r.south);

type EsriFeature = { attributes: Record<string, unknown>; geometry?: { paths?: number[][][]; rings?: number[][][] } };

const query = async (layer: string, b: GeoBounds, fields: string) => {
  const q = new URLSearchParams({
    where: "1=1", geometry: `${b.west},${b.south},${b.east},${b.north}`,
    geometryType: "esriGeometryEnvelope", inSR: "4326", spatialRel: "esriSpatialRelIntersects",
    outFields: fields, outSR: "4326", returnGeometry: "true", resultRecordCount: "2000", f: "json"
  });
  const json = await fetchJson(`${layer}/query?${q}`, 20000);
  return (json.features ?? []) as EsriFeature[];
};

const lonLat = (pts: number[][]): LatLon[] => pts.map(([lon, lat]) => ({ lat, lon }));
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const nameOf = (a: Record<string, unknown>) => text(a.gnisidlabel) ?? text(a.gnis_name) ?? text(a.GNIS_NAME) ?? text(a.name);

/** A creek's width (m) from its stream order (how many branches have joined it). */
const widthByOrder = (order: unknown) => {
  const o = typeof order === "number" ? order : 1;
  return o <= 1 ? 1 : o === 2 ? 1.5 : o === 3 ? 3 : o === 4 ? 6 : o === 5 ? 12 : 25;
};

/** Creeks, rivers and canals (their lines), and lakes and ponds (not marshes or swamps). */
export const fetchWater = async (b: GeoBounds): Promise<OsmFeature[]> => {
  const [lines, bodies] = await Promise.all([
    query(`${HYDRO}/50`, b, "featuretypelabel,streamorder,gnisidlabel"),
    // (the lakes and ponds layer sometimes answers with nothing: the creeks still come)
    query(`${HYDRO}/60`, b, "featuretypelabel,gnisidlabel").catch(() => [] as EsriFeature[])
  ]);
  const out: OsmFeature[] = [];
  for (const f of lines) {
    if (!/channel|canal|ditch|stream|river/i.test(String(f.attributes.featuretypelabel ?? ""))) continue;
    for (const path of f.geometry?.paths ?? []) if (path.length >= 2) out.push({ geom: "line", kind: "stream", points: lonLat(path), name: nameOf(f.attributes), widthM: widthByOrder(f.attributes.streamorder) });
  }
  for (const f of bodies) {
    if (/swamp|marsh|wetland/i.test(String(f.attributes.featuretypelabel ?? ""))) continue;
    for (const ring of f.geometry?.rings ?? []) if (ring.length >= 4) out.push({ geom: "area", kind: "water", points: lonLat(ring).slice(0, -1), name: nameOf(f.attributes) });
  }
  return out;
};
