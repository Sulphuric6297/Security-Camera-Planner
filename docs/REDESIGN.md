# UX redesign plan

Goal: **super easy for a homeowner, still feature-rich for an installer.** This plan combines research
on comparable tools with an audit of every screen in the current app. Each phase ships on its own,
passes `npm run check`, and adds tests (see `CLAUDE.md`).

## Research summary

The closest tools are camera designers (Axis Site Designer, IPVM Camera Calculator, JVSG IP Video
System Design Tool, UniFi Design Center, Hik-Partner Pro) and solar layout tools (Aurora, OpenSolar,
Google Project Sunroof). The solar tools have the same flow: address → roof → place things → report.
What makes the best of them easy:

1. **Start from the address and do the work automatically.** Ask only "does this look right?"
   (Sunroof, Aurora). *We have this; keep it.*
2. **Use a stepper for the order of work, on one canvas you can always edit.** Users need to see where
   they are in the job but must never be locked into a wizard (Aurora sales mode, NN/g staged disclosure).
3. **Lead with outcomes, not specs.** "See faces at the front door" beats "6 mm lens, 4 MP" (Axis Camera
   Selector, System Surveyor Camera Advisor). Put specs under *Advanced*.
4. **Give a coverage verdict, not just pretty cones.** Mark what to protect, then get a checklist
   ("Front door: faces ✓ · Back door: not covered ✗") and blind spots (IPVM blind-spot map, JVSG dead
   zones, UniFi coverage preview).
5. **Use direct manipulation with live numbers.** Drag to aim, click a target to aim at it, and see
   distance and detail level while dragging (IPVM, Axis).
6. **Show the camera view next to the plan, live** (IPVM simulated view, JVSG 3D view).
7. **Use contextual, tiered controls.** Selecting something shows only what matters for it. A small
   floating bar holds its actions (SketchUp, Figma).
8. **Make empty states teach the next step, and keep undo forgiving everywhere** (NN/g).
9. **Generate the report from the design without re-entering anything.** Include an overview with
   numbered cameras, a page per camera, a coverage summary and a parts list (Axis BOM, UniFi PDF,
   JVSG proposals).
10. **Support touch:** handles ≥ 24 px (WCAG 2.5.8) with ≥ 44 px hit areas.

Anti-patterns to avoid: a blank canvas, specs first, every control at once, wizard lock-in, coverage
with no verdict, color-only meaning, confirm dialogs instead of undo, hidden shortcuts, tiny handles,
and previews that look exact without saying they are estimates.

## Audit of the current app (what to fix)

| Area | Problem |
| --- | --- |
| Header | "Report" appears twice (step 5 and the button). The steps don't change what the panel shows, so they feel decorative. The view tabs and steps compete. |
| Left toolbar | Icon-only with tiny letter hints. "Edit terrain" and "map" icons are unclear. |
| Side panel | The overview is good. The inspectors for vehicle, building and tree show everything at once, including leftovers (emoji vehicle buttons, X/Y fields). |
| 2D plan | No scale bar or north arrow, and no zoom-to-fit / zoom-to-selection. After importing a big site, the house is a speck. |
| Camera | Good setup panel (mount, lens, coverage distances, side view), but no verdict about what it covers. The preview floats over the plan. |
| 3D | Plain gray boxes: no roof shape, roofs not textured with the photo, blobby trees, a tiny camera model, five separate buttons (Set 3D BG, Take/Download Snapshot, Add to Report, Reset View). |
| Camera wall | Fine, but the empty state should offer "Add a camera". |
| Report | Technical "Scale" and "Padding" fields. A white body inside a dark app. "Plan PNG / Report PNG / Report PDF" is confusing. |
| Scale | ✅ Fixed: objects are now real size at any map scale (`src/lib/items.ts`). |
| Import | ✅ Good. Outlines now line up with the photo automatically, with nudges as a fallback. |

## Phases

### Phase 1: 3D that looks real (in progress: photo roofs, roof shapes, trees and real-size cameras/cars done)
- Texture roof tops with the aerial photo (project the plan image onto each roof), so 3D buildings
  look like the satellite view from above.
