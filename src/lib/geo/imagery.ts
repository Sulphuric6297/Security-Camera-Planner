import { clamp } from "../../constants";
import { ELEVATION_TILE_SIZE, FEET_PER_METER, GeoBounds, SiteLocation, getGeoBounds, latToPixel, loadTileMosaic, lonToPixel, mercatorBbox } from "./core";
import { IMAGE_SERVICES, photoChoices, serviceImageUrl, targetMetersPerPx, type ImageService, type PhotoChoice, type PhotoSourceId } from "./photoSources";


export type MapImagerySource = "satellite" | "streets";
export const MAP_IMAGERY_SOURCES: Record<MapImagerySource, {
  label: string;
  maxZoom: number;
  attribution: string;
  url: (z: number, x: number, y: number) => string;
  // Coverage lookup for zoom levels that only exist in some areas (high-res aerials).
  tilemap?: (z: number, x: number, y: number) => string;
}> = {
  satellite: {
    label: "Satellite",
    maxZoom: 21,
    attribution: "Imagery © Esri, Maxar, Vexcel, Earthstar Geographics",
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    tilemap: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tilemap/${z}/${y}/${x}/1/1?f=json`
  },
  streets: {
    label: "Street Map",
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors",
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`
  }
};
// Statewide high-resolution orthoimagery (public ArcGIS ImageServers, no key).
// Tried first when the site falls inside the region; falls back to Esri if unavailable.
export const STATE_ORTHO_SOURCES: {
  label: string;
  attribution: string;
  region: GeoBounds;
  feetPerPixel: number;
  services: string[];
}[] = [
  {
    label: "NC OneMap 6-inch orthoimagery",
    attribution: "Imagery © NC OneMap / NC Orthoimagery Program",
    region: { south: 33.75, north: 36.6, west: -84.33, east: -75.4 },
    feetPerPixel: 0.5,
    services: [
      "https://services.nconemap.gov/secure/rest/services/Imagery/Orthoimagery_Latest/ImageServer",
      "https://services.gis.nc.gov/secure/rest/services/Imagery/Orthoimagery_Latest/ImageServer"
    ]
  }
];

export const findStateOrtho = (lat: number, lon: number) =>
  STATE_ORTHO_SOURCES.find(src => lat >= src.region.south && lat <= src.region.north && lon >= src.region.west && lon <= src.region.east);

export const loadBlobImage = (blob: Blob) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Invalid image")); };
    img.src = url;
  });

const creditFontPx = (imageWidth: number) => Math.max(6, Math.round(imageWidth / 140));
/** Height of the provider credit box drawn along the bottom edge of an exported map image. */
export const creditHeightPx = (imageWidth: number) => creditFontPx(imageWidth) * 1.6;

// Draws the provider credit in the corner of an exported map image.
export const drawAttribution = (ctx: CanvasRenderingContext2D, width: number, height: number, text: string) => {
  const fontSize = creditFontPx(width);
  ctx.font = `${fontSize}px sans-serif`;
  const textW = ctx.measureText(text).width;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(width - textW - fontSize, height - fontSize * 1.6, textW + fontSize, fontSize * 1.6);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, width - textW - fontSize / 2, height - fontSize * 0.45);
};

