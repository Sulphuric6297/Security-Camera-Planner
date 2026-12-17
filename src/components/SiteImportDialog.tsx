// Finding your home, on one map from start to finish: search, the property framed, what will come
// in (each a switch, with where it comes from), then the map filling in as each part lands, with a
// checklist of how each went. (The flow is GlideLine's, in this app's look.)
import { useEffect, useState, type ReactNode } from "react";
import { Car, Check, ChevronRight, Home, Route, Image as ImageIcon, LoaderCircle, MapPin, Mountain, Pencil, Search, Trees, Warehouse, X } from "lucide-react";
import { SitePickerMap, type Arrived } from "./SitePickerMap";
import type { BuildingCandidate } from "../lib/geo/buildings";
import { SITE_MAX_WIDTH_FT, selectionFromBounds, type GeoBounds } from "../lib/geo/core";
import type { PlaceSuggestion } from "../lib/geo/geocode";
import type { MapImagerySource } from "../lib/geo/imagery";
import type { PhotoChoice, PhotoSourceId } from "../lib/geo/photoSources";
import { photoDateText } from "../lib/geo/photoDate";

export type ImportRowId = "photo" | "ground" | "buildings" | "trees" | "cars" | "osm";
export type ImportRow = { id: ImportRowId; label: string; state: "waiting" | "coming" | "done" | "not-here" | "failed"; source?: string; value?: string };
/** The import under way: a row for each part, and what it's doing now. */
export type ImportProgress = { rows: ImportRow[]; text: string; started: number; fraction: number };

type Status = { state: "idle" | "loading" | "error" | "done"; message: string };

const FEET_PER_METER = 3.28084;
const acres = (sqft: number) => sqft / 43560;

/** A switch in a pill: what comes in, and where it's from. */
function Pill({ icon, label, value, on, onChange, fixed, aria, testid }: { icon: ReactNode; label: string; value?: string; on: boolean; onChange?: (v: boolean) => void; fixed?: boolean; aria?: string; testid: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={aria ?? label} disabled={fixed} data-testid={`bring-${testid}`} onClick={() => onChange?.(!on)}
      className={`inline-flex items-center gap-2 min-h-[38px] rounded-xl pl-2 pr-3 py-1 text-[13px] text-left transition-colors ${on ? "bg-white/[0.09] text-slate-50 ring-1 ring-white/[0.08]" : "text-slate-500 ring-1 ring-white/[0.12]"} ${fixed ? "cursor-default" : "hover:bg-white/[0.13]"}`}>
      <span className={`w-[18px] h-[18px] rounded-full grid place-items-center shrink-0 ${on ? "bg-emerald-400 text-zinc-950" : "ring-[1.5px] ring-slate-500"}`}>{on && <Check size={12} strokeWidth={3} />}</span>
      <span className="shrink-0">{icon}</span>
      <span>{label}</span>
      {value && <span className="text-slate-400 text-[12px]">{value}</span>}
    </button>
  );
}

