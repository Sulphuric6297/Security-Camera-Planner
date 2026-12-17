// Reads LiDAR tiles and finds the trees off the main thread (see lidarFetch): a tile's compressed
// points in, its points on the site out; or the gathered grids in, the trees out. Several of these
// share a site's tiles.
import { createLazPerf } from "laz-perf/lib/worker/index.js";
import wasm from "laz-perf/lib/worker/laz-perf.wasm?url";
import { findBushes, findTrees, measureSite, readTile, roofHeights, type Box, type Dem, type Gathered, type LazReader, type LidarRef } from "../lidar";

type P = { x: number; y: number };

export type LidarJob =
  | { id: number; kind: "tile"; buf: ArrayBuffer; ref: LidarRef; box: Box }
  | { id: number; kind: "trees"; g: Gathered; dem: Dem | null; outlines: P[][]; leafOn: boolean | null };

let reader: Promise<LazReader> | null = null;
const post = (self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void }).postMessage.bind(self);

self.onmessage = async (e: MessageEvent<LidarJob>) => {
  const job = e.data;
  try {
    if (job.kind === "tile") {
      const lp = await (reader ??= createLazPerf({ locateFile: () => wasm }) as unknown as Promise<LazReader>);
      const p = readTile(lp, new Uint8Array(job.buf), job.ref, job.box);
      post({ id: job.id, points: p }, [p.x.buffer, p.y.buffer, p.z.buffer, p.cls.buffer, p.returns.buffer]);
    } else {
      const m = measureSite(job.g, { dem: job.dem, outlines: job.outlines, leafOn: job.leafOn });
      // (the trees, and the bare earth it measured: the terrain where the survey covers the site)
      // (and the bushes, and each building's real heights: GlideLine's)
      post({ id: job.id, trees: findTrees(m), ground: { nx: m.nx, ny: m.ny, cell: m.cell, values: m.ground }, canopy: { nx: m.nx, ny: m.ny, cell: m.cell, values: m.canopy }, bushes: findBushes(m), roofs: job.outlines.map(o => roofHeights(m, o)) }, []);
    }
  } catch (err) {
    post({ id: job.id, error: String(err) }, []);
  }
};
