import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import L from "leaflet";
import { BuildingCandidate } from "../lib/geo/buildings";
import { GeoBounds, SITE_MIN_WIDTH_FT, selectionFromBounds } from "../lib/geo/core";
import { MAP_IMAGERY_SOURCES, MapImagerySource, PICKER_LAYERS, STATE_ORTHO_SOURCES } from "../lib/geo/imagery";


// Interactive satellite map used to pick the site.
// Drag pans the map; draw a rectangle with the Draw tool or Shift+drag; then move/resize it with its handles.
// Building candidates are drawn on top and toggled by clicking them. While the site comes in,
// what has landed (the photo, then the trees) is drawn in the frame.
export type Arrived = { bounds: GeoBounds; photo?: string; trees: { lat: number; lon: number; rM: number }[]; shapes?: { points: { lat: number; lon: number }[]; area: boolean; color: string; weight: number }[] };

/** The locate button's picture (a crosshair). */
const LOCATE_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>';

export function SitePickerMap({
  imagery,
  view,
  selection,
  drawing,
  onDrawingChange,
  onSelect,
  selectViewSignal,
  candidates,
  onToggleCandidate,
  onLocate,
  fit,
  pad = { right: 0, bottom: 0 },
  arrived,
  locked = false,
  compact = false
}: {
  imagery: MapImagerySource;
  view: { lat: number; lon: number; zoom: number; key: number };
  selection: GeoBounds | null;
  drawing: boolean;
  onDrawingChange: (drawing: boolean) => void;
  onSelect: (bounds: GeoBounds) => void;
  selectViewSignal: number;
  candidates: BuildingCandidate[];
  onToggleCandidate: (id: string) => void;
  /** Under the zoom buttons, a button that goes to where you are. */
  onLocate?: () => void;
  /** Flown to and framed (each new `key`), clear of the panel over the map (`pad`, px). */
  fit?: { bounds: GeoBounds; key: number } | null;
  pad?: { right: number; bottom: number };
  /** What has come in so far, drawn in the frame. */
  arrived?: Arrived | null;
  /** While the site comes in: the frame stays as it is. */
  locked?: boolean;
  /** A phone: no zoom buttons (pinch), and the locate button below the bar over the map. */
  compact?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.Layer[]>([]);
  const rectRef = useRef<L.Rectangle | null>(null);
  const handlesRef = useRef<L.Marker[]>([]);
  const candidateLayerRef = useRef<L.LayerGroup | null>(null);
  const arrivedLayerRef = useRef<L.LayerGroup | null>(null);
  const onLocateRef = useRef(onLocate);
  onLocateRef.current = onLocate;
  const onSelectRef = useRef(onSelect);
  const onDrawingChangeRef = useRef(onDrawingChange);
  const onToggleRef = useRef(onToggleCandidate);
  const drawingRef = useRef(drawing);
  onSelectRef.current = onSelect;
  onDrawingChangeRef.current = onDrawingChange;
  onToggleRef.current = onToggleCandidate;
  drawingRef.current = drawing;

  const boundsToObj = (b: L.LatLngBounds): GeoBounds => ({ north: b.getNorth(), south: b.getSouth(), west: b.getWest(), east: b.getEast() });
  const dimsLabel = (b: GeoBounds) => {
    const d = selectionFromBounds(b, "");
    return `${Math.round(d.widthFt)} × ${Math.round(d.heightFt)} ft`;
  };
  const isUsable = (b: GeoBounds) => {
    const d = selectionFromBounds(b, "");
    return d.widthFt >= SITE_MIN_WIDTH_FT && d.heightFt >= SITE_MIN_WIDTH_FT;
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: !compact, maxZoom: 21, attributionControl: true, boxZoom: false })
      .setView([view.lat, view.lon], view.zoom);
    mapRef.current = map;
    arrivedLayerRef.current = L.layerGroup().addTo(map);
    candidateLayerRef.current = L.layerGroup().addTo(map);
    // (where you are: a button under the zoom buttons, in their look)
    const Locate = L.Control.extend({
      onAdd() {
        const box = L.DomUtil.create("div", "leaflet-bar leaflet-control");
        const a = L.DomUtil.create("a", "site-locate", box) as HTMLAnchorElement;
        a.href = "#";
        a.setAttribute("role", "button");
        a.setAttribute("aria-label", "Go to where I am");
        a.title = "Go to where I am";
        a.setAttribute("data-testid", "site-locate");
        a.innerHTML = LOCATE_SVG;
        L.DomEvent.disableClickPropagation(box);
        L.DomEvent.on(a, "click", e => { L.DomEvent.preventDefault(e); onLocateRef.current?.(); });
        return box;
      }
    });
    if (onLocateRef.current) new Locate({ position: "topleft" }).addTo(map);
    const resize = window.setTimeout(() => map.invalidateSize(), 60);

    // Rectangle drawing: Draw tool, or Shift+drag at any time. Pointer events so touch works too.
    const container = map.getContainer();
    let start: L.LatLng | null = null;
    let preview: L.Rectangle | null = null;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !(drawingRef.current || e.shiftKey)) return;
      if ((e.target as HTMLElement).closest(".leaflet-control, .site-handle")) return;
      e.preventDefault();
      e.stopPropagation();
      container.setPointerCapture?.(e.pointerId);
      start = map.mouseEventToLatLng(e as unknown as MouseEvent);
      preview = L.rectangle(L.latLngBounds(start, start), { color: "#f59e0b", weight: 2, fillOpacity: 0.12, interactive: false }).addTo(map);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!start || !preview) return;
      e.preventDefault();
      e.stopPropagation();
      const b = L.latLngBounds(start, map.mouseEventToLatLng(e as unknown as MouseEvent));
      preview.setBounds(b);
      preview.unbindTooltip();
      preview.bindTooltip(dimsLabel(boundsToObj(b)), { permanent: true, direction: "center", className: "site-picker-tooltip" }).openTooltip();
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!start) return;
      e.stopPropagation();
      const b = L.latLngBounds(start, map.mouseEventToLatLng(e as unknown as MouseEvent));
      preview?.remove();
      preview = null;
      start = null;
      const bounds = boundsToObj(b);
      if (isUsable(bounds)) {
        onSelectRef.current(bounds);
        onDrawingChangeRef.current(false);
      }
    };
    container.addEventListener("pointerdown", onPointerDown, true);
    container.addEventListener("pointermove", onPointerMove, true);
    container.addEventListener("pointerup", onPointerUp, true);
    return () => {
      window.clearTimeout(resize);
      container.removeEventListener("pointerdown", onPointerDown, true);
      container.removeEventListener("pointermove", onPointerMove, true);
      container.removeEventListener("pointerup", onPointerUp, true);
      map.remove();
      mapRef.current = null;
      rectRef.current = null;
      handlesRef.current = [];
      layersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    mapRef.current?.setView([view.lat, view.lon], view.zoom);
  }, [view.key]);

  // Framed: the area in view, clear of the panel
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !fit) return;
    map.invalidateSize();
    map.fitBounds(L.latLngBounds([fit.bounds.south, fit.bounds.west], [fit.bounds.north, fit.bounds.east]), {
      paddingTopLeft: [60, 90], paddingBottomRight: [pad.right + 40, pad.bottom + 90], maxZoom: 19, animate: false
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit?.key]);

  // What has come in: the photo in the frame, then the trees on it
  useEffect(() => {
    const group = arrivedLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (!arrived) return;
    const b = arrived.bounds;
    if (arrived.photo) L.imageOverlay(arrived.photo, L.latLngBounds([b.south, b.west], [b.north, b.east]), { opacity: 1, className: "site-arrived-photo" }).addTo(group);
    for (const sh of arrived.shapes ?? []) {
      const ll = sh.points.map(p => [p.lat, p.lon] as [number, number]);
      (sh.area ? L.polygon(ll, { color: sh.color, weight: 1.5, fillColor: sh.color, fillOpacity: 0.35, interactive: false }) : L.polyline(ll, { color: sh.color, weight: sh.weight, opacity: 0.9, interactive: false })).addTo(group);
    }
    for (const t of arrived.trees) L.circle([t.lat, t.lon], { radius: t.rM, color: "#34d399", weight: 1.5, fillColor: "#065f46", fillOpacity: 0.45, interactive: false }).addTo(group);
  }, [arrived]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getContainer().style.cursor = drawing ? "crosshair" : "";
  }, [drawing]);

  // "Select this view": the visible map minus a margin.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || selectViewSignal === 0) return;
    const b = map.getBounds().pad(-0.12);
    const bounds = boundsToObj(b);
    if (isUsable(bounds)) onSelectRef.current(bounds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectViewSignal]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    layersRef.current.forEach(layer => map.removeLayer(layer));
    const config = PICKER_LAYERS[imagery];
    const attribution = MAP_IMAGERY_SOURCES[imagery].attribution;
    const base = L.tileLayer(config.url, { maxZoom: 21, maxNativeZoom: config.maxNativeZoom, attribution });
    // Statewide 6-inch orthoimagery drawn over Esri inside its region (ImageServer exportImage per web-mercator tile).
    const stateLayers = imagery === "satellite"
      ? STATE_ORTHO_SOURCES.map(src => {
        const OrthoLayer = L.TileLayer.extend({
          getTileUrl(this: L.TileLayer, coords: L.Coords) {
            const size = 256;
            const nw = L.CRS.EPSG3857.project(map.unproject(L.point(coords.x * size, coords.y * size), coords.z));
            const se = L.CRS.EPSG3857.project(map.unproject(L.point((coords.x + 1) * size, (coords.y + 1) * size), coords.z));
            return `${src.services[0]}/exportImage?bbox=${nw.x},${se.y},${se.x},${nw.y}&bboxSR=3857&imageSR=3857&size=${size},${size}&format=png&transparent=true&f=image`;
          }
        });
        return new (OrthoLayer as any)("", {
          minZoom: 14,
          maxZoom: 21,
          maxNativeZoom: 20,
          bounds: L.latLngBounds([src.region.south, src.region.west], [src.region.north, src.region.east]),
          attribution: src.attribution
        }) as L.TileLayer;
      })
      : [];
    const overlays = config.overlays.map(url => L.tileLayer(url, { maxZoom: 21, maxNativeZoom: config.maxNativeZoom }));
    layersRef.current = [base, ...stateLayers, ...overlays];
    layersRef.current.forEach(layer => layer.addTo(map));
  }, [imagery]);

  // Selection rectangle with corner handles (resize) and a center handle (move).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    handlesRef.current.forEach(h => h.remove());
    handlesRef.current = [];
    if (!selection || locked) {
      if (selection && rectRef.current) return;
      rectRef.current?.remove();
      rectRef.current = null;
      return;
    }
    const latLngBounds = L.latLngBounds([selection.south, selection.west], [selection.north, selection.east]);
    if (!rectRef.current) {
      rectRef.current = L.rectangle(latLngBounds, {
        color: "#10b981",
        weight: 3,
        fillColor: "#10b981",
        fillOpacity: 0.08,
        dashArray: "8 6",
        interactive: false
      }).addTo(map);
    } else {
      rectRef.current.setBounds(latLngBounds);
    }
    const rect = rectRef.current;
    const setLabel = (b: GeoBounds) => {
      rect.unbindTooltip();
      rect.bindTooltip(dimsLabel(b), { permanent: true, direction: "top", className: "site-picker-tooltip", offset: [0, -22] }).openTooltip(L.latLng(b.north, (b.west + b.east) / 2));
    };
    setLabel(selection);

    let live: GeoBounds = { ...selection };
    const cornerIcon = L.divIcon({ className: "site-handle site-handle-corner", iconSize: [16, 16] });
    const moveIcon = L.divIcon({ className: "site-handle site-handle-move", iconSize: [30, 30], html: "<span>✥</span>" });
    const corners: { key: "nw" | "ne" | "se" | "sw"; pos: () => L.LatLngExpression }[] = [
      { key: "nw", pos: () => [live.north, live.west] },
      { key: "ne", pos: () => [live.north, live.east] },
      { key: "se", pos: () => [live.south, live.east] },
      { key: "sw", pos: () => [live.south, live.west] }
    ];
    const markers: L.Marker[] = [];
    // Move handle sits on the top edge: the middle of the area is usually the house the user searched for.
    const center = () => L.latLng(live.north, (live.west + live.east) / 2);
    const refresh = (except?: L.Marker) => {
      rect.setBounds(L.latLngBounds([live.south, live.west], [live.north, live.east]));
      setLabel(live);
      corners.forEach((c, i) => { if (markers[i] !== except) markers[i].setLatLng(c.pos()); });
      if (markers[4] !== except) markers[4].setLatLng(center());
    };
    corners.forEach(c => {
      const marker = L.marker(c.pos(), { icon: cornerIcon, draggable: true, keyboard: false, zIndexOffset: 1000 }).addTo(map);
      marker.on("drag", () => {
        const p = marker.getLatLng();
        if (c.key.includes("n")) live.north = p.lat; else live.south = p.lat;
        if (c.key.includes("w")) live.west = p.lng; else live.east = p.lng;
        const n = Math.max(live.north, live.south);
        const sth = Math.min(live.north, live.south);
        const e = Math.max(live.east, live.west);
        const w = Math.min(live.east, live.west);
        live = { north: n, south: sth, east: e, west: w };
        refresh(marker);
      });
      marker.on("dragend", () => { if (isUsable(live)) onSelectRef.current({ ...live }); else refresh(); });
      markers.push(marker);
    });
    const mover = L.marker(center(), { icon: moveIcon, draggable: true, keyboard: false, zIndexOffset: 1000, title: "Drag to move the area" }).addTo(map);
    let moveStart: L.LatLng | null = null;
    let startBounds = live;
    mover.on("dragstart", () => { moveStart = mover.getLatLng(); startBounds = { ...live }; });
    mover.on("drag", () => {
      if (!moveStart) return;
      const p = mover.getLatLng();
      const dLat = p.lat - moveStart.lat;
      const dLon = p.lng - moveStart.lng;
      live = { north: startBounds.north + dLat, south: startBounds.south + dLat, west: startBounds.west + dLon, east: startBounds.east + dLon };
      refresh(mover);
    });
    mover.on("dragend", () => onSelectRef.current({ ...live }));
    markers.push(mover);
    handlesRef.current = markers;
  }, [selection, locked]);

  // Building candidates: green = mapped (OpenStreetMap), amber = detected; faded when excluded. Click to toggle.
  useEffect(() => {
    const group = candidateLayerRef.current;
    if (!group) return;
    group.clearLayers();
    candidates.forEach(c => {
      const color = c.source === "osm" ? "#22c55e" : "#f59e0b";
      const poly = L.polygon(c.points.map(p => [p.lat, p.lon] as [number, number]), {
        color: c.selected ? color : "#94a3b8",
        weight: c.selected ? 2.5 : 1.5,
        dashArray: c.selected ? undefined : "4 4",
        fillColor: c.selected ? color : "#0f172a",
        fillOpacity: c.selected ? 0.35 : 0.15,
        bubblingMouseEvents: false
      });
      poly.bindTooltip(
        `${c.selected ? "Included" : "Excluded"} · ${c.source === "osm" ? "mapped" : "detected"} building · ~${c.heightFt} ft tall<br/><em>Click to ${c.selected ? "remove" : "add back"}</em>`,
        { sticky: true }
      );
      poly.on("click", () => onToggleRef.current(c.id));
      poly.addTo(group);
    });
  }, [candidates]);

  return <div ref={containerRef} className={`absolute inset-0 bg-zinc-800 site-picker${compact ? " site-picker-compact" : ""}`} />;
}