export function SiteImportDialog(p: {
  narrow: boolean;
  /** A site is in already: bringing it in again replaces it. */
  again: boolean;
  query: string;
  onQuery: (q: string) => void;
  suggestions: PlaceSuggestion[];
  showSuggestions: boolean;
  onShowSuggestions: (v: boolean) => void;
  activeSuggestion: number;
  onActiveSuggestion: (fn: (i: number) => number) => void;
  onSearch: (s?: PlaceSuggestion) => void;
  onLocate: () => void;
  view: { lat: number; lon: number; zoom: number; key: number };
  fit: { bounds: GeoBounds; key: number } | null;
  bounds: GeoBounds | null;
  onBounds: (b: GeoBounds) => void;
  /** Back to the search (the frame let go of). */
  onSearchAgain: () => void;
  placeName: string;
  drawing: boolean;
  onDrawing: (v: boolean) => void;
  selectViewSignal: number;
  onSelectView: () => void;
  imagery: MapImagerySource | "keep";
  onImagery: (v: MapImagerySource | "keep") => void;
  hasOwnMap: boolean;
  trees: boolean;
  onTrees: (v: boolean) => void;
  cars: boolean;
  onCars: (v: boolean) => void;
  buildings: boolean;
  onBuildings: (v: boolean) => void;
  osm: boolean;
  onOsm: (v: boolean) => void;
  /** The measured trees grown by the years since the survey. */
  growTrees: boolean;
  onGrowTrees: (v: boolean) => void;
  /** The measured trees' settings: the smallest brought in (ft; 0: all it finds), their crowns' size. */
  treeMinFt: number;
  onTreeMinFt: (v: number) => void;
  crownScale: number;
  onCrownScale: (v: number) => void;
  /** The newest LiDAR survey over the frame (null: none; undefined: still looking). */
  survey: { year: number } | null | undefined;
  /** The photos the frame can have, best first (undefined: still looking), and the one picked
   * (null: the best). */
  photos?: PhotoChoice[];
  photo?: PhotoSourceId | null;
  onPhoto?: (id: PhotoSourceId | null) => void;
  exaggeration: number;
  onExaggeration: (v: number) => void;
  candidates: BuildingCandidate[];
  onToggleCandidate: (id: string) => void;
  onAllCandidates: (keep: boolean) => void;
  scan: { state: string; message: string };
  align: { state: string; movedM: number; nudged: boolean };
  onNudge: (eastM: number, northM: number) => void;
  onAlignReset: () => void;
  status: Status;
  progress: ImportProgress | null;
  arrived: Arrived | null;
  onImport: () => void;
  onClose: () => void;
  onUploadImage: () => void;
  onUploadDem: () => void;
}) {
  const { narrow, bounds, progress } = p;
  const importing = !!progress;
  const searching = p.status.state === "loading" && !importing;
  const dims = bounds ? selectionFromBounds(bounds, "") : null;
  const tooBig = !!dims && (dims.widthFt > SITE_MAX_WIDTH_FT || dims.heightFt > SITE_MAX_WIDTH_FT);
  const framing = !!bounds && !importing;
  const panelW = narrow ? 0 : 372;

  // (the clock while it comes in)
  const [, tick] = useState(0);
  useEffect(() => {
    if (!importing) return;
    const t = window.setInterval(() => tick(n => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [importing]);

  // Escape: stops drawing, else closes (not while it comes in)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if ((e.target as HTMLElement | null)?.getAttribute("aria-label") === "Search address" && p.showSuggestions && p.suggestions.length) return;
      e.stopPropagation();
      if (p.drawing) p.onDrawing(false);
      else if (!importing) p.onClose();
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  });

  // ------------------------------------------------------------ the search
  const searchBox = (
    <form className="relative" onSubmit={e => {
      e.preventDefault();
      if (searching) return;
      if (p.showSuggestions && p.activeSuggestion >= 0 && p.suggestions[p.activeSuggestion]) p.onSearch(p.suggestions[p.activeSuggestion]);
      else if (p.query.trim()) p.onSearch();
    }}>
      <div className="flex items-center gap-2.5 h-[52px] rounded-2xl pl-4 pr-1.5 bg-zinc-900/90 backdrop-blur-xl ring-1 ring-white/10 shadow-2xl focus-within:ring-emerald-400/60">
        <Search size={19} className="text-slate-400 shrink-0" />
        <input aria-label="Search address" autoFocus={!bounds} autoComplete="off" enterKeyHint="search"
          className="flex-1 min-w-0 bg-transparent text-base text-slate-50 placeholder:text-slate-500 focus:outline-none"
          placeholder="Your address, or lat, lon" value={p.query}
          onChange={e => { p.onQuery(e.target.value); p.onShowSuggestions(true); }}
          onFocus={() => p.onShowSuggestions(true)}
          onBlur={() => window.setTimeout(() => p.onShowSuggestions(false), 150)}
          onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); p.onActiveSuggestion(i => Math.min(i + 1, p.suggestions.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); p.onActiveSuggestion(i => Math.max(i - 1, -1)); }
            else if (e.key === "Escape") p.onShowSuggestions(false);
          }} />
        <button type="submit" disabled={!p.query.trim() || searching} aria-label="Search" title="Search" data-testid="site-search"
          className="w-10 h-10 rounded-xl grid place-items-center text-slate-300 hover:text-slate-50 hover:bg-white/10 disabled:opacity-40">
          {searching ? <LoaderCircle size={18} className="animate-spin" /> : <Search size={18} />}
        </button>
      </div>
      {p.showSuggestions && p.suggestions.length > 0 && (
        <ul className="absolute z-10 left-0 right-0 mt-2 rounded-2xl p-1.5 bg-zinc-900/95 backdrop-blur-xl ring-1 ring-white/10 shadow-2xl" role="listbox">
          {p.suggestions.map((s, i) => (
            <li key={`${s.text}-${i}`}>
              <button type="button" onMouseDown={e => { e.preventDefault(); p.onSearch(s); }}
                className={`w-full flex items-center gap-3 text-left px-2.5 py-2.5 rounded-xl ${i === p.activeSuggestion ? "bg-emerald-500/15" : "hover:bg-white/[0.07]"}`}>
                <span className="w-9 h-9 rounded-[11px] grid place-items-center bg-emerald-400/15 text-emerald-300 shrink-0">{/\d/.test(s.text.split(" ")[0] ?? "") ? <Home size={18} /> : <MapPin size={18} />}</span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-slate-50 truncate">{s.text}</span>
                  {s.detail && <span className="block text-[12.5px] text-slate-400 truncate">{s.detail}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
  const drawBtn = (
    <button type="button" aria-pressed={p.drawing} onClick={() => p.onDrawing(!p.drawing)}
      className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold shadow ${p.drawing ? "bg-amber-400 text-zinc-950" : "bg-zinc-900/85 backdrop-blur ring-1 ring-white/10 text-slate-200 hover:bg-zinc-800"}`}>
      <Pencil size={13} /> {p.drawing ? "Drawing… (Esc stops)" : bounds ? "Draw a new area" : "Draw the area"}
    </button>
  );
  const viewBtn = (
    <button type="button" onClick={p.onSelectView} title="Use the part of the map you can see"
      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full text-[13px] font-semibold shadow bg-zinc-900/85 backdrop-blur ring-1 ring-white/10 text-slate-200 hover:bg-zinc-800">
      Use this view
    </button>
  );
  const errorEl = p.status.state === "error" && <div className="text-[13px] text-red-300" role="alert" data-testid="import-error">{p.status.message}</div>;

  // ------------------------------------------------------------ the frame
  const kept = p.candidates.filter(c => c.selected).length;
  const mapped = p.candidates.filter(c => c.source === "osm").length;
  const detected = p.candidates.length - mapped;
  const sizeEl = dims && (
    <div className={`rounded-xl px-3 py-2 text-[13px] ${tooBig ? "bg-red-900/40 text-red-200" : "bg-white/[0.06] text-slate-200"}`} data-testid="site-size">
      <span className="font-semibold">{acres(dims.widthFt * dims.heightFt).toFixed(acres(dims.widthFt * dims.heightFt) < 10 ? 1 : 0)} acres</span> · {Math.round(dims.widthFt).toLocaleString()} × {Math.round(dims.heightFt).toLocaleString()} ft
      <span className="text-slate-400"> · {Math.round(dims.widthFt / FEET_PER_METER)} × {Math.round(dims.heightFt / FEET_PER_METER)} m</span>
      {tooBig && <div className="text-xs mt-1">Keep each side under {SITE_MAX_WIDTH_FT.toLocaleString()} ft.</div>}
      {!p.drawing && <div className="text-[11.5px] text-slate-400 mt-0.5">{narrow ? "Drag the corners, or ✥ to move it" : "Drag the corners or ✥ · Shift+drag draws a new one"}</div>}
    </div>
  );
  const buildingsEl = p.buildings && (
    <div className="rounded-xl bg-white/[0.045] p-2.5 flex flex-col gap-1.5" data-testid="import-buildings">
      {p.scan.state === "loading" ? (
        <div className="flex items-center gap-2 text-[13px] text-slate-300"><LoaderCircle className="w-3.5 h-3.5 animate-spin" /> Looking for buildings…</div>
      ) : p.scan.state === "error" && !p.candidates.length ? (
        <p className="text-[12px] text-amber-300/90">{p.scan.message}</p>
      ) : !p.candidates.length ? (
        <p className="text-[12px] text-slate-400">No buildings found here. You can draw them on the photo after.</p>
      ) : (
        <>
          <div className="text-[13.5px] font-semibold text-slate-100">{kept} of {p.candidates.length} buildings will be added</div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-slate-400">
            {mapped > 0 && <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-green-500/70 ring-1 ring-green-400" />{mapped} mapped (OpenStreetMap)</span>}
            {detected > 0 && <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-amber-500/70 ring-1 ring-amber-400" />{detected} found on the photo: check {detected === 1 ? "it" : "them"}</span>}
          </div>
          <p className="text-[11.5px] text-slate-400">{narrow ? "Tap" : "Click"} a building on the map to leave it out, or bring it back.</p>
          <div className="rounded-lg bg-black/20 px-2 py-1.5 flex items-center gap-1" data-testid="building-align">
            <span className="text-[11.5px] text-slate-300 mr-auto">
              {p.align.state === "working" ? <span className="inline-flex items-center gap-1.5"><LoaderCircle className="w-3 h-3 animate-spin" /> Lining up with the photo…</span>
                : p.align.nudged ? "Moved by hand."
                : p.align.state === "done" ? `Lined up with the photo (moved ~${p.align.movedM < 1 ? "<1" : Math.round(p.align.movedM)} m).`
                : "Off the roofs? Nudge them:"}
            </span>
            {([
              { label: "←", title: "Move all outlines west (0.5 m)", e: -0.5, n: 0 },
              { label: "→", title: "Move all outlines east (0.5 m)", e: 0.5, n: 0 },
              { label: "↑", title: "Move all outlines north (0.5 m)", e: 0, n: 0.5 },
              { label: "↓", title: "Move all outlines south (0.5 m)", e: 0, n: -0.5 }
            ]).map(b => (
              <button key={b.label} type="button" title={b.title} aria-label={b.title} onClick={() => p.onNudge(b.e, b.n)} className="w-7 h-7 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 text-sm">{b.label}</button>
            ))}
            <button type="button" onClick={p.onAlignReset} className="px-2 h-7 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-slate-300" title="Put the outlines back where the map data had them">Original</button>
          </div>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => p.onAllCandidates(true)} className="flex-1 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11.5px] font-semibold text-slate-200">Keep all</button>
            <button type="button" onClick={() => p.onAllCandidates(false)} className="flex-1 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[11.5px] font-semibold text-slate-200">Remove all</button>
          </div>
        </>
      )}
    </div>
  );
  const photo = p.imagery !== "streets";
  // The photo that will come in: the one picked, or the best
  const photos = p.photos ?? [];
  const chosen = photos.find(c => c.id === p.photo) ?? photos[0];
  const photoWhen = (c: PhotoChoice) => [c.date ? photoDateText({ date: c.date, dateTo: c.dateTo }) : "", c.season === "leaf-on" ? "in leaf" : c.season === "leaf-off" ? "trees bare" : ""].filter(Boolean).join(", ");
  const photoShort = (c: PhotoChoice) => c.label.replace(/ aerial photo| satellite/gi, "").replace(/\s*\(.*\)$/, "");
  const inches = (c: PhotoChoice) => Math.max(1, Math.round((c.metersPerPx * 100) / 2.54));
  const photoChoiceEl = p.imagery === "satellite" && photos.length > 1 && (
    <div className="rounded-xl bg-white/[0.035] p-2" role="radiogroup" aria-label="Which photo" data-testid="photo-choices">
      <div className="text-[12.5px] font-semibold text-slate-300 px-1 pb-1.5">Which photo</div>
      <div className="flex flex-col gap-1">
        {photos.slice(0, 4).map((c, i) => {
          const on = chosen?.id === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} data-photo={c.id} onClick={() => p.onPhoto?.(i === 0 ? null : c.id)}
              className={`flex items-center gap-2 text-left px-2.5 py-1.5 rounded-lg text-[12.5px] ${on ? "bg-emerald-500/15 ring-1 ring-emerald-400/50 text-slate-50" : "bg-white/[0.04] hover:bg-white/[0.08] text-slate-300"}`}>
              <span className="flex-1 min-w-0">
                <span className="font-semibold">{photoShort(c)}</span>
                {i === 0 && <span className="ml-1.5 text-[10.5px] font-bold uppercase tracking-wide text-emerald-300">Best</span>}
                <span className="block text-[11.5px] text-slate-400 truncate">{[photoWhen(c), `${inches(c)} in detail`, c.nir ? "infrared" : ""].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
  const treesValue = p.survey === undefined ? "" : p.survey ? `measured from the air · ${p.survey.year || "USGS"} survey` : "from the photo";
  const pills = (
    <div className="flex flex-wrap gap-2" data-testid="import-what" data-here={p.survey === undefined ? "looking" : "ready"}>
      {p.imagery === "keep"
        ? <Pill testid="photo" icon={<ImageIcon size={15} />} label="Your own map" on fixed />
        : <Pill testid="photo" icon={<ImageIcon size={15} />} label={photo ? "Photo" : "Street map"} value={photo ? (chosen ? [photoShort(chosen), chosen.date ? photoWhen(chosen) : ""].filter(Boolean).join(" · ") : "satellite") : "OpenStreetMap"} aria={photo ? "Photo (satellite): switch to a street map" : "Street map: switch to the satellite photo"} on onChange={() => p.onImagery(photo ? "streets" : "satellite")} />}
      <Pill testid="ground" icon={<Mountain size={15} />} label="Ground" on fixed />
      <Pill testid="buildings" icon={<Warehouse size={15} />} label="Buildings" value={p.buildings && p.candidates.length ? `${kept} of ${p.candidates.length}` : undefined} on={p.buildings} onChange={p.onBuildings} aria="3D buildings" />
      <Pill testid="trees" icon={<Trees size={15} />} label="Trees" value={p.trees ? treesValue : undefined} on={p.trees} onChange={p.onTrees} aria="Place trees (measured from the air, or from the photo)" />
      <Pill testid="osm" icon={<Route size={15} />} label="Roads, paths and more" value="OpenStreetMap" on={p.osm} onChange={p.onOsm} aria="Roads, driveways, sidewalks, parking, water, fences and mapped trees (OpenStreetMap)" />
      <Pill testid="cars" icon={<Car size={15} />} label="Parked cars" value="experimental" on={p.cars} onChange={p.onCars} aria="Place parked cars from the photo (experimental)" />
    </div>
  );
  const moreEl = (
    <details className="group rounded-xl bg-white/[0.035] px-3 py-2" data-testid="import-more">
      <summary className="cursor-pointer text-[12.5px] font-semibold text-slate-300 list-none flex items-center justify-between">More options<ChevronRight size={14} className="text-slate-500 group-open:rotate-90 transition-transform" /></summary>
      <div className="mt-2.5 flex flex-col gap-3 text-[12px] text-slate-400">
        <div>
          <div className="font-semibold text-slate-200 mb-1">Ground height</div>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Terrain height">
            {[1, 2, 3, 5].map(v => (
              <button type="button" role="radio" aria-checked={p.exaggeration === v} key={v} onClick={() => p.onExaggeration(v)}
                className={`py-1.5 rounded-lg text-xs font-semibold ${p.exaggeration === v ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50" : "bg-white/[0.05] text-slate-300 hover:bg-white/10"}`}>{v === 1 ? "Real" : `${v}×`}</button>
            ))}
          </div>
          <p className="mt-1">Real is best for true camera views; taller shows gentle slopes.</p>
        </div>
        {p.survey && p.survey.year > 0 && (
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" className="mt-0.5 accent-emerald-500" checked={p.growTrees} onChange={e => p.onGrowTrees(e.target.checked)} aria-label="Grow the measured trees to today" />
            <span><span className="font-semibold text-slate-200">Grow the measured trees to today</span><br />The survey was flown in {p.survey.year}; trees have grown since (about 2 ft a year while young).</span>
          </label>
        )}
        {p.survey && (
          <div data-testid="measured-trees">
            <div className="font-semibold text-slate-200 mb-1">Measured trees</div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-24 shrink-0">Smallest</span>
              <div className="grid grid-cols-4 gap-1 flex-1" role="radiogroup" aria-label="Smallest measured tree">
                {[0, 20, 25, 30].map(v => (
                  <button type="button" role="radio" aria-checked={p.treeMinFt === v} key={v} onClick={() => p.onTreeMinFt(v)}
                    className={`py-1 rounded-lg text-[11px] font-semibold ${p.treeMinFt === v ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50" : "bg-white/[0.05] text-slate-300 hover:bg-white/10"}`}>{v ? `${v} ft` : "All"}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-24 shrink-0">Crowns</span>
              <div className="grid grid-cols-3 gap-1 flex-1" role="radiogroup" aria-label="Measured crowns">
                {[[0.8, "Smaller"], [1, "As measured"], [1.2, "Fuller"]].map(([v, l]) => (
                  <button type="button" role="radio" aria-checked={p.crownScale === v} key={String(v)} onClick={() => p.onCrownScale(v as number)}
                    className={`py-1 rounded-lg text-[11px] font-semibold ${p.crownScale === v ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50" : "bg-white/[0.05] text-slate-300 hover:bg-white/10"}`}>{l}</button>
                ))}
              </div>
            </div>
          </div>
        )}
        <div>
          <div className="font-semibold text-slate-200 mb-1">Your own map image</div>
          <p>A screenshot of your property, north up. Draw the frame round the same area and the ground and buildings line up with it.</p>
          <div className="flex gap-1.5 mt-1.5">
            <button type="button" onClick={p.onUploadImage} className="flex-1 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-slate-200 font-semibold">Upload screenshot</button>
            <button type="button" disabled={!p.hasOwnMap} aria-pressed={p.imagery === "keep"} onClick={() => p.onImagery(p.imagery === "keep" ? "satellite" : "keep")}
              className={`flex-1 py-1.5 rounded-lg font-semibold disabled:opacity-35 ${p.imagery === "keep" ? "bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50" : "bg-white/[0.06] hover:bg-white/10 text-slate-200"}`}>Keep mine</button>
          </div>
        </div>
        <div>
          <div className="font-semibold text-slate-200 mb-1">Elevation from a LiDAR file</div>
          <p>A DEM GeoTIFF from the <a className="text-emerald-300 underline" href="https://apps.nationalmap.gov/downloader/" target="_blank" rel="noreferrer">USGS National Map</a>, after the site is in. It snaps into place.</p>
          <button type="button" onClick={p.onUploadDem} className="mt-1.5 w-full py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 text-slate-200 font-semibold">Upload elevation GeoTIFF</button>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">Free public data, no account: imagery © Esri/Maxar or © OpenStreetMap; elevation from USGS 3DEP (US) or AWS Terrain Tiles; buildings © OpenStreetMap contributors; trees measured by USGS 3DEP LiDAR (US, where flown); roads, paths, fences and water © OpenStreetMap contributors and OpenFreeMap; creeks and ponds from USGS The National Map, 3D Hydrography Program (US). Maps are north up.</p>
      </div>
    </details>
  );
  const goBtn = (
    <button type="button" onClick={p.onImport} disabled={!bounds || tooBig || importing} data-testid="import-site"
      className="w-full h-12 rounded-[14px] bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-zinc-950 text-[15px] font-bold disabled:opacity-40">
      {p.again ? "Import site again" : "Import site"}
    </button>
  );

  // ------------------------------------------------------------ while it comes in
  const secs = progress ? Math.max(0, Math.floor((Date.now() - progress.started) / 1000)) : 0;
  const fraction = progress?.fraction ?? 0;
  const ring = (size: number) => {
    const r = size / 2 - 4, c = 2 * Math.PI * r;
    return (
      <div className="relative shrink-0" style={{ width: size, height: size }} role="progressbar" aria-label="Import progress" aria-valuenow={Math.round(fraction * 100)}>
        <svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={4.5} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#34d399" strokeWidth={4.5} strokeLinecap="round" strokeDasharray={`${c * fraction} ${c}`} className="transition-[stroke-dasharray] duration-500" /></svg>
        <span className="absolute inset-0 grid place-items-center text-[12px] font-bold text-slate-100">{Math.round(fraction * 100)}%</span>
      </div>
    );
  };
  const checklist = progress && (
    <div data-testid="import-status" aria-live="polite">
      <div className="flex items-center gap-3 mb-1">
        {ring(narrow ? 42 : 50)}
        <div className="min-w-0">
          <div className="font-semibold text-[15px] text-slate-50 truncate">{p.placeName ? `Bringing in ${p.placeName}` : "Bringing in your site"}</div>
          <div className="text-[12.5px] text-slate-400 truncate">{progress.text} <span className="tabular-nums" data-testid="import-elapsed">· {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span></div>
        </div>
      </div>
      {progress.rows.map(r => {
        const done = r.state === "done", miss = r.state === "not-here" || r.state === "failed";
        return (
          <div key={r.id} className="flex items-center gap-3 py-[7px] text-[13.5px]" data-testid={`import-row-${r.id}`} data-state={r.state}>
            <span className={`w-[22px] h-[22px] rounded-full grid place-items-center shrink-0 ${done ? "bg-emerald-400 text-zinc-950" : miss ? "ring-[1.5px] ring-slate-600" : "ring-2 ring-emerald-400/25"}`}>
              {done ? <Check size={13} strokeWidth={3} /> : r.state === "coming" ? <LoaderCircle size={14} className="animate-spin text-emerald-300" /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className={miss || r.state === "waiting" ? "text-slate-400" : "text-slate-50"}>{r.label}</span>
              {r.source && <span className="block text-[11.5px] text-slate-500 truncate">{r.source}</span>}
            </span>
            <span className={`text-[13px] tabular-nums text-right ${r.state === "coming" ? "text-emerald-300 font-semibold" : "text-slate-400"}`}>
              {r.value ?? (done ? "Done" : r.state === "not-here" ? "Not here" : r.state === "failed" ? "Didn't come" : "")}
            </span>
          </div>
        );
      })}
    </div>
  );

  // ------------------------------------------------------------ the screen
  const mapEl = (
    <SitePickerMap imagery={p.imagery === "streets" ? "streets" : "satellite"} view={p.view} fit={p.fit} pad={{ right: panelW, bottom: narrow ? Math.round((typeof window === "undefined" ? 800 : window.innerHeight) * 0.55) - 60 : 0 }}
      selection={bounds} drawing={p.drawing} onDrawingChange={p.onDrawing} selectViewSignal={p.selectViewSignal} onLocate={p.onLocate}
      candidates={p.buildings && !importing ? p.candidates : []} onToggleCandidate={p.onToggleCandidate} arrived={p.arrived} locked={importing} compact={narrow}
      onSelect={b => { if (!importing) p.onBounds(b); }} />
  );
  const placeChip = bounds && (
    <div className="inline-flex items-center gap-2 h-11 rounded-full pl-3.5 pr-1.5 max-w-full bg-zinc-900/90 backdrop-blur-xl ring-1 ring-white/10 shadow-xl" data-testid="place-chip">
      <Home size={16} className="text-emerald-300 shrink-0" />
      <span className="font-semibold text-[14px] text-slate-50 truncate">{p.placeName || "Your area"}</span>
      {!importing && <button type="button" className="w-8 h-8 rounded-full grid place-items-center text-slate-400 hover:text-slate-100 hover:bg-white/10" aria-label="Search again" title="Search again" onClick={p.onSearchAgain}><X size={15} /></button>}
    </div>
  );
  const closeBtn = (
    <button type="button" className="w-11 h-11 rounded-full grid place-items-center bg-zinc-900/90 backdrop-blur-xl ring-1 ring-white/10 shadow-xl text-slate-300 hover:text-slate-50 disabled:opacity-40" onClick={p.onClose} disabled={importing} aria-label="Close" title={importing ? "Coming in…" : "Close (Esc)"}><X size={20} /></button>
  );
  const hint = (p.drawing || framing) && (
    <div className="pointer-events-none rounded-full bg-zinc-900/85 px-3 py-1 text-[11.5px] text-slate-300 shadow whitespace-nowrap">
      {p.drawing ? "Drag across the map to draw your area" : `Drag the corners to resize · drag ✥ to move · ${narrow ? "tap" : "click"} a building to leave it out`}
    </div>
  );
  const title = p.again ? "Change or re-import your site" : "Find your home";
  const panelBody = importing ? checklist : framing ? (
    <>
      <div className="flex gap-2 flex-wrap">{drawBtn}</div>
      {sizeEl}
      {buildingsEl}
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mt-1">What comes in</div>
      {pills}
      {photoChoiceEl}
      {errorEl}
      {p.again && <p className="text-[12px] text-amber-200/90" data-testid="import-again">Replaces the map, ground and imported buildings and trees. Your cameras and edits stay.</p>}
      {!narrow && goBtn}
      {moreEl}
    </>
  ) : null;

  if (narrow) {
    return (
      <div className="fixed inset-0 z-[60] bg-zinc-950" role="dialog" aria-modal="true" aria-label={title}>
        <div className="absolute inset-0">{mapEl}</div>
        <div className="absolute left-3 right-3 top-[max(10px,env(safe-area-inset-top))] z-[1100] flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">{bounds ? placeChip : <div className="font-bold text-slate-50 text-[17px] drop-shadow pl-1">{title}</div>}</div>
            {closeBtn}
          </div>
          {!bounds && !importing && <>{searchBox}<div className="flex gap-2">{drawBtn}{viewBtn}</div>{errorEl}</>}
        </div>
        {panelBody && (
          <div className="absolute left-0 right-0 bottom-0 z-[1100] max-h-[55%] overflow-y-auto rounded-t-[22px] bg-zinc-900/95 backdrop-blur-xl ring-1 ring-white/10 shadow-2xl px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] flex flex-col gap-2.5 [&>*]:shrink-0" data-testid="import-panel">
            <div className="w-[38px] h-[5px] rounded-full bg-white/25 mx-auto" />
            {framing && goBtn}
            {panelBody}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] bg-zinc-950" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0">{mapEl}</div>
      <div className="absolute top-4 right-4 z-[1100]">{closeBtn}</div>
      {!bounds && !importing && (
        <div className="absolute left-1/2 -translate-x-1/2 top-4 z-[1100] w-[min(600px,calc(100%-180px))] flex flex-col gap-2">
          <div className="text-center font-bold text-slate-50 text-[17px] drop-shadow">{title}</div>
          {searchBox}
          <div className="flex items-center justify-center gap-2">{drawBtn}{viewBtn}</div>
          {errorEl}
          {!p.query && !p.drawing && <div className="text-center text-[13px] text-slate-300 drop-shadow">Search for your address, or draw the area round your property.</div>}
        </div>
      )}
      {bounds && <div className="absolute left-16 top-4 z-[1100] max-w-[45%]">{placeChip}</div>}
      {panelBody && (
        <div className="absolute right-4 top-[72px] z-[1100] w-[372px] max-h-[calc(100%-90px)] overflow-y-auto rounded-[22px] p-[18px] bg-zinc-900/90 backdrop-blur-xl ring-1 ring-white/10 shadow-2xl flex flex-col gap-2.5 [&>*]:shrink-0" data-testid="import-panel">
          {panelBody}
        </div>
      )}
      <div className="absolute bottom-7 z-[1100] flex justify-center" style={{ left: 0, right: panelW }}>{hint}</div>
    </div>
  );
}