- Give roofs real shapes: flat or gable (hip/gable for houses, flat for large commercial
  footprints), with an inspector toggle. Add eaves and a parapet, and use a stucco/siding wall
  material tinted from the building color.
- Add a sky gradient with soft hemisphere light and sun shadows covering the site (done),
  plus a subtle ground contact shadow.
- Improve the trees (layered deciduous canopy, conifer cones, palm, bush). Give camera models
  (bullet, dome, turret) real size, with an always-visible color marker so they can be found
  from far away.
- Tests: roof meshes get the photo texture, roof type switch, model sizes sane, no WebGL errors.

### Phase 2: a simpler, step-driven interface (done)
- **The steps drive the side panel.** Site = import/re-import, map, elevation. Buildings = list,
  trace a roof, add or draw. Cameras = camera list, add, outcome presets. Review = coverage
  checklist and blind spots (phase 3). Report = the report builder (phase 4). Remove the duplicate
  "Report" button.
- **Floating action bar** next to the selection: duplicate, delete, rotate, aim-at (camera),
  lock. Inspectors get *Basic* and *Advanced* tiers, and the leftovers are removed.
- **2D essentials:** scale bar, north arrow, zoom-to-fit (`0`), zoom to selection (`F`).
  After an import, zoom to the buildings.
- **3D toolbar:** Reset view, Snapshot ▾ (download / add to report). The background goes under More.
- A shortcuts overlay (`?`), tooltips with shortcuts on every tool, and touch-size handles.
- Tests: step → panel mapping, action bar actions, zoom-to-fit, scale bar length correct at 2
  map scales, shortcut overlay.

### Phase 3: coverage you can trust (done; door suggestions still to do)
- **"What to protect":** click to add targets (door, gate, driveway, window, area) with a goal
  (identify / recognize / detect). Suggest doors along the building edges.
- **Coverage checklist + score** in Review: for each target, the best camera and the level reached,
  using line of sight blocked by buildings, plus overall % of targets met.
- **Blind-spot overlay:** shade site areas no camera sees (respecting walls).
- **Aim-at mode:** click a target or point and the camera's pan and tilt center it. Live readout
  while dragging the aim handle.
- **Outcome presets** on cameras: "See faces at the door", "Watch the driveway", "Read plates"
  → lens, resolution, tilt.
- Tests: line-of-sight blocking, target levels against hand-computed DORI, the checklist updates
  on aim, aim-at math.

### Phase 4: a one-click professional report (done)
- Cover page with the site overview and numbered camera badges, coverage summary and checklist,
  then a page per camera (view, DORI distances, mount, aim, targets covered). Add a parts list
  (cameras by model/lens) with a CSV export. Move scale and padding under Advanced, and match the
  dark style.
- Tests: the PDF contains every section; the CSV lists each camera.

### Phase 5: smart helpers (done: suggest cameras, night/IR check, storage estimate, touch-size handles)

Not done: suggesting doors automatically. Building footprints don't say where doors are, so guesses
would mostly be wrong. Marking them takes one click each.
- **Suggest cameras:** a greedy layout that covers every target from eave corners, then the user
  edits it.
- Night/IR range, storage estimate (days × bitrate), measure tool.

### Navigation and editing v2: one map view for 2D and 3D (done)

Why: two separate views (an SVG plan and an orbit-only 3D scene) each had their own navigation, and
editing in 3D was limited. Research on map and 3D editors (Google Earth/Maps 3D, Mapbox GL,
Figma, SketchUp, Blender and three.js editor patterns) points to one view with one camera, where
"2D" is just looking straight down.

- One view (`src/viewport/SiteView.ts`) with a perspective camera driven by camera-controls. The
  2D and 3D tabs animate between looking straight down (north up) and a tilted view; tilting with
  the mouse switches the tab to match.
- Map-style navigation everywhere: drag empty ground to pan (the ground stays under the cursor),
  scroll (mouse wheel or two fingers up/down) or pinch zooms at the cursor, a sideways two-finger swipe slides the map, right-drag or Shift/Ctrl+
  drag rotates and tilts, double-click zooms in. Compass (click for north up, snaps within 7°),
  zoom, fit, tilt and turn buttons; keys 2/3, Q/E, N, 0, F, +/-.
