# The owner's requests: the master checklist

**Read this file first, in every session, and again before each piece of work.** It holds every
request the owner has made for this app, word for word, and the work each one means. Nothing here
is done until it is ticked, and an item is ticked only when all of these are true:

1. It works in the app: seen on screen (before/after screenshots shown to the owner).
2. It has a test, and the pull request's full CI run is green.
3. It is merged into `main` and the deploy finished.

Unticked items are worked through in order, without asking. When an item turns out bigger, split it
here; when one is left out on purpose, say why here. Never drop an item silently.

## The requests, word for word

1. "take all the great gains from the disc golf app and add it to the security camera planner app.
   trees, textures, features, layout. just give it a different theme."
2. "forget about the self hosting feature for now."
3. "when adding features. never loose sight of the focus of the app. too visulize what cameras will
   be lloking at based on realistic recration of a locaiton. intitive design is key and ease of use
   is important" (**the guiding principle**: every item must make the place more real for the
   cameras, or make the app easier to use)
4. "i want the tree models from glideline."
5. "Start ground and sky"
6. "i want yout o come up with a plan on porting everything over and design it in a way that works
   the way i said it should. doing so step by step. withought asking me"
7. "Once all is imported. Work on the ui. And the ux. Do research on what would make a good app for
   this purpose. And design arpund your research while following my guiding principle"
8. "lets work on making the import processs as nice as glideline."
9. "it doesn't bring in roads or anyhting else. i want you to bring over EVERYTHING from glideline
   that would be helpful for camplan."
10. "you also never redesigned the UI. like I asked. go back through all my requests and get
    everythign done"
11. "don't stop till you confirm you did everything I have asked" / "come up witha plan so that you
    don't forget. and can't forget."
12. "also make sure to never every use any real address name or entity in the github repository.
    ever." (**a standing rule**, checked on every diff and commit message before each push: only
    made-up places such as "123 Main St, Springfield"; no real address, place, person or business.
    The one kind kept, until the owner decides otherwise: credits that data licenses require
    (map, photo and model sources), and the public LiDAR survey list the app reads to find trees.)

13. "you sure its all good? how about reports and other feauters. do research to make sure the app
    is the best it can be"
14. "if the names are data credits. use the sources. I mean personal (me) info and street names. I
    don't care about other names of companies." (**replaces request 12's reading**: what stays out
    of the repository is the owner's personal information and real street addresses. Company,
    agency and data-source names are fine, and the sources they name may be used.)
