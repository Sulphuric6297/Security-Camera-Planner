// Whether the window is phone-narrow (under 768 px wide): the map is then the screen, and the
// step panel and the selection's panel are a bottom sheet over it (docs/REDESIGN.md, round 2).
import { useEffect, useState } from "react";

export const PHONE_MAX_PX = 767;

export const useNarrow = () => {
  const query = `(max-width: ${PHONE_MAX_PX}px)`;
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    on();
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return narrow;
};
