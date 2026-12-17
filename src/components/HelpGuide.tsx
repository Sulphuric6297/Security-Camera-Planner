// The Help guide (GlideLine's): every feature in plain words, in chapters, with search, and a Show
// me on each that takes you to the control. Opened from the ? at the top, More › Help, or Go to.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Keyboard, Search, X } from "lucide-react";
import { SECTIONS, TOPICS, searchTopics, type Topic } from "../lib/guide";

export function HelpGuide({ start, onShow, onShortcuts, onTour, onClose }: {
  /** A topic to open on. */
  start?: string;
  onShow: (t: Topic) => void;
  onShortcuts: () => void;
  onTour: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(start ?? null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (start) document.getElementById(`help-${start}`)?.scrollIntoView({ block: "start" });
    else input.current?.focus();
  }, [start]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const found = useMemo(() => (query.trim() ? searchTopics(query) : null), [query]);

  const topic = (t: Topic) => {
    const isOpen = open === t.id || !!found;
    return (
      <li key={t.id} id={`help-${t.id}`} className="border-b border-white/[0.06] last:border-0" data-testid={`help-topic-${t.id}`}>
        <button className="w-full text-left py-2.5 flex items-center gap-2 text-[14px] font-semibold text-slate-100 hover:text-emerald-300" aria-expanded={isOpen} onClick={() => setOpen(o => (o === t.id ? null : t.id))}>
          <span className="flex-1">{t.title}</span>
        </button>
        {isOpen && (
          <div className="pb-3 -mt-0.5">
            {t.body.split("\n\n").map((p, i) => <p key={i} className="text-[13px] leading-relaxed text-slate-300 mb-2">{p}</p>)}
            {t.where && (
              <button onClick={() => onShow(t)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-300 hover:text-emerald-200" data-testid="help-show-me">
                Show me <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3" onMouseDown={onClose}>
      <div role="dialog" aria-label="Help" className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl" onMouseDown={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-5 pt-4 pb-3 border-b border-white/10">
          <h2 className="text-lg font-bold text-slate-100 flex-1">Help</h2>
          <button onClick={onTour} className="px-2.5 py-1.5 text-[13px] font-semibold text-emerald-300 hover:bg-white/10 rounded-lg">Show me around</button>
          <button onClick={onShortcuts} className="px-2.5 py-1.5 text-[13px] text-slate-300 hover:bg-white/10 rounded-lg inline-flex items-center gap-1.5"><Keyboard className="w-4 h-4" /> Shortcuts</button>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg" title="Close"><X className="w-4 h-4" /></button>
        </div>
        <div className="px-5 pt-3">
          <label className="flex items-center gap-2 rounded-xl bg-zinc-800 ring-1 ring-white/10 px-3">
            <Search className="w-4 h-4 text-slate-400" />
            <input ref={input} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search help: lens, fence, night, report…" aria-label="Search help" className="flex-1 bg-transparent py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none max-md:text-base" />
          </label>
        </div>
        <div className="overflow-y-auto custom-scrollbar px-5 py-3">
          {found ? (
            found.length ? <ul>{found.map(topic)}</ul> : <p className="text-sm text-slate-400 py-4">Nothing about that. Try another word.</p>
          ) : (
            SECTIONS.map(sec => (
              <section key={sec.id} className="mb-4">
                <h3 className="text-[11px] uppercase tracking-wide font-bold text-emerald-400/90 mt-2 mb-1">{sec.title}</h3>
                <p className="text-[13px] text-slate-400 mb-1 leading-relaxed">{sec.intro}</p>
                <ul>{TOPICS.filter(t => t.section === sec.id).map(topic)}</ul>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