15. "so add those services that you left out" (the photo services and near-infrared left out under
    request 12's stricter reading: section E)

16. "so many bugs. and the ground doesn't work like it should be. works nothing like glideline"
    (section G)

## Done

- [x] Tree models from GlideLine (ez-tree, species, New shape) — PR #1 (requests 1, 4)
- [x] Textures: photographed ground scans, building siding and roofing — PR #1 (1)
- [x] Ground and sky: ground scans, photo sky, sky light, soft shadows, grass blades — PR #1 (5)
- [x] Fences, walls, hedges and pools as drawn items — PR #1 (1)
- [x] Trees measured from the air (USGS LiDAR) on import — PR #1 (1)
- [x] Phone layout, Go to, Map panel, mounting advice, daylight by default — PR #1 (7, partly)
- [x] The import's flow: full-screen map, search, frame, What comes in, checklist, ready card — PR #2 (8)
- [x] No self-hosting (left out on purpose) (2)
- [x] The real city taken out of the parking-lot photo fixture (renamed, its notes and tests no
      longer say where it is) (12)
- [x] Owner's decision: the license-required credits and the LiDAR survey list (12) — decided (request 14): company and data-source names are fine

## A. The import brings in everything around the home (requests 1, 8, 9)

GlideLine's import (`lib/importSite.ts`, `lib/geo/osm.ts`) brings in far more than this app's. Each
of these comes in as the app's own items, at real size, draped on the ground, clipped to the site,
replaced (not doubled) on re-import, each with its switch in What comes in, its row on the
checklist while it comes in, and its count on the card after.

- [x] Roads (asphalt, as wide as their lanes or their kind of road) — built and tested, in PR #3
- [x] Driveways (`service=driveway`) — built and tested, in PR #3
- [x] Sidewalks, footpaths, cycleways and steps as walkways (their surface) — built and tested, in PR #3
- [x] Parking lots as paved areas — built and tested, in PR #3
- [x] Ponds, lakes and rivers as water; streams as water along their line — built and tested, in PR #3
- [x] Swimming pools mapped in OpenStreetMap as pools — built and tested, in PR #3
- [x] Fences, walls and hedges, of their mapped kind and height — built and tested, in PR #3
- [x] Single mapped trees and rows of trees (where no measured or photo tree stands) — built and tested, in PR #3
- [x] Woods filled with trees where nothing measured them — built and tested, in PR #3
- [x] Street lights and utility poles (what lights the scene at night; poles cameras can go on) — built and tested, in PR #3
- [x] Buildings' mapped height, floors and roof shape used for their walls and roof — built and tested, in PR #3
- [x] More items from the inventory below, as listed there (section C)
- [x] Cameras mounted on a pole (a street light or utility pole as a mount) — built, in PR #3

## B. The main screen redesigned (requests 1 "layout", 7, 10)

What shipped in PR #1 were additions; the main screen still looks like the old app. This is the
real redesign: GlideLine's layout, in this app's theme, designed around the research
(`docs/REDESIGN.md`) and the guiding principle.

- [x] Screenshot GlideLine's and this app's main screens side by side; write down the layout to
      build (header, side panel, tool bar, inspector, view switch, map controls), in `docs/REDESIGN.md` — built, in PR #3
- [x] Build the new header — built, in PR #3
- [x] Build the new side panel (steps and the selection) — built, in PR #3
- [x] Build the new tool bar — built, in PR #3
- [x] Build the new selection panel (inspector) — built, in PR #3
- [x] Map controls and view switch — built, in PR #3
- [x] Check every step (Site, Buildings, Cameras, Review, Report) on the new layout, desktop and phone — checked on screen (`tests/look/steps.spec.ts`), in PR #3

## C. Everything else from GlideLine that helps (request 9)

Filled in from the full inventory of GlideLine against this app (3D scene, editing tools, panels,
data). Each one stays in or out by the guiding principle, with the reason written here.

From the full inventory of GlideLine against this app. In priority order; "out" items say why.

Import and data:
- [x] Reliable OpenStreetMap fetch: every server at once, OpenFreeMap vector tiles when all are busy
      (`geo/osmFetch.ts`, `geo/vectorTiles.ts`), and downloads kept for the session (`geo/cache.ts`) — built for what's mapped round the home, in PR #3 (buildings' own lookup unchanged)
- [x] LiDAR ground as the terrain (`groundOnGrid`): berms and grade changes that block views — built, in PR #3 (where a survey covers the whole site)
- [x] LiDAR building heights and roof shapes (`roofShape`, `withMeasuredHeights`, `withoutSlabs`) — built, in PR #3 (wall heights from the eaves, flat roofs; roof pitch and direction not yet)
- [x] LiDAR bushes (`findBushes`) as bushes: foundation shrubs that hide doors and windows — built, in PR #3 (wall heights from the eaves, flat roofs; roof pitch and direction not yet)
- [x] ~~Traced buildings from Overture Maps~~ left out for now: in the US, FEMA's USA Structures (already
      in the import, checked on the map) outline every building, sheds and garages included; outside
      the US OpenStreetMap's buildings come in. Worth adding if the app is used abroad.
- [x] Roof colors from the photo, building type, and the front door toward the street
      (`geo/roofColors.ts`, `buildingParts.ts`) — roof colors (and a roof color picker) and the front door built, in PR #3; building type left to the mapped tags
- [x] No trees on roads, paving or water, and lamp posts and poles not taken for trees
      (`treeFree.ts`, `lampLike`, `postsAmong`) — built, in PR #3
