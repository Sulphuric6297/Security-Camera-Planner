import { summerFills, missedBySurvey } from "./src/lib/summerTrees";
import { natureFromPhoto } from "./src/lib/geo/photoNature";
import { photoDateText, seasonText, type PhotoDate } from "./src/lib/geo/photoDate";
import { photoChoices, type PhotoChoice, type PhotoSourceId } from "./src/lib/geo/photoSources";
import { createPortal } from "react-dom";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import JSZip from "jszip";

import proj4 from "proj4";

import {
  Camera,
  Square,
  Eye,
  Ruler,
  Move,
  Trash2,
  Download,
  Type,
  Trees,
  Car,
  Unlock,
  Lock,
  Map as MapIcon,
  X,
  LayoutGrid,
  Plus,

  Undo,
  Redo,
  Maximize,
  Mountain,
  WandSparkles,
  ChevronDown,
  Home,
  Target,
  Sun,
  Route,
  Shuffle,
  Fence as FenceIcon,
  Layers
} from "lucide-react";
import GridLayoutBase from "react-grid-layout";
// react-grid-layout v2 ships newer props than the bundled v1 type definitions describe.
const GridLayout = GridLayoutBase as unknown as React.ComponentType<any>;
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { NVRCard } from "./src/components/NVRCard";
import { useProjectField, projectRef } from "./src/state/project";
import type { Arrived } from "./src/components/SitePickerMap";
import { SiteReady } from "./src/components/SiteReady";
import { MoveHere } from "./src/components/MoveHere";
import { Tour } from "./src/components/Tour";
import { SiteImportDialog, type ImportProgress, type ImportRow, type ImportRowId } from "./src/components/SiteImportDialog";
import { CameraSetupPanel } from "./src/components/CameraSetupPanel";
import { AppHeader, STEPS, WorkflowStepId } from "./src/components/AppHeader";
import { SheetHandle } from "./src/components/SheetHandle";
import { GoTo } from "./src/components/GoTo";
import { StepPanel } from "./src/components/StepPanel";
import { ToolPanel, type ToolDefaults } from "./src/components/ToolPanel";
import { ShortcutsDialog } from "./src/components/ShortcutsDialog";
import { HelpGuide } from "./src/components/HelpGuide";
import { showSetting } from "./src/components/showSetting";
import { TOPICS, type Topic } from "./src/lib/guide";
import { FloatingWindow } from "./src/components/FloatingWindow";
import { CameraLook } from "./src/components/CameraLook";
import { applyCameraSettings, pickCameraSettings, slideAlongWall, touchesCameraSettings, type CameraSettings } from "./src/lib/cameraProfile";
import { CoveragePanel, GOAL_LABEL, LEVEL_LABEL, REASON_TEXT, STATUS_COLOR, targetStatus } from "./src/components/CoveragePanel";
import { buildReportHtml, camerasCsv, compassFromRotation, type ReportCamera, type ReportSpot } from "./src/lib/report";
import { SIDE_ON_DEG, aimGroundFt, bearingDeg, inView, poeWatts, pxPerFt, sideAngleDeg } from "./src/lib/install";
import { suggestCameras } from "./src/lib/suggest";
import { estimateStorage } from "./src/lib/recording";
import { blindSpotCells, cameraToTurn, evaluateTargets, type CoverageCamera, type Obstacle } from "./src/lib/coverage";
import { boundsOfPoints, type Bounds } from "./src/lib/view";
import { traceRoof } from "./src/lib/roofTrace";
import { CAMERA_WALL_SNAP_FT, COLORS, DEFAULT_BUILDING, DEFAULT_BUILDING_LABEL, DEFAULT_CAMERA_HEIGHT_FT, DEFAULT_IR_RANGE_FT, DEFAULT_CAMERA_PITCH, WALL_CAMERA_PITCH, DEFAULT_CANVAS, FONT_FAMILIES, FONT_WEIGHTS, NVR_COLS, NVR_DEFAULT_H, NVR_DEFAULT_W, NVR_HEADER_FOOTER, NVR_MARGIN, NVR_MIN_ROW_HEIGHT, TERRAIN_BRUSH_MAX, TERRAIN_BRUSH_MIN, TERRAIN_FALLOFF_MAX, TERRAIN_FALLOFF_MIN, clamp, generateId, mountHeightForBuilding } from "./src/constants";
import { DEFAULT_RESOLUTION_WIDTH, LENS_PRESETS, RESOLUTION_PRESETS, DORI_LEVELS, doriLevelAt, getCameraAspectValue, getCameraHFov, getCameraResolution, getDoriDistances, getGroundCoverage, hFovForDensity, suggestPitchForDistance, vFovFromH } from "./src/lib/camera";
import { BuildingCandidate, OsmBuilding, findBuildingCandidates } from "./src/lib/geo/buildings";
import { shiftGeoPoints } from "./src/lib/geo/align";
import { FENCE_STYLES, PAVING_KINDS, PAVING_SURFACES, TARGET_KINDS, VEHICLE_SIZES, createItem, isOwnBuilding, nextCameraIndex, migrateItems, scaledVehicle, vehicleDimensions, type NewItemKind, type VehicleType } from "./src/lib/items";
import { pathFromShape, pavingFromPath } from "./src/lib/pavingPath";
import { GROUND_MATERIALS, paintStroke } from "./src/lib/groundPaint";
import { alignToImageUrl, alignToSatelliteTiles } from "./src/lib/geo/alignImagery";
import { detectSiteObjects, lidarTreeItems } from "./src/lib/geo/detectSite";
import { groundOnGrid, grownTree, type LidarTree as LidarTreeT } from "./src/lib/lidar";
import { fetchLidar, lidarSurveyOver, type LidarSite } from "./src/lib/geo/lidarFetch";
import { fetchMapped, type OsmFeature } from "./src/lib/geo/osm";
import { fetchWater, inUS } from "./src/lib/geo/usgov";
import { frontDoorAt, notATree, osmItems, signOf } from "./src/lib/osmItems";
import { ROOF_COLORS, roofColorsFromPhoto } from "./src/lib/roofColors";
import { ElevationOverlayMode, FEET_PER_METER, GeoBounds, SITE_MAX_WIDTH_FT, getGeoBounds, selectionFromBounds } from "./src/lib/geo/core";
import { fetchBestElevationGrid } from "./src/lib/geo/elevation";
import { PlaceSuggestion, fetchPlaceSuggestions, resolveSiteLocation } from "./src/lib/geo/geocode";
import { getGeoTiffCorners } from "./src/lib/geo/geotiff";
import { MAP_IMAGERY_SOURCES, MapImagerySource, fetchMapImagery } from "./src/lib/geo/imagery";
import { OPEN_PART_DEFAULTS, hasRailing, insetParts, nearestEdge, nearestSide, openPartsOf, partAlongEdge, partEntries, partRoof, partSides, partToEdge } from "./src/lib/openParts";
import { spotsFromBuildings, protectFrom, type ProtectFrom } from "./src/lib/protectSpots";
import { findModel, loadCatalog } from "./src/lib/cameraCatalog";
import { afternoonAt, sunPosition } from "./src/lib/sun";
import { mountAdvice, type MountAdvice } from "./src/lib/mountAdvice";
import { FLOOR_PRESETS, OPENING_DEFAULTS, STORY_PRESETS, autoOpenings, floorOf, isDoor, openingAt, openingPlace, openingPoint, pastedOpening, placeOpening, storiesOf, storyPresetOf, wallForStories, wallPieces, withFloorHeight } from "./src/lib/openings";
import { doorsOnWalls } from "./src/three/buildings";
import { buildingRoofKind, gableWallsOf, toggleGableWall } from "./src/three/buildingMesh";
import { getEdgeOutwardNormal, getPointsBounds, pointInPolygonXY, insertVertexAtLongestEdge, insertVertexAtNearestEdge, rectanglePoints, scalePointsToSize, clipPolygonToRect, polygonArea } from "./src/lib/geometry";
import { AUTOSAVE_KEY, type PlanMeta, idbGet, idbSet, listPlans, loadPlan, removePlan, storePlan } from "./src/lib/storage";
import { ELEVATION_RAMP, computeContourSegments, elevationColor, getContourInterval, getTerrainStats } from "./src/lib/terrain";
import { getItemTypeLabel, resolveVehicleType } from "./src/three/models";
import { SiteViewport } from "./src/viewport/SiteViewport";
import type { SiteView } from "./src/viewport/SiteView";
import type { ContextInfo, ViewCallbacks, ViewDoc, ViewTool } from "./src/viewport/types";
import { planSvg } from "./src/lib/planSvg";
import { useNarrow } from "./src/components/useNarrow";
import { fenceBlocker } from "./src/lib/fenceLine";
import { SPECIES, presetDefaults, specOf, speciesOfPreset } from "./src/three/ezShapes";
import { ROOFING_SCAN, SIDING_SCAN, scanUrl } from "./src/three/buildingLook";
import type { FenceStyle, RoofingKind, SidingKind } from "./src/types";

/** What a building's walls and roof can be covered in (photographed, three/buildingLook). */
const SIDING_CHOICES: { id: SidingKind; label: string }[] = [
  { id: "lap", label: "Lap siding" }, { id: "board", label: "Board" }, { id: "brick", label: "Brick" },
  { id: "stone", label: "Stone" }, { id: "stucco", label: "Stucco" }, { id: "metal", label: "Metal" }
];
const ROOFING_CHOICES: { id: RoofingKind; label: string }[] = [
  { id: "shingles", label: "Shingles" }, { id: "slate", label: "Slate" }, { id: "clay", label: "Clay tile" },
  { id: "metal", label: "Metal" }, { id: "shakes", label: "Wood shakes" }
];
import { variantOf } from "./src/three/treeKit";
import { buildingWallSegments, buildingWorldPoints, cameraPlanPosition, cameraUnderRoof, heightAt, mountCandidates, nearestWall, roofObstacles, buildingLocalPoints, toBuildingLocal } from "./src/lib/planGeom";
import { cableRuns, cableSummary } from "./src/lib/cabling";
import { BaseItem, BuildingItem, CameraItem, CanvasItem, DemAlignTool, DemData, HistoryState, ImageItem, LabelItem, Opening, OpeningKind, OpenPart, OpenPartKind, ParkingItem, PavingItem, PavingKind, PavingSurface, PoleItem, TargetItem, TerrainTool, ToolMode, TreeItem, ViewMode } from "./src/types";

export default function SecurityPlanner() {
  // --- State ---
  const [items, setItems] = useProjectField("items");

  // Terrain State (Moved up for scope access)
  const [terrainHeights, setTerrainHeights] = useProjectField("terrainHeights");
  const [groundPaint, setGroundPaint] = useProjectField("groundPaint");
  const [isTerrainMode, setIsTerrainMode] = useState(false);
  const [terrainTool, setTerrainTool] = useState<TerrainTool>("sculpt");
  // Woods brush: which trees it plants.
  const [woodsMix, setWoodsMix] = useState<"mixed" | "broadleaf" | "conifer">("mixed");
  const woodsMixRef = useRef(woodsMix);
  woodsMixRef.current = woodsMix;
  const [terrainBrushSize, setTerrainBrushSize] = useState(4); // in tiles
  const [terrainBrushStrength, setTerrainBrushStrength] = useState(40); // height units per second
  const [terrainBrushFalloff, setTerrainBrushFalloff] = useState(2);
  const [terrainFlattenTarget, setTerrainFlattenTarget] = useState(0);
  const [terrainFlattenSample, setTerrainFlattenSample] = useState(true);
  const [demData, setDemData] = useProjectField("demData");
  const [demScale, setDemScale] = useProjectField("demScale");
  const [demOffset, setDemOffset] = useProjectField("demOffset");
  const [demNormalize, setDemNormalize] = useProjectField("demNormalize");
  const [demPreview, setDemPreview] = useState<{ url: string; width: number; height: number } | null>(null);
  const [demAlignMode, setDemAlignMode] = useProjectField("demAlignMode");
  const [demTransform, setDemTransform] = useProjectField("demTransform");
  const [demOverlayOpacity, setDemOverlayOpacity] = useProjectField("demOverlayOpacity");
  const [demAutoApply, setDemAutoApply] = useState(true);
  const [demAlignTool, setDemAlignTool] = useProjectField("demAlignTool");
  const [showDemGuide, setShowDemGuide] = useState(false);
  // One-click elevation
  const [siteLocation, setSiteLocation] = useProjectField("siteLocation");
  const [showElevationDialog, setShowElevationDialog] = useState(false);
  const [elevationQuery, setElevationQuery] = useState("");
  const [siteBounds, setSiteBounds] = useProjectField("siteBounds");
  const [pickerView] = useState({ lat: 39.5, lon: -98.35, zoom: 4, key: 0 });
  // The import: the frame flown to, the newest LiDAR survey over it, how each part is coming, and
  // what has come in (drawn on the map as it lands)
  const [pickerFit, setPickerFit] = useState<{ bounds: GeoBounds; key: number } | null>(null);
  const [surveyHere, setSurveyHere] = useState<{ year: number } | null | undefined>(undefined);
  // The photos the frame can have (GlideLine's photo choices: the federal aerial photo, a state's
  // own, Esri's), best first, and the one picked (null: the best)
  const [photosHere, setPhotosHere] = useState<PhotoChoice[] | undefined>(undefined);
  const [photoPick, setPhotoPick] = useState<PhotoSourceId | null>(null);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [importArrived, setImportArrived] = useState<Arrived | null>(null);
  const [siteReady, setSiteReady] = useState<{ name: string; rows: ImportRow[]; size: string; said: string } | null>(null);
  const [pickerDrawing, setPickerDrawing] = useState(false);
  const [importBuildings, setImportBuildings] = useState(true);
  const [importTreesCars, setImportTreesCars] = useState(true);
  // Parked cars from the photo: experimental (many false finds around homes), off unless turned on.
  const [importCars, setImportCars] = useState(false);
  // Roads, driveways, sidewalks, parking, water, fences, hedges and mapped trees from OpenStreetMap
  const [importOsm, setImportOsm] = useState(true);
  // The measured trees grown by the years since the survey was flown (GlideLine's), on by default
  const [growTrees, setGrowTrees] = useState(true);
  // The measured trees' settings (GlideLine's): the smallest brought in (ft), and their crowns' size
  const [treeMinFt, setTreeMinFt] = useState(0);
  const [crownScale, setCrownScale] = useState(1);
  const [buildingCandidates, setBuildingCandidates] = useState<BuildingCandidate[]>([]);
  const [buildingScan, setBuildingScan] = useState<{ state: "idle" | "loading" | "done" | "error"; message: string }>({ state: "idle", message: "" });
  // Lining the found footprints up with the photo: automatic, with manual nudges as a fallback.
  const [buildingAlign, setBuildingAlign] = useState<{ state: "idle" | "working" | "done" | "none"; movedM: number; nudged: boolean }>({ state: "idle", movedM: 0, nudged: false });
  const originalCandidatesRef = useRef<BuildingCandidate[]>([]);
  const [selectViewSignal, setSelectViewSignal] = useState(0);
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showPlaceSuggestions, setShowPlaceSuggestions] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [planGeoRef, setPlanGeoRef] = useProjectField("planGeoRef");
  const [elevationExaggeration, setElevationExaggeration] = useState(1);
  const [elevationStatus, setElevationStatus] = useState<{ state: "idle" | "loading" | "done" | "error"; message: string }>({ state: "idle", message: "" });
  const [elevationOverlay, setElevationOverlay] = useProjectField("elevationOverlay");
  const [elevationImagery, setElevationImagery] = useState<MapImagerySource | "keep">("satellite");
  const elevationReadoutRef = useRef<HTMLDivElement>(null);
  const cameraReadoutRef = useRef<HTMLDivElement>(null);
  const [demTransformDrag, setDemTransformDrag] = useState<{
    mode: "move" | "scale" | "rotate";
    startMouse: { x: number; y: number };
    startTransform: { x: number; y: number; scale: number; rotation: number };
  } | null>(null);
  const [mapMoveMode, setMapMoveMode] = useState(false);
  const [buildingLabelDefaults, setBuildingLabelDefaults] = useProjectField("buildingLabelDefaults");

  const panelSection = "rounded-xl border border-white/10 bg-white/5 p-4 space-y-3";
  const panelSectionLoose = "rounded-xl border border-white/10 bg-white/5 p-4 space-y-4";

  // Canvas + Background State
  const [canvasSize, setCanvasSize] = useProjectField("canvasSize");
  const [backgroundImg, setBackgroundImg] = useProjectField("backgroundImg");
  const [bgSettings, setBgSettings] = useProjectField("bgSettings");

  const [gridSize, setGridSize] = useProjectField("gridSize");
  const [showGrid, setShowGrid] = useProjectField("showGrid");
  const [snapToGrid, setSnapToGrid] = useProjectField("snapToGrid");
  const [projectName, setProjectName] = useProjectField("projectName");
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [rightPanelMode, setRightPanelMode] = useState<"properties" | "project">("properties");
  const [viewMode, setViewMode] = useState<ViewMode>("plan");
  const [exportOptions, setExportOptions] = useState({
    scale: 2,
    padding: 48,
    includeGrid: true,
    includeLegend: true,
    includeTitle: true,
    includeCameraViews: true
  });
  // View preference: the aerial photo on roofs (off = solid roofs, which read better).
  const [roofPhoto, setRoofPhoto] = useState(() => {
    try { return localStorage.getItem("scp.roofPhoto") === "1"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem("scp.roofPhoto", roofPhoto ? "1" : "0"); } catch { /* ignore */ }
  }, [roofPhoto]);
  // View preference: real-scale grass, paving and soil texture over the aerial photo (on unless turned off).
  const [groundDetail, setGroundDetail] = useState(() => {
    try { return localStorage.getItem("scp.groundDetail") !== "0"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("scp.groundDetail", groundDetail ? "1" : "0"); } catch { /* ignore */ }
  }, [groundDetail]);
  // Layout: the workflow sidebar on the left can be hidden for more map.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [goToOpen, setGoToOpen] = useState(false);
  // On a phone: the map is the screen, the step panel and the selection's panel a bottom sheet over
  // it at one of three heights (docs/REDESIGN.md, round 2)
  const narrow = useNarrow();
  const [crashNow, setCrashNow] = useState(false);
  const [showTour, setShowTour] = useState(false);
  // (a touch screen: no Esc or Enter to end a tool, so a Done bar shows while one is in use)
  const coarsePointer = useMemo(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches, []);
  if (crashNow) throw new Error("A test of the error screen");
  // (the window's width: the tool bar keeps its names only where the map has room for them)
  const [windowW, setWindowW] = useState(() => (typeof window === "undefined" ? 1600 : window.innerWidth));
  useEffect(() => {
    const on = () => setWindowW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  // (small at first, so the map and its start card show; half once there's something to work on)
  const [sheet, setSheet] = useState<"peek" | "half" | "full">("peek");
  const [winH, setWinH] = useState(() => (typeof window !== "undefined" ? window.innerHeight : 800));
  useEffect(() => {
    const on = () => setWinH(window.innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  const sheetPx = sheet === "peek" ? 132 : sheet === "half" ? Math.round(winH * 0.46) : winH - 56 - 8;
  // What the placing tools create (chosen in the tool panel before clicking).
  // Which kind of open part (porch, carport, patio) the add-open-part tool adds
  const [openPartKind, setOpenPartKind] = useState<OpenPartKind>("porch");
  const openPartKindRef = useRef<OpenPartKind>("porch");
  openPartKindRef.current = openPartKind;
  // Windows and doors: the kind the add-opening tool places, and the one being edited
  const [openingKind, setOpeningKind] = useState<OpeningKind>("window");
  const openingKindRef = useRef<OpeningKind>("window");
  openingKindRef.current = openingKind;
  const [selectedOpening, setSelectedOpening] = useState<{ id: string; index: number } | null>(null);
  // Spots to protect made from your buildings' doors, windows and driveways follow them
  useEffect(() => {
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const desired = new Map(spotsFromBuildings(items, upf).map(d => [d.key, d]));
    let changed = false;
    const next: CanvasItem[] = [];
    let index = items.filter(i => i.type === "target").length;
    for (const it of items) {
      const link = it.type === "target" ? (it as TargetItem).link : undefined;
      if (!link) { next.push(it); continue; }
      const d = desired.get(link);
      desired.delete(link);
      if (!d) { changed = true; continue; }
      const t = it as TargetItem;
      if (Math.abs(t.x - d.x) > 0.01 || Math.abs(t.y - d.y) > 0.01 || t.label !== d.label || t.kind !== d.kind) {
        next.push({ ...t, x: d.x, y: d.y, label: d.label, kind: d.kind });
        changed = true;
      } else next.push(it);
    }
    desired.forEach(d => {
      const t = createItem("target", d.x, d.y, { unitsPerFoot: upf, targetKind: d.kind, targetIndex: index++ }) as TargetItem;
      next.push({ ...t, label: d.label, link: d.key });
      changed = true;
    });
    if (changed) setItems(next);
  }, [items, planGeoRef]);

  // The latest camera list from the site (models added since this version was built)
  useEffect(() => { void loadCatalog(); }, []);
  // The sun at the site, for real light and shadows: a clear afternoon today unless a time is
  // picked (a plan made in the evening still shows the place by day; night is its own check),
  // or the real time now. `sunTime`: the moment picked (ms), when sunMode is "set".
  const [sunMode, setSunMode] = useState<"afternoon" | "now" | "set">("afternoon");
  const [sunTime, setSunTimeRaw] = useState<number | null>(null);
  const setSunTime = (t: number | null) => { setSunTimeRaw(t); setSunMode(t === null ? "now" : "set"); };
  const [sunOpen, setSunOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    if (sunMode !== "now") return;
    const t = window.setInterval(() => setNowTick(Date.now()), 60000);
    return () => window.clearInterval(t);
  }, [sunMode]);
  // The right-click menu: where it opened and what it is for
  const [ctxMenu, setCtxMenu] = useState<ContextInfo | null>(null);
  // A building's windows and doors as an editable list: the automatic ones (and a door at each
  // marked door spot) until the user has placed their own.
  const openingsOf = (b: BuildingItem): Opening[] => {
    if (b.openings) return b.openings;
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const outline = buildingLocalPoints(b);
    const spots = currentItemsRef.current.filter(i => i.type === "target" && (i as TargetItem).kind === "door" && !(i as TargetItem).link).map(t => toBuildingLocal(b, t));
    const doors = doorsOnWalls(outline, spots, upf).map(d => ({ x: d.x, y: d.y }));
    return autoOpenings(outline, b.wallHeight ?? DEFAULT_BUILDING.wallHeight * upf, upf, doors);
  };
  const [toolDefaults, setToolDefaults] = useState<ToolDefaults>({ treeSize: "medium", treeType: "deciduous", vehicleType: "sedan", targetKind: "door", pavingKind: "driveway" });
  // Inspector: rarely used settings stay folded away until asked for.
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  // Coverage: blind-spot overlay and "aim this camera at the next click".
  const [showBlindSpots, setShowBlindSpots] = useState(false);
  const [aimingCameraId, setAimingCameraId] = useState<string | null>(null);
  // Coverage at night: every camera limited to its infrared reach.
  const [nightCoverage, setNightCoverage] = useState(false);
  // Recorder storage estimate (Report step and the PDF).
  const [recordDays, setRecordDays] = useState(30);
  const [recordMode, setRecordMode] = useState<"continuous" | "motion">("continuous");

  const [mode, setMode] = useState<ToolMode>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (selectedId) {
      setIsRightPanelOpen(true);
      setRightPanelMode("properties");
    }
  }, [selectedId]);

  // State Refs for History (Ensures we save latest state in async callbacks)
  const currentItemsRef = projectRef("items");
  const terrainHeightsRef = projectRef("terrainHeights");
  const groundPaintRef = projectRef("groundPaint");
  const buildingLabelDefaultsRef = projectRef("buildingLabelDefaults");
  const backgroundImgRef = projectRef("backgroundImg");
  const bgSettingsRef = projectRef("bgSettings");
  const canvasSizeRef = projectRef("canvasSize");
  const gridSizeRef = projectRef("gridSize");
  const showGridRef = projectRef("showGrid");
  const snapToGridRef = projectRef("snapToGrid");
  const frustumSettingsRef = projectRef("frustumSettings");
  const sceneBackgroundImgRef = projectRef("sceneBackgroundImg");
  const backgroundModeRef = projectRef("backgroundMode");
  const nvrLayoutRef = projectRef("nvrLayout");
  const demScaleRef = projectRef("demScale");
  const demOffsetRef = projectRef("demOffset");
  const demNormalizeRef = projectRef("demNormalize");
  const demTransformRef = projectRef("demTransform");
  const demOverlayOpacityRef = projectRef("demOverlayOpacity");
  const demAlignModeRef = projectRef("demAlignMode");
  const demAlignToolRef = projectRef("demAlignTool");
  const isApplyingHistoryRef = useRef(false);
  const historySettingsTimerRef = useRef<number | null>(null);
  const itemsHistoryTimerRef = useRef<number | null>(null);

  // Clipboard
  const [clipboard, setClipboard] = useState<CanvasItem | null>(null);
  const clipboardRef = useRef<CanvasItem | null>(null);
  useEffect(() => { clipboardRef.current = clipboard; }, [clipboard]);

  // History (undo/redo). Kept in refs so every caller — including long-lived 3D event handlers —
  // sees the live stack. Large images are shared by reference instead of copied into each step.
  type HistoryEntry = { key: string; state: HistoryState };
  const HISTORY_LIMIT = 50;
  const historyRef = useRef<HistoryEntry[]>([]);
  const historyIndexRef = useRef(-1);
  const [historyVersion, setHistoryVersion] = useState(0);
  if (typeof window !== "undefined") {
    // Read access for the automated test suite: undo stack position.
    (window as any).__scpHistory = () => ({ index: historyIndexRef.current, length: historyRef.current.length });
    (window as any).__scpSelect = (id: string | null) => setSelectedId(id);
    // (the tests' way to see the error screen: the app fails on its next draw)
    (window as any).__scpCrash = () => setCrashNow(true);
  }
  const canUndo = historyVersion >= 0 && historyIndexRef.current > 0;
  const canRedo = historyVersion >= 0 && historyIndexRef.current < historyRef.current.length - 1;

  const saveHistory = (itemsOverride?: CanvasItem[], terrainHeightsOverride?: Record<string, number>) => {
    if (isApplyingHistoryRef.current) return;
    const state: HistoryState = {
      items: structuredClone(itemsOverride || currentItemsRef.current),
      terrainHeights: terrainHeightsOverride || terrainHeightsRef.current,
      groundPaint: groundPaintRef.current,
      buildingLabelDefaults: buildingLabelDefaultsRef.current,
      backgroundImg: backgroundImgRef.current,
      bgSettings: bgSettingsRef.current,
      canvasSize: canvasSizeRef.current,
      gridSize: gridSizeRef.current,
      showGrid: showGridRef.current,
      snapToGrid: snapToGridRef.current,
      frustumSettings: frustumSettingsRef.current,
      sceneBackgroundImg: sceneBackgroundImgRef.current,
      backgroundMode: backgroundModeRef.current,
      nvrLayout: nvrLayoutRef.current,
      demSettings: {
        demScale: demScaleRef.current,
        demOffset: demOffsetRef.current,
        demNormalize: demNormalizeRef.current,
        demTransform: demTransformRef.current,
        demOverlayOpacity: demOverlayOpacityRef.current,
        demAlignMode: demAlignModeRef.current,
        demAlignTool: demAlignToolRef.current
      }
    };
    // Compare cheaply: big image data URLs are represented by a short fingerprint.
    const imageKey = (img: string | null) => (img ? `${img.length}:${img.slice(-48)}` : null);
    // The Monitor Wall layout follows the camera list automatically; it shouldn't create undo steps of its own.
    const key = JSON.stringify({ ...state, nvrLayout: undefined, backgroundImg: imageKey(state.backgroundImg), sceneBackgroundImg: imageKey(state.sceneBackgroundImg) });
    const stack = historyRef.current;
    const index = historyIndexRef.current;
    // Don't save if same as current top
    if (index >= 0 && stack[index]?.key === key) return;
    const next = stack.slice(0, index + 1);
    next.push({ key, state });
    while (next.length > HISTORY_LIMIT) next.shift();
    historyRef.current = next;
    historyIndexRef.current = next.length - 1;
    setHistoryVersion(v => v + 1);
  };

  // Start a fresh undo stack from whatever is on screen once pending state updates have rendered.
  const resetHistory = () => {
    historyRef.current = [];
    historyIndexRef.current = -1;
    setHistoryVersion(v => v + 1);
    window.setTimeout(() => saveHistory(), 120);
  };

  const applyHistoryState = (state: any) => {
    suppressDemAutoApply();
    if (Array.isArray(state)) {
      setItems(state);
      return;
    }
    if (!state || typeof state !== "object") return;
    if (Array.isArray(state.items)) setItems(state.items);
    if (state.terrainHeights && typeof state.terrainHeights === "object") setTerrainHeights(state.terrainHeights);
    setGroundPaint(state.groundPaint && typeof state.groundPaint === "object" ? state.groundPaint : {});
    if (state.buildingLabelDefaults) {
      setBuildingLabelDefaults({ ...DEFAULT_BUILDING_LABEL, ...state.buildingLabelDefaults });
    } else {
      setBuildingLabelDefaults(DEFAULT_BUILDING_LABEL);
    }
    if (state.backgroundImg !== undefined) setBackgroundImg(state.backgroundImg);
    if (state.bgSettings) setBgSettings(state.bgSettings);
    if (state.canvasSize) setCanvasSize(state.canvasSize);
    if (typeof state.gridSize === "number") setGridSize(state.gridSize);
    if (typeof state.showGrid === "boolean") setShowGrid(state.showGrid);
    if (typeof state.snapToGrid === "boolean") setSnapToGrid(state.snapToGrid);
    if (state.frustumSettings) setFrustumSettings(state.frustumSettings);
    if (state.sceneBackgroundImg !== undefined) setSceneBackgroundImg(state.sceneBackgroundImg);
    if (state.backgroundMode) setBackgroundMode(state.backgroundMode);
    if (Array.isArray(state.nvrLayout)) setNvrLayout(state.nvrLayout);
    if (state.demSettings) {
      const settings = state.demSettings;
      if (typeof settings.demScale === "number") setDemScale(settings.demScale);
      if (typeof settings.demOffset === "number") setDemOffset(settings.demOffset);
      if (typeof settings.demNormalize === "boolean") setDemNormalize(settings.demNormalize);
      if (settings.demTransform) setDemTransform(settings.demTransform);
      if (typeof settings.demOverlayOpacity === "number") setDemOverlayOpacity(settings.demOverlayOpacity);
      if (typeof settings.demAlignMode === "boolean") setDemAlignMode(settings.demAlignMode);
      if (settings.demAlignTool) setDemAlignTool(settings.demAlignTool);
    }
  };

  const handleUndo = () => {
    const curIndex = historyIndexRef.current;
    if (curIndex > 0) {
      const newIndex = curIndex - 1;
      try {
        isApplyingHistoryRef.current = true;
        applyHistoryState(structuredClone(historyRef.current[newIndex].state));
        historyIndexRef.current = newIndex;
        setHistoryVersion(v => v + 1);
        window.setTimeout(() => {
          isApplyingHistoryRef.current = false;
        }, 0);
      } catch (e) {
        isApplyingHistoryRef.current = false;
        console.error("Undo failed", e);
      }
    }
  };

  const handleRedo = () => {
    const curIndex = historyIndexRef.current;
    if (curIndex < historyRef.current.length - 1) {
      const newIndex = curIndex + 1;
      try {
        isApplyingHistoryRef.current = true;
        applyHistoryState(structuredClone(historyRef.current[newIndex].state));
        historyIndexRef.current = newIndex;
        setHistoryVersion(v => v + 1);
        window.setTimeout(() => {
          isApplyingHistoryRef.current = false;
        }, 0);
      } catch (e) {
        isApplyingHistoryRef.current = false;
        console.error("Redo failed", e);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (exportNoticeTimerRef.current) {
        window.clearTimeout(exportNoticeTimerRef.current);
      }
    };
  }, []);

  // True while a drag on the map (move, reshape, aim, brush) is in progress: undo steps and the
  // camera preview wait until it ends.
  const [interacting, setInteracting] = useState(false);
  const interactingRef = useRef(false);

  // NVR Layout State
  const [nvrLayout, setNvrLayout] = useProjectField("nvrLayout");
  const [povCamId, setPovCamId] = useState<string | null>(null);
  // Looking through a camera fills the window; its settings slide in only when asked for.
  const [povSettings, setPovSettings] = useState(false);
  // Which plan this is, so starting or opening another keeps it in "Recent plans".
  const [planId, setPlanId] = useState(() => generateId());
  const [recentPlans, setRecentPlans] = useState<PlanMeta[]>([]);
  // Night (infrared) while looking through a camera; back to day on leaving.
  const [povNight, setPovNight] = useState(false);
  const nvrContainerRef = useRef<HTMLDivElement>(null);
  const [nvrSize, setNvrSize] = useState({ width: 0, height: 0 });
  const nvrAspect = useMemo(() => {
    const cams = items.filter(i => i.type === "camera") as CameraItem[];
    return getCameraAspectValue(cams[0]);
  }, [items]);
  const nvrRowHeight = useMemo(() => {
    const gridWidth = Math.max(320, (nvrSize.width || canvasSize.width) - 32);
    const colWidth = (gridWidth - NVR_MARGIN * (NVR_COLS + 1)) / NVR_COLS;
    const itemWidth = colWidth * NVR_DEFAULT_W + NVR_MARGIN * (NVR_DEFAULT_W - 1);
    const imageHeight = itemWidth / nvrAspect;
    const totalHeight = imageHeight + NVR_HEADER_FOOTER;
    const rowHeight = (totalHeight - NVR_MARGIN * (NVR_DEFAULT_H - 1)) / NVR_DEFAULT_H;
    return Math.max(NVR_MIN_ROW_HEIGHT, rowHeight);
  }, [canvasSize.width, nvrSize.width, nvrAspect]);

  // Sync Layout with Items
  useEffect(() => {
    const cams = items.filter(i => i.type === 'camera');
    const layoutIds = new Set(nvrLayout.map(l => l.i));
    const newCams = cams.filter(c => !layoutIds.has(c.id));
    const validIds = new Set(cams.map(c => c.id));

    let nextLayout = nvrLayout.filter(l => validIds.has(l.i));

    if (newCams.length > 0) {
        newCams.forEach((cam, idx) => {
          // Append logic - 3 cameras per row (4 columns each) for 16:9 previews
          const count = nextLayout.length;
          nextLayout.push({
            i: cam.id,
            x: (count * NVR_DEFAULT_W) % NVR_COLS,
            y: Math.floor((count * NVR_DEFAULT_W) / NVR_COLS) * NVR_DEFAULT_H,
            w: NVR_DEFAULT_W,
            h: NVR_DEFAULT_H
          });
        });
      setNvrLayout(nextLayout);
    } else if (nextLayout.length !== nvrLayout.length) {
      setNvrLayout(nextLayout);
    }
  }, [items]);

  const onLayoutChange = (newLayout: any) => {
    setNvrLayout(newLayout);
  };

  useEffect(() => {
    if (!nvrContainerRef.current) return;
    const el = nvrContainerRef.current;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setNvrSize({ width: rect.width, height: rect.height });
    };
    updateSize();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateSize);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [viewMode, isRightPanelOpen]);

  // Terrain State
  // Terrain State moved to top



  // Bilinear interpolation between terrain vertices so objects sit smoothly on slopes
  // (exact at grid vertices, so terrain meshes are unaffected).
  const getGridHeight = (x: number, y: number, map = terrainHeights) => heightAt(map, gridSize, x, y);

  const terrainStats = useMemo(() => getTerrainStats(terrainHeights), [terrainHeights]);
  const hasTerrain = terrainStats.relief > 0.01;
  const contourInterval = getContourInterval(terrainStats.relief);
  const contourSegments = useMemo(() => {
    if (!hasTerrain) return [];
    return computeContourSegments(
      terrainHeights,
      gridSize || 20,
      canvasSize.width,
      canvasSize.height,
      contourInterval,
      terrainStats.min,
      terrainStats.max
    );
  }, [terrainHeights, gridSize, canvasSize.width, canvasSize.height, contourInterval, terrainStats.min, terrainStats.max, hasTerrain]);

  const isMajorContour = (level: number) => Math.abs(Math.round(level / contourInterval)) % 5 === 0;

  // SVG paths for plan-view contours, plus a few spaced-out labels on the major (index) lines.
  const contourPaths = useMemo(() => {
    if (contourSegments.length === 0) return null;
    let minor = "";
    let major = "";
    const labels: { x: number; y: number; text: string }[] = [];
    const minLabelGap = Math.max(canvasSize.width, canvasSize.height) / 6;
    const fmt = (v: number) => Math.round(v * 10) / 10;
    contourSegments.forEach(seg => {
      const d = `M${fmt(seg.x1)} ${fmt(seg.y1)}L${fmt(seg.x2)} ${fmt(seg.y2)}`;
      if (isMajorContour(seg.level)) major += d;
      else minor += d;
      if (labels.length > 60) return;
      const mx = (seg.x1 + seg.x2) / 2;
      const my = (seg.y1 + seg.y2) / 2;
      const edgeMargin = Math.min(canvasSize.width, canvasSize.height) * 0.04;
      if (mx < edgeMargin || my < edgeMargin || mx > canvasSize.width - edgeMargin || my > canvasSize.height - edgeMargin) return;
      if (labels.some(l => Math.hypot(l.x - mx, l.y - my) < minLabelGap)) return;
      labels.push({ x: mx, y: my, text: `${Math.round(seg.level * 10) / 10}′` });
    });
    return { minor, major, labels };
  }, [contourSegments, contourInterval, canvasSize.width, canvasSize.height]);

  // Hillshade + elevation tint image for the plan view (one pixel per terrain vertex, smoothed by the browser).
  const elevationShadeUrl = useMemo(() => {
    if (!hasTerrain || typeof document === "undefined") return null;
    const grid = gridSize || 20;
    const cols = Math.floor(canvasSize.width / grid) + 1;
    const rows = Math.floor(canvasSize.height / grid) + 1;
    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const img = ctx.createImageData(cols, rows);
    const h = (ix: number, iy: number) =>
      terrainHeights[`${clamp(ix, 0, cols - 1) * grid},${clamp(iy, 0, rows - 1) * grid}`] ?? 0;
    const range = terrainStats.relief || 1;
    // Light from the north-west, like a topo map.
    const light = new THREE.Vector3(-1, 1.2, -1).normalize();
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const v = h(ix, iy);
        const dx = (h(ix + 1, iy) - h(ix - 1, iy)) / (2 * grid);
        const dz = (h(ix, iy + 1) - h(ix, iy - 1)) / (2 * grid);
        const normal = new THREE.Vector3(-dx * 2, 1, -dz * 2).normalize();
        const shade = clamp(0.55 + normal.dot(light) * 0.6, 0.35, 1.15);
        const [r, g, b] = elevationColor((v - terrainStats.min) / range);
        const i = (iy * cols + ix) * 4;
        img.data[i] = clamp(r * shade, 0, 255);
        img.data[i + 1] = clamp(g * shade, 0, 255);
        img.data[i + 2] = clamp(b * shade, 0, 255);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL("image/png");
  }, [terrainHeights, gridSize, canvasSize.width, canvasSize.height, terrainStats.min, terrainStats.relief, hasTerrain]);

  const formatElevation = (value: number) => `${value >= 0 ? "" : "-"}${Math.abs(value) < 10 ? Math.abs(value).toFixed(1) : Math.round(Math.abs(value))} ft`;

  // "32 ft from Camera 2: recognize" for the point under the cursor while a camera is selected.
  const updateCameraReadout = (x: number, y: number) => {
    const el = cameraReadoutRef.current;
    if (!el) return;
    const cam = items.find(i => i.id === selectedId && i.type === "camera") as CameraItem | undefined;
    if (!cam) {
      el.style.opacity = "0";
      return;
    }
    const pos = getCameraPlanPosition(cam);
    const dist = Math.hypot(x - pos.x, y - pos.y);
    const level = doriLevelAt(cam, dist);
    if (dist < 3) {
      el.style.opacity = "0";
      return;
    }
    el.style.opacity = "1";
    el.textContent = `${Math.round(dist)} ft from ${cam.label}: ${level ? level.label.toLowerCase() : "too far to see"}`;
  };

  const updateElevationReadout = (x: number, y: number) => {
    const el = elevationReadoutRef.current;
    if (!el) return;
    // Only while elevation is on show (or being shaped); otherwise it's noise.
    if (x < 0 || y < 0 || x > canvasSize.width || y > canvasSize.height || !hasTerrain || (elevationOverlay === "off" && !isTerrainMode)) {
      el.style.opacity = "0";
      return;
    }
    el.style.opacity = "1";
    el.textContent = `Elevation ${formatElevation(getGridHeight(x, y))}`;
  };

  const getVertexKey = (x: number, z: number) => `${x},${z}`;

  const getVertexHeight = (x: number, z: number, map = terrainHeights) =>
    map[getVertexKey(x, z)] ?? 0;

  const getBrushRadius = (grid = gridSize) =>
    Math.max(grid, clamp(terrainBrushSizeRef.current, TERRAIN_BRUSH_MIN, TERRAIN_BRUSH_MAX) * grid);

  const getBrushWeight = (distance: number, radius: number, falloff: number) => {
    if (distance >= radius) return 0;
    const t = 1 - distance / radius;
    return Math.pow(t, clamp(falloff, TERRAIN_FALLOFF_MIN, TERRAIN_FALLOFF_MAX));
  };

  const applyBrushStroke = (
    centerX: number,
    centerZ: number,
    tool: TerrainTool,
    direction: 1 | -1,
    dt: number
  ) => {
    const grid = gridSizeRef.current || gridSize;
    const radius = getBrushRadius(grid);
    const strength = clamp(terrainBrushStrengthRef.current, 1, 100);
    const falloff = terrainBrushFalloffRef.current;
    const source = terrainHeightsRef.current;
    const next = { ...source };

    const minX = Math.max(0, Math.floor((centerX - radius) / grid) * grid);
    const maxX = Math.min(canvasSize.width, Math.ceil((centerX + radius) / grid) * grid);
    const minZ = Math.max(0, Math.floor((centerZ - radius) / grid) * grid);
    const maxZ = Math.min(canvasSize.height, Math.ceil((centerZ + radius) / grid) * grid);

    const blend = clamp((strength / 100) * dt * 5, 0, 1);
    const sculptDelta = strength * dt * direction;
    const flattenTarget = terrainFlattenTargetRef.current;

    for (let x = minX; x <= maxX; x += grid) {
      for (let z = minZ; z <= maxZ; z += grid) {
        const dist = Math.hypot(x - centerX, z - centerZ);
        const weight = getBrushWeight(dist, radius, falloff);
        if (weight <= 0) continue;

        const key = getVertexKey(x, z);
        const baseH = source[key] ?? 0;
        let value = baseH;

        if (tool === "sculpt") {
          value = baseH + sculptDelta * weight;
        } else if (tool === "smooth") {
          let sum = 0;
          let count = 0;
          for (let dx = -grid; dx <= grid; dx += grid) {
            for (let dz = -grid; dz <= grid; dz += grid) {
              sum += getVertexHeight(x + dx, z + dz, source);
              count++;
            }
          }
          const avg = count > 0 ? sum / count : baseH;
          value = baseH + (avg - baseH) * blend * weight;
        } else if (tool === "flatten") {
          value = baseH + (flattenTarget - baseH) * blend * weight;
        }

        if (Math.abs(value) < 0.001) {
          delete next[key];
        } else {
          next[key] = value;
        }
      }
    }

    setTerrainHeights(next);
    terrainHeightsRef.current = next;
    if (demAutoApply) setDemAutoApply(false);
  };

  const applyDemToTerrain = (
    data = demDataRef.current,
    options?: {
      save?: boolean;
      preview?: { width: number; height: number } | null;
      transform?: { x: number; y: number; scale: number; rotation: number };
      scale?: number;
      offset?: number;
      normalize?: boolean;
      canvas?: { width: number; height: number };
    }
  ) => {
    if (!data) return;
    const canvasSize = options?.canvas ?? canvasSizeRef.current;
    const demNormalize = options?.normalize ?? demNormalizeRef.current;
    const demScale = options?.scale ?? demScaleRef.current;
    const demOffset = options?.offset ?? demOffsetRef.current;
    const grid = gridSizeRef.current || gridSize;
    const next: Record<string, number> = {};
    const minVal = data.min;
    const maxVal = data.max;
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return;

    const preview = options?.preview ?? demPreviewRef.current;
    const transform = options?.transform ?? demTransformRef.current;
    const previewW = preview?.width ?? data.width;
    const previewH = preview?.height ?? data.height;
    const centerX = transform?.x ?? canvasSize.width / 2;
    const centerY = transform?.y ?? canvasSize.height / 2;
    const scale = transform?.scale ?? 1;
    const rotation = ((transform?.rotation ?? 0) * Math.PI) / 180;
    const cos = Math.cos(-rotation);
    const sin = Math.sin(-rotation);

    for (let x = 0; x <= canvasSize.width; x += grid) {
      for (let z = 0; z <= canvasSize.height; z += grid) {
        const dx = x - centerX;
        const dy = z - centerY;
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        const localX = rx / Math.max(scale, 0.0001) + previewW / 2;
        const localY = ry / Math.max(scale, 0.0001) + previewH / 2;
        if (localX < 0 || localY < 0 || localX > previewW || localY > previewH) continue;

        const px = Math.round((localX / previewW) * (data.width - 1));
        const pz = Math.round((localY / previewH) * (data.height - 1));
        const idx = pz * data.width + px;
        const raw = data.values[idx];
        if (!Number.isFinite(raw)) continue;
        if (data.noData !== null && data.noData !== undefined && raw === data.noData) continue;

        let value = raw;
        if (demNormalize) value -= minVal;
        value = value * demScale + demOffset;

        if (Math.abs(value) > 0.001) {
          next[getVertexKey(x, z)] = value;
        }
      }
    }

    setTerrainHeights(next);
    terrainHeightsRef.current = next;
    if (options?.save !== false) {
      saveHistory(undefined, next);
    }
  };

  const buildDemPreview = (data: DemData) => {
    const maxDim = 512;
    const scale = Math.max(data.width, data.height) / maxDim;
    const previewW = Math.max(1, Math.round(data.width / Math.max(scale, 1)));
    const previewH = Math.max(1, Math.round(data.height / Math.max(scale, 1)));
    const canvas = document.createElement("canvas");
    canvas.width = previewW;
    canvas.height = previewH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const img = ctx.createImageData(previewW, previewH);
    const denom = data.max - data.min || 1;

    for (let y = 0; y < previewH; y++) {
      for (let x = 0; x < previewW; x++) {
        const sx = Math.round((x / (previewW - 1 || 1)) * (data.width - 1));
        const sy = Math.round((y / (previewH - 1 || 1)) * (data.height - 1));
        const v = data.values[sy * data.width + sx];
        const idx = (y * previewW + x) * 4;
        if (!Number.isFinite(v) || (data.noData !== null && data.noData !== undefined && v === data.noData)) {
          img.data[idx + 3] = 0;
          continue;
        }
        const n = Math.max(0, Math.min(1, (v - data.min) / denom));
        const g = Math.round(n * 255);
        img.data[idx] = g;
        img.data[idx + 1] = g;
        img.data[idx + 2] = g;
        img.data[idx + 3] = 200;
      }
    }

    ctx.putImageData(img, 0, 0);
    return { url: canvas.toDataURL("image/png"), width: previewW, height: previewH };
  };

  // The real-world area elevation is fetched for: the base map if there is one, otherwise the whole canvas.
  const getElevationArea = () => {
    const bg = bgSettingsRef.current;
    if (backgroundImgRef.current) {
      return { x: bg.x, y: bg.y, width: bg.width, height: bg.height };
    }
    const canvas = canvasSizeRef.current;
    return { x: 0, y: 0, width: canvas.width, height: canvas.height };
  };

  // Scale the whole plan (canvas, map placement, every item's position and plan size) by k.
  // Heights (walls, mounts) are already feet and stay as they are.
  const rescalePlan = (k: number) => {
    const sp = (p: { x: number; y: number }) => ({ x: p.x * k, y: p.y * k });
    const canvas = canvasSizeRef.current;
    const bg = bgSettingsRef.current;
    const nextCanvas = { width: Math.round(canvas.width * k), height: Math.round(canvas.height * k) };
    const nextBg = { ...bg, x: bg.x * k, y: bg.y * k, width: bg.width * k, height: bg.height * k };
    const nextItems = itemsRef.current.map(item => {
      const base: any = { ...item, x: item.x * k, y: item.y * k };
      if ((item as any).labelOffset) base.labelOffset = sp((item as any).labelOffset);
      switch (item.type) {
        case "building":
          return { ...base, width: item.width * k, height: item.height * k, points: item.points?.map(sp) };
        case "parking":
        case "image":
          return { ...base, width: item.width * k, height: item.height * k };
        case "tree":
          return { ...base, radius: item.radius * k };
        case "camera":
          return { ...base, range: item.range * k };
        case "label":
          return { ...base, fontSize: item.fontSize * k };
        default:
          return base;
      }
    }) as CanvasItem[];
    canvasSizeRef.current = nextCanvas;
    bgSettingsRef.current = nextBg;
    setItems(nextItems);
    setTerrainHeights({});
    requestFit(null);
  };

  const openElevationDialog = () => {
    if (!backgroundImg && elevationImagery === "keep") setElevationImagery("satellite");
    if (siteLocation && !elevationQuery) setElevationQuery(siteLocation.label);
    if (siteBounds) setPickerFit({ bounds: siteBounds, key: Date.now() });
    setSiteReady(null);
    setPickerDrawing(false);
    setElevationStatus({ state: "idle", message: "" });
    setShowElevationDialog(true);
  };

  // A screenshot uploaded from inside the Import Site dialog should be kept, not replaced.
  useEffect(() => {
    if (showElevationDialog && backgroundImg && (elevationStatus.state === "idle" || elevationStatus.state === "error")) {
      setElevationImagery("keep");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backgroundImg]);

  // Default selection around a searched point: a typical property-sized rectangle.
  const selectAroundPoint = (lat: number, lon: number, label: string, widthFt = 400, heightFt = 280) => {
    const bounds = getGeoBounds({ lat, lon, label }, widthFt, heightFt);
    setSiteBounds(bounds);
    setSiteLocation({ lat, lon, label });
    setPickerFit({ bounds, key: Date.now() });
  };

  const searchSiteLocation = async (suggestion?: PlaceSuggestion) => {
    const query = suggestion ? [suggestion.text, suggestion.detail].filter(Boolean).join(", ") : elevationQuery;
    if (suggestion) setElevationQuery(query);
    setShowPlaceSuggestions(false);
    setPlaceSuggestions([]);
    setElevationStatus({ state: "loading", message: "Searching…" });
    try {
      const location = await resolveSiteLocation(query, { near: { lat: pickerView.lat, lon: pickerView.lon }, suggestion });
      selectAroundPoint(location.lat, location.lon, location.label);
      setElevationStatus({ state: "idle", message: "" });
    } catch (err) {
      setElevationStatus({ state: "error", message: err instanceof Error ? err.message : "Search failed." });
    }
  };

  // Suggestions while typing (debounced), biased toward where the map is looking.
  useEffect(() => {
    if (!showElevationDialog || !showPlaceSuggestions) return;
    const text = elevationQuery.trim();
    if (text.length < 3) {
      setPlaceSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const list = await fetchPlaceSuggestions(text, { lat: pickerView.lat, lon: pickerView.lon });
      if (!cancelled) {
        setPlaceSuggestions(list);
        setActiveSuggestion(-1);
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elevationQuery, showPlaceSuggestions, showElevationDialog]);

  // The newest LiDAR survey over the frame (the Trees switch says whether they'll be measured)
  useEffect(() => {
    if (!showElevationDialog || !siteBounds) return;
    let gone = false;
    setSurveyHere(undefined);
    setPhotosHere(undefined);
    const t = window.setTimeout(() => {
      lidarSurveyOver(siteBounds).then(s => { if (!gone) setSurveyHere(s ? { year: s.year } : null); }, () => { if (!gone) setSurveyHere(null); });
      photoChoices(siteBounds, { timeoutMs: 6000 }).then(c => { if (!gone) setPhotosHere(c); }, () => { if (!gone) setPhotosHere([]); });
    }, 300);
    return () => { gone = true; window.clearTimeout(t); };
  }, [siteBounds, showElevationDialog]);

  // The card of what came in: Escape puts it away
  useEffect(() => {
    if (!siteReady) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setSiteReady(null); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [siteReady]);

  // Look for buildings whenever the selected area settles, so they can be reviewed on the map before importing.
  useEffect(() => {
    if (!showElevationDialog || !siteBounds || !importBuildings) {
      if (!siteBounds) setBuildingCandidates([]);
      return;
    }
    const dims = selectionFromBounds(siteBounds, "");
    if (dims.widthFt > SITE_MAX_WIDTH_FT || dims.heightFt > SITE_MAX_WIDTH_FT) return;
    let cancelled = false;
    setBuildingScan({ state: "loading", message: "Looking for buildings…" });
    setBuildingAlign({ state: "idle", movedM: 0, nudged: false });
    const timer = window.setTimeout(async () => {
      try {
        const result = await findBuildingCandidates(siteBounds);
        if (cancelled) return;
        setBuildingCandidates(result.candidates);
        originalCandidatesRef.current = result.candidates;
        if (!result.osmOk && !result.detectedOk) {
          setBuildingScan({ state: "error", message: "Couldn't reach the building services. You can still import and draw buildings yourself." });
          return;
        }
        setBuildingScan({ state: "done", message: "" });
        // Footprint datasets are often a few meters off the photo: line them up automatically.
        if (result.candidates.length === 0) return;
        setBuildingAlign({ state: "working", movedM: 0, nudged: false });
        const aligned = await alignToSatelliteTiles(result.candidates, siteBounds).catch(() => null);
        if (cancelled) return;
        if (aligned && aligned.stats.adjusted > 0) {
          // Keep the user's keep/remove choices made while this ran.
          setBuildingCandidates(prev => aligned.items.map(a => ({ ...a, selected: prev.find(p => p.id === a.id)?.selected ?? a.selected })));
          setBuildingAlign({ state: "done", movedM: aligned.stats.movedMeters, nudged: false });
        } else {
          setBuildingAlign({ state: "none", movedM: 0, nudged: false });
        }
      } catch (err) {
        if (!cancelled) setBuildingScan({ state: "error", message: "Couldn't look up buildings for this area." });
      }
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [siteBounds, showElevationDialog, importBuildings]);

  // Manual fallback: move every found footprint by a small step (meters east/north).
  const nudgeBuildingCandidates = (eastM: number, northM: number) => {
    setBuildingCandidates(prev => prev.map(c => ({ ...c, points: shiftGeoPoints(c.points, eastM, northM) })));
    setBuildingAlign(a => ({ ...a, nudged: true }));
  };
  const resetBuildingCandidatePositions = () => {
    const original = new Map(originalCandidatesRef.current.map(c => [c.id, c.points]));
    setBuildingCandidates(prev => prev.map(c => ({ ...c, points: original.get(c.id) ?? c.points })));
    setBuildingAlign({ state: "none", movedM: 0, nudged: true });
  };

  const toggleBuildingCandidate = (id: string) =>
    setBuildingCandidates(prev => prev.map(c => (c.id === id ? { ...c, selected: !c.selected } : c)));
  const setAllBuildingCandidates = (selected: boolean, source?: "osm" | "detected") =>
    setBuildingCandidates(prev => prev.map(c => (!source || c.source === source ? { ...c, selected } : c)));

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setElevationStatus({ state: "error", message: "Your browser can't share its location." });
      return;
    }
    setElevationStatus({ state: "loading", message: "Getting your location…" });
    navigator.geolocation.getCurrentPosition(
      pos => {
        selectAroundPoint(pos.coords.latitude, pos.coords.longitude, `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setElevationStatus({ state: "idle", message: "" });
      },
      () => setElevationStatus({ state: "error", message: "Location permission was denied. Search for an address instead." }),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Converts OSM footprints into plan buildings inside the given plan rectangle.
  const buildingsFromOsm = (
    osm: OsmBuilding[],
    bounds: GeoBounds,
    area: { x: number; y: number; width: number; height: number },
    unitsPerFoot: number
  ): BuildingItem[] => {
    const toPlan = (p: { lat: number; lon: number }) => ({
      x: area.x + ((p.lon - bounds.west) / (bounds.east - bounds.west)) * area.width,
      y: area.y + ((bounds.north - p.lat) / (bounds.north - bounds.south)) * area.height
    });
    const result: BuildingItem[] = [];
    osm.forEach(b => {
      const full = b.points.map(toPlan);
      const fullBox = getPointsBounds(full);
      const fcx = fullBox.minX + fullBox.width / 2;
      const fcy = fullBox.minY + fullBox.height / 2;
      // Keep buildings whose center is on the map, cut at the map edge (the terrain ends there).
      if (fcx < area.x || fcy < area.y || fcx > area.x + area.width || fcy > area.y + area.height) return;
      const world = clipPolygonToRect(full, area);
      // Skip slivers.
      if (world.length < 3 || polygonArea(world) < 30 * unitsPerFoot * unitsPerFoot) return;
      const box = getPointsBounds(world);
      const cx = box.minX + box.width / 2;
      const cy = box.minY + box.height / 2;
      result.push({
        id: generateId(),
        type: "building",
        importSource: "osm",
        x: cx,
        y: cy,
        rotation: 0,
        width: box.width,
        height: box.height,
        wallHeight: Math.max(8, Math.round(b.heightFt * unitsPerFoot)),
        label: b.label,
        // (the roof's shape and open sides, where they're mapped)
        ...(b.roof ? { roofType: b.roof } : {}),
        ...(b.open ? { openSides: true } : {}),
        color: COLORS.building[0],
        points: world.map(p => ({ x: p.x - cx, y: p.y - cy }))
      });
    });
    return result.slice(0, 600);
  };

  // One click: download imagery for the selected rectangle, high-detail elevation, and 3D buildings.
  const importSite = async () => {
    if (!siteBounds) {
      setElevationStatus({ state: "error", message: "Drag a rectangle on the map to choose your site first." });
      return;
    }
    const imagery = elevationImagery;
    const exaggeration = elevationExaggeration;
    const selection = selectionFromBounds(siteBounds, siteLocation?.label || elevationQuery || "Selected site");
    if (selection.widthFt > SITE_MAX_WIDTH_FT || selection.heightFt > SITE_MAX_WIDTH_FT) {
      setElevationStatus({ state: "error", message: `That area is too large. Keep it under ${SITE_MAX_WIDTH_FT.toLocaleString()} ft on each side.` });
      return;
    }
    const location = selection.center;
    // A new map replaces the plan's extent; ask before stranding the user's own items on it.
    const ownItems = items.filter(i => !(i.type === "building" && (i as BuildingItem).importSource === "osm"));
    if (imagery !== "keep" && ownItems.length > 0 && !planGeoRef) {
      const clearThem = window.confirm(
        `Your plan already has ${ownItems.length} item${ownItems.length === 1 ? "" : "s"}. The new site map will replace the current map and scale.\n\nOK = start fresh on the new site (remove them)\nCancel = keep them (you may need to move them)`
      );
      if (clearThem) {
        setItems(prev => prev.filter(i => i.type === "building" && (i as BuildingItem).importSource === "osm"));
        setSelectedId(null);
      }
    }
    setSiteLocation(location);
    // A row for each part on the import's checklist, ticked as each comes in
    const rows: ImportRow[] = [
      { id: "photo", label: imagery === "keep" ? "Your own map" : imagery === "streets" ? "Street map" : "Photo", state: imagery === "keep" ? "done" : "waiting" },
      { id: "ground", label: "Ground", state: "waiting" },
      ...(importBuildings ? [{ id: "buildings" as const, label: "Buildings", state: "waiting" as const }] : []),
      ...(importTreesCars ? [{ id: "trees" as const, label: "Trees", state: "waiting" as const }] : []),
      ...(importCars && imagery === "satellite" ? [{ id: "cars" as const, label: "Parked cars", state: "waiting" as const, source: "from the photo" }] : []),
      ...(importOsm ? [{ id: "osm" as const, label: "Roads, paths and more", state: "waiting" as const, source: "OpenStreetMap" }] : [])
    ];
    const started = Date.now();
    let saying = "Starting…";
    let treesF = 0;
    const fractionNow = () => rows.reduce((sum, r) => sum + (r.state === "waiting" ? 0 : r.state === "coming" ? (r.id === "trees" ? 0.15 + 0.7 * treesF : 0.4) : 1), 0) / rows.length;
    const showProgress = () => setImportProgress({ rows: rows.map(r => ({ ...r })), text: saying, started, fraction: fractionNow() });
    const row = (id: ImportRowId, patch: Partial<ImportRow>) => { const r = rows.find(x => x.id === id); if (r) Object.assign(r, patch); showProgress(); };
    const say = (message: string) => { saying = message; setElevationStatus({ state: "loading", message }); showProgress(); };
    setImportArrived(null);
    showProgress();
    // Trees measured from the air (USGS LiDAR) come down meanwhile; the ground and the buildings
    // they need are handed over once the import has them (nothing, should it stop short).
    let giveDem: (dem: { values: Float32Array; samplesX: number; samplesY: number } | null) => void = () => {};
    let giveOutlines: (outlines: { x: number; y: number }[][]) => void = () => {};
    try {
      if (imagery === "keep") {
        // Your own map: rescale the whole plan so 1 unit = 1 ft, like an imported site, so camera
        // ranges, coverage zones and every distance readout are true feet.
        const current = getElevationArea();
        const feetPerUnit = selection.widthFt / Math.max(current.width, 1);
        if (Math.abs(feetPerUnit - 1) > 0.02) rescalePlan(feetPerUnit);
      }
      let area = getElevationArea();
      let canvas = canvasSizeRef.current;
      let realWidthFt = imagery === "keep" ? area.width : selection.widthFt;
      let realHeightFt = area.height * (realWidthFt / Math.max(area.width, 1));
      let partialImagery = false;
      let imagerySource = "";
      let photoTaken: PhotoDate | null = null;
      let natureJob: Promise<Awaited<ReturnType<typeof natureFromPhoto>> | null> = Promise.resolve(null);

      // Fine terrain grid (~160 cells across) for detailed elevation.
      const nextGrid = clamp(Math.round(selection.widthFt / 160), 2, 20);
      if (imagery !== "keep") {
        // The canvas becomes the selected area at 1 unit = 1 ft, a whole number of grid cells,
        // so imagery, terrain and buildings line up exactly.
        const widthFt = Math.max(1, Math.round(selection.widthFt / nextGrid)) * nextGrid;
        const heightFt = Math.max(1, Math.round(selection.heightFt / nextGrid)) * nextGrid;
        row("photo", { state: "coming", source: MAP_IMAGERY_SOURCES[imagery].label });
        say(`Downloading the ${imagery === "satellite" ? "satellite photo" : "street map"}…`);
        // (the photo picked, or the best the frame has: the federal aerial photo, a state's own or
        // Esri's, with its date, season and infrared band where it has one)
        const map = await fetchMapImagery(location, widthFt, heightFt, imagery, { photo: photoPick ?? undefined, choices: photosHere });
        {
          // ("Esri satellite (~23 cm/pixel)": the source, and its detail in inches)
          const label = map.sourceLabel || MAP_IMAGERY_SOURCES[imagery].label;
          const cm = /~?(\d+(?:\.\d+)?)\s*cm\/pixel/.exec(label);
          const detail = map.partial ? "Some tiles missing" : cm ? `${Math.max(1, Math.round(Number(cm[1]) / 2.54))} in detail` : "Done";
          row("photo", { state: "done", source: label.replace(/\s*\(.*\)\s*$/, ""), value: detail });
          const c = map.photo;
          photoTaken = c?.date ? { date: c.date, dateTo: c.dateTo, season: c.season, kind: c.kind, metersPerPx: c.metersPerPx } : null;
          if (photoTaken) row("photo", { value: [photoDateText(photoTaken), seasonText(photoTaken.season)].filter(Boolean).join(" · "), source: [label.replace(/\s*\(.*\)\s*$/, ""), detail === "Done" ? "" : detail].filter(Boolean).join(" · ") });
        }
        setImportArrived({ bounds: getGeoBounds(location, widthFt, heightFt), photo: map.url, trees: [] });
        // What the photo shows of nature (GlideLine's): woods, water, and the lone trees' heights
        // from their shadows; with the near-infrared band where the photo has one. Meanwhile.
        if (imagery === "satellite" && (importTreesCars || importOsm)) {
          const c = map.photo;
          natureJob = natureFromPhoto(map.url, widthFt, getGeoBounds(location, widthFt, heightFt), { nir: map.nir, date: c?.date && /^\d{4}-\d\d-\d\d$/.test(c.date) ? c.date : undefined, season: c?.season })
            .catch(err => { console.info("Nature on the photo", err); return null; });
        }
        partialImagery = map.partial;
        imagerySource = map.sourceLabel;
        canvas = { width: widthFt, height: heightFt };
        area = { x: 0, y: 0, width: widthFt, height: heightFt };
        realWidthFt = widthFt;
        realHeightFt = heightFt;
        const nextBg = { x: 0, y: 0, width: widthFt, height: heightFt, opacity: 1 };
        setCanvasSize(canvas);
        setBackgroundImg(map.url);
        setBgSettings(nextBg);
        canvasSizeRef.current = canvas;
        backgroundImgRef.current = map.url;
        bgSettingsRef.current = nextBg;
        requestFit(null);
        setShowGrid(false);
      }
      setGridSize(nextGrid);
      gridSizeRef.current = nextGrid;

      const unitsPerFoot = area.width / realWidthFt;
      const geoBounds = getGeoBounds(location, realWidthFt, realHeightFt);
      // What's mapped around the home comes down meanwhile (null: the map servers didn't answer)
      if (importOsm) row("osm", { state: "coming" });
      // (every OpenStreetMap server and its map tiles at once, GlideLine's: the tiles have no fences or trees)
      let osmFrom = "overpass" as "overpass" | "tiles";
      const osmJob0: Promise<OsmFeature[] | null> = importOsm ? fetchMapped(geoBounds).then(a => { osmFrom = a.from; return a.features; }, err => { console.warn("OpenStreetMap features failed", err); return null; }) : Promise.resolve([]);
      // (and the US government's map of water, GlideLine's: its creeks and ponds where OpenStreetMap has none)
      const govWater: Promise<OsmFeature[]> = importOsm && inUS(geoBounds) ? fetchWater(geoBounds).catch(err => { console.info("USGS water unavailable", err); return []; }) : Promise.resolve([]);
      const osmJob: Promise<OsmFeature[] | null> = Promise.all([osmJob0, govWater]).then(([osm, gov]) => {
        if (!osm) return gov.length ? gov : null;
        const has = (k: string) => osm.some(f => f.kind === k);
        return [...osm, ...gov.filter(f => (f.kind === "stream" && !has("stream")) || (f.kind === "water" && !has("water")))];
      });
      void osmJob.then(features => {
        if (!features?.length) return;
        // (drawn on the map as they land: water and lots as areas, the rest as lines)
        const color = (f: OsmFeature) => f.kind === "road" ? "#9ca3af" : f.kind === "driveway" ? "#6b7280" : f.kind === "path" ? "#e7d8b5" : f.kind === "fence" ? (f.style === "hedge" ? "#3f6b35" : "#a16207") : f.kind === "water" || f.kind === "pool" || f.kind === "stream" ? "#38bdf8" : f.kind === "parking" ? "#6b7280" : "#166534";
        setImportArrived(a => ({ bounds: a?.bounds ?? geoBounds, photo: a?.photo, trees: a?.trees ?? [], shapes: features.filter(f => f.geom !== "point").map(f => ({ points: (f as { points: { lat: number; lon: number }[] }).points, area: f.geom === "area", color: color(f), weight: f.kind === "road" ? 6 : f.kind === "fence" ? 2 : 3 })) }));
      });
      setPlanGeoRef({ bounds: geoBounds, area, unitsPerFoot });
      // (a site no survey covers, or one that can't be read: the photo's trees, as before)
      let lidarShown = false;
      const lidarStatus = (f: number) => { treesF = f; say(`Measuring trees from the air (USGS LiDAR)… ${Math.round(f * 100)}%`); };
      let lidarFraction = 0;
      const lidarJob: Promise<LidarSite | null> = (() => {
        if (!importTreesCars) return Promise.resolve(null);
        const stop = new AbortController();
        const timer = window.setTimeout(() => stop.abort(), 120_000);
        return fetchLidar({ ...geoBounds, width: realWidthFt, height: realHeightFt }, f => { lidarFraction = f; if (lidarShown) lidarStatus(f); }, {
          signal: stop.signal,
          dem: new Promise(r => { giveDem = r; }),
          outlines: new Promise(r => { giveOutlines = r; })
        })
          .catch(err => { console.warn("Couldn't read the LiDAR survey", err); return null; })
          .finally(() => window.clearTimeout(timer));
      })();
      // Buildings the user reviewed on the picker map (if the lookup is still running, wait for it).
      const buildingsJob: Promise<OsmBuilding[] | null> = !importBuildings
        ? Promise.resolve([])
        : buildingScan.state === "loading" || (buildingScan.state === "idle" && buildingCandidates.length === 0)
          ? findBuildingCandidates(siteBounds).then(r => r.candidates.filter(c => c.selected), () => null)
          : Promise.resolve(buildingScan.state === "error" && buildingCandidates.length === 0 ? null : buildingCandidates.filter(c => c.selected));

      row("ground", { state: "coming" });
      if (importTreesCars) row("trees", { state: "coming", source: "measured from the air, or found on the photo" });
      say("Downloading high-detail elevation…");
      const grid = nextGrid;
      const spacing = Math.max(grid / 2, Math.max(area.width, area.height) / 600);
      const samplesX = clamp(Math.round(area.width / spacing) + 1, 2, 800);
      const samplesY = clamp(Math.round(area.height / spacing) + 1, 2, 800);
      const result = await fetchBestElevationGrid(location, realWidthFt, realHeightFt, samplesX, samplesY);
      // (the survey's ground checked against USGS's own, where the import has it)
      giveDem(result.source.startsWith("USGS") ? { values: result.values, samplesX, samplesY } : null);
      {
        const rise = (result.max - result.min) * FEET_PER_METER;
        row("ground", { state: "done", source: result.source.replace(/\s*\(.*$/, ""), value: rise < 1 ? "Nearly flat" : `${Math.round(rise)} ft rise` });
      }

      const dem: DemData = {
        name: `${result.source} · ${location.label}`,
        width: samplesX,
        height: samplesY,
        values: result.values,
        min: result.min,
        max: result.max,
        noData: null
      };
      const preview = buildDemPreview(dem);
      const transform = {
        x: area.x + area.width / 2,
        y: area.y + area.height / 2,
        scale: preview ? area.width / preview.width : 1,
        rotation: 0
      };
      // meters -> feet, times map scale, times exaggeration
      const scale = FEET_PER_METER * unitsPerFoot * exaggeration;
      setDemData(dem);
      setDemPreview(preview);
      setDemTransform(transform);
      setDemScale(scale);
      setDemOffset(0);
      setDemNormalize(true);
      setDemAutoApply(true);
      setDemAlignMode(false);
      demDataRef.current = dem;
      demPreviewRef.current = preview;
      demTransformRef.current = transform;
      demScaleRef.current = scale;
      demOffsetRef.current = 0;
      demNormalizeRef.current = true;
      // The settings history debounce records map + terrain together.
      applyDemToTerrain(dem, { preview, transform, scale, offset: 0, normalize: true, canvas, save: false });

      if (importBuildings) row("buildings", { state: "coming", source: "OpenStreetMap and the photo" });
      say("Building 3D buildings…");
      let osm = await buildingsJob;
      // Fine-tune against the exact image now in the plan (it can differ from the picker's tiles),
      // unless the user lined them up by hand.
      const importedImage = backgroundImgRef.current;
      if (osm && osm.length && imagery === "satellite" && importedImage && !buildingAlign.nudged) {
        const refined = await alignToImageUrl(osm, geoBounds, importedImage, buildingAlign.state === "done" ? 4 : 8).catch(() => null);
        if (refined) osm = refined.items;
      }
      let buildingText = "";
      if (importBuildings) {
        if (osm === null) {
          buildingText = " Couldn't reach the building services. Draw buildings over the satellite image with the Building tool.";
          row("buildings", { state: "failed", source: "Couldn't reach the building services" });
        } else {
          const newBuildings = buildingsFromOsm(osm, geoBounds, area, unitsPerFoot);
          // The building at the searched address is the user's (cameras go on it); others are neighbors.
          {
            const at = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
            const outline = (b: BuildingItem) => (b.points ?? []).map(p => ({ x: b.x + p.x, y: b.y + p.y }));
            const home = newBuildings.find(b => pointInPolygonXY(at, outline(b)))
              ?? newBuildings.filter(b => Math.hypot(b.x - at.x, b.y - at.y) < 60 * unitsPerFoot).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
            newBuildings.forEach(b => { b.mine = b === home; });
          }
          // Take each roof's real shape from the photo (Ls, Ts, notches) where it clearly matches.
          if (imagery === "satellite" && importedImage) {
            say("Matching buildings to the roofs on the photo…");
            for (const b of newBuildings.slice(0, 80)) {
              const outline = await photoOutlineFor(b, unitsPerFoot).catch(() => null);
              if (outline) Object.assign(b, reshapeKeepingRotation(b, outline));
            }
            // Each roof's color read from the photo (GlideLine's), where the photo shows it clearly
            const colors = await roofColorsFromPhoto(newBuildings.map(b => ({ id: b.id, points: buildingWorldPoints(b) })), importedImage, area, unitsPerFoot).catch(() => new Map<string, string>());
            newBuildings.forEach(b => { const c = colors.get(b.id); if (c) b.roofColor = c; });
          }
          setItems(prev => {
            // Re-import: keep identity and user edits (height, name, color) of buildings that are still
            // there, so cameras mounted on them stay attached.
            const oldImported = prev.filter(item => item.type === "building" && (item as BuildingItem).importSource === "osm") as BuildingItem[];
            const used = new Set<string>();
            const merged = newBuildings.map(nb => {
              const worldPoly = (nb.points ?? []).map(p => ({ x: nb.x + p.x, y: nb.y + p.y }));
              const match = oldImported.find(ob => !used.has(ob.id) && pointInPolygonXY({ x: ob.x, y: ob.y }, worldPoly));
              if (!match) return nb;
              used.add(match.id);
              return { ...nb, id: match.id, wallHeight: match.wallHeight ?? nb.wallHeight, label: match.label || nb.label, color: match.color, mine: match.mine ?? nb.mine, roofType: match.roofType ?? nb.roofType, roofColor: match.roofColor ?? nb.roofColor };
            });
            const keptIds = new Set(merged.map(b => b.id));
            const rest = prev
              .filter(item => !(item.type === "building" && (item as BuildingItem).importSource === "osm"))
              .map(item => {
                const cam = item as CameraItem;
                if (item.type !== "camera" || cam.mount?.type !== "building" || !cam.mount.buildingId) return item;
                const stillImported = oldImported.some(b => b.id === cam.mount!.buildingId);
                if (!stillImported || keptIds.has(cam.mount.buildingId)) return item;
                // Its building is gone: leave the camera free-standing where it was.
                const pos = getCameraPlanPosition(cam);
                return { ...cam, x: pos.x, y: pos.y, mount: { type: "free" as const, edgeT: 0.5, height: cam.mount.height } };
              });
            return [...rest, ...merged];
          });
          // Show the property: zoom to the buildings near the middle of the area (the searched address).
          const mid = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
          const nearby = newBuildings.filter(b => Math.hypot(b.x - mid.x, b.y - mid.y) < 150 * unitsPerFoot);
          const near = boundsOfPoints(nearby.flatMap(b => (b.points ?? []).map(p => ({ x: b.x + p.x, y: b.y + p.y }))));
          if (near) requestFit(near, { margin: 1.4, minSpan: 220 * unitsPerFoot });
          buildingText = newBuildings.length > 0
            ? ` Added ${newBuildings.length} building${newBuildings.length === 1 ? "" : "s"}.`
            : " No buildings were added. Draw them over the satellite image with the Building tool.";
          row("buildings", newBuildings.length ? { state: "done", value: newBuildings.length.toLocaleString(), source: newBuildings.some(b => b.mine) ? "yours marked" : "OpenStreetMap and the photo" } : { state: "not-here", source: "none kept" });
        }
      }

      // Trees measured from the air where a survey covers the site, and (with parked cars, if turned
      // on) found on the photo elsewhere, replacing ones an earlier import placed.
      let objectsText = "";
      const buildingsNow = currentItemsRef.current.filter(i => i.type === "building") as BuildingItem[];
      giveOutlines(buildingsNow.map(b => buildingWorldPoints(b).map(p => ({ x: (p.x - area.x) / unitsPerFoot, y: (p.y - area.y) / unitsPerFoot }))));
      lidarShown = true;
      if (importTreesCars) lidarStatus(lidarFraction);
      const lidar = await lidarJob;
      lidarShown = false;
      // (grown by the years since the survey, where it's older than today: trees keep growing)
      const surveyYearNow = lidar?.surveys[0]?.year ?? 0;
      const grownYears = lidar && growTrees && surveyYearNow ? Math.max(0, new Date().getFullYear() - surveyYearNow) : 0;
      const tuned = (lidar?.trees ?? []).map(t => (grownYears ? grownTree(t, grownYears) : t)).filter(t => t[2] >= treeMinFt).map(([x, y, h, r, c]): LidarTreeT => [x, y, h, r * crownScale, c]);
      const measuredTrees = lidar ? lidarTreeItems(tuned, area, unitsPerFoot) : [];
      // The bushes the survey measured (GlideLine's): foundation shrubs that hide doors and windows
      const bushCount = lidar?.bushes?.length ?? 0;
      for (const [x, y, h, r] of lidar?.bushes ?? []) {
        const t = createItem("tree", area.x + x * unitsPerFoot, area.y + y * unitsPerFoot, { unitsPerFoot, treeType: "bush" }) as TreeItem;
        measuredTrees.push({ ...t, height: h * unitsPerFoot, radius: r * unitsPerFoot, importSource: "lidar" as const });
      }
      // Each imported building's real wall height from the survey (its eaves), and a flat roof where it is
      let measuredWalls = 0;
      if (lidar?.roofs?.length) {
        const byId = new Map<string, { eaves: number; ridge: number; flat: boolean }>();
        buildingsNow.forEach((b, i) => { const r = lidar.roofs?.[i]; if (r && (b as BuildingItem).importSource === "osm") byId.set(b.id, r); });
        measuredWalls = byId.size;
        if (byId.size) setItems(prev => prev.map(i => {
          const r = byId.get(i.id);
          if (!r || i.type !== "building") return i;
          const b = i as BuildingItem;
          return { ...b, wallHeight: Math.max(8, Math.round(r.eaves)) * unitsPerFoot, ...(r.flat && !b.roofType ? { roofType: "flat" as const } : {}) };
        }));
      }
      // Where the survey covers the whole site, its own bare earth is the terrain (GlideLine's):
      // about a yard apart, so berms, retaining walls and grade changes that hide what's past them
      // are there, not smoothed over by 30 ft elevation tiles
      let lidarGround = false;
      if (lidar?.ground && lidar.coversAll && imagery !== "keep") {
        const g = groundOnGrid({ ...lidar.ground, ground: lidar.ground.values }, realWidthFt, realHeightFt, gridSizeRef.current / unitsPerFoot);
        if (g.points > 4) {
          const heights: Record<string, number> = {};
          for (const [k, v] of Object.entries(g.heights)) {
            const [x, y] = k.split(",").map(Number);
            heights[getVertexKey(area.x + x * unitsPerFoot, area.y + y * unitsPerFoot)] = v * unitsPerFoot * exaggeration;
          }
          suppressDemAutoApply();
          setDemAutoApply(false);
          setTerrainHeights(heights);
          terrainHeightsRef.current = heights;
          lidarGround = true;
          row("ground", { source: `${lidar.source}, about a yard apart`, value: g.max - g.min < 1 ? "Nearly flat" : `${Math.round(g.max - g.min)} ft rise` });
        }
      }
      let found: { trees: TreeItem[]; vehicles: ParkingItem[] } | null = null;
      let summerCount = 0;
      let photoWoods = 0, photoWater = 0, photoWoodsTrees = 0;
      if ((importTreesCars || importCars) && imagery === "satellite" && importedImage) {
        if (importCars) row("cars", { state: "coming" });
        say(importCars ? "Finding trees and parked cars on the photo…" : "Finding trees on the photo…");
        found = await detectSiteObjects(importedImage, { x: 0, y: 0, width: canvas.width, height: canvas.height }, unitsPerFoot, buildingsNow, importCars).catch(err => {
          console.warn("Tree/car detection failed", err);
          return null;
        });
        if (found) {
          // (the photo's trees only where no survey measured them)
          // (and, where the survey flew bare and the photo is in leaf, the trees it missed: GlideLine's summer trees)
          const fill = !!lidar && summerFills(lidar.surveys[0]?.leafOn, photoTaken?.season);
          const local = (t: TreeItem) => ({ t, x: (t.x - area.x) / unitsPerFoot, y: (t.y - area.y) / unitsPerFoot, r: t.radius / unitsPerFoot });
          const covered = lidar ? found.trees.map(local).filter(p => lidar.covers(p.x, p.y)) : [];
          const missed = fill ? missedBySurvey(covered, tuned, lidar!.canopy).map(p => p.t) : [];
          summerCount = missed.length;
          found.trees = !importTreesCars ? [] : lidar ? found.trees.filter(t => !lidar.covers((t.x - area.x) / unitsPerFoot, (t.y - area.y) / unitsPerFoot) || missed.includes(t)) : found.trees;
          // (each one's height from its shadow on the photo, where the shadow shows: GlideLine's)
          const nature = await natureJob;
          if (nature?.trees.length) {
            const g = geoBounds;
            const spot = (t: { lat: number; lon: number }) => ({ x: area.x + ((t.lon - g.west) / (g.east - g.west)) * area.width, y: area.y + ((g.north - t.lat) / (g.north - g.south)) * area.height });
            const tall = nature.trees.filter(t => t.heightFt).map(t => ({ ...spot(t), h: t.heightFt! }));
            found.trees = found.trees.map(t => {
              const m = tall.find(n => Math.hypot(n.x - t.x, n.y - t.y) < Math.max(t.radius, 8 * unitsPerFoot));
              return m ? { ...t, height: Math.round(m.h) * unitsPerFoot } : t;
            });
          }
        }
      }
      {
        const photoTrees = found?.trees.length ?? 0;
        const n = measuredTrees.length + photoTrees;
        if (importTreesCars) row("trees", n
          ? { state: "done", value: n.toLocaleString(), source: measuredTrees.length ? `measured from the air · ${lidar!.source}${photoTrees > summerCount ? ", the rest from the photo" : ""}${summerCount ? `, ${summerCount} it missed bare from the summer photo` : ""}` : "found on the photo" }
          : { state: imagery === "satellite" || lidar ? "not-here" : "failed", source: imagery === "satellite" || lidar ? "none found" : "needs the satellite photo" });
        if (importCars && imagery === "satellite") row("cars", found ? { state: found.vehicles.length ? "done" : "not-here", value: found.vehicles.length ? found.vehicles.length.toLocaleString() : undefined } : { state: "failed" });
        // (the trees drawn on the map as they land)
        const g = geoBounds, all = [...measuredTrees, ...(found?.trees ?? [])];
        if (all.length) setImportArrived(a => ({ bounds: a?.bounds ?? g, photo: a?.photo, trees: all.slice(0, 3000).map(t => ({
          lat: g.north - ((t.y - area.y) / area.height) * (g.north - g.south),
          lon: g.west + ((t.x - area.x) / area.width) * (g.east - g.west),
          rM: t.radius / unitsPerFoot / FEET_PER_METER
        })) }));
      }
      if (lidar || found) {
        const replaced = (i: CanvasItem) =>
          (i.type === "tree" && !!(i as TreeItem).importSource) || (i.type === "parking" && !!found && (i as ParkingItem).importSource === "photo");
        setItems(prev => [...prev.filter(i => !replaced(i)), ...measuredTrees, ...(found?.trees ?? []), ...(found?.vehicles ?? [])]);
        // Part of the import: Undo after this must not take the found trees away.
        setTimeout(() => saveHistory(), 30);
        const n = (k: number, what: string) => `${k} ${what}${k === 1 ? "" : "s"}`;
        const photoParts = found ? [found.trees.length ? n(found.trees.length, "tree") : "", found.vehicles.length ? n(found.vehicles.length, "parked car") : ""].filter(Boolean) : [];
        const parts = [
          measuredTrees.length ? `${measuredTrees.length - bushCount ? n(measuredTrees.length - bushCount, "tree") : ""}${measuredTrees.length - bushCount && bushCount ? " and " : ""}${bushCount ? `${bushCount} bush${bushCount === 1 ? "" : "es"}` : ""} measured from the air (${lidar!.source}${grownYears ? `, grown ${grownYears} year${grownYears === 1 ? "" : "s"} since` : ""})` : "",
          photoParts.length ? `${photoParts.join(" and ")} found on the photo` : ""
        ].filter(Boolean);
        if (parts.length) objectsText = ` Placed ${parts.join(" and ")}${photoParts.length ? "; remove any that are wrong" : ""}.`;
        if (measuredWalls) objectsText += ` Measured the walls of ${n(measuredWalls, "building")} from the air.`;
      }

      // Roads, driveways, sidewalks, parking, water, fences, hedges and mapped trees
      if (importOsm) {
        say("Bringing in roads, paths and more from OpenStreetMap…");
        const osmGot = await osmJob;
        // (woods and water seen on the photo, where the map has none there and no survey measured
        // the trees: they go in the way the mapped ones do, woods filled with trees, ponds level)
        const nature = await natureJob;
        const inside = (pt: { lat: number; lon: number }, pts: { lat: number; lon: number }[]) => pointInPolygonXY({ x: pt.lon, y: pt.lat }, pts.map(q => ({ x: q.lon, y: q.lat })));
        const mid = (pts: { lat: number; lon: number }[]) => ({ lat: pts.reduce((t, q) => t + q.lat, 0) / pts.length, lon: pts.reduce((t, q) => t + q.lon, 0) / pts.length });
        const mappedAreas = (osmGot ?? []).filter(f => f.geom === "area") as { kind: string; points: { lat: number; lon: number }[] }[];
        const photoFeatures = (nature?.features ?? []).filter(f => {
          if (f.geom !== "area") return false;
          const m = mid(f.points);
          if (mappedAreas.some(a => a.kind === f.kind && inside(m, a.points))) return false;
          if (f.kind === "woods") {
            if (!importTreesCars || lidar?.coversAll) return false;
            const g = geoBounds;
            const x = ((m.lon - g.west) / (g.east - g.west)) * realWidthFt, y = ((g.north - m.lat) / (g.north - g.south)) * realHeightFt;
            return !lidar?.covers(x, y);
          }
          return true;
        });
        photoWoods = photoFeatures.filter(f => f.kind === "woods").length;
        photoWater = photoFeatures.filter(f => f.kind === "water").length;
        const features = osmGot ? [...osmGot, ...photoFeatures] : photoFeatures.length ? photoFeatures : null;
        if (!features) row("osm", { state: "failed", source: "OpenStreetMap didn't answer" });
        else {
          const now = currentItemsRef.current;
          const outlines = (now.filter(i => i.type === "building") as BuildingItem[]).map(b => buildingWorldPoints(b));
          // (the trees that stand already: your own, the measured ones and the photo's, placed just now)
          const standing = [...(now.filter(i => i.type === "tree" && !(i as TreeItem).importSource) as TreeItem[]), ...measuredTrees, ...(found?.trees ?? [])].map(t => ({ x: t.x, y: t.y }));
          const { items: mapped, counts: all } = osmItems(features, { bounds: geoBounds, area, unitsPerFoot }, { trees: standing, buildings: outlines });
          // (what came from the photo said apart from what's mapped)
          const pc = photoFeatures.length ? osmItems(photoFeatures, { bounds: geoBounds, area, unitsPerFoot }, { trees: standing, buildings: outlines }).counts : null;
          const c = pc ? { ...all, water: Math.max(0, all.water - pc.water), trees: Math.max(0, all.trees - pc.trees) } : all;
          photoWoodsTrees = pc?.trees ?? 0;
          // (the measured and photo trees that stand on a road, a lot, a walk or in water, or are a
          // street light's head, taken out: GlideLine's treeFree and its posts)
          const free = notATree(mapped, unitsPerFoot);
          const gone = [...measuredTrees, ...(found?.trees ?? [])].filter(t => free(t)).map(t => t.id);
          // (one brought in before and changed by hand since is kept, and not brought in again)
          const isOsm = (i: CanvasItem) => (i.type === "paving" || i.type === "tree" || i.type === "pole") && (i as PavingItem | TreeItem | PoleItem).importSource === "osm";
          const handEdited = (i: CanvasItem) => isOsm(i) && !!i.importSig && signOf(i) !== i.importSig;
          setItems(prev => {
            const kept = new Set(prev.filter(handEdited).map(i => i.importKey));
            return [...prev.filter(i => (!isOsm(i) || handEdited(i)) && !gone.includes(i.id)), ...mapped.filter(m => !kept.has(m.importKey))];
          });
          // Your house's front door on the wall that faces the street (GlideLine's), drawn as a real
          // door and so a spot to protect; only where you haven't placed its doors and windows
          // (a door spot just outside that wall: drawn there as a door, and a spot to protect)
          let doorSaid = "";
          const home = (now.filter(i => i.type === "building") as BuildingItem[]).find(b => b.mine && !b.openings);
          const door = home ? frontDoorAt(home, mapped, unitsPerFoot) : null;
          const hasDoor = now.some(i => i.type === "target" && (i as TargetItem).kind === "door");
          if (home && door && !hasDoor) {
            const a = (home.rotation * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
            const local = buildingLocalPoints(home), cx = local.reduce((t, p) => t + p.x, 0) / local.length, cy = local.reduce((t, p) => t + p.y, 0) / local.length;
            const len = Math.hypot(door.x - cx, door.y - cy) || 1, out = { x: door.x + ((door.x - cx) / len) * 4 * unitsPerFoot, y: door.y + ((door.y - cy) / len) * 4 * unitsPerFoot };
            const spot = createItem("target", home.x + out.x * c - out.y * sn, home.y + out.x * sn + out.y * c, { unitsPerFoot, targetKind: "door", targetIndex: 0 }) as TargetItem;
            setItems(prev => [...prev, { ...spot, label: "Front door" }]);
            doorSaid = " Marked the front door, on the wall facing the street.";
          }
          if (gone.length && importTreesCars) {
            const left = measuredTrees.length + (found?.trees.length ?? 0) - gone.length;
            row("trees", { value: left.toLocaleString() });
            objectsText += ` Left out ${gone.length} "tree${gone.length === 1 ? "" : "s"}" standing on a road, a lot, a walk or in water, or at a street light.`;
          }
          setTimeout(() => saveHistory(), 30);
          const said = [c.roads && `${c.roads} road${c.roads === 1 ? "" : "s"}`, c.driveways && `${c.driveways} driveway${c.driveways === 1 ? "" : "s"}`, c.paths && `${c.paths} sidewalk${c.paths === 1 ? "" : "s"} or path${c.paths === 1 ? "" : "s"}`, c.parking && `${c.parking} parking lot${c.parking === 1 ? "" : "s"}`, c.water && `${c.water} water`, c.fences && `${c.fences} fence${c.fences === 1 ? "" : "s"} or hedge${c.fences === 1 ? "" : "s"}`, c.trees && `${c.trees} mapped tree${c.trees === 1 ? "" : "s"}`, c.lights && `${c.lights} street light${c.lights === 1 ? "" : "s"} or pole${c.lights === 1 ? "" : "s"}`].filter(Boolean) as string[];
          row("osm", mapped.length ? { state: "done", value: mapped.length.toLocaleString(), source: said.join(", ") + (osmFrom === "tiles" ? " (from the map tiles: no fences or trees)" : "") } : { state: "not-here", source: "nothing mapped here" });
          if (said.length) objectsText += ` Brought in ${said.join(", ")} from OpenStreetMap.`;
          // (what the photo itself showed: woods filled with trees, water)
          const seen = [photoWoods && `${photoWoods} stand${photoWoods === 1 ? "" : "s"} of trees (${photoWoodsTrees} trees)`, photoWater && `${photoWater} pond${photoWater === 1 ? "" : "s"}`].filter(Boolean);
          if (seen.length) objectsText += ` Saw ${seen.join(" and ")} on the photo${nature?.nir ? " (by its infrared)" : ""}.`;
          objectsText += doorSaid;
        }
      }

      const reliefFt = (result.max - result.min) * FEET_PER_METER;
      const reliefText = reliefFt < 1
        ? "Nearly flat (under 1 ft of change)."
        : `${Math.round(reliefFt)} ft of elevation change${exaggeration !== 1 ? ` (shown ${exaggeration}× taller)` : ""}.`;
      const details = `${reliefText}${imagerySource ? ` Imagery: ${imagerySource}.` : ""} Elevation: ${lidarGround ? `${lidar!.source} bare earth (about a yard apart)` : result.source}.${lidar ? ` Trees: measured from the air (${lidar.source}).` : ""}${partialImagery ? " Some map tiles were unavailable." : ""}`;
      const summary = `Site imported.${buildingText}${objectsText}`;
      setElevationStatus({ state: "done", message: `${summary} ${details}` });
      setSiteDetails(details);
      // Every row ticked, a moment on the filled-in map; then the plan, with a card of what came in
      saying = "All in";
      showProgress();
      await new Promise(r => window.setTimeout(r, 700));
      setShowElevationDialog(false);
      setImportProgress(null);
      setViewMode("plan");
      setSiteReady({
        name: (location.label || "Your site").split(",")[0].trim(),
        rows: rows.map(r => ({ ...r })),
        size: `${Math.round(realWidthFt).toLocaleString()} × ${Math.round(realHeightFt).toLocaleString()} ft · ${(realWidthFt * realHeightFt / 43560).toFixed(1)} acres`,
        said: summary
      });
      window.setTimeout(() => saveHistory(undefined, terrainHeightsRef.current), 400);
    } catch (err) {
      giveDem(null);
      giveOutlines([]);
      console.error("Failed to import site", err);
      setImportProgress(null);
      setImportArrived(null);
      setElevationStatus({ state: "error", message: err instanceof Error ? err.message : "Couldn't import the site." });
    }
  };

  // Terrain is stored per grid vertex, so changing the grid must resample it (or re-apply the DEM).
  const changeGridSize = (next: number) => {
    if (!Number.isFinite(next) || next <= 0 || next === gridSize) return;
    if (Object.keys(terrainHeights).length > 0) {
      const resampled: Record<string, number> = {};
      for (let x = 0; x <= canvasSize.width; x += next) {
        for (let z = 0; z <= canvasSize.height; z += next) {
          const h = getGridHeight(x, z);
          if (Math.abs(h) > 0.001) resampled[getVertexKey(x, z)] = h;
        }
      }
      setTerrainHeights(resampled);
      terrainHeightsRef.current = resampled;
    }
    setGridSize(next);
  };

  const clearTerrain = () => {
    setTerrainHeights({});
    terrainHeightsRef.current = {};
    setDemData(null);
    setDemPreview(null);
    setDemAlignMode(false);
    saveHistory(undefined, {});
  };

  const demAutoApplyTimerRef = useRef<number | null>(null);
  // Loading a project / undo / import set DEM state but already carry the right terrain (possibly
  // hand-sculpted). Suppress the auto re-apply briefly so it doesn't overwrite that terrain.
  const suppressDemApplyUntilRef = useRef(0);
  const suppressDemAutoApply = () => { suppressDemApplyUntilRef.current = Date.now() + 2000; };
  useEffect(() => {
    if (!demData || !demAutoApply) return;
    if (Date.now() < suppressDemApplyUntilRef.current) return;
    if (demAutoApplyTimerRef.current) {
      window.clearTimeout(demAutoApplyTimerRef.current);
    }
    demAutoApplyTimerRef.current = window.setTimeout(() => {
      applyDemToTerrain(demData, { save: false });
    }, 80);
    return () => {
      if (demAutoApplyTimerRef.current) {
        window.clearTimeout(demAutoApplyTimerRef.current);
        demAutoApplyTimerRef.current = null;
      }
    };
    // Re-apply only when the DEM settings themselves change (not on canvas/grid changes, which resample).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demData, demScale, demOffset, demNormalize, demTransform, demAutoApply]);

  // Refs
  const isTerrainModeRef = useRef(isTerrainMode);
  useEffect(() => { isTerrainModeRef.current = isTerrainMode; }, [isTerrainMode]);
  const terrainToolRef = useRef(terrainTool);
  const terrainBrushSizeRef = useRef(terrainBrushSize);
  const terrainBrushStrengthRef = useRef(terrainBrushStrength);
  const terrainBrushFalloffRef = useRef(terrainBrushFalloff);
  const terrainFlattenTargetRef = useRef(terrainFlattenTarget);
  const terrainFlattenSampleRef = useRef(terrainFlattenSample);
  const demDataRef = projectRef("demData");
  const demPreviewRef = useRef(demPreview);
  useEffect(() => { terrainToolRef.current = terrainTool; }, [terrainTool]);
  // Painting the ground: which material (1-based, lib/groundPaint) and how wide the brush is (ft)
  const [paintMaterial, setPaintMaterial] = useState(1);
  const paintMaterialRef = useRef(paintMaterial);
  useEffect(() => { paintMaterialRef.current = paintMaterial; }, [paintMaterial]);
  const [paintBrushFt, setPaintBrushFt] = useState(4);
  const paintBrushFtRef = useRef(paintBrushFt);
  const paintLastRef = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { paintBrushFtRef.current = paintBrushFt; }, [paintBrushFt]);
  useEffect(() => { terrainBrushSizeRef.current = terrainBrushSize; }, [terrainBrushSize]);
  useEffect(() => { terrainBrushStrengthRef.current = terrainBrushStrength; }, [terrainBrushStrength]);
  useEffect(() => { terrainBrushFalloffRef.current = terrainBrushFalloff; }, [terrainBrushFalloff]);
  useEffect(() => { terrainFlattenTargetRef.current = terrainFlattenTarget; }, [terrainFlattenTarget]);
  useEffect(() => { terrainFlattenSampleRef.current = terrainFlattenSample; }, [terrainFlattenSample]);
  useEffect(() => { demPreviewRef.current = demPreview; }, [demPreview]);
  const terrainHoverRef = useRef<{ pointX: number; pointZ: number } | null>(null);

  const demMiniRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const elementImageInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const demInputRef = useRef<HTMLInputElement>(null);

  const [vertexInsertMode, setVertexInsertMode] = useState(false);
  const [showCameraPreview, setShowCameraPreview] = useState(true);
  // Width of the floating camera view window (remembered per browser).
  const [previewWidth, setPreviewWidth] = useState(() => {
    try { return Number(localStorage.getItem("scp.cameraViewWidth")) || 420; } catch { return 420; }
  });
  useEffect(() => {
    try { localStorage.setItem("scp.cameraViewWidth", String(previewWidth)); } catch { /* ignore */ }
  }, [previewWidth]);
  // Steps the user finished (with "Next", or by downloading the report), remembered per browser.
  const [completedSteps, setCompletedSteps] = useState<WorkflowStepId[]>(() => {
    try { return JSON.parse(localStorage.getItem("scp.completedSteps") || "[]"); } catch { return []; }
  });
  useEffect(() => {
    try { localStorage.setItem("scp.completedSteps", JSON.stringify(completedSteps)); } catch { /* ignore */ }
  }, [completedSteps]);
  // Which workflow step's panel is showing (null = follow progress: the first unfinished step).
  const [activeStepChoice, setActiveStepChoice] = useState<WorkflowStepId | null>(null);
  // Where the imported site's imagery and elevation came from (shown on the Site step).
  const [siteDetails, setSiteDetails] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  // The Help guide: open (true), or open on a topic
  const [helpOpen, setHelpOpen] = useState<true | string | null>(null);
  // View preference: DORI coverage bands in the 2D cones (remembered per browser).
  const [showDoriZones, setShowDoriZones] = useState(() => {
    try { return localStorage.getItem("scp.showDori") !== "0"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem("scp.showDori", showDoriZones ? "1" : "0"); } catch { /* ignore */ }
  }, [showDoriZones]);

  // Export list - curated snapshots for client report
  const [exportList, setExportList] = useProjectField("exportList");
  const [exportNotice, setExportNotice] = useState<{
    id: number;
    message: string;
    tone: 'success' | 'error' | 'info';
    action?: { label: string; run: () => void };
  } | null>(null);
  const exportNoticeTimerRef = useRef<number | null>(null);

  // 3D Visualization Settings
  const [frustumSettings, setFrustumSettings] = useProjectField("frustumSettings");
  const [sceneBackgroundImg, setSceneBackgroundImg] = useProjectField("sceneBackgroundImg");
  const [backgroundMode, setBackgroundMode] = useProjectField("backgroundMode"); // 'flat' = image, 'panorama' = 360° equirectangular

  useEffect(() => {
    if (isApplyingHistoryRef.current) return;
    if (historyIndexRef.current < 0) return;
    if (historySettingsTimerRef.current) {
      window.clearTimeout(historySettingsTimerRef.current);
    }
    historySettingsTimerRef.current = window.setTimeout(() => {
      saveHistory();
    }, 200);
    return () => {
      if (historySettingsTimerRef.current) {
        window.clearTimeout(historySettingsTimerRef.current);
      }
    };
  }, [
    backgroundImg,
    bgSettings,
    canvasSize,
    gridSize,
    showGrid,
    snapToGrid,
    frustumSettings,
    sceneBackgroundImg,
    backgroundMode,
    buildingLabelDefaults,
    demScale,
    demOffset,
    demNormalize,
    demTransform,
    demOverlayOpacity,
    demAlignMode,
    demAlignTool
  ]);

  useEffect(() => {
    if (isApplyingHistoryRef.current) return;
    if (historyIndexRef.current < 0) return;
    if (interactingRef.current) return;
    if (itemsHistoryTimerRef.current) {
      window.clearTimeout(itemsHistoryTimerRef.current);
    }
    itemsHistoryTimerRef.current = window.setTimeout(() => {
      saveHistory();
    }, 200);
    return () => {
      if (itemsHistoryTimerRef.current) {
        window.clearTimeout(itemsHistoryTimerRef.current);
      }
    };
  }, [items, interacting]);

  // Environment background setup


  // Persistence - autosave to IndexedDB (no 5 MB localStorage limit, so satellite maps and report
  // pages survive a reload). Older localStorage saves are migrated on first load.
  const autosaveLoadedRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let data: any = null;
      try {
        data = await idbGet(AUTOSAVE_KEY);
      } catch (e) {
        console.warn("IndexedDB unavailable, falling back to localStorage", e);
      }
      if (!data) {
        try {
          const saved = localStorage.getItem('securityCameraPlannerData');
          if (saved) data = JSON.parse(saved);
        } catch (e) {
          console.error("Failed to load saved state", e);
        }
      }
      if (cancelled) return;
      if (data) {
        try {
          applyProjectData(data);
          if (data.demData && data.demData.values) {
            setDemData(data.demData);
            setDemPreview(buildDemPreview(data.demData));
          }
          resetHistory();
        } catch (e) {
          console.error("Failed to restore saved state", e);
        }
      }
      autosaveLoadedRef.current = true;
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autosaveLoadedRef.current) return;
    const timer = setTimeout(() => {
      const data = { ...buildProjectData(true), exportList, demData };
      idbSet(AUTOSAVE_KEY, data)
        .then(() => {
          // The old localStorage copy is now redundant (and could be stale).
          try { localStorage.removeItem('securityCameraPlannerData'); } catch { /* ignore */ }
        })
        .catch(err => {
          console.error("Autosave to IndexedDB failed; saving a smaller copy to localStorage", err);
          try {
            const { backgroundImg: _bg, sceneBackgroundImg: _scene, ...rest } = buildProjectData(true);
            localStorage.setItem('securityCameraPlannerData', JSON.stringify(rest));
          } catch (e2) {
            console.error("Still failed to save", e2);
          }
        });
    }, 800);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, planId, backgroundImg, bgSettings, canvasSize, exportList, projectName, frustumSettings, sceneBackgroundImg, backgroundMode, nvrLayout, terrainHeights, groundPaint, gridSize, showGrid, snapToGrid, siteLocation, siteBounds, planGeoRef, elevationOverlay, buildingLabelDefaults, demData, demScale, demOffset, demTransform]);

  // Ref for camera preview canvas
  const cameraPreviewRef = useRef<HTMLCanvasElement>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);

  const getBuildingPoints = (building: BuildingItem) =>
    building.points && building.points.length >= 3 ? building.points : rectanglePoints(building.width, building.height);

  const getBuildingLabelFont = (building: BuildingItem) => ({
    fontFamily: building.labelFontFamily ?? buildingLabelDefaults.fontFamily,
    fontSize: building.labelFontSize ?? buildingLabelDefaults.fontSize,
    fontWeight: building.labelFontWeight ?? buildingLabelDefaults.fontWeight
  });

  const rotatePoint = (point: { x: number; y: number }, angle: number) => {
    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
  };

  const toWorldPoint = (point: { x: number; y: number }, item: BaseItem) => {
    const rotated = rotatePoint(point, item.rotation);
    return { x: item.x + rotated.x, y: item.y + rotated.y };
  };

  const toLocalPoint = (point: { x: number; y: number }, item: BaseItem) => {
    const dx = point.x - item.x;
    const dy = point.y - item.y;
    return rotatePoint({ x: dx, y: dy }, -item.rotation);
  };

  const getBuildingById = (id?: string) => items.find(item => item.type === "building" && item.id === id) as BuildingItem | undefined;

  const getBuildingEdgePointsWorld = (building: BuildingItem) => {
    const points = getBuildingPoints(building);
    return points.map(point => toWorldPoint(point, building));
  };

  // On its wall (just outside it) when mounted on a building.
  const getCameraPlanPosition = (camera: CameraItem) => cameraPlanPosition(camera, items);

  // Type for building edge info
  type BuildingEdgeInfo = {
    buildingId: string;
    edgeIndex: number;
    edgeT: number;
    distance: number;
    point: { x: number; y: number };
    rotation: number;
    /** On a wall inside the outline (a porch's back wall) */
    at?: { x: number; y: number };
  };

  // Find nearest building edge from a point and calculate outward-facing rotation
  const findNearestBuildingEdge = (point: { x: number; y: number }, list: CanvasItem[] = items): BuildingEdgeInfo | null => nearestWall(point, list);


  // Places a new item for the active tool at a plan position (shared by the 2D plan and 3D view).
  // Sizes come from src/lib/items.ts in real feet, so objects are in proportion on any map.
  const placeNewItemAt = (type: ToolMode, x: number, y: number) => {
    const kind = ({ "add-camera": "camera", "add-building": "building", "add-tree": "tree", "add-parking": "parking", "add-label": "label", "add-target": "target", "add-recorder": "recorder", "add-paving": "paving", "add-fence": "paving" } as Partial<Record<ToolMode, NewItemKind>>)[type];
    if (!kind) return null;
    // One recorder per plan: placing it again moves it.
    const existingRecorder = kind === "recorder" ? itemsRef.current.find(i => i.type === "recorder") : undefined;
    if (existingRecorder) {
      setItems(prev => prev.map(i => (i.id === existingRecorder.id ? { ...i, x, y } : i)));
      setSelectedId(existingRecorder.id);
      setMode("select");
      return { ...existingRecorder, x, y };
    }
    const newItem = createItem(kind, x, y, {
      unitsPerFoot: planGeoRef?.unitsPerFoot ?? 1,
      cameraIndex: nextCameraIndex(itemsRef.current),
      targetIndex: itemsRef.current.filter(i => i.type === "target").length,
      treeSize: toolDefaults.treeSize,
      treeType: toolDefaults.treeType,
      vehicleType: toolDefaults.vehicleType,
      targetKind: toolDefaults.targetKind,
      pavingKind: type === "add-fence" ? "fence" : toolDefaults.pavingKind
    });

    if (newItem.type === "camera" && lastCameraSettingsRef.current) {
      Object.assign(newItem, applyCameraSettings(newItem as CameraItem, lastCameraSettingsRef.current, { height: false }));
    }
    // Under a porch, carport or open-sided building: on the wall at its back, or hung under its roof
    const under = newItem.type === "camera" ? cameraUnderRoof({ x, y }, items, planGeoRef?.unitsPerFoot ?? 1) : null;
    // Placed on (or right by) a street light or utility pole: up on the pole, at a camera's height on one
    const upfNow = planGeoRef?.unitsPerFoot ?? 1;
    const pole = newItem.type === "camera" ? (items.filter(i => i.type === "pole") as PoleItem[]).find(p => Math.hypot(p.x - x, p.y - y) < 4 * upfNow) : undefined;
    if (newItem.type === "camera" && pole) {
      const cam = newItem as CameraItem;
      Object.assign(cam, { x: pole.x, y: pole.y, mount: { type: "free" as const }, height: Math.max(8, Math.min(14, Math.round(pole.height / upfNow) - 2)) });
    } else if (newItem.type === "camera" && under) {
      const cam = newItem as CameraItem;
      Object.assign(cam, { x: under.x, y: under.y, rotation: under.rotation, mount: under.mount, height: under.heightFt });
      if ((cam.pitch ?? DEFAULT_CAMERA_PITCH) === DEFAULT_CAMERA_PITCH) cam.pitch = WALL_CAMERA_PITCH;
    } else if (newItem.type === "camera") {
      // Clicked on a building: mount on its nearest wall. Otherwise snap onto a wall only when placed
      // right next to it, so cameras land where the user clicked.
      const onBuilding = items.find(i => i.type === "building" && pointInPolygonXY({ x, y }, getBuildingEdgePointsWorld(i as BuildingItem)));
      const edge = findNearestBuildingEdge({ x, y }, onBuilding ? [onBuilding] : items);
      if (edge && (onBuilding || edge.distance < CAMERA_WALL_SNAP_FT)) {
        const cam = newItem as CameraItem;
        cam.x = edge.point.x;
        cam.y = edge.point.y;
        // Auto-rotate to face outward from building
        cam.rotation = edge.rotation;
        // At a face-friendly height on the wall, or the height of the mount the user last chose.
        const last = lastCameraSettingsRef.current;
        const buildingHeight = last?.mountPreset && last.mountHeight ? last.mountHeight : mountHeightForBuilding(getBuildingById(edge.buildingId));
        cam.mount = {
          type: "building",
          buildingId: edge.buildingId,
          edgeIndex: edge.edgeIndex,
          edgeT: edge.edgeT,
          at: edge.at,
          height: buildingHeight
        };
        cam.height = buildingHeight;
        // Under the eaves: tilted well down at the ground, unless the last camera's tilt is copied.
        if ((cam.pitch ?? DEFAULT_CAMERA_PITCH) === DEFAULT_CAMERA_PITCH) cam.pitch = WALL_CAMERA_PITCH;
      }
    }

    setItems(prev => [...prev, newItem]);
    setSelectedId(newItem.id);
    setMode("select");
    return newItem;
  };
  const placeNewItemAtRef = useRef(placeNewItemAt);
  placeNewItemAtRef.current = placeNewItemAt;
  const addImageElement = (src: string) => {
    const newItem: ImageItem = {
      id: generateId(),
      type: "image",
      x: 400,
      y: 300,
      rotation: 0,
      width: 150,
      height: 150,
      src,
      label: "Overlay",
      aspectRatioLocked: true
    };
    setItems([...items, newItem]);
    setSelectedId(newItem.id);
  };

  // The last camera setup the user made (lens, resolution, mount height...): new cameras start
  // like it, so placing a row of identical cameras doesn't mean setting each one up again.
  const lastCameraSettingsRef = useRef<CameraSettings | null>((() => {
    try { return JSON.parse(localStorage.getItem("scp.lastCamera") || "null"); } catch { return null; }
  })());
  const rememberCameraSettings = (cam: CameraItem) => {
    lastCameraSettingsRef.current = pickCameraSettings(cam);
    try { localStorage.setItem("scp.lastCamera", JSON.stringify(lastCameraSettingsRef.current)); } catch { /* ignore */ }
  };
  // Edits from the panels (chips, fields, sliders) become one undo step each, once they settle;
  // edits during a drag on the map are saved when the drag ends.
  const settleTimerRef = useRef(0);
  const updateItem = (id: string, updates: Partial<CanvasItem>) => {
    const current = itemsRef.current.find(i => i.id === id);
    if (current?.type === "camera" && touchesCameraSettings(updates)) rememberCameraSettings({ ...(current as CameraItem), ...(updates as Partial<CameraItem>) });
    if (!interactingRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        if (!interactingRef.current) saveHistory();
      }, 450);
    }
    setItems(prev => {
      const current = prev.find(i => i.id === id);
      if (!current) return prev;
      let patch: any = updates;
      // Keep a camera's vertical FOV in step with its horizontal FOV; a manual FOV change clears the lens preset.
      if (current.type === "camera" && ("hFov" in patch || "fov" in patch) && !("vFov" in patch)) {
        const cam = current as CameraItem;
        const h = patch.hFov ?? patch.fov;
        patch = { ...patch, vFov: vFovFromH(h, getCameraAspectValue(cam)), ...("lensPreset" in patch ? {} : { lensPreset: undefined }) };
      }
      // Rotating a building swings the cameras mounted on it by the same amount.
      const rotationDelta =
        current.type === "building" && typeof patch.rotation === "number" ? patch.rotation - current.rotation : 0;
      return prev.map(item => {
        if (item.id === id) return { ...item, ...patch } as CanvasItem;
        if (rotationDelta && item.type === "camera" && (item as CameraItem).mount?.type === "building" && (item as CameraItem).mount?.buildingId === id) {
          return { ...item, rotation: (((item.rotation + rotationDelta) % 360) + 360) % 360 };
        }
        return item;
      });
    });
  };

  // Mount height is stored on the mount (building or free); keep `height` in sync for older readers.
  const setCameraMountHeight = (camera: CameraItem, height: number) => {
    updateItem(camera.id, { height, mount: { ...(camera.mount ?? { type: "free" as const }), height } });
  };

  const updateCameraFov = (cameraId: string, hFov: number, vFov: number, aspect: number) => {
    updateItem(cameraId, { hFov, vFov, aspect, fov: hFov });
  };

  const updateBuildingSize = (id: string, width: number, height: number) => {
    const item = items.find(entry => entry.id === id);
    if (!item || item.type !== "building") return;
    const points = getBuildingPoints(item);
    const scaled = scalePointsToSize(points, width, height);
    updateItem(id, { width, height, points: scaled });
  };

  const handleAddBuildingVertex = (id: string) => {
    const item = items.find(entry => entry.id === id);
    if (!item || item.type !== "building") return;
    const next = insertVertexAtLongestEdge(getBuildingPoints(item));
    updateItem(id, { points: next });
  };

  const handleInsertBuildingVertexAtPoint = (id: string, point: { x: number; y: number }) => {
    const item = items.find(entry => entry.id === id);
    if (!item || item.type !== "building") return;
    const localPoint = toLocalPoint(point, item);
    const next = insertVertexAtNearestEdge(getBuildingPoints(item), localPoint);
    updateItem(id, { points: next });
  };

  const handleRemoveBuildingVertex = (id: string) => {
    const item = items.find(entry => entry.id === id);
    if (!item || item.type !== "building") return;
    const points = getBuildingPoints(item);
    if (points.length <= 3) return;
    updateItem(id, { points: points.slice(0, -1) });
  };

  const handleResetBuildingShape = (id: string) => {
    const item = items.find(entry => entry.id === id);
    if (!item || item.type !== "building") return;
    updateItem(id, { points: rectanglePoints(item.width, item.height) });
  };

  const updateImageSize = (id: string, newWidth?: number, newHeight?: number) => {
    const item = items.find(i => i.id === id) as ImageItem;
    if (!item || item.type !== "image") return;

    if (!item.aspectRatioLocked) {
      updateItem(id, {
        width: newWidth ?? item.width,
        height: newHeight ?? item.height
      });
      return;
    }

    const ratio = item.width / item.height;
    if (newWidth !== undefined) {
      updateItem(id, { width: newWidth, height: newWidth / ratio });
    } else if (newHeight !== undefined) {
      updateItem(id, { width: newHeight * ratio, height: newHeight });
    }
  };

  const deleteItem = (id: string) => {
    const removed = items.find(i => i.id === id);
    // A spot made from a building's door or driveway: remember it was removed, so it stays gone
    const link = removed?.type === "target" ? (removed as TargetItem).link : undefined;
    const nextItems = items
      .filter(i => i.id !== id)
      .map(i => (link && i.type === "building" && link.startsWith(`${i.id}:`) ? { ...i, protectSkip: [...((i as BuildingItem).protectSkip ?? []), link] } as CanvasItem : i));
    setItems(nextItems);
    setSelectedId(prev => (prev === id ? null : prev));
    saveHistory(nextItems);
    if (removed) {
      const name = (removed as any).label || (removed as any).text || getItemTypeLabel(removed.type);
      showExportNotice(`Deleted ${name}`, "info", { label: "Undo", run: handleUndo });
    }
  };

  // --- Plan library: starting or opening another plan keeps this one under "Recent plans" ---
  const refreshRecentPlans = () => {
    listPlans().then(setRecentPlans).catch(() => setRecentPlans([]));
  };
  // Keeps the open plan in the library; null when there is nothing in it worth keeping.
  const archiveCurrentPlan = async (): Promise<PlanMeta | null> => {
    if (items.length === 0 && !backgroundImg) return null;
    const meta: PlanMeta = {
      id: planId,
      name: projectName,
      updatedAt: Date.now(),
      cameras: items.filter(i => i.type === "camera").length,
      buildings: items.filter(i => i.type === "building").length
    };
    await storePlan(meta, { ...buildProjectData(true), exportList, demData });
    return meta;
  };
  const openRecentPlan = async (id: string) => {
    try {
      const data = await loadPlan(id);
      if (!data) {
        showExportNotice("That plan is no longer saved in this browser.", "error");
        refreshRecentPlans();
        return;
      }
      const kept = await archiveCurrentPlan();
      resetProject();
      applyProjectData(data);
      setPlanId(id);
      if (data.demData && data.demData.values) {
        setDemData(data.demData);
        setDemPreview(buildDemPreview(data.demData));
      }
      resetHistory();
      await removePlan(id);
      showExportNotice(`Opened "${data.projectName || "plan"}".${kept ? ` "${kept.name}" is under Open plan → Recent plans.` : ""}`, "success");
    } catch (err) {
      console.error("Couldn't open the plan", err);
      showExportNotice("Couldn't open that plan.", "error");
    }
    refreshRecentPlans();
  };
  // Toasts run their action later, after more renders: always use the latest version.
  const openRecentPlanRef = useRef(openRecentPlan);
  openRecentPlanRef.current = openRecentPlan;
  const deleteRecentPlan = async (id: string) => {
    const meta = recentPlans.find(p => p.id === id);
    try {
      const data = await loadPlan(id);
      await removePlan(id);
      if (meta && data) showExportNotice(`Deleted "${meta.name}".`, "info", { label: "Undo", run: () => { storePlan(meta, data).then(refreshRecentPlans).catch(() => undefined); } });
    } catch (err) {
      console.error("Couldn't delete the plan", err);
    }
    refreshRecentPlans();
  };
  const duplicatePlan = async () => {
    try {
      await archiveCurrentPlan();
    } catch (err) {
      console.error("Couldn't keep the original plan", err);
      showExportNotice("Couldn't keep a copy of the original, so nothing changed. Save it to a file first.", "error");
      return;
    }
    const name = `${projectName} copy`;
    setPlanId(generateId());
    setProjectName(name);
    showExportNotice(`Now editing "${name}". The original is under Open plan → Recent plans.`, "success");
    refreshRecentPlans();
  };

  const handleNewProject = async () => {
    let kept: PlanMeta | null;
    try {
      kept = await archiveCurrentPlan();
    } catch (err) {
      console.error("Couldn't keep the current plan", err);
      showExportNotice("Couldn't keep a copy of this plan, so it wasn't cleared. Save it to a file first.", "error");
      return;
    }
    resetProject();
    setPlanId(generateId());
    if (kept) {
      const keptId = kept.id;
      showExportNotice(`New plan started. "${kept.name}" is under Open plan → Recent plans.`, "success", { label: "Undo", run: () => openRecentPlanRef.current(keptId) }, 8000);
    }
    refreshRecentPlans();
  };

  const resetProject = () => {
    setItems([]);
    setSelectedId(null);
    setBackgroundImg(null);
    setCanvasSize(DEFAULT_CANVAS);
    setBgSettings({
      x: 0,
      y: 0,
      width: DEFAULT_CANVAS.width,
      height: DEFAULT_CANVAS.height,
      opacity: 0.5
    });
    setGridSize(20);
    setShowGrid(true);
    setSnapToGrid(true);
    setProjectName("Security Camera Plan");
    setExportList([]);
    setFrustumSettings({
      visible: true,
      opacity: 0.15,
      edgeOpacity: 0.6,
      useCameraColor: true,
      color: '#3b82f6',
      showAll: true,
      mode: 'volume'
    });
    setSceneBackgroundImg(null);
    setBackgroundMode('flat');
    setNvrLayout([]);
    setCompletedSteps([]);
    setPovCamId(null);
    setViewMode("plan");
    setMode("select");
    requestFit(null);
    setShowCameraPreview(true);
    setShowExportPanel(false);
    setClipboard(null);
    setIsTerrainMode(false);
    setTerrainTool("sculpt");
    setTerrainBrushSize(4);
    setTerrainBrushStrength(40);
    setTerrainBrushFalloff(2);
    setTerrainFlattenTarget(0);
    setTerrainFlattenSample(true);
    setDemData(null);
    setDemPreview(null);
    setDemScale(1);
    setDemOffset(0);
    setDemNormalize(true);
    setDemAlignMode(false);
    setDemTransform({ x: canvasSize.width / 2, y: canvasSize.height / 2, scale: 1, rotation: 0 });
    setDemOverlayOpacity(0.6);
    setDemAutoApply(true);
    setDemAlignTool("move");
    setDemTransformDrag(null);
    setMapMoveMode(false);
    setTerrainHeights({});
    setSiteLocation(null);
    setSiteDetails(null);
    setSiteBounds(null);
    setPlanGeoRef(null);
    setElevationQuery("");
    setElevationStatus({ state: "idle", message: "" });
    resetHistory();
    // A fresh start: back to the first step, nothing open on the right.
    setRightPanelMode("properties");
    setActiveStepChoice(null);
  };

  // --- Auto-trace a roof from the satellite map ---
  const roofImageCacheRef = useRef<{ src: string; data: ImageData } | null>(null);
  // Reads the live photo (refs, not render state), so it also works in the middle of an import.
  const getMapImageData = () => {
    const url = backgroundImgRef.current;
    const img = bgImageRef.current;
    if (!url || !img || !img.naturalWidth || img.src !== url) return null;
    if (roofImageCacheRef.current?.src === url) return roofImageCacheRef.current.data;
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    roofImageCacheRef.current = { src: url, data };
    return data;
  };

  // Finds the roof under a plan point on the photo: its outline (square corners: rectangles, Ls,
  // Ts...) in plan coordinates, or null.
  const findRoofOutline = async (pos: { x: number; y: number }, unitsPerFoot = planGeoRef?.unitsPerFoot ?? 1) => {
    const url = backgroundImgRef.current;
    // The photo may still be decoding right after it was added.
    if (url && bgImageRef.current?.src !== url) bgImageRef.current = await loadImageElement(url).catch(() => null);
    if (url && !bgImageRef.current?.naturalWidth) bgImageRef.current = await loadImageElement(url).catch(() => null);
    const data = getMapImageData();
    if (!data) return { error: "no-photo" as const };
    const bg = bgSettingsRef.current;
    const pxPerUnitX = data.width / bg.width;
    const pxPerUnitY = data.height / bg.height;
    const result = traceRoof(data, (pos.x - bg.x) * pxPerUnitX, (pos.y - bg.y) * pxPerUnitY, {
      maxRadius: 90 * unitsPerFoot * pxPerUnitX, // roofs up to ~180 ft across
      minPixels: 120 * unitsPerFoot * unitsPerFoot * pxPerUnitX * pxPerUnitY, // at least ~120 sq ft
      cellPx: 2.5 * unitsPerFoot * pxPerUnitX // follow the outline to about 2.5 ft
    });
    if (!result) return { error: "none" as const };
    const outline = (result.outline ?? result.corners).map(p => ({ x: bg.x + p.x / pxPerUnitX, y: bg.y + p.y / pxPerUnitY }));
    return { outline, rough: !result.outline && result.fill < 0.7 };
  };

  /**
   * The roof outline on the photo for a building from map data, when it clearly is the same
   * building (about the same size and place); null to keep the map data's outline.
   */
  const photoOutlineFor = async (b: BuildingItem, unitsPerFoot: number) => {
    const current = getBuildingEdgePointsWorld(b);
    const found = await findRoofOutline({ x: b.x, y: b.y }, unitsPerFoot);
    if ("error" in found) return null;
    const a0 = polygonArea(current);
    const a1 = polygonArea(found.outline);
    if (a1 < a0 * 0.55 || a1 > a0 * 1.8) return null;
    const c1 = found.outline.reduce((s, p) => ({ x: s.x + p.x / found.outline.length, y: s.y + p.y / found.outline.length }), { x: 0, y: 0 });
    if (Math.hypot(c1.x - b.x, c1.y - b.y) > Math.sqrt(a0) * 0.35) return null;
    if (!pointInPolygonXY({ x: b.x, y: b.y }, found.outline)) return null;
    return found.outline;
  };

  // A building item from a plan outline, centered on its bounding box.
  const buildingShapeFrom = (outline: { x: number; y: number }[]) => {
    const b = getPointsBounds(outline);
    const cx = b.minX + b.width / 2;
    const cy = b.minY + b.height / 2;
    return { x: cx, y: cy, rotation: 0, width: b.width, height: b.height, points: outline.map(p => ({ x: p.x - cx, y: p.y - cy })) };
  };

  // New outline for a building, keeping its rotation (cameras mounted on it would swing otherwise).
  const reshapeKeepingRotation = (b: BuildingItem, outline: { x: number; y: number }[]) => {
    const shape = buildingShapeFrom(outline);
    const points = outline.map(p => rotatePoint({ x: p.x - shape.x, y: p.y - shape.y }, -b.rotation));
    const lb = getPointsBounds(points);
    return { x: shape.x, y: shape.y, points, width: lb.width, height: lb.height };
  };

  const traceRoofAt = async (pos: { x: number; y: number }) => {
    const found = await findRoofOutline(pos);
    if ("error" in found) {
      showExportNotice(found.error === "no-photo"
        ? "Import your site (satellite map) first, then click a roof."
        : "Couldn't find a roof edge there. Try clicking the middle of a roof, or draw it with the Building tool.", found.error === "no-photo" ? "info" : "error");
      return;
    }
    const unitsPerFoot = planGeoRef?.unitsPerFoot ?? 1;
    const building: BuildingItem = {
      id: generateId(),
      type: "building",
      ...buildingShapeFrom(found.outline),
      wallHeight: Math.round(DEFAULT_BUILDING.wallHeight * unitsPerFoot),
      label: "Building",
      color: COLORS.building[0]
    };
    const nextItems = [...currentItemsRef.current, building];
    setItems(nextItems);
    saveHistory(nextItems);
    showExportNotice(
      found.rough
        ? "Traced a building — the shape may be rough; drag its corners to match the roof."
        : "Traced a building. Click more roofs, or press Esc when done.",
      "success"
    );
  };

  // Reshape a building (e.g. a rough outline from map data) to the roof seen on the photo.
  const fitBuildingToPhoto = async (id: string) => {
    const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
    if (!b) return;
    const outline = await photoOutlineFor(b, planGeoRef?.unitsPerFoot ?? 1);
    if (!outline) {
      showExportNotice("Couldn't make out this roof's outline on the photo. Drag its corners to match instead.", "error");
      return;
    }
    updateItem(id, reshapeKeepingRotation(b, outline));
    setTimeout(() => saveHistory(), 50);
    showExportNotice("Outline matched to the roof on the photo.", "success", { label: "Undo", run: handleUndo });
  };

  const showExportNotice = (
    message: string,
    tone: 'success' | 'error' | 'info' = 'success',
    action?: { label: string; run: () => void },
    duration = action ? 7000 : 5000
  ) => {
    setExportNotice({ id: Date.now(), message, tone, action });
    if (exportNoticeTimerRef.current) {
      window.clearTimeout(exportNoticeTimerRef.current);
    }
    exportNoticeTimerRef.current = window.setTimeout(() => setExportNotice(null), duration);
  };

  const loadImageElement = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

  // The printed plan: a clean top-down drawing of the whole site (see src/lib/planSvg.ts).
  const renderPlanToDataUrl = async (options?: {
    scale?: number;
    includeGrid?: boolean;
    backgroundColor?: string;
  }) => {
    const { includeGrid = true, backgroundColor = "#f8fafc" } = options || {};
    // At least ~2000 px across so the report stays sharp for small sites.
    const scale = Math.max(options?.scale ?? 2, 2000 / Math.max(1, canvasSize.width));
    const svg = planSvg({
      items,
      canvas: canvasSize,
      background: backgroundImg ? { url: backgroundImg, ...bgSettings } : null,
      shadeUrl: hasTerrain && elevationOverlay === "shaded" ? elevationShadeUrl : null,
      contours: hasTerrain && elevationOverlay !== "off" && contourPaths ? { minor: contourPaths.minor, major: contourPaths.major } : null,
      gridSize,
      showGrid: includeGrid && showGrid,
      targetStatus: Object.fromEntries(targetItems.map(t => [t.id, targetStatus(targetResults.get(t.id))])),
      dori: showDoriZones,
      showCones: frustumSettings.visible,
      unitsPerFoot: planGeoRef?.unitsPerFoot ?? 1
    });
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const img = await loadImageElement(url);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(canvasSize.width * scale);
      canvas.height = Math.round(canvasSize.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Failed to prepare export canvas.");
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  // --- Save / Load / Export ---

  const handleExportPng = async () => {
    const { scale, padding, includeGrid, includeLegend, includeTitle } = exportOptions;
    const timestamp = new Date().toLocaleString();
    const width = canvasSize.width;
    const height = canvasSize.height;
    const titleHeight = includeTitle ? 52 : 0;
    const legendHeight = includeLegend ? 90 : 0;
    const totalWidth = width + padding * 2;
    const totalHeight = height + padding * 2 + titleHeight + legendHeight;

    const canvas = document.createElement("canvas");
    canvas.width = totalWidth * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      showExportNotice("Failed to prepare export canvas.", "error");
      return;
    }
    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    if (includeTitle) {
      ctx.fillStyle = "#0f172a";
      ctx.font = "700 20px system-ui, sans-serif";
      ctx.fillText(projectName || "Security Camera Plan", padding, padding + 24);
      ctx.fillStyle = "#64748b";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText(`Exported ${timestamp}`, padding, padding + 44);
    }

    const contentX = padding;
    const contentY = padding + titleHeight;
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(contentX, contentY, width, height);

    let planImage: HTMLImageElement | null = null;
    try {
      const planDataUrl = await renderPlanToDataUrl({
        scale,
        includeGrid,
        backgroundColor: "#f8fafc"
      });
      planImage = await loadImageElement(planDataUrl);
    } catch (e) {
      console.error("Plan export failed", e);
      showExportNotice("Failed to render plan export.", "error");
      return;
    }

    if (planImage) {
      ctx.drawImage(planImage, contentX, contentY, width, height);
    }

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.strokeRect(contentX - 1, contentY - 1, width + 2, height + 2);

    if (includeLegend) {
      const legendY = contentY + height + 36;
      const legendItems = [
        { label: "Cameras", count: items.filter(item => item.type === "camera").length, color: COLORS.camera[0] },
        { label: "Buildings", count: items.filter(item => item.type === "building").length, color: COLORS.building[0] },
        { label: "Trees", count: items.filter(item => item.type === "tree").length, color: COLORS.tree[0] },
        { label: "Vehicles", count: items.filter(item => item.type === "parking").length, color: COLORS.parking[0] },
        { label: "Text", count: items.filter(item => item.type === "label").length, color: COLORS.label[0] }
      ];

      ctx.fillStyle = "#0f172a";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText("Legend", padding, legendY);

      legendItems.forEach((entry, index) => {
        const itemX = padding + index * 150;
        ctx.fillStyle = entry.color;
        ctx.fillRect(itemX, legendY + 12, 10, 10);
        ctx.fillStyle = "#475569";
        ctx.font = "11px system-ui, sans-serif";
        ctx.fillText(`${entry.label} (${entry.count})`, itemX + 16, legendY + 21);
      });
    }

    const pngUrl = canvas.toDataURL("image/png");
    const downloadLink = document.createElement("a");
    downloadLink.href = pngUrl;
    downloadLink.download = "security_plan.png";
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  // Add snapshot to export list
  const addToExportList = (type: 'plan' | '3d' | 'camera', label: string, dataUrl: string, cameraId?: string) => {
    const id = typeof crypto !== "undefined" && typeof (crypto as any).randomUUID === "function"
      ? (crypto as any).randomUUID()
      : generateId();
    setExportList(prev => [...prev, {
      id,
      type,
      label,
      dataUrl,
      cameraId
    }]);
    showExportNotice(`Added to Report: ${label}`);
  };

  // What a camera sees, drawn from the map's own 3D scene (same models, shadows and light), with
  // the name and time stamped on like a recorder would.
  const renderCameraViewToCanvas = (cam: CameraItem, width = 1280, night = false): HTMLCanvasElement => {
    const aspect = getCameraAspectValue(cam);
    const height = Math.max(Math.round(width / 3.6), Math.round(width / aspect));
    let canvas = viewRef.current?.renderCameraView(cam.id, width, height, night) ?? null;
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const blank = canvas.getContext("2d");
      if (blank) {
        blank.fillStyle = "#18181b";
        blank.fillRect(0, 0, width, height);
      }
    }
    const ctx = canvas.getContext("2d");
    if (ctx) stampCameraView(ctx, cam, width, height);
    return canvas;
  };

  // Recorder-style stamp: camera number and name top-left, date and time top-right.
  const stampCameraView = (ctx: CanvasRenderingContext2D, cam: CameraItem, width: number, height: number) => {
    const number = (items.filter(i => i.type === "camera") as CameraItem[]).findIndex(c => c.id === cam.id) + 1;
    const k = Math.max(0.5, Math.min(width, height * 1.78) / 1280);
    const size = Math.round(26 * k);
    const pad = Math.round(18 * k);
    const now = new Date();
    const two = (n: number) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}  ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
    ctx.save();
    ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textBaseline = "top";
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = Math.max(2, 4 * k);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`CAM ${number > 0 ? two(number) : "--"}  ${cam.label.toUpperCase()}`, pad, pad);
    ctx.textAlign = "right";
    ctx.fillText(stamp, width - pad, pad);
    ctx.restore();
  };

  const renderCameraViewToDataUrl = (cam: CameraItem, night = false): string => renderCameraViewToCanvas(cam, 1280, night).toDataURL('image/png');

  // Add current 2D plan to export list
  const addPlanToExportList = async () => {
    try {
      const dataUrl = await renderPlanToDataUrl({
        scale: 2,
        includeGrid: showGrid,
        backgroundColor: "#f8fafc"
      });
      addToExportList('plan', '2D Plan View', dataUrl);
    } catch (e) {
      console.error("Plan capture failed", e);
      showExportNotice("Failed to capture plan view.", "error");
    }
  };

  // Add current 3D view to export list
  const add3dToExportList = () => {
    const view = viewRef.current;
    if (!view) {
      showExportNotice("The map view is not ready yet.", "error");
      return;
    }
    try {
      addToExportList('3d', view.viewInfo().tiltDeg > 8 ? '3D Overview' : 'Map view', view.capture());
    } catch (e) {
      console.error("3D export failed", e);
      showExportNotice("Failed to capture 3D view.", "error");
    }
  };

  // Add camera view to export list
  const addCameraViewToExportList = (cam: CameraItem, night = false) => {
    try {
      const dataUrl = renderCameraViewToDataUrl(cam, night);
      addToExportList('camera', `Camera: ${cam.label}${night ? " (night)" : ""}`, dataUrl, cam.id);
    } catch (e) {
      console.error("Camera export failed", e);
      showExportNotice("Failed to capture camera view.", "error");
    }
  };

  // Export comprehensive report with all items in export list
  const handleExportReportPng = async () => {
    if (exportList.length === 0) {
      showExportNotice("Your report is empty. Add views first.", "info");
      return;
    }

    const scale = 2;
    const padding = 40;
    const imageWidth = 800;
    const imageHeight = 600;
    const cols = 2;
    const rows = Math.ceil(exportList.length / cols);

    const totalWidth = (imageWidth + padding) * cols + padding;
    const headerHeight = 120; // Increased to prevent text overlap
    const totalHeight = headerHeight + (imageHeight + padding + 30) * rows + padding;

    const canvas = document.createElement('canvas');
    canvas.width = totalWidth * scale;
    canvas.height = totalHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      showExportNotice("Failed to prepare report canvas.", "error");
      return;
    }

    ctx.scale(scale, scale);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    // Header
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(projectName || 'Security Camera Plan', padding, padding + 30);
    ctx.fillStyle = '#64748b';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Exported: ${new Date().toLocaleString()} | ${exportList.length} view(s)`, padding, padding + 55);

    // Draw each image
    const loadImage = (src: string): Promise<HTMLImageElement> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
    };

    for (let i = 0; i < exportList.length; i++) {
      const item = exportList[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padding + col * (imageWidth + padding);
      const y = headerHeight + row * (imageHeight + padding + 30);

      // Label
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(item.label, x, y + 20);

      // Image frame
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(x, y + 28, imageWidth, imageHeight);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + 28, imageWidth, imageHeight);

      try {
        const img = await loadImage(item.dataUrl);
        // Fit image proportionally
        const imgAspect = img.width / img.height;
        const boxAspect = imageWidth / imageHeight;
        let drawW, drawH, drawX, drawY;
        if (imgAspect > boxAspect) {
          drawW = imageWidth;
          drawH = imageWidth / imgAspect;
          drawX = x;
          drawY = y + 28 + (imageHeight - drawH) / 2;
        } else {
          drawH = imageHeight;
          drawW = imageHeight * imgAspect;
          drawX = x + (imageWidth - drawW) / 2;
          drawY = y + 28;
        }
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
      } catch (e) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '16px sans-serif';
        ctx.fillText('Failed to load image', x + 20, y + 100);
      }
    }

    // Download
    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `${(projectName || 'security_plan').replace(/\s+/g, '_')}_report.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Report data: cameras (numbered in plan order) and protected spots with their coverage.
  const buildReportCameras = (withViews: boolean): ReportCamera[] =>
    (items.filter(i => i.type === "camera") as CameraItem[]).map((cam, i) => {
      const dori = getDoriDistances(cam);
      const heightFt = cam.mount?.height ?? cam.height ?? DEFAULT_CAMERA_HEIGHT_FT;
      const hFov = getCameraHFov(cam);
      const pitch = cam.pitch ?? DEFAULT_CAMERA_PITCH;
      const vFov = cam.vFov ?? vFovFromH(hFov, getCameraAspectValue(cam));
      const ground = getGroundCoverage(heightFt, pitch, vFov);
      const building = cam.mount?.type === "building" && cam.mount.buildingId ? (getBuildingById(cam.mount.buildingId) as BuildingItem | undefined) : undefined;
      let viewImage: string | undefined, nightImage: string | undefined;
      if (withViews) {
        try {
          viewImage = renderCameraViewToDataUrl(cam);
          nightImage = renderCameraViewToDataUrl(cam, true);
        } catch (err) {
          console.error("Camera view failed", err);
        }
      }
      // For the install sheet: where it stands, what's in the middle of its picture, its mount,
      // cable and power, and what it sees that may be a neighbor's
      const upf = planGeoRef?.unitsPerFoot ?? 1;
      const at = getCameraPlanPosition(cam);
      const view = { x: at.x, y: at.y, rotation: cam.rotation, hFov };
      const resW = cam.resolutionWidth ?? DEFAULT_RESOLUTION_WIDTH;
      const middle = targetItems
        .map(t => ({ t, d: Math.hypot(t.x - at.x, t.y - at.y) / upf }))
        .filter(({ t, d }) => d <= dori[3].distance && inView({ ...view, hFov: Math.min(hFov, 30) }, t, Infinity))
        .sort((a, b) => a.d - b.d)[0];
      const groundFt = aimGroundFt(heightFt, pitch);
      const aim = middle ? `${middle.t.label}, about ${Math.round(middle.d)} ft away` : groundFt != null ? `the ground about ${Math.round(groundFt)} ft out to the ${compassFromRotation(cam.rotation)}` : `level, toward the ${compassFromRotation(cam.rotation)}`;
      const onPole = items.some(i => i.type === "pole" && Math.hypot(i.x - at.x, i.y - at.y) < 4 * upf);
      const privacy = cameraPrivacy(cam);
      return {
        number: i + 1,
        label: cam.label,
        color: cam.color,
        heightFt,
        mount: building ? `on ${building.label?.trim() || "building"}` : "free-standing",
        lensLabel: LENS_PRESETS.find(l => l.id === cam.lensPreset)?.label ?? `${Math.round(hFov)}°`,
        modelLabel: (() => { const m = findModel(cam.model); return m ? `${m.brand} ${m.name}` : undefined; })(),
        hFov,
        resolutionLabel: RESOLUTION_PRESETS.find(r => r.width === (cam.resolutionWidth ?? DEFAULT_RESOLUTION_WIDTH))?.label ?? `${cam.resolutionWidth}px`,
        tiltDeg: pitch,
        facing: compassFromRotation(cam.rotation),
        identifyFt: dori[0].distance,
        recognizeFt: dori[1].distance,
        detectFt: dori[3].distance,
        blindSpotFt: Number.isFinite(ground.near) ? ground.near : null,
        irRangeFt: cam.irRangeFt ?? DEFAULT_IR_RANGE_FT,
        notes: cam.description || "",
        covers: targetItems
          .filter(t => targetResults.get(t.id)?.best?.cameraId === cam.id)
          .map(t => `${t.label} (${LEVEL_LABEL[targetResults.get(t.id)!.best!.level]})`),
        viewImage,
        nightImage,
        bearingDeg: bearingDeg(cam.rotation),
        poeW: poeWatts(resW, cam.irRangeFt ?? DEFAULT_IR_RANGE_FT),
        aim,
        cableFt: cabling?.runs.find(r => r.number === i + 1)?.lengthFt,
        mountKind: building ? "wall" as const : onPole ? "pole" as const : "free" as const,
        privacy
      };
    });
  const buildReportSpots = (): ReportSpot[] => {
    const cams = items.filter(i => i.type === "camera") as CameraItem[];
    return targetItems.map(t => {
      const r = targetResults.get(t.id);
      const cam = r?.best ? cams.find(c => c.id === r.best!.cameraId) : undefined;
      return {
        label: t.label,
        kind: TARGET_KINDS[t.kind]?.label ?? t.kind,
        needs: GOAL_LABEL[t.goal],
        status: targetStatus(r),
        camera: cam ? `${cams.indexOf(cam) + 1}. ${cam.label}` : undefined,
        got: r?.best ? LEVEL_LABEL[r.best.level] : undefined,
        ...(cam ? (() => {
          const at = getCameraPlanPosition(cam), d = Math.hypot(t.x - at.x, t.y - at.y) / (planGeoRef?.unitsPerFoot ?? 1);
          return { distanceFt: d, pxPerFt: pxPerFt(cam.resolutionWidth ?? DEFAULT_RESOLUTION_WIDTH, getCameraHFov(cam), d) };
        })() : {}),
        reason: r && !r.best ? `Not covered: ${REASON_TEXT[r.reason ?? "outside-view"]}` : undefined
      };
    });
  };

  const handleDownloadCamerasCsv = () => {
    const blob = new Blob([camerasCsv(buildReportCameras(false))], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(projectName || "security_plan").replace(/[^\w-]+/g, "_")}_cameras.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportReportPdf = async () => {
    completeStep("report");
    // Open the window synchronously (inside the click) so popup blockers allow it.
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showExportNotice("Popups blocked. Allow popups to export PDF.", "error");
      return;
    }
    printWindow.document.write("<p style='font-family:system-ui;padding:40px;color:#334155'>Preparing your report…</p>");

    // The site plan always leads, every camera's view is shown with it, and views the user picked
    // ("Add to report") come as an extra section.
    let planImage: string | undefined;
    try {
      planImage = await renderPlanToDataUrl({ scale: 2, includeGrid: showGrid, backgroundColor: "#f8fafc" });
    } catch (err) {
      console.error("Plan capture failed", err);
    }
    const picked = exportList.map(v => ({ label: v.label, dataUrl: v.dataUrl }));
    const html = buildReportHtml(
      {
        title: projectName,
        site: siteLocation,
        preparedAt: new Date().toLocaleString(),
        planImage,
        pickedViews: picked,
        cameras: buildReportCameras(true),
        spots: buildReportSpots(),
        counts: { buildings: items.filter(i => i.type === "building").length },
        cabling: cabling ? { channels: cabling.summary.channels, totalFt: cabling.summary.totalFt, boxes: cabling.summary.boxes, runs: cabling.runs } : undefined,
        storage: (() => {
          const widths = (items.filter(i => i.type === "camera") as CameraItem[]).map(c => c.resolutionWidth ?? DEFAULT_RESOLUTION_WIDTH);
          if (!widths.length) return undefined;
          const e = estimateStorage(widths, recordDays, recordMode);
          return { days: recordDays, mode: recordMode, tb: e.tb, driveTb: e.driveTb };
        })()
      },
      { autoPrint: true }
    );
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Loads a saved project, replacing everything from the current one (anything the file
  // doesn't contain is reset rather than left over from the previous project).
  const applyProjectData = (projectData: any) => {
    suppressDemAutoApply();
    setItems(Array.isArray(projectData.items) ? migrateItems(projectData.items, projectData.planGeoRef?.unitsPerFoot ?? 1) : []);
    setSelectedId(null);
    setMode("select");
    setTerrainHeights(projectData.terrainHeights && typeof projectData.terrainHeights === "object" ? projectData.terrainHeights : {});
    setGroundPaint(projectData.groundPaint && typeof projectData.groundPaint === "object" ? projectData.groundPaint : {});
    setBackgroundImg(projectData.backgroundImg || null);
    setDemData(null);
    setDemPreview(null);
    setDemAlignMode(false);
    if (projectData.bgSettings) setBgSettings(projectData.bgSettings);
    if (projectData.canvasSize) setCanvasSize(projectData.canvasSize);
    if (typeof projectData.gridSize === "number") setGridSize(projectData.gridSize);
    if (typeof projectData.showGrid === "boolean") setShowGrid(projectData.showGrid);
    if (typeof projectData.snapToGrid === "boolean") setSnapToGrid(projectData.snapToGrid);
    if (projectData.projectName) setProjectName(projectData.projectName);
    setPlanId(typeof projectData.planId === "string" && projectData.planId ? projectData.planId : generateId());
    setExportList(Array.isArray(projectData.exportList) ? projectData.exportList : []);
    if (projectData.frustumSettings) setFrustumSettings(projectData.frustumSettings);
    setSceneBackgroundImg(projectData.sceneBackgroundImg || null);
    if (projectData.backgroundMode) setBackgroundMode(projectData.backgroundMode);
    if (projectData.nvrLayout) setNvrLayout(projectData.nvrLayout);
    if (projectData.buildingLabelDefaults) {
      setBuildingLabelDefaults({ ...DEFAULT_BUILDING_LABEL, ...projectData.buildingLabelDefaults });
    } else {
      setBuildingLabelDefaults(DEFAULT_BUILDING_LABEL);
    }
    setSiteLocation(projectData.siteLocation && typeof projectData.siteLocation.lat === "number" ? projectData.siteLocation : null);
    if (projectData.elevationOverlay) setElevationOverlay(projectData.elevationOverlay);
    setSiteBounds(projectData.siteBounds && typeof projectData.siteBounds.north === "number" ? projectData.siteBounds : null);
    setPlanGeoRef(projectData.planGeoRef && projectData.planGeoRef.bounds ? projectData.planGeoRef : null);
    if (projectData.demSettings) {
      const settings = projectData.demSettings;
      if (typeof settings.demScale === "number") setDemScale(settings.demScale);
      if (typeof settings.demOffset === "number") setDemOffset(settings.demOffset);
      if (typeof settings.demNormalize === "boolean") setDemNormalize(settings.demNormalize);
      if (settings.demTransform) setDemTransform(settings.demTransform);
      if (typeof settings.demOverlayOpacity === "number") setDemOverlayOpacity(settings.demOverlayOpacity);
      if (typeof settings.demAlignMode === "boolean") setDemAlignMode(settings.demAlignMode);
      if (settings.demAlignTool) setDemAlignTool(settings.demAlignTool);
    }
  };

  const buildProjectData = (includeTerrain = true, hasTerrain = false) => ({
    version: 2,
    planId,
    items,
    ...(includeTerrain
      ? { terrainHeights }
      : hasTerrain
        ? { terrainExternal: true, terrainCount: Object.keys(terrainHeights).length }
        : {}),
    ...(Object.keys(groundPaint).length ? { groundPaint } : {}),
    backgroundImg,
    bgSettings,
    canvasSize,
    gridSize,
    showGrid,
    snapToGrid,
    projectName,
    exportList,
    frustumSettings,
    sceneBackgroundImg,
    backgroundMode,
    nvrLayout,
    buildingLabelDefaults,
    siteLocation,
    siteBounds,
    planGeoRef,
    elevationOverlay,
    demMeta: demData
      ? {
        name: demData.name,
        width: demData.width,
        height: demData.height,
        min: demData.min,
        max: demData.max,
        noData: demData.noData ?? null
      }
      : null,
    demSettings: {
      demScale,
      demOffset,
      demNormalize,
      demTransform,
      demOverlayOpacity,
      demAlignMode,
      demAlignTool
    }
  });

  const handleSaveProject = async () => {
    const hasTerrain = Object.keys(terrainHeights).length > 0;

    try {
      const projectData = buildProjectData(false, hasTerrain);
      const zip = new JSZip();
      zip.file("project.json", JSON.stringify(projectData, null, 2));

      if (hasTerrain) {
        zip.file("terrain.json", JSON.stringify(terrainHeights));
      }

      const values = demData?.values;
      if (values) {
        const buffer = values.buffer.slice(values.byteOffset, values.byteOffset + values.byteLength);
        zip.file("dem.bin", new Uint8Array(buffer));
      }

      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(projectName || "security_plan").replace(/[^\w-]+/g, "_")}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to save zip project", err);
      alert("Failed to save project archive. Try again.");
    }
  };

  const handleLoadProject = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Detect zip by content ("PK" signature), not just the extension, so renamed files still open.
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    const isZip = file.name.toLowerCase().endsWith(".zip") || (head[0] === 0x50 && head[1] === 0x4b);
    if (isZip) {
      try {
        const zip = await JSZip.loadAsync(file);
        const projectEntry = zip.file("project.json");
        if (!projectEntry) throw new Error("project.json missing");
        const json = await projectEntry.async("string");
        const projectData = JSON.parse(json);
        applyProjectData(projectData);

        const terrainEntry = zip.file("terrain.json");
        if (terrainEntry) {
          const terrainJson = await terrainEntry.async("string");
          const terrain = JSON.parse(terrainJson);
          if (terrain) setTerrainHeights(terrain);
        }

        if (projectData.demMeta) {
          const demEntry = zip.file("dem.bin");
          if (demEntry) {
            const buffer = await demEntry.async("arraybuffer");
            const values = new Float32Array(buffer);
            const meta = projectData.demMeta;
            const dem: DemData = {
              name: meta.name || "dem.bin",
              width: meta.width,
              height: meta.height,
              min: meta.min,
              max: meta.max,
              noData: meta.noData ?? null,
              values
            };
            setDemData(dem);
            const preview = buildDemPreview(dem);
            setDemPreview(preview);
          } else {
            setDemData(null);
            setDemPreview(null);
          }
        } else {
          setDemData(null);
          setDemPreview(null);
        }
        resetHistory();
      } catch (err) {
        console.error("Failed to load zip project", err);
        alert("Invalid or corrupted project archive.");
      } finally {
        if (e.target) e.target.value = "";
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const json = event.target?.result as string;
        const projectData = JSON.parse(json);
        applyProjectData(projectData);
        resetHistory();
      } catch (err) {
        console.error("Failed to load project file", err);
        alert("Invalid project file.");
      } finally {
        if (e.target) e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  const handleBackgroundUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = event => setBackgroundImg(event.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleDemUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const { fromArrayBuffer } = await import("geotiff");
      const tiff = await fromArrayBuffer(buffer);
      const image = await tiff.getImage();
      let width = image.getWidth();
      let height = image.getHeight();
      const noData =
        (image as any).getGDALNoData?.() ??
        (image as any).getNoDataValue?.() ??
        null;
      // With a geo-referenced site, read only the part of the file covering the site (tiles can be huge).
      let geo = planGeoRef ? getGeoTiffCorners(image) : null;
      let readOptions: any = { samples: [0], interleave: true };
      if (geo && planGeoRef) {
        const fullW = width;
        const fullH = height;
        const [minX, minY, maxX, maxY] = geo.bbox;
        const b = planGeoRef.bounds;
        const siteCorners = [[b.west, b.north], [b.east, b.north], [b.east, b.south], [b.west, b.south]]
          .map(([lon, lat]) => proj4("+proj=longlat +datum=WGS84 +no_defs", geo!.projDef, [lon, lat]));
        const toPx = (x: number) => ((x - minX) / (maxX - minX)) * fullW;
        const toPy = (y: number) => ((maxY - y) / (maxY - minY)) * fullH;
        const pad = 2;
        const x0 = clamp(Math.floor(Math.min(...siteCorners.map(c => toPx(c[0])))) - pad, 0, fullW);
        const x1 = clamp(Math.ceil(Math.max(...siteCorners.map(c => toPx(c[0])))) + pad, 0, fullW);
        const y0 = clamp(Math.floor(Math.min(...siteCorners.map(c => toPy(c[1])))) - pad, 0, fullH);
        const y1 = clamp(Math.ceil(Math.max(...siteCorners.map(c => toPy(c[1])))) + pad, 0, fullH);
        if (x1 - x0 < 2 || y1 - y0 < 2) {
          alert("This elevation file doesn't cover your selected site. Download the tile that contains your property.");
          return;
        }
        // Cap at ~800px per side; geotiff resamples on read.
        const outScale = Math.min(1, 800 / Math.max(x1 - x0, y1 - y0));
        width = Math.max(2, Math.round((x1 - x0) * outScale));
        height = Math.max(2, Math.round((y1 - y0) * outScale));
        readOptions = { ...readOptions, window: [x0, y0, x1, y1], width, height, resampleMethod: "bilinear" };
        // Corners of the window that was read, for exact placement.
        const wx0 = minX + (x0 / fullW) * (maxX - minX);
        const wx1 = minX + (x1 / fullW) * (maxX - minX);
        const wy0 = maxY - (y0 / fullH) * (maxY - minY);
        const wy1 = maxY - (y1 / fullH) * (maxY - minY);
        const toLatLon = (x: number, y: number) => {
          const [lon, lat] = proj4(geo!.projDef, "+proj=longlat +datum=WGS84 +no_defs", [x, y]);
          return { lat, lon };
        };
        geo = { ...geo, corners: [toLatLon(wx0, wy0), toLatLon(wx1, wy0), toLatLon(wx1, wy1), toLatLon(wx0, wy1)] };
        // Make output pixels square on the plan (in lat/lon files they're ~cos(lat) narrower than tall).
        {
          const { bounds: gb, area: ga } = planGeoRef;
          const toPlan = (p: { lat: number; lon: number }) => ({
            x: ga.x + ((p.lon - gb.west) / (gb.east - gb.west)) * ga.width,
            y: ga.y + ((gb.north - p.lat) / (gb.north - gb.south)) * ga.height
          });
          const [pnw, pne, , psw] = geo.corners.map(toPlan);
          const planW = Math.hypot(pne.x - pnw.x, pne.y - pnw.y);
          const planH = Math.hypot(psw.x - pnw.x, psw.y - pnw.y);
          if (planW > 0 && planH > 0) {
            height = Math.max(2, Math.round(width * (planH / planW)));
            readOptions = { ...readOptions, height };
          }
        }
      } else if (width * height > 4096 * 4096) {
        alert("This elevation file is very large. Pick your site in Import Site first so only the needed part is loaded.");
        return;
      }
      const raster = await image.readRasters(readOptions);
      const values = Float32Array.from(raster as any);

      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (!Number.isFinite(v)) continue;
        if (noData !== null && noData !== undefined && v === noData) continue;
        if (v < min) min = v;
        if (v > max) max = v;
      }

      if (!Number.isFinite(min) || !Number.isFinite(max)) {
        alert("DEM file contained no valid elevation values.");
        return;
      }

      const data: DemData = {
        name: file.name,
        width,
        height,
        values,
        min,
        max,
        noData
      };

      setDemData(data);
      const preview = buildDemPreview(data);
      // If the site is geo-referenced and the file carries coordinates, place it exactly — no manual aligning.
      if (preview && planGeoRef && geo) {
        const { bounds, area, unitsPerFoot } = planGeoRef;
        const toPlan = (p: { lat: number; lon: number }) => ({
          x: area.x + ((p.lon - bounds.west) / (bounds.east - bounds.west)) * area.width,
          y: area.y + ((bounds.north - p.lat) / (bounds.north - bounds.south)) * area.height
        });
        const [nw, ne, se, sw] = geo.corners.map(toPlan);
        const transform = {
          x: (nw.x + ne.x + se.x + sw.x) / 4,
          y: (nw.y + ne.y + se.y + sw.y) / 4,
          scale: Math.hypot(ne.x - nw.x, ne.y - nw.y) / preview.width,
          rotation: (Math.atan2(ne.y - nw.y, ne.x - nw.x) * 180) / Math.PI
        };
        const scale = (geo.elevationInFeet ? 1 : FEET_PER_METER) * unitsPerFoot * elevationExaggeration;
        setDemPreview(preview);
        setDemTransform(transform);
        setDemScale(scale);
        setDemOffset(0);
        setDemNormalize(true);
        setDemAutoApply(true);
        setDemAlignMode(false);
        demDataRef.current = data;
        demPreviewRef.current = preview;
        demTransformRef.current = transform;
        demScaleRef.current = scale;
        demOffsetRef.current = 0;
        demNormalizeRef.current = true;
        applyDemToTerrain(data, { preview, transform, scale, offset: 0, normalize: true });
          return;
      }
      if (preview) {
        setDemPreview(preview);
        const baseW = backgroundImg ? bgSettings.width : canvasSize.width;
        const baseH = backgroundImg ? bgSettings.height : canvasSize.height;
        const scale = Math.min(baseW / preview.width, baseH / preview.height);
        const centerX = (backgroundImg ? bgSettings.x : 0) + baseW / 2;
        const centerY = (backgroundImg ? bgSettings.y : 0) + baseH / 2;
        const transform = { x: centerX, y: centerY, scale, rotation: 0 };
        setDemTransform(transform);
        demPreviewRef.current = preview;
        demTransformRef.current = transform;
        applyDemToTerrain(data, { preview, transform });
      }
      setDemAlignMode(true);
      setDemAlignTool("move");
      alert(planGeoRef
        ? "This file's coordinate system isn't recognized, so it was placed in the middle. Use DEM Align to line it up."
        : "Tip: pick your site in Import Site first (draw the rectangle), and elevation files will snap into place automatically. For now, use DEM Align to line it up.");
    } catch (err) {
      console.error("Failed to load DEM", err);
      alert("Failed to read DEM file. Make sure it's a valid GeoTIFF DEM.");
    } finally {
      if (e.target) e.target.value = "";
    }
  };

  const handleElementImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = event => addImageElement(event.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  // --- The map view (2D and 3D are one view; see src/viewport) ---
  const viewRef = useRef<SiteView | null>(null);

  const handleExportSnapshot = (dataUrl: string, fileName: string) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportCurrent3d = () => {
    const dataUrl = viewRef.current?.capture();
    if (dataUrl) handleExportSnapshot(dataUrl, "security_plan_3d.png");
  };

  // A copy offset from the original. Building-mounted cameras become free-standing so the copy
  // doesn't sit exactly on top of the original; names get a "copy" suffix.
  // Camera settings clipboard: make one camera's setup match another's in two keystrokes.
  const cameraSettingsClipRef = useRef<{ from: string; settings: CameraSettings } | null>(null);
  const copyCameraSettings = (cam: CameraItem) => {
    cameraSettingsClipRef.current = { from: cam.label, settings: pickCameraSettings(cam) };
    showExportNotice(`Copied ${cam.label}'s settings. Select another camera and paste them (Ctrl+Shift+V).`, "info");
  };
  const pasteCameraSettings = (cam: CameraItem) => {
    const clip = cameraSettingsClipRef.current;
    if (!clip) {
      showExportNotice("Copy a camera's settings first (Ctrl+Shift+C).", "info");
      return;
    }
    // An edit still settling gets its own undo step first.
    window.clearTimeout(settleTimerRef.current);
    saveHistory();
    const next = applyCameraSettings(cam, clip.settings);
    const nextItems = itemsRef.current.map(i => (i.id === cam.id ? next : i));
    setItems(nextItems);
    saveHistory(nextItems);
    showExportNotice(`${cam.label} now has ${clip.from}'s settings.`, "success", { label: "Undo", run: handleUndo });
  };

  const pastedCopy = (item: CanvasItem): CanvasItem => {
    const base = item.type === "camera" ? getCameraPlanPosition(item as CameraItem) : { x: item.x, y: item.y };
    const copy: any = { ...structuredClone(item), id: generateId(), x: base.x + 15, y: base.y + 15 };
    if (copy.type === "camera") {
      // On a wall: the copy goes further along the same wall. Otherwise it stands free nearby.
      const along = slideAlongWall(item as CameraItem, itemsRef.current, 10, planGeoRef?.unitsPerFoot ?? 1);
      copy.mount = along ?? { ...(copy.mount ?? {}), type: "free", buildingId: undefined };
      copy.label = /^Camera \d+$/.test(copy.label) ? `Camera ${nextCameraIndex(itemsRef.current) + 1}` : `${copy.label} copy`;
    }
    if (copy.type === "building") copy.importSource = undefined;
    return copy as CanvasItem;
  };

  // Choosing a placing tool clears the selection, so the right panel shows that tool (not the old item).
  // Drawing a porch or carport part works on the selected building, so that one keeps it.
  useEffect(() => {
    if (mode !== "select" && mode !== "add-open-part" && mode !== "add-opening" && mode !== "add-wing") setSelectedId(null);
  }, [mode]);
  // Selecting something shows it in the inspector (even if plan settings were open).
  useEffect(() => {
    if (selectedId) setRightPanelMode("properties");
  }, [selectedId]);

  // --- Plan view: zoom to fit / to the selection ---
  const itemPlanBounds = (item: CanvasItem): Bounds | null => {
    if (item.type === "building") return boundsOfPoints(getBuildingEdgePointsWorld(item as BuildingItem));
    if (item.type === "camera") {
      const p = getCameraPlanPosition(item as CameraItem);
      return { minX: p.x, minY: p.y, maxX: p.x, maxY: p.y };
    }
    if (item.type === "target" || item.type === "recorder") return { minX: item.x, minY: item.y, maxX: item.x, maxY: item.y };
    const r = item.type === "tree" ? (item as TreeItem).radius : Math.max((item as any).width ?? 0, (item as any).height ?? 0) / 2;
    return { minX: item.x - r, minY: item.y - r, maxX: item.x + r, maxY: item.y + r };
  };
  // Fit requests run after the map view has the latest plan (e.g. right after an import).
  const fitRequestRef = useRef<{ bounds: Bounds | null; minSpan?: number; margin?: number } | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  function requestFit(bounds: Bounds | null, opts: { minSpan?: number; margin?: number } = {}) {
    fitRequestRef.current = { bounds, ...opts };
    setFitSignal(s => s + 1);
  }
  useEffect(() => {
    const req = fitRequestRef.current;
    const view = viewRef.current;
    if (!req || !view) return;
    fitRequestRef.current = null;
    if (req.bounds) view.fitBounds(req.bounds, { minSpan: req.minSpan, margin: req.margin });
    else view.fitSite();
  }, [fitSignal]);
  const zoomToBounds = (b: Bounds | null, minSpanFt = 60) => {
    if (!b) return;
    viewRef.current?.fitBounds(b, { margin: 1.3, minSpan: minSpanFt * (planGeoRef?.unitsPerFoot ?? 1) });
  };
  const zoomToFit = () => viewRef.current?.fitSite();
  const zoomToSelection = () => {
    const item = selectedId ? items.find(i => i.id === selectedId) : null;
    if (item) zoomToBounds(itemPlanBounds(item), item.type === "camera" ? 80 : 50);
    else zoomToFit();
  };
  const zoomBy = (factor: number) => viewRef.current?.zoomBy(factor);
  // Picking something in a side list selects it and brings it into view (clear of the inspector).
  const selectFromList = (id: string) => {
    setSelectedId(id);
    setMode("select");
    if (viewMode === "nvr") return;
    window.requestAnimationFrame(() => viewRef.current?.reveal(id, 320));
  };

  // --- Actions on the selection (shared by the floating action bar and shortcuts) ---
  const duplicateSelected = () => {
    const item = selectedId ? items.find(i => i.id === selectedId) : null;
    if (!item || item.type === "recorder") return; // one recorder per plan
    const copy = pastedCopy(item);
    const nextItems = [...items, copy];
    setItems(nextItems);
    setSelectedId(copy.id);
    saveHistory(nextItems);
  };
  const rotateSelected = (deg: number) => {
    const item = selectedId ? items.find(i => i.id === selectedId) : null;
    if (!item) return;
    updateItem(item.id, { rotation: (((item.rotation + deg) % 360) + 360) % 360 });
    setTimeout(() => saveHistory(), 50);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      const mod = event.ctrlKey || event.metaKey; // Cmd on Mac
      // Go to: a camera, a spot, a building or a step by name
      if ((mod && event.key.toLowerCase() === "k") || (!mod && event.key === "/")) {
        event.preventDefault();
        setGoToOpen(true);
        return;
      }

      // Single-key tools (shown in the toolbar tooltips)
      if (!mod && !event.altKey) {
        const toolKeys: Record<string, ToolMode> = { v: "select", c: "add-camera", b: "add-building", r: "trace-building", t: "add-tree", p: "add-parking", w: "add-paving", e: "add-fence", l: "add-label", m: "add-target", d: "measure" };
        const tool = toolKeys[event.key.toLowerCase()];
        if (tool) {
          event.preventDefault();
          setMode(prev => (prev === tool && tool !== "select" ? "select" : tool));
          return;
        }
        if (event.key === "2") { setViewMode("plan"); return; }
        if (event.key === "3") { setViewMode("iso3d"); return; }
        if (event.key === "?") { event.preventDefault(); setShowShortcuts(true); return; }
        if (event.key === "0") { event.preventDefault(); zoomToFit(); return; }
        if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomBy(1.25); return; }
        if (event.key === "-") { event.preventDefault(); zoomBy(0.8); return; }
        if (event.key.toLowerCase() === "f") { event.preventDefault(); zoomToSelection(); return; }
        if (event.key.toLowerCase() === "n") { event.preventDefault(); viewRef.current?.resetNorth(); return; }
        // (Q turns the view one way, Shift+Q the other: E is the Fence tool)
        if (event.key.toLowerCase() === "q") { event.preventDefault(); viewRef.current?.rotateBy(event.shiftKey ? 22.5 : -22.5); return; }
        // Nudge the selection with the arrow keys (Shift = 10 ft)
        if (selectedId && event.key.startsWith("Arrow")) {
          const item = items.find(i => i.id === selectedId);
          if (item && !item.locked && !(item.type === "camera" && (item as CameraItem).mount?.type === "building")) {
            event.preventDefault();
            const step = event.shiftKey ? 10 : 1;
            const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
            const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
            const nextItems = items.map(i => (i.id === selectedId ? { ...i, x: i.x + dx, y: i.y + dy } : i));
            setItems(nextItems);
            saveHistory(nextItems);
            return;
          }
        }
      }


      if ((event.key === "Delete" || event.key === "Backspace") && selectedId && items.find(i => i.id === selectedId)?.locked && selectedOpening?.id !== selectedId) {
        event.preventDefault();
        showExportNotice("It's locked in place: unlock it first (the lock on its bar, or right-click)", "info");
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
        event.preventDefault();
        // A window or door picked on the selected building: just that one goes
        if (selectedOpening?.id === selectedId) {
          removeOpening(selectedId, selectedOpening.index);
          return;
        }
        deleteItem(selectedId);
        setTimeout(() => saveHistory(), 50);
      }

      // Undo / Redo
      if (mod) {
        const key = event.key.toLowerCase();
        if (key === "z") {
          event.preventDefault();
          if (event.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
        }
        if (key === "y") {
          event.preventDefault();
          handleRedo();
        }
        if (key === "s") {
          event.preventDefault();
          handleSaveProject();
        }
        if (key === "g") {
          event.preventDefault();
          setShowGrid(prev => !prev);
        }

        // Duplicate (Ctrl/Cmd+D)
        if (key === "d" && selectedId) {
          event.preventDefault();
          duplicateSelected();
        }

        // Copy / paste a camera's settings onto another camera (Ctrl+Shift+C / Ctrl+Shift+V)
        if (event.shiftKey && (key === "c" || key === "v")) {
          const cam = items.find(i => i.id === selectedId && i.type === "camera") as CameraItem | undefined;
          if (cam) {
            event.preventDefault();
            if (key === "c") copyCameraSettings(cam);
            else pasteCameraSettings(cam);
          }
          return;
        }

        // Copy (Ctrl+C): a picked window or door, or the selected item
        if (key === "c") {
          if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
          const sel = items.find(i => i.id === selectedId);
          const o = sel?.type === "building" && selectedOpening?.id === sel.id ? openingsOf(sel as BuildingItem)[selectedOpening.index] : undefined;
          if (sel && o) {
            copyHousePart({ kind: "opening", o, from: sel.id });
            event.preventDefault();
          } else if (sel) {
            setClipboard(sel);
            houseClipRef.current = null;
            event.preventDefault();
          }
        }

        // Paste (Ctrl+V): a copied window, door or porch onto the selected house, else a copied item
        if (key === "v") {
          if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
          const sel = items.find(i => i.id === selectedId);
          if (houseClipRef.current) {
            event.preventDefault();
            if (sel?.type === "building") pasteHousePart(sel.id);
            else showExportNotice(`Select a house to paste the ${clipLabel(houseClipRef.current)} onto (or right-click a wall)`, "info");
            return;
          }
          const cb = clipboardRef.current;
          if (cb) {
            const newItem = pastedCopy(cb);
            setItems(prev => [...prev, newItem]);
            setSelectedId(newItem.id);
            setTimeout(() => saveHistory(), 50);
            event.preventDefault();
          }
        }
      }

      if (event.key === "Escape") {
        // Esc while aiming only cancels the aim (the camera stays selected).
        if (aimingCameraId) {
          setAimingCameraId(null);
          return;
        }
        // Esc while drawing a porch or carport part only stops drawing (the building stays selected).
        if (mode === "add-open-part" || mode === "add-opening" || mode === "add-wing") {
          setMode("select");
          return;
        }
        // Esc steps back one level: a picked window or door first (the house stays selected)
        if (selectedOpening) {
          setSelectedOpening(null);
          return;
        }
        setSelectedId(null);
        setMode("select");
        setVertexInsertMode(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items, selectedId, handleSaveProject, viewMode, aimingCameraId, mode, selectedOpening]);


  // Refs to track current items and mode in 3D event handlers
  const itemsRef = projectRef("items");
  const modeRef = useRef(mode);
  const selectedIdRef = useRef(selectedId);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);


  useEffect(() => {
    if (viewMode === "nvr") {
      setVertexInsertMode(false);
    }
  }, [viewMode]);

  // Preload background image for camera preview
  useEffect(() => {
    if (backgroundImg) {
      const img = new Image();
      img.src = backgroundImg;
      img.onload = () => {
        bgImageRef.current = img;
      };
    } else {
      bgImageRef.current = null;
    }
  }, [backgroundImg]);

  // Camera view preview: what the selected camera sees, rendered with the same shared renderer
  // as snapshots and the Monitor Wall (so all three match), throttled to one render per frame.
  useEffect(() => {
    if (!showCameraPreview || !cameraPreviewRef.current || !selectedId) return;
    const selectedItem = items.find(i => i.id === selectedId);
    const cam = selectedItem?.type === "camera" ? (selectedItem as CameraItem) : null;
    if (!cam) return;
    // While dragging, redraw at most every 150 ms (the scene is rebuilt for each render).
    const wait = interactingRef.current ? Math.max(0, 60 - (performance.now() - lastPreviewRef.current)) : 0;
    let frame = 0;
    const timer = window.setTimeout(() => {
      frame = window.requestAnimationFrame(() => {
        lastPreviewRef.current = performance.now();
        const canvas = cameraPreviewRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        try {
          const view = renderCameraViewToCanvas(cam, Math.max(320, canvas.width));
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(view, 0, 0, canvas.width, canvas.height);
        } catch (err) {
          console.error("Camera preview failed", err);
        }
      });
    }, wait);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, items, showCameraPreview, bgSettings, canvasSize, sceneBackgroundImg, terrainHeights, gridSize, backgroundImg, interacting, roofPhoto, previewWidth]);
  const lastPreviewRef = useRef(0);



  // --- Event Handlers ---

  const getSvgMousePosFor = (
    svgEl: SVGSVGElement | null,
    e: React.MouseEvent,
    pan = { x: 0, y: 0 },
    scale = 1
  ) => {
    if (!svgEl) return { x: 0, y: 0 };
    const CTM = svgEl.getScreenCTM();
    if (!CTM) return { x: 0, y: 0 };
    const rawX = (e.clientX - CTM.e) / CTM.a;
    const rawY = (e.clientY - CTM.f) / CTM.d;
    return {
      x: (rawX - pan.x) / scale,
      y: (rawY - pan.y) / scale
    };
  };

  const getMiniSvgMousePos = (e: React.MouseEvent) =>
    getSvgMousePosFor(demMiniRef.current, e);

  const updateDemTransformDrag = (pos: { x: number; y: number }, snapRotation?: boolean) => {
    if (!demTransformDrag || !demPreview) return false;
    const start = demTransformDrag.startTransform;
    const dx = pos.x - demTransformDrag.startMouse.x;
    const dy = pos.y - demTransformDrag.startMouse.y;

    if (demTransformDrag.mode === "move") {
      setDemTransform({ ...start, x: start.x + dx, y: start.y + dy });
    } else if (demTransformDrag.mode === "scale") {
      const startDist = Math.hypot(demTransformDrag.startMouse.x - start.x, demTransformDrag.startMouse.y - start.y) || 1;
      const nextDist = Math.hypot(pos.x - start.x, pos.y - start.y);
      const nextScale = clamp(start.scale * (nextDist / startDist), 0.1, 50);
      setDemTransform({ ...start, scale: nextScale });
    } else if (demTransformDrag.mode === "rotate") {
      const startAngle = Math.atan2(demTransformDrag.startMouse.y - start.y, demTransformDrag.startMouse.x - start.x);
      const nextAngle = Math.atan2(pos.y - start.y, pos.x - start.x);
      const delta = ((nextAngle - startAngle) * 180) / Math.PI;
      const nextRotation = start.rotation + delta;
      const snapped = snapRotation ? Math.round(nextRotation / 5) * 5 : nextRotation;
      setDemTransform({ ...start, rotation: snapped });
    }
    return true;
  };


  const endDemTransformDrag = () => {
    if (demTransformDrag) {
      if (demAutoApply) {
        saveHistory(undefined, terrainHeightsRef.current);
      }
      setDemTransformDrag(null);
    }
  };

  const handleDemMiniMouseMove = (e: React.MouseEvent) => {
    if (updateDemTransformDrag(getMiniSvgMousePos(e), e.shiftKey)) return;
  };

  const handleDemMiniMouseUp = () => {
    endDemTransformDrag();
  };


  // Initial history save & setup
  useEffect(() => {
    THREE.Cache.enabled = true;
    // Seed after the autosaved project (loaded in an earlier mount effect) has rendered,
    // so the first Undo doesn't jump back to an empty canvas.
    resetHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Bottom-center tool dock over the map (2D and 3D): the placing tools, terrain, undo/redo.
  const renderToolDock = () => {
    // (GlideLine's tool bar: each tool's icon with its name under it and its key, in groups: what
    // cameras are for, what's in their way, and notes; then the ground, then undo)
    const tools: { mode: ToolMode; icon: React.ComponentType<{ className?: string }>; label: string; short: string; key: string; group: number }[] = [
      { mode: "select", icon: Move, label: "Select and move", short: "Select", key: "V", group: 0 },
      { mode: "add-camera", icon: Camera, label: "Add camera", short: "Camera", key: "C", group: 1 },
      { mode: "add-target", icon: Target, label: "Mark a spot to protect", short: "Spot", key: "M", group: 1 },
      { mode: "trace-building", icon: WandSparkles, label: "Trace a roof from the map", short: "Trace", key: "R", group: 2 },
      { mode: "add-building", icon: Square, label: "Add building", short: "Building", key: "B", group: 2 },
      { mode: "add-tree", icon: Trees, label: "Add tree", short: "Tree", key: "T", group: 2 },
      { mode: "add-parking", icon: Car, label: "Add vehicle", short: "Vehicle", key: "P", group: 2 },
      { mode: "add-paving", icon: Route, label: "Add a driveway, walkway or patio", short: "Paving", key: "W", group: 2 },
      { mode: "add-fence", icon: FenceIcon, label: "Add a fence or wall", short: "Fence", key: "E", group: 2 },
      { mode: "add-label", icon: Type, label: "Add text", short: "Text", key: "L", group: 3 },
      { mode: "measure", icon: Ruler, label: "Measure a distance", short: "Measure", key: "D", group: 3 }
    ];
    // (a phone, or a map with too little room beside the panels: icons only, to fit)
    const freeW = windowW - 20 - (sidebarOpen ? 362 : 0) - (inspectorVisible ? 330 : 0);
    const iconsOnly = narrow || freeW < 940;
    const btn = (on: boolean) => iconsOnly
      ? `relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${on ? "bg-emerald-500 text-zinc-950" : "text-slate-300 hover:text-white hover:bg-white/10"}`
      : `relative min-w-[52px] h-[50px] px-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors ${on ? "bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20" : "text-slate-300 hover:text-white hover:bg-white/10"}`;
    const name = (short: string, key?: string) => iconsOnly
      ? (key ? <span className="absolute bottom-0.5 right-1 text-[8px] font-bold opacity-50">{key}</span> : null)
      : <span className="text-[10.5px] font-semibold leading-none whitespace-nowrap">{short}{key && <sub className="ml-0.5 text-[8px] font-bold opacity-60">{key}</sub>}</span>;
    const sep = <span className="w-px h-7 bg-white/10 mx-1 shrink-0" />;
    return (
      <div role="toolbar" aria-label="Tools" className="absolute -translate-x-1/2 z-40 flex items-center gap-0.5 rounded-2xl ring-1 ring-white/10 bg-zinc-900/95 p-1.5 shadow-2xl backdrop-blur max-w-[calc(100%-16px)] overflow-x-auto" style={{ bottom: narrow ? sheetPx + 8 : 16, left: !narrow && inspectorVisible ? "calc(50% - 165px)" : "50%" }}>
        {tools.map((t, i) => (
          <React.Fragment key={t.mode}>
            {i > 0 && tools[i - 1].group !== t.group && sep}
            <button
              onClick={() => { setIsTerrainMode(false); setMode(mode === t.mode && t.mode !== "select" ? "select" : t.mode); }}
              title={`${t.label} (${t.key})`}
              aria-label={t.label}
              aria-pressed={mode === t.mode && !isTerrainMode}
              className={btn(mode === t.mode && !isTerrainMode)}
            >
              <t.icon className="w-5 h-5" />
              {name(t.short, t.key)}
            </button>
          </React.Fragment>
        ))}
        {sep}
        <button
          onClick={() => { setMode("select"); setIsTerrainMode(v => !v); }}
          title="Shape the terrain"
          aria-label="Terrain"
          aria-pressed={isTerrainMode}
          className={btn(isTerrainMode)}
        >
          <Mountain className="w-5 h-5" />
          {name("Ground")}
        </button>
        {sep}
        <button onClick={handleUndo} disabled={!canUndo} className={`${btn(false)} disabled:opacity-30`} title="Undo (Ctrl/⌘+Z)" aria-label="Undo">
          <Undo className="w-5 h-5" />
          {name("Undo")}
        </button>
        <button onClick={handleRedo} disabled={!canRedo} className={`${btn(false)} disabled:opacity-30`} title="Redo (Ctrl/⌘+Shift+Z)" aria-label="Redo">
          <Redo className="w-5 h-5" />
          {name("Redo")}
        </button>
      </div>
    );
  };


  // --- Render Helpers ---

  // Building inspector order: the everyday settings first, the rest folded under "More options".
  // (Other item types keep their natural order.)
  const inspectorOrder = (slot: "name" | "main" | "size" | "color" | "toggle" | "advanced") => {
    if (selectedItem?.type !== "building") return "";
    const order = { name: "order-1", main: "order-2", size: "order-3", color: "order-4", toggle: "order-5", advanced: "order-6" }[slot];
    return slot === "advanced" && !showMoreOptions ? `${order} hidden` : order;
  };

  const selectedItem = items.find(i => i.id === selectedId);
  const selectedCamera = selectedItem?.type === "camera" ? (selectedItem as CameraItem) : null;

  // --- Coverage: which protected spots are seen, and where nothing is ---
  const coverageModel = useMemo(() => {
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const cameras: CoverageCamera[] = (items.filter(i => i.type === "camera") as CameraItem[]).map(cam => {
      const pos = getCameraPlanPosition(cam);
      const hFov = getCameraHFov(cam);
      return {
        id: cam.id,
        x: pos.x,
        y: pos.y,
        rotation: cam.rotation,
        hFov,
        vFov: cam.vFov ?? vFovFromH(hFov, getCameraAspectValue(cam)),
        pitch: cam.pitch ?? DEFAULT_CAMERA_PITCH,
        heightFt: (cam.mount?.height ?? cam.height ?? DEFAULT_CAMERA_HEIGHT_FT),
        range: nightCoverage ? Math.min(cam.range, (cam.irRangeFt ?? DEFAULT_IR_RANGE_FT) * upf) : cam.range,
        camera: cam
      };
    });
    const obstacles: Obstacle[] = [];
    items.forEach(item => {
      if (item.type === "building") {
        const b = item as BuildingItem;
        // Porch and carport roofs: clear under them, not through them
        obstacles.push(...roofObstacles(b, upf));
        // A carport or pavilion (roof on posts): no walls, people under it are in the clear
        if (b.openSides) return;
        obstacles.push({ kind: "building", id: b.id, points: getBuildingEdgePointsWorld(b), heightFt: (b.wallHeight ?? DEFAULT_BUILDING.wallHeight) / upf, ...(b.openParts?.length ? { walls: buildingWallSegments(b) } : {}) });
      } else if (item.type === "tree") {
        const t = item as TreeItem;
        const h = (t.height ?? 30) / upf;
        obstacles.push({ kind: "tree", id: t.id, x: t.x, y: t.y, radius: t.radius * (t.width ?? 1), bottomFt: h * 0.3, topFt: h });
      } else if (item.type === "paving" && (item as PavingItem).kind === "fence") {
        // A privacy fence or a wall blocks below its top; rails and chain link don't
        const f = fenceBlocker(item as PavingItem);
        if (f) obstacles.push(f);
      }
    });
    return { cameras, obstacles, upf };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, planGeoRef, nightCoverage]);

  // "Suggest cameras": add wall/pole cameras that cover the spots that aren't covered yet.
  const handleSuggestCameras = () => {
    const upf = coverageModel.upf;
    const own = (items.filter(i => i.type === "building") as BuildingItem[]).filter(b => isOwnBuilding(b));
    if (own.length === 0 && items.some(i => i.type === "building")) {
      showExportNotice("Tick which buildings are part of your camera plan first (under \"Buildings in my camera plan\"), so cameras go on them.", "info", { label: "Show buildings", run: () => handleWorkflowStep("buildings") });
      return;
    }
    // Every spot worth trying: the walls at the eaves, and under porch and carport roofs
    const buildings = own.map(b => ({
      id: b.id,
      points: getBuildingEdgePointsWorld(b),
      heightFt: (b.wallHeight ?? DEFAULT_BUILDING.wallHeight) / upf,
      mountHeightFt: mountHeightForBuilding(b),
      mounts: mountCandidates(b, upf, 8, DEFAULT_CAMERA_HEIGHT_FT, mountHeightForBuilding(b))
    }));
    const suggestions = suggestCameras({
      targets: targetItems.map(t => ({ id: t.id, x: t.x, y: t.y, goal: t.goal })),
      buildings,
      obstacles: coverageModel.obstacles,
      existing: coverageModel.cameras,
      unitsPerFoot: upf
    });
    if (suggestions.length === 0) {
      showExportNotice("Couldn't find a camera spot for the rest. Try a pole camera closer to them, or lower the detail needed.", "info");
      return;
    }
    const startIndex = nextCameraIndex(items);
    const added = suggestions.map((sug, i) => {
      const base = createItem("camera", sug.x, sug.y, { unitsPerFoot: upf, cameraIndex: startIndex + i }) as CameraItem;
      const covers = targetItems.filter(t => sug.covers.includes(t.id)).map(t => t.label);
      return {
        ...base,
        rotation: sug.rotation,
        pitch: sug.pitch,
        hFov: sug.hFov,
        fov: sug.hFov,
        vFov: vFovFromH(sug.hFov, 16 / 9),
        lensPreset: sug.lensId,
        resolutionWidth: sug.resolutionWidth,
        range: sug.range,
        height: sug.heightFt,
        mount: sug.mount
          ? { type: "building" as const, buildingId: sug.mount.buildingId, edgeIndex: sug.mount.edgeIndex, edgeT: sug.mount.edgeT, ...(sug.mount.at ? { at: sug.mount.at } : {}), height: sug.heightFt }
          : { type: "free" as const, edgeT: 0.5, height: sug.heightFt },
        description: `Suggested to cover ${covers.join(", ")}`
      } as CameraItem;
    });
    const nextItems = [...items, ...added];
    setItems(nextItems);
    saveHistory(nextItems);
    setSelectedId(null);
    showExportNotice(`Added ${added.length} camera${added.length === 1 ? "" : "s"}. Adjust them as you like.`, "success", { label: "Undo", run: handleUndo });
  };
  const targetItems = items.filter(i => i.type === "target") as TargetItem[];
  // Each camera's cable run back to the recorder (once it is placed).
  const cabling = useMemo(() => {
    const rec = items.find(i => i.type === "recorder");
    const cams = items.filter(i => i.type === "camera") as CameraItem[];
    if (!rec || !cams.length) return null;
    const runs = cableRuns(
      cams.map((c, i) => ({ ...cameraPlanPosition(c, items), id: c.id, number: i + 1, label: c.label, heightFt: c.mount?.height ?? c.height ?? DEFAULT_CAMERA_HEIGHT_FT })),
      rec,
      planGeoRef?.unitsPerFoot ?? 1
    );
    return { runs, summary: cableSummary(runs) };
  }, [items, planGeoRef]);
  const targetResults = useMemo(
    () => new Map(evaluateTargets(coverageModel.cameras, targetItems, coverageModel.obstacles, coverageModel.upf).map(r => [r.targetId, r])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coverageModel, items]
  );
  // --- Looking through a camera: the main view becomes that camera's picture ---
  const cameraItems = items.filter(i => i.type === "camera") as CameraItem[];
  const lookThrough = (id: string) => {
    setExportNotice(null);
    setSelectedId(id);
    setMode("select");
    setAimingCameraId(null);
    if (viewMode === "nvr") setViewMode("iso3d");
    setPovCamId(id);
  };
  const [povThumbs, setPovThumbs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!povCamId) return;
    // Thumbnails of every camera's view, refreshed shortly after changes.
    const timer = window.setTimeout(() => {
      const next: Record<string, string> = {};
      for (const cam of cameraItems) {
        try {
          next[cam.id] = renderCameraViewToCanvas(cam, 256).toDataURL("image/jpeg", 0.75);
        } catch {
          /* leave it blank */
        }
      }
      setPovThumbs(next);
    }, interacting ? 700 : 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [povCamId, items, interacting, roofPhoto, backgroundImg, terrainHeights]);
  useEffect(() => {
    // Enter looks through the selected camera; while looking: Esc back to the map, arrows switch cameras.
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (!povCamId) {
        if (e.key === "Enter" && selectedCamera && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          lookThrough(selectedCamera.id);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey) return; // undo/redo/save still work
      const i = cameraItems.findIndex(c => c.id === povCamId);
      if (e.key === "Escape" || e.key === "Enter") setPovCamId(null);
      else if (e.key === "n" || e.key === "N") setPovNight(v => !v);
      else if (e.key === "s" || e.key === "S") setPovSettings(v => !v);
      else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && cameraItems.length > 1) {
        const next = cameraItems[(i + (e.key === "ArrowRight" ? 1 : -1) + cameraItems.length) % cameraItems.length];
        lookThrough(next.id);
      } else if (e.key !== "?") return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });
  const povCamera = povCamId ? cameraItems.find(c => c.id === povCamId) ?? null : null;
  useEffect(() => {
    if (!povCamId) setPovNight(false);
  }, [povCamId]);
  useEffect(() => {
    viewRef.current?.setPovNight(povNight);
  }, [povNight]);
  // What a camera gets: its setup, and how well it sees each spot it is the best camera for.
  // What a camera's view takes in that may be someone else's: imported buildings that aren't yours
  // or in your camera plan, within how far it makes out a person (privacy zones are the fix)
  const cameraPrivacy = (cam: CameraItem) => {
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const at = getCameraPlanPosition(cam);
    const view = { x: at.x, y: at.y, rotation: cam.rotation, hFov: getCameraHFov(cam) };
    const reach = getDoriDistances(cam)[3].distance * upf;
    const own = cam.mount?.type === "building" ? cam.mount.buildingId : undefined;
    return (items.filter(i => i.type === "building") as BuildingItem[])
      .filter(b => b.importSource && !b.mine && b.id !== own)
      .filter(b => buildingWorldPoints(b).some(q => inView(view, q, reach)))
      .map(b => b.label?.trim() || `the building to the ${compassFromRotation((Math.atan2(b.y - at.y, b.x - at.x) * 180) / Math.PI)}`);
  };
  const cameraDetails = (cam: CameraItem | null) => {
    if (!cam) return [];
    const lines: { text: string; tone?: "good" | "warn" | "bad"; fix?: MountAdvice["fix"] }[] = [];
    const heightFt = Math.round(cam.mount?.height ?? cam.height ?? DEFAULT_CAMERA_HEIGHT_FT);
    const res = RESOLUTION_PRESETS.find(r => r.width === (cam.resolutionWidth ?? DEFAULT_RESOLUTION_WIDTH))?.label ?? `${cam.resolutionWidth}px`;
    lines.push({ text: `${Math.round(getCameraHFov(cam))}° wide · ${res} · ${heightFt} ft up · tilted ${Math.abs(Math.round(cam.pitch ?? DEFAULT_CAMERA_PITCH))}° down` });
    const mine = targetItems.filter(t => targetResults.get(t.id)?.best?.cameraId === cam.id);
    mine.forEach(t => {
      const r = targetResults.get(t.id)!;
      lines.push({
        text: r.met
          ? `${t.label}: ${LEVEL_LABEL[r.best!.level]} ✓`
          : `${t.label}: ${LEVEL_LABEL[r.best!.level]}, wants ${GOAL_LABEL[t.goal ?? "recognize"]?.toLowerCase() ?? t.goal}: zoom in (narrower lens) or move closer`,
        tone: r.met ? "good" : "warn"
      });
    });
    if (!mine.length && targetItems.length) lines.push({ text: "Not the best camera for any marked spot", tone: "warn" });
    // How it's mounted: too high or steep for faces, a doorbell off its height, facing a low sun
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    lines.push(...mountAdvice({
      heightFt: cam.mount?.height ?? cam.height ?? DEFAULT_CAMERA_HEIGHT_FT,
      pitch: cam.pitch ?? DEFAULT_CAMERA_PITCH,
      hFov: getCameraHFov(cam),
      rotation: cam.rotation,
      mountPreset: cam.mountPreset,
      faceSpots: mine.filter(t => (t.goal ?? "recognize") === "identify").map(t => ({ label: t.label, distanceFt: Math.hypot(t.x - cam.x, t.y - cam.y) / upf })),
      sun: sunNow
    }));
    // Faces at a door turn toward its front: a camera well round to the side sees them side-on
    const at = getCameraPlanPosition(cam);
    mine.filter(t => t.kind === "door" && (t.goal ?? "recognize") === "identify").forEach(t => {
      const b = (items.filter(i => i.type === "building") as BuildingItem[])
        .map(b => ({ b, d: Math.hypot(b.x - t.x, b.y - t.y) })).sort((a, c) => a.d - c.d)[0]?.b;
      if (!b) return;
      const pts = buildingWorldPoints(b), mid = { x: pts.reduce((a, q) => a + q.x, 0) / pts.length, y: pts.reduce((a, q) => a + q.y, 0) / pts.length };
      const side = sideAngleDeg(t, mid, at);
      if (side > SIDE_ON_DEG) lines.push({ text: `Sees ${t.label} from the side (${side}°): faces turn toward the door's front, so mount it more in front of the door to identify them`, tone: "warn" });
    });
    // Privacy: a building that may be a neighbor's in its view (research: the most common dispute)
    const others = cameraPrivacy(cam);
    if (others.length) lines.push({ text: `Its view takes in ${others.join(", ")}: if that's a neighbor's, set a privacy zone over their windows and doors in the camera's app`, tone: "warn" });
    return lines;
  };

  const blindSpots = useMemo(() => {
    if (!showBlindSpots || viewMode === "nvr") return null;
    // Your property, not the whole imported area: around the cameras, the marked spots and the
    // buildings the cameras are on (falls back to the whole plan with nothing placed).
    const pts: { x: number; y: number }[] = [...coverageModel.cameras, ...targetItems];
    items.forEach(i => {
      if (i.type === "camera" && (i as CameraItem).mount?.type === "building") {
        const b = items.find(x => x.id === (i as CameraItem).mount?.buildingId) as BuildingItem | undefined;
        if (b) pts.push(...getBuildingEdgePointsWorld(b));
      }
    });
    const b = boundsOfPoints(pts);
    const pad = 50 * coverageModel.upf;
    const area = b
      ? {
        x: Math.max(0, b.minX - pad),
        y: Math.max(0, b.minY - pad),
        width: Math.min(canvasSize.width, b.maxX + pad) - Math.max(0, b.minX - pad),
        height: Math.min(canvasSize.height, b.maxY + pad) - Math.max(0, b.minY - pad)
      }
      : { x: 0, y: 0, width: canvasSize.width, height: canvasSize.height };
    const cell = Math.max(area.width, area.height) / 80;
    return { ...blindSpotCells(coverageModel.cameras, area, cell, coverageModel.obstacles, coverageModel.upf), area };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBlindSpots, viewMode, coverageModel, canvasSize.width, canvasSize.height]);

  // Point a camera at a plan position: turn toward it and tilt to center it at head height.
  const aimCameraAt = (cameraId: string, pt: { x: number; y: number }) => {
    const cam = items.find(i => i.id === cameraId) as CameraItem | undefined;
    if (!cam) return;
    const pos = getCameraPlanPosition(cam);
    const rotation = ((((Math.atan2(pt.y - pos.y, pt.x - pos.x) * 180) / Math.PI) % 360) + 360) % 360;
    const distanceFt = Math.hypot(pt.x - pos.x, pt.y - pos.y) / (planGeoRef?.unitsPerFoot ?? 1);
    const pitch = suggestPitchForDistance(cam.mount?.height ?? cam.height ?? DEFAULT_CAMERA_HEIGHT_FT, distanceFt);
    updateItem(cam.id, { rotation, pitch });
    setTimeout(() => saveHistory(), 50);
  };

  // One click for a spot that isn't covered well enough: aim the camera that sees it best at it and
  // zoom the lens in until it gets the detail wanted (a varifocal lens goes to about 25°). With no
  // camera seeing it at all, suggest one.
  const fixSpot = (targetId: string) => {
    const t = targetItems.find(x => x.id === targetId);
    if (!t) return;
    const camId = targetResults.get(targetId)?.best?.cameraId;
    // Nothing sees it yet: turn a camera that isn't needed for any other spot, if one would see it.
    const busy = new Set([...targetResults.entries()].filter(([id, r]) => id !== targetId && r.best).map(([, r]) => r.best!.cameraId));
    const turnId = camId ?? cameraToTurn(coverageModel.cameras, t, coverageModel.obstacles, coverageModel.upf, busy,
      (c, distanceFt) => suggestPitchForDistance(c.heightFt, distanceFt))?.id;
    const cam = turnId ? cameraItems.find(c => c.id === turnId) : undefined;
    if (!cam) {
      handleSuggestCameras();
      return;
    }
    const pos = getCameraPlanPosition(cam);
    const distanceFt = Math.hypot(t.x - pos.x, t.y - pos.y) / (planGeoRef?.unitsPerFoot ?? 1);
    const rotation = ((((Math.atan2(t.y - pos.y, t.x - pos.x) * 180) / Math.PI) % 360) + 360) % 360;
    const pitch = suggestPitchForDistance(cam.mount?.height ?? cam.height ?? DEFAULT_CAMERA_HEIGHT_FT, distanceFt);
    const goal = DORI_LEVELS.find(l => l.id === (t.goal ?? "recognize")) ?? DORI_LEVELS[1];
    const current = getCameraHFov(cam);
    const hFov = Math.round(Math.max(25, Math.min(current, hFovForDensity(getCameraResolution(cam), goal.ppm, distanceFt * 1.1))));
    const zoom = hFov < current - 0.5;
    updateItem(cam.id, { rotation, pitch, ...(zoom ? { hFov, fov: hFov } : {}) } as Partial<CameraItem>);
    setTimeout(() => saveHistory(), 50);
    showExportNotice(`Aimed ${cam.label} at ${t.label}${zoom ? ` and zoomed in to ${hFov}° wide` : ""}.`, "success", { label: "Undo", run: handleUndo });
  };

  // --- What the map view shows, and what it reports back ---
  const sunAt = sunMode === "set" && sunTime !== null ? sunTime : sunMode === "now" ? nowTick : afternoonAt(nowTick, siteLocation?.lon ?? 0);
  const sunMoment = new Date(sunAt);
  const sunNow = useMemo(
    () => (siteLocation ? sunPosition(new Date(sunAt), siteLocation.lat, siteLocation.lon) : null),
    // Recomputed each minute for "now", and whenever the chosen time changes
    [siteLocation, sunAt]
  );
  // (the camera view's verdict, which reads the sun)
  const povDetails = povCamera && povNight
    ? [{ text: `Night: infrared lights about ${Math.round(povCamera.irRangeFt ?? DEFAULT_IR_RANGE_FT)} ft (black and white)` }, ...cameraDetails(povCamera)]
    : cameraDetails(povCamera);
  const viewDoc = useMemo<ViewDoc>(() => ({
    items,
    canvas: canvasSize,
    unitsPerFoot: planGeoRef?.unitsPerFoot ?? 1,
    gridSize,
    showGrid,
    snapToGrid,
    heights: terrainHeights,
    terrain: terrainStats,
    background: { url: backgroundImg, rect: { x: bgSettings.x, y: bgSettings.y, width: bgSettings.width, height: bgSettings.height }, opacity: bgSettings.opacity },
    overlay: hasTerrain ? elevationOverlay : "off",
    contours: { segments: contourSegments, interval: contourInterval },
    shadeUrl: hasTerrain && elevationOverlay === "shaded" ? elevationShadeUrl : null,
    cones: {
      visible: frustumSettings.visible,
      showAll: frustumSettings.showAll !== false,
      dori: showDoriZones,
      opacity: frustumSettings.opacity,
      color: frustumSettings.useCameraColor ? null : frustumSettings.color
    },
    targetStatus: Object.fromEntries(targetItems.map(t => [t.id, targetStatus(targetResults.get(t.id))])),
    blindSpots: blindSpots ? { runs: blindSpots.runs, area: blindSpots.area } : null,
    roofPhoto,
    groundDetail,
    groundPaint,
    geo: !!planGeoRef,
    sun: sunNow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [items, canvasSize, planGeoRef, gridSize, showGrid, snapToGrid, terrainHeights, terrainStats, backgroundImg, bgSettings, hasTerrain, elevationOverlay, contourSegments, contourInterval, elevationShadeUrl, frustumSettings, showDoriZones, targetResults, blindSpots, roofPhoto, groundDetail, groundPaint, sunNow]);

  // A sample of what a click would place, for the preview under the cursor.
  const placePreview = useMemo(() => {
    const kind = ({ "add-camera": "camera", "add-building": "building", "add-tree": "tree", "add-parking": "parking", "add-label": "label", "add-target": "target", "add-recorder": "recorder", "add-paving": "paving", "add-fence": "paving" } as Partial<Record<ToolMode, NewItemKind>>)[mode];
    if (!kind) return null;
    return createItem(kind, 0, 0, { unitsPerFoot: planGeoRef?.unitsPerFoot ?? 1, ...toolDefaults, ...(mode === "add-fence" ? { pavingKind: "fence" as const } : {}) });
  }, [mode, toolDefaults, planGeoRef]);

  // Woods brush: plants trees inside the brush (a natural mix of sizes, spaced like a real wood,
  // never on a building), or with Shift clears the trees under it.
  const paintWoods = (p: { x: number; y: number }, clear: boolean, dt: number) => {
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const grid = gridSizeRef.current;
    const r = Math.max(grid, clamp(terrainBrushSizeRef.current, TERRAIN_BRUSH_MIN, TERRAIN_BRUSH_MAX) * grid);
    const items = currentItemsRef.current;
    if (clear) {
      const keep = items.filter(i => i.type !== "tree" || Math.hypot(i.x - p.x, i.y - p.y) > r);
      if (keep.length !== items.length) setItems(keep);
      return;
    }
    // Denser with more strength: 30 ft apart at the lowest, 9 ft at the highest
    const spacing = (30 - (clamp(terrainBrushStrengthRef.current, 5, 100) / 100) * 21) * upf;
    const buildings = items.filter(i => i.type === "building").map(b => buildingWorldPoints(b as BuildingItem));
    const trees = items.filter(i => i.type === "tree") as TreeItem[];
    const added: CanvasItem[] = [];
    const tries = Math.max(1, Math.round(dt * 40));
    for (let k = 0; k < tries; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
      const q = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
      if (q.x < 0 || q.y < 0 || q.x > canvasSizeRef.current.width || q.y > canvasSizeRef.current.height) continue;
      if (buildings.some(pts => pointInPolygonXY(q, pts))) continue;
      if ([...trees, ...(added as TreeItem[])].some(t => Math.hypot(t.x - q.x, t.y - q.y) < spacing * (0.8 + Math.random() * 0.4))) continue;
      const mix = woodsMixRef.current;
      const conifer = mix === "conifer" || (mix === "mixed" && Math.random() < 0.35);
      const tree = createItem("tree", q.x, q.y, { unitsPerFoot: upf, treeType: conifer ? "conifer" : "deciduous" }) as TreeItem;
      // Forest trees: taller and narrower than a yard tree, in a range of sizes
      const size = 0.75 + Math.random() * 0.5;
      added.push({
        ...tree,
        radius: (conifer ? 7 : 11) * size * upf,
        height: (conifer ? 55 : 50) * (0.8 + Math.random() * 0.4) * upf,
        rotation: Math.random() * 360
      } as TreeItem);
    }
    if (added.length) setItems([...items, ...added]);
  };

  const viewTool = useMemo<ViewTool>(() => ({
    mode,
    terrain: isTerrainMode,
    terrainTool,
    brushRadius: terrainTool === "paint" ? paintBrushFt * (planGeoRef?.unitsPerFoot ?? 1) : Math.max(gridSize, clamp(terrainBrushSize, TERRAIN_BRUSH_MIN, TERRAIN_BRUSH_MAX) * gridSize),
    aimingCameraId,
    vertexInsert: vertexInsertMode,
    mapMove: mapMoveMode && !!backgroundImg,
    preview: placePreview,
    opening: selectedOpening && selectedOpening.id === selectedId ? selectedOpening.index : null
  }), [mode, isTerrainMode, terrainTool, gridSize, terrainBrushSize, aimingCameraId, vertexInsertMode, mapMoveMode, backgroundImg, placePreview, selectedOpening, selectedId]);

  // 2D / 3D tabs are poses of the same view. A tilt done in the view switches the tab to match.
  const [poseSignal, setPoseSignal] = useState(0);
  const poseFromViewRef = useRef(false);
  useEffect(() => {
    if (viewMode === "nvr") return;
    if (poseFromViewRef.current) {
      poseFromViewRef.current = false;
      return;
    }
    setPoseSignal(s => s + 1);
  }, [viewMode]);

  // --- Right-click menu: the actions for what was clicked, where it was clicked ---
  useEffect(() => {
    if (!ctxMenu) return;
    const close = (e: Event) => { if (!(e.target as HTMLElement)?.closest?.("[data-context-menu]")) setCtxMenu(null); };
    // Esc closes only the menu (caught first, so the selection stays)
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); setCtxMenu(null); } };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("wheel", close, true);
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("pointerdown", close, true); window.removeEventListener("wheel", close, true); window.removeEventListener("keydown", esc, true); };
  }, [ctxMenu]);
  const renderContextMenu = (info: ContextInfo) => {
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    // Nothing picked, but next to a porch or deck (its railing, its steps): that building
    const byPorch = !info.itemId && info.ground
      ? (items.filter(i => i.type === "building") as BuildingItem[]).find(bb => {
        const local = toBuildingLocal(bb, info.ground!);
        return openPartsOf(bb).some(part => { const n = nearestSide(buildingLocalPoints(bb), part, local); return n.side >= 0 && n.dist < 4 * upf; });
      })
      : undefined;
    const item = info.itemId ? items.find(i => i.id === info.itemId) : byPorch ?? null;
    const close = () => setCtxMenu(null);
    type Entry = { label: string; run: () => void; danger?: boolean } | { group: string } | { row: { label: string; run: () => void; on?: boolean }[] };
    const entries: Entry[] = [];
    const b = item?.type === "building" ? (item as BuildingItem) : null;
    if (b && info.handle?.kind === "opening" && info.handle.index !== undefined && b.openings?.[info.handle.index]) {
      const k = info.handle.index, o = b.openings[k];
      const set = (patch: Partial<Opening>) => { updateItem(b.id, { openings: b.openings!.map((q, j) => (j === k ? { ...q, ...patch } : q)) } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); };
      entries.push({ group: OPENING_DEFAULTS[o.kind].label });
      entries.push({ row: (Object.keys(OPENING_DEFAULTS) as OpeningKind[]).map(kind => ({ label: OPENING_DEFAULTS[kind].label, on: kind === o.kind, run: () => { const d = OPENING_DEFAULTS[kind]; set({ kind, width: d.widthFt * upf, height: d.heightFt * upf, sill: d.sillFt * upf }); } })) });
      if (!isDoor(o.kind)) entries.push({ label: o.shutters ? "Remove the shutters" : "Add shutters", run: () => set({ shutters: !o.shutters }) });
      entries.push({ label: "Copy (then Ctrl+V, or right-click a wall)", run: () => copyHousePart({ kind: "opening", o, from: b.id }) });
      entries.push({ label: `Delete this ${OPENING_DEFAULTS[o.kind].label.toLowerCase()}`, danger: true, run: () => removeOpening(b.id, k) });
    } else if (b && (info.handle?.kind === "part-edge" || info.handle?.kind === "part-floor" || info.handle?.kind === "part-steps") && info.handle.index !== undefined) {
      const k = info.handle.kind === "part-edge" ? Math.floor(info.handle.index / 4) : info.handle.kind === "part-steps" ? Math.floor(info.handle.index / 100) : info.handle.index;
      const parts = openPartsOf(b);
      const part = parts[k];
      if (part) {
        entries.push({ group: `${OPEN_PART_DEFAULTS[part.kind].label} ${k + 1}` });
        entries.push({ row: (["porch", "deck", "carport", "patio"] as OpenPartKind[]).map(kind => ({ label: OPEN_PART_DEFAULTS[kind].label, on: kind === part.kind, run: () => { updateItem(b.id, { openParts: parts.map((p, j) => (j === k ? { ...p, kind, floor: OPEN_PART_DEFAULTS[kind].floorFt * upf, railing: undefined } : p)) } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); } })) });
        if (info.handle.kind === "part-steps") {
          const e = info.handle.index % 100;
          const list = partEntries(buildingLocalPoints(b), part);
          entries.push({ label: "Remove these steps", run: () => { updateItem(b.id, { openParts: parts.map((p, j) => (j === k ? { ...p, entries: list.filter((_, x) => x !== e) } : p)) } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); } });
        }
        entries.push({ label: `Copy this ${OPEN_PART_DEFAULTS[part.kind].label.toLowerCase()}`, run: () => copyHousePart({ kind: "part", part, outline: buildingLocalPoints(b), from: b.id }) });
        entries.push({ label: `Delete this ${OPEN_PART_DEFAULTS[part.kind].label.toLowerCase()}`, danger: true, run: () => { const rest = parts.filter((_, j) => j !== k); updateItem(b.id, { openParts: rest.length ? rest : undefined } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); } });
      }
    } else if (b) {
      const outline = buildingLocalPoints(b);
      const p = info.local;
      // Right on a window or door (placed ones, or the automatic windows): its own menu first
      if (p && !b.openSides) {
        const list = openingsOf(b);
        const hitIndex = list.findIndex(o => {
          const op = openingPoint(outline, o);
          if (!op || Math.hypot(op.x - p.x, op.y - p.y) > o.width / 2 + 0.75 * upf) return false;
          return info.height === null ? o.sill < 6 * upf : info.height >= o.sill - 0.75 * upf && info.height <= o.sill + o.height + 0.75 * upf;
        });
        if (hitIndex >= 0) {
          const o = list[hitIndex];
          // Placing by hand from here on: the automatic windows become the list
          const set = (next: Opening[]) => { updateItem(b.id, { openings: next } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); };
          entries.push({ group: OPENING_DEFAULTS[o.kind].label });
          entries.push({ row: (Object.keys(OPENING_DEFAULTS) as OpeningKind[]).map(kind => ({ label: OPENING_DEFAULTS[kind].label, on: kind === o.kind, run: () => { const d = OPENING_DEFAULTS[kind]; set(list.map((q, j) => (j === hitIndex ? { ...q, kind, width: d.widthFt * upf, height: d.heightFt * upf, sill: d.sillFt * upf } : q))); } })) });
          if (!isDoor(o.kind)) entries.push({ label: o.shutters ? "Remove the shutters" : "Add shutters", run: () => set(list.map((q, j) => (j === hitIndex ? { ...q, shutters: !q.shutters } : q))) });
          entries.push({ label: "Copy (then Ctrl+V, or right-click a wall)", run: () => copyHousePart({ kind: "opening", o, from: b.id }) });
          entries.push({ label: `Delete this ${OPENING_DEFAULTS[o.kind].label.toLowerCase()}`, danger: true, run: () => { set(list.filter((_, j) => j !== hitIndex)); setSelectedOpening(null); showExportNotice("Removed it", "info", { label: "Undo", run: handleUndo }); } });
        }
      }
      // On (or next to) a porch or deck: its railing and entries. The point clicked on the house's
      // model (the railing itself) counts first, then the ground under the pointer.
      const probes = [info.surface, info.ground].filter((q): q is { x: number; y: number } => !!q).map(q => toBuildingLocal(b, q));
      const parts = openPartsOf(b);
      // Near one of its open sides (a railing), or anywhere on it (its roof, floor or posts)
      const partHits = parts.flatMap((part, k) => probes.map(q => ({ part, k, near: nearestSide(outline, part, q), inside: pointInPolygonXY(q, part.pts) })));
      const onPart = partHits.filter(x => x.near.side >= 0 && x.near.dist < 4 * upf).sort((x, y) => x.near.dist - y.near.dist)[0] ?? partHits.find(x => x.inside);
      if (onPart) {
        const { part, k, near } = onPart;
        const atSide = near.side >= 0 && near.dist < 4 * upf;
        const setPart = (patch: Partial<OpenPart>) => { updateItem(b.id, { openParts: parts.map((q, j) => (j === k ? { ...q, ...patch } : q)) } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); };
        const list = partEntries(outline, part);
        const sideLen = (() => { const s2 = partSides(outline, part)[near.side]; return s2 ? Math.hypot(s2.b.x - s2.a.x, s2.b.y - s2.a.y) : 1; })();
        const here = list.findIndex(e => e.side === near.side && Math.abs(e.at - near.at) * sideLen < 3 * upf);
        const noRail = part.noRail ?? [];
        entries.push({ group: `${OPEN_PART_DEFAULTS[part.kind].label} ${k + 1}${atSide ? ": this side" : ""}` });
        if (!atSide) entries.push({ row: (["porch", "deck", "carport", "patio"] as OpenPartKind[]).map(kind => ({ label: OPEN_PART_DEFAULTS[kind].label, on: kind === part.kind, run: () => setPart({ kind, floor: OPEN_PART_DEFAULTS[kind].floorFt * upf, railing: undefined }) })) });
        if (atSide && part.floor > 0.2 * upf) {
          if (here >= 0) entries.push({ label: "Remove these steps", run: () => setPart({ entries: list.filter((_, j) => j !== here) }) });
          else entries.push({ label: "Put steps here", run: () => setPart({ entries: [...list, { side: near.side, at: near.at }], railing: hasRailing(part, upf) ? part.railing : true }) });
          entries.push(noRail.includes(near.side)
            ? { label: "Railing on this side", run: () => setPart({ noRail: noRail.filter(x => x !== near.side), railing: true }) }
            : { label: "No railing on this side", run: () => setPart({ noRail: [...noRail, near.side] }) });
        }
        entries.push({ label: `Copy this ${OPEN_PART_DEFAULTS[part.kind].label.toLowerCase()}`, run: () => copyHousePart({ kind: "part", part, outline, from: b.id }) });
        entries.push({ label: `Delete this ${OPEN_PART_DEFAULTS[part.kind].label.toLowerCase()}`, danger: true, run: () => { const rest = parts.filter((_, j) => j !== k); updateItem(b.id, { openParts: rest.length ? rest : undefined } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); } });
      }
      entries.push({ group: b.label || "Building" });
      const clip = houseClipRef.current;
      if (clip && p) entries.push({ label: `Paste the ${clipLabel(clip)} here`, run: () => { pasteHousePart(b.id, p); } });
      if (p) {
        const add = (kind: OpeningKind) => () => addOpening(b.id, p, info.height, kind);
        entries.push({ label: "Add a window here", run: add("window") });
        entries.push({ label: "Add a door here", run: add("door") });
        entries.push({ row: (["picture-window", "double-door", "slider", "garage-door"] as OpeningKind[]).map(kind => ({ label: OPENING_DEFAULTS[kind].label, run: add(kind) })) });
        const near = nearestEdge(outline, p);
        const porch = (kind: OpenPartKind, outside: boolean) => () => { openPartKindRef.current = kind; setOpenPartKind(kind); viewCallbacks.onOpenPart(b.id, { edge: near.index, outside }); };
        entries.push({ label: "Attach a porch to this wall", run: porch("porch", true) });
        entries.push({ row: [{ label: "Deck", run: porch("deck", true) }, { label: "Carport", run: porch("carport", true) }, { label: "Patio", run: porch("patio", true) }, { label: "Porch set in", run: porch("porch", false) }] });
        entries.push({ label: "Add a wing on this wall", run: () => viewCallbacks.onWing(b.id, near.index, p) });
        if (!b.openSides && buildingRoofKind(b, upf) !== "flat") {
          const gable = gableWallsOf(b, upf).includes(near.index);
          entries.push({ label: gable ? "Make this end of the roof a hip" : "Make this end of the roof a gable", run: () => viewCallbacks.onToggleGable(b.id, near.index) });
        }
      }
      const wall = b.wallHeight ?? DEFAULT_BUILDING.wallHeight * upf;
      entries.push({ row: STORY_PRESETS.map(sp => ({ label: `${sp.label} ${sp.label === "1" ? "story" : "st."}`, on: Math.abs(wallForStories(sp.wallFt, b, upf) - wall) < 0.6 * upf, run: () => { updateItem(b.id, { wallHeight: wallForStories(sp.wallFt, b, upf) }); setTimeout(() => saveHistory(), 50); } })) });
      entries.push({ row: FLOOR_PRESETS.map(fp => ({ label: fp.label, on: Math.abs(floorOf(b, upf) - fp.ft * upf) < 0.3 * upf, run: () => setFloorHeight(b, fp.ft * upf) })) });
      entries.push({ label: b.locked ? "Unlock (let it move again)" : "Lock in place", run: () => toggleLock(b.id) });
      entries.push({ label: "Duplicate", run: duplicateSelected });
      if (!b.locked) entries.push({ label: "Delete this building", danger: true, run: () => { deleteItem(b.id); setTimeout(() => saveHistory(), 50); } });
    } else if (item) {
      entries.push({ group: (item as any).label || getItemTypeLabel(item.type) });
      if (item.type === "camera") entries.push({ label: "Look through this camera", run: () => lookThrough(item.id) });
      entries.push({ label: item.locked ? "Unlock (let it move again)" : "Lock in place", run: () => toggleLock(item.id) });
      if (item.type !== "recorder") entries.push({ label: "Duplicate", run: duplicateSelected });
      if (!item.locked) entries.push({ label: "Delete", danger: true, run: () => { deleteItem(item.id); setTimeout(() => saveHistory(), 50); } });
    } else if (info.ground) {
      const g = info.ground;
      const place = (tool: ToolMode) => () => { if (placeNewItemAt(tool, g.x, g.y)) setTimeout(() => saveHistory(), 50); };
      entries.push({ group: "Add here" });
      entries.push({ label: "Camera", run: place("add-camera") });
      entries.push({ label: "Building", run: place("add-building") });
      entries.push({ label: "Tree", run: place("add-tree") });
      entries.push({ label: "Car", run: place("add-parking") });
      entries.push({ label: "Driveway or walkway", run: place("add-paving") });
      entries.push({ label: "Fence or wall", run: place("add-fence") });
      entries.push({ label: "Spot to protect (door, gate, driveway)", run: place("add-target") });
    }
    if (!entries.length) return null;
    // Keep it on screen: measured once drawn, it opens upward when there's no room below (and
    // scrolls if it is taller than the window)
    const left = Math.max(8, Math.min(info.clientX, window.innerWidth - 248));
    const fit = (el: HTMLDivElement | null) => {
      if (!el) return;
      const h = el.offsetHeight;
      const room = window.innerHeight - 8;
      const top = info.clientY + h <= room ? info.clientY : Math.max(8, Math.min(info.clientY - h, room - h));
      el.style.top = `${Math.round(top)}px`;
      el.style.visibility = "visible";
    };
    return (
      <div
        ref={fit}
        data-context-menu
        role="menu"
        aria-label="Actions"
        className="fixed z-[200] w-60 rounded-xl border border-white/15 bg-zinc-900 shadow-2xl py-1 text-sm overflow-y-auto custom-scrollbar"
        style={{ left, top: info.clientY, maxHeight: "calc(100vh - 16px)", visibility: "hidden" }}
        onContextMenu={e => e.preventDefault()}
      >
        {entries.map((e, i) =>
          "group" in e ? (
            <div key={i} className="px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{e.group}</div>
          ) : "row" in e ? (
            <div key={i} className="px-2 py-1 flex flex-wrap gap-1">
              {e.row.map(r => (
                <button key={r.label} role="menuitem" onClick={() => { close(); r.run(); }} className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${r.on ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"}`}>
                  {r.label}
                </button>
              ))}
            </div>
          ) : (
            <button key={i} role="menuitem" onClick={() => { close(); e.run(); }} className={`w-full text-left px-3 py-1.5 hover:bg-white/10 ${e.danger ? "text-red-300" : "text-slate-100"}`}>
              {e.label}
            </button>
          )
        )}
      </div>
    );
  };

  /** A copied part of a house (a window or door, a porch or carport), pasted onto a house. */
  type HouseClip = { kind: "opening"; o: Opening; from: string } | { kind: "part"; part: OpenPart; outline: { x: number; y: number }[]; from: string };
  const houseClipRef = useRef<HouseClip | null>(null);
  const clipLabel = (c: HouseClip) => (c.kind === "opening" ? OPENING_DEFAULTS[c.o.kind].label : OPEN_PART_DEFAULTS[c.part.kind].label).toLowerCase();
  const copyHousePart = (c: HouseClip) => {
    houseClipRef.current = c;
    // The last thing copied is what pastes
    setClipboard(null);
    showExportNotice(`Copied the ${clipLabel(c)}: Ctrl+V puts a copy on the selected house, or right-click a wall and paste it there`, "info");
  };
  const pasteHousePart = (id: string, at?: { x: number; y: number }) => {
    const c = houseClipRef.current;
    const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
    if (!c || !b || b.type !== "building") return false;
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const outline = buildingLocalPoints(b);
    if (c.kind === "opening") {
      const pieces = wallPieces(outline, insetParts(outline, openPartsOf(b)));
      // Beside the original on its own house; on another house, the longest wall (or where clicked)
      const src = c.from === b.id ? c.o : { ...c.o, x: undefined, y: undefined, edge: undefined, at: undefined };
      const o = pastedOpening(outline, src, upf, pieces, at);
      if (!o) return false;
      const list = placeOpening(openingsOf(b), o, upf);
      updateItem(b.id, { openings: list } as Partial<BuildingItem>);
      setSelectedId(b.id);
      setSelectedOpening({ id: b.id, index: list.length - 1 });
    } else {
      const parts = openPartsOf(b);
      const place = (edge: number, p: { x: number; y: number }) => partToEdge(c.outline, c.part.pts, outline, edge, p);
      let pts: { x: number; y: number }[];
      if (at) pts = place(nearestEdge(outline, at).index, at);
      else {
        // The longest wall that has no porch on it yet
        const edges = outline.map((a, i) => ({ i, a, b: outline[(i + 1) % outline.length] })).sort((x, y) => Math.hypot(y.b.x - y.a.x, y.b.y - y.a.y) - Math.hypot(x.b.x - x.a.x, x.b.y - x.a.y));
        const tries = edges.map(e => place(e.i, { x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }));
        const free = tries.find(t => {
          const m = { x: t.reduce((s2, q) => s2 + q.x, 0) / t.length, y: t.reduce((s2, q) => s2 + q.y, 0) / t.length };
          return !parts.some(q => pointInPolygonXY(m, q.pts));
        });
        pts = free ?? tries[0];
      }
      // Steps and railing gaps were set for the original's sides: the copy starts with the usual
      const part: OpenPart = { ...c.part, pts, entries: undefined, noRail: undefined };
      updateItem(b.id, { openParts: [...parts, part] } as Partial<BuildingItem>);
      setSelectedId(b.id);
    }
    setTimeout(() => saveHistory(), 50);
    showExportNotice(`Pasted the ${clipLabel(c)}`, "info", { label: "Undo", run: handleUndo });
    return true;
  };

  /** Raise or lower a house's first floor (crawl space, slab): its walls, windows, doors and
   * porch floors move with it. */
  const setFloorHeight = (b: BuildingItem, height: number, commit = true) => {
    const cur = (currentItemsRef.current.find(i => i.id === b.id) as BuildingItem | undefined) ?? b;
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    updateItem(cur.id, withFloorHeight(cur, height, upf, openingsOf(cur), DEFAULT_BUILDING.wallHeight * upf) as Partial<BuildingItem>);
    if (commit) setTimeout(() => saveHistory(), 50);
  };

  const toggleLock = (id: string) => {
    const it = currentItemsRef.current.find(i => i.id === id);
    if (!it) return;
    updateItem(id, { locked: !it.locked });
    setTimeout(() => saveHistory(), 50);
    showExportNotice(it.locked ? "Unlocked: it can be moved again" : "Locked in place: it won't move or change shape, and you can still edit its windows, doors and porches", "info");
  };

  /** The house's main edits right on the map: stories, roof, and adding windows, doors, porches, wings. */
  const [quickAdd, setQuickAdd] = useState(false);
  /** Copy a window's or door's size to others like it: on the same wall, on the house, or on all your buildings. */
  const applyOpeningSize = (b: BuildingItem, index: number, scope: "wall" | "house" | "all") => {
    const src = b.openings?.[index];
    if (!src) return;
    const outline = buildingLocalPoints(b);
    const pieces = wallPieces(outline, insetParts(outline, openPartsOf(b)));
    const piece = openingPlace(outline, src, pieces)?.piece;
    const size = { width: src.width, height: src.height, sill: src.sill, shutters: src.shutters };
    let count = 0;
    setItems(prev => prev.map(it => {
      if (it.type !== "building") return it;
      const bb = it as BuildingItem;
      if (scope !== "all" && bb.id !== b.id) return it;
      if (scope === "all" && !isOwnBuilding(bb)) return it;
      const list = bb.id === b.id ? b.openings! : bb.openings;
      if (!list) return it;
      const next = list.map((o, j) => {
        if (o.kind !== src.kind || (bb.id === b.id && j === index)) return o;
        if (scope === "wall" && openingPlace(outline, o, pieces)?.piece !== piece) return o;
        count++;
        return { ...o, ...size };
      });
      return { ...bb, openings: next } as CanvasItem;
    }));
    setTimeout(() => { saveHistory(); showExportNotice(`Same size for ${count} more ${OPENING_DEFAULTS[src.kind].label.toLowerCase()}${count === 1 ? "" : "s"}`, "info", { label: "Undo", run: handleUndo }); }, 60);
  };
  const [applyOpen, setApplyOpen] = useState(false);
  // Little menus close on Esc or a click anywhere else, like any modern menu
  useEffect(() => {
    if (!quickAdd && !applyOpen && !sunOpen) return;
    const closeAll = () => { setQuickAdd(false); setApplyOpen(false); setSunOpen(false); };
    const down = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!t.closest?.("[data-popover],[data-popover-toggle]")) closeAll(); };
    // Esc closes only the menu (the selection stays), so it is caught before anything else sees it
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); closeAll(); } };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); };
  }, [quickAdd, applyOpen, sunOpen]);

  const renderBuildingQuickBar = (b: BuildingItem) => {
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    // A window or door picked on it: its size right here (drag its side and top squares, or type)
    const oi = selectedOpening?.id === b.id ? selectedOpening.index : -1;
    const op = oi >= 0 ? b.openings?.[oi] : undefined;
    if (op) {
      const setOp = (patch: Partial<Opening>) => updateItem(b.id, { openings: b.openings!.map((q, j) => (j === oi ? { ...q, ...patch } : q)) } as Partial<BuildingItem>);
      const num = (label: string, key: "width" | "height" | "sill") => (
        <label className="flex items-center gap-1 text-[10px] text-slate-400">
          {label}
          <input
            type="number"
            step={0.25}
            min={key === "sill" ? 0 : 1}
            value={Math.round((op[key] / upf) * 100) / 100}
            onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= (key === "sill" ? 0 : 1)) setOp({ [key]: v * upf } as Partial<Opening>); }}
            onBlur={() => setTimeout(() => saveHistory(), 50)}
            className="w-12 h-7 rounded-md bg-zinc-800 border border-white/10 px-1 text-[11px] text-slate-100"
            aria-label={`${label} (ft)`}
          />
        </label>
      );
      const kindLabel = OPENING_DEFAULTS[op.kind].label.toLowerCase();
      return (
        <>
          <span className="px-1.5 text-[11px] font-semibold text-sky-200">{OPENING_DEFAULTS[op.kind].label}</span>
          {num("W", "width")}
          {num("H", "height")}
          {num(isDoor(op.kind) ? "Bottom" : "Sill", "sill")}
          <div className="relative">
            <button data-popover-toggle className="h-7 px-2 rounded-md text-[11px] font-semibold text-slate-300 hover:bg-white/10" aria-expanded={applyOpen} onClick={() => setApplyOpen(v => !v)} title={`Use this size for other ${kindLabel}s`}>
              Apply to…
            </button>
            {applyOpen && (
              <div data-popover className="absolute top-full mt-2 left-0 w-56 rounded-xl border border-white/10 bg-zinc-900 shadow-2xl py-1 z-40" role="menu">
                {([["wall", `Every ${kindLabel} on this wall`], ["house", `Every ${kindLabel} on this building`], ["all", `Every ${kindLabel} on all my buildings`]] as const).map(([scope, label]) => (
                  <button key={scope} role="menuitem" onClick={() => { setApplyOpen(false); applyOpeningSize(b, oi, scope); }} className="w-full text-left px-3 py-1.5 text-xs text-slate-100 hover:bg-white/10">{label}</button>
                ))}
              </div>
            )}
          </div>
          <button className="h-7 px-2 rounded-md text-[11px] font-semibold text-red-300 hover:bg-red-500/15" onClick={() => removeOpening(b.id, oi)} title={`Delete this ${kindLabel} (Del)`}>
            Delete
          </button>
          <button className="h-7 px-2 rounded-md text-[11px] text-slate-400 hover:bg-white/10" onClick={() => setSelectedOpening(null)} title="Back to the whole building">
            Done
          </button>
          <span className="w-px h-5 bg-white/10 mx-0.5" />
        </>
      );
    }
    const preset = storyPresetOf(b, upf, DEFAULT_BUILDING.wallHeight * upf);
    const floorFt = Math.round((floorOf(b, upf) / upf) * 2) / 2;
    const chip = (on: boolean) => `h-7 px-1.5 rounded-md text-[11px] font-semibold ${on ? "bg-emerald-500/25 text-emerald-100" : "text-slate-300 hover:bg-white/10"}`;
    const startOpening = (k: OpeningKind) => { if (!b.openings) updateItem(b.id, { openings: openingsOf(b) } as Partial<BuildingItem>); setOpeningKind(k); setMode("add-opening"); setQuickAdd(false); };
    const startPart = (k: OpenPartKind) => { setOpenPartKind(k); setMode("add-open-part"); setQuickAdd(false); };
    return (
      <>
        <div className="flex items-center" role="group" aria-label="Stories" title="Stories">
          <span className="pl-1.5 pr-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Stories</span>
          {STORY_PRESETS.map(p => (
            <button key={p.label} className={chip(preset === p)} aria-pressed={preset === p} onClick={() => { updateItem(b.id, { wallHeight: wallForStories(p.wallFt, b, upf) }); setTimeout(() => saveHistory(), 50); }} title={`${p.label} ${p.label === "1" ? "story" : "stories"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <select
          value={FLOOR_PRESETS.find(fp => Math.abs(fp.ft - floorFt) < 0.3)?.label ?? "custom"}
          onChange={e => { const fp = FLOOR_PRESETS.find(x => x.label === e.target.value); if (fp) setFloorHeight(b, fp.ft * upf); }}
          className="h-7 mr-1 bg-zinc-800 border border-white/10 rounded-md px-1 text-[11px] font-semibold text-slate-200"
          aria-label="Floor height"
          title="How high the first floor is off the ground"
        >
          {FLOOR_PRESETS.map(fp => <option key={fp.label} value={fp.label}>{fp.label} floor</option>)}
          {!FLOOR_PRESETS.some(fp => Math.abs(fp.ft - floorFt) < 0.3) && <option value="custom">Floor {floorFt} ft</option>}
        </select>
        <select
          value={b.gableWalls ? "custom" : b.roofType ?? "auto"}
          onChange={e => { if (e.target.value !== "custom") { updateItem(b.id, { roofType: e.target.value as BuildingItem["roofType"], gableWalls: undefined } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); } }}
          className="h-7 bg-zinc-800 border border-white/10 rounded-md px-1 text-[11px] font-semibold text-slate-200"
          aria-label="Roof"
          title="Roof shape (click the little roof shapes beside the walls to set each end)"
        >
          <option value="auto">Auto roof</option>
          <option value="gable">Gable</option>
          <option value="hip">Hip</option>
          <option value="flat">Flat</option>
          {b.gableWalls && <option value="custom">Custom ends</option>}
        </select>
        <div className="relative">
          <button data-popover-toggle className={`${chip(quickAdd)} px-2`} aria-expanded={quickAdd} onClick={() => setQuickAdd(v => !v)} title="Add a window, door, porch or wing">
            + Add
          </button>
          {quickAdd && (
            <div data-popover className="absolute top-full mt-2 left-0 w-44 rounded-xl border border-white/10 bg-zinc-900 shadow-2xl py-1 z-40" role="menu">
              {([["Window", () => startOpening("window")], ["Door", () => startOpening("door")], ["Garage door", () => startOpening("garage-door")], ["Sliding door", () => startOpening("slider")], ["Porch", () => startPart("porch")], ["Deck", () => startPart("deck")], ["Carport", () => startPart("carport")], ["Wing", () => { setMode("add-wing"); setQuickAdd(false); }]] as [string, () => void][]).map(([label, run]) => (
                <button key={label} role="menuitem" onClick={run} className="w-full text-left px-3 py-1.5 text-xs text-slate-100 hover:bg-white/10">{label}</button>
              ))}
            </div>
          )}
        </div>
        <span className="w-px h-5 bg-white/10 mx-0.5" />
      </>
    );
  };

  /** A window or door of a kind on a building's wall at a point (its frame), in the story clicked. */
  const addOpening = (id: string, p: { x: number; y: number }, height: number | null, kind: OpeningKind) => {
    const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
    if (!b) return;
    const upf = planGeoRef?.unitsPerFoot ?? 1;
    const outline = buildingLocalPoints(b);
    const o = openingAt(outline, p, kind, upf, wallPieces(outline, insetParts(outline, openPartsOf(b))));
    if (height !== null && !isDoor(o.kind)) {
      const wall = b.wallHeight ?? DEFAULT_BUILDING.wallHeight * upf;
      const storyH = wall / storiesOf(wall, upf);
      o.sill = Math.min(wall - o.height - 0.5 * upf, Math.floor(height / storyH) * storyH + o.sill);
    }
    const list = placeOpening(openingsOf(b), o, upf);
    updateItem(id, { openings: list } as Partial<BuildingItem>);
    setSelectedOpening({ id, index: list.length - 1 });
    setTimeout(() => saveHistory(), 50);
  };
  const removeOpening = (id: string, index: number) => {
    const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
    if (!b?.openings) return;
    updateItem(id, { openings: b.openings.filter((_, k) => k !== index) } as Partial<BuildingItem>);
    setSelectedOpening(null);
    setTimeout(() => saveHistory(), 50);
    showExportNotice("Removed it", "info", { label: "Undo", run: handleUndo });
  };

  const viewCallbacks: ViewCallbacks = {
    onSelect: id => {
      setSelectedId(id);
      setSelectedOpening(null);
      if (id) setMode("select");
    },
    onPlace: (tool, p) => {
      if (placeNewItemAt(tool, p.x, p.y)) setTimeout(() => saveHistory(), 50);
    },
    onTrace: p => traceRoofAt(p),
    onOpenPart: (id, shape) => {
      setMode("select");
      const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
      if (!b) return;
      const upf = planGeoRef?.unitsPerFoot ?? 1;
      const kind = openPartKindRef.current;
      const def = OPEN_PART_DEFAULTS[kind];
      let pts: { x: number; y: number }[];
      if ("edge" in shape) {
        // Along the whole wall clicked: set into the house (at most half its depth), or attached
        // outside it
        const outline = buildingLocalPoints(b);
        const xs = outline.map(p => p.x), ys = outline.map(p => p.y);
        const across = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
        pts = shape.outside ? partAlongEdge(outline, shape.edge, -def.depthFt * upf) : partAlongEdge(outline, shape.edge, Math.min(def.depthFt * upf, across / 2));
      } else {
        pts = shape.pts;
        const w = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y), d = Math.hypot(pts[2].x - pts[1].x, pts[2].y - pts[1].y);
        // Too small to be a porch: a slip of the mouse
        if (w < 3 * upf || d < 3 * upf) {
          showExportNotice(`Click a wall for a ${def.label.toLowerCase()} along it, or drag a bigger rectangle (at least 3 ft each way).`, "info");
          return;
        }
      }
      updateItem(id, { openParts: [...openPartsOf(b), { pts, kind, floor: def.floorFt * upf }] } as Partial<BuildingItem>);
      setTimeout(() => saveHistory(), 50);
    },
    onOpening: (id, p, height) => addOpening(id, p, height, openingKindRef.current),
    onContextMenu: info => {
      setCtxMenu(info);
      if (info.itemId) setSelectedId(info.itemId);
      if (info.handle?.kind === "opening" && info.itemId && info.handle.index !== undefined) setSelectedOpening({ id: info.itemId, index: info.handle.index });
    },
    onSelectOpening: (id, index) => setSelectedOpening({ id, index }),
    onToggleGable: (id, edge) => {
      const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
      if (!b) return;
      const upf = planGeoRef?.unitsPerFoot ?? 1;
      const next = toggleGableWall(b, edge, upf);
      updateItem(id, { gableWalls: next, roofType: buildingRoofKind(b, upf) === "flat" ? "hip" : b.roofType } as Partial<BuildingItem>);
      setTimeout(() => saveHistory(), 50);
    },
    onWing: (id, edge, p) => {
      setMode("select");
      const b = currentItemsRef.current.find(i => i.id === id) as BuildingItem | undefined;
      if (!b) return;
      const upf = planGeoRef?.unitsPerFoot ?? 1;
      const outline = buildingLocalPoints(b);
      const a = outline[edge], c = outline[(edge + 1) % outline.length];
      const len = Math.hypot(c.x - a.x, c.y - a.y);
      const dir = { x: (c.x - a.x) / len, y: (c.y - a.y) / len };
      const n = getEdgeOutwardNormal(outline, edge);
      // A wing about 60% of the wall wide (at most 28 ft), 16 ft deep, centered where clicked
      const width = Math.min(len * 0.6, 28 * upf), depth = 16 * upf;
      const t = Math.max(width / 2, Math.min(len - width / 2, (p.x - a.x) * dir.x + (p.y - a.y) * dir.y));
      const local = { x: a.x + dir.x * t + n.x * depth / 2, y: a.y + dir.y * t + n.y * depth / 2 };
      const r = rotatePoint(local, b.rotation);
      const wall = b.wallHeight ?? DEFAULT_BUILDING.wallHeight * upf;
      const stories = storiesOf(wall, upf);
      const wing = createItem("building", b.x + r.x, b.y + r.y, { unitsPerFoot: upf }) as BuildingItem;
      // Its local x runs along the wall; its ends (along the ridge) are the far wall and the one
      // against the house: gables, like a real wing
      const rot = b.rotation + (Math.atan2(dir.y, dir.x) * 180) / Math.PI;
      Object.assign(wing, {
        width,
        height: depth,
        points: rectanglePoints(width, depth),
        rotation: ((rot % 360) + 360) % 360,
        wallHeight: stories > 1 ? STORY_PRESETS[0].wallFt * upf : wall,
        color: b.color,
        mine: b.mine,
        label: `${b.label || "Building"} wing`,
        roofType: "gable",
        gableWalls: [0, 2]
      });
      setItems(prev => [...prev, wing]);
      setSelectedId(wing.id);
      setTimeout(() => saveHistory(), 50);
    },
    onAim: p => {
      if (!aimingCameraId) return;
      aimCameraAt(aimingCameraId, p);
      setAimingCameraId(null);
    },
    onChange: (id, patch) => updateItem(id, patch),
    onCommit: () => setTimeout(() => saveHistory(), 30),
    onInsertVertex: (id, p) => {
      handleInsertBuildingVertexAtPoint(id, p);
      setVertexInsertMode(false);
      setTimeout(() => saveHistory(), 50);
    },
    onTerrainBrush: (p, dt, lower, phase) => {
      const tool = terrainToolRef.current;
      if (tool === "paint") {
        // Saved at once, so an Undo straight after the stroke takes the whole stroke back.
        if (phase === "end") {
          paintLastRef.current = null;
          saveHistory();
          return;
        }
        // Painted along the way from where the brush was, so a quick stroke is one solid band
        const upf = planGeoRef?.unitsPerFoot ?? 1;
        const from = phase === "start" ? p : paintLastRef.current ?? p;
        groundPaintRef.current = paintStroke(groundPaintRef.current, from, p, paintBrushFtRef.current * upf, lower ? 0 : paintMaterialRef.current, upf);
        paintLastRef.current = p;
        return;
      }
      if (tool === "woods") {
        // Saved at once, so an Undo straight after the stroke takes the whole stroke back.
        if (phase === "end") saveHistory();
        else paintWoods(p, lower, dt);
        return;
      }
      if (phase === "end") {
        saveHistory(undefined, terrainHeightsRef.current);
        return;
      }
      if (phase === "start" && tool === "flatten" && terrainFlattenSampleRef.current) {
        const target = getGridHeight(p.x, p.y, terrainHeightsRef.current);
        setTerrainFlattenTarget(target);
        terrainFlattenTargetRef.current = target;
      }
      applyBrushStroke(p.x, p.y, tool, tool === "sculpt" && lower ? -1 : 1, dt);
      terrainHoverRef.current = { pointX: p.x, pointZ: p.y };
      updateElevationReadout(p.x, p.y);
    },
    onBackgroundDrag: (dx, dy, phase) => {
      if (phase === "move") setBgSettings(prev => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
      else setTimeout(() => saveHistory(), 30);
    },
    onHover: p => {
      if (p) {
        updateElevationReadout(p.x, p.y);
        updateCameraReadout(p.x, p.y);
        terrainHoverRef.current = { pointX: p.x, pointZ: p.y };
      } else {
        updateElevationReadout(-1, -1);
        if (cameraReadoutRef.current) cameraReadoutRef.current.style.opacity = "0";
      }
    },
    onPose: pose => {
      const next: ViewMode = pose === "top" ? "plan" : "iso3d";
      if (viewMode === "nvr" || viewMode === next) return;
      poseFromViewRef.current = true;
      setViewMode(next);
    },
    onInteraction: active => {
      interactingRef.current = active;
      setInteracting(active);
    }
  };

  // One-line hint for the active tool (status-bar style).
  const toolHint = (() => {
    if (mode === "add-wing") return "Click the wall the wing comes out of · Esc to stop";
    if (mode === "add-opening") return `Click a wall to put a ${OPENING_DEFAULTS[openingKind].label.toLowerCase()} there · Esc to stop`;
    if (mode === "add-open-part") return `Click just outside a wall to attach a ${OPEN_PART_DEFAULTS[openPartKind].label.toLowerCase()} to it, just inside to set one into the house, or drag its shape · Esc to cancel`;
    if (isTerrainMode && terrainTool === "woods") return "Woods: click and hold (or drag) to plant trees · Shift to clear them · Strength sets how dense";
    if (isTerrainMode && terrainTool === "paint") return "Paint ground: drag over the map to paint it · Shift to take the paint off";
    if (isTerrainMode) return "Terrain: click and hold to raise · Shift to lower · switch tool in the Terrain panel";
    if (vertexInsertMode) return "Click on an edge to add a corner";
    switch (mode) {
      case "add-camera": return "Click to place a camera · click next to a wall to mount it there · Esc to cancel";
      case "add-building": return "Click to place a building · then drag its corners to match the roof";
      case "trace-building": return backgroundImg ? "Click a roof on the map to trace it into a 3D building · Esc when done" : "Import your site first — this tool traces roofs from the satellite map";
      case "add-tree": return "Click to place a tree";
      case "add-parking": return "Click to place a vehicle";
      case "add-paving": return "Click to place it, then drag its corners to fit";
      case "add-fence": return "Click to place a fence, then drag its dots to bend it along your yard";
      case "add-label": return "Click to add a text label";
      case "add-target": return "Click a door, gate or driveway you want covered · Esc to cancel";
      case "add-recorder": return "Click where the recorder (NVR) goes, such as a closet or garage · Esc to cancel";
      case "measure": return "Click two points to measure · Shift+click to keep going · Esc when done";
      default:
        if (aimingCameraId) return "Click where the camera should look · Esc to cancel";
        if (selectedCamera) return "Drag the camera to move it · blue dot aims it · side dots widen · tip sets range · bar above sets height";
        if (selectedItem?.type === "building") return "Drag to move · corners reshape · pull an edge's middle dot to add a corner · bar on top sets height · ↻ rotates";
        if (selectedItem?.type === "paving") return (selectedItem as PavingItem).path
          ? "Drag to move · pull a dot along its middle to bend it · side square sets the width · ↻ rotates"
          : "Drag to move · corners reshape · pull an edge's middle dot to add a corner · ↻ rotates";
        if (selectedItem) return "Drag to move it · Delete removes it";
        return "Drag to pan · scroll or pinch to zoom · right-drag or Shift+drag to rotate and tilt";
    }
  })();

  // Guided workflow (header steps): what's done, and where each step takes you.
  // A step is ticked when it is really finished: the site is imported, the user moved on with
  // "Next", every protected spot is covered, or the report was downloaded. Adding one thing
  // doesn't finish a step.
  const allSpotsCovered = targetItems.length > 0 && targetItems.every(t => targetResults.get(t.id)?.met);
  const workflowStepsDone: Record<WorkflowStepId, boolean> = {
    // Done once the site is in the plan (finding the address isn't enough).
    site: !!backgroundImg || !!planGeoRef || completedSteps.includes("site"),
    buildings: completedSteps.includes("buildings"),
    cameras: completedSteps.includes("cameras") || allSpotsCovered,
    review: completedSteps.includes("review"),
    report: completedSteps.includes("report")
  };
  const WORKFLOW_ORDER: WorkflowStepId[] = ["site", "buildings", "cameras", "review", "report"];
  const activeStep: WorkflowStepId = activeStepChoice ?? WORKFLOW_ORDER.find(id => !workflowStepsDone[id]) ?? "report";
  // A step shows its panel (a workspace with that step's tools); it never locks the user in.
  // Show me (GlideLine's): a setting's step opened, its thing picked, the control pointed at
  const showMe = (t: Topic) => {
    if (!t.where) return;
    setPovCamId(null);
    if (narrow) setSheet("half");
    else setSidebarOpen(true);
    showSetting(t.where, {
      step: st => handleWorkflowStep(st),
      items: () => currentItemsRef.current,
      select: id => { setSelectedId(id); setIsRightPanelOpen(true); }
    }).then(problem => { if (problem) showExportNotice(problem, "info"); });
  };
  const handleWorkflowStep = (step: WorkflowStepId) => {
    setActiveStepChoice(step);
    setExportNotice(null);
    setSelectedId(null);
    setRightPanelMode("properties");
    setIsRightPanelOpen(true);
    if (mode !== "select") setMode("select");
    switch (step) {
      case "site":
        if (!workflowStepsDone.site) openElevationDialog();
        break;
      case "buildings":
      case "cameras":
        if (viewMode === "nvr") setViewMode("plan");
        break;
    }
  };
  const completeStep = (step: WorkflowStepId) => setCompletedSteps(prev => (prev.includes(step) ? prev : [...prev, step]));

  // Changes whenever anything visible in a camera view changes (used to refresh Monitor Wall tiles).
  const nvrSceneKey = useMemo(
    () => JSON.stringify([
      items.filter(i => i.type !== "label").map(i => [i.id, i.x, i.y, i.rotation, (i as any).wallHeight, (i as any).points, (i as any).height, (i as any).radius]),
      Object.keys(terrainHeights).length, terrainStats.min, terrainStats.max,
      backgroundImg ? backgroundImg.length : 0, bgSettings, sceneBackgroundImg ? sceneBackgroundImg.length : 0, gridSize
    ]),
    [items, terrainHeights, terrainStats.min, terrainStats.max, backgroundImg, bgSettings, sceneBackgroundImg, gridSize]
  );

  const selectedBuildingFont = selectedItem?.type === "building" ? getBuildingLabelFont(selectedItem as BuildingItem) : null;
  const cameraAspect = getCameraAspectValue(selectedCamera);
  // Drawn at the screen's pixel density so the picture is sharp.
  const cameraPreviewWidth = Math.round(previewWidth * Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1));
  const cameraPreviewHeight = Math.round(cameraPreviewWidth / cameraAspect);
  const cameraHFov = selectedCamera ? selectedCamera.hFov ?? selectedCamera.fov : 109;
  const mountType = selectedCamera?.mount?.type ?? "free";
  const workspaceRightPadding = "";
  const workspaceLayoutClass = "items-stretch justify-stretch";
  const nvrGridWidth = Math.max(320, (nvrSize.width || canvasSize.width) - 32);
  const demOverlayTransform = demPreview ? {
    x: demTransform.x,
    y: demTransform.y,
    scale: demTransform.scale,
    rotation: demTransform.rotation
  } : null;
  const demAlignCursor = demAlignTool === "move"
    ? "move"
    : demAlignTool === "scale"
      ? "nwse-resize"
      : demAlignTool === "rotate"
        ? "crosshair"
        : "grab";
  const demAlignStroke = demAlignTool === "rotate"
    ? "#38bdf8"
    : demAlignTool === "scale"
      ? "#f59e0b"
      : demAlignTool === "pan"
        ? "#94a3b8"
        : "#10b981";
  const showProjectSettings = rightPanelMode === "project" && isRightPanelOpen;
  // The right panel is an inspector: it shows only when there's something to inspect or set.
  const inspectorVisible = (!!selectedItem || showProjectSettings) && (!povCamId || povSettings);
  // (on a phone, picking something opens its panel to half the screen, and the map brings it into
  // view above the panel and the tool bar)
  useEffect(() => {
    if (!narrow || !inspectorVisible) return;
    setSheet(s => (s === "peek" ? "half" : s));
    if (selectedId) {
      const t = window.setTimeout(() => viewRef.current?.reveal(selectedId, 0, Math.round(window.innerHeight * 0.46) + 80), 260);
      return () => window.clearTimeout(t);
    }
  }, [narrow, inspectorVisible, selectedId]);
  const exportNoticeTone = exportNotice?.tone ?? "success";
  const exportNoticeClass =
    exportNoticeTone === "error"
      ? "border-red-500/50 text-red-100"
      : exportNoticeTone === "info"
        ? "border-white/15 text-slate-100"
        : "border-emerald-500/50 text-emerald-50";

  return (
    <div className="relative h-screen bg-zinc-950 font-sans text-slate-200 overflow-hidden w-full selection:bg-emerald-500/30">
      {exportNotice && (
        <div role="status" className={`absolute bottom-32 left-1/2 -translate-x-1/2 z-[70] w-max max-w-[min(36rem,calc(100%-2rem))] flex items-center gap-3 pl-4 pr-2 py-2 rounded-2xl border bg-zinc-900/95 text-sm font-medium leading-snug shadow-2xl backdrop-blur ${exportNoticeClass} animate-in fade-in slide-in-from-bottom-2`}>
          <span>{exportNotice.message}</span>
          {exportNotice.action && (
            <button
              onClick={() => { exportNotice.action?.run(); setExportNotice(null); }}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold whitespace-nowrap"
            >
              {exportNotice.action.label}
            </button>
          )}
          <button onClick={() => setExportNotice(null)} className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10" aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {showExportPanel && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden text-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Report</p>
                <h2 className="text-lg font-semibold text-slate-200">Report options</h2>
              </div>
              <button onClick={() => setShowExportPanel(false)} className="p-2 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase">Title</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={e => setProjectName(e.target.value)}
                  className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                />
              </div>

              {/* Export List Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-400 uppercase">
                    Report Views ({exportList.length} items)
                  </label>
                  {exportList.length > 0 && (
                    <button
                      onClick={() => setExportList([])}
                      className="text-xs text-red-500 hover:text-red-700"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                {exportList.length === 0 ? (
                  <div className="bg-white/5 border border-white/10 rounded-lg p-4 text-center text-slate-400 text-sm">
                    <p>No views picked yet</p>
                    <p className="text-xs mt-1">The PDF report includes the site plan, the coverage checklist, the camera list, a parts list and every camera's view automatically.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                    {exportList.map(item => (
                      <div key={item.id} className="relative group bg-zinc-800 rounded-lg overflow-hidden border border-white/5">
                        <div className="aspect-video w-full overflow-hidden">
                          <img
                            src={item.dataUrl}
                            alt={item.label}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <a
                            href={item.dataUrl}
                            download={`${item.label.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.png`}
                            className="p-2 bg-blue-500 hover:bg-blue-600 text-white rounded-full transition-colors shadow-lg"
                            title="Download Image"
                            onClick={e => e.stopPropagation()}
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => setExportList(prev => prev.filter(i => i.id !== item.id))}
                            className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-full transition-colors shadow-lg"
                            title="Remove"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="p-2 bg-zinc-800 absolute bottom-0 inset-x-0">
                          <p className="text-[10px] text-slate-300 truncate font-medium">{item.label}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <details className="group rounded-lg border border-white/10 px-3 py-2">
              <summary className="cursor-pointer text-xs font-semibold text-slate-300">Plan image options (size, margins, grid, legend)</summary>
              <div className="mt-3 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-400 uppercase">Image size (×)</label>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={exportOptions.scale}
                    onChange={e => setExportOptions({ ...exportOptions, scale: parseInt(e.target.value) })}
                    className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-400 uppercase">Margin (px)</label>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    value={exportOptions.padding}
                    onChange={e => setExportOptions({ ...exportOptions, padding: parseInt(e.target.value) })}
                    className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase">Include</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "includeGrid", label: "Grid" },
                    { key: "includeLegend", label: "Legend" },
                    { key: "includeTitle", label: "Title Block" }
                  ].map(option => {
                    const active = exportOptions[option.key as keyof typeof exportOptions];
                    return (
                      <button
                        key={option.key}
                        onClick={() =>
                          setExportOptions({
                            ...exportOptions,
                            [option.key]: !active
                          })
                        }
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${active ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200" : "bg-white/5 border-white/10 text-slate-400"
                          }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              </div>
              </details>
              <p className="text-xs text-slate-400">Tip: pick specific views with "Add to report" (3D Snapshot menu or the More menu); otherwise every camera's view is included.</p>
            </div>
            <div className="px-5 py-4 border-t border-white/10 bg-black/20 flex flex-wrap justify-end gap-2">
              <button
                onClick={() => setShowExportPanel(false)}
                className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  handleExportPng();
                  setShowExportPanel(false);
                }}
                className="px-4 py-2 text-sm font-semibold bg-slate-600 hover:bg-slate-700 text-white rounded-lg"
              >
                Plan image
              </button>
              <button
                onClick={() => {
                  handleExportReportPng();
                  setShowExportPanel(false);
                }}
                disabled={exportList.length === 0}
                className={`px-3 py-2 text-sm font-semibold rounded-lg ${exportList.length === 0
                  ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
              >
                Report image
              </button>
              <button
                onClick={() => {
                  handleExportReportPdf();
                  setShowExportPanel(false);
                }}
                className="px-3 py-2 text-sm font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
                title={exportList.length === 0 ? "Builds a full report: site plan, camera schedule and every camera's view" : "Report with your selected views and the camera schedule"}
              >
                PDF report
              </button>
            </div>
          </div>
        </div>
      )}
      {siteReady && !showElevationDialog && (
        <SiteReady {...siteReady} narrow={narrow}
          onLook={() => { setSiteReady(null); setViewMode("iso3d"); }}
          onStart={() => setSiteReady(null)} />
      )}
      {showElevationDialog && (
        <SiteImportDialog
          narrow={narrow}
          again={!!planGeoRef}
          query={elevationQuery}
          onQuery={setElevationQuery}
          suggestions={placeSuggestions}
          showSuggestions={showPlaceSuggestions}
          onShowSuggestions={setShowPlaceSuggestions}
          activeSuggestion={activeSuggestion}
          onActiveSuggestion={setActiveSuggestion}
          onSearch={s => void searchSiteLocation(s)}
          onLocate={useMyLocation}
          view={pickerView}
          fit={pickerFit}
          bounds={siteBounds}
          onBounds={bounds => {
            setSiteBounds(bounds);
            const c = selectionFromBounds(bounds, "");
            setSiteLocation(prev => ({ lat: c.center.lat, lon: c.center.lon, label: prev?.label || `${c.center.lat.toFixed(5)}, ${c.center.lon.toFixed(5)}` }));
            if (elevationStatus.state !== "loading") setElevationStatus({ state: "idle", message: "" });
          }}
          onSearchAgain={() => { setSiteBounds(null); setBuildingCandidates([]); setPickerDrawing(false); setElevationStatus({ state: "idle", message: "" }); }}
          placeName={(siteLocation?.label || elevationQuery || "").split(",")[0].trim()}
          drawing={pickerDrawing}
          onDrawing={setPickerDrawing}
          selectViewSignal={selectViewSignal}
          onSelectView={() => { setPickerDrawing(false); setSelectViewSignal(n => n + 1); }}
          imagery={elevationImagery}
          onImagery={setElevationImagery}
          hasOwnMap={!!backgroundImg}
          trees={importTreesCars}
          onTrees={setImportTreesCars}
          cars={importCars}
          onCars={setImportCars}
          buildings={importBuildings}
          onBuildings={setImportBuildings}
          osm={importOsm}
          onOsm={setImportOsm}
          growTrees={growTrees}
          onGrowTrees={setGrowTrees}
          treeMinFt={treeMinFt}
          onTreeMinFt={setTreeMinFt}
          crownScale={crownScale}
          onCrownScale={setCrownScale}
          survey={surveyHere}
          photos={photosHere}
          photo={photoPick}
          onPhoto={setPhotoPick}
          exaggeration={elevationExaggeration}
          onExaggeration={setElevationExaggeration}
          candidates={buildingCandidates}
          onToggleCandidate={toggleBuildingCandidate}
          onAllCandidates={keep => setAllBuildingCandidates(keep)}
          scan={buildingScan}
          align={buildingAlign}
          onNudge={nudgeBuildingCandidates}
          onAlignReset={resetBuildingCandidatePositions}
          status={elevationStatus}
          progress={importProgress}
          arrived={importArrived}
          onImport={() => void importSite()}
          onClose={() => setShowElevationDialog(false)}
          onUploadImage={() => fileInputRef.current?.click()}
          onUploadDem={() => demInputRef.current?.click()}
        />
      )}

      {showDemGuide && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden text-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">Terrain</p>
                <h2 className="text-lg font-semibold text-slate-200">Get Elevation (GeoTIFF DEM)</h2>
              </div>
              <button onClick={() => setShowDemGuide(false)} className="p-2 text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-3 text-sm text-slate-300">
              <div className="text-xs text-slate-400">
                Use the USGS National Map Downloader to get a GeoTIFF DEM for your site.
              </div>
              <ol className="list-decimal list-inside space-y-2">
                <li>
                  Open the downloader:
                  <a
                    href="https://apps.nationalmap.gov/downloader/"
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-emerald-300 hover:text-emerald-200 underline"
                  >
                    apps.nationalmap.gov/downloader
                  </a>
                </li>
                <li>Search for your address or location in the top‑right search box.</li>
                <li>Use the draw tool to outline the area you want (box or polygon).</li>
                <li>In the left panel, open the Elevation dataset.</li>
                <li>Select a DEM product and make sure the format is GeoTIFF.</li>
                <li>Add to cart, then download the GeoTIFF.</li>
                <li>Back in the app, click <span className="text-slate-200">Upload TIF</span> in Terrain Tools.</li>
                <li>Use <span className="text-slate-200">DEM Align</span> to line up the DEM with your screenshot.</li>
              </ol>
              <div className="text-xs text-slate-500">
                Tip: If your download is too large, reduce the area or pick a lower‑resolution DEM.
              </div>
            </div>
            <div className="px-5 py-4 border-t border-white/10 bg-zinc-900/60 flex justify-end">
              <button
                onClick={() => setShowDemGuide(false)}
                className="px-4 py-2 text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {vertexInsertMode && viewMode !== "nvr" && selectedId && (
        <div className="absolute left-1/2 bottom-10 -translate-x-1/2 rounded-full bg-emerald-600/90 px-4 py-2 text-xs font-semibold text-white shadow-xl z-50 backdrop-blur-md">
          Click an edge to insert a vertex.
        </div>
      )}
      {goToOpen && (
        <GoTo
          entries={[
            ...items.filter(i => i.type === "camera").map(i => ({ id: i.id, label: (i as CameraItem).label || "Camera", kind: "camera" as const })),
            ...items.filter(i => i.type === "target").map(i => ({ id: i.id, label: (i as TargetItem).label || "Spot", kind: "spot" as const, hint: "spot to protect" })),
            ...items.filter(i => i.type === "building").map((i, n) => ({ id: i.id, label: (i as BuildingItem).label?.trim() || `Building ${n + 1}`, kind: "building" as const })),
            ...STEPS.map((st, n) => ({ id: st.id, label: st.label, kind: "step" as const, hint: `step ${n + 1}` })),
            ...TOPICS.map(t => ({ id: t.id, label: t.title, kind: "help" as const, hint: t.where ? "show me" : "help", words: t.words }))
          ]}
          onHelp={id => { const t = TOPICS.find(x => x.id === id); if (t?.where) showMe(t); else setHelpOpen(id); }}
          onPick={id => { setPovCamId(null); selectFromList(id); }}
          onStep={st => { setPovCamId(null); handleWorkflowStep(st); }}
          onClose={() => setGoToOpen(false)}
        />
      )}
      {/* --- Left sidebar: the guided workflow (steps) --- */}
      {(narrow ? !inspectorVisible : sidebarOpen) && !povCamId && (
        <aside
          className={narrow
            ? "absolute inset-x-0 bottom-0 z-40 bg-zinc-900 border-t border-white/10 rounded-t-2xl shadow-2xl overflow-y-auto custom-scrollbar transition-[height] duration-200"
            : "absolute top-[70px] left-2.5 bottom-2.5 w-[22rem] z-30 rounded-2xl bg-zinc-900/95 ring-1 ring-white/10 shadow-xl overflow-y-auto custom-scrollbar"}
          style={narrow ? { height: sheetPx } : undefined}
          aria-label="Steps panel"
          data-sheet={narrow ? sheet : undefined}
        >
          {narrow && (
            <div className="sticky top-0 z-10 bg-zinc-900 pt-1.5 pb-2 px-3 border-b border-white/5">
              <SheetHandle sheet={sheet} onSheet={setSheet} />
              <nav aria-label="Step bar" className="flex gap-1 overflow-x-auto">
                {STEPS.map((st, i) => (
                  <button
                    key={st.id}
                    onClick={() => { setPovCamId(null); handleWorkflowStep(st.id); if (sheet === "peek") setSheet("half"); }}
                    aria-current={activeStep === st.id ? "step" : undefined}
                    className={`shrink-0 min-h-[44px] px-3 rounded-xl text-sm font-semibold flex items-center gap-1.5 ${activeStep === st.id ? "bg-emerald-600 text-white" : "bg-white/5 text-slate-300"}`}
                  >
                    <span className="text-[11px] opacity-70">{i + 1}</span> {st.label}
                  </button>
                ))}
              </nav>
            </div>
          )}
          <div className="p-5 flex flex-col gap-5">
                          <StepPanel
                step={activeStep}
                items={items}
                site={workflowStepsDone.site ? { details: siteDetails ?? undefined, label: siteLocation?.label, widthFt: canvasSize.width / (planGeoRef?.unitsPerFoot ?? 1), heightFt: canvasSize.height / (planGeoRef?.unitsPerFoot ?? 1), imagery: !!backgroundImg } : null}
                reportViews={exportList.length}
                showAllCones={frustumSettings.showAll !== false}
                onToggleCones={show => setFrustumSettings(prev => ({ ...prev, showAll: show }))}
                onSelect={selectFromList}
                onMine={(id, mine) => { updateItem(id, { mine } as Partial<CanvasItem>); }}
                onLook={lookThrough}
                startCardShown={viewMode === "plan" && items.length === 0 && !backgroundImg && !isTerrainMode && mode === "select"}
                onStep={handleWorkflowStep}
                onNext={(from, to) => { completeStep(from); handleWorkflowStep(to); }}
                onImportSite={openElevationDialog}
                onUploadBaseMap={() => fileInputRef.current?.click()}
                onTool={tool => { if (viewMode === "nvr") setViewMode("plan"); setMode(tool); }}
                onView={setViewMode}
                onReportPdf={handleExportReportPdf}
                onPlanPng={handleExportPng}
                onAddViewToReport={() => (viewMode === "iso3d" ? add3dToExportList() : addPlanToExportList())}
                onMoreReportOptions={() => setShowExportPanel(true)}
                onCamerasCsv={handleDownloadCamerasCsv}
                cabling={cabling && {
                  channels: cabling.summary.channels,
                  totalFt: cabling.summary.totalFt,
                  boxes: cabling.summary.boxes,
                  longest: cabling.summary.longest && { label: cabling.summary.longest.label, lengthFt: cabling.summary.longest.lengthFt },
                  tooLong: cabling.summary.tooLong.map(r => r.label)
                }}
                onPlaceRecorder={() => { if (viewMode !== "plan") setViewMode("plan"); setMode("add-recorder"); }}
                storage={{
                  widths: (items.filter(i => i.type === "camera") as CameraItem[]).map(c => c.resolutionWidth ?? DEFAULT_RESOLUTION_WIDTH),
                  days: recordDays,
                  mode: recordMode,
                  onDays: setRecordDays,
                  onMode: setRecordMode
                }}
                coverage={
                  <CoveragePanel
                    targets={targetItems}
                    results={targetResults}
                    cameras={items.filter(i => i.type === "camera") as CameraItem[]}
                    onAdd={() => { if (viewMode !== "plan") setViewMode("plan"); setMode("add-target"); }}
                    onSelect={selectFromList}
                    onUpdate={(id, patch) => { updateItem(id, patch); setTimeout(() => saveHistory(), 50); }}
                    onDelete={id => { deleteItem(id); setTimeout(() => saveHistory(), 50); }}
                    showBlindSpots={showBlindSpots}
                    onToggleBlindSpots={on => { setShowBlindSpots(on); if (on && viewMode !== "plan") setViewMode("plan"); }}
                    coveredFraction={blindSpots?.coveredFraction ?? null}
                    onSuggest={handleSuggestCameras}
                    onFix={fixSpot}
                    night={nightCoverage}
                    onToggleNight={setNightCoverage}
                    protectFrom={(() => {
                      const own = (items.filter(i => i.type === "building") as BuildingItem[]).filter(b => isOwnBuilding(b) && !b.openSides);
                      if (!own.length) return null;
                      const all = own.map(protectFrom);
                      return { doors: all.some(p => p.doors), windows: all.some(p => p.windows), driveways: all.some(p => p.driveways) };
                    })()}
                    onProtectFrom={(patch: Partial<ProtectFrom>) => {
                      setItems(prev => prev.map(i => (i.type === "building" && isOwnBuilding(i as BuildingItem) ? { ...i, protect: { ...protectFrom(i as BuildingItem), ...patch } } as CanvasItem : i)));
                      setTimeout(() => saveHistory(), 80);
                    }}
                  />
                }
              />
              <button
                onClick={() => {
                  setRightPanelMode("project");
                  setIsRightPanelOpen(true);
                }}
                className="text-xs text-slate-500 hover:text-slate-300 text-left"
              >
                Plan settings (name, grid, map, cones)…
              </button>
          </div>
        </aside>
      )}

      {/* --- Hidden file inputs --- */}
      <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleBackgroundUpload} />
      <input type="file" ref={elementImageInputRef} className="hidden" accept="image/*" onChange={handleElementImageUpload} />
      <input type="file" ref={projectInputRef} className="hidden" accept=".json,.zip" onChange={handleLoadProject} />
      <input type="file" ref={demInputRef} className="hidden" accept=".tif,.tiff" onChange={handleDemUpload} />

      {/* --- Top Header --- */}
      <AppHeader
        className={narrow ? "absolute top-0 left-0 right-0" : "absolute top-2.5 left-2.5 right-2.5"}
        floating={!narrow}
        showViews={!!povCamId}
        status={(() => {
          const spots = targetResults.size, met = [...targetResults.values()].filter(r => r.met).length;
          if (!spots) return items.some(i => i.type === "camera") ? { text: "No spots marked", tone: "none" as const, onClick: () => { setPovCamId(null); handleWorkflowStep("cameras"); setMode("add-target"); } } : null;
          return { text: met === spots ? `All ${spots} spot${spots === 1 ? "" : "s"} covered` : `${met} of ${spots} spots covered`, tone: met === spots ? "ok" as const : "warn" as const, onClick: () => { setPovCamId(null); handleWorkflowStep("review"); } };
        })()}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(v => !v)}
        onGoTo={() => setGoToOpen(true)}
        projectName={projectName}
        onRename={setProjectName}
        onNew={() => { void handleNewProject(); }}
        onOpen={() => projectInputRef.current?.click()}
        recentPlans={recentPlans}
        onRecentMenu={refreshRecentPlans}
        onOpenRecent={id => { void openRecentPlan(id); }}
        onDeleteRecent={id => { void deleteRecentPlan(id); }}
        onDuplicate={() => { void duplicatePlan(); }}
        onSave={handleSaveProject}
        stepsDone={workflowStepsDone}
        activeStep={activeStep}
        onStep={step => { setPovCamId(null); handleWorkflowStep(step); }}
        viewMode={viewMode}
        onViewMode={mode => { setPovCamId(null); setViewMode(mode); }}
        onSettings={() => { setRightPanelMode("project"); setIsRightPanelOpen(true); }}
        onUploadBaseMap={() => fileInputRef.current?.click()}
        onAddOverlay={() => elementImageInputRef.current?.click()}
        onAddViewToReport={() => (viewMode === "iso3d" ? add3dToExportList() : addPlanToExportList())}
        onShortcuts={() => setShowShortcuts(true)}
        onTour={() => setShowTour(true)}
        onHelp={() => setHelpOpen(true)}
      />
      {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}
      {helpOpen && (
        <HelpGuide
          start={typeof helpOpen === "string" ? helpOpen : undefined}
          onShow={t => { setHelpOpen(null); showMe(t); }}
          onShortcuts={() => { setHelpOpen(null); setShowShortcuts(true); }}
          onTour={() => { setHelpOpen(null); setShowTour(true); }}
          onClose={() => setHelpOpen(null)}
        />
      )}
      {showTour && <Tour onClose={() => setShowTour(false)} />}

      {demAlignMode && demPreview && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-2 rounded-full border border-white/10 bg-zinc-900/90 shadow-xl backdrop-blur">
          <span className="text-xs font-semibold text-slate-300 tracking-wide">DEM Align: drag on the mini-map</span>
          <div className="h-4 w-px bg-white/10" />
          {([
            { id: "move", label: "Move" },
            { id: "scale", label: "Scale" },
            { id: "rotate", label: "Rotate" },
            { id: "pan", label: "Pan View" }
          ] as { id: DemAlignTool; label: string }[]).map((tool) => (
            <button
              key={tool.id}
              onClick={() => setDemAlignTool(tool.id)}
              className={`px-2 py-1 rounded-full text-[11px] font-semibold border ${demAlignTool === tool.id
                ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
            >
              {tool.label}
            </button>
          ))}
          <div className="h-4 w-px bg-white/10" />
          <button
            onClick={() => {
              if (!demPreview) return;
              const baseW = backgroundImg ? bgSettings.width : canvasSize.width;
              const baseH = backgroundImg ? bgSettings.height : canvasSize.height;
              const scale = Math.min(baseW / demPreview.width, baseH / demPreview.height);
              const centerX = (backgroundImg ? bgSettings.x : 0) + baseW / 2;
              const centerY = (backgroundImg ? bgSettings.y : 0) + baseH / 2;
              setDemTransform({ x: centerX, y: centerY, scale, rotation: 0 });
            }}
            className="px-2 py-1 rounded-full text-[11px] font-semibold border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
          >
            Fit
          </button>
          <button
            onClick={() => {
              const centerX = canvasSize.width / 2;
              const centerY = canvasSize.height / 2;
              setDemTransform({ x: centerX, y: centerY, scale: 1, rotation: 0 });
            }}
            className="px-2 py-1 rounded-full text-[11px] font-semibold border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
          >
            Reset
          </button>
          <button
            onClick={() => setDemAlignMode(false)}
            className="px-2 py-1 rounded-full text-[11px] font-semibold border border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
          >
            Done
          </button>
        </div>
      )}

      {/* (the map: a rounded card in the frame, as GlideLine's; a phone's fills the screen under the bar) */}
      <div className={`absolute z-0 overflow-hidden ${narrow ? "" : "rounded-2xl ring-1 ring-white/10 shadow-xl"}`} style={narrow ? { top: 56, bottom: 0, left: 0, right: 0 } : { top: 70, bottom: 10, left: sidebarOpen && !povCamId ? 372 : 10, right: 10 }}>
        {(viewMode === "plan" || viewMode === "iso3d") && !povCamId && renderToolDock()}
        {/* While a tool is in use on a touch screen (no Esc or Enter there): Undo and Done above the
            tool bar (GlideLine's draw bar) */}
        {(viewMode === "plan" || viewMode === "iso3d") && !povCamId && (narrow || coarsePointer) && mode !== "select" && (
          <div role="toolbar" aria-label="Drawing" data-testid="draw-bar" className="absolute left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 rounded-full bg-zinc-900/95 ring-1 ring-white/10 p-1.5 shadow-2xl" style={{ bottom: (narrow ? sheetPx + 8 : 16) + 64 }}>
            <button onClick={handleUndo} disabled={!canUndo} className="h-11 px-4 rounded-full text-sm font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-35">Undo</button>
            <button onClick={() => setMode("select")} className="h-11 px-5 rounded-full text-sm font-bold bg-emerald-500 text-zinc-950 hover:bg-emerald-400">Done</button>
          </div>
        )}
        {(viewMode === "plan" || viewMode === "iso3d") && (isTerrainMode || (mode !== "select" && mode !== "measure" && mode !== "add-open-part" && mode !== "add-opening" && mode !== "add-wing")) && (
          <div className="absolute top-3 left-3 z-40 w-72 max-h-[calc(100%-6.5rem)] overflow-y-auto custom-scrollbar rounded-2xl border border-white/10 bg-zinc-900/95 p-4 shadow-2xl backdrop-blur" aria-label="Tool options">
              {isTerrainMode ? (
                <div className="flex flex-col gap-4" data-testid="terrain-panel">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-lg text-slate-100">Terrain</h2>
                    <button onClick={() => setIsTerrainMode(false)} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg" title="Done" aria-label="Done">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-col gap-0">
                  <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
                    <MapIcon className="w-4 h-4 text-emerald-500" />
                    Terrain Tools
                  </h3>

                  <div className="bg-white/5 rounded-lg p-3 border border-white/5 space-y-3">
                    <button
                      onClick={openElevationDialog}
                      className="w-full py-2.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 transition-colors"
                    >
                      {hasTerrain ? "Re-import Elevation" : "Get Real Elevation (1 click)"}
                    </button>
                    {siteLocation && (
                      <div className="text-[10px] text-slate-400 truncate" title={siteLocation.label}>
                        Site: {siteLocation.label}
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Show Elevation</label>
                      <div className="grid grid-cols-3 gap-1">
                        {([
                          { id: "off", label: "Off" },
                          { id: "contours", label: "Contours" },
                          { id: "shaded", label: "Shaded" }
                        ] as { id: ElevationOverlayMode; label: string }[]).map(opt => (
                          <button
                            key={opt.id}
                            onClick={() => setElevationOverlay(opt.id)}
                            className={`py-1.5 rounded text-[10px] font-semibold border transition-colors ${elevationOverlay === opt.id
                              ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                              }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {hasTerrain && (
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>Relief: {formatElevation(terrainStats.relief)} · contours every {contourInterval} ft</span>
                        <button onClick={clearTerrain} className="px-2 py-0.5 rounded border border-white/10 bg-white/5 text-slate-300 hover:bg-red-500/20 hover:text-red-200">
                          Clear
                        </button>
                      </div>
                    )}

                    <p className="text-[10px] text-slate-400 text-center leading-relaxed pt-2 border-t border-white/5">
                      Or sculpt by hand: click and hold to paint terrain (2D or 3D). Hold Shift to lower.
                    </p>

                    <details className="rounded-lg border border-white/10 bg-white/5 px-2 py-2">
                      <summary className="cursor-pointer text-[10px] font-semibold text-slate-300">
                        Use your own GeoTIFF instead (advanced)
                      </summary>
                      <div className="mt-2 space-y-2 text-[10px] text-slate-400">
                        <div><span className="font-semibold text-slate-300">Satellite image:</span> open your map source in a browser, take a screenshot, then click <span className="text-slate-200">Base Map</span> to upload.</div>
                        <div>
                          <span className="font-semibold text-slate-300">Elevation (GeoTIFF DEM):</span> download from USGS 3DEP (The National Map Downloader), then click <span className="text-slate-200">Upload TIF</span>.
                        </div>
                        <div>
                          <a
                            href="https://apps.nationalmap.gov/downloader/"
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-300 hover:text-emerald-200 underline"
                          >
                            apps.nationalmap.gov/downloader
                          </a>
                        </div>
                        <div>Use <span className="text-slate-200">DEM Align</span> to line up the elevation with your screenshot.</div>
                        <button
                          onClick={() => setShowDemGuide(true)}
                          className="w-full mt-1 px-2 py-1 rounded border border-white/10 bg-white/5 text-[10px] text-slate-200 hover:bg-white/10"
                        >
                          Open Step-by-Step Guide
                        </button>
                      </div>
                    </details>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-slate-400">Tool</label>
                      <div className="grid grid-cols-4 gap-2">
                        <button
                          onClick={() => setTerrainTool("sculpt")}
                          className={`py-2 rounded text-[11px] font-semibold border transition-colors ${terrainTool === "sculpt"
                            ? "bg-amber-500/20 border-amber-400/40 text-amber-200"
                            : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                            }`}
                        >
                          Sculpt
                        </button>
                        <button
                          onClick={() => setTerrainTool("smooth")}
                          className={`py-2 rounded text-[11px] font-semibold border transition-colors ${terrainTool === "smooth"
                            ? "bg-sky-500/20 border-sky-400/40 text-sky-200"
                            : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                            }`}
                        >
                          Smooth
                        </button>
                        <button
                          onClick={() => setTerrainTool("flatten")}
                          className={`py-2 rounded text-[11px] font-semibold border transition-colors ${terrainTool === "flatten"
                            ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                            : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                            }`}
                        >
                          Flatten
                        </button>
                        <button
                          onClick={() => setTerrainTool("woods")}
                          className={`py-2 rounded text-[11px] font-semibold border transition-colors ${terrainTool === "woods"
                            ? "bg-green-500/20 border-green-400/40 text-green-200"
                            : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                            }`}
                          title="Brush in wooded areas: plants trees (Shift: clears them)"
                        >
                          Woods
                        </button>
                      </div>
                      <button
                        onClick={() => setTerrainTool("paint")}
                        aria-pressed={terrainTool === "paint"}
                        className={`w-full py-2 rounded text-[11px] font-semibold border transition-colors ${terrainTool === "paint"
                          ? "bg-lime-500/20 border-lime-400/40 text-lime-200"
                          : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                          }`}
                        title="Paint grass, dirt, gravel, mulch, concrete or asphalt on the ground (Shift: takes it off)"
                      >
                        Paint ground
                      </button>
                      {terrainTool === "paint" && (
                        <div className="pt-1 space-y-2">
                          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Ground material">
                            {GROUND_MATERIALS.map((m, i) => (
                              <button
                                key={m.id}
                                onClick={() => setPaintMaterial(i + 1)}
                                aria-pressed={paintMaterial === i + 1}
                                className={`flex items-center gap-1.5 px-1.5 py-1 rounded text-[10px] font-semibold border ${paintMaterial === i + 1 ? "bg-lime-500/20 border-lime-400/40 text-lime-100" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"}`}
                              >
                                <span className="w-3 h-3 rounded-sm shrink-0 border border-black/30" style={{ background: m.color }} />
                                {m.label}
                              </button>
                            ))}
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                              <span>Brush size</span>
                              <span className="text-emerald-400">{paintBrushFt} ft</span>
                            </div>
                            <input
                              type="range"
                              aria-label="Paint brush size"
                              min={1}
                              max={25}
                              step={1}
                              value={paintBrushFt}
                              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-lime-500"
                              onChange={e => setPaintBrushFt(parseInt(e.target.value))}
                              onPointerDown={e => e.stopPropagation()}
                            />
                          </div>
                          <p className="text-[10px] text-slate-500">Drag over the map to paint; Shift takes the paint off (back to the photo).</p>
                          {Object.keys(groundPaint).length > 0 && (
                            <button
                              onClick={() => { setGroundPaint({}); setTimeout(() => saveHistory(), 50); }}
                              className="w-full py-1 rounded text-[10px] font-semibold border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                            >
                              Clear all painted ground
                            </button>
                          )}
                        </div>
                      )}
                      {terrainTool === "woods" && (
                        <div className="pt-1 space-y-1">
                          <div className="grid grid-cols-3 gap-1" role="group" aria-label="Kind of woods">
                            {(["mixed", "broadleaf", "conifer"] as const).map(k => (
                              <button
                                key={k}
                                onClick={() => setWoodsMix(k)}
                                aria-pressed={woodsMix === k}
                                className={`py-1 rounded text-[10px] font-semibold border ${woodsMix === k ? "bg-green-500/20 border-green-400/40 text-green-200" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"}`}
                              >
                                {k === "mixed" ? "Mixed" : k === "broadleaf" ? "Broadleaf" : "Pine"}
                              </button>
                            ))}
                          </div>
                          <p className="text-[10px] text-slate-500">Hold and drag over the map to plant trees; Shift clears them. Strength sets how dense.</p>
                        </div>
                      )}
                    </div>

                    {terrainTool !== "paint" && (<>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                        <span>Brush Size</span>
                        <span className="text-emerald-400">{terrainBrushSize} tiles</span>
                      </div>
                      <input
                        type="range"
                        min={TERRAIN_BRUSH_MIN}
                        max={TERRAIN_BRUSH_MAX}
                        step={1}
                        value={terrainBrushSize}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                        onChange={(e) => setTerrainBrushSize(parseInt(e.target.value))}
                        onPointerDown={(e) => e.stopPropagation()}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                        <span>Strength</span>
                        <span className="text-emerald-400">{terrainBrushStrength}</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        step={5}
                        value={terrainBrushStrength}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                        onChange={(e) => setTerrainBrushStrength(parseInt(e.target.value))}
                        onPointerDown={(e) => e.stopPropagation()}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                        <span>Falloff</span>
                        <span className="text-emerald-400">{terrainBrushFalloff.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={TERRAIN_FALLOFF_MIN}
                        max={TERRAIN_FALLOFF_MAX}
                        step={0.1}
                        value={terrainBrushFalloff}
                        className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                        onChange={(e) => setTerrainBrushFalloff(parseFloat(e.target.value))}
                        onPointerDown={(e) => e.stopPropagation()}
                      />
                    </div>
                    </>)}

                    {terrainTool === "flatten" && (
                      <div className="space-y-2 pt-2 border-t border-white/5">
                        <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-400">
                          <span>Flatten Target</span>
                          <span className="text-emerald-400">{Math.round(terrainFlattenTarget)}</span>
                        </div>
                        <input
                          type="number"
                          value={Math.round(terrainFlattenTarget)}
                          onChange={(e) => setTerrainFlattenTarget(parseInt(e.target.value || "0", 10))}
                          className="w-full px-2 py-1 rounded bg-white/5 border border-white/10 text-xs text-slate-200"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            onClick={() => setTerrainFlattenSample(v => !v)}
                            className={`py-1.5 rounded text-[10px] font-semibold border transition-colors ${terrainFlattenSample
                              ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                              : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                              }`}
                          >
                            {terrainFlattenSample ? "Sample On" : "Sample Off"}
                          </button>
                          <button
                            onClick={() => {
                              const hover = terrainHoverRef.current;
                              if (hover) setTerrainFlattenTarget(getGridHeight(hover.pointX, hover.pointZ));
                            }}
                            className="py-1.5 rounded text-[10px] font-semibold border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                          >
                            Pick
                          </button>
                          <button
                            onClick={() => setTerrainFlattenTarget(0)}
                            className="py-1.5 rounded text-[10px] font-semibold border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                          >
                            Zero
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 pt-3 border-t border-white/5">
                      <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-400">
                        <span>DEM Elevation</span>
                        <button
                          onClick={() => demInputRef.current?.click()}
                          className="px-2 py-1 rounded border border-white/10 bg-white/5 text-[10px] text-slate-200 hover:bg-white/10"
                        >
                          Upload TIF
                        </button>
                      </div>

                      {demData ? (
                        <div className="text-[10px] text-slate-400 space-y-1">
                          <div className="truncate">{demData.name}</div>
                          <div>{demData.width}x{demData.height} px • min {demData.min.toFixed(2)} max {demData.max.toFixed(2)}</div>
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-500">No DEM loaded.</div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-400">
                          <span>Alignment</span>
                          <button
                            onClick={() => {
                              setDemAlignMode(v => !v);
                              setDemAlignTool("move");
                            }}
                            className="px-2 py-1 rounded border border-white/10 bg-white/5 text-[10px] text-slate-200 hover:bg-white/10"
                          >
                            {demAlignMode ? "Close Align" : "Open Align"}
                          </button>
                        </div>

                        {demAlignMode && (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              {([
                                { id: "move", label: "Move" },
                                { id: "scale", label: "Scale" },
                                { id: "rotate", label: "Rotate" },
                                { id: "pan", label: "Pan View" }
                              ] as { id: DemAlignTool; label: string }[]).map((tool) => (
                                <button
                                  key={tool.id}
                                  onClick={() => setDemAlignTool(tool.id)}
                                  className={`px-2 py-1 rounded text-[10px] font-semibold border ${demAlignTool === tool.id
                                    ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                                    : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                                    }`}
                                >
                                  {tool.label}
                                </button>
                              ))}
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                                <span>Overlay Scale</span>
                                <span className="text-emerald-400">{Math.round(demTransform.scale * 100)}%</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="range"
                                  min={0.1}
                                  max={10}
                                  step={0.05}
                                  value={demTransform.scale}
                                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                  onChange={(e) => {
                                    const next = clamp(parseFloat(e.target.value), 0.1, 50);
                                    setDemTransform(prev => ({ ...prev, scale: next }));
                                  }}
                                  onPointerDown={(e) => e.stopPropagation()}
                                />
                                <input
                                  type="number"
                                  min={0.1}
                                  step={0.1}
                                  value={demTransform.scale}
                                  onChange={(e) => {
                                    const next = clamp(parseFloat(e.target.value || "1"), 0.1, 50);
                                    setDemTransform(prev => ({ ...prev, scale: next }));
                                  }}
                                  className="w-16 px-2 py-1 rounded bg-white/5 border border-white/10 text-[10px] text-slate-200"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <button
                                onClick={() => {
                                  if (!demPreview) return;
                                  const baseW = backgroundImg ? bgSettings.width : canvasSize.width;
                                  const baseH = backgroundImg ? bgSettings.height : canvasSize.height;
                                  const scale = Math.min(baseW / demPreview.width, baseH / demPreview.height);
                                  const centerX = (backgroundImg ? bgSettings.x : 0) + baseW / 2;
                                  const centerY = (backgroundImg ? bgSettings.y : 0) + baseH / 2;
                                  setDemTransform({ x: centerX, y: centerY, scale, rotation: 0 });
                                }}
                                className="px-2 py-1 rounded border border-white/10 bg-white/5 text-[10px] text-slate-200 hover:bg-white/10"
                              >
                                Fit to Map
                              </button>
                              <button
                                onClick={() => {
                                  const centerX = canvasSize.width / 2;
                                  const centerY = canvasSize.height / 2;
                                  setDemTransform({ x: centerX, y: centerY, scale: 1, rotation: 0 });
                                }}
                                className="px-2 py-1 rounded border border-white/10 bg-white/5 text-[10px] text-slate-200 hover:bg-white/10"
                              >
                                Reset
                              </button>
                            </div>

                            <div className="text-[10px] text-slate-500">
                              Drag on the overlay with the selected tool. Alt pans the view. Shift snaps rotation. In 3D view, use the mini-map.
                            </div>
                          </>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                          <span>Scale</span>
                          <span className="text-emerald-400">{demScale.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={10}
                          step={0.1}
                          value={demScale}
                          className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                          onChange={(e) => setDemScale(parseFloat(e.target.value))}
                          onPointerDown={(e) => e.stopPropagation()}
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                          <span>Offset</span>
                          <span className="text-emerald-400">{demOffset.toFixed(2)}</span>
                        </div>
                        <input
                          type="number"
                          value={demOffset}
                          onChange={(e) => setDemOffset(parseFloat(e.target.value || "0"))}
                          className="w-full px-2 py-1 rounded bg-white/5 border border-white/10 text-xs text-slate-200"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] uppercase font-bold text-slate-400">
                          <span>Overlay Opacity</span>
                          <span className="text-emerald-400">{demOverlayOpacity.toFixed(2)}</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={demOverlayOpacity}
                          className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                          onChange={(e) => setDemOverlayOpacity(parseFloat(e.target.value))}
                          onPointerDown={(e) => e.stopPropagation()}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-[10px] text-slate-300">
                          <input
                            type="checkbox"
                            checked={demAutoApply}
                            onChange={(e) => setDemAutoApply(e.target.checked)}
                          />
                          Auto Apply
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-[10px] text-slate-300">
                          <input
                            type="checkbox"
                            checked={demNormalize}
                            onChange={(e) => setDemNormalize(e.target.checked)}
                          />
                          Normalize (min = 0)
                        </label>
                        <button
                          onClick={() => applyDemToTerrain()}
                          disabled={!demData}
                          className={`px-2 py-1 rounded text-[10px] font-semibold border ${demData
                            ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                            : "border-white/10 bg-white/5 text-slate-500 cursor-not-allowed"
                            }`}
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                </div>
              ) : mode !== "select" ? (
                <ToolPanel
                  mode={mode}
                  defaults={toolDefaults}
                  onDefaults={patch => setToolDefaults(prev => ({ ...prev, ...patch }))}
                  onDone={() => setMode("select")}
                  hasSatellite={!!backgroundImg}
                />
              ) : null}
          </div>
        )}
        {/* --- Main Workspace --- */}
        <div className={`w-full h-full relative overflow-auto bg-zinc-950 flex ${workspaceLayoutClass} ${workspaceRightPadding} custom-scrollbar`}>
          <div className="bg-zinc-900 relative overflow-hidden w-full h-full">
            {ctxMenu && createPortal(renderContextMenu(ctxMenu), document.body)}
            <SiteViewport
              doc={viewDoc}
              selectedId={selectedId}
              tool={viewTool}
              callbacks={viewCallbacks}
              pose={viewMode === "iso3d" ? "tilt" : "top"}
              poseSignal={poseSignal}
              hidden={viewMode === "nvr"}
              actions={selectedItem && mode === "select" && !isTerrainMode && !interacting ? {
                duplicate: duplicateSelected,
                rotate: selectedItem.locked || selectedItem.type === "target" || selectedItem.type === "recorder" || (selectedCamera?.mount?.type === "building") ? undefined : () => rotateSelected(15),
                look: selectedCamera ? () => lookThrough(selectedCamera.id) : undefined,
                remove: selectedItem.locked ? undefined : () => { deleteItem(selectedItem.id); setTimeout(() => saveHistory(), 50); },
                zoomTo: zoomToSelection,
                locked: !!selectedItem.locked,
                toggleLock: () => toggleLock(selectedItem.id),
                // Locked houses stay editable (windows, doors, porches, roof): only their place is fixed
                extra: selectedItem.type === "building" ? renderBuildingQuickBar(selectedItem as BuildingItem) : undefined,
                only: selectedItem.type === "building" && selectedOpening?.id === selectedItem.id && !!(selectedItem as BuildingItem).openings?.[selectedOpening.index]
              } : null}
              snapshot={{ download: handleExportCurrent3d, addToReport: add3dToExportList }}
              onReady={v => { viewRef.current = v; }}
              povId={povCamera ? povCamera.id : null}
              povUi={povCamera && (
                <CameraLook
                  cameras={cameraItems.map((c, i) => ({ id: c.id, number: i + 1, label: c.label, color: c.color, thumb: povThumbs[c.id] }))}
                  currentId={povCamera.id}
                  aspect={getCameraAspectValue(povCamera)}
                  details={povDetails}
                  onSwitch={lookThrough}
                  onExit={() => setPovCamId(null)}
                  onAddToReport={() => addCameraViewToExportList(povCamera, povNight)}
                  night={povNight}
                  onNight={setPovNight}
                  settingsOpen={inspectorVisible}
                  onSettings={() => setPovSettings(v => !v)}
                  rightInset={inspectorVisible && !narrow ? 330 : 0}
                  onAim={(rotation, pitch) => updateItem(povCamera.id, { rotation, pitch } as Partial<CameraItem>)}
                />
              )}
              rightInset={inspectorVisible && !narrow ? 330 : 0}
              controlsTop={narrow ? 12 : 58}
            />
            {/* The view switch at the map's top right (GlideLine's), the map's controls under it */}
            {!narrow && !povCamId && (
              <div className="absolute top-2.5 z-30 flex items-center rounded-xl bg-zinc-900/90 ring-1 ring-white/10 p-1 shadow-lg backdrop-blur" role="tablist" aria-label="View" style={{ right: 10 + (inspectorVisible ? 330 : 0) }}>
                {([
                  { id: "plan", label: "2D", title: "Plan view (2)" },
                  { id: "iso3d", label: "3D", title: "3D view (3)" },
                  { id: "nvr", label: <LayoutGrid className="w-4 h-4" />, title: "Camera wall: every camera's view" }
                ] as { id: ViewMode; label: React.ReactNode; title: string }[]).map(v => (
                  <button key={v.id} role="tab" title={v.title} aria-selected={viewMode === v.id} onClick={() => { setPovCamId(null); setViewMode(v.id); }}
                    className={`px-3 h-8 flex items-center rounded-lg text-sm font-bold transition-colors ${viewMode === v.id ? "bg-white/[0.14] text-white" : "text-slate-400 hover:text-white"}`}>
                    {v.label}
                  </button>
                ))}
              </div>
            )}
                {demAlignMode && demPreview && (
                  <div className="absolute top-4 left-4 z-40 w-80 rounded-xl border border-white/10 bg-zinc-900/90 shadow-xl backdrop-blur">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
                      <div className="text-[11px] font-semibold text-slate-200">DEM Align Mini-Map</div>
                      <div className="text-[10px] text-slate-400">{demAlignTool.toUpperCase()}</div>
                    </div>
                    <svg
                      ref={demMiniRef}
                      width="100%"
                      height="220"
                      viewBox={`0 0 ${canvasSize.width} ${canvasSize.height}`}
                      className="block bg-zinc-950"
                      onMouseMove={handleDemMiniMouseMove}
                      onMouseUp={handleDemMiniMouseUp}
                      onMouseLeave={handleDemMiniMouseUp}
                    >
                      <rect x={0} y={0} width={canvasSize.width} height={canvasSize.height} fill="#0b0f19" />
                      {backgroundImg && (
                        <image
                          href={backgroundImg}
                          x={bgSettings.x}
                          y={bgSettings.y}
                          width={bgSettings.width}
                          height={bgSettings.height}
                          preserveAspectRatio="none"
                          opacity={bgSettings.opacity}
                        />
                      )}
                      {demOverlayTransform && (
                        <g
                          transform={`translate(${demOverlayTransform.x} ${demOverlayTransform.y}) rotate(${demOverlayTransform.rotation}) scale(${demOverlayTransform.scale}) translate(${-demPreview.width / 2} ${-demPreview.height / 2})`}
                        >
                          <image
                            href={demPreview.url}
                            x={0}
                            y={0}
                            width={demPreview.width}
                            height={demPreview.height}
                            opacity={demOverlayOpacity}
                            preserveAspectRatio="none"
                            className="pointer-events-none"
                          />
                          <rect
                            x={0}
                            y={0}
                            width={demPreview.width}
                            height={demPreview.height}
                            fill="rgba(15, 23, 42, 0.08)"
                            stroke={demAlignStroke}
                            strokeWidth="2"
                            strokeDasharray={demAlignTool === "rotate" ? "8 6" : demAlignTool === "scale" ? "4 4" : "0"}
                            style={{ cursor: demAlignCursor }}
                            onMouseDown={(e) => {
                              if (e.altKey || demAlignTool === "pan") return;
                              e.stopPropagation();
                              const pos = getMiniSvgMousePos(e);
                              setDemTransformDrag({
                                mode: demAlignTool,
                                startMouse: pos,
                                startTransform: demTransform
                              });
                            }}
                          />
                          <text
                            x={demPreview.width / 2}
                            y={-10}
                            textAnchor="middle"
                            fontSize="12"
                            fill={demAlignStroke}
                            className="font-semibold select-none"
                          >
                            DEM ALIGN
                          </text>
                        </g>
                      )}
                    </svg>
                  </div>
                )}
            {viewMode === "nvr" && (
              <div ref={nvrContainerRef} className="absolute inset-0 z-10 bg-zinc-950 flex flex-col overflow-hidden">
                <div className="w-full h-full p-4 overflow-auto custom-scrollbar">
                  {items.filter(i => i.type === 'camera').length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-500">
                      <LayoutGrid className="w-12 h-12 mb-4 opacity-20" />
                      <p>No cameras found. Add cameras to see the Monitor Wall.</p>
                    </div>
                  ) : (
                    <>
                      {/* @ts-ignore */}
                      <GridLayout
                        className="layout"
                        layout={nvrLayout}
                        cols={NVR_COLS}
                        rowHeight={nvrRowHeight}
                        width={nvrGridWidth}
                        onLayoutChange={onLayoutChange}
                        isDraggable={viewMode === 'nvr'}
                        isResizable={viewMode === 'nvr'}
                        draggableCancel=".no-drag"
                        margin={[NVR_MARGIN, NVR_MARGIN]}
                      >
                        {items.filter(i => i.type === 'camera').map(cam => (
                          <div
                            key={cam.id}
                            className="relative group"
                            onClick={() => {
                              setSelectedId(cam.id);
                              setRightPanelMode("properties");
                              setIsRightPanelOpen(true);
                            }}
                          >
                            <NVRCard
                              camera={cam as CameraItem}
                              renderFn={renderCameraViewToDataUrl}
                              sceneKey={nvrSceneKey}
                              aspect={getCameraAspectValue(cam as CameraItem)}
                              onMaximize={() => lookThrough(cam.id)}
                              onExport={() => addCameraViewToExportList(cam as CameraItem)}
                            />
                          </div>
                        ))}
                      </GridLayout>
                    </>
                  )}
                </div>
              </div>
            )}

            {viewMode !== "nvr" && toolHint && !povCamId && (
              <div className="absolute bottom-[5.25rem] left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                <div className="rounded-full bg-zinc-900/90 border border-white/10 shadow-lg px-4 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap">
                  {toolHint}
                </div>
              </div>
            )}

            {viewMode === "plan" && items.length === 0 && !backgroundImg && !isTerrainMode && mode === "select" && (
              <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none" style={narrow ? { bottom: sheetPx + 76 } : undefined}>
                {/* (GlideLine's start card: what the app is for, one big way in, and the other ways under it) */}
                <div className="pointer-events-auto w-[27rem] max-w-[90%] rounded-[22px] ring-1 ring-white/10 bg-zinc-900/95 shadow-2xl p-6 max-md:p-4 flex flex-col gap-2.5 text-center">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                    <Camera className="w-6 h-6" />
                  </div>
                  <div className="mb-1.5">
                    <h2 className="text-[19px] font-bold text-slate-50">Start your camera plan</h2>
                    <p className="text-[13.5px] text-slate-400 mt-1">Bring in your property, place cameras, and see exactly what each one will see.</p>
                  </div>
                  <button onClick={openElevationDialog} data-testid="start-find" className="w-full h-12 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[15px] font-bold text-zinc-950 inline-flex items-center justify-center gap-2">
                    <Home className="w-[18px] h-[18px]" /> Find my property
                  </button>
                  <button onClick={() => setMode("add-camera")} className="w-full h-11 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-sm font-semibold text-slate-100">
                    Start on a blank grid
                  </button>
                  <button onClick={() => fileInputRef.current?.click()} className="w-full h-10 rounded-full text-[13px] font-semibold text-slate-300 hover:text-white hover:bg-white/[0.06]">
                    Upload a map or floor plan
                  </button>
                  <button onClick={() => setShowTour(true)} className="text-[13px] font-semibold text-emerald-300 hover:text-emerald-200 mt-0.5">
                    New here? Show me around
                  </button>
                </div>
              </div>
            )}

            {(viewMode === "plan" || viewMode === "iso3d") && !povCamId && (
              <div className="absolute left-4 z-30 flex flex-col items-start gap-2 pointer-events-none" style={{ bottom: narrow ? sheetPx + 72 : 16 }}>
                <div
                  ref={cameraReadoutRef}
                  data-testid="camera-readout"
                  className="rounded-full bg-zinc-900/90 px-3 py-1 text-xs font-semibold text-slate-200 shadow border border-white/10 transition-opacity"
                  style={{ opacity: 0 }}
                />
                <div
                  ref={elevationReadoutRef}
                  className="rounded-full bg-zinc-900/90 px-3 py-1 text-xs font-semibold text-slate-200 shadow border border-white/10 transition-opacity"
                  style={{ opacity: 0 }}
                />
                {items.some(i => i.type === "camera") && (
                  <div className="rounded-xl bg-zinc-900/90 border border-white/10 shadow-lg px-3 py-2 text-[10px] text-slate-300 pointer-events-auto space-y-1.5">
                    <label className="flex items-center justify-between gap-3 cursor-pointer font-semibold text-slate-200">
                      Coverage zones
                      <input type="checkbox" checked={showDoriZones} onChange={e => setShowDoriZones(e.target.checked)} className="accent-emerald-500" />
                    </label>
                    {/* (on a phone, the colors' key only while the panel is small: the map is small) */}
                    {showDoriZones && !(narrow && sheet !== "peek") && (
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                        {DORI_LEVELS.map(level => (
                          <span key={level.id} className="flex items-center gap-1.5" title={level.hint}>
                            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: level.color }} />
                            {level.label}
                          </span>
                        ))}
                        <span className="flex items-center gap-1.5 col-span-2" title="Too close/steep for the camera to see">
                          <span className="w-2.5 h-2.5 rounded-sm border border-dashed border-slate-400" />
                          Gap at the camera = blind spot under it
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {(siteLocation || backgroundImg || hasTerrain) && (
                  <div className="relative pointer-events-auto">
                    <button
                      data-popover-toggle
                      onClick={() => setSunOpen(o => !o)}
                      aria-expanded={sunOpen}
                      aria-label="Map settings"
                      className="flex items-center gap-1.5 rounded-lg bg-zinc-900/90 border border-white/10 shadow-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-zinc-800"
                      title="How the map looks: sun and time of day, ground texture, roofs, elevation"
                    >
                      <Layers className="w-3.5 h-3.5 text-emerald-300" />
                      Map
                      {siteLocation && (
                        <span className="flex items-center gap-1 text-slate-400 font-medium">
                          <Sun className="w-3 h-3 text-amber-300" />
                          {sunMode === "afternoon" ? "Afternoon" : sunMode === "now" ? "Now" : sunMoment.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          {sunNow && sunNow.altitude <= 0 && <span>· night</span>}
                        </span>
                      )}
                    </button>
                    {sunOpen && (
                      <div data-popover className="absolute bottom-full mb-2 left-0 w-80 rounded-xl border border-white/10 bg-zinc-900 shadow-2xl p-3 space-y-3 z-50" data-testid="map-panel">
                        {siteLocation && (
                          <div className="space-y-2.5" data-testid="sun-panel">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-semibold text-slate-100">Sun and shadows</div>
                          <div className="flex gap-1">
                            {(["afternoon", "now"] as const).map(m => (
                              <button key={m} onClick={() => { setSunMode(m); setNowTick(Date.now()); }} aria-pressed={sunMode === m} className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${sunMode === m ? "border-amber-400/50 bg-amber-500/20 text-amber-100" : "border-white/10 text-slate-300 hover:bg-white/10"}`}>
                                {m === "afternoon" ? "Afternoon" : "Now"}
                              </button>
                            ))}
                          </div>
                        </div>
                        <label className="block text-[11px] text-slate-300">
                          <span className="flex justify-between">
                            <span>Time of day</span>
                            <span className="font-semibold text-slate-100">{sunMoment.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={1439}
                            step={5}
                            value={sunMoment.getHours() * 60 + sunMoment.getMinutes()}
                            onChange={e => {
                              const m = Number(e.target.value);
                              const d = new Date(sunMoment);
                              d.setHours(Math.floor(m / 60), m % 60, 0, 0);
                              setSunTime(d.getTime());
                            }}
                            className="w-full accent-amber-400"
                            aria-label="Time of day"
                          />
                        </label>
                        <div className="flex items-center gap-2">
                          <label className="flex-1 text-[11px] text-slate-300">
                            Date
                            <input
                              type="date"
                              value={`${sunMoment.getFullYear()}-${String(sunMoment.getMonth() + 1).padStart(2, "0")}-${String(sunMoment.getDate()).padStart(2, "0")}`}
                              onChange={e => {
                                const [y, mo, da] = e.target.value.split("-").map(Number);
                                if (!y || !mo || !da) return;
                                const d = new Date(sunMoment);
                                d.setFullYear(y, mo - 1, da);
                                setSunTime(d.getTime());
                              }}
                              className="mt-0.5 w-full rounded bg-zinc-800 border border-white/10 px-1.5 py-1 text-xs text-slate-100"
                              aria-label="Date"
                            />
                          </label>
                          <label className="flex-1 text-[11px] text-slate-300">
                            Time
                            <input
                              type="time"
                              value={`${String(sunMoment.getHours()).padStart(2, "0")}:${String(sunMoment.getMinutes()).padStart(2, "0")}`}
                              onChange={e => {
                                const [h, mi] = e.target.value.split(":").map(Number);
                                if (!Number.isFinite(h) || !Number.isFinite(mi)) return;
                                const d = new Date(sunMoment);
                                d.setHours(h, mi, 0, 0);
                                setSunTime(d.getTime());
                              }}
                              className="mt-0.5 w-full rounded bg-zinc-800 border border-white/10 px-1.5 py-1 text-xs text-slate-100"
                              aria-label="Time"
                            />
                          </label>
                        </div>
                        <p className="text-[10px] text-slate-500">
                          {sunNow ? (sunNow.altitude > 0 ? `Sun ${Math.round(sunNow.altitude)}° up, from the ${["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(sunNow.azimuth / 45) % 8]}.` : "The sun is down: use Night in a camera view to see infrared.") : ""} Shadows fall as they really do at your address.
                        </p>
                      </div>
                        )}
                        {(backgroundImg || hasTerrain) && (
                          <div className={`space-y-2 ${siteLocation ? "pt-3 border-t border-white/10" : ""}`}>
                            {backgroundImg && (
                              <label className="flex items-center justify-between gap-3 text-[11px] font-semibold text-slate-200 cursor-pointer" title="Grass, concrete, asphalt and gravel where the satellite photo shows them, and grass blades up close">
                                Ground texture
                                <input type="checkbox" checked={groundDetail} onChange={e => setGroundDetail(e.target.checked)} className="accent-emerald-500" aria-label="Ground texture" />
                              </label>
                            )}
                            {backgroundImg && items.some(i => i.type === "building") && (
                              <label className="flex items-center justify-between gap-3 text-[11px] font-semibold text-slate-200 cursor-pointer" title="Show the satellite photo on building roofs">
                                Photo on roofs
                                <input type="checkbox" checked={roofPhoto} onChange={e => setRoofPhoto(e.target.checked)} className="accent-emerald-500" aria-label="Photo on roofs" />
                              </label>
                            )}
                            {hasTerrain && (
                              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-200">
                                Elevation
                  <div className="flex items-center gap-0.5" role="group" aria-label="Elevation display" title="Elevation">
                    <Mountain className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
                    {([
                      { id: "off", label: "Off" },
                      { id: "contours", label: "Contours" },
                      { id: "shaded", label: "Shaded" }
                    ] as { id: ElevationOverlayMode; label: string }[]).map(opt => (
                      <button
                        key={opt.id}
                        onClick={() => setElevationOverlay(opt.id)}
                        aria-pressed={elevationOverlay === opt.id}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold ${elevationOverlay === opt.id ? "bg-emerald-600 text-white" : "text-slate-300 hover:bg-white/10"}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {hasTerrain && elevationOverlay !== "off" && (
                  <div className="rounded-xl bg-zinc-900/90 border border-white/10 shadow-lg px-3 py-2 text-[10px] text-slate-300 pointer-events-auto">
                    <div className="flex items-center justify-between gap-4 mb-1 font-semibold text-slate-200">
                      <span>Elevation</span>
                      <span className="text-slate-400 font-medium">contours {contourInterval} ft</span>
                    </div>
                    <div
                      className="h-2 w-40 rounded-full"
                      style={{ background: `linear-gradient(to right, ${ELEVATION_RAMP.map(([t, c]) => `rgb(${c.join(",")}) ${t * 100}%`).join(", ")})` }}
                    />
                    <div className="flex justify-between mt-1 text-slate-400">
                      <span>{formatElevation(terrainStats.min)}</span>
                      <span>{formatElevation(terrainStats.max)}</span>
                    </div>
                  </div>
                )}
                {!hasTerrain && viewMode === "plan" && !isTerrainMode && (backgroundImg || items.length > 0) && (
                  <button
                    onClick={openElevationDialog}
                    className="pointer-events-auto flex items-center gap-2 rounded-full bg-zinc-900/90 hover:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-emerald-300 shadow border border-emerald-500/30"
                  >
                    <Mountain className="w-3.5 h-3.5" />
                    Add real elevation
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* What the selected camera sees: a window you can drag (it snaps to the edges), resize or minimize */}
        {selectedCamera && showCameraPreview && viewMode !== "nvr" && !povCamId && !narrow && (
          <FloatingWindow
            label="Camera view"
            storageKey="scp.cameraViewPos"
            rightInset={inspectorVisible && !narrow ? 330 : 0}
            width={previewWidth}
            onWidth={setPreviewWidth}
            minWidth={240}
            maxWidth={960}
            avoid={() => {
              const p = getCameraPlanPosition(selectedCamera);
              const s = viewRef.current?.toClient(p.x, p.y);
              const r = document.querySelector('[data-testid="plan"]')?.getBoundingClientRect();
              return s && r ? { x: s.x - r.left, y: s.y - r.top } : null;
            }}
            title={
              <>
                <Camera className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-sm font-medium text-slate-200 truncate">{selectedCamera.label}</span>
              </>
            }
            actions={
              <>
                <button
                  onClick={() => addCameraViewToExportList(selectedCamera)}
                  className="px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:text-white hover:bg-emerald-600 rounded transition-colors flex items-center gap-1"
                  title="Add this view to the report"
                >
                  <Plus className="w-3 h-3" /> Report
                </button>
                <button
                  onClick={() => lookThrough(selectedCamera.id)}
                  className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors"
                  title="Look through this camera, full size (Enter)"
                  aria-label="Look through camera"
                >
                  <Maximize className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setShowCameraPreview(false)}
                  className="p-1 text-slate-400 hover:text-white hover:bg-white/10 rounded transition-colors"
                  title="Close"
                  aria-label="Close camera view"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            }
          >
            <div className="relative">
              <canvas
                ref={cameraPreviewRef}
                width={cameraPreviewWidth}
                height={cameraPreviewHeight}
                className="w-full block"
              />
              <div className="absolute left-2 bottom-2 rounded-md bg-black/55 px-2 py-0.5 text-[11px] text-slate-200 pointer-events-none">
                {(selectedCamera.hFov ?? selectedCamera.fov).toFixed(0)}° wide · {(selectedCamera.vFov ?? vFovFromH(selectedCamera.hFov ?? selectedCamera.fov, getCameraAspectValue(selectedCamera))).toFixed(0)}° tall · {Math.round(selectedCamera.range)} ft
              </div>
            </div>
          </FloatingWindow>
        )}
        {selectedCamera && !showCameraPreview && viewMode !== "nvr" && !povCamId && !narrow && (
          <button
            onClick={() => setShowCameraPreview(true)}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full bg-zinc-900/95 border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 shadow-xl hover:bg-zinc-800"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-400" /> Show {selectedCamera.label}'s view
          </button>
        )}

        {/* --- Properties Sidebar (Docked) --- */}
        <div
          className={`${narrow
            ? "fixed inset-x-0 bottom-0 bg-zinc-900 border-t border-white/10 rounded-t-2xl transition-[height] duration-200"
            : "absolute right-2.5 top-2.5 bottom-2.5 w-80 rounded-2xl bg-zinc-900/95 backdrop-blur ring-1 ring-white/10"} shadow-2xl overflow-y-auto z-40 custom-scrollbar ${inspectorVisible ? "block" : "hidden"}`}
          style={narrow ? { height: sheetPx } : undefined}
          aria-label="Inspector"
          data-sheet={narrow ? sheet : undefined}
        >
          {narrow && <div className="sticky top-0 z-10 bg-zinc-900 pt-1.5 px-3"><SheetHandle sheet={sheet} onSheet={setSheet} /></div>}
          {selectedItem && !showProjectSettings ? (
            <div className="p-6 flex flex-col gap-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                {selectedCamera ? (
                  <h2 className="font-bold text-lg text-slate-200 flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: selectedCamera.color }} title="Camera number (on the map and in the report)">
                      {cameraItems.findIndex(c => c.id === selectedCamera.id) + 1}
                    </span>
                    <span className="truncate">{selectedCamera.label}</span>
                  </h2>
                ) : (
                  <h2 className="font-bold text-lg text-slate-200 capitalize">Edit {selectedItem.type === "paving" ? PAVING_KINDS[(selectedItem as PavingItem).kind].label : getItemTypeLabel(selectedItem.type)}</h2>
                )}
                <button
                  onClick={() => setSelectedId(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  title="Close Panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedItem.type !== "label" && selectedItem.type !== "parking" && selectedItem.type !== "camera" && selectedItem.type !== "tree" && selectedItem.type !== "target" && selectedItem.type !== "recorder" && (
                <div className={`${panelSection} ${inspectorOrder("advanced")}`}>
                  <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                    <span>Rotation</span>
                    <span>{Math.round(selectedItem.rotation)}deg</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={selectedItem.rotation}
                    onChange={e => updateItem(selectedItem.id, { rotation: parseInt(e.target.value) })}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>
              )}

              {(selectedItem.type === "camera" ||
                selectedItem.type === "building" ||
                selectedItem.type === "image" ||
                selectedItem.type === "target" ||
                selectedItem.type === "recorder" ||
                selectedItem.type === "pole" ||
                selectedItem.type === "label") && (
                  <div className={`${panelSection} ${inspectorOrder("name")}`}>
                    <label className="text-xs font-semibold text-slate-400 uppercase">
                      {selectedItem.type === "label" ? "Text Content" : "Label"}
                    </label>
                    <input
                      type="text"
                      value={selectedItem.type === "label" ? (selectedItem as LabelItem).text : (selectedItem as any).label}
                      onChange={e => updateItem(selectedItem.id, selectedItem.type === "label" ? { text: e.target.value } : { label: e.target.value })}
                      className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                    />
                  </div>
                )}

              {/* At the property: put it where you're standing (your location on, from the map's locate button) */}
              {(selectedItem.type === "camera" || selectedItem.type === "target" || selectedItem.type === "recorder" || selectedItem.type === "pole" || selectedItem.type === "tree") && !selectedItem.locked && (
                <MoveHere className={panelSection} item={selectedItem} unitsPerFoot={planGeoRef?.unitsPerFoot ?? 1} onMove={(at) => {
                  updateItem(selectedItem.id, { x: at.x, y: at.y, ...(selectedItem.type === "camera" && (selectedItem as CameraItem).mount?.type === "building" ? { mount: { ...(selectedItem as CameraItem).mount!, type: "free" as const } } : {}) } as Partial<CanvasItem>);
                  setTimeout(() => saveHistory(), 30);
                }} />
              )}

              {selectedItem.type === "pole" && (() => {
                const pole = selectedItem as PoleItem;
                const unitsPerFoot = planGeoRef?.unitsPerFoot ?? 1;
                const choice = (on: boolean) => `px-2 py-1.5 text-xs rounded transition-colors ${on ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`;
                return (
                  <div className={panelSection}>
                    <label className="text-xs font-semibold text-slate-400 uppercase">What is it?</label>
                    <div className="grid grid-cols-2 gap-1" role="group" aria-label="Pole kind">
                      {(["light", "utility"] as const).map(k => (
                        <button key={k} aria-pressed={pole.kind === k} className={choice(pole.kind === k)}
                          onClick={() => updateItem(pole.id, { kind: k, height: (k === "light" ? 18 : 32) * unitsPerFoot, label: pole.label === (pole.kind === "light" ? "Street light" : "Utility pole") ? (k === "light" ? "Street light" : "Utility pole") : pole.label } as Partial<PoleItem>)}>
                          {k === "light" ? "Street light" : "Utility pole"}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => { const cam = placeNewItemAt("add-camera", pole.x, pole.y); if (cam) setSelectedId(cam.id); setTimeout(() => saveHistory(), 30); }} data-testid="pole-camera"
                      className="mt-2 w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white">Put a camera on this pole</button>
                    <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between mt-2"><span>Height</span><span>{Math.round(pole.height / unitsPerFoot)} ft</span></label>
                    <input type="range" min={8} max={45} aria-label="Pole height in feet" value={Math.round(pole.height / unitsPerFoot)}
                      onChange={e => updateItem(pole.id, { height: Number(e.target.value) * unitsPerFoot } as Partial<PoleItem>)} className="w-full accent-emerald-500" />
                  </div>
                );
              })()}

              {selectedItem.type === "label" && (
                <div className={panelSection}>
                  <label className="text-xs font-semibold text-slate-400 uppercase">Font Size</label>
                  <input
                    type="number"
                    min="8"
                    max="72"
                    value={(selectedItem as LabelItem).fontSize}
                    onChange={e => updateItem(selectedItem.id, { fontSize: parseInt(e.target.value) })}
                    className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                  />
                </div>
              )}

              {selectedItem.type === "building" && (
                <div className={`${panelSection} ${inspectorOrder("size")}`}>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Width (ft)</label>
                      <input
                        type="number"
                      step="0.1"
                      min="1"
                      value={Math.round((selectedItem as any).width * 10) / 10}
                      onChange={e => updateBuildingSize(selectedItem.id, (parseFloat(e.target.value) || 1), (selectedItem as BuildingItem).height)}
                      className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                    />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Depth (ft)</label>
                      <input
                        type="number"
                      step="0.1"
                      min="1"
                      value={Math.round((selectedItem as any).height * 10) / 10}
                      onChange={e => updateBuildingSize((selectedItem as BuildingItem).id, (selectedItem as BuildingItem).width, (parseFloat(e.target.value) || 1))}
                      className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                    />
                    </div>
                  </div>
                </div>
              )}

              {selectedItem.type === "paving" && (() => {
                const pv = selectedItem as PavingItem;
                const choice = (on: boolean) => `px-2 py-1.5 text-xs rounded transition-colors ${on ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`;
                if (pv.kind === "fence") {
                  const style = pv.fenceStyle ?? "boards";
                  const heightFt = pv.fenceHeight ?? FENCE_STYLES[style].heightFt;
                  return (
                    <div className={panelSectionLoose}>
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-400 uppercase">Kind</label>
                        <div className="grid grid-cols-2 gap-1" role="group" aria-label="Fence kind" data-testid="fence-style">
                          {(Object.keys(FENCE_STYLES) as FenceStyle[]).map(k => (
                            <button key={k} aria-pressed={style === k}
                              onClick={() => { updateItem(pv.id, { fenceStyle: k, fenceHeight: FENCE_STYLES[k].heightFt } as Partial<PavingItem>); setTimeout(() => saveHistory(), 50); }}
                              className={choice(style === k)}>
                              {FENCE_STYLES[k].label}
                            </button>
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-400">{FENCE_STYLES[style].solid ? "Cameras can't see through it." : "Cameras see through it."}</p>
                      </div>
                      <label className="block space-y-2">
                        <span className="text-xs font-semibold text-slate-400 uppercase flex justify-between"><span>Height</span><span>{heightFt} ft</span></span>
                        <input type="range" min={2} max={12} step={0.5} value={heightFt}
                          onChange={e => updateItem(pv.id, { fenceHeight: Number(e.target.value) } as Partial<PavingItem>)}
                          onPointerUp={() => setTimeout(() => saveHistory(), 50)}
                          className="w-full accent-emerald-500" aria-label="Fence height in feet" />
                      </label>
                      <p className="text-[11px] text-slate-400">Drag its dots to bend it; drag the middle of a stretch to add a bend.</p>
                    </div>
                  );
                }
                return (
                  <div className={panelSectionLoose}>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">What is it?</label>
                      <div className="grid grid-cols-3 gap-1" role="group" aria-label="Paving kind">
                        {(Object.keys(PAVING_KINDS) as PavingKind[]).filter(k => k !== "fence").map(k => (
                          <button
                            key={k}
                            aria-pressed={pv.kind === k}
                            onClick={() => updateItem(pv.id, { kind: k, label: pv.label === PAVING_KINDS[pv.kind].label ? PAVING_KINDS[k].label : pv.label } as Partial<PavingItem>)}
                            className={choice(pv.kind === k)}
                          >
                            {PAVING_KINDS[k].label}
                          </button>
                        ))}
                      </div>
                    </div>
{pv.kind !== "pool" && pv.kind !== "water" && pv.kind !== "power" && (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Surface</label>
                      <div className="grid grid-cols-2 gap-1" role="group" aria-label="Surface">
                        {(Object.keys(PAVING_SURFACES) as PavingSurface[]).map(k => (
                          <button key={k} aria-pressed={pv.surface === k} onClick={() => updateItem(pv.id, { surface: k } as Partial<PavingItem>)} className={choice(pv.surface === k)}>
                            {PAVING_SURFACES[k]}
                          </button>
                        ))}
                      </div>
                    </div>
                    )}
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Shape</label>
                      <div className="grid grid-cols-2 gap-1" role="group" aria-label="Paving shape">
                        <button
                          aria-pressed={!!pv.path}
                          title="A strip of even width along a line you can bend (driveways, walkways)"
                          onClick={() => {
                            if (pv.path) return;
                            const { path, width } = pathFromShape(buildingLocalPoints(pv as unknown as BuildingItem));
                            updateItem(pv.id, pavingFromPath(path, width) as Partial<PavingItem>);
                            setTimeout(() => saveHistory(), 50);
                          }}
                          className={choice(!!pv.path)}
                        >
                          Bendable path
                        </button>
                        <button
                          aria-pressed={!pv.path}
                          title="Any shape, reshaped by its corners (patios, odd-shaped areas)"
                          onClick={() => {
                            if (!pv.path) return;
                            // Keep the outline as it is, now with corners to drag
                            const pts = buildingLocalPoints(pv as unknown as BuildingItem);
                            const step = Math.max(1, Math.round(pts.length / 24));
                            updateItem(pv.id, { path: undefined, pathWidth: undefined, points: pts.filter((_, i) => i % step === 0) } as Partial<PavingItem>);
                            setTimeout(() => saveHistory(), 50);
                          }}
                          className={choice(!pv.path)}
                        >
                          Free shape
                        </button>
                      </div>
                    </div>
                    {pv.path && (() => {
                      const upf = planGeoRef?.unitsPerFoot ?? 1;
                      const widthFt = Math.round(((pv.pathWidth ?? 12 * upf) / upf) * 10) / 10;
                      return (
                        <div className="space-y-2">
                          <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between"><span>Width</span><span>{widthFt} ft</span></label>
                          <input
                            type="number"
                            aria-label="Paving width (ft)"
                            min="2"
                            max="60"
                            step="0.5"
                            value={widthFt}
                            onChange={e => { const w = parseFloat(e.target.value); if (w >= 2 && w <= 60) updateItem(pv.id, pavingFromPath(pv.path!, w * upf) as Partial<PavingItem>); }}
                            onBlur={() => setTimeout(() => saveHistory(), 50)}
                            className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                          />
                        </div>
                      );
                    })()}
                    <p className="text-xs text-slate-400">
                      {pv.path
                        ? "Pull a dot along its middle to bend it; drag the square on its side for the width. Double-click a dot to remove it."
                        : "Drag its corners on the map to match the photo. Pull the dot in the middle of an edge to add a corner; double-click a corner to remove it."}
                    </p>
                  </div>
                );
              })()}
              {selectedItem.type === "parking" && (
                <div className={panelSectionLoose}>
                  {/* Vehicle Type Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Vehicle Type</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(Object.keys(VEHICLE_SIZES) as VehicleType[]).map(type => (
                        <button
                          key={type}
                          title={`${VEHICLE_SIZES[type].label}: ${VEHICLE_SIZES[type].width} × ${VEHICLE_SIZES[type].length} ft`}
                          // Picking a type also sets its real-world size.
                          onClick={() => updateItem(selectedItem.id, { vehicleType: type, ...vehicleDimensions(type, planGeoRef?.unitsPerFoot ?? 1) })}
                          className={`px-2 py-1.5 text-xs rounded capitalize transition-colors ${resolveVehicleType(selectedItem as ParkingItem) === type
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                            }`}
                        >
                          {VEHICLE_SIZES[type].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Vehicle Colors */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Color</label>
                    <div className="flex flex-wrap gap-1">
                      {[
                        '#1f2937', '#374151', '#6b7280', '#f3f4f6', // Grays
                        '#dc2626', '#ef4444', '#f97316', '#f59e0b', // Reds/Oranges
                        '#84cc16', '#22c55e', '#10b981', '#14b8a6', // Greens
                        '#0891b2', '#0ea5e9', '#3b82f6', '#6366f1', // Blues
                        '#8b5cf6', '#a855f7', '#d946ef', '#ec4899', // Purples/Pinks
                        '#78350f', '#92400e', '#854d0e', '#fbbf24', // Browns/Golds
                      ].map(color => (
                        <button
                          key={color}
                          onClick={() => updateItem(selectedItem.id, { color })}
                          className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${(selectedItem as ParkingItem).color === color ? 'border-white scale-110' : 'border-transparent'
                            }`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Rotation Quick Buttons */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                      <span>Rotation</span>
                      <span>{(selectedItem as ParkingItem).rotation}°</span>
                    </label>
                    <div className="flex gap-1">
                      {[0, 45, 90, 135, 180, 225, 270, 315].map(angle => (
                        <button
                          key={angle}
                          onClick={() => updateItem(selectedItem.id, { rotation: angle })}
                          className={`flex-1 py-1 text-xs rounded transition-colors ${(selectedItem as ParkingItem).rotation === angle
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                            }`}
                        >
                          {angle}°
                        </button>
                      ))}
                    </div>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={(selectedItem as ParkingItem).rotation}
                    onChange={e => updateItem(selectedItem.id, { rotation: parseInt(e.target.value) })}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                </div>

                {/* Size: the whole vehicle, in proportion */}
                {(() => {
                  const car = selectedItem as ParkingItem;
                  const upf = planGeoRef?.unitsPerFoot ?? 1;
                  const real = VEHICLE_SIZES[resolveVehicleType(car) ?? "sedan"];
                  const ft = (v: number) => Math.round((v / upf) * 10) / 10;
                  const setLength = (lengthFt: number) => {
                    if (!(lengthFt > 0)) return;
                    updateItem(car.id, scaledVehicle(car, Math.min(60, Math.max(4, lengthFt)) * upf));
                  };
                  return (
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                        <span>Size (length)</span>
                        <span>{ft(car.height)} ft</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="range"
                          aria-label="Vehicle size"
                          min="6"
                          max="40"
                          step="0.1"
                          value={ft(car.height)}
                          onChange={e => setLength(parseFloat(e.target.value))}
                          onPointerUp={() => setTimeout(() => saveHistory(), 50)}
                          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 self-center"
                        />
                        <input
                          type="number"
                          aria-label="Vehicle length (ft)"
                          min="4"
                          max="60"
                          step="0.1"
                          value={ft(car.height)}
                          onChange={e => setLength(parseFloat(e.target.value))}
                          onBlur={() => setTimeout(() => saveHistory(), 50)}
                          className="w-16 bg-transparent border border-white/20 rounded-lg p-1 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none text-center"
                        />
                      </div>
                      <div className="flex justify-between items-center text-[11px] text-slate-500">
                        <span>{ft(car.width)} ft wide · {ft(car.vehicleHeight ?? car.width * 0.8)} ft tall</span>
                        {Math.abs(car.height / upf - real.length) > 0.05 && (
                          <button className="text-blue-400 hover:text-blue-300" onClick={() => { updateItem(car.id, vehicleDimensions(resolveVehicleType(car) ?? "sedan", upf)); setTimeout(() => saveHistory(), 50); }}>
                            Real size
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

              {selectedItem.type === "building" && (
                <div className={`${panelSection} ${inspectorOrder("main")}`}>
                  <label className="flex items-start gap-2.5 cursor-pointer rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-2.5">
                    <input
                      type="checkbox"
                      checked={isOwnBuilding(selectedItem as BuildingItem)}
                      onChange={e => { updateItem(selectedItem.id, { mine: e.target.checked }); setTimeout(() => saveHistory(), 50); }}
                      className="accent-emerald-500 mt-0.5"
                      aria-label="Part of my camera plan"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-slate-100">Part of my camera plan</span>
                      <span className="block text-[11px] text-slate-400">Cameras can go on it and Suggest cameras uses it. Leave off for the neighbors' buildings.</span>
                    </span>
                  </label>
                  <label className="mt-2 flex items-start gap-2.5 cursor-pointer rounded-lg bg-white/5 border border-white/10 p-2.5">
                    <input
                      type="checkbox"
                      checked={!!(selectedItem as BuildingItem).openSides}
                      onChange={e => { updateItem(selectedItem.id, { openSides: e.target.checked }); setTimeout(() => saveHistory(), 50); }}
                      className="accent-emerald-500 mt-0.5"
                      aria-label="Whole building is open (carport, pavilion)"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-slate-100">Whole building is open (carport, pavilion)</span>
                      <span className="block text-[11px] text-slate-400">A roof on posts with no walls at all. For a porch or carport that's part of a house, draw it below instead.</span>
                    </span>
                  </label>
                  {(() => {
                    const b = selectedItem as BuildingItem;
                    const upf = planGeoRef?.unitsPerFoot ?? 1;
                    const current = b.roofType ?? "auto";
                    const preset = storyPresetOf(b, upf, DEFAULT_BUILDING.wallHeight * upf);
                    const floorFt = Math.round((floorOf(b, upf) / upf) * 2) / 2;
                    return (
                      <div className="mt-2 rounded-lg bg-white/5 border border-white/10 p-2.5 space-y-2" data-testid="building-shape">
                        <div className="text-[11px] font-semibold text-slate-300">Stories</div>
                        <div className="grid grid-cols-4 gap-1" role="group" aria-label="Stories">
                          {STORY_PRESETS.map(p => (
                            <button
                              key={p.label}
                              type="button"
                              aria-pressed={preset === p}
                              onClick={() => { updateItem(b.id, { wallHeight: wallForStories(p.wallFt, b, upf) }); setTimeout(() => saveHistory(), 50); }}
                              className={`py-1.5 rounded-lg text-xs font-semibold border ${preset === p ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}
                              title={`${p.label} ${p.label === "1" ? "story" : "stories"}: walls ${p.wallFt} ft to the eaves`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                          <span>First floor off the ground</span>
                          <span className="text-slate-400 font-normal">{floorFt} ft</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Floor height">
                          {FLOOR_PRESETS.map(fp => {
                            const on = Math.abs(fp.ft - floorFt) < 0.3;
                            return (
                              <button
                                key={fp.label}
                                type="button"
                                aria-pressed={on}
                                title={fp.title}
                                onClick={() => setFloorHeight(b, fp.ft * upf)}
                                className={`py-1.5 rounded-lg text-[11px] font-semibold border ${on ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}
                              >
                                {fp.label}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={8}
                          step={0.5}
                          value={floorFt}
                          onChange={e => setFloorHeight(b, Number(e.target.value) * upf, false)}
                          onPointerUp={() => setTimeout(() => saveHistory(), 50)}
                          className="w-full accent-emerald-500"
                          aria-label="Floor height in feet"
                        />
                        <div className="text-[11px] font-semibold text-slate-300">Roof</div>
                        <div className="grid grid-cols-4 gap-1" role="group" aria-label="Roof shape">
                          {(["auto", "gable", "hip", "flat"] as const).map(kind => (
                            <button
                              key={kind}
                              type="button"
                              aria-pressed={current === kind && !b.gableWalls}
                              title={kind === "auto" ? "Pick from the footprint: pitched for houses, flat for large buildings" : `${kind[0].toUpperCase()}${kind.slice(1)} roof`}
                              onClick={() => { updateItem(b.id, { roofType: kind, gableWalls: undefined } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); }}
                              className={`py-1.5 rounded-lg text-[11px] font-semibold border capitalize ${current === kind && !b.gableWalls ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}
                            >
                              {kind}
                            </button>
                          ))}
                        </div>
                        {(b.roofType ?? "auto") !== "flat" && (
                          <label className="block text-[11px] text-slate-300">
                            <span className="flex justify-between"><span>Roof slope</span><span className="font-semibold text-slate-100">{b.roofPitch ? `${b.roofPitch} in 12` : "standard"}</span></span>
                            <input
                              type="range"
                              min={1}
                              max={14}
                              step={1}
                              value={b.roofPitch ?? 5}
                              onChange={e => updateItem(b.id, { roofPitch: Number(e.target.value) } as Partial<BuildingItem>)}
                              onPointerUp={() => setTimeout(() => saveHistory(), 50)}
                              className="w-full accent-emerald-500"
                              aria-label="Roof slope (inches per foot)"
                            />
                          </label>
                        )}
                        {(b.mine ?? !b.importSource) && !b.openSides && (
                          <>
                            <div className="text-[11px] font-semibold text-slate-300">Walls</div>
                            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Siding" data-testid="building-siding">
                              {SIDING_CHOICES.map(c => {
                                const on = (b.siding ?? "lap") === c.id;
                                return (
                                  <button key={c.id} type="button" aria-pressed={on} title={c.label}
                                    onClick={() => { updateItem(b.id, { siding: c.id } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); }}
                                    className={`flex items-center gap-1.5 p-1 rounded-lg text-[11px] font-semibold border text-left ${on ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}>
                                    <span className="w-5 h-5 rounded shrink-0 bg-cover bg-center border border-black/30" style={{ backgroundImage: `url(${scanUrl(SIDING_SCAN[c.id])})` }} />
                                    <span className="truncate">{c.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                            {(b.roofType ?? "auto") !== "flat" && !(roofPhoto && backgroundImg) && (
                              <>
                                <div className="text-[11px] font-semibold text-slate-300">Roofing</div>
                                <div className="grid grid-cols-3 gap-1" role="group" aria-label="Roofing" data-testid="building-roofing">
                                  {ROOFING_CHOICES.map(c => {
                                    const on = (b.roofing ?? "shingles") === c.id;
                                    return (
                                      <button key={c.id} type="button" aria-pressed={on} title={c.label}
                                        onClick={() => { updateItem(b.id, { roofing: c.id } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); }}
                                        className={`flex items-center gap-1.5 p-1 rounded-lg text-[11px] font-semibold border text-left ${on ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}>
                                        <span className="w-5 h-5 rounded shrink-0 bg-cover bg-center border border-black/30" style={{ backgroundImage: `url(${scanUrl(ROOFING_SCAN[c.id])})` }} />
                                        <span className="truncate">{c.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                                {/* (GlideLine's roof colors; an imported roof's is read from the photo) */}
                                <div className="text-[11px] font-semibold text-slate-300 flex justify-between"><span>Roof color</span><span className="font-normal text-slate-400">{ROOF_COLORS.find(sw => sw.color === b.roofColor)?.name ?? "As the roofing"}</span></div>
                                <div className="flex flex-wrap gap-1" role="group" aria-label="Roof color" data-testid="building-roof-color">
                                  <button type="button" aria-pressed={!b.roofColor} title="As the roofing" onClick={() => { updateItem(b.id, { roofColor: undefined } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); }}
                                    className={`h-6 px-1.5 rounded text-[10px] font-semibold border ${!b.roofColor ? "border-emerald-400 text-emerald-100" : "border-white/15 text-slate-300"}`}>Natural</button>
                                  {ROOF_COLORS.map(sw => (
                                    <button key={sw.name} type="button" aria-pressed={b.roofColor === sw.color} title={sw.name} aria-label={`Roof color: ${sw.name}`}
                                      onClick={() => { updateItem(b.id, { roofColor: sw.color } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); }}
                                      className={`w-6 h-6 rounded border-2 ${b.roofColor === sw.color ? "border-emerald-400" : "border-black/40"}`} style={{ background: sw.color }} />
                                  ))}
                                </div>
                              </>
                            )}
                          </>
                        )}
                        <p className="text-[11px] text-slate-400">
                          {b.gableWalls ? "Custom roof ends. " : ""}Click the little roof shapes beside each wall on the map to make that end a gable <span className="text-purple-300">▲</span> or a hip.
                        </p>
                        {mode === "add-wing" ? (
                          <button onClick={() => setMode("select")} aria-pressed className="w-full py-1.5 rounded-md text-xs font-semibold border bg-emerald-500/20 border-emerald-400/40 text-emerald-200">
                            Click the wall the wing comes out of… (Esc to stop)
                          </button>
                        ) : (
                          <button
                            onClick={() => setMode("add-wing")}
                            className="w-full py-1.5 rounded-md text-xs font-semibold border bg-white/5 border-white/10 text-slate-200 hover:bg-white/10"
                            title="A wing or addition coming out of a wall, with its own stories and roof (like a one-story wing on a two-story house)"
                          >
                            + Add a wing
                          </button>
                        )}
                      </div>
                    );
                  })()}
                  {!(selectedItem as BuildingItem).openSides && (
                    <div className="mt-2 rounded-lg bg-white/5 border border-white/10 p-2.5 space-y-2" data-testid="open-parts">
                      <div className="text-sm font-semibold text-slate-100">Porches, decks, carports and patios</div>
                      <p className="text-[11px] text-slate-400">Set into the house (under its roof, no outer walls there) or attached outside a wall with their own roof. Cameras see under them. Drag the orange squares to resize, the orange bar to raise the floor.</p>
                      {openPartsOf(selectedItem as BuildingItem).map((part, i) => {
                        const b = selectedItem as BuildingItem;
                        const upf = planGeoRef?.unitsPerFoot ?? 1;
                        const [p0, p1, p2] = part.pts;
                        const w = Math.round(Math.hypot(p1.x - p0.x, p1.y - p0.y) / upf);
                        const d = Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y) / upf);
                        const maxFloor = Math.max(0, ((b.wallHeight ?? DEFAULT_BUILDING.wallHeight) / upf) - 6);
                        const setPart = (patch: Partial<OpenPart>, commit = true) => {
                          updateItem(b.id, { openParts: openPartsOf(b).map((p, k) => (k === i ? { ...p, ...patch } : p)) } as Partial<BuildingItem>);
                          if (commit) setTimeout(() => saveHistory(), 50);
                        };
                        const floorFt = Math.round((part.floor / upf) * 2) / 2;
                        return (
                          <div key={i} className="rounded-md bg-black/20 border border-white/10 p-2 space-y-2" data-testid="open-part">
                            <div className="flex items-center justify-between text-xs text-slate-200">
                              <span className="font-semibold">{OPEN_PART_DEFAULTS[part.kind].label} {i + 1} · {w} × {d} ft</span>
                              <button
                                onClick={() => {
                                  const parts = openPartsOf(b).filter((_, k) => k !== i);
                                  updateItem(b.id, { openParts: parts.length ? parts : undefined } as Partial<BuildingItem>);
                                  setTimeout(() => saveHistory(), 50);
                                }}
                                className="p-1 text-slate-400 hover:text-red-400"
                                aria-label={`Remove open part ${i + 1}`}
                                title="Make it walls again"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div role="group" aria-label={`Kind of part ${i + 1}`} className="grid grid-cols-4 gap-1">
                              {(["porch", "deck", "carport", "patio"] as OpenPartKind[]).map(k => (
                                <button
                                  key={k}
                                  aria-pressed={part.kind === k}
                                  onClick={() => setPart({ kind: k, floor: OPEN_PART_DEFAULTS[k].floorFt * upf, railing: undefined })}
                                  className={`py-1 rounded text-[11px] font-semibold border ${part.kind === k ? "bg-amber-500/20 border-amber-400/40 text-amber-200" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"}`}
                                >
                                  {OPEN_PART_DEFAULTS[k].label}
                                </button>
                              ))}
                            </div>
                            <div role="group" aria-label={`Roof over part ${i + 1}`} className="grid grid-cols-3 gap-1">
                              {([["main", "House roof"], ["own", "Own roof"], ["none", "No roof"]] as const).map(([r, label]) => (
                                <button
                                  key={r}
                                  aria-pressed={partRoof(buildingLocalPoints(b), part) === r}
                                  onClick={() => setPart({ roof: r })}
                                  className={`py-1 rounded text-[11px] font-semibold border ${partRoof(buildingLocalPoints(b), part) === r ? "bg-sky-500/20 border-sky-400/40 text-sky-200" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"}`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            {partRoof(buildingLocalPoints(b), part) === "own" && (
                              <label className="block text-[11px] text-slate-300">
                                <span className="flex justify-between"><span>Roof slope</span><span className="font-semibold text-slate-100">{part.pitch ?? 3} in 12</span></span>
                                <input
                                  type="range"
                                  min={0.5}
                                  max={8}
                                  step={0.5}
                                  value={part.pitch ?? 3}
                                  onChange={e => setPart({ pitch: Number(e.target.value) }, false)}
                                  onPointerUp={() => setTimeout(() => saveHistory(), 50)}
                                  className="w-full accent-amber-500"
                                  aria-label={`Roof slope of part ${i + 1} (inches per foot)`}
                                />
                              </label>
                            )}
                            <label className="block text-[11px] text-slate-300">
                              <span className="flex justify-between"><span>Floor height</span><span className="font-semibold text-slate-100">{floorFt === 0 ? "on the ground" : `${floorFt} ft up`}</span></span>
                              <input
                                type="range"
                                min={0}
                                max={maxFloor}
                                step={0.5}
                                value={floorFt}
                                onChange={e => setPart({ floor: Number(e.target.value) * upf }, false)}
                                onPointerUp={() => setTimeout(() => saveHistory(), 50)}
                                onKeyUp={() => setTimeout(() => saveHistory(), 50)}
                                className="w-full accent-amber-500"
                                aria-label={`Floor height of part ${i + 1} (ft)`}
                              />
                            </label>
                            {part.floor > 0 && hasRailing(part, upf) && (
                              <p className="text-[11px] text-slate-400">Steps: drag the striped handle along the railing. Right-click a side for steps or no railing there.</p>
                            )}
                            {part.floor > 0 && (
                              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                                <input type="checkbox" className="accent-amber-500" checked={hasRailing(part, upf)} onChange={e => setPart({ railing: e.target.checked })} />
                                Railing and steps
                              </label>
                            )}
                          </div>
                        );
                      })}
                      {mode === "add-open-part" ? (
                        <button
                          onClick={() => setMode("select")}
                          aria-pressed
                          className="w-full py-1.5 rounded-md text-xs font-semibold border bg-amber-500/20 border-amber-400/40 text-amber-200"
                        >
                          Click a wall, or drag over the {OPEN_PART_DEFAULTS[openPartKind].label.toLowerCase()} on the roof… (Esc to stop)
                        </button>
                      ) : (
                        <div className="grid grid-cols-4 gap-1">
                          {(["porch", "deck", "carport", "patio"] as OpenPartKind[]).map(k => (
                            <button
                              key={k}
                              onClick={() => { setOpenPartKind(k); setMode("add-open-part"); }}
                              className="py-1.5 rounded-md text-xs font-semibold border bg-white/5 border-white/10 text-slate-200 hover:bg-white/10"
                            >
                              + {OPEN_PART_DEFAULTS[k].label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {!(selectedItem as BuildingItem).openSides && (() => {
                    const b = selectedItem as BuildingItem;
                    const upf = planGeoRef?.unitsPerFoot ?? 1;
                    const list = b.openings;
                    const selIndex = selectedOpening?.id === b.id && list && selectedOpening.index < list.length ? selectedOpening.index : -1;
                    const sel = selIndex >= 0 ? list![selIndex] : null;
                    const setOpening = (patch: Partial<Opening>, commit = true) => {
                      updateItem(b.id, { openings: (b.openings ?? []).map((o, k) => (k === selIndex ? { ...o, ...patch } : o)) } as Partial<BuildingItem>);
                      if (commit) setTimeout(() => saveHistory(), 50);
                    };
                    const startPlacing = (k: OpeningKind) => {
                      if (!b.openings) updateItem(b.id, { openings: openingsOf(b) } as Partial<BuildingItem>);
                      setOpeningKind(k);
                      setMode("add-opening");
                    };
                    const nWin = (list ?? []).filter(o => !isDoor(o.kind)).length, nDoor = (list ?? []).length - nWin;
                    const ftField = (label: string, value: number, key: "width" | "height" | "sill", min: number) => (
                      <label className="block text-[11px] text-slate-400">
                        {label}
                        <input
                          type="number"
                          step={0.25}
                          min={min}
                          value={Math.round((value / upf) * 100) / 100}
                          onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= min) setOpening({ [key]: v * upf } as Partial<Opening>, false); }}
                          onBlur={() => setTimeout(() => saveHistory(), 50)}
                          className="mt-0.5 w-full rounded bg-zinc-800 border border-white/10 px-1.5 py-1 text-xs text-slate-100"
                          aria-label={`${label} (ft)`}
                        />
                      </label>
                    );
                    return (
                      <div className="mt-2 rounded-lg bg-white/5 border border-white/10 p-2.5 space-y-2" data-testid="openings">
                        <div className="text-sm font-semibold text-slate-100">Windows and doors</div>
                        <p className="text-[11px] text-slate-400">
                          {list
                            ? `${nWin} window${nWin === 1 ? "" : "s"}, ${nDoor} door${nDoor === 1 ? "" : "s"}. Drag the blue dots along the walls; click one to change it.`
                            : "Automatic: a window in every 12 ft of wall. Edit them to move, resize, remove or add your own."}
                        </p>
                        {!list && (
                          <button
                            onClick={() => { updateItem(b.id, { openings: openingsOf(b) } as Partial<BuildingItem>); setTimeout(() => saveHistory(), 50); }}
                            className="w-full py-1.5 rounded-md text-xs font-semibold border bg-sky-500/15 border-sky-400/30 text-sky-200 hover:bg-sky-500/25"
                          >
                            Edit the windows and doors
                          </button>
                        )}
                        {mode === "add-opening" ? (
                          <button onClick={() => setMode("select")} aria-pressed className="w-full py-1.5 rounded-md text-xs font-semibold border bg-sky-500/20 border-sky-400/40 text-sky-200">
                            Click a wall for the {OPENING_DEFAULTS[openingKind].label.toLowerCase()}… (Esc to stop)
                          </button>
                        ) : (
                          <div className="grid grid-cols-3 gap-1">
                            {(Object.keys(OPENING_DEFAULTS) as OpeningKind[]).map(k => (
                              <button key={k} onClick={() => startPlacing(k)} className="py-1.5 px-1 rounded-md text-[11px] font-semibold border bg-white/5 border-white/10 text-slate-200 hover:bg-white/10">
                                + {OPENING_DEFAULTS[k].label}
                              </button>
                            ))}
                          </div>
                        )}
                        {sel && (
                          <div className="rounded-md bg-black/20 border border-sky-400/30 p-2 space-y-2" data-testid="opening-editor">
                            <div className="flex items-center justify-between text-xs text-slate-200">
                              <select
                                value={sel.kind}
                                onChange={e => {
                                  const k = e.target.value as OpeningKind, d = OPENING_DEFAULTS[k];
                                  setOpening({ kind: k, width: d.widthFt * upf, height: d.heightFt * upf, sill: d.sillFt * upf });
                                }}
                                className="rounded bg-zinc-800 border border-white/10 px-1.5 py-1 text-xs font-semibold text-slate-100"
                                aria-label="Kind of window or door"
                              >
                                {(Object.keys(OPENING_DEFAULTS) as OpeningKind[]).map(k => <option key={k} value={k}>{OPENING_DEFAULTS[k].label}</option>)}
                              </select>
                              <button
                                onClick={() => {
                                  updateItem(b.id, { openings: (b.openings ?? []).filter((_, k) => k !== selIndex) } as Partial<BuildingItem>);
                                  setSelectedOpening(null);
                                  setTimeout(() => saveHistory(), 50);
                                }}
                                className="p-1 text-slate-400 hover:text-red-400"
                                aria-label="Remove this window or door"
                                title="Remove it"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {ftField("Width", sel.width, "width", 1)}
                              {ftField("Height", sel.height, "height", 1)}
                              {ftField(isDoor(sel.kind) ? "Bottom" : "Sill", sel.sill, "sill", 0)}
                            </div>
                            {!isDoor(sel.kind) && (
                              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                                <input type="checkbox" className="accent-sky-500" checked={!!sel.shutters} onChange={e => setOpening({ shutters: e.target.checked })} />
                                Shutters
                              </label>
                            )}
                            <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-400">
                              Same size for every {OPENING_DEFAULTS[sel.kind].label.toLowerCase()}:
                              {([["wall", "on this wall"], ["house", "on this building"], ["all", "on all my buildings"]] as const).map(([scope, label]) => (
                                <button key={scope} onClick={() => applyOpeningSize(b, selIndex, scope)} className="px-1.5 py-0.5 rounded border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10">{label}</button>
                              ))}
                            </div>
                          </div>
                        )}
                        {list && (
                          <button
                            onClick={() => { updateItem(b.id, { openings: undefined } as Partial<BuildingItem>); setSelectedOpening(null); setTimeout(() => saveHistory(), 50); }}
                            className="w-full py-1 rounded-md text-[11px] text-slate-400 hover:text-slate-200"
                          >
                            Back to automatic windows
                          </button>
                        )}
                      </div>
                    );
                  })()}
                  {backgroundImg && (
                    <button
                      onClick={() => fitBuildingToPhoto(selectedItem.id)}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-sm font-semibold text-slate-200"
                      title="Reshape this building to the roof on the satellite photo (L and T shapes too)"
                    >
                      <WandSparkles className="w-4 h-4 text-emerald-400" /> Fit outline to the photo
                    </button>
                  )}
                  <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                    <span>Wall Height</span>
                    <span>{(selectedItem as BuildingItem).wallHeight ?? DEFAULT_BUILDING.wallHeight} ft to the eaves</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="range"
                      min="6"
                      max="150"
                      value={(selectedItem as BuildingItem).wallHeight ?? DEFAULT_BUILDING.wallHeight}
                      onChange={e => updateItem(selectedItem.id, { wallHeight: parseInt(e.target.value) })}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600 self-center"
                    />
                    <input
                      type="number"
                      value={(selectedItem as BuildingItem).wallHeight ?? 60}
                      onChange={e => updateItem(selectedItem.id, { wallHeight: parseInt(e.target.value) })}
                      className="w-16 bg-transparent border border-white/20 rounded-lg p-1 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none text-center"
                    />
                  </div>
                </div>
              )}

              {selectedItem.type === "building" && (
                <div className={`${panelSection} ${inspectorOrder("advanced")}`}>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Label Font</label>
                    <button
                      onClick={() => updateItem(selectedItem.id, { labelFontFamily: undefined, labelFontSize: undefined, labelFontWeight: undefined })}
                      className="text-[11px] font-semibold text-slate-400 hover:text-white"
                    >
                      Use Defaults
                    </button>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Font Family</label>
                    <input
                      list="building-font-families-override"
                      value={(selectedItem as BuildingItem).labelFontFamily ?? buildingLabelDefaults.fontFamily}
                      onChange={e => updateItem(selectedItem.id, { labelFontFamily: e.target.value })}
                      className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                        <span>Font Size</span>
                        <span>{selectedBuildingFont?.fontSize ?? buildingLabelDefaults.fontSize}px</span>
                      </label>
                      <input
                        type="range"
                        min="8"
                        max="32"
                        value={selectedBuildingFont?.fontSize ?? buildingLabelDefaults.fontSize}
                        onChange={e => updateItem(selectedItem.id, { labelFontSize: parseInt(e.target.value) })}
                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Font Weight</label>
                      <select
                        value={selectedBuildingFont?.fontWeight ?? buildingLabelDefaults.fontWeight}
                        onChange={e => updateItem(selectedItem.id, { labelFontWeight: parseInt(e.target.value) })}
                        className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                      >
                        {FONT_WEIGHTS.map(weight => (
                          <option key={weight} value={weight}>{weight}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <datalist id="building-font-families-override">
                    {FONT_FAMILIES.map(font => (
                      <option key={font} value={font} />
                    ))}
                  </datalist>
                </div>
              )}

              {selectedItem.type === "building" && (
                <div className={`${panelSection} ${inspectorOrder("advanced")}`}>
                  <label className="text-xs font-semibold text-slate-400 uppercase">Building Shape</label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleAddBuildingVertex(selectedItem.id)}
                      className="px-3 py-1 rounded-full border border-slate-200 text-slate-400 hover:bg-slate-50 text-xs"
                    >
                      Add Vertex
                    </button>
                    <button
                      onClick={() => setVertexInsertMode(true)}
                      className={`px-3 py-1 rounded-full border text-xs ${vertexInsertMode
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 text-slate-400 hover:bg-slate-50"
                        }`}
                    >
                      Insert on Edge
                    </button>
                    <button
                      onClick={() => handleRemoveBuildingVertex(selectedItem.id)}
                      className="px-3 py-1 rounded-full border border-slate-200 text-slate-400 hover:bg-slate-50 text-xs"
                    >
                      Remove Vertex
                    </button>
                    <button
                      onClick={() => handleResetBuildingShape(selectedItem.id)}
                      className="px-3 py-1 rounded-full border border-slate-200 text-slate-400 hover:bg-slate-50 text-xs"
                    >
                      Reset Rectangle
                    </button>
                  </div>
                  <p className="text-xs text-slate-400">
                    Drag the green nodes in plan view to sculpt the footprint. Click “Insert on Edge” then click any edge.
                  </p>
                </div>
              )}

              {selectedItem.type === "image" && (
                <div className={panelSectionLoose}>
                  <button
                    onClick={() => updateItem(selectedItem.id, { aspectRatioLocked: !(selectedItem as ImageItem).aspectRatioLocked })}
                    className={`flex items-center gap-2 text-sm font-medium w-full p-2 rounded border ${(selectedItem as ImageItem).aspectRatioLocked ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-white border-slate-200 text-slate-400"
                      }`}
                  >
                    {(selectedItem as ImageItem).aspectRatioLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                    Maintain Proportions
                  </button>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Width</label>
                      <input
                        type="number"
                        value={Math.round((selectedItem as any).width)}
                        onChange={e => updateImageSize(selectedItem.id, parseInt(e.target.value), undefined)}
                        className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Height</label>
                      <input
                        type="number"
                        value={Math.round((selectedItem as any).height)}
                        onChange={e => updateImageSize(selectedItem.id, undefined, parseInt(e.target.value))}
                        className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Size Scale</label>
                    <input
                      type="range"
                      min="10"
                      max="600"
                      value={Math.max((selectedItem as any).width, (selectedItem as any).height)}
                      onChange={e => {
                        const size = parseInt(e.target.value);
                        if ((selectedItem as any).width >= (selectedItem as any).height) {
                          updateImageSize(selectedItem.id, size, undefined);
                        } else {
                          updateImageSize(selectedItem.id, undefined, size);
                        }
                      }}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />
                  </div>
                </div>
              )}

              {selectedItem.type === "tree" && (
                <div className={panelSectionLoose}>
                  {/* Tree Type Selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Tree Type</label>
                    <div className="grid grid-cols-4 gap-1">
                      {(['deciduous', 'conifer', 'palm', 'bush'] as const).map(type => (
                        <button
                          key={type}
                          onClick={() => updateItem(selectedItem.id, { treeType: type, species: undefined, variant: undefined, seed: undefined })}
                          className={`px-2 py-1.5 text-xs rounded capitalize transition-colors ${((selectedItem as TreeItem).treeType ?? 'deciduous') === type
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                            }`}
                        >
                          {type === 'deciduous' ? '🌳' : type === 'conifer' ? '🌲' : type === 'palm' ? '🌴' : '🌿'} {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Species (ez-tree's kinds) and another tree of it */}
                  {((selectedItem as TreeItem).treeType ?? 'deciduous') !== 'palm' && (() => {
                    const tree = selectedItem as TreeItem;
                    const shape = tree.treeType === 'conifer' ? 'conifer' : tree.treeType === 'bush' ? 'bush' : 'broadleaf';
                    const current = tree.species ?? speciesOfPreset(shape, specOf(shape, tree.variant ?? variantOf(tree.id, shape)).preset);
                    return (
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-400 uppercase">Species</label>
                        <div className="grid grid-cols-4 gap-1" role="group" aria-label="Species" data-testid="tree-species">
                          {SPECIES[shape].map(sp => (
                            <button
                              key={sp.id}
                              aria-pressed={current === sp.id}
                              onClick={() => updateItem(tree.id, { species: sp.id, leaf: undefined })}
                              className={`px-1 py-1.5 text-[11px] rounded transition-colors truncate ${current === sp.id ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                              title={sp.label}
                            >
                              {sp.label}
                            </button>
                          ))}
                        </div>
                        <button
                          onClick={() => updateItem(tree.id, { seed: Math.floor(Math.random() * 1e6), species: current, variant: undefined })}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-200"
                          title="Grow a different tree of this species"
                          data-testid="tree-new-shape"
                        >
                          <Shuffle className="w-3.5 h-3.5" /> New shape
                        </button>
                        {/* (GlideLine's tree settings: how it's built and how it leans; low branches hide what's behind them) */}
                        {(() => {
                          const spec = specOf(shape, tree.variant ?? variantOf(tree.id, shape));
                          const base = presetDefaults(SPECIES[shape].find(sp => sp.id === current)?.presets[0] ?? spec.preset);
                          const limbMin = shape === "conifer" ? 20 : 1, limbMax = shape === "conifer" ? 140 : 14;
                          const row = (label: string, value: number, min: number, max: number, step: number, said: string, on: (v: number) => void, aria: string) => (
                            <label className="block text-[11px] text-slate-400">
                              <span className="flex justify-between"><span>{label}</span><span className="text-slate-300">{said}</span></span>
                              <input type="range" aria-label={aria} min={min} max={max} step={step} value={value} onChange={e => on(Number(e.target.value))} onPointerUp={() => saveHistory()} className="w-full accent-emerald-500" />
                            </label>
                          );
                          const crown = Math.round((tree.crownBase ?? base.crownBase) * 100), trunk = Math.round((tree.trunk ?? 1) * 100), leaves = Math.round((tree.fullness ?? 1) * 100);
                          return (
                            <details className="rounded-lg bg-white/[0.04] px-2.5 py-1.5" data-testid="tree-shape">
                              <summary className="cursor-pointer text-[11px] font-semibold text-slate-300">Shape: branches, trunk, leaves, lean</summary>
                              <div className="mt-2 space-y-2">
                                {row("Branches start", crown, 0, 90, 1, `${crown}% up the trunk`, v => updateItem(tree.id, { crownBase: v / 100, species: current }), "Branches start, percent up the trunk")}
                                {row(shape === "conifer" ? "Branches" : "Limbs", Math.round(tree.limbs ?? base.limbs), limbMin, limbMax, 1, String(Math.round(tree.limbs ?? base.limbs)), v => updateItem(tree.id, { limbs: v, species: current }), "How many limbs")}
                                {row("Trunk", trunk, 40, 250, 5, trunk === 100 ? "As grown" : trunk < 100 ? `Thinner (${trunk}%)` : `Thicker (${trunk}%)`, v => updateItem(tree.id, { trunk: v / 100, species: current }), "Trunk thickness, percent")}
                                {row("Leaves", leaves, 25, 180, 5, leaves === 100 ? "As grown" : leaves < 100 ? `Sparser (${leaves}%)` : `Fuller (${leaves}%)`, v => updateItem(tree.id, { fullness: v / 100, species: current }), "Leaves, percent")}
                                {row("Lean", Math.round(tree.lean ?? 0), 0, 30, 1, tree.lean ? `${Math.round(tree.lean)}°` : "Upright", v => updateItem(tree.id, { lean: v }), "Lean in degrees")}
                                {!!tree.lean && row("Leans toward", Math.round(tree.leanDir ?? 0), 0, 359, 5, `${Math.round(tree.leanDir ?? 0)}°`, v => updateItem(tree.id, { leanDir: v }), "Lean direction in degrees")}
                              </div>
                            </details>
                          );
                        })()}
                      </div>
                    );
                  })()}

                  {/* Height Slider */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                      <span>Height</span>
                      <span>{(selectedItem as TreeItem).height ?? 30}</span>
                    </label>
                    <input
                      type="range"
                      min="5"
                      max="300"
                      value={(selectedItem as TreeItem).height ?? 30}
                      onChange={e => updateItem(selectedItem.id, { height: parseInt(e.target.value) })}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />
                  </div>

                  {/* Width Multiplier Slider */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                      <span>Canopy Width</span>
                      <span>{((selectedItem as TreeItem).width ?? 1).toFixed(1)}x</span>
                    </label>
                    <input
                      type="range"
                      min="0.5"
                      max="2.5"
                      step="0.1"
                      value={(selectedItem as TreeItem).width ?? 1}
                      onChange={e => updateItem(selectedItem.id, { width: parseFloat(e.target.value) })}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />
                  </div>

                  {/* Canopy Size (Radius) Slider */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                      <span>Canopy Size</span>
                      <span>{(selectedItem as TreeItem).radius * 2} ft across</span>
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={(selectedItem as TreeItem).radius}
                      onChange={e => updateItem(selectedItem.id, { radius: parseInt(e.target.value) })}
                      className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />
                  </div>
                </div>
              )}

              {selectedItem.type === "camera" && (
                <>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-1" data-testid="camera-verdict">
                  {cameraDetails(selectedItem as CameraItem).map((d, i) => (
                    <div key={i} className={`text-xs ${d.tone === "good" ? "text-emerald-300" : d.tone === "warn" ? "text-amber-300" : d.tone === "bad" ? "text-red-300" : "text-slate-300"}`}>
                      {d.text}
                      {d.fix && (
                        <button
                          onClick={() => {
                            const cam = selectedItem as CameraItem;
                            if (d.fix!.heightFt !== undefined) setCameraMountHeight(cam, d.fix!.heightFt);
                            if (d.fix!.pitch !== undefined) updateItem(cam.id, { pitch: d.fix!.pitch });
                            setTimeout(() => saveHistory(), 50);
                          }}
                          className="ml-1.5 px-1.5 py-0.5 rounded-md border border-amber-400/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 text-[11px] font-semibold"
                        >
                          {d.fix.label}
                        </button>
                      )}
                    </div>
                  ))}
                  <button onClick={() => lookThrough(selectedItem.id)} className="mt-1.5 w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold">
                    <Eye className="w-4 h-4" /> Look through this camera
                  </button>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button onClick={() => copyCameraSettings(selectedItem as CameraItem)} className="py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-200" title="Copy this camera's lens, resolution, tilt and height (Ctrl+Shift+C)">
                      Copy settings
                    </button>
                    <button onClick={() => pasteCameraSettings(selectedItem as CameraItem)} className="py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-slate-200" title="Give this camera the copied settings (Ctrl+Shift+V)">
                      Paste settings
                    </button>
                  </div>
                </div>
                <div className={panelSection}>
                  <CameraSetupPanel
                    camera={selectedItem as CameraItem}
                    mountHeight={(selectedItem as CameraItem).mount?.height ?? (selectedItem as CameraItem).height ?? DEFAULT_CAMERA_HEIGHT_FT}
                    onChange={updates => updateItem(selectedItem.id, updates)}
                    onMountHeightChange={height => setCameraMountHeight(selectedItem as CameraItem, height)}
                    aiming={aimingCameraId === selectedItem.id}
                    onAimAtPoint={() => { setViewMode("plan"); setAimingCameraId(aimingCameraId === selectedItem.id ? null : selectedItem.id); }}
                    targets={targetItems.map(t => ({ id: t.id, label: t.label }))}
                    onAimAtTarget={id => { const t = targetItems.find(x => x.id === id); if (t) aimCameraAt(selectedItem.id, { x: t.x, y: t.y }); }}
                  />
                </div>
                <details className={`${panelSectionLoose} group`}>
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-xs font-semibold text-slate-300">
                    <span className="uppercase whitespace-nowrap">Exact settings</span>
                    <span className="text-slate-500 font-normal text-right group-open:hidden">view width, range, turn, tilt, height, notes</span>
                  </summary>
                  <div className="space-y-4 pt-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 flex justify-between">
                      <span>View width</span>
                      <span>{Math.round(cameraHFov)}°</span>
                    </label>
                    <input type="range" min="10" max="180" value={cameraHFov} onChange={e => { const h = parseInt(e.target.value); updateCameraFov(selectedItem.id, h, vFovFromH(h, cameraAspect), cameraAspect); }} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 flex justify-between">
                      <span>Shown out to</span>
                      <span>{Math.round((selectedItem as CameraItem).range)} ft</span>
                    </label>
                    <input type="range" min="5" max="800" value={(selectedItem as CameraItem).range} onChange={e => updateItem(selectedItem.id, { range: parseInt(e.target.value) })} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 flex justify-between">
                      <span>Turn</span>
                      <span>{Math.round(selectedItem.rotation)}°</span>
                    </label>
                    <input type="range" min="0" max="360" value={selectedItem.rotation} onChange={e => updateItem(selectedItem.id, { rotation: parseInt(e.target.value) })} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 flex justify-between">
                      <span>Tilt</span>
                      <span>{Math.round((selectedItem as CameraItem).pitch ?? DEFAULT_CAMERA_PITCH)}°</span>
                    </label>
                    <input type="range" min="-89" max="30" value={(selectedItem as CameraItem).pitch ?? DEFAULT_CAMERA_PITCH} onChange={e => updateItem(selectedItem.id, { pitch: parseInt(e.target.value) })} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400 flex justify-between">
                      <span>Height</span>
                      <span>{Math.round((selectedItem as CameraItem).mount?.height ?? (selectedItem as CameraItem).height ?? 10)} ft</span>
                    </label>
                    <input type="range" min="2" max="40" value={(selectedItem as CameraItem).mount?.height ?? (selectedItem as CameraItem).height ?? 10} onChange={e => setCameraMountHeight((selectedItem as CameraItem), parseInt(e.target.value))} className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400">Picture shape</label>
                    <select
                      value={cameraAspect}
                      onChange={e => {
                        const aspect = parseFloat(e.target.value);
                        updateCameraFov(selectedItem.id, cameraHFov, vFovFromH(cameraHFov, aspect), aspect);
                      }}
                      className="w-full bg-zinc-900 border border-white/20 rounded-lg p-2 text-sm text-slate-200 focus:border-emerald-500 outline-none"
                    >
                      <option value={16 / 9}>16:9 (most cameras)</option>
                      <option value={4 / 3}>4:3</option>
                      <option value={1}>1:1</option>
                    </select>
                  </div>
                  {mountType === "building" && (
                    <button
                      onClick={() => {
                        const pos = getCameraPlanPosition(selectedItem as CameraItem);
                        updateItem(selectedItem.id, { x: pos.x, y: pos.y, mount: { type: "free", height: (selectedItem as CameraItem).mount?.height ?? (selectedItem as CameraItem).height ?? 10 } });
                      }}
                      className="w-full py-2 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200"
                    >
                      Take it off the wall (free-standing)
                    </button>
                  )}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-400">Notes (in the report)</label>
                    <textarea
                      value={(selectedItem as CameraItem).description}
                      onChange={e => updateItem(selectedItem.id, { description: e.target.value })}
                      className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 focus:border-emerald-500 outline-none h-16"
                    />
                  </div>
                  </div>
                </details>
                </>
              )}

              {selectedItem.type !== "image" && selectedItem.type !== "parking" && COLORS[selectedItem.type as keyof typeof COLORS] && (
                <div className={`${panelSection} ${inspectorOrder("color")}`}>
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Color Code</label>
                  <div className="flex flex-wrap gap-2">
                    {COLORS[selectedItem.type as keyof typeof COLORS].map(color => (
                      <button
                        key={color}
                        onClick={() => updateItem(selectedItem.id!, { color })}
                        className={`w-8 h-8 rounded-full border-2 transition-all ${(selectedItem as any).color === color ? "border-slate-800 scale-110" : "border-transparent hover:scale-105"}`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {selectedItem.type === "target" && (() => {
                const t = selectedItem as TargetItem;
                const result = targetResults.get(t.id);
                const status = targetStatus(result);
                const cams = items.filter(i => i.type === "camera") as CameraItem[];
                const chipCls = (on: boolean) => `px-2 py-1.5 rounded-lg text-[11px] font-semibold border ${on ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`;
                return (
                  <div className={panelSection}>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="w-3 h-3 rounded-full" style={{ background: STATUS_COLOR[status] }} />
                      <span className="text-slate-200 font-semibold">
                        {status === "met" ? "Covered" : status === "partial" ? "Seen, but not enough detail" : "Not covered yet"}
                      </span>
                    </div>
                    <label className="text-xs font-semibold text-slate-400 uppercase">What is it?</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(Object.keys(TARGET_KINDS) as TargetItem["kind"][]).map(k => (
                        <button key={k} className={chipCls(t.kind === k)} onClick={() => updateItem(t.id, { kind: k, goal: TARGET_KINDS[k].goal, ...(t.label.startsWith(TARGET_KINDS[t.kind].label) ? { label: t.label.replace(TARGET_KINDS[t.kind].label, TARGET_KINDS[k].label) } : {}) })}>
                          {TARGET_KINDS[k].label}
                        </button>
                      ))}
                    </div>
                    <label className="text-xs font-semibold text-slate-400 uppercase">Detail needed</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        ["identify", "See faces"],
                        ["recognize", "Recognize people"],
                        ["observe", "See what's happening"],
                        ["detect", "Notice someone"]
                      ] as [TargetItem["goal"], string][]).map(([g, label]) => (
                        <button key={g} className={chipCls(t.goal === g)} onClick={() => updateItem(t.id, { goal: g })}>{label}</button>
                      ))}
                    </div>
                    {cams.length > 0 && (
                      <>
                        <label className="text-xs font-semibold text-slate-400 uppercase">Point a camera here</label>
                        <div className="flex flex-wrap gap-1.5">
                          {cams.map((c, i) => (
                            <button key={c.id} className={chipCls(false)} onClick={() => aimCameraAt(c.id, { x: t.x, y: t.y })} title={`Turn and tilt ${c.label} toward ${t.label}`}>
                              {c.label || `Camera ${i + 1}`}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}

              {selectedItem.type === "building" && (
                <button
                  type="button"
                  onClick={() => setShowMoreOptions(v => !v)}
                  aria-expanded={showMoreOptions}
                  className={`${inspectorOrder("toggle")} flex items-center justify-between w-full px-1 text-xs font-semibold text-slate-400 hover:text-slate-200`}
                >
                  <span>{showMoreOptions ? "Fewer options" : "More options: rotation, label font, corners"}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showMoreOptions ? "rotate-180" : ""}`} />
                </button>
              )}

              <div className={`${panelSection} order-last`}>
                <button
                  onClick={() => deleteItem(selectedItem.id)}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-red-500/30 text-red-400 hover:text-red-200 hover:bg-red-500/10 transition-colors text-sm font-semibold"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete {selectedItem.type === "paving" ? PAVING_KINDS[(selectedItem as PavingItem).kind].label.toLowerCase() : getItemTypeLabel(selectedItem.type)}
                </button>
              </div>
            </div>
          ) : showProjectSettings ? (
            <div className="p-6 flex flex-col gap-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2">
                  <MapIcon className="w-5 h-5 text-slate-400" />
                  <h2 className="font-bold text-lg text-slate-200">Plan Settings</h2>
                </div>
                <button
                  onClick={() => setRightPanelMode("properties")}
                  className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  title="Close Panel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className={panelSection}>
                <label className="text-xs font-semibold text-slate-400 uppercase">Plan Name</label>
                <input
                  type="text"
                  value={projectName}
                  onChange={e => setProjectName(e.target.value)}
                  className="w-full bg-transparent border border-white/20 rounded-lg p-2 text-sm text-slate-200 custom-input focus:border-emerald-500 outline-none"
                />
              </div>

              <div className={panelSectionLoose}>
                <h3 className="text-sm font-semibold text-slate-300">Grid</h3>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                    <span>Grid size</span>
                    <span>{gridSize} ft</span>
                  </label>
                  <input
                    type="range"
                    min="2"
                    max="80"
                    value={gridSize}
                    onChange={e => changeGridSize(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                  />
                </div>
                <label className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 cursor-pointer">
                  Show grid (blank plans)
                  <input type="checkbox" className="accent-emerald-500" checked={showGrid} onChange={() => setShowGrid(prev => !prev)} />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 cursor-pointer">
                  Snap to grid
                  <input type="checkbox" className="accent-emerald-500" checked={snapToGrid} onChange={() => setSnapToGrid(prev => !prev)} />
                </label>
              </div>

              {backgroundImg && (
                <div className={panelSectionLoose}>
                  <h3 className="text-sm font-semibold text-slate-300">Map image</h3>
                  <button
                    onClick={() => setMapMoveMode(v => !v)}
                    className={`w-full py-2 rounded-lg text-xs font-semibold border ${mapMoveMode ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}
                  >
                    {mapMoveMode ? "Moving the map: drag it, then click here when done" : "Move the map to line it up"}
                  </button>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-400 uppercase flex justify-between">
                      <span>Map opacity</span>
                      <span>{Math.round(bgSettings.opacity * 100)}%</span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={bgSettings.opacity}
                      onChange={e => setBgSettings({ ...bgSettings, opacity: parseFloat(e.target.value) })}
                      className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />
                  </div>
                </div>
              )}

              <div className={panelSectionLoose}>
                <h3 className="text-sm font-semibold text-slate-300">Camera cones in 3D</h3>
                <label className="flex items-center justify-between text-sm text-slate-300 cursor-pointer">
                  Show cones
                  <input type="checkbox" className="accent-emerald-500" checked={frustumSettings.visible} onChange={e => setFrustumSettings({ ...frustumSettings, visible: e.target.checked })} />
                </label>
                {frustumSettings.visible && (
                  <>
                    <label className="flex items-center justify-between text-sm text-slate-300 cursor-pointer">
                      Selected camera only
                      <input type="checkbox" className="accent-emerald-500" checked={frustumSettings.showAll === false} onChange={e => setFrustumSettings({ ...frustumSettings, showAll: !e.target.checked })} />
                    </label>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-400">
                        <span>Opacity</span>
                        <span>{Math.round(frustumSettings.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={frustumSettings.opacity}
                        onChange={e => setFrustumSettings({ ...frustumSettings, opacity: parseFloat(e.target.value) })}
                        className="w-full accent-emerald-500 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            null
          )}
        </div>
      </div>
    </div>
  );
}
