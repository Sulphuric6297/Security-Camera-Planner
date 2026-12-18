// Every feature and setting, once (GlideLine's help guide): what it is, what it's for and where it
// is. The Help guide reads it as chapters; Go to (Ctrl+K) finds any of it; each topic's Show me
// takes you to the control and points at it (src/components/showSetting.ts).
import type { WorkflowStepId } from "../components/AppHeader";

/** Where a setting is: its step, a thing to pick first (its panel holds the setting), something
 * to click open first, and the control itself (CSS selectors: the first on screen is used). */
export interface Where {
  step?: WorkflowStepId;
  pick?: "camera" | "building" | "tree" | "fence" | "paving" | "pole" | "target";
  /** Clicked first when the control isn't on screen yet (a panel's button). */
  open?: string;
  find: string;
  /** What the note beside the control says. */
  say: string;
}

export type GuideSection = "start" | "site" | "plan" | "cameras" | "review" | "report" | "onsite" | "keys";

export interface Topic {
  id: string;
  section: GuideSection;
  title: string;
  /** What it does, in a few plain sentences (a blank line starts a new paragraph). */
  body: string;
  /** Other words people search with. */
  words?: string;
  where?: Where;
}

export const SECTIONS: { id: GuideSection; title: string; intro: string }[] = [
  { id: "start", title: "Getting started", intro: "The planner rebuilds your property in 3D from the real place (its photo, ground, buildings, trees and what's mapped around it), so you can see what each camera will see before you buy or mount one. Five steps along the top take you from finding your home to a printed plan." },
  { id: "site", title: "Your property", intro: "The Site step brings the real place in: the satellite photo, the ground's shape, the buildings, the trees and the roads, sidewalks, fences and water around it." },
  { id: "plan", title: "Buildings, trees and the rest", intro: "The Buildings step is where the place is made right: your house's shape, height, siding, windows and doors, and the trees, fences, cars and paving that stand in a camera's way." },
  { id: "cameras", title: "Cameras", intro: "The Cameras step places and aims cameras: on a wall, a pole or a post, with a real lens, resolution and mounting height." },
  { id: "review", title: "Checking what they see", intro: "The Review step shows whether the spots you care about are covered, and lets you look through each camera, by day and at night." },
  { id: "report", title: "The report", intro: "The Report step makes the plan to keep or hand to an installer: each camera's view, the parts list, cable runs and recorder storage." },
  { id: "onsite", title: "At the property", intro: "On a phone at the property, the planner can show where you stand and aim a camera where the phone points." },
  { id: "keys", title: "Moving around and shortcuts", intro: "The map is 2D and 3D in one. Most tools have a key; press ? for the full list." }
];