- [x] Photo choices with their dates and seasons, and near-infrared for finding trees and water
      (`geo/photoSources.ts`); woods, water and tree heights from the photo where no survey flew
      (`geo/natureFind.ts`, `geo/photoNature.ts`, `geo/shadows.ts`) — the photo's date and season
      (from Esri's own record of it, on the card and the checklist) built, in PR #3. The rest was
      left out under request 12's stricter reading, and is now section E (requests 14, 15)
- [x] Look before it comes in: each source switchable on the map (`importReview.ts`), and hand edits
      kept on re-import (`signOf`, `freshOnly`, `importHand.ts`) — hand edits kept on re-import built, in PR #3; a second review screen after fetching left out: each source has its switch before the import, buildings are reviewed on the map first, and everything that comes in can be undone or edited after (one step fewer)
- [x] US government water (creeks, ponds) (`geo/usgov.ts`) — built, in PR #3 (where OpenStreetMap has none)
- [x] Trees grown by the years since the survey, and the measured trees' settings
      (`MeasuredTrees.tsx`, `grownTree`) — growth to today (on by default), the smallest tree and crown size, all under More options: built, in PR #3
- [x] ~~Backyard pools found on the photo~~ left out: a pool doesn't stand in a camera's way, and mapped
      pools come in from OpenStreetMap
- [x] Trees a winter survey missed, from a summer photo (`summerTrees.ts`) — built, in PR #3 (where
      the survey flew bare and the photo is in leaf, the photo's trees where the survey saw limbs but no crown)

The 3D scene:
- [x] Long roads and sidewalks draped on the ground as ribbons (`three/drape.ts`) — covered by the app's own paving (cut along the terrain grid; imported roads lie on the ground, seen in 3D)
- [x] Land out to the horizon in camera pictures, not the site's cut edge (ground skirt and feather) — built, in PR #3
- [x] Street lights, utility poles, gates and flagpoles as real models (`courseModels.ts`
      `createAmenity`), and power lines (`parkProps.ts`) — street lights, utility poles and power lines built, in PR #3; gates and flagpoles left out (rarely in a camera's way)
- [x] Ponds level at their banks and creeks running downhill (`waterBed.ts`, `three/water.ts`) — ponds lie level, streams follow the ground: built, in PR #3 (no carved beds)
- [x] Coverage fans stop at solid fences on the map too (today only the numbers do) — built, in PR #3
- [x] Woods areas of instanced trees with underbrush (`three/woods.ts`), grass tufts (`three/tufts.ts`),
      tall grass by area (`grassMaps.ts`) — woods come in as trees, drawn instanced in camera pictures (built); underbrush, tufts and tall grass left out: a home's yard is lawn (grass blades are in), not a park's meadow
- [x] ~~Walk the yard at eye level~~ left out: a camera placed anywhere and looked through is that view here, and what matters is what cameras see
- [x] ~~Freestanding decks, stairs and retaining walls~~ left out: a house's decks, porches and steps
      are drawn already, and a retaining wall is the Fence tool's Wall

Editing and the interface:
- [x] Your location on the map and placing a camera where you stand (`MyLocation.tsx`,
      `PlaceByGps.tsx`) — built, in PR #3
- [x] An on-site view by GPS and compass: look through the planned camera with the phone (`OnSite.tsx`) — Aim with phone built (in the camera's view, a phone's compass and tilt aim it), in PR #3
- [x] Error screen with Reload instead of a blank page (`ErrorBoundary.tsx`) — built, in PR #3
- [x] Undo / Cancel / Done bar while drawing on touch screens (`DrawBar.tsx`) — built, in PR #3
- [x] Getting started checklist and a tour (`GettingStarted.tsx`, `Tour.tsx`) — the tour built (from the start card and the More menu), in PR #3; the step panel is this app's getting-started checklist
- [x] Help for every setting, with "Show me" (`help/`, `guide.ts`, `showSetting.ts`) — built, in PR #3:
      the ? at the top (and More › Help on a phone), search, and Go to (Ctrl+K) finds a setting by its
      everyday words; each Show me opens the step, picks the thing and points at the control
- [x] ~~One fast tooltip system~~ left out: the browser's own tips show the same words; GlideLine's moves every button's title, a large change for a small gain
- [x] Tree settings for the fields saves already hold: crown base, lean, limbs, trunk (`TreeSettings.tsx`) — built, in PR #3
- [x] ~~Feet or meters~~ left out: the app's data (USGS, FEMA) is US data, and meters are already shown
      beside feet where sizes are picked
- [x] ~~Lag recorder~~ left out: a developer's tool, not for the owner

Out, by the guiding principle:
- Holes, tees, baskets, fairways, course maps, signs, flyovers, exports, the server (disc golf only)
- Underbrush from Sentinel-2 (`sentinel.ts`, `undergrowth.ts`): park-scale brush, not a home's
- Import music and the animated build (`importSound.ts`, `importShow.ts`): delight only, adds waiting
- Rocks and boulders (`three/rocks.ts`): rarely in a camera's way at a home
- Turned (not north-up) site frames (`geoRef.ts` reframe): little use for a lot
- Denmark's maps (`denmark.ts`): needs a token; no gain for this app's users

## E. Photo choices and what the photo shows (requests 14, 15)

GlideLine's photo choices, left out before only because of request 12's stricter reading.

- [x] Photo choices with their dates and seasons: the federal aerial photo (NAIP), states' own photo
      services, and Esri's, each with its date, season and detail; the best picked for you, the
      rest a click away (`geo/photoSources.ts`) — built, in PR #3 ("Which photo" in the import's panel)
- [x] Near-infrared: where a photo service has it, trees and water told apart from lawns and
      shadows on the photo — built, in PR #3 (downloaded with the photo where it has the band)
- [x] Woods, water and tree heights read off the photo where no survey flew
      (`geo/natureFind.ts`, `geo/photoNature.ts`, `geo/shadows.ts`) — built, in PR #3 (woods filled
      with trees and ponds, where the map has none; the photo's trees' heights from their shadows)

