// Timing slow jobs: with #perf in the page's address, each job that takes a while (a tree model
// grown, say) is logged to the console with how long it took.
let on: boolean | null = null;
const perfOn = () => {
  if (on === null) {
    try { on = typeof location !== "undefined" && location.hash.includes("perf"); } catch { on = false; }
  }
  return on;
};

/** Runs `fn`, logging how long it took when #perf is on. */
export const timed = <T>(name: string, fn: () => T): T => {
  if (!perfOn()) return fn();
  const t0 = performance.now();
  try { return fn(); } finally {
    const ms = performance.now() - t0;
    if (ms > 4) console.debug(`[perf] ${name}: ${ms.toFixed(1)} ms`);
  }
};
