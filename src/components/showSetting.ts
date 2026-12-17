// Taking someone to a setting (GlideLine's Show me): its step opened, the thing it belongs to
// picked, its panel clicked open, then the control scrolled into view, lit up for a moment and a
// short note pointed at it.
import type { Where } from "../lib/guide";
import type { WorkflowStepId } from "./AppHeader";
import type { CanvasItem } from "../types";

export type ShowApi = {
  step: (s: WorkflowStepId) => void;
  items: () => CanvasItem[];
  select: (id: string) => void;
};

const PICK: Record<NonNullable<Where["pick"]>, { find: (i: CanvasItem) => boolean; name: string }> = {
  camera: { find: i => i.type === "camera", name: "a camera" },
  // (your own house first)
  building: { find: i => i.type === "building", name: "a building" },
  tree: { find: i => i.type === "tree", name: "a tree" },
  fence: { find: i => i.type === "paving" && (i as { kind?: string }).kind === "fence", name: "a fence" },
  paving: { find: i => i.type === "paving" && !["fence", "road", "power", "water", "parking"].includes((i as { kind?: string }).kind ?? ""), name: "a driveway, walkway or patio" },
  pole: { find: i => i.type === "pole", name: "a street light or pole" },
  target: { find: i => i.type === "target", name: "a spot to protect" }
};

const frame = () => new Promise(r => requestAnimationFrame(() => r(null)));
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** The first of the selectors' elements on screen (else null). */
const onScreen = (selectors: string): HTMLElement | null => {
  const all = [...document.querySelectorAll<HTMLElement>(selectors)];
  return all.find(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) ?? null;
};

/** Waits up to `ms` for the control to be on screen. */
const appear = async (selectors: string, ms: number) => {
  const end = performance.now() + ms;
  for (;;) {
    const el = onScreen(selectors);
    if (el || performance.now() > end) return el;
    await frame();
  }
};

/** Lights a control up for a moment, scrolled into view. */
export const spotlight = (el: HTMLElement) => {
  for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.classList.remove("scp-found");
  void el.offsetWidth;
  el.classList.add("scp-found");
  window.setTimeout(() => el.classList.remove("scp-found"), 2400);
};

/** A short note pointing at a control (below it, or above when there's no room), gone on the next
 * click or after a while. */
export const coach = (el: HTMLElement, text: string) => {
  document.querySelectorAll(".scp-coach").forEach(n => n.remove());
  const r = el.getBoundingClientRect();
  const note = document.createElement("div");
  note.className = "scp-coach";
  note.setAttribute("role", "status");
  note.dataset.testid = "show-me-note";
  note.textContent = text;
  const w = Math.min(260, window.innerWidth - 16);
  // (beside a panel on the right or the left, so it doesn't cover the controls under it; on a
  // narrow screen below it, or above when there's no room)
  const panel = el.closest<HTMLElement>('[aria-label="Inspector"], [aria-label="Steps panel"]')?.getBoundingClientRect();
  const wide = window.innerWidth >= 768;
  const top = Math.max(8, Math.min(window.innerHeight - 80, r.top + r.height / 2 - 20));
  if (wide && panel && panel.left > window.innerWidth / 2 && panel.left - w - 16 > 0) {
    note.style.cssText = `position:fixed;z-index:95;max-width:${w}px;left:${panel.left - w - 12}px;top:${top}px`;
    note.dataset.side = "left";
  } else if (wide && panel && panel.right < window.innerWidth / 2 && panel.right + w + 16 < window.innerWidth) {
    note.style.cssText = `position:fixed;z-index:95;max-width:${w}px;left:${panel.right + 12}px;top:${top}px`;
    note.dataset.side = "right";
  } else {
    const below = r.bottom + 70 < window.innerHeight;
    note.style.cssText = `position:fixed;z-index:95;max-width:${w}px;left:${Math.max(8, Math.min(window.innerWidth - w - 8, r.left))}px;${below ? `top:${r.bottom + 8}px` : `bottom:${window.innerHeight - r.top + 8}px`}`;
  }
  document.body.appendChild(note);
  const gone = () => { note.remove(); window.removeEventListener("pointerdown", gone, true); };
  window.setTimeout(() => window.addEventListener("pointerdown", gone, true), 300);
  window.setTimeout(gone, 6000);
};

/** Takes someone to a setting. Returns what stood in the way, or null when it's shown. */
export const showSetting = async (w: Where, api: ShowApi): Promise<string | null> => {
  if (w.step) api.step(w.step);
  await frame();
  if (w.pick) {
    const p = PICK[w.pick];
    const items = api.items().filter(p.find);
    const item = items.find(i => (i as { mine?: boolean }).mine) ?? items[0];
    if (!item) return `Add ${p.name} first: its panel holds this.`;
    api.select(item.id);
  }
  let el = await appear(w.find, 600);
  if (!el && w.open) {
    const opener = await appear(w.open, 600);
    opener?.click();
    el = await appear(w.find, 1500);
  }
  if (!el) return "It isn't on screen here: try from a computer, or with the side panel open.";
  await wait(50);
  spotlight(el);
  await wait(250);
  coach(el, w.say);
  return null;
};