// Exports a north-up image of the bounds from an ArcGIS ImageServer, in 2048px chunks so any server limit is respected.
export const fetchArcgisExportImage = async (
  serviceUrl: string,
  bounds: GeoBounds,
  widthPx: number,
  heightPx: number,
  attribution: string | null,
  opts: { bands?: string; maxPx?: number; map?: boolean; wms?: ImageService["wms"] } = {}
) => {
  const out = document.createElement("canvas");
  out.width = widthPx;
  out.height = heightPx;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const chunk = Math.min(2048, opts.maxPx ?? 2048);
  const lonPerPx = (bounds.east - bounds.west) / widthPx;
  const latPerPx = (bounds.north - bounds.south) / heightPx;
  const jobs: Promise<void>[] = [];
  for (let py = 0; py < heightPx; py += chunk) {
    for (let px = 0; px < widthPx; px += chunk) {
      const w = Math.min(chunk, widthPx - px);
      const h = Math.min(chunk, heightPx - py);
      const west = bounds.west + px * lonPerPx;
      const east = west + w * lonPerPx;
      const north = bounds.north - py * latPerPx;
      const south = north - h * latPerPx;
      // (an image service's exportImage, a map service's export or a WMS's GetMap; a band or bands)
      const src = serviceImageUrl(serviceUrl, opts, mercatorBbox({ west, east, north, south }), w, h, { bands: opts.bands });
      jobs.push((async () => {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`Imagery service ${res.status}`);
        const blob = await res.blob();
        if (!blob.type.startsWith("image/")) throw new Error("Imagery service returned no image");
        const img = await loadBlobImage(blob);
        ctx.drawImage(img, px, py, w, h);
      })());
    }
  }
  await Promise.all(jobs);
  // Outside the program's coverage the service returns blank (black/white) pixels.
  const sample = ctx.getImageData(0, 0, widthPx, heightPx).data;
  let blank = 0;
  let total = 0;
  const step = Math.max(4, Math.floor(sample.length / 4 / 5000)) * 4;
  for (let i = 0; i < sample.length; i += step) {
    const r = sample[i], g = sample[i + 1], b = sample[i + 2];
    if ((r < 4 && g < 4 && b < 4) || (r > 251 && g > 251 && b > 251)) blank++;
    total++;
  }
  if (blank / Math.max(total, 1) > 0.3) throw new Error("Imagery service has no coverage here");
  if (attribution) drawAttribution(ctx, widthPx, heightPx, attribution);
  return out.toDataURL("image/jpeg", 0.92);
};

export const MAP_IMAGERY_MAX_TILES = 196;
// ~4K image: sharp in 2D and within every GPU's texture limit for 3D.
export const MAP_IMAGERY_TARGET_PX = 4096;

/** The photo or map brought in under a site. */
export type MapImagery = {
  /** The image (a JPEG data URL), north up, exactly over the site, its credit in the corner. */
  url: string;
  partial: boolean;
  /** What it is and how sharp ("NAIP aerial photo (~60 cm/pixel)"). */
  sourceLabel: string;
  /** The provider's credit. */
  credit: string;
  /** Which photo it is, with its date, season and pixel size (unset for the street map). */
  photo?: PhotoChoice;
  /** The photos the site could have had, best first (GlideLine's photo choices). */
  choices?: PhotoChoice[];
  /** The near-infrared band over the same ground (a grey JPEG data URL), where the photo has one. */
  nir?: string | null;
};

// Downloads a north-up map image exactly covering widthFt x heightFt centered on the location.
// The satellite photo is the best of the photos the site can have (photoChoices: the federal
// aerial photo, a state's own, or Esri's), or the one asked for, trying the next when one can't
// be had.
export const fetchMapImagery = async (
  location: SiteLocation,
  widthFt: number,
  heightFt: number,
  source: MapImagerySource,
  opts: { photo?: PhotoSourceId; choices?: PhotoChoice[]; nir?: boolean } = {}
): Promise<MapImagery> => {
  const bounds = getGeoBounds(location, widthFt, heightFt);
  if (source === "streets") return { ...(await tiledImagery(location, bounds, widthFt, "streets")), credit: MAP_IMAGERY_SOURCES.streets.attribution };
  const choices = opts.choices?.length ? opts.choices : await photoChoices(bounds, { timeoutMs: 15000 }).catch(() => [] as PhotoChoice[]);
  const order = opts.photo ? [...choices.filter(c => c.id === opts.photo), ...choices.filter(c => c.id !== opts.photo)] : choices;
  for (const c of order) {
    if (c.id === "esri") break;
    const svc = IMAGE_SERVICES.find(x => x.id === c.id);
    if (!svc) continue;
    const mpp = Math.max(c.metersPerPx, targetMetersPerPx(bounds, MAP_IMAGERY_TARGET_PX));
    const widthPx = clamp(Math.round(widthFt / FEET_PER_METER / mpp), 1, MAP_IMAGERY_TARGET_PX);
    const heightPx = clamp(Math.round(heightFt / FEET_PER_METER / mpp), 1, MAP_IMAGERY_TARGET_PX);
    for (const service of svc.urls) {
      try {
        const o = { maxPx: svc.maxPx, map: svc.map, wms: svc.wms };
        const [url, nir] = await Promise.all([
          fetchArcgisExportImage(service, bounds, widthPx, heightPx, c.credit, { ...o, bands: svc.rgbBands }),
          opts.nir !== false && svc.nirBand ? fetchArcgisExportImage(service, bounds, widthPx, heightPx, null, { ...o, bands: svc.nirBand }).catch(() => null) : Promise.resolve(null)
        ]);
        return { url, partial: false, sourceLabel: `${c.label} (~${Math.round(mpp * 100)} cm/pixel)`, credit: c.credit, photo: c, choices, nir };
      } catch (err) {
        console.info(`${c.label} unavailable from ${service}`, err);
      }
    }
  }
  // Esri's: its own choice (date and season from its record), or one made up when none was listed
  const esri = choices.find(c => c.id === "esri");
  return { ...(await tiledImagery(location, bounds, widthFt, "satellite")), credit: MAP_IMAGERY_SOURCES.satellite.attribution, photo: esri, choices };
};

