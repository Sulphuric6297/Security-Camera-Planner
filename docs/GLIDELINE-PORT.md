# Bringing GlideLine's gains back

GlideLine (github.com/Sulphuric6297/GlideLine) is a disc golf course designer built on this app's
map engine. It has since gained a lot that this app can use. This is the plan for bringing those
gains back, in this app's own look (dark slate and emerald), without its disc golf parts, and
then for designing the whole app around research on what makes a great tool for the job.

**The guiding principle (the owner's):** the app is for seeing what each camera will look at, in a
realistic recreation of the place. Intuitive design is key and ease of use is important. Every
item below must either make the place look and behave more like the real place (so each camera's
picture is believable: what it sees, what blocks it) or make the app easier to use. If neither,
it stays out.

Left out on purpose: the self-hosted server and accounts, holes/tees/baskets/fairways, painted
course maps and the map designer, tee signs, scorecards, flyover videos, course exports.

How it is done: one phase at a time, each step committed on its own with its tests and looked at
in the browser (before/after screenshots), the full suite run by CI on the pull request.

## Phase 1: trees (done)

- [x] Real tree models grown by ez-tree (MIT): photographed bark and leaves on a branching
  skeleton; oak, ash, maple, aspen, birch, willow, Bradford pear, beech, pine, tall pine, spruce,
  cedar and bushes; close, middle and far versions by distance. Palms keep the hand-built palm.
  Grown trees are kept in the browser for the next visit; the app opens at once and the real
  trees replace stand-ins once ez-tree has loaded.
- [x] Tree inspector: species, and "New shape" for another tree of the same species.
- [x] three.js moved to 0.170 (ez-tree needs 0.167 or newer).

## Phase 2: the ground and sky a camera sees (done)

- [x] Photographed ground surfaces (CC0 scans: grass, concrete, asphalt, dirt, gravel and more),
  hex-tiled so no repeat shows, with bumps the sun lights; placed by the photo's lawn/paving/soil
  mask and by painted ground. Concrete, asphalt and gravel paving take them too.
- [x] A photographed sky in camera pictures (midday, afternoon or sunset by the sun's height,
  turned to the sun); the distance haze takes its horizon color.
- [x] Grass blades on the lawns near the eye (on the photo's lawn and painted grass, never on
  paving or under buildings), with the Ground texture switch, automatic off without a graphics card.

## Phase 3: light that matches the real place (done)

- [x] The photographed sky lights the scene (its picture as the environment, the ground's color
  from below), in the 3D view and camera pictures alike, in place of a studio's even light.
- [x] GlideLine's soft shadow edges (`three/softShadows.ts`), the same on every device.
- Kept: ACES tone mapping and the sun's strength (the app's buildings and colors are tuned to them).
- Moved to phase 6: quality that adapts to slow frames (this app draws only when something
  changes; the heavy scenes are the ones with many trees).

## Phase 4: buildings that look like the real house (done)

- [x] Your own buildings: photographed siding (lap siding, board, brick, stone, stucco, metal; CC0
  scans in `public/buildings`, `three/buildingLook.ts`), painted the building's color where siding
  is painted, and photographed roofing laid along the slopes (shingles, slate, clay tile, metal,
  wood shakes), picked with photo swatches in the building panel. Photo roofs stay an option.
- [x] Real 3D windows from the automatic layout (glass that reflects the sky) in place of windows
  painted on the walls; a marked door spot still gets its door.
- Neighbors' buildings keep the light painted facade (context, many of them, cheap to draw).

## Phase 5: what stands in a camera's way (done)

- [x] Fences and walls (`three/fences.ts`, from GlideLine's built things): a privacy fence of
  boards, posts and rails, chain link (the real wire, CC0) and a stone wall, placed with E and
  bent like a driveway. Privacy fences and walls block cameras' views below their top (spots,
  Suggest and Fix all know); rails and chain link are seen through.
- [x] Pools: a Pool kind of paving (a free shape), GlideLine's water reflecting the sky in a
  concrete edge.
- [x] Hedges: a row of the trees' own bushes (GlideLine's hedges, drawn instanced), as solid to a
  camera as a wall; a kind of fence in the Fence tool.
- Left out: rocks and boulders (they rarely stand in a camera's way).

## Phase 6: many trees, fast; trees as they really stand

- [x] Camera pictures draw the trees together, instanced (GlideLine's placed-tree batch), made
  again once edits pause; without a graphics card, fewer trees in full detail and lighter far ones
  (GlideLine's settings). 300 trees here (software rendering): 1.8 s a picture before, 1.4 s after.
- [x] Measured trees from USGS 3DEP LiDAR on import (`lib/lidar.ts`, `lib/geo/lidarFetch.ts`, read
  straight from AWS, decoded in workers): each tree where, as tall and as wide as it really stands,
  in place of the photo's guesses where a survey covers the site (the photo's elsewhere). Trees
  under 15 ft aren't found (GlideLine's threshold).
- Stands of trees on the photo and OpenStreetMap woods brought in as woods.

## Phase 7: easier to use (GlideLine's interaction work), designed into this app (done but one)

GlideLine's pieces are built around its own panels, so they were designed into this app's
interface in phase 8 rather than copied:
- [x] Phones: the map is the screen, the steps and the selection's panel a bottom sheet (three
  heights, big step buttons), the selection brought into view above it.
- [x] Go to (Ctrl+K, / or the More menu): a camera, a spot, a building or a step by name.
- Deferred: drag a box to pick several things (Shift+drag already rotates the map here; see
  `docs/REDESIGN.md`, round 2).

## Phase 8: research and design the whole app around it (done; see docs/REDESIGN.md, round 2)

- [x] Research: competitors (a browser 3D planner aimed at installers, desktop tools),
  homeowners' commonest mistakes, progressive disclosure, map apps on phones.
- [x] Built: daylight by default; everything that blocks views in the Buildings step; mounting
  advice with one-click fixes; one Map panel; the phone layout; Go to.