## F. The report and the rest, the best they can be (request 13)

Research first (what installers and homeowners need from a plan), then the gaps it shows, each
built and tested, or left out with its reason. See `docs/REDESIGN.md`, Round 6.

- [x] The printed plan: north arrow, scale bar, camera numbers — built, in PR #3
- [x] Each spot: its best camera's distance and pixels a foot there — built, in PR #3
- [x] Each camera's install sheet: mount, bearing and tilt, the middle of its picture, cable and
      power, what it covers, its picture by day and at night — built, in PR #3
- [x] The parts list: mounts, PoE budget (PoE+ where needed), the drive, battery backup,
      connectors — built, in PR #3
- [x] Privacy: a view that takes in a building that isn't yours, in the panel and the report — built, in PR #3
- [x] Before you install (checklist in the report) — built, in PR #3
- [x] A camera off to the side of a door sees faces side-on (the face angle that identifying a
      face depends on): said in its panel — built, in PR #3
- [x] The app's theme throughout (the purple buttons emerald; blue only for night) — built, in PR #3
- [x] ~~Real camera models' own power draw~~ left out for now: the catalog has no power figures;
      the estimate by resolution and infrared reach is what installers use to size a supply

## G. The ground as GlideLine's, and the bugs (request 16)

- [x] Compare the ground with GlideLine's, side by side on screen and in code; write down every
      difference — done (`docs/REDESIGN.md`, Round 7), in PR #4, live
- [x] Make the ground work as GlideLine's does (each difference fixed, or left out with its reason):
  - [x] Lit as GlideLine lights it (neutral tone curve at its exposure, its sun and sky fill): the
        lawn was dark and grey — built, in PR #4, live
  - [x] Sky, haze and land to the horizon in the map's 3D view as it tilts (was a black void) — built, in PR #4, live
  - [x] The Ground tool's brush: dabs along the stroke (it raised by time per frame, so a slow
        screen built a 196 ft spike), only the ground redrawn while painting, saved once when you
        let go (a 20-step stroke took 157 s); Raise, Lower, Flatten, Smooth and Restore, size in
        feet and strength 1 to 10 — built, in PR #4, live
  - [x] The Ground panel: the brushes first, the elevation data folded away — built, in PR #4, live
  - [x] ~~GlideLine's painted "course ground"~~ left out: GlideLine paints a designed course; this app
        shows the real place, its photo and what's measured on it
  - [x] ~~Grass tufts in rough~~ left out: a home's yard is lawn (grass blades are in)
- [x] Hunt the bugs: use every step on screen, desktop and phone; list each bug found here, fix it
      with a test that fails without the fix. Found and fixed, each with a test that fails without
      the fix, in PR #4, live:
  - [x] Undo right after an import took out its buildings, trees and roads but left its photo and
        ground: the import is now one undo step
  - [x] After a reload the map opened zoomed out with the site in a corner: it fits the plan now
  - [x] On a phone the property sat low, partly behind the sheet: fits center above the sheet
  - [x] The blind-spot overlay read olive brown over the lawn ("Red = not seen"): red stripes now
  - [x] Roofs came out nearly black: a dark gray roof on the photo was matched to Black; matched
        now by how each swatch renders
  - [x] The camera wall's buttons read "+ + Add to Report"
  - [x] (with the ground) a ground stroke took minutes and built a spike; Restore too gentle at
        full strength
  - [x] (from CI after the merge) a reopened plan flew in over seconds on a slow computer: it
        opens fitted at once; two reload tests waited a fixed time for the autosave and now wait
        for the real save — in PR #5, live

## D. Confirm all of it (request 11)

- [x] Every item above ticked, or left out with its reason written here
- [x] Before/after screenshots of each area shown to the owner
- [x] Merged and deployed; the owner told plainly what was done and what wasn't — PR #3 merged and deployed (Pages build 2026-12-17)
