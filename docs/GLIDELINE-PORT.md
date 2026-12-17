# Bringing GlideLine's gains back

GlideLine (github.com/Sulphuric6297/GlideLine) is a disc golf course designer built on this app's
map engine. It has since gained a lot that this app can use. This is the plan for bringing those
gains back, in this app's own look (dark slate and emerald), without its disc golf parts.

**The test for every item:** does it make the place look more like the real place, so what each
camera will see is believable? Or does it make the app easier to use? If neither, it stays out.

Left out on purpose: the self-hosted server and accounts, holes/tees/baskets/fairways, painted
course maps and the map designer, tee signs, scorecards, flyover videos, course exports.

## Phase 1: trees (done)

- [x] Real tree models grown by ez-tree (MIT): photographed bark and leaves on a branching skeleton,
  oak, ash, maple, aspen, birch, willow, Bradford pear, beech, pine, tall pine, spruce, cedar and
  bushes; a close, a middle and a far version by distance from the camera. Palms keep the
  hand-built palm (ez-tree has none). Grown trees are kept in the browser for the next visit.
- [x] Tree inspector: species, and "New shape" for another tree of the same species.
- three.js moved to 0.170 (ez-tree needs 0.167 or newer).

## Phase 2: the ground and sky a camera sees

- Grass as blades in 3D near the camera (GlideLine `three/grass.ts`, `three/tufts.ts`), off without
  a graphics card.
- Photographed ground surfaces (grass, concrete, asphalt, dirt, gravel, mulch; CC0 scans,
  `public/ground`), replacing the drawn grain in `three/groundDetail.ts`.
- Sky photos and sun (`public/sky`), soft shadows (`three/softShadows.ts`), haze.
- Water: pools and ponds that reflect the sky (`three/water.ts`).
- Quality that adapts to slow frames, lighter on phones.

## Phase 3: buildings that look like the real house

- Photographed wall and roof materials (CC0 scans, `public/buildings`, `three/buildingLook.ts`):
  lap siding, board and batten, brick, stone, stucco, shingles, metal, slate, shakes, clay tile.
- Rocks and boulders (`three/rocks.ts`), walls and fences (`three/walls.ts`, chain-link fence):
  what actually blocks or frames a camera's view.

## Phase 4: importing the real place

- Measured trees from USGS LiDAR (`lib/lidar.ts`, `lib/geo/lidarFetch.ts`): each tree as tall and
  wide as it really stands, so blocked views are real.
- Woods drawn instanced (`three/woods.ts`, the tree kit's `Forest`): thousands of trees stay fast.
- Stands of trees and water on the photo brought in as areas.

## Phase 5: easier to use

- Phones and tablets: the map is the screen, steps in a bar, the panel in a bottom sheet
  (`components/mobile/`), 44 px targets, long-press menus.
- Drag a box to pick several things; move, nudge, duplicate and delete them together.
- Go to (Ctrl+K): a camera, a spot to protect, a building or a step by name.