/** A map image from map tiles: Esri's satellite tiles or OpenStreetMap's. */
const tiledImagery = async (location: SiteLocation, bounds: GeoBounds, widthFt: number, source: MapImagerySource) => {
  const config = MAP_IMAGERY_SOURCES[source];
  // Pick the zoom whose resolution gives roughly MAP_IMAGERY_TARGET_PX across the area.
  const metersPerPx = widthFt / FEET_PER_METER / MAP_IMAGERY_TARGET_PX;
  const cosLat = Math.cos((location.lat * Math.PI) / 180);
  const idealZoom = Math.ceil(Math.log2((156543.03392 * cosLat) / Math.max(metersPerPx, 0.01)));
  let zoom = clamp(idealZoom, 1, config.maxZoom);
  // Use the sharpest imagery level that actually exists here (beyond z19 coverage is regional).
  if (config.tilemap) {
    while (zoom > 19) {
      const tx = Math.floor(lonToPixel(location.lon, zoom) / ELEVATION_TILE_SIZE);
      const ty = Math.floor(latToPixel(location.lat, zoom) / ELEVATION_TILE_SIZE);
      try {
        const res = await fetch(config.tilemap(zoom, tx, ty));
        const json = res.ok ? await res.json() : null;
        if (json && !json.adjusted && Array.isArray(json.data) && json.data[0] === 1) break;
      } catch {
        // fall through to a lower zoom
      }
      zoom -= 1;
    }
  }
  const mosaic = await loadTileMosaic(bounds, zoom, MAP_IMAGERY_MAX_TILES, config.url);
  if (!mosaic.loadedAny) {
    throw new Error(`Couldn't download ${config.label.toLowerCase()} imagery. Check your internet connection and try again.`);
  }
  const nw = mosaic.toMosaic(bounds.north, bounds.west);
  const se = mosaic.toMosaic(bounds.south, bounds.east);
  const cropW = Math.max(1, se.x - nw.x);
  const cropH = Math.max(1, se.y - nw.y);
  const outScale = Math.min(1, MAP_IMAGERY_TARGET_PX / Math.max(cropW, cropH));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(cropW * outScale));
  out.height = Math.max(1, Math.round(cropH * outScale));
  const outCtx = out.getContext("2d");
  if (!outCtx) throw new Error("Your browser couldn't create a canvas for map data.");
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(mosaic.canvas, nw.x, nw.y, cropW, cropH, 0, 0, out.width, out.height);
  // Attribution required by the tile providers.
  drawAttribution(outCtx, out.width, out.height, config.attribution);
  const metersPerPixel = (156543.03392 * cosLat) / Math.pow(2, mosaic.z);
  return {
    url: out.toDataURL("image/jpeg", 0.92),
    partial: !mosaic.loadedAll,
    sourceLabel: `${config.label === "Satellite" ? "Esri satellite" : "OpenStreetMap"} (~${Math.round(metersPerPixel * 100)} cm/pixel)`
  };
};

// Satellite + labels for browsing in the site picker (the imported image itself has no labels).
export const PICKER_LAYERS: Record<MapImagerySource, { url: string; overlays: string[]; maxNativeZoom: number }> = {
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    overlays: [
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
    ],
    maxNativeZoom: 19
  },
  streets: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    overlays: [],
    maxNativeZoom: 19
  }
};