- Hit-test first: a press on a handle or a selected item edits it, a press on empty ground pans,
  and a click (under 4 px of movement) selects, places or deselects. Big things (buildings) only
  move once selected, so dragging across a map full of buildings still pans.
- Constant-size handles drawn as HTML over the scene: building corners, edge middles (drag to add
  a corner; double-click a corner to remove it), height bar, rotate knob (Shift snaps 15°); camera
  aim dot (sets turn and tilt so the camera looks there), field-of-view edges, range tip and a
  height bar; tree crown size; vehicle and overlay rotation. All work the same top-down or tilted.
- Placement shows a see-through preview of what a click will place, at real size, including the
  camera's coverage and where it would mount on a wall.
- A selected building turns see-through so the photo shows for lining it up.
- Buildings look solid by default (walls, darker pitched or lighter flat roofs, crisp outlines,
  soft contact shading); the satellite photo on roofs is an option ("Photo on roofs").
- Trees and parked cars are found on the imported photo and placed for you (`src/lib/geo/detect.ts`):
  crowns are vegetation that is darker and lumpier than the lawn over about a meter (lawns and
  shadows are smooth), cars are car-sized, car-shaped paint blobs on pavement. They are marked
  "from the photo", replaced on re-import, and listed in the import message so wrong ones get removed.
- Where a USGS 3DEP LiDAR survey covers the site, its trees replace the photo's: each at its
  measured spot, height and crown, conifers as conifers (`src/lib/lidar.ts`, read straight from
  the survey's tiles on AWS in background workers, `src/lib/geo/lidarFetch.ts`). The import
  message and the Site step say so ("measured from the air (USGS LiDAR 2021)"); with no survey, or
  one that can't be read, the photo's trees stay.
- The printed plan is a clean vector drawing of the whole site (`src/lib/planSvg.ts`).

### Workflow walkthrough fixes (done)

From walking the whole flow on screen (`npm run look -- -g flow`):

- Imported buildings take their real roof outline from the photo (L, T, notches) when it clearly
  matches the map data; otherwise they keep the map's outline. "Fit outline to the photo" redoes
  it for one building. Roofs follow every wing, and a notch stays open instead of being roofed over.
- Roofs are clearly darker than walls, so their shape reads from above.
- "My building": the house at the searched address is marked as yours; Suggest cameras only
  mounts on your buildings.
- Import closes by itself and lands on the plan (and the next step) with a short summary and a
  "View in 3D" button; where the imagery and elevation came from is on the Site step.
- The Site step is ticked only once the site is imported, not when the address is found.
- Map display toggles (elevation, photo on roofs) share one row; hover readouts show only when
  useful ("30 ft from Camera 1: recognize", elevation only while elevation is shown).
- The camera view is a window you drag (snaps to edges), resize or minimize; it opens clear of
  the camera and the inspector.

### Camera point of view first (done)

The point of the app is to see what each camera will see, so that is now a main mode, not a small
preview:

- "Look through" a camera (Enter, the selection bar, the camera window's expand button or a camera
  wall tile): the map view becomes that camera's picture, drawn from the same 3D scene (same
  models, shadows and light) with a daylight sky, distance haze and ground out to the horizon.
  Drag to aim, scroll to zoom the lens, ← → or the thumbnails to switch cameras, Esc for the map.
  A recorder-style stamp (camera number, name, time) and what the camera covers are shown.
- The small camera window, the camera wall and the report's camera views use the same renderer.
- Wall cameras go up at a face-friendly 9 ft by default (not the roofline).
- Trees are leafy (leaf cards around a dark core, branches); cars have a glass cabin, roof panel,
  arches, mirrors and seams.
- Roofs follow any outline (straight skeleton), so gable and hip work on odd shapes too.
- Trees and cars are found on the photo much more often: canopy is told from lawn by darkness and
  leaf texture (not shadow edges), touching crowns are split; cars are compared with the pavement
  around them, so silver, black and white cars all show, and rows of parked cars are split.

