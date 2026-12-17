// Go to (Ctrl+K or /): type a few letters of a camera's, a spot's or a building's name, or a step's,
// and Enter (or a click) goes there: the thing is picked and brought into view, or the step opens.
import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Camera, CircleHelp, Search, Target } from "lucide-react";
import type { WorkflowStepId } from "./AppHeader";

export type GoToEntry = { id: string; label: string; kind: "camera" | "spot" | "building" | "step" | "help"; hint?: string; words?: string };

const ICON = { camera: Camera, spot: Target, building: Box, step: Search, help: CircleHelp } as const;

export function GoTo({ entries, onPick, onStep, onHelp, onClose }: {
  entries: GoToEntry[];
  onPick: (id: string) => void;
  onStep: (step: WorkflowStepId) => void;
  /** A help topic: its Show me, or the guide open on it. */
  onHelp?: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // (things by name; settings by their name or the words people use for them)
    const list = q ? entries.filter(e => e.label.toLowerCase().includes(q) || (e.kind === "help" && q.length > 2 && q.split(/\s+/).every(w => `${e.label} ${e.words ?? ""}`.toLowerCase().includes(w)))) : entries.filter(e => e.kind !== "help");
    // (names that start with what's typed first)
    return [...list].sort((a, b) => Number(a.kind === "help") - Number(b.kind === "help") || Number(!a.label.toLowerCase().startsWith(q)) - Number(!b.label.toLowerCase().startsWith(q))).slice(0, 12);
  }, [entries, query]);
  useEffect(() => setAt(0), [query]);
  const go = (e: GoToEntry | undefined) => {
    if (!e) return;
    if (e.kind === "step") onStep(e.id as WorkflowStepId);
    else if (e.kind === "help") onHelp?.(e.id);
    else onPick(e.id);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[80] bg-black/40 flex items-start justify-center pt-[12vh] px-3" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Go to" className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-3 border-b border-white/10">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={input}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Escape") { e.preventDefault(); onClose(); }
              else if (e.key === "ArrowDown") { e.preventDefault(); setAt(a => Math.min(shown.length - 1, a + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setAt(a => Math.max(0, a - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); go(shown[at]); }
            }}
            placeholder="Go to a camera, spot, building, step or setting…"
            aria-label="Go to"
            className="flex-1 bg-transparent py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none max-md:text-base"
          />
        </div>
        <ul role="listbox" aria-label="Places to go" className="max-h-80 overflow-y-auto p-1.5">
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-slate-400">Nothing by that name</li>}
          {shown.map((e, i) => {
            const Icon = ICON[e.kind];
            return (
              <li key={`${e.kind}-${e.id}`} role="option" aria-selected={i === at}>
                <button
                  onMouseEnter={() => setAt(i)}
                  onClick={() => go(e)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 min-h-[40px] text-left text-sm ${i === at ? "bg-emerald-500/15 text-emerald-100" : "text-slate-200 hover:bg-white/5"}`}
                >
                  <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="flex-1 truncate">{e.label}</span>
                  {e.hint && <span className="text-[11px] text-slate-500">{e.hint}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
