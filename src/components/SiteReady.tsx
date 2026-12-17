// The site just brought in: what came, in a card over the plan, and two ways on (GlideLine's card,
// in this app's look).
import { Car, Image as ImageIcon, MapPin, Mountain, Route, Trees, Warehouse } from "lucide-react";
import type { ImportRow } from "./SiteImportDialog";

const ICONS = { photo: ImageIcon, ground: Mountain, buildings: Warehouse, trees: Trees, cars: Car, osm: Route } as const;

/** The card. `said` is the same in a sentence (for screen readers and tests). */
export function SiteReady({ name, rows, size, said, narrow, onLook, onStart }: {
  name: string; rows: ImportRow[]; size: string; said: string; narrow: boolean; onLook: () => void; onStart: () => void;
}) {
  const facts = rows.filter(r => r.state === "done" || r.state === "failed");
  return (
    <div role="dialog" aria-label={said} data-testid="site-ready"
      className={narrow
        ? "fixed left-0 right-0 bottom-0 z-[70] rounded-t-[26px] bg-zinc-900 ring-1 ring-white/10 shadow-2xl px-[18px] pt-2.5 pb-[max(18px,env(safe-area-inset-bottom))]"
        : "fixed left-1/2 -translate-x-1/2 bottom-6 z-[70] w-[min(640px,calc(100%-32px))] rounded-[24px] bg-zinc-900 ring-1 ring-white/10 shadow-2xl px-6 py-5"}>
      {narrow && <div className="w-[38px] h-[5px] rounded-full bg-white/25 mx-auto mb-2" />}
      <div className="font-bold text-[19px] text-slate-50">{name} is in</div>
      <p className="text-[13px] text-slate-400 mb-1.5">Check the buildings and trees against the photo, then place your cameras.</p>
      <div className={`grid ${narrow ? "grid-cols-1" : "grid-cols-2 gap-x-7"}`}>
        {facts.map(f => {
          const Icon = ICONS[f.id];
          return (
            <div key={f.id} className="flex items-center gap-2.5 py-2 border-b border-white/[0.06] text-[14px] min-w-0" data-testid={`ready-${f.id}`}>
              <Icon size={17} className={f.state === "failed" ? "text-amber-300 shrink-0" : "text-emerald-300 shrink-0"} />
              <span className="text-slate-200 shrink-0">{f.label}</span>
              <span className="ml-auto text-right min-w-0 truncate">
                <span className="font-semibold text-slate-50">{f.state === "failed" ? "Didn't come" : f.value ?? "Done"}</span>
                {f.source && <span className="font-normal text-slate-500 text-[12px] ml-1.5">{f.source}</span>}
              </span>
            </div>
          );
        })}
        <div className="flex items-center gap-2.5 py-2 border-b border-white/[0.06] text-[14px]" data-testid="ready-site">
          <MapPin size={17} className="text-emerald-300 shrink-0" />
          <span className="text-slate-200">Site</span>
          <span className="ml-auto font-semibold text-slate-50">{size}</span>
        </div>
      </div>
      <div className="flex justify-end gap-2.5 mt-4">
        <button type="button" className={`h-12 px-5 rounded-[14px] bg-white/[0.08] hover:bg-white/[0.12] text-[15px] font-semibold text-slate-100 ${narrow ? "flex-1" : ""}`} onClick={onLook} data-testid="site-ready-look">{narrow ? "Look in 3D" : "Look around in 3D"}</button>
        <button type="button" className={`h-12 px-5 rounded-[14px] bg-emerald-500 hover:bg-emerald-400 text-[15px] font-bold text-zinc-950 ${narrow ? "flex-[1.3]" : ""}`} onClick={onStart} data-testid="site-ready-start" autoFocus>Start planning</button>
      </div>
    </div>
  );
}
