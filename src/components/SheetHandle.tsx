// The bottom sheet's handle on a phone: tap it (or press Up/Down on it) to make the sheet taller or
// shorter, through its three heights: a peek of the panel's top, half the screen, or nearly all of
// it (a sliver of map always stays above it).

export type SheetSize = "peek" | "half" | "full";
const ORDER: SheetSize[] = ["peek", "half", "full"];

export function SheetHandle({ sheet, onSheet }: { sheet: SheetSize; onSheet: (s: SheetSize) => void }) {
  const i = ORDER.indexOf(sheet);
  return (
    <button
      type="button"
      onClick={() => onSheet(ORDER[(i + 1) % ORDER.length])}
      onKeyDown={e => {
        if (e.key === "ArrowUp") { e.preventDefault(); onSheet(ORDER[Math.min(2, i + 1)]); }
        if (e.key === "ArrowDown") { e.preventDefault(); onSheet(ORDER[Math.max(0, i - 1)]); }
      }}
      aria-label={`Panel size: ${sheet === "peek" ? "small" : sheet === "half" ? "half the screen" : "full"} (tap to change)`}
      data-testid="sheet-handle"
      className="w-full flex justify-center py-2 -mt-1 mb-1"
    >
      <span className="block w-10 h-1.5 rounded-full bg-white/25" />
    </button>
  );
}
