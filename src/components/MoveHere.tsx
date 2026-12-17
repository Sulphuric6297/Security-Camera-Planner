// At the property: the picked camera, spot, recorder, light or tree put where you stand (GlideLine's
// Move here), once your location is on. Never a surprise: how sure the spot is and how far it moves
// are said first, then Move it.
import { useState } from "react";
import { Navigation } from "lucide-react";
import { canShowLocation, spotHere, useGps } from "../state/gps";

type P = { x: number; y: number };

/** `className`: its frame in the panel, drawn only while it's there (your location on). */
export function MoveHere({ item, unitsPerFoot, onMove, className }: { item: P; unitsPerFoot: number; onMove: (at: P, accFt: number) => void; className?: string }) {
  const on = useGps(g => g.on);
  const settling = useGps(g => g.settling);
  const acc = useGps(g => g.fix?.acc ?? null);
  const [found, setFound] = useState<{ at: P; acc: number } | null>(null);
  const [failed, setFailed] = useState(false);
  if (!on || !canShowLocation()) return null;
  const quality = acc === null ? "bg-slate-400" : acc <= 10 ? "bg-emerald-400" : acc <= 25 ? "bg-amber-300" : "bg-red-400";
  if (found) {
    const far = Math.hypot(found.at.x - item.x, found.at.y - item.y) / unitsPerFoot;
    const sure = found.acc <= 10 ? "Good" : found.acc <= 25 ? "Fair" : "Weak";
    return (
      <div className={`flex items-center gap-1.5 ${className ?? ""}`} data-testid="move-here-check">
        <span className="flex-1 text-[12px] text-slate-300 tabular-nums">{sure} · ± {Math.round(found.acc)} ft · moves {Math.round(far)} ft</span>
        <button className="h-9 px-3 rounded-full text-[13px] font-semibold bg-white/[0.08] text-slate-100" onClick={() => setFound(null)}>Cancel</button>
        <button className="h-9 px-3 rounded-full text-[13px] font-semibold bg-emerald-500 text-zinc-950" data-testid="move-here-go" onClick={() => { onMove(found.at, found.acc); setFound(null); }}>Move it</button>
      </div>
    );
  }
  return (
    <div className={className}>
      <button className="w-full h-10 rounded-full text-[13px] font-semibold bg-sky-500/90 text-white disabled:opacity-80 flex items-center justify-center gap-1.5" disabled={settling} aria-busy={settling || undefined} data-testid="move-here"
        onClick={() => { setFailed(false); void spotHere().then(f => (f ? setFound({ at: f.at, acc: f.acc }) : setFailed(true))); }}>
        <Navigation className={`w-3.5 h-3.5 ${settling ? "animate-pulse" : ""}`} fill="currentColor" />
        {settling ? `Hold still${acc !== null ? ` · ± ${Math.round(acc)} ft` : "…"}` : "Move here (where I'm standing)"}
        <span className={`w-2 h-2 rounded-full ${quality}`} aria-hidden />
      </button>
      {failed && <p className="mt-1 text-[11.5px] text-amber-300">Couldn't get a sure spot. Try again in the open.</p>}
    </div>
  );
}
