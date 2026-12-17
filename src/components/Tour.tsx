// A walk round the screen for someone new (GlideLine's tour, for this app): a card, one stop at a
// time, each lighting up the part it's about. Back and Next, or the arrow keys; Esc or × leaves it.
import { useEffect, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";

type Stop = { title: string; say: string; find?: string };

const STOPS: Stop[] = [
  { title: "Plan what your cameras will see", say: "Bring in your property (the satellite photo, the ground, buildings, trees, roads and fences), place cameras on it, and look through each one to see exactly what it will show." },
  { title: "Five steps, left to right", say: "Site, Buildings, Cameras, Review, Report. Each step's panel on the left says what to do next; you can jump to any step at any time.", find: 'nav[aria-label="Steps"] ol' },
  { title: "The tools", say: "Cameras and spots to protect; buildings, trees, vehicles, driveways and fences (what's in a camera's way); text and measuring. Each has a key, shown on it.", find: '[role="toolbar"][aria-label="Tools"]' },
  { title: "2D, 3D and the camera wall", say: "Flat like a map, tilted in 3D, or every camera's picture side by side. Right-drag (or Shift+drag) turns and tilts the 3D view.", find: '[role="tablist"][aria-label="View"]' },
  { title: "How the map looks", say: "The time of day and the sun, the ground's texture, photo roofs and the elevation lines, all in one place.", find: '[aria-label="Map settings"]' },
  { title: "Find anything", say: "Go to (Ctrl+K) jumps to a camera, a spot, a building or a step by name.", find: '[aria-label="Go to"]' },
  { title: "Start with your address", say: "Find my property brings your place in. Then press C to place a camera, and Enter to look through it.", find: '[data-testid="start-find"]' }
];

export function Tour({ onClose }: { onClose: () => void }) {
  const [at, setAt] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const stop = STOPS[at];
  useLayoutEffect(() => {
    const el = stop.find ? document.querySelector(stop.find) : null;
    setBox(el ? el.getBoundingClientRect() : null);
  }, [at, stop.find]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      else if (e.key === "ArrowRight") setAt(a => Math.min(STOPS.length - 1, a + 1));
      else if (e.key === "ArrowLeft") setAt(a => Math.max(0, a - 1));
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);
  const last = at === STOPS.length - 1;
  // (the card under what it lights up, or above it near the bottom; else in the middle)
  const below = box ? box.bottom + 16 + 220 < window.innerHeight : false;
  const cardStyle: React.CSSProperties = box
    ? { left: Math.max(12, Math.min(window.innerWidth - 392, box.left + box.width / 2 - 190)), top: below ? box.bottom + 16 : Math.max(12, box.top - 16 - 200) }
    : { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-label="Tour" data-testid="tour">
      {/* (the screen dimmed round what the stop is about) */}
      {box ? (
        <div className="absolute rounded-2xl outline outline-2 outline-emerald-400 pointer-events-none" data-testid="tour-spot"
          style={{ left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12, boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)" }} />
      ) : <div className="absolute inset-0 bg-black/55" />}
      <div className="absolute w-[380px] max-w-[calc(100%-24px)] rounded-2xl bg-zinc-900 ring-1 ring-white/10 shadow-2xl p-5" style={cardStyle}>
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-300 grid place-items-center shrink-0"><Compass className="w-5 h-5" /></span>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-300">{at + 1} of {STOPS.length}</div>
            <h2 className="text-[16px] font-bold text-slate-50">{stop.title}</h2>
          </div>
          <button onClick={onClose} className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10" aria-label="Close the tour"><X className="w-4 h-4" /></button>
        </div>
        <p className="mt-2 text-[13.5px] text-slate-300 leading-relaxed">{stop.say}</p>
        <div className="mt-4 flex items-center gap-2">
          <button onClick={() => setAt(a => a - 1)} disabled={at === 0} className="h-9 px-3 rounded-full text-sm font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-30 inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" /> Back</button>
          <button onClick={() => (last ? onClose() : setAt(a => a + 1))} className="ml-auto h-9 px-4 rounded-full text-sm font-bold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 inline-flex items-center gap-1" data-testid="tour-next">
            {last ? "Done" : <>Next <ArrowRight className="w-4 h-4" /></>}
          </button>
        </div>
      </div>
    </div>
  );
}