### Repeatable setup and safer files (done)

- The camera panel opens with a verdict card (what the camera covers, how well) and "Look through
  this camera"; the exact numbers sit under "Exact settings".
- The next camera starts like the last one you set up (lens, resolution, tilt, mount height).
  Copy/paste a camera's settings (Ctrl+Shift+C/V, or the buttons on the card); duplicating a wall
  camera slides the copy along the same wall.
- Measure tool (D): click two points for a distance; Shift+click chains a path with a total.
- Look through: Tour steps through every camera on its own; Night (N) shows the camera's
  infrared picture (black and white, dark beyond its IR reach) and can go into the report.
- Plan library: New never wipes the plan. It goes under Open plan → Recent plans (with Undo), and
  you can reopen, delete (with Undo) or duplicate plans. Saved files are named after the plan.
- Plan settings only hold what people use: grid, map image, camera cones in 3D.
- Cars on the photo are found with a car-shaped matched filter: a 4.3 x 1.7 m box at 8 angles that
  must stand out from the pavement (compared with the pavement's own colour nearby), with clear
  pavement on a side or an end, contrast in every half, and no more than about 9 m of the same
  thing in line. Cars side by side or nose to tail come out one by one. Checked against a
  hand-labelled real satellite photo of a parking lot (77% of cars found, was 46%).
- Each spot to protect that isn't covered well enough has a Fix button: it aims the camera that
  sees it best at it and zooms the lens in until it gets the wanted detail (or suggests a camera
  when none sees it).
- Picking a camera or spot in a side list brings it into view; the camera panel's header shows
  the camera's number.
- Recorder and cables: place the recorder (NVR) from the Report step; every camera's cable run is
  drawn on the map (at right angles, then up to the camera), and the Report step and PDF list each
  run, the total cable (in 1000 ft boxes), runs over 300 ft, and the recorder size (4/8/16/32
  channels).
- Walls have lap siding and a window every 12 ft (whole windows per wall, one row per storey), so
  camera views read like the real house; a door is drawn wherever a door spot is marked next to a
  wall.

### Editing the house like a home-design program (done)

- Porches, decks, carports and patios as parts of a house (raised floor, railings with entries,
  own sloped roof); windows and doors placed, dragged and resized on the walls, with "same size
  for every window on this wall / building / all my buildings"; gable or hip per wall; stories.
- Everything editable from a bar above the selected house (stories, roof, + Add) and from a
  right-click menu; any item can be locked in place.
- Modern-UX rules applied: one set of controls per selection (a picked window shows only its own
  bar), labelled controls, menus close on Esc or a click elsewhere (Esc never also drops the
  selection), quiet handles that brighten on hover, nothing overlapping the map's corner controls.
- Driveways, walkways and patios (W): paving draped on the ground (asphalt, concrete, gravel,
  pavers); a drawn driveway becomes the driveway spot to protect. Driveways and walkways are
  bendable paths: a line down the middle, made smooth, with an even width and square ends; pull a
  dot on it to bend it, drag the square on its side for the width. Patios (or any paving switched
  to "Free shape") are reshaped by their corners like a house.

### Real vehicles (done)

- Cars are real 3D models (sedan, SUV, pickup, minivan, hatchback, sports car) at their real
  length and in the color picked, with the paint recolored and trim, chrome, lights and glass
  kept. Each type loads only when one is on the map (about 0.5 MB) and every car of a type shares
  one mesh, so 60 cars draw faster than the old generated ones did.
- A vehicle has one size: its length, with width and height scaled to match (a size slider, corner
  handles on the map, and "Real size" to go back). Every type faces the same way.

### Ground texture over the satellite photo (done)

- The photo itself says what the ground is, spot by spot: lawn and planting (greener than red or
  blue, even in shade or dry), concrete (light grey), asphalt (dark grey, hazy blue included),
  soil, gravel and mulch (warm and grainy), and none of these (pools, painted courts). Deep
  shadows take what is around them. Worked out in a background worker when the photo loads, so
  it lines up with the photo exactly and never holds the app up.
- Real-scale texture of each (grass blades and tufts, concrete grain and hairline cracks, asphalt
  stones, pebbles) is laid over the photo. Only light and dark detail is added, so the photo's
  real colors stay; far away the texture fades out by itself and the photo looks as it is.
- A "Ground texture" switch beside the sun button (on by default, remembered). The texture is
  only drawn when the view is close enough to show it (less work for slow devices).
- Paint ground (Terrain panel): grass, dirt, gravel, mulch, concrete or asphalt brushed onto the
  map, over the photo or on a plan without one; Shift takes it off. Saved with the plan (one
  material per square foot), one Undo step per stroke, ragged natural edges up close.
- Possible next step: OpenStreetMap roads, sidewalks and parking areas (with their surface tags)
  as extra hints where the photo is unclear.

## Round 2: research and design after the GlideLine port

The owner's guiding principle: **the app is for seeing what each camera will look at, in a realistic
recreation of the place. Intuitive design is key and ease of use is important.** The GlideLine
port (`docs/GLIDELINE-PORT.md`) made the place realistic (real trees, photographed ground, sky,
siding and roofing, fences, hedges, pools, grass). This round makes the app around it easy.

### What the research says

- **The closest competitor is a browser 3D planner aimed at installers** (CCTVplanner): a 3D
  view in the browser, a walk-through of each camera's point of view, and a sun and shadow study.
  Hedges and walls block as solid volumes, trees block by canopy height, and terrain is modelled.
  DORI uses the EN 62676-4 pixel densities (25 / 62.5 / 125 / 250 px/m). The desktop tools
  (JVSG) simulate night, fog and low light. None is aimed at homeowners: this app's place is the
  same realism with a homeowner's ease.
  Sources: [cctvplanner.io/features](https://cctvplanner.io/features),
  [CCTVplanner vs JVSG](https://cctvplanner.io/compare/cctvplanner-vs-jvsg),
  [JVSG camera placement tool](https://www.jvsg.com/camera-placement-tool/).
- **Homeowners' commonest mistakes** (security and camera-maker guides): skipping planning,
  covering only the front door and forgetting side gates and back doors, cameras too high or
  tilted too far down (top-of-head shots that defeat face recognition: a doorbell at about
  48 in, wall cameras 8 to 10 ft, a 15 to 30° tilt), facing the sun (glare and silhouettes), not
  checking night vision, and not testing the view before mounting.
  Sources: [SafeWise](https://www.safewise.com/blog/the-right-and-wrong-place-to-put-your-outdoor-security-camera/),
  [Tom's Guide](https://www.tomsguide.com/home/home-security/your-security-cameras-are-in-the-wrong-spots-heres-how-to-fix-it),
  [eufy](https://www.eufy.com/au/blogs/security-camera/security-camera-mistakes-avoid),
  [Reolink on mounting height](https://reolink.com/blog/how-high-should-you-mount-a-security-camera/),
  [Arlo](https://blog.arlo.com/best-security-setups/security-camera-installation-what-not-to-do/).
- **Progressive disclosure:** no more than two levels, and one interface for beginners and experts
  alike. A separate "simple mode" makes people relearn the tool when they move on.
  Sources: [NN/g](https://www.nngroup.com/articles/progressive-disclosure/),
  [scaffolded 3D interfaces study](https://arxiv.org/pdf/2505.12101v1.pdf).
- **Map apps on phones:** the map is the screen. Details go in a non-modal bottom sheet the map
  can still be used behind, with a sliver of map kept above it when it's full. Back closes it.
  Fingers need bigger targets than pins usually get.
  Sources: [NN/g bottom sheets](https://www.nngroup.com/articles/bottom-sheet/),
  [Google Maps sheet redesign](https://9to5google.com/2025/03/07/google-maps-iphone-sheet-redesign/),
  [NN/g mobile maps](https://www.nngroup.com/articles/mobile-maps-locations/). GlideLine's phone
  layout follows the same research (its `docs/RESEARCH.md`, "Phones and tablets").

### Audit (what gets in the way now)

| Problem | Why it matters |
| --- | --- |
| The sun follows the real clock: planning in the evening shows a dark, murky site, and every camera picture is a night picture | Hides the realism the app is for. The default should be a clear day; night is a deliberate check |
| Map display controls scattered at the bottom left (time of day, ground texture, terrain overlay, photo on roofs, coverage legend) | Clutter next to the tool bar; no one place to find "how the map looks" |
| Fences, hedges and pools aren't in the Buildings step's list (only the tool bar has them) | The step is where people look for "what blocks views" |
| No warning when a camera is mounted too high or tilted too steeply for faces, or faces the low sun | The commonest real mistakes; the app knows the numbers |
| A selected camera's picture is a small floating thumbnail | The picture is the point of the app |
| No phone layout | Planning happens standing in the yard, phone in hand |

### The design, step by step

Status: steps 1 to 4, 6 and Go to (step 7) are built. Step 5 was already there (a selected camera's picture opens
at 420 px, resizable to 960, in a window that keeps clear of the camera); on a phone the picture
is a tap away (Look through). Box select is deferred: Shift+drag already rotates and tilts the
map here, and picking several things at once matters little with a homeowner's handful of cameras;
it would need its own gesture (a Select tool) without costing the rotate gesture.

1. **Daylight by default.** The scene is lit for a clear afternoon at the site unless a time is
   picked; "Now" stays one click away and Night is its own check.
2. **What blocks views, in one place.** The Buildings step lists everything that stands in a
   camera's way: buildings, trees, vehicles, fences and walls, hedges, pools and paving.
3. **Mounting advice in the camera's verdict.** Too high or too steep for faces (with the fix:
   "lower it to 8–10 ft" or "tilt it up"), a doorbell at the wrong height, a camera facing the low
   sun at the time picked. One line each, next to the coverage verdict, with a one-click fix where
   there is one.
4. **One "Map" menu for how the map looks.** Time of day and sun, ground texture, terrain
   shading, photo on roofs and the coverage key in one popover by the view buttons; the bottom of
   the map keeps only the tools.
5. **The camera's picture first.** A selected camera's live picture docked at the top of its
   panel, large, with Look through beside it (the floating window stays for side-by-side work).
6. **Phones and tablets.** The map is the screen; steps in a bar at the bottom; the step's panel
   and the selection in a bottom sheet (peek, half, full) that never hides the whole map; tools in a
   labelled row; long-press for the right-click menu; 44 px targets (GlideLine's
   `components/mobile/` as the model).
7. **Picking several things and finding things.** Shift+drag picks everything in a box; Ctrl+K
   finds a camera, a spot or a building by name.

## Round 3: finding your home (the import, as GlideLine's)

The import was a modal box: a small map on the left, a long settings column on the right, a
numbered 1-2-3 list, and a one-line toast at the end that faded by itself. GlideLine's import
(the same engine, redone for disc golf parks) is one full-screen map from start to finish, and
people get through it without reading anything. What it does that ours didn't:

| GlideLine's import | Why it matters here |
| --- | --- |
| The map is the whole screen; the search sits over it, centered, with the place's kind beside each suggestion | The map is the subject; a box around it makes the property small |
| Once found, the place's name is a chip at the top with an X back to the search | Always clear what's picked, and one way back |
| The frame panel says the size in acres and feet, then "What comes in": a switch each, with where it comes from (photo, ground, measured trees and the survey's year) | People know before they press what they will get, and that it's real data |
| While it comes in, a ring and a checklist: each part ticks as it lands, with a count, the source and the time taken; the map fills in under it | A 20-second wait with no news reads as broken |
| A card at the end: "X is in", a row for each part with its number, and two ways on | The summary stays until read, and invites the next step |

What we kept of ours: the building review on the map before the import (click one to leave it
out, the lining-up with the photo, nudges), because a house's outline is what cameras mount on.
What we left out: GlideLine's look-over of every source after fetching (parks have dozens of
messy sources; a home has a photo, the ground, a few buildings and trees, all reviewed or fixed
after in the plan), its music, and its live build in 3D.

The design (built):

1. **Find your home.** Full-screen map, the title and search centered at the top, "Draw the area"
   and "Use this view" under it; the locate button with the zoom buttons. The found address frames a
   typical lot (400 × 280 ft), flown to and clear of the panel.
2. **The frame's panel.** Size (acres, feet, meters), the buildings found (keep or leave out, lined
   up with the photo), then **What comes in**: Photo (or Street map), Ground, Buildings (kept of
   found), Trees (measured from the air with the survey's year where USGS has flown it, else from
   the photo), Parked cars (experimental). **Import site** right under them; the ground height and
   your own map or elevation file under **More options**.
3. **While it comes in.** A ring with the percentage, "Bringing in 123 Main St", what it's doing
   and the time; a row each for photo, ground, buildings, trees and cars, ticked with a count and
   where from. The photo appears in the frame as soon as it lands, then the trees on it.
4. **The card.** "123 Main St is in": the photo's detail, the ground's rise, the buildings (yours
   marked), the trees (measured or from the photo), the site's size; **Look around in 3D** and
   **Start planning**. Escape puts it away.
5. **Phones.** The same map full screen; the panel a sheet along the bottom with Import site at its
   top; pinch to zoom; the card a bottom sheet.

## Round 4: the main screen in GlideLine's layout

Round 2 added pieces (the Map panel, the phone sheet, Go to, mounting advice) but the main screen
kept the old app's shape: a flat bar across the top, a panel nailed to the left edge, the map
running into the corners, an unlabeled row of tool icons. GlideLine, built on this app's engine,
reshaped all of that, and its people find their way without a manual. Its layout, in this app's
dark slate and emerald:

| Part | GlideLine's way, here |
| --- | --- |
| Frame | Every part a rounded card floating 10 px in from the window's edge over a dark frame: the bar, the step's panel, the map, the selection's panel |
| Top bar | The plan's name and its file actions on the left; the steps in the middle as one pill, each its icon and name, the current one lit and a done one ticked; on the right a status chip (GlideLine's "No problems"; here, how many marked spots the cameras cover, which opens Review), Go to, More and Help |
| Map | The 2D / 3D / camera-wall switch at the map's top right (it was in the top bar), the map's own controls under it |
| Tool bar | Each tool's icon with its name and key under it, in groups (cameras and spots; what's in their way; notes; the ground; undo), centred in the free part of the map; icons only where there's no room for names (a phone, or a narrow window with both panels open) |
| Start | A card in the middle of the map: what the app is for, one big way in (Find my property), the other ways under it, and how it works |

Phones keep round 2's layout (a full-width bar, the map under it, the sheet at the bottom).

## Round 5: help where you are (GlideLine's guide and Show me)

Research on in-app help agrees: people don't read manuals, they look for the one control they need,
and help works best when it takes them there rather than describing where it is. GlideLine's guide
does that; here, in the same words a homeowner uses:

- **Help** (the ? at the top, More › Help on a phone): every feature once, in chapters that follow the
  five steps, each in a few plain sentences. A search box finds a topic by the words people use
  ("infrared", "lens", "fence") as well as its title.
- **Show me** on each topic: the step opens, the thing it belongs to is picked (your house first), a
  closed panel is opened, and the control is lit up with a short note beside the panel (not over the
  controls under it). If there's nothing to pick yet, it says what to add first.
- **Go to (Ctrl+K)** finds settings as well as cameras, spots and buildings, so "lens" goes straight to
  the camera's model and lens.
- **When the photo was taken** is on the import's card ("June 2023 · in leaf"): an old photo explains a
  missing tree or shed, and the season decides whether the trees a winter survey missed come in from
  the photo.

## Round 6: the report and what installing takes (request 13)

Research (installer specifications, the IEC 62676-4 pixel-density standard as camera makers and
design tools explain it, PoE and storage guides, and homeowners' most common mistakes):

- **The camera schedule is the installer's core document**: each camera's number (for labeling
  its cable), where it goes, its mount, what it watches and where its cable ends. Project
  specifications ask for a site plan with each camera's field of view and a sign-off of each
  view with the owner before mounting.
- **Design to the farthest spot a camera must serve**, in pixels a foot there: about 80 px/ft to
  identify a face, 40 to recognize, 8 to detect. A design tool shows these per spot, not only as
  rings.
- **Power over the cable (PoE) is sized at night**, infrared on, and a supply kept under 80% of its
  budget; plain PoE (802.3af) gives 12.95 W at the camera, above that needs PoE+.
- **Homeowners' common mistakes**: not planning power (no battery backup), cameras that show
  live video but don't record, views that reach into neighbors' windows (privacy zones fix it;
  audio-recording consent differs by state), never checking the view at night, aiming at the sky
  or into branches.

What changed:

| Gap the research showed | Now |
| --- | --- |
| The printed plan had no north or scale | North arrow and a scale bar of round feet; each camera numbered as in the schedule |
| A spot said "covered", not by how much | Each spot: how far its best camera is and the pixels a foot it gets there |
| Nothing said where to aim on site | Each camera's install sheet: mount height and surface, compass bearing and tilt, what's in the middle of its picture, cable length and power, what it covers |
| Only the daytime picture | Its picture by day and at night (infrared), side by side |
| The parts list stopped at cameras, recorder and cable | Junction boxes or pole brackets per camera, the PoE budget (PoE+ ports where a camera needs them), a surveillance-rated drive, a battery backup sized to the load, connectors |
| Neighbors' privacy wasn't raised | A camera whose view takes in a building that isn't yours says so, in its panel and its install sheet, with the fix (a privacy zone) |
| No steps for the day of the install | "Before you install": walk the site, match each live picture to its view here, check at night, privacy zones and audio laws, confirm it records, label and seal cables, the recorder on battery backup out of sight |
| Faces at a door seen side-on weren't caught | A camera well round to the side of a door (over 50° off its front) says so, with the fix: mount it more in front |
| Purple buttons off the app's theme | Emerald throughout; blue stays only for night |

## Round 7: the ground as GlideLine's (request 16)

Seen side by side on both apps' made-up test sites (2D, 3D from above, 3D low, a camera's
picture), and read in both apps' code (`viewport/ground.ts`, the views' render and light, the
Ground tool):

| Difference | GlideLine | This app was | Now |
| --- | --- | --- | --- |
| Light | Neutral tone curve at exposure 2, sun 5, sky fill 0.5 scaled to the sun, shadows' depth 0.65 | Filmic curve at 1.05, sun 2.4: a dark, grey lawn with near-black shadows | GlideLine's |
| The map's 3D view | Tilted toward the horizon: sky, haze and the land out to it, blending in with the tilt; from above, a dark surround | A black void past the site at any tilt (the land beyond was drawn only in camera pictures) | GlideLine's |
| Ground brush | A dab every quarter-brush along the stroke and every 90 ms held still; only the ground reshapes while painting; saved once at the end | Raised by time on every frame and saved every frame: everything on the ground rebuilt each frame (a 20-step stroke took 157 s here), and a slow screen piled a 196 ft spike in one spot | GlideLine's, with held-still time counted in real time so a slow device raises as much |
| Brushes | Raise, Lower, Flatten, Smooth, Restore (as imported); size in feet, strength 1 to 10 | Sculpt (Shift lowers), Smooth, Flatten to a typed level; size in grid tiles, strength 5 to 100, falloff | GlideLine's five (Shift still lowers with Raise) |
| The panel | The brush and its size and strength only | Re-import, overlays, a GeoTIFF guide and DEM alignment above the brushes | The brushes first; Elevation data folded below |
| The ground's look | A painted course (designed lawn, fairways) | The real photo with its photographed ground scans | Kept: this app recreates the real place |

## Principles for every change
- Keep the plan the single canvas. Steps only change the panel and hints, never lock the user in.
- Every action is undoable. Use toasts with Undo, not confirm dialogs.
- Real units everywhere (feet, with meters secondary). Sizes come from `src/lib/items.ts`.
- Never rely on color alone: always pair it with a label or icon.
- Every bug fix or feature gets a test, and `npm run check` must pass before a commit.