export const TOPICS: Topic[] = [
  // ------------------------------------------------------------------ Getting started
  {
    id: "steps", section: "start", title: "The five steps",
    body: "Site brings your property in. Buildings makes it right. Cameras is where you place and aim them. Review checks what they see, and Report makes the plan to print.\n\nYou can jump between steps whenever you like. Each step's panel on the left says what to do next, with a Next button at its foot.",
    words: "workflow order steps next site buildings cameras review report",
    where: { find: 'nav[aria-label="Steps"] ol, nav[aria-label="Step bar"]', say: "The five steps: click one to go there." }
  },
  {
    id: "tour", section: "start", title: "Show me around",
    body: "A short walk through the app: the steps, the map, the tools and where a camera's view is. Next (or the arrow keys) goes on; Esc leaves it. Start it from the start card or from More at the top right.",
    words: "tour walkthrough tutorial learn help"
  },
  {
    id: "go-to", section: "start", title: "Go to (Ctrl+K)",
    body: "Type a few letters of a camera's, a spot's or a building's name, a step, or any setting in this guide, and Enter takes you there. Ctrl+K or / opens it, as does the Go to button at the top.",
    words: "search find jump command palette ctrl k"
  },
  {
    id: "save", section: "start", title: "Saving and opening plans",
    body: "Your plan saves itself in this browser as you go, and opens again next time. Save writes a plan file to keep or move to another computer; Open brings one back. New starts a fresh plan and keeps the old one under Recent plans, where you can reopen, copy or delete it.",
    words: "save open new recent file autosave backup"
  },
  // ------------------------------------------------------------------ Site
  {
    id: "find-home", section: "site", title: "Finding your home",
    body: "Search for your address, or pan and zoom the map to it. The frame shows the area that comes in: drag it to move it, Draw the area to draw your own, or Use this view to take what's on screen. Click a building on the map to leave it out.\n\nThe panel says how big the area is and what will come in, each part with its own switch and where it comes from.",
    words: "import address search property frame area lot locate",
    where: { step: "site", open: '[data-testid="start-find"], [data-testid="change-site"]', find: 'input[aria-label="Search address"], [data-testid="place-chip"]', say: "Search for your address here, or Search again." }
  },
  {
    id: "what-comes-in", section: "site", title: "What comes in",
    body: "The satellite photo (and when it was taken), the ground's shape, the buildings, the trees, and the roads, sidewalks, driveways, fences, hedges, water, street lights and utility poles mapped around the home. Each has a switch before the import. Trees are measured from the air where a USGS survey flew; elsewhere they're found on the photo.\n\nMore options holds the rest: the measured trees' smallest size and crowns, growing them to today, ground height and your own map or elevation file.",
    words: "osm openstreetmap roads sidewalks fences water lidar trees photo date buildings switches more options",
    where: { step: "site", open: '[data-testid="start-find"], [data-testid="change-site"]', find: '[data-testid="import-what"]', say: "Each part that comes in, with its switch." }
  },
  {
    id: "photo-date", section: "site", title: "When the photo was taken",
    body: "The card after an import says when the satellite photo was taken and whether the trees were in leaf. An old photo may miss a tree since cut down or a shed since built: fix those by hand in the Buildings step.\n\nWhere the tree survey flew in winter, trees it couldn't pick out bare come in from a summer photo.",
    words: "photo date season old imagery leaf winter summer satellite age"
  },
  {
    id: "re-import", section: "site", title: "Bringing it in again",
    body: "Import again replaces what came in last time with fresh data. What you changed by hand (a fence's height, a moved tree, a building's name) stays as you left it, and cameras on a building stay on it.",
    words: "reimport refresh update again keep edits",
    where: { step: "site", find: '[data-testid="change-site"]', say: "Brings the site in again; your own changes stay." }
  },
  {
    id: "map-look", section: "site", title: "How the map looks: sun, ground, roofs",
    body: "The Map button on the map opens the sun and time of day (shadows fall as they will), the ground texture (lawn, concrete and asphalt where the photo shows them, grass blades up close), the photo on roofs, and the elevation shading and contour lines.",
    words: "sun time of day shadows ground texture grass roofs photo elevation contours map settings",
    where: { open: '[title^="How the map looks"]', find: '[data-testid="map-panel"]', say: "The sun, the ground and the roofs." }
  },
  {
    id: "terrain", section: "site", title: "Shaping the ground",
    body: "The Ground tool shapes the land: pick a brush (Raise, Lower, Flatten, Smooth or Restore), set its size and strength, and drag over the ground; hold still to keep going. Only the ground moves while you paint; the rest follows when you let go. Restore puts the ground back as it came in, wherever you changed it.\n\nBanks and slopes hide what's behind them from a camera, so it's worth getting the ground right near cameras. How the elevation shows (contours, shading) and bringing it in again are under Elevation data in the same panel.",
    words: "terrain sculpt raise lower flatten smooth restore slope berm elevation brush ground tool",
    where: { open: '[title="Shape the terrain"]', find: '[data-testid="terrain-panel"], [title="Shape the terrain"]', say: "The ground brushes." }
  },
  {
    id: "ground-paint", section: "site", title: "Painting the ground",
    body: "Paint grass, dirt, gravel, mulch, concrete or asphalt where the photo got it wrong. Shift takes paint off; Undo works as anywhere.",
    words: "paint ground grass dirt gravel mulch concrete asphalt brush",
    where: { open: '[title="Shape the terrain"]', find: '[title^="Paint grass, dirt"]', say: "The ground paint brush." }
  },
  // ------------------------------------------------------------------ Buildings and the rest
  {
    id: "house", section: "plan", title: "Your house: shape, height and roof",
    body: "Pick your house to change it. Drag its corners and edges to reshape it, its height handle for the walls, and the roof shapes by its walls for each end. Reshape to the roof on the photo snaps it to the photo's outline (L and T shapes too). Your house is marked as yours: cameras mount on its walls.",
    words: "building house shape corners height stories roof gable hip flat reshape",
    where: { step: "buildings", pick: "building", find: '[data-testid="building-shape"]', say: "The house's shape and height." }
  },
  {
    id: "siding", section: "plan", title: "Siding, roofing and roof color",
    body: "Pick the siding and roofing your house really has, from photographed swatches, and the roof's color. They're what a camera's picture shows of your house.",
    words: "siding brick vinyl stone roofing shingles metal roof color material",
    where: { step: "buildings", pick: "building", find: '[data-testid="building-siding"]', say: "The siding your house has." }
  },
  {
    id: "windows-doors", section: "plan", title: "Windows, doors, porches and wings",
    body: "Add a window, door, porch or wing from the house's panel. Drag a window up or down its wall, or its bottom square for the sill. Ctrl+C and Ctrl+V copy a window; right-click a porch to copy it or add steps. Cameras see under porches and carports.",
    words: "window door porch carport wing deck steps opening garage",
    where: { step: "buildings", pick: "building", find: '[data-testid="openings"], [title="Add a window, door, porch or wing"]', say: "Windows, doors, porches and wings." }
  },
  {
    id: "trees", section: "plan", title: "Trees and bushes",
    body: "Trees block views, so they're real 3D trees: pick one to set its species, height and crown, and New shape grows another of the same species. Shape settings move where the branches start, the limbs, the trunk and the lean. The Woods brush plants or clears many at once (Shift clears).\n\nTrees in front of the house turn see-through on the map so you can work behind them; in a camera's picture they're as solid as they are.",
    words: "tree bush shrub species height crown woods brush shape lean",
    where: { step: "buildings", pick: "tree", find: '[data-testid="tree-species"]', say: "The tree's species." }
  },
  {
    id: "fences", section: "plan", title: "Fences, walls and hedges",
    body: "The Fence tool (E) draws a privacy fence, rail fence, chain link, wall or hedge. Privacy fences, walls and hedges block what's below their top; rail fences and chain link don't. A camera mounted higher sees over them.",
    words: "fence wall hedge privacy chain link rail block",
    where: { step: "buildings", pick: "fence", find: '[data-testid="fence-style"]', say: "The fence's kind and height." }
  },
  {
    id: "paving", section: "plan", title: "Driveways, walkways, patios and pools",
    body: "The Paving tool (W) lays a driveway, walkway or patio along a line you can bend, or as a free shape. Pick its surface and width. A drawn driveway becomes a spot to protect.",
    words: "driveway walkway patio path pool paving asphalt concrete",
    where: { step: "buildings", pick: "paving", find: '[aria-label="Paving kind"], [aria-label="Surface"]', say: "Its kind and surface." }
  },
  {
    id: "vehicles", section: "plan", title: "Parked cars",
    body: "The Vehicle tool (P) parks a car, SUV, pickup or van at its real size. They block a camera's view of the street or driveway as real ones do.",
    words: "car vehicle truck van suv parked parking",
  },
  // ------------------------------------------------------------------ Cameras
  {
    id: "place-camera", section: "cameras", title: "Placing a camera",
    body: "The Camera tool (C) places one. Put it on a wall and it mounts there, facing out; on a street light or utility pole it goes up the pole. Drag its aim handle to turn and tilt it, its side handles for the field of view, and its far handle for the range.",
    words: "camera place add mount wall pole aim rotate tilt field of view range handles",
    where: { step: "cameras", find: '[aria-label="Tools"]', say: "Pick the Camera tool, then click where it goes." }
  },
  {
    id: "camera-model", section: "cameras", title: "Camera model, lens and resolution",
    body: "Pick a real camera model, or set the lens, resolution and mounting by hand. The detect, observe, recognize and identify distances (DORI) say how far it makes out a person, a face or a plate.",
    words: "model lens resolution megapixels dori detect observe recognize identify focal length catalog",
    where: { step: "cameras", pick: "camera", find: '[data-testid="camera-model"]', say: "The camera's model." }
  },
  {
    id: "mount-advice", section: "cameras", title: "Mounting advice",
    body: "The camera's panel warns of the common mistakes: too high or steep to see faces, a doorbell at the wrong height, tilted to the ground, or facing a low sun. Each has a one-click fix.",
    words: "advice warning too high steep face doorbell glare sun fix",
    where: { step: "cameras", pick: "camera", find: '[data-testid="camera-verdict"], [data-testid="camera-readout"]', say: "What this camera will make out, and any advice." }
  },
  {
    id: "look-through", section: "cameras", title: "Looking through a camera",
    body: "Enter (or Look through) shows the camera's own picture, rendered from the 3D scene: drag to aim it, scroll to zoom the lens, the arrows to go to the next camera, N for night (infrared). Esc goes back.",
    words: "look through view preview picture pov enter night infrared",
    where: { step: "cameras", pick: "camera", find: '[title^="Look through this camera"]', say: "Shows this camera's own picture." }
  },
  {
    id: "spots", section: "cameras", title: "Spots to protect",
    body: "Mark the spots that matter (M): the front door, a gate, the driveway. Each has a goal (see someone, recognize them, read a plate) and the checklist says which are covered. Aim at a spot turns a camera to it; Suggest cameras places cameras that cover them.",
    words: "spot protect target goal door gate driveway checklist suggest cameras aim",
    where: { step: "review", find: '[aria-label="Protected spots"], [data-testid="coverage-panel"]', say: "The spots to protect and whether each is covered." }
  },
  // ------------------------------------------------------------------ Review
  {
    id: "coverage", section: "review", title: "Coverage and blind spots",
    body: "The score and checklist say which spots are covered, and by which camera. Show blind spots shades what no camera sees. Fix a spot aims and zooms the best camera at it, or turns an idle one.",
    words: "coverage score blind spots checklist fix uncovered",
    where: { step: "review", find: '[data-testid="coverage-score"], [data-testid="coverage-panel"]', say: "How much is covered." }
  },
  {
    id: "night", section: "review", title: "At night",
    body: "Check at night limits every camera to its infrared reach, so you see what it covers in the dark. In a camera's picture, N shows its night view. Street lights mapped near the home are there too.",
    words: "night infrared ir dark lights",
    where: { step: "review", find: '[aria-label="Check at night"]', say: "Limits each camera to its night vision." }
  },
  {
    id: "camera-wall", section: "review", title: "The camera wall",
    body: "The camera wall shows every camera's picture at once, as a recorder's screen would. Switch to it beside 2D and 3D.",
    words: "camera wall grid all cameras nvr monitor",
    where: { find: '[role="tablist"]', say: "2D, 3D and the camera wall." }
  },
  // ------------------------------------------------------------------ Report
  {
    id: "report", section: "report", title: "The PDF report and parts list",
    body: "The report has the plan, each camera's view, its settings, the coverage checklist and the parts list. Download it as a PDF, or the camera list as a spreadsheet.",
    words: "report pdf print parts list csv spreadsheet export schedule",
    where: { step: "report", find: '[data-testid="step-panel"]', say: "The report's options." }
  },
  {
    id: "cabling", section: "report", title: "Recorder, cables and storage",
    body: "Place the recorder (NVR) and the cable runs to each camera are drawn on the map, with their lengths (a run over 300 ft needs a switch). The storage estimate says how many days of recording the recorder's disks hold.",
    words: "recorder nvr cable cabling poe length storage days disk",
    where: { step: "report", find: '[data-testid="cabling"], [data-testid="storage-estimate"]', say: "Cable runs and recording storage." }
  },
  // ------------------------------------------------------------------ At the property
  {
    id: "my-location", section: "onsite", title: "Where you stand",
    body: "On a phone at the property, the locate button shows your dot on the map. Move here puts the picked camera where you stand (it says how far first).",
    words: "gps location locate phone here move here",
    where: { find: '[data-testid="locate-me"]', say: "Shows where you stand." }
  },
  {
    id: "aim-with-phone", section: "onsite", title: "Aim with your phone",
    body: "In a camera's picture, Aim with phone turns the camera to where the phone points: hold the phone where the camera will go and look around.",
    words: "aim phone compass gyro point orientation",
  },
  // ------------------------------------------------------------------ Moving around
  {
    id: "navigate", section: "keys", title: "Moving around the map",
    body: "Drag to pan, scroll or pinch to zoom. Right-drag (or Shift+drag) tilts and turns it into 3D; 2 looks straight down, 3 tilts. 0 fits the whole site, F the selection, N puts north up.",
    words: "pan zoom rotate tilt 3d 2d north fit navigate"
  },
  {
    id: "shortcuts", section: "keys", title: "Keyboard shortcuts",
    body: "V select, C camera, B building, R trace a roof, T tree, P vehicle, W paving, E fence, M a spot to protect, D measure, Esc cancel. Ctrl+Z undo, Delete removes. ? shows them all.",
    words: "keys keyboard shortcuts hotkeys"
  }
];

/** Topics matching what's typed (title first, then body and words). */
export const searchTopics = (q: string) => {
  const t = q.trim().toLowerCase();
  if (!t) return TOPICS;
  const words = t.split(/\s+/);
  const score = (x: Topic) => {
    const title = x.title.toLowerCase(), rest = `${x.body} ${x.words ?? ""}`.toLowerCase();
    if (!words.every(w => title.includes(w) || rest.includes(w))) return -1;
    return words.filter(w => title.includes(w)).length * 2 + (title.startsWith(t) ? 3 : 0);
  };
  return TOPICS.map(x => ({ x, s: score(x) })).filter(a => a.s >= 0).sort((a, b) => b.s - a.s).map(a => a.x);
};
